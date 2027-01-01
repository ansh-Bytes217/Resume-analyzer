const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: null },
    authProvider: { type: String, enum: ['local', 'google'], default: 'local' },
    googleId: { type: String, sparse: true, index: true },
    avatarUrl: { type: String, default: '' },
    role: { type: String, enum: ['candidate', 'recruiter'], required: true, default: 'candidate' },
    company: { type: String, trim: true, default: '' },
    headline: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    location: { type: String, trim: true, default: '' },
    college: { type: String, trim: true, default: '' },
    degree: { type: String, trim: true, default: '' },
    graduationYear: { type: String, trim: true, default: '' },
    bio: { type: String, trim: true, default: '' },
    linkedinUrl: { type: String, trim: true, default: '' },
    githubUrl: { type: String, trim: true, default: '' },
    portfolioUrl: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

userSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    authProvider: this.authProvider,
    avatarUrl: this.avatarUrl,
    company: this.company,
    headline: this.headline,
    phone: this.phone,
    location: this.location,
    college: this.college,
    degree: this.degree,
    graduationYear: this.graduationYear,
    bio: this.bio,
    linkedinUrl: this.linkedinUrl,
    githubUrl: this.githubUrl,
    portfolioUrl: this.portfolioUrl,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);
