import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

export async function connectDB(uri?: string): Promise<void> {
  const targetUri = uri || env.MONGODB_URI;
  await mongoose.connect(targetUri, {
    maxPoolSize: 20, // Well inside Atlas M0 500-connection ceiling
  });
  logger.info({ db: mongoose.connection.name }, 'Connected to MongoDB');
}
