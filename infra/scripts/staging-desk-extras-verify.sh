#!/usr/bin/env bash
# Staging verify for spec 0081. Run on VPS.
set -euo pipefail
PG=lcc-staging-sslip-postgres-1
API=lcc-staging-sslip-api-1
ORIGIN=https://admin.lawyerchess.com
TMP=/tmp/desk-extras-verify
mkdir -p "$TMP"

psql() { docker exec "$PG" psql -U lcc -d lcc -Atc "$1"; }

echo "=== AC schema ==="
METRO_COL=$(psql "SELECT column_name FROM information_schema.columns WHERE table_name='venues' AND column_name='metro';")
NOTE_COL=$(psql "SELECT column_name FROM information_schema.columns WHERE table_name='memberships' AND column_name='admin_note';")
DUES=$(psql "SELECT coalesce(string_agg(table_name||'.'||column_name,','),'') FROM information_schema.columns WHERE table_schema='public' AND (column_name ILIKE '%dues%' OR table_name ILIKE '%dues%')")
echo "metro_col=$METRO_COL"
echo "admin_note_col=$NOTE_COL"
echo "dues_cols=${DUES:-(none)}"

ADMIN_USER=$(psql "SELECT user_id FROM admin_credentials LIMIT 1;")
EVENT_ROW=$(psql "SELECT e.id || '|' || coalesce(e.capacity::text,'') || '|' || (SELECT count(*)::text FROM registrations r WHERE r.event_id=e.id AND r.status='registered') FROM events e ORDER BY e.start_at DESC NULLS LAST LIMIT 1;")
EVENT_ID=${EVENT_ROW%%|*}
REST=${EVENT_ROW#*|}
CAPACITY=${REST%%|*}
REG_COUNT=${REST##*|}
echo "event=${EVENT_ID:0:8} capacity=$CAPACITY reg=$REG_COUNT"

if [[ -n "$CAPACITY" && "$CAPACITY" =~ ^[0-9]+$ && "$CAPACITY" -le "$REG_COUNT" ]]; then
  NEW_CAP=$((REG_COUNT + 2))
  psql "UPDATE events SET capacity = $NEW_CAP WHERE id = '$EVENT_ID';"
  echo "capacity_bumped=$NEW_CAP"
fi

MEMBER_ID=$(psql "SELECT m.id FROM memberships m WHERE NOT EXISTS (SELECT 1 FROM registrations r WHERE r.event_id='$EVENT_ID' AND r.member_id=m.id) ORDER BY CASE WHEN m.status='active' THEN 0 ELSE 1 END, m.number LIMIT 1;")
REG_ID=$(cat /proc/sys/kernel/random/uuid)
psql "UPDATE registrations SET waitlist_position = waitlist_position + 100 WHERE event_id='$EVENT_ID' AND waitlist_position IS NOT NULL;"
if [[ -n "$MEMBER_ID" ]]; then
  psql "INSERT INTO registrations (id, event_id, member_id, status, waitlist_position, created_at) VALUES ('$REG_ID', '$EVENT_ID', '$MEMBER_ID', 'waitlisted', 1, now());"
else
  EXISTING=$(psql "SELECT id || '|' || member_id FROM registrations WHERE event_id='$EVENT_ID' AND status='waitlisted' ORDER BY created_at DESC LIMIT 1;")
  REG_ID=${EXISTING%%|*}
  MEMBER_ID=${EXISTING#*|}
  psql "UPDATE registrations SET waitlist_position = 1, status='waitlisted' WHERE id='$REG_ID';"
  echo "reused_waitlist=${REG_ID:0:8}"
fi
echo "seed_waitlist=${REG_ID:0:8} member=${MEMBER_ID:0:8}"
VENUE_ID=$(psql "SELECT id FROM venues LIMIT 1;")

docker exec "$API" node -e '
const {createHash,randomBytes,randomUUID}=require("crypto");
const fs=require("fs");
const token=randomBytes(32).toString("base64url");
const hash=createHash("sha256").update(token).digest("base64url");
fs.writeFileSync("/tmp/desk_token", token);
fs.writeFileSync("/tmp/desk_hash", hash);
fs.writeFileSync("/tmp/desk_sid", randomUUID());
'
TOKEN=$(docker exec "$API" cat /tmp/desk_token)
HASH=$(docker exec "$API" cat /tmp/desk_hash)
SESSION_ID=$(docker exec "$API" cat /tmp/desk_sid)

psql "UPDATE auth_sessions SET revoked_at = now() WHERE user_id='$ADMIN_USER' AND client='admin' AND revoked_at IS NULL;"
psql "INSERT INTO auth_sessions (id, user_id, client, token_hash, created_at, expires_at, last_seen_at, revoked_at) VALUES ('$SESSION_ID', '$ADMIN_USER', 'admin', '$HASH', now(), now() + interval '2 hours', now(), NULL);"
COOKIE="__Host-lcc_admin=${TOKEN}"
printf '%s' "$COOKIE" > "$TMP/cookie"

api_call() {
  local method=$1
  local path=$2
  local body=${3:-}
  docker exec -e METHOD="$method" -e PATH_="$path" -e BODY="$body" -e COOKIE="$COOKIE" -e ORIGIN="$ORIGIN" "$API" \
    node -e '
const method=process.env.METHOD;
const path=process.env.PATH_;
const body=process.env.BODY;
const opts={method,headers:{Accept:"application/json",Cookie:process.env.COOKIE,Origin:process.env.ORIGIN}};
if(body){opts.headers["Content-Type"]="application/json";opts.body=body;}
fetch("http://127.0.0.1:3000"+path,opts).then(async r=>{
  const t=await r.text(); let d; try{d=JSON.parse(t)}catch{d=t};
  process.stdout.write(JSON.stringify({status:r.status,data:d}));
}).catch(e=>{console.error(String(e)); process.exit(1);});
'
}

echo "=== HTTP ==="
SESSION=$(api_call GET /v1/admin/session)
echo "session=$SESSION" | head -c 240; echo

PROMOTE=$(api_call POST "/v1/admin/events/$EVENT_ID/registrations/$REG_ID/promote" '{"reason":"verify-0081"}')
echo "promote=$PROMOTE"

AFTER_STATUS=$(psql "SELECT status || '|' || coalesce(waitlist_position::text,'null') FROM registrations WHERE id='$REG_ID';")
echo "after_db=$AFTER_STATUS"
OFFERS=$(psql "SELECT count(*) FROM seat_offers WHERE registration_id='$REG_ID';")
echo "seat_offers=$OFFERS"

VENUE=$(api_call PATCH "/v1/admin/venues/$VENUE_ID" '{"metro":"Третьяковская"}')
echo "venue=$VENUE"
NOTE=$(api_call PATCH "/v1/admin/members/$MEMBER_ID/note" '{"adminNote":"verify note 0081"}')
echo "note=$NOTE"
MEMBER=$(api_call GET "/v1/admin/members/$MEMBER_ID")
echo "member=$MEMBER" | head -c 300; echo

METRO_DB=$(psql "SELECT coalesce(metro,'') FROM venues WHERE id='$VENUE_ID';")
NOTE_DB=$(psql "SELECT coalesce(admin_note,'') FROM memberships WHERE id='$MEMBER_ID';")
echo "metro_db=$METRO_DB"
echo "note_db=$NOTE_DB"

AUDIT=$(psql "SELECT coalesce(string_agg(action, ','), '') FROM (SELECT action FROM audit_logs WHERE created_at > now() - interval '15 minutes' ORDER BY created_at DESC LIMIT 8) s;")
echo "audit=$AUDIT"

OK=1
[[ "$METRO_COL" == "metro" ]] || OK=0
[[ "$NOTE_COL" == "admin_note" ]] || OK=0
[[ -z "$DUES" ]] || OK=0
[[ "$AFTER_STATUS" == "registered|null" ]] || OK=0
[[ "$OFFERS" == "0" ]] || OK=0
[[ "$METRO_DB" == "Третьяковская" ]] || OK=0
[[ "$NOTE_DB" == "verify note 0081" ]] || OK=0

if [[ $OK -eq 1 ]]; then
  echo "VERDICT=PASS"
  exit 0
fi
echo "VERDICT=FAIL"
exit 1
