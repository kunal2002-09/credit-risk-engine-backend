import { z } from 'zod';

export const BankSnapshotSchema = z.object({
  monthlyIncome: z.number().positive(),
  monthlyDebt: z.number().min(0),
  delinquencies: z.number().int().min(0),
  employmentMonths: z.number().int().min(0),
});

export const BureauSnapshotSchema = z.object({
  creditScore: z.number().min(300).max(900),
  inquiries: z.number().int().min(0),
  publicRecords: z.number().int().min(0),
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
    const bureauDelta = bureauSnapshot.creditScore - 650;
    score += Math.round(bureauDelta * 0.3);

    if (bureauSnapshot.inquiries > 3) {
      const inquiryPenalty = (bureauSnapshot.inquiries - 3) * 15;
      score -= inquiryPenalty;
      reasons.push('High recent credit inquiries');
    }

    if (bureauSnapshot.publicRecords > 0) {
      const publicRecordPenalty = bureauSnapshot.publicRecords * 40;
      score -= publicRecordPenalty;
      reasons.push('Derogatory public records');
    }
  } else {
    reasons.push('Missing bureau data');
    score -= 40;
  }

  if (bankSnapshot) {
    const { monthlyDebt, monthlyIncome } = bankSnapshot;
    const dti = monthlyIncome === 0 ? 1 : monthlyDebt / monthlyIncome;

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

    if (bankSnapshot.employmentMonths >= 48) {
      score += 20;
    } else if (bankSnapshot.employmentMonths >= 24) {
      score += 10;
    } else if (bankSnapshot.employmentMonths < 12) {
      score -= 30;
      reasons.push('Short employment history');
    }

    if (bankSnapshot.delinquencies > 0) {
      const delinquencyPenalty = Math.min(bankSnapshot.delinquencies * 25, 150);
      score -= delinquencyPenalty;
      reasons.push('Recent delinquencies');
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
