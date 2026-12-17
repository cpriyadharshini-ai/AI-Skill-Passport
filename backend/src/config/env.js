try { require('dotenv').config(); } catch (e) { /* dotenv optional in unit tests */ }

const env = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ai_skill_verification',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  aiServiceUrl: (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8001').replace(/\/$/, ''),
  aiServiceKey: process.env.AI_SERVICE_KEY || '',
  githubToken: process.env.GITHUB_TOKEN || '',
  adzunaAppId: process.env.ADZUNA_APP_ID || '',
  adzunaAppKey: process.env.ADZUNA_APP_KEY || '',
  adzunaCountry: (process.env.ADZUNA_COUNTRY || 'in').toLowerCase(),
  adzunaCacheHours: Number.isFinite(parseFloat(process.env.ADZUNA_CACHE_HOURS)) ? parseFloat(process.env.ADZUNA_CACHE_HOURS) : 24,
  adzunaCallLimit: Number.isFinite(parseInt(process.env.ADZUNA_CALL_LIMIT, 10)) ? parseInt(process.env.ADZUNA_CALL_LIMIT, 10) : 25,
  mailUser: process.env.MAIL_USER || '',
  mailAppPassword: (process.env.MAIL_APP_PASSWORD || '').replace(/\s+/g, ''),
  mailFrom: process.env.MAIL_FROM || '',
  certExtraHosts: (process.env.CERT_EXTRA_HOSTS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
};

function assertEnv() {
  if (!env.jwtSecret || env.jwtSecret.length < 16 || env.jwtSecret.startsWith('replace_with')) {
    throw new Error('JWT_SECRET is missing or still a placeholder. Run scripts\\setup.bat (or set a long random JWT_SECRET in backend\\.env).');
  }
}

module.exports = { env, assertEnv };
