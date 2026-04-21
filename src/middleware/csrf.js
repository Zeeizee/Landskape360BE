import crypto from 'crypto';
import { env } from '../config/env.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function readTokenCookie(req) {
  return req.cookies?.[env.csrfCookieName] ?? null;
}

export function generateCsrfToken() {
  return crypto.randomBytes(24).toString('base64url');
}

export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  if (req.path === '/auth/login') return next();
  if (req.path === '/auth/refresh') return next();

  const csrfHeader = req.get('x-csrf-token');
  const csrfCookie = readTokenCookie(req);

  if (!csrfHeader || !csrfCookie || csrfHeader !== csrfCookie) {
    return res.status(403).json({
      success: false,
      message: 'CSRF token missing or invalid',
    });
  }

  next();
}
