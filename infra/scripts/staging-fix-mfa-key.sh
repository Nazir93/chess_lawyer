#!/bin/sh
set -eu
ENV=/opt/lcc/env/staging.sslip.env

# Inspect / fix MFA_ENCRYPTION_KEY via python3 (no host node).
python3 - <<'PY'
import base64, os, re, secrets
path = "/opt/lcc/env/staging.sslip.env"
text = open(path, "r", encoding="utf-8").read()
m = re.search(r"^MFA_ENCRYPTION_KEY=(.*)$", text, re.M)
raw = m.group(1).strip() if m else ""
ok = False
try:
    ok = len(base64.b64decode(raw, validate=False)) == 32
except Exception:
    ok = False
print(f"mfa_key_ok={ok} chars={len(raw)}")
if not ok:
    new = base64.b64encode(secrets.token_bytes(32)).decode("ascii")
    if m:
        text = re.sub(r"^MFA_ENCRYPTION_KEY=.*$", f"MFA_ENCRYPTION_KEY={new}", text, count=1, flags=re.M)
    else:
        if not text.endswith("\n"):
            text += "\n"
        text += f"MFA_ENCRYPTION_KEY={new}\n"
    open(path, "w", encoding="utf-8").write(text)
    print("mfa_key_rotated")
else:
    print("mfa_key_kept")
PY

cd /opt/lcc/repo/infra/compose
docker compose -f compose.staging.sslip.yml --env-file "$ENV" up -d --force-recreate --no-deps api 2>&1 | tail -n 5

echo "waiting..."
i=0
while [ "$i" -lt 40 ]; do
  if docker exec lcc-staging-sslip-api-1 wget -qO- http://127.0.0.1:3000/ready >/dev/null 2>&1; then
    echo "api_ready"
    break
  fi
  i=$((i + 1))
  sleep 2
done

docker exec lcc-staging-sslip-api-1 node --input-type=module -e '
import { generate } from "otplib";
const login=process.env.ADMIN_BOOTSTRAP_LOGIN;
const password=process.env.ADMIN_BOOTSTRAP_PASSWORD;
const loginRes=await fetch("http://127.0.0.1:3000/v1/auth/admin/password/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({login,password})});
const loginBody=await loginRes.json();
console.log("login", loginRes.status, loginBody.status||loginBody.code);
if(loginBody.status!=="mfa_enrollment_required"){ process.exit(0); }
const token=loginBody.enrollmentToken;
const startRes=await fetch("http://127.0.0.1:3000/v1/auth/admin/mfa/setup/start",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({enrollmentToken:token})});
const start=await startRes.json();
console.log("start", startRes.status, Boolean(start.secret));
const code=await generate({secret:start.secret});
const totp=typeof code==="string"?code:String(code.token);
const confirmRes=await fetch("http://127.0.0.1:3000/v1/auth/admin/mfa/setup/confirm",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({enrollmentToken:token,code:totp})});
const confirmText=await confirmRes.text();
console.log("confirm", confirmRes.status, confirmText.slice(0,180));
'
