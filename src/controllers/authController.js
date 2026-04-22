import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { signAccessToken } from '../utils/jwt.js';
import { hashToken, generateRefreshToken } from '../utils/tokens.js';
import { parseDurationMs } from '../utils/duration.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { generateCsrfToken } from '../middleware/csrf.js';

function toPublicUser(user) {
  const id = user._id != null ? user._id.toString() : String(user.id);
  return {
    id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

function issueAccessAndRefresh(userId, role) {
  const accessToken = signAccessToken({
    sub: userId.toString(),
    role,
  });
  return { accessToken };
}

async function persistRefresh(userId, familyId, refreshTtlMs) {
  const refreshRaw = generateRefreshToken();
  const tokenHash = hashToken(refreshRaw);
  await RefreshToken.create({
    userId,
    familyId,
    tokenHash,
    expiresAt: new Date(Date.now() + refreshTtlMs),
  });
  return refreshRaw;
}

async function issueSession(user) {
  const familyId = new mongoose.Types.ObjectId();
  const refreshTtlMs = parseDurationMs(env.jwtRefreshExpiresIn);

  const refreshToken = await persistRefresh(user._id, familyId, refreshTtlMs);
  const { accessToken } = issueAccessAndRefresh(user._id, user.role);

  return {
    accessToken,
    refreshToken,
    expiresIn: env.accessTokenTtlSec,
    user: toPublicUser(user),
  };
}

function normalizeSameSite(value) {
  const v = String(value || '').toLowerCase();
  if (v === 'strict') return 'strict';
  if (v === 'none') return 'none';
  return 'lax';
}

function cookieOptions(maxAgeMs, { httpOnly = true } = {}) {
  return {
    httpOnly,
    secure: env.cookieSecure,
    sameSite: normalizeSameSite(env.cookieSameSite),
    domain: env.cookieDomain,
    path: '/',
    maxAge: maxAgeMs,
  };
}

function setSessionCookies(res, session) {
  const accessTtlMs = parseDurationMs(env.jwtAccessExpiresIn);
  const refreshTtlMs = parseDurationMs(env.jwtRefreshExpiresIn);
  const csrfToken = generateCsrfToken();

  res.cookie(
    env.accessCookieName,
    session.accessToken,
    cookieOptions(accessTtlMs, { httpOnly: true })
  );
  res.cookie(
    env.refreshCookieName,
    session.refreshToken,
    cookieOptions(refreshTtlMs, { httpOnly: true })
  );
  res.cookie(env.csrfCookieName, csrfToken, cookieOptions(refreshTtlMs, { httpOnly: false }));
  return csrfToken;
}

function ensureCsrfCookie(req, res) {
  const refreshTtlMs = parseDurationMs(env.jwtRefreshExpiresIn);
  const csrfFromCookie = req.cookies?.[env.csrfCookieName];
  if (csrfFromCookie && typeof csrfFromCookie === 'string') {
    return csrfFromCookie;
  }

  const csrfToken = generateCsrfToken();
  res.cookie(env.csrfCookieName, csrfToken, cookieOptions(refreshTtlMs, { httpOnly: false }));
  return csrfToken;
}

function clearSessionCookies(res) {
  const clearOptions = {
    secure: env.cookieSecure,
    sameSite: normalizeSameSite(env.cookieSameSite),
    domain: env.cookieDomain,
    path: '/',
  };

  res.clearCookie(env.accessCookieName, clearOptions);
  res.clearCookie(env.refreshCookieName, clearOptions);
  res.clearCookie(env.csrfCookieName, clearOptions);
}

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({
      success: false,
      message: 'Invalid email or password',
    });
  }

  if (!user.isActive) {
    return res.status(403).json({
      success: false,
      message: 'Account is disabled',
    });
  }

  const session = await issueSession(user);
  const csrfToken = setSessionCookies(res, session);

  res.json({
    success: true,
    data: {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresIn: session.expiresIn,
      user: session.user,
      csrfToken,
    },
  });
});

async function buildRotatedTokens(doc) {
  const user = await User.findById(doc.userId).select('name email role isActive').lean();
  if (!user || !user.isActive) {
    await RefreshToken.deleteMany({ familyId: doc.familyId });
    const err = new Error('User inactive or removed');
    err.statusCode = 401;
    throw err;
  }

  const refreshTtlMs = parseDurationMs(env.jwtRefreshExpiresIn);
  const refreshToken = await persistRefresh(user._id, doc.familyId, refreshTtlMs);
  const { accessToken } = issueAccessAndRefresh(user._id, user.role);

  return {
    accessToken,
    refreshToken,
    expiresIn: env.accessTokenTtlSec,
  };
}

export const refresh = asyncHandler(async (req, res) => {
  const raw = req.cookies?.[env.refreshCookieName] ?? req.body?.refreshToken;
  if (!raw || typeof raw !== 'string') {
    return res.status(400).json({
      success: false,
      message: 'Refresh token is required',
    });
  }

  const tokenHash = hashToken(raw.trim());
  const now = new Date();

  const doc = await RefreshToken.findOneAndUpdate(
    { tokenHash, replacedAt: null, expiresAt: { $gt: now } },
    { $set: { replacedAt: now } },
    { new: true }
  );

  if (doc) {
    const tokens = await buildRotatedTokens(doc);
    const csrfToken = setSessionCookies(res, tokens);
    return res.json({
      success: true,
      data: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresIn: tokens.expiresIn,
        csrfToken,
      },
    });
  }

  const found = await RefreshToken.findOne({ tokenHash }).select('familyId replacedAt').lean();
  if (found?.replacedAt) {
    await RefreshToken.deleteMany({ familyId: found.familyId });
    return res.status(401).json({
      success: false,
      message: 'Refresh token reuse detected — session revoked',
    });
  }

  return res.status(401).json({
    success: false,
    message: 'Invalid or expired refresh token',
  });
});

export const logout = asyncHandler(async (req, res) => {
  const raw = req.cookies?.[env.refreshCookieName] ?? req.body?.refreshToken;
  if (raw && typeof raw === 'string') {
    const tokenHash = hashToken(raw.trim());
    const doc = await RefreshToken.findOne({ tokenHash }).select('familyId').lean();
    if (doc) {
      await RefreshToken.deleteMany({ familyId: doc.familyId });
    }
  }

  clearSessionCookies(res);
  res.json({ success: true, message: 'Logged out' });
});

export const me = asyncHandler(async (req, res) => {
  const csrfToken = ensureCsrfCookie(req, res);
  res.json({
    success: true,
    data: { user: toPublicUser(req.user), csrfToken },
  });
});
