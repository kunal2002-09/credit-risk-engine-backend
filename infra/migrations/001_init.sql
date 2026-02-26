BEGIN;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS applications (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  status TEXT NOT NULL,
  created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS financial_snapshots (
  id UUID PRIMARY KEY,
  application_id UUID REFERENCES applications(id) NOT NULL,
  source TEXT NOT NULL,
  payload_json JSONB NOT NULL,
  created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS risk_scores (
  id UUID PRIMARY KEY,
  application_id UUID REFERENCES applications(id) NOT NULL,
  score INTEGER NOT NULL,
  decision TEXT NOT NULL,
  reasons TEXT[] NOT NULL,
  model_version TEXT NOT NULL,
  computed_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_financial_snapshots_app_source ON financial_snapshots(application_id, source, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_risk_scores_app ON risk_scores(application_id, computed_at DESC);

COMMIT;
