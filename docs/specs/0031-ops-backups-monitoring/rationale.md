# Rationale: 0031 Ops backups monitoring

## Context

Spec 0001 already chose the production shape: two VPS in RF, Docker Compose, Caddy, dual `api`/`worker`, WAL-G to S3, GlitchTip, Uptime Kuma, digest deploy, NFR07/11–14. Scaffold only shipped `compose.local.yml`, health `/live`/`/ready`, and SOPS layout stubs. Feature 26 left A11 backup UI as a pointer to this feature. Scope feature 27 is the gate before handoff (feature 28). Without it the club cannot prove restore, HA of processes, or load headroom.

Forces: 152-ФЗ (logs/error tracker stay in RF, no PII in GlitchTip), small ops team, Q17 provider not picked yet, Q31 single production VPS risk accepted for MVP.

## Options considered

### Option 1: Docs only runbooks

Write markdown procedures and defer compose/WAL-G until a real VPS exists.

**Pros**: Fast; no fake infra.
**Cons**: Nothing to verify; NFR07/11/12 stay unproven; deploy gate cannot exist.

### Option 2: Full Ops package (recommended)

Ship compose.staging/production, Caddy, WAL-G scripts, GlitchTip/Uptime Kuma, request id, deploy/migrate scripts, k6, device checklist — portable to any S3-compatible RF provider.

**Pros**: Matches 0001 deferred ACs; Tracer Bullet through backup→restore→dual api; handoff-ready.
**Cons**: More files before customer VPS; some checks need real hardware for full NFR numbers.

### Option 3: Managed cloud observability + managed backups

Use a SaaS APM and provider snapshots only.

**Pros**: Less self-hosting.
**Cons**: Conflicts with RF/PII stance and 0001 choice (`@nestjs/observe` rejected; GlitchTip self-hosted).

## Rationale

Option 2 implements decisions already ratified in 0001 rather than reopening the stack. Portable scripts unblock local restore smoke and staging once Q17 lands. Load tests are scripts plus a results template so CI stays light while NFR proof remains explicit. Dual api/worker on one VPS meets NFR12 process failure without pretending Q31 server failure is covered.

Cross-check (2026-11-28, PASS_WITH_GAPS) forced concrete S3 role split, WAL push inside the Postgres image, MinIO restore smoke, isolated GlitchTip, public `/api/healthz`, k6 staging auth, deploy digest/rollback paths, and dropping public browser DSN from MVP.

## References

### Project sources

- `docs/specs/0001-stack-and-architecture/index.md` (topology, WAL-G, GlitchTip, Uptime Kuma, deploy steps, env)
- `docs/product/tz.md` NFR01–NFR14, §12
- `docs/product/open-questions.md` Q17, Q21, Q31
- `docs/scope/operations.md` feature 27 Done when

### Practices

- PostgreSQL continuous archiving / PITR via WAL shipping tools (WAL-G class)
- Rolling deploy with health gated drain
- k6 for HTTP load and capacity races
