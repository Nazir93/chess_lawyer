# Verify: S12 / S13 / S15 parity · spec 0047

## UI

- [x] S12 list loads with count label and RatingRow list (skeletons on first load covered by code `SkeletonRow` ×6) → AC-1, AC-2
- [x] S13 catalog detail: MetricTiles, WDL stats card, «Турниры» and «История партий» as home-card sections → AC-3, AC-4
- [x] S15 home: «Сводка» home-card + MetricTiles; menu «Язык · …» → AC-7, AC-6
- [x] S15 language Mode: hint + Русский/English; selecting English → `GET /v1/me/profile` `language: "en"`; menu shows «Язык · English»; UI stays Russian → AC-6
- [x] S15 edit: PhotoUpload («Загрузить фото») present → AC-5

## Commands

- [x] `pnpm --filter @lcc/web typecheck` → AC-8
- [x] `pnpm depcruise` → AC-8
- [x] `pnpm --filter @lcc/i18n exec vitest run src/parity-keys.test.ts` → AC-8

## Acceptance-criteria coverage

AC-1 · AC-2 · AC-3 · AC-4 · AC-5 · AC-6 · AC-7 · AC-8
