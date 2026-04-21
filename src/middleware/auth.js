import { verifyAccessToken } from '../utils/jwt.js';
import { User } from '../models/User.js';
import { asyncHandler } from './asyncHandler.js';
import { env } from '../config/env.js';

export const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;
  const bearerToken = header?.startsWith('Bearer ') ? header.slice(7) : null;
  const cookieToken = req.cookies?.[env.accessCookieName] ?? null;
  const token = bearerToken || cookieToken;

  if (!token) {
    const err = new Error('Not authorized, token missing');
    err.statusCode = 401;
    throw err;
  }
  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch {
    const err = new Error('Not authorized, invalid token');
    err.statusCode = 401;
    throw err;
  }

  const user = await User.findById(decoded.sub).select('-passwordHash').lean();
  if (!user || !user.isActive) {
    const err = new Error('Not authorized, user inactive or removed');
    err.statusCode = 401;
    throw err;
  }

  req.user = user;
  next();
});

export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      const err = new Error('Forbidden');
      err.statusCode = 403;
      return next(err);
    }
    next();
  };
}
