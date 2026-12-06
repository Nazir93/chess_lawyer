# Rationale: 0036 event card media

## Context

After UI polish (0035), EventCard still shows empty covers because list/home mappers drop `venueCoverFileId`, and `participantsPreview` is `z.never()`. Customer has no VPS yet; local Docker is enough. Trainers (36) need puzzle content, so media is the next no-infra slice.

## Options considered

### Option 1: Map cover + masked preview (chosen)

**Pros**: Data already in DB joins; reuses Q27 catalog mask; fills EventCard.

**Cons**: Slightly heavier list query (batch profiles).

### Option 2: Cover only, no avatars

**Pros**: Smaller change.

**Cons**: Refs emphasize avatar row; second trip later.

### Option 3: Expose full participant list to members

**Pros**: Rich UI.

**Cons**: Privacy / product scope beyond Q27 preview.

## Rationale

Option 1. Highest visual ROI without staging.

## References

- Specs 0014, 0021, 0035
- Q03 / Q27 open-questions
- findings.md MVP strengthen table
