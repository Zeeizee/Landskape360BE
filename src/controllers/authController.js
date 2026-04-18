import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { signAccessToken } from '../utils/jwt.js';
import { hashToken, generateRefreshToken } from '../utils/tokens.js';
import { parseDurationMs } from '../utils/duration.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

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

  res.json({
    success: true,
    data: session,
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
  const raw = req.body?.refreshToken;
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
    return res.json({
      success: true,
      data: tokens,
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
  const raw = req.body?.refreshToken;
  if (raw && typeof raw === 'string') {
    const tokenHash = hashToken(raw.trim());
    const doc = await RefreshToken.findOne({ tokenHash }).select('familyId').lean();
    if (doc) {
      await RefreshToken.deleteMany({ familyId: doc.familyId });
    }
  }

  res.json({ success: true, message: 'Logged out' });
});

export const me = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: { user: toPublicUser(req.user) },
  });
});
