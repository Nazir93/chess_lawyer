# Verify: notification center · spec 0019

## Commands

- [x] `vitest` inbox + policies → passed → AC-3, AC-4, AC-6
- [x] `tsc --noEmit` server → clean
- [x] `pnpm depcruise` → green

## Surfaces

- [x] `GET /v1/notifications` in_app only + unreadCount + Cache-Control → AC-1
- [x] `POST /v1/notifications/read` owner filter → AC-2, AC-3
- [x] NotifyDispatch / application payloads carry link → AC-4
- [x] Web S16 bell + inbox + empty state; SW runtimeCaching empty → AC-5

## Live optional

- [ ] Bell badge after registration notify; mark all clears unread

## AC coverage

AC-1…AC-6 met at unit/surface level.
