# Verify: публичный сайт клуба · spec 0012

## Commands

- [x] `pnpm --filter @lcc/site build` → static HTML for `/`, `/privacy`, `/consent`, `/cookies`, `/404` → AC-1
- [x] Built `index.html` contains H1 and section headings without needing JS → AC-1
- [x] Built pages include `noindex` while `PUBLIC_SITE_INDEXING` unset/false → AC-2
- [x] `POST /v1/public/leads` with `LEADS_PUBLIC_ENABLED=0` → 503 `leads_disabled` → AC-3 (unit)
- [x] With enabled + bypass captcha + Origin=`PUBLIC_SITE_ORIGIN` → 202 `{ok:true}` → AC-3, AC-4
- [x] Same contact again → 202 → AC-3
- [ ] Admin `GET /v1/admin/leads` as admin → list includes lead → AC-5 (UI/manual or session cookie)
- [ ] `POST /v1/admin/leads/:id/invite` → invite + status `invited` → AC-6 (UI/manual)
- [x] Unit: contact hash, transitions, leads.service → AC-9
- [x] `pnpm depcruise` clean → AC-9

## UI / manual

- [x] Site form disabled copy when `PUBLIC_LEADS_PUBLIC_ENABLED=0` → AC-3 (built HTML)
- [ ] Cookie banner; Metrika not loaded until accept → AC-8
- [ ] Admin nav «Заявки интереса» opens A12 → AC-5
- [ ] Lighthouse mobile SEO/a11y ≥95, perf ≥90 (local, optional CI) → AC-9 / NFR15
