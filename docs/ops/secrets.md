# Secrets and rotation

SOPS + age layout: `infra/secrets/`. Decrypt to tmpfs (`mode 0600`) on the VPS before `docker compose up`. Never commit plaintext env.

## Age key on the VPS

- Path (convention): `/etc/lcc/age/key.txt` (`chmod 400`, owner `root` or deploy user).
- CI recipient decrypts only in the Actions runner for staging; production decrypt is on the VPS with the server recipient.
- Document recipients in root `.sops.yaml` (owner, server, CI).

## S3 roles (WAL-G / NFR07)

| Role                  | Credentials env                                             | Allowed                                            |
| --------------------- | ----------------------------------------------------------- | -------------------------------------------------- |
| Backup put            | `WALG_S3_ACCESS_KEY` / `WALG_S3_SECRET_KEY`                 | put + list on `WALG_S3_PREFIX`; **no delete**      |
| Restore / deploy gate | `WALG_RESTORE_S3_ACCESS_KEY` / `WALG_RESTORE_S3_SECRET_KEY` | get + list; **no delete**                          |
| Lifecycle             | console / IaC only                                          | expire base backups after 7 daily; keep needed WAL |

`WALG_LIBSODIUM_KEY`: in SOPS and an offline customer copy (paper / password manager). Rotation = new key + re-encrypt future backups; old restores need the old key.

## App secrets rotation

### Telegram bot token

1. Revoke/regenerate in BotFather.
2. Update SOPS (`TELEGRAM_BOT_TOKEN`), decrypt on VPS, recreate `api-*` and `worker-*`.
3. Re-set webhook (`TELEGRAM_WEBHOOK_URL` + secret).
4. Confirm `/start` and a test notify.

### `SESSION_SECRET` / session material

Cookie sessions use DB-backed session rows; rotating cookie signing material (if introduced) or related secrets:

1. Put new value in SOPS.
2. Rolling restart `api-1` then `api-2`.
3. Expect existing cookies to fail until re-login (document maintenance window).

### `MFA_ENCRYPTION_KEY` / `INVITE_CODE_PEPPER` / `CARD_QR_SECRET`

Treat as break-glass: changing them invalidates MFA secrets, invite hashes, or QR tokens. Prefer dual-read periods only if a future migration supports it; until then rotate only with a planned outage and member/admin re-enrollment notes.

## GlitchTip / Uptime

- `GLITCHTIP_DSN`: server only (no `VITE_*` in MVP).
- Ops Telegram bot token for Kuma alerts is **not** the club bot; store outside app env if desired (Kuma UI).

## Deploy env

- `IMAGE_DIGEST`, registry pull credentials, `DATABASE_MIGRATION_URL` (DDL user), `BACKUP_MAX_AGE_HOURS` (default 24), `BACKUP_GATE=on|off`.
