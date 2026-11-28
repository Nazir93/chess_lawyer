# Access and least privilege (NFR14)

## SSH

- Key-only login; no password root.
- Deploy user can run `docker compose` for the LCC project; prefer rootless or a dedicated group.
- **Warning:** membership in the host `docker` group is effectively root. Limit to operators who already have root-equivalent trust. Prefer `sudo` rules that allow only the compose project directory.

Firewall: **80, 443, SSH** only. PostgreSQL, Valkey, GlitchTip, and MinIO (if any) stay on the Docker internal network.

## S3

See [secrets.md](./secrets.md) for the three roles (backup put, restore/gate get, lifecycle). Application file bucket keys (`S3_ACCESS_KEY`) are separate from WAL-G keys.

## GlitchTip

- Admins: club ops only; disable open registration (`ENABLE_OPEN_USER_REGISTRATION=false`).
- Not published on a public hostname in MVP (internal network). If a UI is needed, tunnel via SSH or a locked Caddy basic auth site.

## Uptime Kuma

- Runs on **staging** VPS; monitors production HTTPS hosts + `/api/healthz`.
- Admins: same ops people; strong password + 2FA if available.
- Alert channel: separate ops Telegram bot → admin chat.

## Container registry

- Pull tokens scoped read-only for VPS.
- Push tokens only in CI (write packages).

## SOPS recipients

- Owner (laptop), environment server (`/etc/lcc/age/key.txt`), CI.
- Revocation: remove recipient from `.sops.yaml`, re-encrypt secrets, rotate any secret that recipient could have seen, replace age key on retired machines.

## Revocation checklist

1. Disable SSH key / IAM user.
2. Rotate registry pull secret on VPS.
3. Rotate S3 keys for roles that person held.
4. Re-encrypt SOPS without their age recipient.
5. Remove GlitchTip/Kuma admin account.
6. Audit `docs/ops/restore-log.md` and deploy state under `/opt/lcc/state`.
