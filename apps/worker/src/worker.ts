import { Worker } from 'bullmq';
import { randomUUID } from 'crypto';
import pino from 'pino';
import { dbPool } from './db';
import { redisConnection } from './redis';
import {
  BankSnapshotSchema,
  BureauSnapshotSchema,
  computeScore,
  ScoreResult,
} from '@credit-risk-engine/shared';

const logger = pino({ level: 'info' });

const riskWorker = new Worker(
  'risk',
  async (job) => {
    if (job.name !== 'scoreApplication') {
      logger.warn({ jobName: job.name }, 'Unknown job name');
      return;
    }

    const { applicationId } = job.data as { applicationId: string };

    logger.info({ applicationId }, 'Computing risk score');

    const client = await dbPool.connect();
    try {
      const bankResult = await client.query<{ payload_json: unknown }>(
        'SELECT payload_json FROM financial_snapshots WHERE application_id = $1 AND source = $2 ORDER BY created_at DESC LIMIT 1',
        [applicationId, 'bank'],
      );

      const bureauResult = await client.query<{ payload_json: unknown }>(
        'SELECT payload_json FROM financial_snapshots WHERE application_id = $1 AND source = $2 ORDER BY created_at DESC LIMIT 1',
        [applicationId, 'bureau'],
      );

      const bankSnapshot = bankResult.rowCount
        ? BankSnapshotSchema.parse(bankResult.rows[0].payload_json)
        : undefined;
      const bureauSnapshot = bureauResult.rowCount
        ? BureauSnapshotSchema.parse(bureauResult.rows[0].payload_json)
        : undefined;

      const score: ScoreResult = computeScore({ bankSnapshot, bureauSnapshot });

      await client.query(
        'INSERT INTO risk_scores (id, application_id, score, decision, reasons, model_version) VALUES ($1, $2, $3, $4, $5, $6)',
        [randomUUID(), applicationId, score.score, score.decision, score.reasons, score.modelVersion],
      );

      logger.info({ applicationId, score: score.score, decision: score.decision }, 'Score stored');
      // TODO: emit metrics event for score latency and distribution
    } catch (err) {
      logger.error({ err }, 'Failed processing score');
      throw err;
    } finally {
      client.release();
    }
  },
  { connection: redisConnection },
);

const shutdown = async () => {
  logger.info('Shutting down worker');
  await riskWorker.close();
  await redisConnection.quit();
  await dbPool.end();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
