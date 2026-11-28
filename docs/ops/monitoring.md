# Monitoring

## GlitchTip (errors)

- Isolated Postgres + Valkey + web/worker in compose; **not** in app WAL-G backups.
- Server `GLITCHTIP_DSN` only in MVP (no public browser DSN).
- Nest filter sends unhandled exceptions without cookies, initData, phone, or tokens.
- If GlitchTip is down, the API continues; errors remain in JSON stdout logs.

## Uptime Kuma (staging VPS)

Monitors (interval 60s, retries 2):

1. Production `https://app.…`
2. Production `https://admin.…`
3. Production public site
4. Production `GET https://app.…/api/healthz` (empty 200/503 via Caddy → `/healthz`)

Alerts: Kuma → **ops** Telegram bot (not the club bot) → admin chat. Configure bot token and chat id in the Kuma UI.

### Push monitors

| Push URL env                  | Who pushes                            | Up condition                                                         |
| ----------------------------- | ------------------------------------- | -------------------------------------------------------------------- |
| `UPTIME_KUMA_PUSH_URL_BACKUP` | backup cron after `wal-g backup-push` | exit 0                                                               |
| `UPTIME_KUMA_PUSH_URL_QUEUE`  | worker every 60s                      | oldest unpublished outbox &lt; 5 min (or none); no failed queue jobs |

## Logs (NFR08)

Docker `local` driver with size rotation (`max-size` / `max-file` in compose) approximating ~90 days on the sized disk. Do not log cookies, authorization, initData, phone, telegram username, TOTP, or DSNs (`LOG_REDACT_PATHS` in the API).

`/live` and `/ready` stay internal (Caddy / Docker network). Public probe is only `/api/healthz`.

## Known limits

- Valkey down: `/ready` stays 200; rate limits fail closed and can block register (spec 0001). Chaos and HA claims for NFR12 assume Valkey is up.
- Same-provider S3 + VPS outage: full outage until restore (Q31).
