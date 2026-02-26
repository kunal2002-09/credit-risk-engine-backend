import fp from 'fastify-plugin';
import Redis from 'ioredis';
import { env } from '../env';
import type { FastifyInstance } from 'fastify';

const redis = new Redis({
  host: env.redisHost,
  port: env.redisPort,
  maxRetriesPerRequest: null,
});

export default fp(async (fastify: FastifyInstance) => {
  fastify.decorate('redis', redis);

  fastify.addHook('onClose', async () => {
    await redis.quit();
  });
});
