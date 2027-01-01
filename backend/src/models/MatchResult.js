const mongoose = require('mongoose');

const matchResultSchema = new mongoose.Schema(
  {
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
    candidateId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    resumeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Resume', required: true },
    overallScore: { type: Number, required: true, min: 0, max: 100 },
    semanticScore: { type: Number, default: 0 },
    bertScore: { type: Number, default: 0 },
    sentenceTransformerScore: { type: Number, default: 0 },
    tfidfScore: { type: Number, default: 0 },
    skillScore: { type: Number, default: 0 },
    matchedSkills: [{ type: String }],
    missingSkills: [{ type: String }],
    missingRequiredSkills: [{ type: String }],
    missingPreferredSkills: [{ type: String }],
    extraSkills: [{ type: String }],
    recommendations: [{ type: String }],
    shortlisted: { type: Boolean, default: false },
    computedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

matchResultSchema.index({ jobId: 1, candidateId: 1 }, { unique: true });

module.exports = mongoose.model('MatchResult', matchResultSchema);
