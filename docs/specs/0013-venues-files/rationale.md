# Rationale: 0013 Venues and files

## Context

Slice 2 needs venues before events. Photos must stay in RF object storage with EXIF stripped (Q26). Modules `venues` and `files` already exist as shells with tables from 0002.

## Options considered

### Option 1: Browser presigned PUT straight to S3

**Pros**: Less API bandwidth.

**Cons**: Harder authz and virus/type checks before land; more client complexity.

### Option 2: Multipart through API + sharp (chosen)

**Pros**: Server enforces MIME/size; works with cookie auth; sharp pipeline controlled.

**Cons**: API handles upload bytes; need size limit and timeouts.

### Option 3: Store images in Postgres bytea

**Pros**: Simple ops.

**Cons**: Breaks 0001/NFR; no fit for RF object storage requirement.

## Rationale

Option 2 matches 0001 (`sharp` in worker, S3 in RF) and Q26. MinIO locally keeps the same SDK path as production S3.

## References

- TZ files/venues model, A06 venue fields
- Q26, Q17
- Specs 0001, 0002
