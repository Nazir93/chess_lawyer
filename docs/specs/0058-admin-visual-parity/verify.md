# Verify: 0058 admin visual parity

## Phase gates

- [x] **G1** Auth + shell + fonts/tokens — AC-2, AC-3
  - Notes: `theme.css` + `components.css`; ThemeRoot compact; Montserrat/Source Serif tokens; AdminGate BrandMark + Button/TextField; shell BrandMark + secondary sign-out; removed Cormorant/Segoe and ad hoc hex from admin CSS.
- [x] **G2** Dashboard + list pages — AC-1 partial, AC-2
  - Notes: shared `admin-panel` / filters / table / list chrome; dashboard KPIs as soft cards; applications/leads/members/invites/venues/content/audit wrapped; pill filter buttons; underline form fields.
- [x] **G3** A06 create + A07 check-in vs refs 23–30 / 11 — AC-4
  - Notes: Events create uses admin-panel, toggle cards + Switch for free-play/unrated, section eyebrows, Button CTA; list soft cards; A07 check-in panel with Button/admin-list; i18n hints.
- [x] **G4** Results / rating / mobile stack — AC-1, AC-5
  - Notes: Results/Rating wrapped in admin-panel; Button actions; results-game-row; mobile <720px stacks form rows, 44px targets, table scroll.
- [x] Commands: `pnpm --filter @lcc/admin typecheck` + depcruise — AC-5
  - Notes: typecheck exit 0; depcruise 589 modules no violations; `styles-parity` + i18n A06 keys green.
- [x] No VibeChess brand/faces; no ad hoc hex in admin features — AC-2, AC-6
  - Notes: admin CSS has no `#9b1c1c`/`#b45309`/`Cormorant`; login BrandMark on `:5174` (Bot domain invalid expected locally).

## Out of Done when

- [ ] Q33 real logo in admin header
