# Verify: 0057 visual parity all screens

## Phase gates

- [x] **A** Shell + Home vs refs 04, 05, 12, 39 — AC-1 partial, AC-3
  - Notes: denser hero (display type), section labels muted caps outside cards, Now CTAs full width stack, EventCard 16/9 + host «организует», TabBar glow without pill fill, AppHeader blur strip. Intentional diffs: 4 tabs (not 5), no stories/city strip, Modern Heritage not VibeChess yellow chrome.
- [x] **B** Events S08–S11 vs 04–06, 10, 11 — AC-1 partial
  - Notes: segmented tabs, denser event list gap, sticky register dock above TabBar, host line «организует», MyEvents without duplicate back. Intentional diffs: no VibeChess filter chips row (FilterSheet kept), no stories.
- [x] **C** S12 / S13 / S15 vs 13–14, 17–21, 31–32, 34, 36, 38
  - Notes: RatingRow medals + display rating, profile hero serif, catalog detail blocks, settings denser. Intentional: no city/stories, catalog filters stay form not chip sheet.
- [ ] **D** Auth / S07 / S16 / P0x vs 01–02, 15–16, 22 — partial
  - Notes: auth shell class, membership card hero QR panel, checkin AppHeader, inbox soft cards. Remaining: S03–S05 Invite/Application still plain `shell`; P01–P04 InstallPrompt unchanged.
- [x] **E** Clock + trainers vs 40–42
  - Notes: trainers mode cards match Home card chrome; board radius/shadow; sprint meta display type. Clock layout kept (functional full-bleed).
- [x] **F** Cross-screen type/spacing + light theme spot check
  - Notes: shared pill CTAs, muted section labels, skeleton cover 16/9; light keeps Emerald primary / dark Champagne primary via tokens.
- [x] Commands: typecheck + depcruise after phases A–F — AC-5
- [x] No VibeChess brand/faces in UI — AC-4

## Out of Done when

- [ ] Phase G admin — follow-up only — AC-6
