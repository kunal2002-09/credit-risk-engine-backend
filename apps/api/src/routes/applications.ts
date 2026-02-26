import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { BankSnapshotSchema, BureauSnapshotSchema } from '@credit-risk-engine/shared';

const FinancialSnapshotSchema = z.discriminatedUnion('source', [
  z.object({
    source: z.literal('bank'),
    payload: BankSnapshotSchema,
  }),
  z.object({
    source: z.literal('bureau'),
    payload: BureauSnapshotSchema,
  }),
]);

type FinancialSnapshot = z.infer<typeof FinancialSnapshotSchema>;

export const registerApplicationRoutes = (app: FastifyInstance) => {
  const userHeaderSchema = z.object({ 'x-user-id': z.string().uuid() });

  app.post('/v1/applications', async (request, reply) => {
    const { 'x-user-id': userId } = userHeaderSchema.parse(request.headers);
    const applicationId = randomUUID();
    try {
      await app.db.query(
        'INSERT INTO users (id, email, password_hash) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING',
        [userId, `${userId}@example.local`, 'dev-placeholder'],
      );

      await app.db.query('INSERT INTO applications (id, user_id, status) VALUES ($1, $2, $3)', [
        applicationId,
        userId,
        'draft',
      ]);
      return reply.code(201).send({ applicationId });
    } catch (err) {
      app.log.error({ err, userId, applicationId }, 'Failed to create application');
      return reply.code(500).send({ error: 'Unable to create application' });
    }
  });

  app.get('/v1/applications', async (request, reply) => {
    const { 'x-user-id': userId } = userHeaderSchema.parse(request.headers);
    try {
      const result = await app.db.query<{ id: string; status: string; created_at: Date }>(
        'SELECT id, status, created_at FROM applications WHERE user_id = $1 ORDER BY created_at DESC',
        [userId],
      );

      return reply.send({
        items: result.rows.map((row) => ({
          id: row.id,
          status: row.status,
          createdAt: row.created_at.toISOString(),
        })),
      });
    } catch (err) {
      app.log.error({ err, userId }, 'Failed to list applications');
      return reply.code(500).send({ error: 'Unable to fetch applications' });
    }
  });

  app.delete('/v1/applications/:id', async (request, reply) => {
    const paramsSchema = z.object({ id: z.string().uuid() });
    const { id: applicationId } = paramsSchema.parse(request.params);
    const { 'x-user-id': userId } = userHeaderSchema.parse(request.headers);

    try {
      const result = await app.db.query('DELETE FROM applications WHERE id = $1 AND user_id = $2', [
        applicationId,
        userId,
      ]);

      if (result.rowCount === 0) {
        return reply.code(404).send({ error: 'Application not found' });
      }

      return reply.send({ deleted: true });
    } catch (err) {
      app.log.error({ err, userId, applicationId }, 'Failed to delete application');
      return reply.code(500).send({ error: 'Unable to delete application' });
    }
  });

  app.post('/v1/applications/:id/financial-snapshots', async (request, reply) => {
    const paramsSchema = z.object({ id: z.string().uuid() });
    const { id: applicationId } = paramsSchema.parse(request.params);
    const body = FinancialSnapshotSchema.parse(request.body);

    try {
      await app.db.query(
        'INSERT INTO financial_snapshots (id, application_id, source, payload_json) VALUES ($1, $2, $3, $4)',
        [randomUUID(), applicationId, body.source, body.payload],
      );

      await app.riskQueue.add(
        'scoreApplication',
        { applicationId },
        {
          removeOnComplete: true,
          removeOnFail: false,
        },
      );

      // TODO: implement idempotency keys to avoid duplicate snapshots
      return reply.code(202).send({ accepted: true });
    } catch (err) {
      app.log.error({ err }, 'Failed to create financial snapshot');
      return reply.code(500).send({ error: 'Unable to save snapshot' });
    }
  });

  app.get('/v1/applications/:id/score', async (request, reply) => {
    const paramsSchema = z.object({ id: z.string().uuid() });
    const { id: applicationId } = paramsSchema.parse(request.params);

    try {
      const result = await app.db.query<{
        score: number;
        decision: string;
        reasons: string[];
        model_version: string;
        computed_at: Date;
      }>(
        'SELECT score, decision, reasons, model_version, computed_at FROM risk_scores WHERE application_id = $1 ORDER BY computed_at DESC LIMIT 1',
        [applicationId],
      );

      if (result.rowCount === 0) {
        return reply.code(404).send({ error: 'Score not found' });
      }

      const row = result.rows[0];
      return reply.send({
        score: row.score,
        decision: row.decision,
        reasons: row.reasons,
        modelVersion: row.model_version,
        computedAt: row.computed_at,
      });
    } catch (err) {
      app.log.error({ err }, 'Failed to fetch score');
      return reply.code(500).send({ error: 'Unable to fetch score' });
    }
  });
};
