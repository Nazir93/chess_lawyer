import { describe, expect, it } from "vitest";
import type { EventParticipant } from "@lcc/contracts";
import { csvCell, toCheckinCsv } from "./checkin-csv.js";

const row = (partial: Partial<EventParticipant>): EventParticipant => ({
  registrationId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  memberId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
  userId: "cccccccc-cccc-cccc-cccc-cccccccccccc",
  membershipNumber: "LCC-0001",
  displayName: "Иван",
  status: "registered",
  waitlistPosition: null,
  checkedInAt: null,
  ...partial,
});

describe("toCheckinCsv", () => {
  it("omits phone and does not formula-prefix a telegram handle", () => {
    const csv = toCheckinCsv(
      [row({ memberId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb" })],
      { "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb": { telegram: "demo_user" } },
    );
    expect(csv).not.toMatch(/phone/i);
    expect(csv).toContain('"demo_user"');
    expect(csv).not.toContain("'@");
  });

  it("guards a formula-like display name", () => {
    expect(csvCell("=CMD()")).toBe(`"'=CMD()"`);
  });
});
