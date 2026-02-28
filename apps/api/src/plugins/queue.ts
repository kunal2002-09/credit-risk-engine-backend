import fp from 'fastify-plugin';
import { Queue } from 'bullmq';
import { env } from '../env';
import type { FastifyInstance } from 'fastify';

const queueConnection = {
  url: env.redisUrl,
  maxRetriesPerRequest: null,
  tls: env.redisUrl.startsWith('rediss://') ? {} : undefined,
};

const queue = new Queue('risk', {
  connection: queueConnection,
});

export default fp(async (fastify: FastifyInstance) => {
  fastify.decorate('riskQueue', queue);

  fastify.addHook('onClose', async () => {
    await queue.close();
  });
});
