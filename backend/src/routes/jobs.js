const express = require('express');
const Job = require('../models/Job');
const Resume = require('../models/Resume');
const Application = require('../models/Application');
const MatchResult = require('../models/MatchResult');
const { requireAuth, requireRole } = require('../middleware/auth');
const { recomputeMatchesForJob, upsertMatchForJobAndResume } = require('../services/matchOrchestrator');

const router = express.Router();

function parseSkillList(input) {
  if (Array.isArray(input)) {
    return input.map((s) => String(s).trim()).filter(Boolean);
  }
  if (typeof input === 'string') {
    return input
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

router.get('/public', async (req, res, next) => {
  try {
    const { q, skill } = req.query;
    const filter = { status: 'open' };
    if (q) {
      const regex = new RegExp(String(q).trim(), 'i');
      filter.$or = [{ title: regex }, { company: regex }, { description: regex }];
    }
    if (skill) {
      filter.requiredSkills = { $in: [new RegExp(String(skill).trim(), 'i')] };
    }
    const jobs = await Job.find(filter)
      .sort({ createdAt: -1 })
      .select('title company location jobType description requiredSkills preferredSkills minExperience status createdAt');
    res.json({ jobs });
  } catch (err) {
    next(err);
  }
});

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { q, skill, mine } = req.query;
    const filter = {};
    if (mine === 'true' && req.user.role === 'recruiter') {
      filter.recruiterId = req.user._id;
    } else {
      filter.status = 'open';
    }
    if (q) {
      const regex = new RegExp(String(q).trim(), 'i');
      filter.$or = [{ title: regex }, { company: regex }, { description: regex }];
    }
    if (skill) {
      filter.requiredSkills = { $in: [new RegExp(String(skill).trim(), 'i')] };
    }

    const jobs = await Job.find(filter).sort({ createdAt: -1 }).populate('recruiterId', 'name company');
    res.json({ jobs });
  } catch (err) {
    next(err);
  }
});

router.get('/applications/me', requireAuth, requireRole('candidate'), async (req, res, next) => {
  try {
    const [applications, matches] = await Promise.all([
      Application.find({ candidateId: req.user._id })
        .sort({ createdAt: -1 })
        .populate('jobId', 'title company location jobType status'),
      MatchResult.find({ candidateId: req.user._id }).select('jobId overallScore bertScore skillScore'),
    ]);

    const matchByJob = new Map(matches.map((m) => [m.jobId.toString(), m]));
    const enriched = applications.map((app) => {
      const obj = app.toObject();
      const jobKey = app.jobId?._id ? app.jobId._id.toString() : String(app.jobId || '');
      const m = matchByJob.get(jobKey);
      return {
        ...obj,
        matchSummary: m
          ? { overallScore: m.overallScore, bertScore: m.bertScore, skillScore: m.skillScore }
          : null,
      };
    });

    res.json({ applications: enriched });
  } catch (err) {
    next(err);
  }
});

router.delete('/applications/:applicationId', requireAuth, requireRole('candidate'), async (req, res, next) => {
  try {
    const deleted = await Application.findOneAndDelete({
      _id: req.params.applicationId,
      candidateId: req.user._id,
    });
    if (!deleted) {
      return res.status(404).json({ error: 'Application not found.' });
    }
    res.json({ withdrawn: true, applicationId: req.params.applicationId });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id).populate('recruiterId', 'name company');
    if (!job) {
      return res.status(404).json({ error: 'Job not found.' });
    }
    res.json({ job });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireRole('recruiter'), async (req, res, next) => {
  try {
    const {
      title,
      company,
      location = 'Remote',
      jobType = 'Full-Time',
      description,
      requiredSkills = [],
      preferredSkills = [],
      minExperience = 0,
    } = req.body || {};

    if (!title || !description) {
      return res.status(400).json({ error: 'Job title and description are required.' });
    }

    const job = await Job.create({
      recruiterId: req.user._id,
      title: String(title).trim(),
      company: String(company || req.user.company || 'Tech Corp').trim(),
      location: String(location).trim(),
      jobType,
      description: String(description).trim(),
      requiredSkills: parseSkillList(requiredSkills),
      preferredSkills: parseSkillList(preferredSkills),
      minExperience: Number(minExperience) || 0,
    });

    const aiClient = req.app.get('aiClient');
    let matchesComputed = 0;
    try {
      const saved = await recomputeMatchesForJob(aiClient, job);
      matchesComputed = saved.length;
    } catch (_err) {
      // Allow job creation even if AI service is temporarily offline; can recompute on demand
    }

    res.status(201).json({ job, matchesComputed });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, requireRole('recruiter'), async (req, res, next) => {
  try {
    const job = await Job.findOne({ _id: req.params.id, recruiterId: req.user._id });
    if (!job) {
      return res.status(404).json({ error: 'Job not found or not owned by you.' });
    }

    const allowed = ['title', 'company', 'location', 'jobType', 'description', 'minExperience', 'status'];
    for (const field of allowed) {
      if (req.body[field] !== undefined) {
        job[field] = req.body[field];
      }
    }
    if (req.body.requiredSkills !== undefined) {
      job.requiredSkills = parseSkillList(req.body.requiredSkills);
    }
    if (req.body.preferredSkills !== undefined) {
      job.preferredSkills = parseSkillList(req.body.preferredSkills);
    }
    await job.save();
    res.json({ job });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireRole('recruiter'), async (req, res, next) => {
  try {
    const job = await Job.findOneAndDelete({ _id: req.params.id, recruiterId: req.user._id });
    if (!job) {
      return res.status(404).json({ error: 'Job not found or not owned by you.' });
    }
    await MatchResult.deleteMany({ jobId: job._id });
    await Application.deleteMany({ jobId: job._id });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/apply', requireAuth, requireRole('candidate'), async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job || job.status !== 'open') {
      return res.status(404).json({ error: 'Open job not found.' });
    }

    const resume = await Resume.findOne({ candidateId: req.user._id });
    if (!resume) {
      return res.status(400).json({ error: 'Please upload your resume before applying.' });
    }

    const aiClient = req.app.get('aiClient');
    const match = await upsertMatchForJobAndResume(aiClient, job, resume);

    const application = await Application.findOneAndUpdate(
      { jobId: job._id, candidateId: req.user._id },
      {
        jobId: job._id,
        candidateId: req.user._id,
        resumeId: resume._id,
        status: match.shortlisted ? 'shortlisted' : 'applied',
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.status(201).json({ application, match });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
