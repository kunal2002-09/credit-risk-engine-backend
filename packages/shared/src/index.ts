import { z } from 'zod';

export const BankSnapshotSchema = z.object({
  monthlyIncome: z.number().positive(),
  incomeVariancePct: z.number().min(0),
  monthlyEMI: z.number().min(0),
  avgBalance: z.number().min(0),
  bouncedPaymentsLast90d: z.number().int().min(0),
  txnVelocityLast24h: z.number().min(0),
});

export const BureauSnapshotSchema = z.object({
  bureauScore: z.number().min(300).max(900),
  delinquenciesLast12m: z.number().int().min(0),
  creditHistoryMonths: z.number().int().min(0),
  utilizationPct: z.number().min(0).max(100),
});

export type BankSnapshot = z.infer<typeof BankSnapshotSchema>;
export type BureauSnapshot = z.infer<typeof BureauSnapshotSchema>;

export type ScoreDecision = 'approve' | 'review' | 'reject';

export type ScoreResult = {
  score: number;
  decision: ScoreDecision;
  reasons: string[];
  modelVersion: string;
};

export type ScoreInput = {
  bankSnapshot?: BankSnapshot;
  bureauSnapshot?: BureauSnapshot;
};

const clamp = (value: number, min: number, max: number): number => {
  if (value < min) return min;
  if (value > max) return max;
  return value;
};

export const computeScore = ({ bankSnapshot, bureauSnapshot }: ScoreInput): ScoreResult => {
  let score = 650;
  const reasons: string[] = [];

  if (bureauSnapshot) {
    const bureauDelta = bureauSnapshot.bureauScore - 650;
    score += Math.round(bureauDelta * 0.35);

    if (bureauSnapshot.delinquenciesLast12m > 0) {
      const delinqPenalty = Math.min(bureauSnapshot.delinquenciesLast12m * 30, 150);
      score -= delinqPenalty;
      reasons.push('Recent delinquencies on bureau');
    }

    if (bureauSnapshot.creditHistoryMonths < 12) {
      score -= 50;
      reasons.push('Thin credit history');
    } else if (bureauSnapshot.creditHistoryMonths < 24) {
      score -= 25;
    }

    if (bureauSnapshot.utilizationPct > 75) {
      score -= 60;
      reasons.push('High credit utilization');
    } else if (bureauSnapshot.utilizationPct > 50) {
      score -= 30;
      reasons.push('Elevated credit utilization');
    } else if (bureauSnapshot.utilizationPct < 20) {
      score += 10;
    }
  } else {
    reasons.push('Missing bureau data');
    score -= 40;
  }

  if (bankSnapshot) {
    const monthlyIncome = bankSnapshot.monthlyIncome;
    const dti = monthlyIncome === 0 ? 1 : bankSnapshot.monthlyEMI / monthlyIncome;
    if (dti > 0.6) {
      score -= 80;
      reasons.push('Debt-to-income ratio above 60%');
    } else if (dti > 0.5) {
      score -= 60;
      reasons.push('Debt-to-income ratio above 50%');
    } else if (dti > 0.4) {
      score -= 40;
      reasons.push('Debt-to-income ratio above 40%');
    } else if (dti > 0.35) {
      score -= 20;
      reasons.push('Debt-to-income ratio above 35%');
    } else {
      score += 10;
    }

    if (bankSnapshot.incomeVariancePct > 25) {
      score -= 30;
      reasons.push('Income volatility');
    } else if (bankSnapshot.incomeVariancePct < 10) {
      score += 10;
    }

    if (bankSnapshot.avgBalance < monthlyIncome * 0.25) {
      score -= 25;
      reasons.push('Low average balance');
    }

    if (bankSnapshot.bouncedPaymentsLast90d > 0) {
      const bouncePenalty = Math.min(bankSnapshot.bouncedPaymentsLast90d * 20, 100);
      score -= bouncePenalty;
      reasons.push('Recent bounced payments');
    }

    if (bankSnapshot.txnVelocityLast24h > 20) {
      score -= 15;
      reasons.push('High short-term transaction velocity');
    }
  } else {
    reasons.push('Missing bank data');
    score -= 40;
  }

  score = clamp(score, 300, 900);

  let decision: ScoreDecision = 'reject';
  if (score >= 740) {
    decision = 'approve';
  } else if (score >= 680) {
    decision = 'review';
  }

  return {
    score,
    decision,
    reasons,
    modelVersion: 'v1.0.0',
  };
};
