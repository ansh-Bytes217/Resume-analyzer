const { OAuth2Client } = require('google-auth-library');

function getGoogleClientId() {
  return (process.env.GOOGLE_CLIENT_ID || '').trim();
}

function createGoogleVerifier() {
  let cachedClient = null;
  let cachedClientId = '';

  return {
    isConfigured() {
      return Boolean(getGoogleClientId());
    },

    getClientId() {
      return getGoogleClientId();
    },

    async verifyIdToken(credential) {
      const clientId = getGoogleClientId();
      if (!clientId) {
        const err = new Error('Google Sign-In is not configured on the server (missing GOOGLE_CLIENT_ID).');
        err.status = 503;
        throw err;
      }
      if (!cachedClient || cachedClientId !== clientId) {
        cachedClient = new OAuth2Client(clientId);
        cachedClientId = clientId;
      }

      const ticket = await cachedClient.verifyIdToken({
        idToken: credential,
        audience: clientId,
      });
      const payload = ticket.getPayload();
      if (!payload || !payload.email || !payload.email_verified) {
        const err = new Error('Google account email could not be verified.');
        err.status = 401;
        throw err;
      }

      return {
        googleId: payload.sub,
        email: payload.email.toLowerCase().trim(),
        name: payload.name || payload.email.split('@')[0],
        avatarUrl: payload.picture || '',
      };
    },
  };
}

module.exports = { createGoogleVerifier };
