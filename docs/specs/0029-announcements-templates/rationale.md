# Rationale: 0029 Announcements and message templates

## Context

Club home (S06) still shows an empty announcements block. Bot and push copy live in TypeScript (`bot-copy.ts`, `event-notify.ts`). Admins cannot publish club news or edit wording without a deploy. A10 also asks for a guarded manual broadcast. Q14 already decided that MVP delivery is bot DM plus in-app center, not the club chat.

Without this slice, the home facade and content nav stay stubs, and ops keep asking engineers to change strings.

## Options considered

### Option 1: Announcements only (defer templates and broadcast)

Ship CRUD + S06 + optional fan-out. Leave copy in code.

**Pros**: Smallest vertical; uses existing `announcements` table quickly.

**Cons**: Does not meet feature 25 Done when (templates without developer, manual broadcast).

### Option 2: Full A10 in one Tracer Bullet (chosen)

Announcements in `content`, editable `message_templates` and manual broadcast in `notifications` (sole Telegram/push sender), outbox fan-out, admin A10 UI with three tabs.

**Pros**: Matches Done when; respects `notifications` as the only sender; avoids Nest import cycle (`content` → outbox → `notifications`, templates owned where delivery lives).

**Cons**: Larger slice; seed must mirror current code strings; existing event/application consumers need a clear fallback path.

### Option 3: All templates in `content`, notifications imports content

**Pros**: One admin domain module.

**Cons**: `content` already may depend on `notifications`; reverse import creates a module cycle forbidden by 0001.

## Rationale

Option 2 fits the module map and the product Done when. Outbox carries announcement/broadcast ids plus title/body; the consumer re-checks publish state and renders wrapper templates (`club.announcement`, `broadcast.manual`) so late unpublish does not notify. Template rows are written only by `notifications`. A single `DEFAULT_TEMPLATES` registry feeds both fallback and startup seed. Soft `unpublished_at` keeps history without hard delete. Broadcast reasons are a closed enum plus free-text note for audit (152-FZ minimization: no extra PII in the blast itself beyond title/body the admin typed). Cross check closed prefs via an explicit channel matrix, dropped the unused `channel` column, aligned template keys to existing ids, added deep links and feed/detail, and matched broadcast idempotency to the repo replay convention.

## References

- [docs/product/tz.md](../../product/tz.md) S06, A10, §8, §13 announcements, §14 `GET /v1/announcements`
- [docs/product/open-questions.md](../../product/open-questions.md) Q14
- [docs/design/screen-map.md](../../design/screen-map.md) S06, A10 (refs 03, 37)
- Specs 0011 (bot notify), 0018 (event notify), 0019 (inbox), 0001 (module edges)
