import { beforeEach, describe, expect, it, vi } from "vitest";
import { RatingOutboxConsumer } from "./rating-outbox.consumer.js";

describe("RatingOutboxConsumer", () => {
  const rating = {
    ensureSeed: vi.fn(),
    onTournamentPublished: vi.fn(),
    onTournamentCorrected: vi.fn(),
  };
  const update = vi.fn().mockReturnValue({
    set: vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue(undefined),
    }),
  });
  const selectChain = {
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn(),
  };
  const db = {
    select: vi.fn(() => selectChain),
    update,
  };

  let consumer: RatingOutboxConsumer;

  beforeEach(() => {
    vi.clearAllMocks();
    selectChain.from.mockReturnValue(selectChain);
    selectChain.where.mockReturnValue(selectChain);
    selectChain.orderBy.mockReturnValue(selectChain);
    consumer = new RatingOutboxConsumer(db as never, rating as never);
  });

  it("seeds membership on membership.granted", async () => {
    selectChain.limit.mockResolvedValue([
      {
        id: "o1",
        topic: "membership.granted",
        payload: { membershipId: "m1" },
      },
    ]);
    const n = await consumer.drain();
    expect(n).toBe(1);
    expect(rating.ensureSeed).toHaveBeenCalledWith("m1");
    expect(update).toHaveBeenCalled();
  });

  it("publishes tournament rating on tournament.published", async () => {
    selectChain.limit.mockResolvedValue([
      {
        id: "o2",
        topic: "tournament.published",
        payload: { tournamentId: "t1" },
      },
    ]);
    await consumer.drain();
    expect(rating.onTournamentPublished).toHaveBeenCalledWith("t1");
  });

  it("rebuilds on tournament.corrected", async () => {
    selectChain.limit.mockResolvedValue([
      {
        id: "o3",
        topic: "tournament.corrected",
        payload: { tournamentId: "t2" },
      },
    ]);
    await consumer.drain();
    expect(rating.onTournamentCorrected).toHaveBeenCalledWith("t2");
  });
});
