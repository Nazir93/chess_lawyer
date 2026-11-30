# Site (`apps/site`)

Public Astro static site (W01–W03): landing, lead form, privacy/consent/cookies, 404. No closed API data, no session cookies.

## Conventions

- UI strings via `@lcc/i18n` (`ru.site.*`).
- Never import `@lcc/server` or member app code.
- Soft 404 via SPA fallback is wrong here: unknown URLs should be real 404s for SEO.
- Indexing gated by `PUBLIC_SITE_INDEXING` (default off until Q33). Lead form gated by `PUBLIC_LEADS_PUBLIC_ENABLED` (server also requires `LEADS_PUBLIC_ENABLED`).
- Form posts to `PUBLIC_API_BASE` + `/v1/public/leads` (local) or same-origin `/api/v1/public/leads` in production behind Caddy.
- Metrika only after cookie banner consent (`localStorage`).

## Spec

`docs/specs/0012-public-site-leads/index.md`
