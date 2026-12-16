import { MongoMemoryReplSet } from 'mongodb-memory-server';
import bcrypt from 'bcryptjs';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import { UserModel } from './models/User.js';
import { seedSyllabusForUser } from './services/seedUserSyllabus.js';

async function startDevWithMemoryMongo() {
  const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const uri = replSet.getUri();
  await connectDB(uri);
  logger.info({ uri }, 'Started in-memory MongoDB replica set for local dev');

  const demoEmail = 'aspirant@gate2027.dev';
  let user = await UserModel.findOne({ email: demoEmail });
  if (!user) {
    const passwordHash = await bcrypt.hash('GateSprint2027!', 12);
    user = await UserModel.create({
      email: demoEmail,
      passwordHash,
      name: 'GATE 2027 Dual Aspirant',
    });
  }
  await seedSyllabusForUser(user._id);

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, 'GATE-OS 2027 API listening (in-memory MongoDB)');
  });

  const shutdown = async () => {
    server.close();
    await replSet.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startDevWithMemoryMongo().catch((err) => {
  logger.error({ err }, 'Failed to start dev memory server');
  process.exit(1);
});
