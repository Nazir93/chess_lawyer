# Rationale: 0006 PWA auth and install

## Context

Feature 6 shipped Mini App initData auth. Slice 1 next row is PWA (UC06, P01–P02, P04, TZ §11). Q07/Q21 decided: PWA with Telegram Login on `app.<domain>`. Stack already reserved `client=pwa` and planned `vite-plugin-pwa` in 0001.

## Options considered

### Auth verify

1. **Reuse Mini App WebAppData HMAC** — wrong algorithm; Login Widget uses SHA256(token).
2. **Login Widget SHA256(token) HMAC (chosen)** — matches core.telegram.org/widgets/login.
3. **Redirect-only OAuth style** — heavier; widget callback is enough for MVP.

### Session

1. **Same cookie name `__Host-lcc_app`, client=pwa (chosen)** — one account, independent sessions per client (0005 logout already scoped to this browser).
2. **Separate cookie for PWA** — splits me/bootstrap without benefit.

### PWA tooling

1. **vite-plugin-pwa / Workbox shell-only (chosen)** — named in 0001; fits NFR03/NFR06.
2. **Hand-rolled SW** — more error prone.
3. **Defer install to week 7** — TZ weeks 3–4 include PWA login; install screen is in Done when for feature 29.

## Rationale

Keeping verify in a separate domain function avoids mixing secrets. Shell-only SW is the hard 152-ФЗ / TZ rule. Install UX matches references 15–16 for iOS; Android uses native prompt when the browser fires it.

## References

- https://core.telegram.org/widgets/login
- TZ §5.1 P01–P04, §11, UC06
- Spec 0005 Mini App auth (session cookie, BR04, replay pattern)
- Spec 0001 vite-plugin-pwa / SameSite=Lax on app.
