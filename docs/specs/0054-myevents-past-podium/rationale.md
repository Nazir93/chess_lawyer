# 0054 rationale

## Context

Spec 0050 left MyEvents past unchanged. Members who only open «Мои» never see the podium snippet already paid for on S08.

## Options considered

### Option 1: Reuse list enrichment + EventCardPast (chosen)

**Pros**: Same DTO and UI pieces; tiny server change.

**Cons**: MyEvents past becomes heavier like calendar past.

### Option 2: Link only to S08 past

**Pros**: No code.

**Cons**: Inconsistent product surface.

## Rationale

Option 1 finishes the 0050 follow up with almost no new surface area.

## References

- Specs 0050, 0036
