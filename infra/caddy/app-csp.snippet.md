# CSP for `app.` (feature 6)

Owner: Caddy on the edge (not Nest). Staging: Report-Only first.

Suggested directives:

```
Content-Security-Policy-Report-Only:
  default-src 'self';
  script-src 'self' https://telegram.org;
  connect-src 'self';
  frame-ancestors https://web.telegram.org https://webk.telegram.org https://webz.telegram.org;
  img-src 'self' data: https:;
  style-src 'self' 'unsafe-inline';
```

Wire into the `app.` site block when domains are issued (Q21). Report URI TBD with ops.
