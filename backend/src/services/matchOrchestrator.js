const Job = require('../models/Job');
const Resume = require('../models/Resume');
const MatchResult = require('../models/MatchResult');

async function upsertMatchForJobAndResume(aiClient, job, resume) {
  const jobDesc = `${job.title}. ${job.description}`;
  const analysis = await aiClient.analyzeMatch({
    resumeText: resume.rawText,
    jobDescription: jobDesc,
    requiredSkills: job.requiredSkills || [],
    preferredSkills: job.preferredSkills || [],
    minExperience: job.minExperience || 0,
  });

  const doc = await MatchResult.findOneAndUpdate(
    { jobId: job._id, candidateId: resume.candidateId },
    {
      jobId: job._id,
      candidateId: resume.candidateId,
      resumeId: resume._id,
      overallScore: analysis.overallScore,
      semanticScore: analysis.semanticScore,
      bertScore: analysis.bertScore,
      sentenceTransformerScore: analysis.sentenceTransformerScore,
      tfidfScore: analysis.tfidfScore,
      skillScore: analysis.skillScore,
      matchedSkills: analysis.matchedSkills || [],
      missingSkills: analysis.missingSkills || [],
      missingRequiredSkills: analysis.missingRequiredSkills || [],
      missingPreferredSkills: analysis.missingPreferredSkills || [],
      extraSkills: analysis.extraSkills || [],
      recommendations: analysis.recommendations || [],
      shortlisted: Boolean(analysis.shortlisted),
      computedAt: new Date(),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return doc;
}

async function recomputeMatchesForResume(aiClient, resume) {
  const openJobs = await Job.find({ status: 'open' });
  const results = [];
  for (const job of openJobs) {
    const match = await upsertMatchForJobAndResume(aiClient, job, resume);
    results.push(match);
  }
  return results;
}

async function recomputeMatchesForJob(aiClient, job) {
  const resumes = await Resume.find({});
  if (!resumes.length) return [];

  const jobDesc = `${job.title}. ${job.description}`;
  const { rankedCandidates = [] } = await aiClient.rankCandidates({
    jobDescription: jobDesc,
    requiredSkills: job.requiredSkills || [],
    preferredSkills: job.preferredSkills || [],
    minExperience: job.minExperience || 0,
    candidates: resumes.map((r) => ({
      candidateId: r.candidateId.toString(),
      resumeId: r._id.toString(),
      resumeText: r.rawText,
    })),
  });

  const saved = [];
  for (const entry of rankedCandidates) {
    const doc = await MatchResult.findOneAndUpdate(
      { jobId: job._id, candidateId: entry.candidateId },
      {
        jobId: job._id,
        candidateId: entry.candidateId,
        resumeId: entry.resumeId,
        overallScore: entry.overallScore,
        semanticScore: entry.semanticScore,
        bertScore: entry.bertScore,
        sentenceTransformerScore: entry.sentenceTransformerScore,
        tfidfScore: entry.tfidfScore,
        skillScore: entry.skillScore,
        matchedSkills: entry.matchedSkills || [],
        missingSkills: entry.missingSkills || [],
        missingRequiredSkills: entry.missingRequiredSkills || [],
        missingPreferredSkills: entry.missingPreferredSkills || [],
        extraSkills: entry.extraSkills || [],
        recommendations: entry.recommendations || [],
        shortlisted: Boolean(entry.shortlisted),
        computedAt: new Date(),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    saved.push(doc);
  }
  return saved;
}

module.exports = {
  upsertMatchForJobAndResume,
  recomputeMatchesForResume,
  recomputeMatchesForJob,
};
