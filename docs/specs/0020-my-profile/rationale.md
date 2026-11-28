# Rationale: 0020 my profile

## Context

S15 and TZ profile APIs are still stubs after membership home. Avatar was deferred in files (feature 31). Q03/Q16 decide visibility defaults and erasure flow (already stubbed).

## Options considered

### Option 1: New settings module tables

Overkill; profile columns already exist.

### Option 2: Extend profiles + enable avatar (chosen)

Matches schema and files ownership.

## Rationale

Option 2 ships S15 on existing tables and unblocks catalog privacy flags.
