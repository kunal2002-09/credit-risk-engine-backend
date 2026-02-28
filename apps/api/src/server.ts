import fastify from 'fastify';
import { randomUUID } from 'crypto';
import { env } from './env';
import postgresPlugin from './plugins/postgres';
import redisPlugin from './plugins/redis';
import queuePlugin from './plugins/queue';
import { registerApplicationRoutes } from './routes/applications';
import cors from '@fastify/cors';

const buildServer = () => {
  const app = fastify({ logger: true });

  app.addHook('onRequest', (request, _reply, done) => {
    // Ensure a request id for correlation
    if (!request.id) {
      // fastify assigns one by default, but safeguard if logger is customized
      (request as unknown as { id: string }).id = randomUUID();
    }
    done();
  });

  app.register(postgresPlugin);
  app.register(redisPlugin);
  app.register(queuePlugin);

  app.register(async (appInstance) => {
    registerApplicationRoutes(appInstance);
  });
  app.register(cors, {
    origin: [/^http:\/\/localhost(?::\d+)?$/],
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['content-type', 'x-user-id'],
  });

  app.get('/health', async () => ({ status: 'ok' }));

  // registerApplicationRoutes(app);

  return app;
};

const start = async () => {
  const app = buildServer();
  try {
    await app.listen({ port: env.port, host: '0.0.0.0' });
    app.log.info(`API listening on port ${env.port}`);
  } catch (err) {
    app.log.error({ err }, 'Failed to start server');
    process.exit(1);
  }
};

void start();
