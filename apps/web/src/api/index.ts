export type CreateApplicationResponse = { applicationId: string };
export type SnapshotSource = 'bank' | 'bureau';

export type BankSnapshotRequest = {
  monthlyIncome: number;
  incomeVariancePct: number;
  monthlyEMI: number;
  avgBalance: number;
  bouncedPaymentsLast90d: number;
  txnVelocityLast24h: number;
};

export type BureauSnapshotRequest = {
  bureauScore: number;
  delinquenciesLast12m: number;
  creditHistoryMonths: number;
  utilizationPct: number;
};

export type SubmitSnapshotResponse = { accepted: boolean };

export type ScoreResponse = {
  score: number;
  decision: 'approve' | 'review' | 'reject';
  reasons: string[];
  modelVersion: string;
  computedAt: string;
};

export type ApplicationSummary = {
  id: string;
  status: string;
  createdAt: string;
};

export type ApplicationListResponse = {
  items: ApplicationSummary[];
};

export type DeleteApplicationResponse = { deleted: true };

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
const USER_HEADER = { 'x-user-id': '11111111-1111-1111-1111-111111111111' };

const handleResponse = async <T>(res: Response): Promise<T> => {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const message = (body as { error?: string }).error ?? res.statusText;
    throw new Error(message || 'Request failed');
  }
  return res.json() as Promise<T>;
};

export const createApplication = async (): Promise<CreateApplicationResponse> => {
  const res = await fetch(`${API_BASE}/v1/applications`, {
    method: 'POST',
    headers: {
      // 'content-type': 'application/json',
      ...USER_HEADER,
    },
  });
  return handleResponse(res);
};

export const getApplications = async (): Promise<ApplicationListResponse> => {
  const res = await fetch(`${API_BASE}/v1/applications`, {
    headers: {
      ...USER_HEADER,
    },
  });
  return handleResponse(res);
};

export const deleteApplication = async (applicationId: string): Promise<DeleteApplicationResponse> => {
  const res = await fetch(`${API_BASE}/v1/applications/${applicationId}`, {
    method: 'DELETE',
    headers: {
      ...USER_HEADER,
    },
  });
  return handleResponse(res);
};

export const submitSnapshot = async (
  applicationId: string,
  source: SnapshotSource,
  payload: BankSnapshotRequest | BureauSnapshotRequest,
): Promise<SubmitSnapshotResponse> => {
  const res = await fetch(`${API_BASE}/v1/applications/${applicationId}/financial-snapshots`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...USER_HEADER,
    },
    body: JSON.stringify({ source, payload }),
  });
  return handleResponse(res);
};

export const getScore = async (applicationId: string): Promise<ScoreResponse> => {
  const res = await fetch(`${API_BASE}/v1/applications/${applicationId}/score`, {
    headers: {
      ...USER_HEADER,
    },
  });
  return handleResponse(res);
};
