# Verify: Live Now + clocks · spec 0034

## UI / manual

- [ ] Home shows «Сейчас» empty (title + body, no trainers) before nextEvent → AC-1
- [ ] CTA «Открыть часы» opens full screen clock; 4 bottom tabs unchanged on Home → AC-2
- [ ] CTA «К мероприятиям» opens Events → AC-1
- [ ] Clock: two faces, top rotated, center bar with preset `5'+3"`, pause → AC-3, AC-4
- [ ] Tap bottom starts; second tap switches; time on bottom gains ~3s minus elapsed → AC-5
- [ ] Pause / resume; Back leaves paused session; reopen resumes paused → AC-5
- [ ] Opponent picker lists catalog, hides self, sets name on top → AC-6
- [ ] No new `/v1/...clock` routes in OpenAPI / network → AC-7

## Commands

- [ ] `pnpm --filter @lcc/web test -- src/features/clock` → 14 pass → AC-5, AC-7
- [ ] `pnpm --filter @lcc/web typecheck` → clean → AC-7
- [ ] `pnpm depcruise` → no violations → AC-7

## Acceptance-criteria coverage

- AC-1 Home Now · AC-2 nested clock · AC-3 UI · AC-4 presets · AC-5 domain · AC-6 picker · AC-7 no server surface
