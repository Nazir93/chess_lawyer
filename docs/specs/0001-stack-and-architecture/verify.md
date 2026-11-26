# Verify: стек и архитектура · spec 0001 · updated 2026-11-26

_Steps from scaffold ACs after architect narrowed deferred items to features 2 and 27._

## Commands

- [x] Containers `lcc-local-*` up; api/postgres/valkey healthy → AC-1
- [x] `GET http://127.0.0.1:3000/live` → 200 `{"status":"ok"}` → AC-1
- [x] `GET http://127.0.0.1:3000/ready` with Postgres up → 200 postgres `up` → AC-1
- [x] `GET /ready` after stopping Postgres → 503 (evidence from prior verify run) → AC-1
- [x] `GET :5173` web, `:5174` admin, `:4321` site → 200 → AC-1
- [x] Zod schemas in `packages/contracts`; `openapi.json` present → AC-2
- [x] `main.api.ts` and `main.worker.ts` exist; no in-memory session store in scaffold → AC-3
- [x] `pnpm depcruise` → no violations → AC-4
- [x] `.env` gitignored; `.env.example` present; no bot tokens in web/admin src → AC-5
- [x] API logs JSON in stdout → AC-7 (minimum for scaffold)

## Deferred (not this feature)

- AC-6, AC-7 full, AC-8 → feature 2 / 27 (see spec Follow-up)

## Acceptance-criteria coverage

- AC-1 met · AC-2 met (scaffold) · AC-3 met (scaffold) · AC-4 met · AC-5 met (scaffold) · AC-6 deferred · AC-7 min met / full deferred · AC-8 deferred
