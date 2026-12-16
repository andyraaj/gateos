import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  await connectDB();
  const app = createApp();
  app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, 'GATE-OS 2027 Express API listening');
  });
}

bootstrap().catch((err) => {
  logger.error({ err }, 'Failed to start server');
  process.exit(1);
});
