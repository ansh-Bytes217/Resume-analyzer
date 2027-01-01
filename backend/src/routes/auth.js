const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { signToken, requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/config', (req, res) => {
  const verifier = req.app.get('googleVerifier');
  const clientId = verifier ? verifier.getClientId() : '';
  res.json({
    googleEnabled: Boolean(clientId),
    googleClientId: clientId,
  });
});

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, role = 'candidate', company = '', headline = '' } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    if (!['candidate', 'recruiter'].includes(role)) {
      return res.status(400).json({ error: "Role must be 'candidate' or 'recruiter'." });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      passwordHash,
      authProvider: 'local',
      role,
      company: String(company).trim(),
      headline: String(headline).trim(),
    });

    const token = signToken(user);
    res.status(201).json({ token, user: user.toPublicJSON() });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!user.passwordHash) {
      return res.status(401).json({ error: 'This account uses Google Sign-In. Please continue with Google.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);
    res.json({ token, user: user.toPublicJSON() });
  } catch (err) {
    next(err);
  }
});

router.post('/google', async (req, res, next) => {
  try {
    const { credential, role = 'candidate' } = req.body || {};
    if (!credential) {
      return res.status(400).json({ error: 'Google credential token is required.' });
    }
    if (!['candidate', 'recruiter'].includes(role)) {
      return res.status(400).json({ error: "Role must be 'candidate' or 'recruiter'." });
    }

    const verifier = req.app.get('googleVerifier');
    const profile = await verifier.verifyIdToken(credential);

    let user = await User.findOne({
      $or: [{ googleId: profile.googleId }, { email: profile.email }],
    });

    if (user) {
      let dirty = false;
      if (!user.googleId) {
        user.googleId = profile.googleId;
        dirty = true;
      }
      if (!user.avatarUrl && profile.avatarUrl) {
        user.avatarUrl = profile.avatarUrl;
        dirty = true;
      }
      if (dirty) await user.save();
    } else {
      user = await User.create({
        name: profile.name,
        email: profile.email,
        googleId: profile.googleId,
        avatarUrl: profile.avatarUrl,
        authProvider: 'google',
        role,
      });
    }

    const token = signToken(user);
    res.json({ token, user: user.toPublicJSON() });
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({ error: err.message });
    }
    return res.status(401).json({ error: 'Invalid or expired Google Sign-In token.' });
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toPublicJSON() });
});

router.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const editableFields = [
      'name',
      'headline',
      'company',
      'phone',
      'location',
      'college',
      'degree',
      'graduationYear',
      'bio',
      'linkedinUrl',
      'githubUrl',
      'portfolioUrl',
    ];

    if (req.body.name !== undefined && !String(req.body.name).trim()) {
      return res.status(400).json({ error: 'Name cannot be empty.' });
    }

    for (const field of editableFields) {
      if (req.body[field] !== undefined) {
        req.user[field] = String(req.body[field]).trim();
      }
    }

    await req.user.save();
    res.json({ user: req.user.toPublicJSON() });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
