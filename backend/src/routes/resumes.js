const express = require('express');
const Resume = require('../models/Resume');
const Job = require('../models/Job');
const { requireAuth, requireRole } = require('../middleware/auth');
const { uploadResume } = require('../middleware/upload');
const { recomputeMatchesForResume, upsertMatchForJobAndResume } = require('../services/matchOrchestrator');

const router = express.Router();

router.post('/upload', requireAuth, requireRole('candidate'), (req, res, next) => {
  uploadResume.single('resume')(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message });
    }
    try {
      const aiClient = req.app.get('aiClient');
      let parsedResult;
      let fileName = 'pasted-resume.txt';
      let filePath = '';

      if (req.file) {
        fileName = req.file.originalname;
        filePath = req.file.path;
        parsedResult = await aiClient.parseResumeFile(req.file.path, req.file.originalname);
      } else if (req.body && req.body.text && req.body.text.trim()) {
        parsedResult = await aiClient.parseResumeText(req.body.text.trim());
      } else {
        return res.status(400).json({ error: 'Upload a resume file (PDF/DOCX/TXT) or provide resume text.' });
      }

      const resume = await Resume.findOneAndUpdate(
        { candidateId: req.user._id },
        {
          candidateId: req.user._id,
          fileName,
          filePath,
          rawText: parsedResult.cleanedText,
          parsedData: {
            skills: parsedResult.skills || [],
            skillsDetailed: parsedResult.skillsDetailed || [],
            categoryBreakdown: parsedResult.categoryBreakdown || {},
            experienceYears: parsedResult.experienceYears || 0,
            education: parsedResult.education || [],
            sections: parsedResult.sections || [],
            wordCount: parsedResult.wordCount || 0,
            email: parsedResult.email || null,
            phone: parsedResult.phone || null,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      // Recompute AI scores across open jobs so shortlists & recommendations are immediately up to date
      const matches = await recomputeMatchesForResume(aiClient, resume);

      res.status(201).json({
        resume,
        matchesComputed: matches.length,
      });
    } catch (err) {
      next(err);
    }
  });
});

router.get('/me', requireAuth, requireRole('candidate'), async (req, res, next) => {
  try {
    const resume = await Resume.findOne({ candidateId: req.user._id });
    if (!resume) {
      return res.status(404).json({ error: 'No resume uploaded yet.' });
    }
    res.json({ resume });
  } catch (err) {
    next(err);
  }
});

router.get('/:resumeId/skill-gap/:jobId', requireAuth, async (req, res, next) => {
  try {
    const resume = await Resume.findById(req.params.resumeId);
    if (!resume) {
      return res.status(404).json({ error: 'Resume not found.' });
    }
    if (req.user.role === 'candidate' && resume.candidateId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Cannot view another candidate resume analysis.' });
    }

    const job = await Job.findById(req.params.jobId);
    if (!job) {
      return res.status(404).json({ error: 'Job not found.' });
    }

    const aiClient = req.app.get('aiClient');
    const match = await upsertMatchForJobAndResume(aiClient, job, resume);
    res.json({
      job: { id: job._id, title: job.title, company: job.company, requiredSkills: job.requiredSkills, preferredSkills: job.preferredSkills },
      match,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
