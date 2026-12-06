# Verify: profile theme toggle · spec 0042

## UI / manual

- [x] Fresh session (clear `localStorage`): app opens dark (`html[data-theme=dark]`) → AC-1, AC-3
- [x] Profile → switch «Светлая тема» above Выйти → page goes light; reload stays light → AC-2, AC-3
- [x] Switch checked state + `localStorage.lcc.theme=light` observed → AC-2
- [ ] Mini App chrome (Telegram only; skipped on local PWA/browser) → AC-4

## Commands

- [x] `pnpm --filter @lcc/web exec vitest run src/platform/theme.test.ts` → 6 pass → AC-1, AC-3, AC-5, AC-6
- [x] `pnpm --filter @lcc/web typecheck` → clean → AC-5, AC-6
- [x] Tip commit `4524c68` touches web + i18n + docs only (not admin/site theme) → AC-5

## Acceptance-criteria coverage

| AC   | Verdict | Evidence                                                        |
| ---- | ------- | --------------------------------------------------------------- |
| AC-1 | PASS    | empty storage → `data-theme=dark` in browser                    |
| AC-2 | PASS    | switch above Выйти; toggle → light + storage                    |
| AC-3 | PASS    | reload keeps light; unit tests for invalid/throw                |
| AC-4 | PARTIAL | chrome best effort unit shape in code; live Mini App not driven |
| AC-5 | PASS    | tests + typecheck; no admin/site in tip commit                  |
| AC-6 | PASS    | hook returns `{ theme, setTheme }`; App props wired             |

**Overall:** PASS (AC-4 deferred to Mini App device check)
