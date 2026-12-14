# 0077. Bot /start media and cancel template

**Date**: 2026-12-14
**Status**: In Progress

## Summary

`/start` stays text plus Mini App buttons. For active members, add the nearest upcoming evening as a photo card when a cover exists. Cancel notifications use the editable `event.cancelled` message template instead of a hard coded string. Club chat posts stay out (Q14).

## Context

Feature 78; refs 01–03 and 37. Notifications may read events.

## Requirements

**Acceptance criteria**:

- **AC-1**: Active member `/start` sends existing status text and keyboard; when a next published event exists with cover, also `sendPhoto` with caption (title, venue, start) and Mini App button.
- **AC-2**: Visitor and applicant `/start` unchanged aside from shared keyboard copy.
- **AC-3**: `event.cancelled` dispatch renders via `MessageTemplatesService` with `wired: true` in the template registry; hard coded fallback only if render fails.
- **AC-4**: No club chat broadcast. Menu button stays `APP_ORIGIN`.
- **AC-5**: Unit tests for start member path and cancel template key.

## Decision

**Chosen option**: Extend `TelegramBotClient` with `sendPhoto`, enrich `replyStart`, wire cancel through templates.

## Build plan

1. `sendPhoto` on bot client, **AC-1**
2. Nearest event read via events public API in webhook service, **AC-1**, **AC-2**
3. Cancel template wire + registry, **AC-3**
4. Tests, **AC-5**

## Consequences

`/start` becomes a useful evening card; cancel copy is admin editable.
