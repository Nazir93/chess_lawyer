# Rationale: 0014 Events calendar

## Context

Slice 2 needs a published event catalog before registration. Tables `events` and `tournaments` already exist. Venues (0013) supply place data.

## Options considered

### Option 1: Full S08–S09 with live registration

**Pros**: Complete UX.

**Cons**: Violates feature boundary 13; capacity races belong there.

### Option 2: Calendar + admin CRUD, stub registration (chosen)

**Pros**: Tracer bullet; unblocks UI and home; safe.

**Cons**: Register button inert until 13.

## Rationale

Option 2 matches Tracer Bullet and scope Done when minus registration depth explicitly owned by feature 13.
