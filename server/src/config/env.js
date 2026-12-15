require('dotenv').config();

const NODE_ENV = process.env.NODE_ENV || 'development';

const config = {
  nodeEnv: NODE_ENV,
  isProd: NODE_ENV === 'production',
  isTest: NODE_ENV === 'test',
  port: parseInt(process.env.PORT, 10) || 5000,
  mongoUri:
    NODE_ENV === 'test'
      ? process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/opslens_test'
      : process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/opslens',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  clientUrls: (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean),
};

if (!config.jwtSecret || config.jwtSecret.length < 16) {
  if (config.isProd) {
    throw new Error('JWT_SECRET must be set (min 16 characters) in production.');
  }
  // Non-production fallback so a fresh checkout still boots; never used in production.
  config.jwtSecret = config.jwtSecret || 'dev-only-insecure-secret-change-me';
  if (!config.isTest) {
    // eslint-disable-next-line no-console
    console.warn('[config] JWT_SECRET missing/short - using an insecure development fallback.');
  }
}

module.exports = config;
