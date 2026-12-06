import { describe, expect, it, vi } from "vitest";
import { RatingReadService } from "./rating-read.service.js";

describe("RatingReadService (0051/0053)", () => {
  it("listDeltasForTournament returns empty when no run", async () => {
    const store = {
      latestRunForTournament: vi.fn().mockResolvedValue(null),
      deltasInRun: vi.fn(),
    };
    const reads = new RatingReadService(store as never);
    const out = await reads.listDeltasForTournament("t1", ["m1"]);
    expect(out.size).toBe(0);
    expect(store.deltasInRun).not.toHaveBeenCalled();
  });

  it("listDeltasForTournament batches via latest run", async () => {
    const store = {
      latestRunForTournament: vi.fn().mockResolvedValue("run-1"),
      deltasInRun: vi.fn().mockResolvedValue(new Map([["m1", 12]])),
    };
    const reads = new RatingReadService(store as never);
    const out = await reads.listDeltasForTournament("t1", ["m1", "m2"]);
    expect(store.deltasInRun).toHaveBeenCalledWith(["m1", "m2"], "run-1");
    expect(out.get("m1")).toBe(12);
  });
});
