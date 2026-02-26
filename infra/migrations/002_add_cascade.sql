BEGIN;

ALTER TABLE financial_snapshots DROP CONSTRAINT IF EXISTS financial_snapshots_application_id_fkey;
ALTER TABLE financial_snapshots
  ADD CONSTRAINT financial_snapshots_application_id_fkey
  FOREIGN KEY (application_id)
  REFERENCES applications(id)
  ON DELETE CASCADE;

ALTER TABLE risk_scores DROP CONSTRAINT IF EXISTS risk_scores_application_id_fkey;
ALTER TABLE risk_scores
  ADD CONSTRAINT risk_scores_application_id_fkey
  FOREIGN KEY (application_id)
  REFERENCES applications(id)
  ON DELETE CASCADE;

COMMIT;
