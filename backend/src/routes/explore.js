const express = require('express');
const jwt = require('jsonwebtoken');
const Company = require('../models/Company');
const Hackathon = require('../models/Hackathon');
const Job = require('../models/Job');
const Resume = require('../models/Resume');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

function tryGetUserId(req) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.slice(7).trim();
    const secret = process.env.JWT_SECRET || 'college-project-dev-secret-change-in-prod';
    const payload = jwt.verify(token, secret);
    return payload.sub || null;
  } catch (_err) {
    return null;
  }
}

router.get('/companies', async (req, res, next) => {
  try {
    const { q, industry } = req.query;
    const filter = {};
    if (q) {
      const regex = new RegExp(String(q).trim(), 'i');
      filter.$or = [
        { name: regex },
        { tagline: regex },
        { description: regex },
        { techStack: { $in: [regex] } },
      ];
    }
    if (industry && industry !== 'All') {
      filter.industry = new RegExp(String(industry).trim(), 'i');
    }

    const [companies, openJobs] = await Promise.all([
      Company.find(filter).sort({ name: 1 }),
      Job.find({ status: 'open' }).select('title company location jobType requiredSkills minExperience'),
    ]);

    const jobsByCompany = new Map();
    for (const job of openJobs) {
      const key = String(job.company || '').toLowerCase();
      if (!jobsByCompany.has(key)) jobsByCompany.set(key, []);
      jobsByCompany.get(key).push(job);
    }

    const enriched = companies.map((c) => {
      const companyJobs = jobsByCompany.get(c.name.toLowerCase()) || [];
      return {
        ...c.toObject(),
        openRolesCount: companyJobs.length,
        openJobs: companyJobs,
      };
    });

    res.json({ companies: enriched });
  } catch (err) {
    next(err);
  }
});

router.get('/hackathons', async (req, res, next) => {
  try {
    const { q, mode, status } = req.query;
    const filter = {};
    if (q) {
      const regex = new RegExp(String(q).trim(), 'i');
      filter.$or = [
        { title: regex },
        { organizer: regex },
        { theme: regex },
        { description: regex },
        { requiredSkills: { $in: [regex] } },
      ];
    }
    if (mode && mode !== 'All') {
      filter.mode = mode;
    }
    if (status && status !== 'All') {
      filter.status = status;
    }

    const userId = tryGetUserId(req);
    let candidateSkills = [];
    if (userId) {
      const resume = await Resume.findOne({ candidateId: userId }).select('parsedData.skills');
      candidateSkills = (resume?.parsedData?.skills || []).map((s) => s.toLowerCase());
    }
    const candSet = new Set(candidateSkills);

    const hackathons = await Hackathon.find(filter).sort({ registrationDeadline: 1 });

    const enriched = hackathons.map((h) => {
      const obj = h.toObject();
      const registeredList = (h.registeredCandidateIds || []).map((id) => id.toString());
      const reqSkills = h.requiredSkills || [];
      const matchedSkills = reqSkills.filter((s) => candSet.has(s.toLowerCase()));
      const missingSkills = reqSkills.filter((s) => !candSet.has(s.toLowerCase()));
      const skillFitScore = reqSkills.length
        ? Math.round((matchedSkills.length / reqSkills.length) * 100)
        : 100;

      delete obj.registeredCandidateIds;
      return {
        ...obj,
        registeredCount: registeredList.length,
        isRegistered: userId ? registeredList.includes(String(userId)) : false,
        matchedSkills,
        missingSkills,
        skillFitScore: userId && candidateSkills.length ? skillFitScore : null,
      };
    });

    res.json({ hackathons: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/hackathons/:id/register', requireAuth, requireRole('candidate'), async (req, res, next) => {
  try {
    const hackathon = await Hackathon.findById(req.params.id);
    if (!hackathon) {
      return res.status(404).json({ error: 'Hackathon not found.' });
    }

    const userId = req.user._id.toString();
    const already = hackathon.registeredCandidateIds.some((id) => id.toString() === userId);
    if (already) {
      hackathon.registeredCandidateIds = hackathon.registeredCandidateIds.filter(
        (id) => id.toString() !== userId
      );
    } else {
      hackathon.registeredCandidateIds.push(req.user._id);
    }
    await hackathon.save();

    res.json({
      hackathonId: hackathon._id,
      isRegistered: !already,
      registeredCount: hackathon.registeredCandidateIds.length,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
