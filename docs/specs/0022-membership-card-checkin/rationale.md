# Rationale: 0022 membership card check-in

## Context

BR07 and UC07 require a short lived signed QR without PDn and a door scanner for organizers. Feature 15 already marks attendance by membership number; this slice adds the signed token and the verify endpoint.

## Options considered

### Option 1: JWT library

Heavy for a single HMAC payload.

### Option 2: Custom HMAC envelope + Valkey one-time jti (chosen)

Matches invite pepper patterns already in the repo; keeps PDn out of the QR string.

## Rationale

Option 2 is small, testable in domain, and fits existing Valkey usage.
