# Client matrix (NFR05)

Fill manually on real devices before act. Use fictional accounts only.

**Status 2026-12-06:** staging sslip up (`app.` / `m.` / `admin.`). API/shell smoke done from desktop tools. Telegram iOS/Android + installed PWA cells still need human device pass (open bot → Mini App / Login Widget).

| Client                    | Install / open | Login | Home | Register for event | Notes                                                         |
| ------------------------- | -------------- | ----- | ---- | ------------------ | ------------------------------------------------------------- |
| Telegram iOS Mini App     |                |       |      |                    | pending device                                                |
| Telegram Android Mini App |                |       |      |                    | pending device                                                |
| Telegram Desktop Mini App |                |       |      |                    | pending device; prefer `m.85-198-87-91.sslip.io` if sticky SW |
| PWA iOS (installed)       |                |       |      |                    | pending device                                                |
| PWA Android (installed)   |                |       |      |                    | pending device                                                |

**Desktop / API smoke (not a matrix row, supporting):** 2026-12-06 against build `6f7fe09` images — Mini App auth (signed initData), `/v1/me`, `/v1/home`, events, standings rating+Δ, my-events past `resultsTop`, suspended → 403, DEV_SESSION 404, `X-Robots-Tag: noindex`. App shell HTTPS 200.

Mark each cell `ok` / `fail` + date. Attach build/digest tested: `lcc/api:sslip` + `lcc/web:sslip` 2026-12-06.
