# Verify: event card media · spec 0036

## API

- [x] `GET /v1/events` items include `coverFileId` (uuid|null) and `participantsPreview` → AC-1, AC-2
- [x] `GET /v1/home` `sections.nextEvent` includes `coverFileId` + `participantsPreview` → AC-1, AC-2
- [x] `GET /v1/events/:id` after register shows preview `{displayName, avatarUrl}` → AC-2
- [x] Service unit: hidden catalog member never leaks displayName/avatar → AC-5

## UI / manual

- [x] Home EventCard shows avatar initials from `participantsPreview` (МД) → AC-4
- [x] Events list EventCard shows cover slot + МД avatar stack → AC-4
- [x] Event detail shows AvatarStack when preview non-empty; no «participantsSoon» → AC-4

## Commands

- [x] `pnpm typecheck` → clean → AC-5
- [x] `pnpm contracts:openapi` → clean → AC-5
- [x] `pnpm depcruise` → clean → AC-5
- [x] `pnpm --filter @lcc/server exec vitest run src/modules/events/application/events.service.test.ts` → pass → AC-5
- [x] `pnpm --filter @lcc/web exec vitest run src/features/events/api.test.ts` → pass → AC-1

## Acceptance-criteria coverage

AC-1…AC-5 met. Demo seed has `coverFileId=null` (empty cover slot); non-null cover path covered by unit shape + wiring. Mask leak covered by service test.
