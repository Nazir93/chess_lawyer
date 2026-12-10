import { describe, expect, it, vi } from "vitest";
import { TournamentsService } from "./tournaments.service.js";

const EVENT_ID = "11111111-1111-4111-8111-111111111111";
const TOURNAMENT_ID = "22222222-2222-4222-8222-222222222222";
const M1 = "33333333-3333-4333-8333-333333333333";
const M2 = "44444444-4444-4444-8444-444444444444";

function publishedStore() {
  return {
    findByEventId: vi.fn().mockResolvedValue({
      id: TOURNAMENT_ID,
      eventId: EVENT_ID,
      system: "swiss",
      status: "published",
      rounds: 1,
      timeControl: "blitz",
      ratingPolicy: "rated",
      tiebreaks: null,
      publishedAt: new Date("2026-01-01T00:00:00Z"),
    }),
    findEventBits: vi.fn().mockResolvedValue({
      id: EVENT_ID,
      freePlayAfter: false,
    }),
    listRegisteredMemberIds: vi.fn().mockResolvedValue([M1, M2]),
    listCurrentGames: vi.fn().mockResolvedValue([
      {
        id: "55555555-5555-4555-8555-555555555555",
        lineageId: "66666666-6666-4666-8666-666666666666",
        version: 1,
        tournamentId: TOURNAMENT_ID,
        roundNo: 1,
        boardNo: 1,
        whiteMemberId: M1,
        blackMemberId: M2,
        result: "white_win",
        isRated: true,
      },
    ]),
    countOtherPublishedTournamentsForMembers: vi.fn().mockResolvedValue(new Map()),
    membershipLabels: vi.fn().mockResolvedValue(
      new Map([
        [M1, { userId: "u1", number: "LCC-1" }],
        [M2, { userId: "u2", number: "LCC-2" }],
      ]),
    ),
  };
}

describe("TournamentsService.getStandings enrichment (0051/0062)", () => {
  it("masks hidden catalog members and fills rating + ledger + avatar", async () => {
    const store = publishedStore();
    const profiles = {
      getDisplayNames: vi.fn().mockResolvedValue(
        new Map([
          ["u1", "Видимый"],
          ["u2", "Секрет"],
        ]),
      ),
      getVisibilityFlags: vi.fn().mockResolvedValue(
        new Map([
          ["u1", { showInCatalog: true }],
          ["u2", { showInCatalog: false }],
        ]),
      ),
      getAvatarFileIds: vi.fn().mockResolvedValue(
        new Map([
          ["u1", "file-1"],
          ["u2", "file-2"],
        ]),
      ),
    };
    const standingsRating = {
      listCurrentByMemberIds: vi.fn().mockResolvedValue(
        new Map([
          [M1, 1500],
          [M2, 1400],
        ]),
      ),
      listDeltasForTournament: vi.fn(),
      listLedgerForTournament: vi.fn().mockResolvedValue(
        new Map([
          [M1, { delta: 20, oldRating: 1480 }],
          [M2, { delta: -20, oldRating: 1420 }],
        ]),
      ),
    };
    const service = new TournamentsService(
      store as never,
      { allow: vi.fn() } as never,
      { write: vi.fn() } as never,
      {} as never,
      profiles as never,
      standingsRating,
    );

    const out = await service.getStandings(EVENT_ID);

    expect(standingsRating.listCurrentByMemberIds).toHaveBeenCalledTimes(1);
    expect(standingsRating.listLedgerForTournament).toHaveBeenCalledTimes(1);
    expect(standingsRating.listLedgerForTournament).toHaveBeenCalledWith(
      TOURNAMENT_ID,
      expect.arrayContaining([M1, M2]),
    );
    expect(standingsRating.listDeltasForTournament).not.toHaveBeenCalled();

    const visible = out.standings.find((r) => r.memberId === M1);
    const hidden = out.standings.find((r) => r.memberId === M2);
    expect(visible).toMatchObject({
      displayName: "Видимый",
      rating: 1500,
      ratingDelta: 20,
      preEventRating: 1480,
      avatarUrl: "/v1/files/file-1/content",
    });
    expect(hidden).toMatchObject({
      displayName: "Скрытый участник",
      rating: 1400,
      ratingDelta: -20,
      preEventRating: 1420,
      avatarUrl: null,
    });
    expect(hidden?.membershipNumber).toBeUndefined();
    expect(visible?.membershipNumber).toBe("LCC-1");
  });

  it("skips ledger batch when tournament is unrated", async () => {
    const store = publishedStore();
    store.findByEventId = vi.fn().mockResolvedValue({
      id: TOURNAMENT_ID,
      eventId: EVENT_ID,
      system: "swiss",
      status: "published",
      rounds: 1,
      timeControl: "blitz",
      ratingPolicy: "unrated",
      tiebreaks: null,
      publishedAt: new Date("2026-01-01T00:00:00Z"),
    });
    const profiles = {
      getDisplayNames: vi.fn().mockResolvedValue(new Map([["u1", "Видимый"]])),
      getVisibilityFlags: vi
        .fn()
        .mockResolvedValue(new Map([["u1", { showInCatalog: true }]])),
      getAvatarFileIds: vi.fn().mockResolvedValue(new Map([["u1", null]])),
    };
    const standingsRating = {
      listCurrentByMemberIds: vi.fn().mockResolvedValue(new Map([[M1, 1500]])),
      listDeltasForTournament: vi.fn(),
      listLedgerForTournament: vi
        .fn()
        .mockResolvedValue(new Map([[M1, { delta: 99, oldRating: 1401 }]])),
    };
    const service = new TournamentsService(
      store as never,
      { allow: vi.fn() } as never,
      { write: vi.fn() } as never,
      {} as never,
      profiles as never,
      standingsRating,
    );
    const out = await service.getStandings(EVENT_ID);
    expect(standingsRating.listLedgerForTournament).not.toHaveBeenCalled();
    expect(out.standings.find((r) => r.memberId === M1)).toMatchObject({
      rating: 1500,
      ratingDelta: null,
      preEventRating: null,
    });
  });

  it("returns null ledger fields when tournament has no calculation run", async () => {
    const store = publishedStore();
    const profiles = {
      getDisplayNames: vi.fn().mockResolvedValue(new Map([["u1", "Видимый"]])),
      getVisibilityFlags: vi
        .fn()
        .mockResolvedValue(new Map([["u1", { showInCatalog: true }]])),
      getAvatarFileIds: vi.fn().mockResolvedValue(new Map([["u1", null]])),
    };
    const standingsRating = {
      listCurrentByMemberIds: vi.fn().mockResolvedValue(new Map([[M1, 1500]])),
      listDeltasForTournament: vi.fn(),
      listLedgerForTournament: vi.fn().mockResolvedValue(new Map()),
    };
    const service = new TournamentsService(
      store as never,
      { allow: vi.fn() } as never,
      { write: vi.fn() } as never,
      {} as never,
      profiles as never,
      standingsRating,
    );
    const out = await service.getStandings(EVENT_ID);
    const row = out.standings.find((r) => r.memberId === M1);
    expect(row).toMatchObject({
      rating: 1500,
      ratingDelta: null,
      preEventRating: null,
    });
  });

  it("returns null rating when port bound but member has no rating row", async () => {
    const store = publishedStore();
    const profiles = {
      getDisplayNames: vi.fn().mockResolvedValue(new Map([["u1", "Видимый"]])),
      getVisibilityFlags: vi
        .fn()
        .mockResolvedValue(new Map([["u1", { showInCatalog: true }]])),
      getAvatarFileIds: vi.fn().mockResolvedValue(new Map([["u1", null]])),
    };
    const standingsRating = {
      listCurrentByMemberIds: vi.fn().mockResolvedValue(new Map()),
      listDeltasForTournament: vi.fn(),
      listLedgerForTournament: vi.fn().mockResolvedValue(new Map()),
    };
    const service = new TournamentsService(
      store as never,
      { allow: vi.fn() } as never,
      { write: vi.fn() } as never,
      {} as never,
      profiles as never,
      standingsRating,
    );
    const out = await service.getStandings(EVENT_ID);
    const row = out.standings.find((r) => r.memberId === M1);
    expect(row).toMatchObject({ rating: null, avatarUrl: null });
  });

  it("returns null rating when port is unbound", async () => {
    const store = publishedStore();
    const profiles = {
      getDisplayNames: vi.fn().mockResolvedValue(new Map([["u1", "Видимый"]])),
      getVisibilityFlags: vi
        .fn()
        .mockResolvedValue(new Map([["u1", { showInCatalog: true }]])),
      getAvatarFileIds: vi.fn().mockResolvedValue(new Map([["u1", null]])),
    };
    const service = new TournamentsService(
      store as never,
      { allow: vi.fn() } as never,
      { write: vi.fn() } as never,
      {} as never,
      profiles as never,
      null,
    );

    const out = await service.getStandings(EVENT_ID);
    const row = out.standings.find((r) => r.memberId === M1);
    expect(row).toMatchObject({
      displayName: "Видимый",
      rating: null,
      avatarUrl: null,
    });
  });
});
