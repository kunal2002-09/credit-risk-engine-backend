import fp from 'fastify-plugin';
import Redis from 'ioredis';
import { env } from '../env';
import type { FastifyInstance } from 'fastify';

const isTls = env.redisUrl.startsWith('rediss://');

const redis = new Redis(env.redisUrl, {
  maxRetriesPerRequest: null,
  tls: isTls ? {} : undefined,
});

export default fp(async (fastify: FastifyInstance) => {
  const log = fastify.log.child({ service: 'redis' });

  redis.on('connect', () => log.info('Redis connecting'));
  redis.on('ready', () => log.info('Redis ready'));
  redis.on('close', () => log.warn('Redis connection closed'));
  redis.on('end', () => log.warn('Redis connection ended'));
  redis.on('error', (err) => log.error({ err }, 'Redis error'));

  try {
    await redis.ping();
    log.info('Redis ping successful');
  } catch (err) {
    log.error({ err }, 'Redis ping failed');
    // Fail fast in production-style envs
    throw err;
  }

  fastify.decorate('redis', redis);

  fastify.addHook('onClose', async () => {
    await redis.quit();
  });
});
