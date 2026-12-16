import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { authRouter } from './routes/auth.js';
import { targetsRouter } from './routes/targets.js';
import { topicsRouter } from './routes/topics.js';
import { pyqsRouter } from './routes/pyqs.js';
import { mocksRouter } from './routes/mocks.js';
import { wellbeingRouter } from './routes/wellbeing.js';
import { assistantRouter } from './routes/assistant.js';
import { syncRouter } from './routes/sync.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  if (env.NODE_ENV !== 'test') {
    app.use(pinoHttp({ logger }));
  }

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 240,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      success: true,
      data: { status: 'ok', service: 'gate-os-2027-api', timestamp: new Date().toISOString() },
    });
  });

  app.use('/api/v1/auth', authLimiter, authRouter);
  app.use('/api/v1/targets', apiLimiter, targetsRouter);
  app.use('/api/v1', apiLimiter, topicsRouter);
  app.use('/api/v1/pyqs', apiLimiter, pyqsRouter);
  app.use('/api/v1/mocks', apiLimiter, mocksRouter);
  app.use('/api/v1', apiLimiter, wellbeingRouter);
  app.use('/api/v1', apiLimiter, assistantRouter);
  app.use('/api/v1/sync', apiLimiter, syncRouter);

  app.use(errorHandler);
  return app;
}
