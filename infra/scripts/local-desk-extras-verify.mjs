/**
 * Local verify for spec 0081 via DEV session (APP_ENV=local).
 * node infra/scripts/local-desk-extras-verify.mjs
 */
const API = process.env.API_BASE || "http://127.0.0.1:3000";

async function main() {
  const jar = { cookie: "" };

  function pickCookie(res) {
    const raw = res.headers.getSetCookie?.() ?? [];
    const parts = raw.map((c) => c.split(";")[0]).filter(Boolean);
    if (parts.length) jar.cookie = parts.join("; ");
  }

  async function api(method, path, body) {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: {
        Accept: "application/json",
        ...(jar.cookie ? { Cookie: jar.cookie } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    pickCookie(res);
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    return { status: res.status, data };
  }

  const login = await api("POST", "/v1/dev/sessions", {
    telegramId: 9000000001,
    client: "admin",
  });
  console.log(`dev_session=${login.status}`);
  if (login.status !== 200 && login.status !== 201) {
    console.error(login.data);
    process.exit(1);
  }

  const venues = await api("GET", "/v1/admin/venues");
  console.log(
    `venues=${venues.status} count=${Array.isArray(venues.data) ? venues.data.length : "?"}`,
  );
  const venueId = Array.isArray(venues.data)
    ? venues.data[0]?.id
    : venues.data?.items?.[0]?.id;
  if (!venueId) {
    console.error("no venue");
    process.exit(1);
  }

  const venuePatch = await api("PATCH", `/v1/admin/venues/${venueId}`, {
    metro: "Арбатская",
  });
  console.log(`venuePatch=${venuePatch.status} metro=${venuePatch.data?.metro}`);

  const members = await api("GET", "/v1/admin/members");
  const memberList = Array.isArray(members.data)
    ? members.data
    : (members.data?.items ?? []);
  console.log(`members=${members.status} count=${memberList.length}`);
  const memberId = memberList[0]?.id ?? memberList[0]?.membershipId;
  if (!memberId) {
    console.error("no member", members.data);
    process.exit(1);
  }

  const note = await api("PATCH", `/v1/admin/members/${memberId}/note`, {
    adminNote: "local verify note 0081",
  });
  console.log(`notePatch=${note.status}`);
  const member = await api("GET", `/v1/admin/members/${memberId}`);
  console.log(`adminNote=${JSON.stringify(member.data?.adminNote)}`);

  const events = await api("GET", "/v1/admin/events");
  const eventList = Array.isArray(events.data)
    ? events.data
    : (events.data?.items ?? []);
  const eventId = eventList[0]?.id;
  console.log(`events=${events.status} first=${eventId?.slice(0, 8)}`);

  let promoteStatus = "skipped";
  let afterStatus = "skipped";
  if (eventId) {
    const parts = await api("GET", `/v1/admin/events/${eventId}/participants`);
    const list = Array.isArray(parts.data) ? parts.data : [];
    const wl = list.find((p) => p.status === "waitlisted");
    console.log(
      `participants=${parts.status} waitlisted=${list.filter((p) => p.status === "waitlisted").length}`,
    );
    if (wl?.registrationId) {
      const promote = await api(
        "POST",
        `/v1/admin/events/${eventId}/registrations/${wl.registrationId}/promote`,
        { reason: "local-verify-0081" },
      );
      promoteStatus = `${promote.status}:${JSON.stringify(promote.data).slice(0, 120)}`;
      const after = await api("GET", `/v1/admin/events/${eventId}/participants`);
      const row = (Array.isArray(after.data) ? after.data : []).find(
        (p) => p.registrationId === wl.registrationId,
      );
      afterStatus = `${row?.status}|${row?.waitlistPosition ?? "null"}`;
    } else {
      promoteStatus = "no_waitlisted_row";
    }
  }

  console.log(`promote=${promoteStatus}`);
  console.log(`after=${afterStatus}`);

  const okMetro = venuePatch.status === 200 && venuePatch.data?.metro === "Арбатская";
  const okNote =
    note.status === 200 && member.data?.adminNote === "local verify note 0081";
  const okPromote =
    promoteStatus.startsWith("200:") && afterStatus.startsWith("registered");

  console.log(
    `VERDICT=${okMetro && okNote ? (okPromote ? "PASS" : "PARTIAL_UI_DATA") : "FAIL"} metro=${okMetro} note=${okNote} promote=${okPromote}`,
  );
  process.exit(okMetro && okNote ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
