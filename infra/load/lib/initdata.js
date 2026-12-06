import crypto from "k6/crypto";

/** Sign Telegram WebApp initData with the staging bot token (AC-5). */
export function signInitData(botToken, user, queryId = `k6-${Date.now()}`) {
  const authDate = Math.floor(Date.now() / 1000);
  const userJson = JSON.stringify({
    id: user.id,
    first_name: user.first_name || "Load",
    last_name: user.last_name || "Test",
    username: user.username || `load_${user.id}`,
  });
  // Unique query_id per call — identical hashes within one second trip replay protection.
  const pairs = [
    `auth_date=${authDate}`,
    `query_id=${queryId}`,
    `user=${userJson}`,
  ].sort();
  const dataCheckString = pairs.join("\n");
  const secretKey = crypto.hmac("sha256", "WebAppData", botToken, "binary");
  const hash = crypto.hmac("sha256", secretKey, dataCheckString, "hex");
  return `${pairs.join("&")}&hash=${hash}`;
}
