# Rationale: 0002 Data model

## Context

Фича 3 foundations: схема до любых срезов. Стек уже выбран в 0001 (PostgreSQL 17, Drizzle, модульный монолит). Инженер принял все рекомендованные решения интервью: полная схема одной миграцией, UUID v7, hard delete ПДн с обезличиванием партий, `business_rules` как таблица settings.

## Options considered

### Scope of migration

1. **Full TZ §13 in one migration (chosen)** — matches Done when; slices only insert data.
2. Slice-1 tables only — faster start, guaranteed follow-up breaking migrations.
3. Core + events now, chess later — splits the expensive redesign risk into two painful moments.

### Primary keys

1. **UUID v7 (chosen)** — time-sortable, safe across instances, opaque in URLs.
2. bigint identity — denser indexes; harder merges and public ids.
3. Mixed — two id styles in one API; rejected for consistency.

### Erasure

1. **Hard delete PII + anonymize games/rating (chosen)** — Q16 / BR14.
2. Soft-delete everywhere — PII remains recoverable contrary to request intent.
3. Hard delete including games — destroys club rating history.

### Business rules storage

1. **`business_rules` rows (chosen)** — 0001 + A11; Zod validate on read.
2. Single JSON document — harder partial update audit.
3. Env-only — cannot change without deploy; contradicts BR editable by superadmin.

## Rationale

The expensive mistake on this project is a schema that cannot express §3.3 transitions or uniqueness the DB must enforce. Shipping the full §13 surface before slice 1 trades a larger foundation week for stable Tracer Bullet slices afterward. UUID v7 fits multi-instance api/worker without sequences as public ids. Erasure and BR storage follow already decided product answers (Q16, Q22) so the schema does not invent policy.

A GA cross-check (Opus) found 15 gaps; critical ones were closed in index.md: explicit enums, tournament publish cycle, registration as waitlist SoT, rating cache owned by `rating`, erasure matrix, uniques including NULLS NOT DISTINCT, capacity FOR UPDATE, app-side UUID v7, forward-only migrate, BR value shapes, Valkey for QR/initData replay.

## References

### Project sources

- `docs/product/tz.md` §3.3, §4, §13
- `docs/product/open-questions.md` (Q04, Q11, Q13, Q16, Q22)
- `docs/specs/0001-stack-and-architecture/index.md` (modules, outbox, settings)
- `docs/scope/foundations.md` feature 3 Done when
- `GLOSSARY.md`
