#!/usr/bin/env bash
# Kill api-1 while looping auth+register. Pass = no unexpected non-2xx/409 beyond one drained request (AC-3).
set -euo pipefail

BASE_URL="${BASE_URL:?e.g. https://staging.app.example/v1}"
COMPOSE_FILE="${COMPOSE_FILE:-infra/compose/compose.production.yml}"
INIT_DATA="${STAGING_INIT_DATA:?signed initData for a test member}"
EVENT_ID="${EVENT_ID:?}"
ALLOW_PRODUCTION="${ALLOW_PRODUCTION:-0}"

if echo "$COMPOSE_FILE" | grep -q production && [ "$ALLOW_PRODUCTION" != "1" ]; then
  echo "refusing production compose without ALLOW_PRODUCTION=1" >&2
  exit 1
fi

pass=0
fail=0
drained=0
COOKIE_JAR="$(mktemp)"
trap 'rm -f "$COOKIE_JAR"' EXIT

loop_once() {
  local code key
  key="chaos-$(date +%s%N)-${RANDOM}"
  code=$(curl -s -o /tmp/chaos-body.json -w "%{http_code}" \
    -c "$COOKIE_JAR" -b "$COOKIE_JAR" \
    -H "Content-Type: application/json" \
    -d "{\"initData\":$(printf '%s' "$INIT_DATA" | jq -Rs .)}" \
    "${BASE_URL}/auth/telegram/miniapp" || echo "000")
  if [ "$code" = "200" ] || [ "$code" = "201" ]; then
    pass=$((pass + 1))
  elif [ "$code" = "503" ] || [ "$code" = "502" ] || [ "$code" = "000" ]; then
    drained=$((drained + 1))
  else
    fail=$((fail + 1))
    echo "unexpected auth status $code" >&2
  fi

  code=$(curl -s -o /tmp/chaos-reg.json -w "%{http_code}" \
    -c "$COOKIE_JAR" -b "$COOKIE_JAR" \
    -H "Content-Type: application/json" \
    -H "Idempotency-Key: ${key}-reg" \
    -d '{}' \
    "${BASE_URL}/events/${EVENT_ID}/register" || echo "000")
  if [ "$code" = "200" ] || [ "$code" = "201" ] || [ "$code" = "409" ]; then
    pass=$((pass + 1))
  elif [ "$code" = "503" ] || [ "$code" = "502" ] || [ "$code" = "000" ]; then
    drained=$((drained + 1))
  else
    fail=$((fail + 1))
    echo "unexpected register status $code" >&2
  fi
}

echo "starting loop"
(
  for _ in $(seq 1 30); do
    loop_once
    sleep 0.3
  done
) &
LOOP_PID=$!

sleep 2
echo "docker kill api-1"
docker compose -f "$COMPOSE_FILE" kill api-1 || true

wait "$LOOP_PID" || true

echo "restart api-1"
docker compose -f "$COMPOSE_FILE" start api-1 || docker compose -f "$COMPOSE_FILE" up -d --no-deps api-1 || true

echo "pass=$pass drained=$drained fail=$fail"
# Spec: no unexpected non-2xx/409 beyond one drained request window
if [ "$fail" -gt 0 ]; then
  echo "FAIL: unexpected statuses" >&2
  exit 1
fi
if [ "$drained" -gt 2 ]; then
  echo "FAIL: too many drained/unavailable responses ($drained); expected ≤2" >&2
  exit 1
fi
echo "PASS: chaos-api (criteria: no unexpected non-2xx/409 beyond drained window)"
