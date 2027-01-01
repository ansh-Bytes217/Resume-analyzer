const express = require('express');
const Job = require('../models/Job');
const Resume = require('../models/Resume');
const MatchResult = require('../models/MatchResult');
const Application = require('../models/Application');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/overview', requireAuth, requireRole('recruiter'), async (_req, res, next) => {
  try {
    const [totalJobs, openJobs, totalResumes, totalApplications, matches, jobs] = await Promise.all([
      Job.countDocuments(),
      Job.countDocuments({ status: 'open' }),
      Resume.countDocuments(),
      Application.countDocuments(),
      MatchResult.find({})
        .sort({ overallScore: -1 })
        .populate('candidateId', 'name email')
        .populate('jobId', 'title company'),
      Job.find({}).sort({ createdAt: -1 }),
    ]);

    const shortlistedCount = matches.filter((m) => m.shortlisted).length;
    const avgScore = matches.length
      ? Number((matches.reduce((acc, m) => acc + m.overallScore, 0) / matches.length).toFixed(2))
      : 0;

    // Score distribution buckets for Chart.js bar/doughnut chart
    const scoreDistribution = [
      { label: '0-39%', count: 0 },
      { label: '40-59%', count: 0 },
      { label: '60-79%', count: 0 },
      { label: '80-100%', count: 0 },
    ];
    for (const m of matches) {
      if (m.overallScore < 40) scoreDistribution[0].count += 1;
      else if (m.overallScore < 60) scoreDistribution[1].count += 1;
      else if (m.overallScore < 80) scoreDistribution[2].count += 1;
      else scoreDistribution[3].count += 1;
    }

    // Top candidates per role
    const jobMap = new Map();
    for (const job of jobs) {
      jobMap.set(job._id.toString(), {
        jobId: job._id,
        title: job.title,
        company: job.company,
        avgScore: 0,
        shortlistedCount: 0,
        topCandidates: [],
        _scores: [],
      });
    }
    for (const m of matches) {
      const jId = m.jobId?._id?.toString() || m.jobId?.toString();
      const bucket = jobMap.get(jId);
      if (!bucket) continue;
      bucket._scores.push(m.overallScore);
      if (m.shortlisted) bucket.shortlistedCount += 1;
      if (bucket.topCandidates.length < 3) {
        bucket.topCandidates.push({
          candidateName: m.candidateId?.name || 'Candidate',
          candidateEmail: m.candidateId?.email || '',
          overallScore: m.overallScore,
          bertScore: m.bertScore,
          skillScore: m.skillScore,
          shortlisted: m.shortlisted,
        });
      }
    }

    const roleAnalytics = Array.from(jobMap.values()).map((b) => ({
      jobId: b.jobId,
      title: b.title,
      company: b.company,
      avgScore: b._scores.length
        ? Number((b._scores.reduce((a, c) => a + c, 0) / b._scores.length).toFixed(2))
        : 0,
      shortlistedCount: b.shortlistedCount,
      evaluatedCount: b._scores.length,
      topCandidates: b.topCandidates,
    }));

    // Skill demand vs candidate supply across jobs & resumes
    const skillDemand = new Map();
    const skillMissing = new Map();
    for (const job of jobs) {
      for (const s of job.requiredSkills || []) {
        skillDemand.set(s, (skillDemand.get(s) || 0) + 1);
      }
    }
    for (const m of matches) {
      for (const s of m.missingRequiredSkills || []) {
        skillMissing.set(s, (skillMissing.get(s) || 0) + 1);
      }
    }

    const topMissingSkills = Array.from(skillMissing.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([skill, count]) => ({ skill, count }));

    const topDemandedSkills = Array.from(skillDemand.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([skill, count]) => ({ skill, count }));

    res.json({
      kpis: {
        totalJobs,
        openJobs,
        totalResumes,
        totalApplications,
        shortlistedCount,
        avgMatchScore: avgScore,
      },
      scoreDistribution,
      roleAnalytics,
      topDemandedSkills,
      topMissingSkills,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
