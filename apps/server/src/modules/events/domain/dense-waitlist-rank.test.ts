import { describe, expect, it } from "vitest";
import { denseWaitlistRank, type WaitlistPeer } from "./dense-waitlist-rank.js";

function peer(
  id: string,
  waitlistPosition: number | null,
  createdAt: string,
): WaitlistPeer {
  return { id, waitlistPosition, createdAt: new Date(createdAt) };
}

describe("denseWaitlistRank (spec 0048)", () => {
  it("maps gapped tickets to dense ranks", () => {
    const peers = [
      peer("a", 1, "2030-01-01T10:00:00.000Z"),
      peer("b", 3, "2030-01-01T11:00:00.000Z"),
      peer("c", 5, "2030-01-01T12:00:00.000Z"),
    ];
    expect(denseWaitlistRank("a", peers)).toBe(1);
    expect(denseWaitlistRank("b", peers)).toBe(2);
    expect(denseWaitlistRank("c", peers)).toBe(3);
  });

  it("returns null when mine is not among peers", () => {
    const peers = [peer("a", 1, "2030-01-01T10:00:00.000Z")];
    expect(denseWaitlistRank("missing", peers)).toBeNull();
  });

  it("tie-breaks equal tickets by createdAt then id", () => {
    const peers = [
      peer("z", 2, "2030-01-01T12:00:00.000Z"),
      peer("a", 2, "2030-01-01T10:00:00.000Z"),
      peer("m", 2, "2030-01-01T10:00:00.000Z"),
    ];
    expect(denseWaitlistRank("a", peers)).toBe(1);
    expect(denseWaitlistRank("m", peers)).toBe(2);
    expect(denseWaitlistRank("z", peers)).toBe(3);
  });

  it("does not mutate the input peers array order for ranking stability", () => {
    const peers = [
      peer("c", 5, "2030-01-01T12:00:00.000Z"),
      peer("a", 1, "2030-01-01T10:00:00.000Z"),
    ];
    const before = peers.map((p) => p.id);
    denseWaitlistRank("c", peers);
    expect(peers.map((p) => p.id)).toEqual(before);
  });
});
