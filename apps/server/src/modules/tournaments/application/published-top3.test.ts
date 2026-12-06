import { describe, expect, it, vi } from "vitest";
import { TournamentsService } from "./tournaments.service.js";

describe("TournamentsService.getPublishedTop3ByEventIds (0050)", () => {
  it("returns empty map for empty input without store calls", async () => {
    const store = {
      listPublishedByEventIds: vi.fn(),
      listCurrentGamesForTournaments: vi.fn(),
      membershipLabels: vi.fn(),
    };
    const service = new TournamentsService(
      store as never,
      { allow: vi.fn() } as never,
      { write: vi.fn() } as never,
      {} as never,
      {
        getDisplayNames: vi.fn(),
        getVisibilityFlags: vi.fn(),
      } as never,
      null,
    );
    const out = await service.getPublishedTop3ByEventIds([]);
    expect(out.size).toBe(0);
    expect(store.listPublishedByEventIds).not.toHaveBeenCalled();
  });

  it("masks hidden catalog names on podium rows", async () => {
    const store = {
      listPublishedByEventIds: vi.fn().mockResolvedValue([
        {
          id: "t1",
          eventId: "e1",
          system: "swiss",
          status: "published",
        },
      ]),
      listCurrentGamesForTournaments: vi.fn().mockResolvedValue([
        {
          tournamentId: "t1",
          roundNo: 1,
          boardNo: 1,
          whiteMemberId: "m1",
          blackMemberId: "m2",
          result: "white_win",
        },
      ]),
      membershipLabels: vi.fn().mockResolvedValue(
        new Map([
          ["m1", { userId: "u1", number: "LCC-1" }],
          ["m2", { userId: "u2", number: "LCC-2" }],
        ]),
      ),
    };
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
    };
    const service = new TournamentsService(
      store as never,
      { allow: vi.fn() } as never,
      { write: vi.fn() } as never,
      {} as never,
      profiles as never,
      null,
    );
    const out = await service.getPublishedTop3ByEventIds(["e1"]);
    const top = out.get("e1") ?? [];
    expect(top.length).toBeGreaterThan(0);
    expect(top.some((r) => r.displayName === "Видимый")).toBe(true);
    expect(top.some((r) => r.displayName === "Секрет")).toBe(false);
    expect(top.some((r) => r.displayName === "Скрытый участник")).toBe(true);
  });
});
