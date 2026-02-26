import fp from 'fastify-plugin';
import { Pool } from 'pg';
import { env } from '../env';
import type { FastifyInstance } from 'fastify';

const pool = new Pool({ connectionString: env.databaseUrl });

export default fp(async (fastify: FastifyInstance) => {
  fastify.decorate('db', pool);

  fastify.addHook('onClose', async () => {
    await pool.end();
  });
});
