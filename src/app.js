import express from 'express';
import path from 'path';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { csrfProtection } from './middleware/csrf.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    // Must echo a concrete Origin when credentials: true — never use * or browsers will not send cookies.
    origin(origin, callback) {
      if (!origin) {
        callback(null, true);
        return;
      }
      if (env.clientOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
  })
);
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));

const authLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
 
  skip: () => env.nodeEnv !== 'production',
  message: {
    success: false,
    message: 'Too many requests, please try again later.',
  },
});

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'real-estate-society-api' });
});

app.use('/api/v1', authLimiter, csrfProtection, routes);





app.use(notFoundHandler);
app.use(errorHandler);

export default app;
