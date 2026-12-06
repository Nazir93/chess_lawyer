# Review: площадки и фото (feature 31 / spec 0013)

**Date**: 2026-11-27  
**Branch**: `feat/venues-files`  
**Verdict**: Accept with follow-ups

## Summary

Venues CRUD and files upload path are in place for Slice 2. Local filesystem storage avoids blocking on MinIO; S3 activates when `S3_ENDPOINT` is set. Upload uses base64 JSON because the API runs on `@nestjs/platform-node`.

## Majors

1. **Base64 upload** — Assumed acceptable for MVP size (5 MiB); replace with multipart/presigned PUT if NodeAdapter gains better multipart support.
2. **Sync sharp in API** — Spec preferred worker; local sync is fine for ≤5 MiB; move to `file.process` outbox when worker load matters.
3. **GET `/v1/files/:id/content`** — local only convenience; production should use S3 signed URLs exclusively (already gated by `isLocal()`).

## Minors

- MinIO not added to compose yet (optional; S3_* env documented).
- Avatar kind deferred with explicit error.
- No live HTTP probe in this pass (admin session required).

## Tests

- image-rules + policy units green; depcruise clean; server/admin tsc green.
