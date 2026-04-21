import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';

dotenv.config();

const required = ['MONGODB_URI', 'JWT_SECRET'];

/** Comma-separated list, e.g. https://app.netlify.app,http://localhost:5173. Trailing slashes are stripped so CORS matches browser Origin. */
function normalizeOrigin(s) {
  let t = s.trim();
  while (t.endsWith('/')) t = t.slice(0, -1);
  return t;
}

function parseClientOrigins(raw) {
  const fallback = 'http://localhost:5173';
  if (!raw || typeof raw !== 'string') return [fallback];
  const list = raw
    .split(',')
    .map((s) => normalizeOrigin(s))
    .filter(Boolean);
  return list.length ? list : [fallback];
}

function loadEnv() {
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  const jwtSecret = process.env.JWT_SECRET;
  const jwtAccessExpiresIn = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
  const jwtRefreshExpiresIn = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
  const cookieSecure =
    process.env.COOKIE_SECURE != null
      ? process.env.COOKIE_SECURE === 'true'
      : (process.env.NODE_ENV || 'development') === 'production';
  const defaultSameSite = (process.env.NODE_ENV || 'development') === 'production' ? 'none' : 'lax';
  const cookieSameSite = (process.env.COOKIE_SAME_SITE || defaultSameSite).toLowerCase();

  /** One JWT sign at boot — avoids decoding every login/refresh to get expiresIn. */
  const accessTokenTtlSec = (() => {
    const t = jwt.sign({ _boot: 1 }, jwtSecret, { expiresIn: jwtAccessExpiresIn });
    const d = jwt.decode(t);
    if (d && typeof d.iat === 'number' && typeof d.exp === 'number') {
      return Math.max(1, d.exp - d.iat);
    }
    return 900;
  })();

  const clientOrigins = parseClientOrigins(process.env.CLIENT_ORIGIN);

  return {
    nodeEnv: process.env.NODE_ENV || 'development',
    port: Number(process.env.PORT) || 5000,
    clientOrigin: clientOrigins[0],
    clientOrigins,
    mongodbUri: process.env.MONGODB_URI,
    jwtSecret,
    jwtAccessExpiresIn,
    jwtRefreshExpiresIn,
    accessTokenTtlSec,
    cookieSecure,
    cookieSameSite,
    cookieDomain: process.env.COOKIE_DOMAIN || undefined,
    accessCookieName: process.env.ACCESS_COOKIE_NAME || 'rms_access',
    refreshCookieName: process.env.REFRESH_COOKIE_NAME || 'rms_refresh',
    csrfCookieName: process.env.CSRF_COOKIE_NAME || 'rms_csrf',
  };
}

export const env = loadEnv();
