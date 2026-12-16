import dotenv from 'dotenv';

dotenv.config();

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || 4000),
  MONGODB_URI:
    process.env.MONGODB_URI || 'mongodb://localhost:27017/gate_os_2027?replicaSet=rs0',
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  JWT_ACCESS_SECRET:
    process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-in-production-64chars',
  JWT_REFRESH_SECRET:
    process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-in-production-64chars',
  LLM_PROVIDER: process.env.LLM_PROVIDER || 'openai',
  LLM_API_KEY: process.env.LLM_API_KEY || '',
  LLM_MODEL: process.env.LLM_MODEL || 'gpt-4o-mini',
};
