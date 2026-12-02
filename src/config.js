const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DEFAULT_DB_PATH = path.join(DATA_DIR, 'cold_cipher.sqlite');
const SESSION_SECRET_PATH = path.join(DATA_DIR, '.session_secret');

function loadSessionSecret() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32) {
    return process.env.SESSION_SECRET;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });

  if (fs.existsSync(SESSION_SECRET_PATH)) {
    const existing = fs.readFileSync(SESSION_SECRET_PATH, 'utf8').trim();
    if (existing.length >= 32) {
      return existing;
    }
  }

  const generated = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(SESSION_SECRET_PATH, `${generated}\n`, { mode: 0o600 });
  return generated;
}

const config = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  dbPath: process.env.DB_PATH || DEFAULT_DB_PATH,
  sessionSecret: loadSessionSecret(),
  cookieName: 'cold_cipher_sid',
  adminCookieName: 'cold_cipher_admin_sid',
  sessionTtlMs: 1000 * 60 * 60 * 12,
  rememberMeTtlMs: 1000 * 60 * 60 * 24 * 14,
  adminSessionTtlMs: 1000 * 60 * 60 * 8,
  resetTtlMs: 1000 * 60 * 30,
};

module.exports = config;
