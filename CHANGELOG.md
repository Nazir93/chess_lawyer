# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Invites issue and redeem (feature 8, spec 0008): admin `POST/GET /v1/admin/invites` (+ revoke, redemptions), app `POST /v1/invites/redeem` with peppered SHA-256 codes, atomic last-slot redeem, BR01–BR03, audit `INVITE_*`; Mini App/PWA S03 (`start_param` / `?invite=`) and admin A05; scoped fail counters separate from admin MFA.
- Admin auth and shell (feature 7, spec 0007): Telegram Login → Valkey enroll/MFA tokens → TOTP (`otplib`) + hashed backup codes in `admin_mfa` (AES-256-GCM), session cookie `__Host-lcc_admin` (Strict, BR06), `AdminClientPolicy` + role check, admin SPA login/MFA/nav placeholders; dual cookie isolation from `__Host-lcc_app`.
- PWA Telegram Login and install shell (feature 29, spec 0006): `POST /v1/auth/telegram/login` (Login Widget HMAC, BR04, Valkey replay, `client=pwa`), P01/P02/P04 UI, `vite-plugin-pwa` shell-only service worker, logout clears runtime caches and keeps precache.
- Mini App sign-in (feature 6, spec 0005): `POST /v1/auth/telegram/miniapp` verifies Telegram `initData` HMAC and BR04 freshness, Valkey replay by hash with idempotent re-issue, user upsert by `telegram_id`, session cookie `__Host-lcc_app` (`client=miniapp`); web `AuthBootstrap` does me-first then platform `getInitData`, S01/S02/S16 routing; logout clears this browser session and replay keys only.
- Access / RBAC / privacy skeleton (feature 5, spec 0004): Nest authentication sessions (`__Host-lcc_app`), authorization matrix from TZ 3.2, principal resolver, Valkey fail-counter port, audit writer + admin audit list, consents and erasure stubs, privacy document seed, ASVS L2 checklist, DEV session issuer (non-production).
- Monorepo scaffold for Lawyer Chess Club: NestJS `api` and `worker`, React Mini App/PWA and admin shells, Astro public site, shared Zod contracts, and local Docker Compose with PostgreSQL and Valkey (see spec 0001).
- Health endpoints `/live` and `/ready` on the API, with env validation and dependency boundary checks via dependency-cruiser.
- Vitest suites for env validation, health responses, and contract schemas.
- Shared ESLint 9 + Prettier config, Husky + lint-staged, gitleaks in CI, and GitHub Actions quality workflow (feature 2).
- OpenAPI document generated from Zod schemas with a CI diff check; SOPS + age secrets layout under `infra/secrets`.
- Full PostgreSQL schema for TZ §13 via Drizzle (29 tables, enums, indexes, BR01–BR16 seed, UUID v7); migrations under `apps/server/drizzle/` (see spec 0002).
- Design system Modern Heritage in `@lcc/ui`: theme tokens (light/dark), local Source Sans 3 / Source Serif 4, Radix shells, skeletons, S16 states, DEV gallery `/__gallery`; typed `t()` + formatters in `@lcc/i18n` (see spec 0003).
