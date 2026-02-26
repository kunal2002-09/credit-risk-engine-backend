import type { Pool } from 'pg';
import type { Queue } from 'bullmq';
import type Redis from 'ioredis';

declare module 'fastify' {
  interface FastifyInstance {
    db: Pool;
    redis: Redis;
    riskQueue: Queue;
  }
}
