import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { UserModel } from './models/User.js';
import { seedSyllabusForUser } from './services/seedUserSyllabus.js';
import { logger } from './utils/logger.js';

async function runSeed() {
  await connectDB();

  const demoEmail = 'aspirant@gate2027.dev';
  let user = await UserModel.findOne({ email: demoEmail });
  if (!user) {
    const passwordHash = await bcrypt.hash('GateSprint2027!', 12);
    user = await UserModel.create({
      email: demoEmail,
      passwordHash,
      name: 'GATE 2027 Dual Aspirant',
    });
    logger.info({ email: demoEmail }, 'Created demo aspirant account');
  }

  const seededTopics = await seedSyllabusForUser(user._id);
  logger.info({ seededTopics }, 'Seeded GATE 2027 CS + DA syllabus nodes');

  await mongoose.disconnect();
  logger.info('Seed complete.');
}

runSeed().catch((err) => {
  logger.error({ err }, 'Seed failed');
  process.exit(1);
});
