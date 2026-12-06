# Client matrix (NFR05)

Fill manually on real devices before act. Use fictional accounts only.

**Status 2026-12-06 evening:** staging sslip up (`app.` / `m.` / `admin.`). API re-smoke + `web:sslip` trainers deploy. Telegram iOS previously ok; Android / Desktop / installed PWA still need human device pass. Bare browser PWA Login Widget: Bot domain invalid on sslip (expected).

| Client                    | Install / open | Login | Home | Register for event | Notes                                                               |
| ------------------------- | -------------- | ----- | ---- | ------------------ | ------------------------------------------------------------------- |
| Telegram iOS Mini App     | ok 2026-12-06  | ok    | ok   | ok                 | Nazir; LCC-0012; Home «Спринт» CTA ok after cache refresh (evening) |
| Telegram Android Mini App |                |       |      |                    | no second phone yet                                                 |
| Telegram Desktop Mini App |                |       |      |                    | pending; prefer `m.85-198-87-91.sslip.io` if sticky SW              |
| PWA iOS (installed)       |                |       |      |                    | pending device                                                      |
| PWA Android (installed)   |                |       |      |                    | pending device                                                      |

**Desktop / API smoke (supporting):** 2026-12-06 evening — Mini App initData auth (`9000000002`), `/v1/home`, register + idempotent register + unregister on published demo event, past `resultsTop`, ratings, DEV_SESSION 404, `X-Robots-Tag: noindex`. Web image includes trainers sprint keys. k6: see `load-results.md`.

**Trainers UI (supporting):** Home «Спринт» CTA visible in Mini App after cache refresh (Nazir, 2026-12-06 evening).

Mark each cell `ok` / `fail` + date. Attach build/digest tested: `lcc/api:sslip` + `lcc/web:sslip` @ trainers merge `de26e8d` 2026-12-06.
