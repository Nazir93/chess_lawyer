# 0076. S17 door QR scanner UX

**Date**: 2026-12-14
**Status**: In Progress

## Summary

Organizer check in via `POST /v1/checkin/verify` and `CheckinScannerScreen` already exist. This slice makes the door flow usable: clear event pick, success and error states, and a manual token path when camera APIs are missing. No adminSession.

## Context

Feature 77; API and first screen shipped under 0022. Gaps are door UX and admin without event scope.

## Requirements

**Acceptance criteria**:

- **AC-1**: Organizer with event scope picks an event and verifies a membership QR; success shows member name and checked in state.
- **AC-2**: Failures map to Russian codes from the verify API (invalid, wrong event, already checked in, forbidden).
- **AC-3**: Without BarcodeDetector, manual token field and submit stay primary; camera is optional enhancement.
- **AC-4**: Global admin without organizer event scope sees how to get an event scoped role; no silent empty verify.
- **AC-5**: screen map S17 updated; no new auth model.

## Decision

**Chosen option**: Polish `CheckinScannerScreen` + i18n on existing verify endpoint.

## Build plan

1. Result and error panels, **AC-1**, **AC-2**
2. Manual first layout + camera optional, **AC-3**
3. Admin hint + screen map, **AC-4**, **AC-5**

## Consequences

Door path becomes operable on phones that lack BarcodeDetector.
