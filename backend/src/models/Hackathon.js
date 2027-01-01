const mongoose = require('mongoose');

const hackathonSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    organizer: { type: String, required: true, trim: true },
    mode: { type: String, enum: ['Online', 'Hybrid', 'In-Person'], default: 'Online' },
    location: { type: String, trim: true, default: 'Pan-India (Online)' },
    theme: { type: String, trim: true, default: 'AI & Full-Stack' },
    prizePool: { type: String, trim: true, default: '₹1,00,000 + Internships' },
    registrationDeadline: { type: Date, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    teamSize: { type: String, trim: true, default: '1-4 members' },
    eligibility: { type: String, trim: true, default: 'B.Tech / M.Tech / BCA / MCA Students' },
    requiredSkills: [{ type: String, trim: true }],
    description: { type: String, required: true },
    status: { type: String, enum: ['Open', 'Closing Soon', 'Upcoming'], default: 'Open' },
    registeredCandidateIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Hackathon', hackathonSchema);
