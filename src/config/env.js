import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';

dotenv.config();

const required = ['MONGODB_URI', 'JWT_SECRET'];

function loadEnv() {
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  const jwtSecret = process.env.JWT_SECRET;
  const jwtAccessExpiresIn = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
  const jwtRefreshExpiresIn = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

  /** One JWT sign at boot — avoids decoding every login/refresh to get expiresIn. */
  const accessTokenTtlSec = (() => {
    const t = jwt.sign({ _boot: 1 }, jwtSecret, { expiresIn: jwtAccessExpiresIn });
    const d = jwt.decode(t);
    if (d && typeof d.iat === 'number' && typeof d.exp === 'number') {
      return Math.max(1, d.exp - d.iat);
    }
    return 900;
  })();

  return {
    nodeEnv: process.env.NODE_ENV || 'development',
    port: Number(process.env.PORT) || 5000,
    clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    mongodbUri: process.env.MONGODB_URI,
    jwtSecret,
    jwtAccessExpiresIn,
    jwtRefreshExpiresIn,
    accessTokenTtlSec,
  };
}

export const env = loadEnv();
