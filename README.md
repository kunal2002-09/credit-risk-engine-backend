# credit-risk-engine

Credit risk scoring monorepo built with Node.js, TypeScript, Fastify, PostgreSQL, Redis, and BullMQ. It uses clean boundaries between API, worker, and shared scoring logic to stay production-ready and interview-friendly.

## Architecture
- **Fastify API**: Receives applications and financial snapshots, persists to Postgres, and enqueues scoring jobs.
- **BullMQ Worker**: Consumes jobs from Redis, gathers latest bureau/bank snapshots, runs deterministic scoring, and writes risk scores.
- **Shared package**: Typed schemas plus `computeScore` implementation to keep business logic centralized.
- **Postgres**: Source of truth for applications, snapshots, and risk scores.
- **Redis + BullMQ**: Durable background job transport for scoring.

### Sequence Diagram
```mermaid
sequenceDiagram
  participant Client
  participant API
  participant Postgres
  participant RedisQueue as Redis/BullMQ
  participant Worker
  Client->>API: POST /v1/applications
  API->>Postgres: insert application
  API-->>Client: applicationId
  Client->>API: POST /v1/applications/{id}/financial-snapshots
  API->>Postgres: insert snapshot
  API->>RedisQueue: enqueue scoreApplication
  Worker->>RedisQueue: consume scoreApplication
  Worker->>Postgres: load latest bank + bureau
  Worker->>Worker: computeScore()
  Worker->>Postgres: insert risk_scores
  Client->>API: GET /v1/applications/{id}/score
  API->>Postgres: select latest score
  API-->>Client: score payload
```

## Tech Stack
- Node.js (LTS), TypeScript (strict)
- Fastify, BullMQ, PostgreSQL (pg), Redis (ioredis)
- Validation via zod
- Structured logging via pino
- Dev tooling: ts-node-dev, eslint, prettier

## Getting Started
1. Start services: `docker-compose up -d`
2. Install deps: `npm install`
3. Run migrations: `npm run migrate`
4. Start API: `npm run dev:api`
5. Start worker: `npm run dev:worker`
6. Start frontend: `npm run dev:web`

Create a `.env` at repo root (see `.env.example`).

## Frontend
- Tech: React + Vite + TypeScript, plain CSS modules.
- Env: `apps/web/.env.example` (`VITE_API_BASE_URL`, defaults to `http://localhost:3000`).
- Dev header: frontend sends `x-user-id: 11111111-1111-1111-1111-111111111111` for local testing.
- Run: `npm run dev:web` then open `http://localhost:5173`.
- Flow: create application → submit bank & bureau snapshots → watch score auto-refresh in the dashboard.

## Example Requests
```bash
# Create application
curl -X POST http://localhost:3000/v1/applications

# Add bank snapshot
curl -X POST http://localhost:3000/v1/applications/<appId>/financial-snapshots \
  -H 'Content-Type: application/json' \
  -d '{"source":"bank","payload":{"monthlyIncome":8000,"monthlyDebt":2500,"delinquencies":0,"employmentMonths":36}}'

# Add bureau snapshot
curl -X POST http://localhost:3000/v1/applications/<appId>/financial-snapshots \
  -H 'Content-Type: application/json' \
  -d '{"source":"bureau","payload":{"creditScore":720,"inquiries":1,"publicRecords":0}}'

# Retrieve score
curl http://localhost:3000/v1/applications/<appId>/score
```

## Folder Structure
```
credit-risk-engine/
  apps/
    api/        # Fastify HTTP API
    worker/     # BullMQ worker
  packages/
    shared/     # Types + scoring engine
  infra/        # SQL migrations + migration runner
  docker-compose.yml
  tsconfig.base.json
  package.json
```

## Scoring Model
`packages/shared/src/index.ts` defines deterministic logic:
- Baseline: 650, clamped between 300–900.
- Bureau contribution: proportional to bureau credit score, inquiry and public record penalties.
- Bank contribution: DTI penalties/bonus, employment stability, delinquency penalties.
- Decisions: approve ≥ 740, review 680–739, reject < 680.
- Model version: `v1.0.0`.

## Scripts
- `npm run dev:api` — start Fastify API (ts-node-dev)
- `npm run dev:worker` — start BullMQ worker
- `npm run migrate` — run SQL migrations via Node + pg
- `npm run build` — build workspaces
- `npm run lint` — lint all TypeScript

## Future Improvements
- Webhooks for score-ready notifications
- Idempotency keys on write endpoints
- Audit logs for data changes
- Metrics/observability (traces, RED/USE dashboards)

## Screenshots
- Home
- Application dashboard with snapshots and score

## Code Quality
- Strict TypeScript, no `any`
- Async/await only
- Structured logging
- TODO markers reserved for future production enhancements
