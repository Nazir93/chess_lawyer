import { beforeEach, describe, expect, it, vi } from "vitest";
import { BadRequestException } from "@nestjs/common";
import { RatingService } from "./rating.service.js";

describe("RatingService", () => {
  const store = {
    ensureMember: vi.fn(),
    latestRunForTournament: vi.fn(),
    listLedger: vi.fn(),
    resetAllMembersToStart: vi.fn(),
    getMembers: vi.fn(),
    applyRun: vi.fn(),
    getMemberRow: vi.fn(),
    deltaInRun: vi.fn(),
    deltasInRun: vi.fn(),
  };
  const tournaments = {
    getRatedSnapshot: vi.fn(),
    listPublishedTournamentIdsChronological: vi.fn(),
    listMemberHistory: vi.fn(),
    memberPlayStats: vi.fn(),
    countRatedTournamentsForMembers: vi.fn(),
  };
  const audit = { write: vi.fn() };
  const membership = {
    listActiveBasics: vi.fn(),
    findActiveIdByUserId: vi.fn(),
  };
  const profiles = {
    getDisplayNames: vi.fn(),
    getVisibilityFlags: vi.fn(),
    getAvatarFileIds: vi.fn(),
  };

  let service: RatingService;

  beforeEach(() => {
    vi.clearAllMocks();
    const reads = {
      listCurrentByMemberIds: vi.fn(async (ids: string[]) => {
        const rows = (await store.getMembers(ids)) as Array<{
          memberId: string;
          lccRating: number;
        }>;
        return new Map(rows.map((r) => [r.memberId, r.lccRating]));
      }),
    };
    service = new RatingService(
      store as never,
      reads as never,
      tournaments as never,
      audit as never,
      membership as never,
      profiles as never,
    );
  });

  it("ensureSeed delegates to store", async () => {
    store.ensureMember.mockResolvedValue({ memberId: "m1", lccRating: 1200 });
    await service.ensureSeed("m1");
    expect(store.ensureMember).toHaveBeenCalledWith("m1");
  });

  it("onTournamentPublished applies when no prior run", async () => {
    store.latestRunForTournament.mockResolvedValue(null);
    tournaments.getRatedSnapshot.mockResolvedValue({
      tournament: {
        id: "t1",
        eventId: "e1",
        ratingPolicy: "rated",
        status: "published",
        publishedAt: new Date(),
      },
      games: [
        {
          whiteMemberId: "a",
          blackMemberId: "b",
          result: "white_win",
        },
      ],
    });
    store.getMembers.mockResolvedValue([
      { memberId: "a", lccRating: 1200, ratedGamesCount: 0 },
      { memberId: "b", lccRating: 1200, ratedGamesCount: 0 },
    ]);
    store.applyRun.mockResolvedValue(undefined);

    await service.onTournamentPublished("t1");

    expect(store.applyRun).toHaveBeenCalledWith(
      expect.objectContaining({
        tournamentId: "t1",
        entries: expect.arrayContaining([
          expect.objectContaining({ memberId: "a", delta: 20, newRating: 1220 }),
          expect.objectContaining({ memberId: "b", delta: -20, newRating: 1180 }),
        ]),
      }),
    );
    expect(store.resetAllMembersToStart).not.toHaveBeenCalled();
  });

  it("recalculate rejects draft tournaments", async () => {
    tournaments.getRatedSnapshot.mockResolvedValue({
      tournament: {
        id: "t1",
        eventId: "e1",
        ratingPolicy: "rated",
        status: "draft",
        publishedAt: null,
      },
      games: [],
    });
    await expect(service.recalculate("t1", "admin1")).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(store.resetAllMembersToStart).not.toHaveBeenCalled();
  });

  it("recalculate appends new runs without deleting ledger history", async () => {
    tournaments.getRatedSnapshot.mockImplementation(async (id: string) => {
      if (id === "t1") {
        return {
          tournament: {
            id: "t1",
            eventId: "e1",
            ratingPolicy: "rated",
            status: "corrected",
            publishedAt: new Date("2026-01-01"),
          },
          // Correction removed player c; only a vs b remains
          games: [
            {
              whiteMemberId: "a",
              blackMemberId: "b",
              result: "white_win",
            },
          ],
        };
      }
      if (id === "t2") {
        return {
          tournament: {
            id: "t2",
            eventId: "e2",
            ratingPolicy: "rated",
            status: "published",
            publishedAt: new Date("2026-02-01"),
          },
          games: [
            {
              whiteMemberId: "a",
              blackMemberId: "b",
              result: "draw",
            },
          ],
        };
      }
      return null;
    });
    tournaments.listPublishedTournamentIdsChronological.mockResolvedValue(["t1", "t2"]);
    store.resetAllMembersToStart.mockResolvedValue(undefined);
    store.getMembers.mockImplementation(async (ids: string[]) =>
      ids.map((id) => ({ memberId: id, lccRating: 1200, ratedGamesCount: 0 })),
    );
    store.applyRun.mockResolvedValue(undefined);

    const out = await service.recalculate("t1", "admin1");
    expect(out).toEqual({ ok: true, tournamentId: "t1" });
    expect(store.resetAllMembersToStart).toHaveBeenCalled();
    expect(store.applyRun).toHaveBeenCalledTimes(2);
    expect(store.applyRun.mock.calls[0][0].tournamentId).toBe("t1");
    expect(store.applyRun.mock.calls[1][0].tournamentId).toBe("t2");
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "RATING_RECALCULATE",
        entityId: "t1",
        actorId: "admin1",
      }),
    );
  });

  it("listLeaderboard sorts by rating then games then number and masks hidden", async () => {
    membership.listActiveBasics.mockResolvedValue([
      { id: "m-low", userId: "u-low", number: "LCC-0002" },
      { id: "m-high", userId: "u-high", number: "LCC-0001" },
      { id: "m-hid", userId: "u-hid", number: "LCC-0003" },
    ]);
    store.getMembers.mockResolvedValue([
      { memberId: "m-low", lccRating: 1180, ratedGamesCount: 1 },
      { memberId: "m-high", lccRating: 1220, ratedGamesCount: 1 },
      { memberId: "m-hid", lccRating: 1200, ratedGamesCount: 0 },
    ]);
    profiles.getDisplayNames.mockResolvedValue(
      new Map([
        ["u-low", "Low"],
        ["u-high", "High"],
        ["u-hid", "Hidden"],
      ]),
    );
    profiles.getVisibilityFlags.mockResolvedValue(
      new Map([
        ["u-low", { showInCatalog: true }],
        ["u-high", { showInCatalog: true }],
        ["u-hid", { showInCatalog: false }],
      ]),
    );
    profiles.getAvatarFileIds.mockResolvedValue(new Map());
    tournaments.listPublishedTournamentIdsChronological.mockResolvedValue([]);
    tournaments.countRatedTournamentsForMembers.mockResolvedValue(
      new Map([
        ["m-high", 2],
        ["m-hid", 0],
        ["m-low", 1],
      ]),
    );

    const out = await service.listLeaderboard({
      limit: 50,
      cursor: null,
      viewerIsAdmin: false,
    });

    expect(out.items.map((r) => r.membershipId)).toEqual(["m-high", "m-hid", "m-low"]);
    expect(out.items[0]?.rank).toBe(1);
    expect(out.items[0]?.provisional).toBe(true);
    expect(out.items[0]?.tournamentsCount).toBe(2);
    expect(out.items[1]?.displayName).toBe("Скрытый участник");
    expect(out.items[1]?.avatarUrl).toBeNull();
    expect(out.items[1]?.catalogVisible).toBe(false);
  });

  it("deltaForMember skips tournament when member absent from latest run", async () => {
    tournaments.listPublishedTournamentIdsChronological.mockResolvedValue([
      "t-old",
      "t-new",
    ]);
    tournaments.getRatedSnapshot.mockImplementation(async (id: string) => ({
      tournament: {
        id,
        eventId: "e",
        ratingPolicy: "rated",
        status: "published",
        publishedAt: new Date(),
      },
      games: [],
    }));
    store.latestRunForTournament.mockImplementation(async (id: string) =>
      id === "t-new" ? "run-new" : "run-old",
    );
    store.deltasInRun.mockImplementation(async (ids: string[], runId: string) => {
      if (runId === "run-new") return new Map(); // member dropped after correction
      if (runId === "run-old" && ids.includes("m1")) {
        return new Map([["m1", 12]]);
      }
      return new Map();
    });

    await expect(service.deltaForMember("m1")).resolves.toBe(12);
    expect(store.deltasInRun).toHaveBeenCalledWith(["m1"], "run-new");
    expect(store.deltasInRun).toHaveBeenCalledWith(["m1"], "run-old");
  });
});
