# Rationale: 0042 Profile theme toggle

## Context

Spec 0041 forced dark Emerald for the member app (Q25). Light Ivory tokens already live in `@lcc/ui`, and `usePlatformTheme` was left as a constant with a note that a profile toggle would restore a setter. Members in bright rooms and people who prefer Ivory need a way to switch without waiting for a settings API. Without a decision, `/develop` would invent persistence and Telegram interaction rules.

## Options considered

### Option 1: localStorage only (chosen)

Store `lcc.theme` on the device. Profile switch updates React state and storage. No Nest or Drizzle work.

**Pros**: Thinnest Tracer Bullet; matches «no new `/v1`» spirit of UI slices; works offline for the preference itself.

**Cons**: Mini App and PWA on different devices can disagree until a later sync field.

### Option 2: Server settings field

Add `theme` to `PATCH /v1/me/settings` and profile payload.

**Pros**: One preference per `telegram_id` everywhere.

**Cons**: Contracts, migration, OpenAPI, admin noise for a visual preference; heavier than the Q25 follow up needs.

### Option 3: Follow Telegram / system until override

Third mode or default from `colorScheme` / `prefers-color-scheme`.

**Pros**: Feels native in Telegram.

**Cons**: Conflicts with Q25 dark default; 0041 already stopped following Telegram for `data-theme`.

## Rationale

Q25 and 0041 already committed to dark default with light tokens waiting. A device local switch closes that follow up with zero server surface. Cross device sync and a system mode stay honest follow ups, not blockers. Chrome sync from `--lcc-bg` keeps Mini App chrome aligned after the member flips the switch, without letting Telegram rewrite `data-theme`.

## References

**Project sources**:

- Q25 in `docs/product/open-questions.md` (dark default; light toggle follow up)
- Spec [0041](../0041-ui-parity-shell-home/index.md)
- Spec [0003](../0003-design-system/index.md) tokens / `data-theme`
- `apps/web/src/platform/theme.ts`, `packages/ui` `ThemeRoot` / `theme.css`
