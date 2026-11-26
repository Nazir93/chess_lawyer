# Site (`apps/site`)

Public Astro site: indexed landing and lead form. No closed API data, no session cookies.

## Conventions

- UI strings via `@lcc/i18n` (no hard coded Russian in pages once tooling lands).
- Never import `@lcc/server` or member app code.
- Soft 404 via SPA fallback is wrong here: unknown URLs should be real 404s for SEO.

_Drafted by /audit from the scaffold, worth a quick human pass._
