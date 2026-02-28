"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeScore = exports.BureauSnapshotSchema = exports.BankSnapshotSchema = void 0;
const zod_1 = require("zod");
exports.BankSnapshotSchema = zod_1.z.object({
    monthlyIncome: zod_1.z.number().positive(),
    incomeVariancePct: zod_1.z.number().min(0),
    monthlyEMI: zod_1.z.number().min(0),
    avgBalance: zod_1.z.number().min(0),
    bouncedPaymentsLast90d: zod_1.z.number().int().min(0),
    txnVelocityLast24h: zod_1.z.number().min(0),
});
exports.BureauSnapshotSchema = zod_1.z.object({
    bureauScore: zod_1.z.number().min(300).max(900),
    delinquenciesLast12m: zod_1.z.number().int().min(0),
    creditHistoryMonths: zod_1.z.number().int().min(0),
    utilizationPct: zod_1.z.number().min(0).max(100),
});
const clamp = (value, min, max) => {
    if (value < min)
        return min;
    if (value > max)
        return max;
    return value;
};
const computeScore = ({ bankSnapshot, bureauSnapshot }) => {
    let score = 650;
    const reasons = [];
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
        }
        else if (bureauSnapshot.creditHistoryMonths < 24) {
            score -= 25;
        }
        if (bureauSnapshot.utilizationPct > 75) {
            score -= 60;
            reasons.push('High credit utilization');
        }
        else if (bureauSnapshot.utilizationPct > 50) {
            score -= 30;
            reasons.push('Elevated credit utilization');
        }
        else if (bureauSnapshot.utilizationPct < 20) {
            score += 10;
        }
    }
    else {
        reasons.push('Missing bureau data');
        score -= 40;
    }
    if (bankSnapshot) {
        const monthlyIncome = bankSnapshot.monthlyIncome;
        const dti = monthlyIncome === 0 ? 1 : bankSnapshot.monthlyEMI / monthlyIncome;
        if (dti > 0.6) {
            score -= 80;
            reasons.push('Debt-to-income ratio above 60%');
        }
        else if (dti > 0.5) {
            score -= 60;
            reasons.push('Debt-to-income ratio above 50%');
        }
        else if (dti > 0.4) {
            score -= 40;
            reasons.push('Debt-to-income ratio above 40%');
        }
        else if (dti > 0.35) {
            score -= 20;
            reasons.push('Debt-to-income ratio above 35%');
        }
        else {
            score += 10;
        }
        if (bankSnapshot.incomeVariancePct > 25) {
            score -= 30;
            reasons.push('Income volatility');
        }
        else if (bankSnapshot.incomeVariancePct < 10) {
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
    }
    else {
        reasons.push('Missing bank data');
        score -= 40;
    }
    score = clamp(score, 300, 900);
    let decision = 'reject';
    if (score >= 740) {
        decision = 'approve';
    }
    else if (score >= 680) {
        decision = 'review';
    }
    return {
        score,
        decision,
        reasons,
        modelVersion: 'v1.0.0',
    };
};
exports.computeScore = computeScore;
