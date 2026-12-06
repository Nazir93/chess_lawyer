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

**Desktop / API smoke (not a matrix row, supporting):** 2026-12-06 against `9c4e32f` `lcc/api:sslip` — Mini App auth (signed initData), `/v1/home`, `GET /v1/events?tab=past` + resultsTop (DEF-002), upcoming, my-events past, DEV_SESSION 404, `X-Robots-Tag: noindex`. k6: see `load-results.md`.

Mark each cell `ok` / `fail` + date. Attach build/digest tested: `lcc/api:sslip` @ `9c4e32f` + `lcc/web:sslip` 2026-12-06.
