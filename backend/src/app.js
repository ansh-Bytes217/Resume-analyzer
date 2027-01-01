const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { createAiClient } = require('./services/aiClient');
const { createGoogleVerifier } = require('./services/googleAuth');
const authRoutes = require('./routes/auth');
const resumeRoutes = require('./routes/resumes');
const jobRoutes = require('./routes/jobs');
const matchRoutes = require('./routes/matches');
const analyticsRoutes = require('./routes/analytics');
const exploreRoutes = require('./routes/explore');

function createExpressApp({ aiClient, googleVerifier } = {}) {
  const app = express();

  app.set('aiClient', aiClient || createAiClient());
  app.set('googleVerifier', googleVerifier || createGoogleVerifier());

  app.use(helmet());
  app.use(
    cors({
      origin: process.env.CLIENT_ORIGIN || '*',
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));
  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  app.get('/api/health', async (_req, res) => {
    let aiStatus = 'unreachable';
    try {
      const aiHealth = await app.get('aiClient').health();
      aiStatus = aiHealth.status || 'ok';
    } catch (_err) {
      aiStatus = 'offline';
    }
    res.json({ status: 'ok', service: 'resume-portal-backend', aiService: aiStatus });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/resumes', resumeRoutes);
  app.use('/api/jobs', jobRoutes);
  app.use('/api/matches', matchRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/explore', exploreRoutes);

  app.use((err, _req, res, _next) => {
    const status = err.status || (err.response && err.response.status) || 500;
    const message =
      (err.response && err.response.data && err.response.data.error) ||
      err.message ||
      'Internal server error';
    res.status(status).json({ error: message });
  });

  return app;
}

module.exports = { createExpressApp };
