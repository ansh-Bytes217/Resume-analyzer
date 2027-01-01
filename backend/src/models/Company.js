const mongoose = require('mongoose');

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    tagline: { type: String, trim: true, default: '' },
    industry: { type: String, trim: true, default: 'Software & AI' },
    location: { type: String, trim: true, default: 'Bengaluru' },
    size: { type: String, trim: true, default: '100-500 employees' },
    foundedYear: { type: Number, default: 2020 },
    website: { type: String, trim: true, default: '' },
    description: { type: String, required: true },
    techStack: [{ type: String, trim: true }],
    cultureHighlights: [{ type: String, trim: true }],
    hiringStatus: {
      type: String,
      enum: ['Actively Hiring', 'Campus Partner', 'Open Roles'],
      default: 'Actively Hiring',
    },
    logoInitials: { type: String, trim: true, default: 'TC' },
    brandColor: { type: String, trim: true, default: '#008bdc' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Company', companySchema);
