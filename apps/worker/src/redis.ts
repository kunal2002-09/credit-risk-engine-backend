import Redis from 'ioredis';
import { env } from './env';

export const redisConnection = new Redis({
  host: env.redisHost,
  port: env.redisPort,
  maxRetriesPerRequest: null, // required by BullMQ for blocking commands
});
