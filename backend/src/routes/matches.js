const express = require('express');
const Job = require('../models/Job');
const Resume = require('../models/Resume');
const MatchResult = require('../models/MatchResult');
const Application = require('../models/Application');
const { requireAuth, requireRole } = require('../middleware/auth');
const { recomputeMatchesForJob } = require('../services/matchOrchestrator');

const router = express.Router();

router.get('/job/:jobId/shortlist', requireAuth, requireRole('recruiter'), async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.jobId);
    if (!job) {
      return res.status(404).json({ error: 'Job not found.' });
    }

    const minScore = Number(req.query.minScore || 0);
    const shortlistedOnly = req.query.shortlistedOnly === 'true';

    const filter = { jobId: job._id, overallScore: { $gte: minScore } };
    if (shortlistedOnly) {
      filter.shortlisted = true;
    }

    let matches = await MatchResult.find(filter)
      .sort({ overallScore: -1, skillScore: -1 })
      .populate('candidateId', 'name email headline')
      .populate('resumeId', 'fileName parsedData');

    // If no matches computed yet and resumes exist, compute them automatically
    if (!matches.length) {
      const resumeCount = await Resume.countDocuments();
      if (resumeCount > 0) {
        const aiClient = req.app.get('aiClient');
        await recomputeMatchesForJob(aiClient, job);
        matches = await MatchResult.find(filter)
          .sort({ overallScore: -1, skillScore: -1 })
          .populate('candidateId', 'name email headline')
          .populate('resumeId', 'fileName parsedData');
      }
    }

    const applications = await Application.find({ jobId: job._id });
    const appByCandidate = new Map(applications.map((a) => [a.candidateId.toString(), a]));

    const shortlist = matches.map((m, idx) => {
      const candidateObj = m.candidateId || {};
      const app = appByCandidate.get(String(candidateObj._id || m.candidateId));
      return {
        rank: idx + 1,
        matchId: m._id,
        candidate: candidateObj,
        resume: m.resumeId,
        applicationStatus: app ? app.status : 'not_applied',
        overallScore: m.overallScore,
        semanticScore: m.semanticScore,
        bertScore: m.bertScore,
        sentenceTransformerScore: m.sentenceTransformerScore,
        tfidfScore: m.tfidfScore,
        skillScore: m.skillScore,
        matchedSkills: m.matchedSkills,
        missingSkills: m.missingSkills,
        recommendations: m.recommendations,
        shortlisted: m.shortlisted,
        computedAt: m.computedAt,
      };
    });

    res.json({ job, shortlist });
  } catch (err) {
    next(err);
  }
});

router.post('/job/:jobId/recompute', requireAuth, requireRole('recruiter'), async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.jobId);
    if (!job) {
      return res.status(404).json({ error: 'Job not found.' });
    }
    const aiClient = req.app.get('aiClient');
    const saved = await recomputeMatchesForJob(aiClient, job);
    res.json({ recomputed: saved.length });
  } catch (err) {
    next(err);
  }
});

router.patch('/:matchId/shortlist', requireAuth, requireRole('recruiter'), async (req, res, next) => {
  try {
    const match = await MatchResult.findById(req.params.matchId);
    if (!match) {
      return res.status(404).json({ error: 'Match record not found.' });
    }
    const nextState = req.body.shortlisted !== undefined ? Boolean(req.body.shortlisted) : !match.shortlisted;
    match.shortlisted = nextState;
    await match.save();

    await Application.findOneAndUpdate(
      { jobId: match.jobId, candidateId: match.candidateId },
      { status: nextState ? 'shortlisted' : 'reviewed' }
    );

    res.json({ match });
  } catch (err) {
    next(err);
  }
});

router.get('/recommendations', requireAuth, requireRole('candidate'), async (req, res, next) => {
  try {
    const resume = await Resume.findOne({ candidateId: req.user._id });
    if (!resume) {
      return res.status(404).json({ error: 'Upload your resume first to receive AI job recommendations.' });
    }

    const openJobs = await Job.find({ status: 'open' }).sort({ createdAt: -1 });
    if (!openJobs.length) {
      return res.json({ recommendations: [] });
    }

    const applications = await Application.find({ candidateId: req.user._id }).populate('jobId');
    const appliedJobIds = applications.map((a) => String(a.jobId?._id || a.jobId));
    const pastAppliedTexts = applications
      .filter((a) => a.jobId)
      .map((a) => `${a.jobId.title}. ${a.jobId.description}`);

    const aiClient = req.app.get('aiClient');
    const { recommendations = [] } = await aiClient.recommendJobs({
      resumeText: resume.rawText,
      appliedJobIds,
      pastAppliedTexts,
      jobs: openJobs.map((j) => ({
        jobId: j._id.toString(),
        title: j.title,
        company: j.company,
        location: j.location,
        description: j.description,
        requiredSkills: j.requiredSkills,
        preferredSkills: j.preferredSkills,
        minExperience: j.minExperience,
      })),
    });

    res.json({ recommendations, resumeId: resume._id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
