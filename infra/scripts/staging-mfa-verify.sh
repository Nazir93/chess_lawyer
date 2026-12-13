#!/bin/sh
set -eu
docker exec lcc-staging-sslip-api-1 node -e "fetch('http://127.0.0.1:3000/ready').then(r=>r.text()).then(t=>console.log('ready',t)).catch(e=>{console.error(e);process.exit(1)})"
docker exec lcc-staging-sslip-postgres-1 psql -U lcc -d lcc -c \
  "select c.login, (m.user_id is not null) as has_mfa from admin_credentials c left join admin_mfa m on m.user_id=c.user_id;"
echo "recent_key_errors=$(docker logs lcc-staging-sslip-api-1 --since 5m 2>&1 | grep -c 'MFA_ENCRYPTION_KEY must' || true)"

docker exec lcc-staging-sslip-api-1 node --input-type=module -e '
import { generate } from "otplib";
const login=process.env.ADMIN_BOOTSTRAP_LOGIN;
const password=process.env.ADMIN_BOOTSTRAP_PASSWORD;
const loginRes=await fetch("http://127.0.0.1:3000/v1/auth/admin/password/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({login,password})});
const loginBody=await loginRes.json();
console.log("login", loginRes.status, loginBody.status||loginBody.code);
if(loginBody.status!=="mfa_enrollment_required") process.exit(0);
const token=loginBody.enrollmentToken;
const startRes=await fetch("http://127.0.0.1:3000/v1/auth/admin/mfa/setup/start",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({enrollmentToken:token})});
const start=await startRes.json();
console.log("start", startRes.status, Boolean(start.secret));
const code=await generate({secret:start.secret});
const totp=typeof code==="string"?code:String(code.token);
const confirmRes=await fetch("http://127.0.0.1:3000/v1/auth/admin/mfa/setup/confirm",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({enrollmentToken:token,code:totp})});
console.log("confirm", confirmRes.status, (await confirmRes.text()).slice(0,200));
'
