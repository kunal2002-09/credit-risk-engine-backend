import fp from 'fastify-plugin';
import { Queue } from 'bullmq';
import { env } from '../env';
import type { FastifyInstance } from 'fastify';

const queue = new Queue('risk', {
  connection: { host: env.redisHost, port: env.redisPort, maxRetriesPerRequest: null },
});

export default fp(async (fastify: FastifyInstance) => {
  fastify.decorate('riskQueue', queue);

  fastify.addHook('onClose', async () => {
    await queue.close();
  });
});
