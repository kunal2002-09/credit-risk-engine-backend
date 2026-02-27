import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BankSnapshotRequest,
  BureauSnapshotRequest,
  getScore,
  submitSnapshot,
  SnapshotSource,
  ScoreResponse,
} from '../api';

const initialBank: BankSnapshotRequest = {
  monthlyIncome: 0,
  incomeVariancePct: 0,
  monthlyEMI: 0,
  avgBalance: 0,
  bouncedPaymentsLast90d: 0,
  txnVelocityLast24h: 0,
};

const initialBureau: BureauSnapshotRequest = {
  bureauScore: 0,
  delinquenciesLast12m: 0,
  creditHistoryMonths: 0,
  utilizationPct: 0,
};

const randInt = (min: number, max: number): number =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const randFloat = (min: number, max: number, decimals = 2): number => {
  const factor = 10 ** decimals;
  return Math.round((Math.random() * (max - min) + min) * factor) / factor;
};

const randomBankSnapshot = (): BankSnapshotRequest => ({
  monthlyIncome: randInt(4000, 12000),
  incomeVariancePct: randInt(5, 30),
  monthlyEMI: randInt(500, 4000),
  avgBalance: randInt(500, 8000),
  bouncedPaymentsLast90d: randInt(0, 3),
  txnVelocityLast24h: randInt(0, 40),
});

const randomBureauSnapshot = (): BureauSnapshotRequest => ({
  bureauScore: randInt(520, 820),
  delinquenciesLast12m: randInt(0, 4),
  creditHistoryMonths: randInt(6, 120),
  utilizationPct: randFloat(5, 95, 1),
});

const ApplicationPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const applicationId = id ?? '';

  const [bankForm, setBankForm] = useState(initialBank);
  const [bureauForm, setBureauForm] = useState(initialBureau);
  const [bankLoading, setBankLoading] = useState(false);
  const [bureauLoading, setBureauLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [score, setScore] = useState<ScoreResponse | null>(null);
  const [scoreStatus, setScoreStatus] = useState<'idle' | 'scoring' | 'ready'>('idle');
  const [pollCount, setPollCount] = useState(0);

  useEffect(() => {
    if (!applicationId) {
      navigate('/');
    }
  }, [applicationId, navigate]);

  useEffect(() => {
    if (applicationId) {
      void fetchScore();
    }
  }, [applicationId]);

  const updateNumber =
    <T extends Record<string, number>>(
      setter: Dispatch<SetStateAction<T>>,
      key: keyof T,
    ) =>
    (e: ChangeEvent<HTMLInputElement>) => {
      setter((prev) => ({ ...prev, [key]: Number(e.target.value) }));
    };

  const handleSubmit = async (source: SnapshotSource) => {
    setError(null);
    setNotice(null);
    const isBank = source === 'bank';
    isBank ? setBankLoading(true) : setBureauLoading(true);
    try {
      await submitSnapshot(applicationId, source, isBank ? bankForm : bureauForm);
      setNotice(`${source === 'bank' ? 'Bank' : 'Bureau'} snapshot submitted`);
      setScoreStatus('scoring');
      setPollCount(0);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      isBank ? setBankLoading(false) : setBureauLoading(false);
    }
  };

  const fetchScore = async () => {
    try {
      const res = await getScore(applicationId);
      setScore(res);
      setScoreStatus('ready');
    } catch (err) {
      if ((err as Error).message === 'Score not found') {
        // keep idle
      } else {
        setError((err as Error).message);
      }
    }
  };

  useEffect(() => {
    if (scoreStatus === 'scoring' && pollCount < 20) {
      const timer = setTimeout(async () => {
        await fetchScore();
        setPollCount((c) => c + 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [scoreStatus, pollCount]);

  const decisionBadge = useMemo(() => {
    if (!score) return null;
    return <span className={`badge ${score.decision}`}>{score.decision.toUpperCase()}</span>;
  }, [score]);

  return (
    <div className="container">
      <div className="header">
        <div>
          <h1 className="title">Application Dashboard</h1>
          <p className="subtitle">Application ID: {applicationId}</p>
        </div>
        <div className="actions">
          <button className="button secondary" onClick={() => navigate('/')}>Back</button>
          <button className="button secondary" onClick={fetchScore}>Refresh Score</button>
        </div>
      </div>

      <div className="grid two-col">
        <div className="card">
          <h2>Bank Snapshot</h2>
          <div className="form-grid">
            {(
              [
                ['monthlyIncome', 'Monthly Income'],
                ['incomeVariancePct', 'Income Variance %'],
                ['monthlyEMI', 'Monthly EMI'],
                ['avgBalance', 'Average Balance'],
                ['bouncedPaymentsLast90d', 'Bounced Payments (90d)'],
                ['txnVelocityLast24h', 'Txn Velocity (24h)'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="field">
                <span className="label">{label}</span>
                <input
                  className="input"
                  type="number"
                  value={bankForm[key]}
                  onChange={updateNumber(setBankForm, key)}
                  min={0}
                  step="0.01"
                />
              </label>
            ))}
            <div className="actions">
              <button
                className="button secondary"
                type="button"
                onClick={() => setBankForm(randomBankSnapshot())}
                disabled={bankLoading}
              >
                Random data
              </button>
              <button className="button" onClick={() => handleSubmit('bank')} disabled={bankLoading}>
                {bankLoading ? 'Submitting...' : 'Submit Bank Snapshot'}
              </button>
            </div>
          </div>
        </div>

        <div className="card">
          <h2>Bureau Snapshot</h2>
          <div className="form-grid">
            {(
              [
                ['bureauScore', 'Bureau Score'],
                ['delinquenciesLast12m', 'Delinquencies (12m)'],
                ['creditHistoryMonths', 'Credit History (months)'],
                ['utilizationPct', 'Utilization %'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="field">
                <span className="label">{label}</span>
                <input
                  className="input"
                  type="number"
                  value={bureauForm[key]}
                  onChange={updateNumber(setBureauForm, key)}
                  min={0}
                  step="0.01"
                />
              </label>
            ))}
            <div className="actions">
              <button
                className="button secondary"
                type="button"
                onClick={() => setBureauForm(randomBureauSnapshot())}
                disabled={bureauLoading}
              >
                Random data
              </button>
              <button className="button" onClick={() => handleSubmit('bureau')} disabled={bureauLoading}>
                {bureauLoading ? 'Submitting...' : 'Submit Bureau Snapshot'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="header" style={{ alignItems: 'center' }}>
            <div>
              <h2>Score</h2>
              <p className="status-text">
                Status:{' '}
                {scoreStatus === 'ready'
                  ? 'Ready'
                  : scoreStatus === 'scoring'
                    ? 'Scoring...'
                    : 'No score yet'}
              </p>
            </div>
            {decisionBadge}
          </div>

          {score ? (
            <div>
              <div className="score-value">{score.score}</div>
              <p className="status-text">Model {score.modelVersion}</p>
              <p className="status-text">Computed at: {new Date(score.computedAt).toLocaleString()}</p>
              <h3>Reasons</h3>
              {score.reasons.length === 0 ? (
                <p className="status-text">No reasons</p>
              ) : (
                <ul className="list">
                  {score.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <p className="status-text">No score available yet.</p>
          )}

          <div className="actions" style={{ marginTop: 12 }}>
            <button className="button secondary" onClick={fetchScore}>
              Refresh Score
            </button>
          </div>
        </div>
      </div>

      {notice && <div className="notice">{notice}</div>}
      {error && <div className="error">{error}</div>}
    </div>
  );
};

export default ApplicationPage;
