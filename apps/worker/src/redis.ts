import Redis from 'ioredis';
import { env } from './env';

const redisConnection = new Redis(env.redisUrl, {
  maxRetriesPerRequest: null,
  tls: env.redisUrl.startsWith('rediss://') ? {} : undefined,
});

redisConnection.on('error', (err) => {
  // eslint-disable-next-line no-console
  console.error('Redis error', err);
});

export { redisConnection };
