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
  app.post('/v1/applications', async (_request, reply) => {
    const applicationId = randomUUID();
    try {
      await app.db.query('INSERT INTO applications (id, status) VALUES ($1, $2)', [
        applicationId,
        'draft',
      ]);
      // TODO: add authenticated user ownership linkage when auth is introduced
      return reply.code(201).send({ applicationId });
    } catch (err) {
      app.log.error({ err }, 'Failed to create application');
      return reply.code(500).send({ error: 'Unable to create application' });
    }
  });

  app.post('/v1/applications/:id/financial-snapshots', async (request, reply) => {
    const paramsSchema = z.object({ id: z.string().uuid() });
    console.debug('🚀 ~ registerApplicationRoutes ~ paramsSchema:', request.params);
    const { id: applicationId } = paramsSchema.parse(request.params);
    console.debug('🚀 ~ registerApplicationRoutes ~ request.body:', request.body);
    const body = FinancialSnapshotSchema.parse(request.body);
    console.debug('🚀 ~ registerApplicationRoutes ~ body:', body);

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
