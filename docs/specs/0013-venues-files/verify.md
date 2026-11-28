# Verify: площадки и фото · spec 0013

## Commands

- [x] Unit: image-rules mime/size → AC-1
- [x] Policy: venues.read member / venues.manage admin → AC-3, AC-4
- [x] `tsc` server + admin; `pnpm depcruise` → AC-6, AC-7
- [ ] Live: admin `POST /v1/files` + `POST /v1/admin/venues` with cover → AC-1, AC-3
- [ ] Live: member `GET /v1/venues` includes address; visitor 403 → AC-4
- [ ] Soft-delete file then URL 404 → AC-2

## UI / manual

- [ ] Admin «Площадки»: create, upload cover, archive → AC-7
