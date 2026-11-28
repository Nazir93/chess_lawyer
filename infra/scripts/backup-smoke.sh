#!/usr/bin/env bash
# MinIO backup-push → backup-fetch smoke for CI (AC-1).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
COMPOSE="$ROOT/infra/compose/compose.backup-smoke.yml"
PROJECT="lcc-backup-smoke"

cleanup() {
  docker compose -p "$PROJECT" -f "$COMPOSE" down -v --remove-orphans || true
}
trap cleanup EXIT

docker compose -p "$PROJECT" -f "$COMPOSE" up -d minio
echo "waiting for minio healthy"
for i in $(seq 1 90); do
  status="$(docker inspect -f '{{.State.Health.Status}}' "${PROJECT}-minio-1" 2>/dev/null || echo starting)"
  if [ "$status" = "healthy" ]; then
    break
  fi
  sleep 1
done
status="$(docker inspect -f '{{.State.Health.Status}}' "${PROJECT}-minio-1" 2>/dev/null || echo missing)"
if [ "$status" != "healthy" ]; then
  echo "minio not healthy: $status" >&2
  docker logs "${PROJECT}-minio-1" >&2 || true
  exit 1
fi

echo "ensure bucket via host AWS SDK on published port 19000"
NODE_BIN="$(command -v node || command -v node.exe || true)"
if [ -z "$NODE_BIN" ] && [ -x "/c/Program Files/nodejs/node.exe" ]; then
  NODE_BIN="/c/Program Files/nodejs/node.exe"
fi
if [ -z "$NODE_BIN" ]; then
  echo "node not found on PATH" >&2
  exit 1
fi
(
  cd "$ROOT/apps/server"
  "$NODE_BIN" --input-type=module <<'NODE'
import { S3Client, CreateBucketCommand, HeadBucketCommand } from "@aws-sdk/client-s3";
const client = new S3Client({
  region: "us-east-1",
  endpoint: "http://127.0.0.1:19000",
  forcePathStyle: true,
  credentials: { accessKeyId: "minio", secretAccessKey: "minio-secret" },
});
for (let i = 0; i < 20; i++) {
  try {
    try {
      await client.send(new HeadBucketCommand({ Bucket: "lcc-backups" }));
    } catch {
      await client.send(new CreateBucketCommand({ Bucket: "lcc-backups" }));
    }
    console.log("bucket ready");
    process.exit(0);
  } catch (err) {
    await new Promise((r) => setTimeout(r, 1000));
    if (i === 19) throw err;
  }
}
NODE
)

if docker image inspect lcc-backup-smoke-postgres:latest >/dev/null 2>&1; then
  docker compose -p "$PROJECT" -f "$COMPOSE" up -d postgres
else
  docker compose -p "$PROJECT" -f "$COMPOSE" up -d --build postgres
fi

docker compose -p "$PROJECT" -f "$COMPOSE" exec -T postgres \
  bash -lc 'for i in $(seq 1 60); do pg_isready -U lcc -d lcc && break; sleep 1; done'
docker compose -p "$PROJECT" -f "$COMPOSE" exec -T postgres \
  bash -lc 'for i in $(seq 1 60); do psql -U lcc -d lcc -c "SELECT 1" >/dev/null 2>&1 && exit 0; sleep 1; done; exit 1'

WALG_RUN=(
  docker compose -p "$PROJECT" -f "$COMPOSE" exec -T
  -e PGUSER=lcc
  -e PGPASSWORD=lcc
  -e PGDATABASE=lcc
  -e PGHOST=/var/run/postgresql
  -e AWS_ACCESS_KEY_ID=minio
  -e AWS_SECRET_ACCESS_KEY=minio-secret
  -e AWS_REGION=us-east-1
  -e AWS_ENDPOINT=http://minio:9000
  -e AWS_S3_FORCE_PATH_STYLE=true
  -e WALG_S3_PREFIX=s3://lcc-backups/smoke
  -e WALG_LIBSODIUM_KEY=dGVzdC1saWJzb2RpdW0ta2V5LWZvci1zbW9rZSE=
  -u postgres
  postgres
)

echo "backup-push"
"${WALG_RUN[@]}" wal-g backup-push /var/lib/postgresql/data/pgdata

echo "backup-list"
"${WALG_RUN[@]}" wal-g backup-list

echo "backup-fetch"
"${WALG_RUN[@]}" wal-g backup-fetch /tmp/restore-fetch LATEST

echo "backup smoke ok"
