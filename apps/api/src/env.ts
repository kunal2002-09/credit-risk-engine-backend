import dotenv from 'dotenv';
import path from 'path';

const envPath = path.resolve(__dirname, '../../../.env');
dotenv.config({ path: envPath });

type EnvConfig = {
  port: number;
  databaseUrl: string;
  redisUrl: string;
};

const parseEnv = (): EnvConfig => {
  const { PORT, DATABASE_URL, REDIS_URL } = process.env;

  if (!DATABASE_URL) {
    throw new Error('DATABASE_URL is required');
  }
  if (!REDIS_URL) {
    throw new Error('REDIS_URL is required');
  }

  return {
    port: PORT ? Number(PORT) : 3000,
    databaseUrl: DATABASE_URL,
    redisUrl: REDIS_URL,
  };
};

export const env = parseEnv();
