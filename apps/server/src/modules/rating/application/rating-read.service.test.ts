import { describe, expect, it, vi } from "vitest";
import { RatingReadService } from "./rating-read.service.js";

describe("RatingReadService (0051/0053/0062)", () => {
  it("listLedgerForTournament returns empty when no run", async () => {
    const store = {
      latestRunForTournament: vi.fn().mockResolvedValue(null),
      ledgerInRun: vi.fn(),
    };
    const reads = new RatingReadService(store as never);
    const out = await reads.listLedgerForTournament("t1", ["m1"]);
    expect(out.size).toBe(0);
    expect(store.ledgerInRun).not.toHaveBeenCalled();
  });

  it("listDeltasForTournament maps ledger deltas", async () => {
    const store = {
      latestRunForTournament: vi.fn().mockResolvedValue("run-1"),
      ledgerInRun: vi
        .fn()
        .mockResolvedValue(new Map([["m1", { delta: 12, oldRating: 1488 }]])),
    };
    const reads = new RatingReadService(store as never);
    const out = await reads.listDeltasForTournament("t1", ["m1", "m2"]);
    expect(store.ledgerInRun).toHaveBeenCalledWith(["m1", "m2"], "run-1");
    expect(out.get("m1")).toBe(12);
  });

  it("listLedgerForTournament returns oldRating and delta", async () => {
    const store = {
      latestRunForTournament: vi.fn().mockResolvedValue("run-1"),
      ledgerInRun: vi
        .fn()
        .mockResolvedValue(new Map([["m1", { delta: 12, oldRating: 1488 }]])),
    };
    const reads = new RatingReadService(store as never);
    const out = await reads.listLedgerForTournament("t1", ["m1"]);
    expect(out.get("m1")).toEqual({ delta: 12, oldRating: 1488 });
  });
});
