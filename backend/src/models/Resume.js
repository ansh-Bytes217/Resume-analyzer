const mongoose = require('mongoose');

const resumeSchema = new mongoose.Schema(
  {
    candidateId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    fileName: { type: String, required: true },
    filePath: { type: String, default: '' },
    rawText: { type: String, required: true },
    parsedData: {
      skills: [{ type: String }],
      skillsDetailed: [
        {
          name: String,
          category: String,
        },
      ],
      categoryBreakdown: { type: Map, of: Number, default: {} },
      experienceYears: { type: Number, default: 0 },
      education: [{ type: String }],
      sections: [{ type: String }],
      wordCount: { type: Number, default: 0 },
      email: { type: String, default: null },
      phone: { type: String, default: null },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Resume', resumeSchema);
