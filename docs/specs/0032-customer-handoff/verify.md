# Verify: 0032 Customer handoff

Date: 2026-11-28

## AC checklist

- [x] AC-1: `docs/handoff/index.md` links run-local, deploy, admin, organizer, dry-run; ownership + legal + go-live present
- [x] AC-2: `pnpm contracts:openapi` clean; `docs/handoff/schema.md` documents migrate / empty system
- [x] AC-3: `pnpm --filter @lcc/server seed:demo` works on local; refuses production (unit: guards.test)
- [x] AC-4: `third-parties.md` and `licenses.md` non-empty; `pnpm licenses:report` regenerates
- [x] AC-5: `docs/acceptance/uc-checklist.md` has UC01–UC07 IDs; qa has §17 security + BR01–BR18; defects has severities
- [x] AC-6: `docs/handoff/design.md` cites Q18 Assumed / no Figma MVP
- [x] AC-7: `pnpm handoff:hygiene` exit 0

## Commands

```bash
pnpm handoff:hygiene
pnpm licenses:report
pnpm contracts:openapi
pnpm --filter @lcc/server exec vitest run src/db/seed/demo
pnpm --filter @lcc/server seed:demo   # APP_ENV=local, DB up
```

## Evidence (2026-11-28)

- `pnpm handoff:hygiene` → exit 0
- `pnpm contracts:openapi` → "openapi.json is generated from Zod schemas and up to date"
- `vitest run src/db/seed/demo` → 6 passed
- `seed:demo` → `{"ok":true,"appEnv":"local","users":12,"venues":3,"ratedEventId":"…"}`
- production guard → `ok:false` for `APP_ENV=production`
- licenses.md ~40KB; third-parties.md present; 40 UC-*-AC ids; design.md has Q18/Figma
