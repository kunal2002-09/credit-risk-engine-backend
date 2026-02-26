import dotenv from 'dotenv';
import path from 'path';

const envPath = path.resolve(__dirname, '../../../.env');
dotenv.config({ path: envPath });

type EnvConfig = {
  port: number;
  databaseUrl: string;
  redisHost: string;
  redisPort: number;
};

const parseEnv = (): EnvConfig => {
  const { PORT, DATABASE_URL, REDIS_HOST, REDIS_PORT } = process.env;

  if (!DATABASE_URL) {
    throw new Error('DATABASE_URL is required');
  }

  return {
    port: PORT ? Number(PORT) : 3000,
    databaseUrl: DATABASE_URL,
    redisHost: REDIS_HOST ?? 'localhost',
    redisPort: REDIS_PORT ? Number(REDIS_PORT) : 6379,
  };
};

export const env = parseEnv();
