import { BadRequestException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EventsService } from "./events.service.js";

describe("EventsService", () => {
  const store = {
    insertEvent: vi.fn(),
    findById: vi.fn(),
    findTournament: vi.fn(),
    findVenueBits: vi.fn(),
    updateEvent: vi.fn(),
    upsertTournament: vi.fn(),
    cancelWithOutbox: vi.fn(),
    transitionStatus: vi.fn(),
    completeWithNoShows: vi.fn(),
    listAdmin: vi.fn(),
    listMember: vi.fn(),
    findNextPublished: vi.fn(),
    listRegistrationPreview: vi.fn(),
    claimEventAnnounce: vi.fn(),
  };
  const venues = {
    getAdmin: vi.fn(),
  };
  const settings = {
    getBusinessRule: vi.fn(),
  };
  const audit = {
    write: vi.fn(),
  };
  const membership = {
    findActiveByUserId: vi.fn(),
    findActiveByNumber: vi.fn(),
  };
  const cards = {
    consumeToken: vi.fn(),
    findMembershipForVerify: vi.fn(),
  };
  const profiles = {
    getDisplayNames: vi.fn(),
    getDisplayName: vi.fn(),
    getVisibilityFlags: vi.fn(),
    getAvatarFileIds: vi.fn(),
  };
  const roles = {
    assignEventOrganizer: vi.fn(),
    listEventOrganizers: vi.fn(),
  };
  const matrix = {
    allow: vi.fn(),
  };
  const config = {
    get: vi.fn((key: string) => (key === "APP_ORIGIN" ? "http://127.0.0.1:5173" : "")),
  };

  let service: EventsService;

  beforeEach(() => {
    vi.clearAllMocks();
    store.listRegistrationPreview.mockResolvedValue(new Map());
    store.claimEventAnnounce = vi.fn().mockResolvedValue({
      created: true,
      outboxId: "ob1",
    });
    profiles.getDisplayNames.mockResolvedValue(new Map());
    profiles.getVisibilityFlags.mockResolvedValue(new Map());
    profiles.getAvatarFileIds.mockResolvedValue(new Map());
    service = new EventsService(
      store as never,
      venues as never,
      settings as never,
      audit as never,
      membership as never,
      cards as never,
      profiles as never,
      roles as never,
      matrix as never,
      config as never,
    );
  });

  it("creates draft with default title and BR08 cutoff", async () => {
    venues.getAdmin.mockResolvedValue({
      id: "v1",
      name: "Клубный зал",
      address: "Москва",
      mapUrl: null,
      coverFileId: null,
      archivedAt: null,
    });
    settings.getBusinessRule.mockResolvedValue({
      defaultCutoffHoursBeforeStart: 24,
    });
    const startAt = new Date("2030-06-15T18:00:00.000Z");
    store.insertEvent.mockResolvedValue({
      event: {
        id: "e1",
        type: "club_night",
        title: "Клубный зал, 15 июня 2030 г.",
        venueId: "v1",
        description: null,
        startAt,
        cutoffAt: new Date(startAt.getTime() - 24 * 3600 * 1000),
        capacity: null,
        registeredCount: 0,
        status: "draft",
        cancelReason: null,
        freePlayAfter: false,
        createdBy: "a1",
        createdAt: new Date(),
      },
      tournament: null,
    });

    const detail = await service.create(
      {
        type: "club_night",
        venueId: "v1",
        startAt: startAt.toISOString(),
      },
      "a1",
    );

    expect(store.insertEvent).toHaveBeenCalled();
    const afterInsert = store.insertEvent.mock.calls[0]?.[1] as
      ((tx: unknown, id: string) => Promise<void>) | undefined;
    expect(afterInsert).toBeTypeOf("function");
    await afterInsert?.({}, "e1");
    expect(detail.status).toBe("draft");
    expect(detail.title).toContain("Клубный зал");
    expect(audit.write).toHaveBeenCalled();
  });

  it("complete flips leftover registered to no_show via store", async () => {
    store.findById.mockResolvedValue({
      id: "e1",
      status: "published",
      venueId: "v1",
      type: "lecture",
      title: "t",
      description: null,
      startAt: new Date(),
      cutoffAt: new Date(),
      capacity: null,
      registeredCount: 1,
      cancelReason: null,
      freePlayAfter: false,
      createdBy: "a1",
      createdAt: new Date(),
    });
    store.findTournament.mockResolvedValue(null);
    store.findVenueBits.mockResolvedValue({
      venueId: "v1",
      venueName: "Hall",
      venueAddress: "Addr",
      venueMapUrl: null,
      venueCoverFileId: null,
    });
    store.completeWithNoShows.mockImplementation(async (_id, _from, after) => {
      await after?.({}, 2);
      return { id: "e1", status: "completed" };
    });

    await service.complete("e1", "a1");
    expect(store.completeWithNoShows).toHaveBeenCalledWith(
      "e1",
      ["published", "registration_closed"],
      expect.any(Function),
    );
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "EVENT_COMPLETE",
        metadata: { noShowCount: 2 },
      }),
      {},
    );
  });

  it("checkIn denies without checkin.verify", async () => {
    matrix.allow.mockReturnValue(false);
    await expect(
      service.checkIn("e1", { id: "u1" } as never, {
        membershipNumber: "LCC-0001",
      }),
    ).rejects.toMatchObject({ response: { code: "checkin_forbidden" } });
  });

  it("rejects cancel without usable reason and publishes via transition", async () => {
    store.findById.mockResolvedValue({
      id: "e1",
      status: "draft",
      venueId: "v1",
      type: "lecture",
      title: "t",
      description: null,
      startAt: new Date(),
      cutoffAt: new Date(),
      capacity: null,
      registeredCount: 0,
      cancelReason: null,
      freePlayAfter: false,
      createdBy: "a1",
      createdAt: new Date(),
    });
    store.findTournament.mockResolvedValue(null);
    store.findVenueBits.mockResolvedValue({
      venueId: "v1",
      venueName: "Hall",
      venueAddress: "Addr",
      venueMapUrl: null,
      venueCoverFileId: null,
    });
    store.transitionStatus.mockResolvedValue({
      id: "e1",
      status: "published",
    });

    await expect(service.cancel("e1", "   ", "a1")).rejects.toBeInstanceOf(
      BadRequestException,
    );

    await service.publish("e1", "a1");
    expect(store.transitionStatus).toHaveBeenCalledWith(
      "e1",
      "published",
      ["draft"],
      expect.any(Function),
    );
  });

  it("cancel happy path writes outbox via store", async () => {
    store.findById.mockResolvedValue({
      id: "e1",
      status: "published",
      venueId: "v1",
      type: "lecture",
      title: "t",
      description: null,
      startAt: new Date(),
      cutoffAt: new Date(),
      capacity: null,
      registeredCount: 0,
      cancelReason: null,
      freePlayAfter: false,
      createdBy: "a1",
      createdAt: new Date(),
    });
    store.findTournament.mockResolvedValue(null);
    store.findVenueBits.mockResolvedValue({
      venueId: "v1",
      venueName: "Hall",
      venueAddress: "Addr",
      venueMapUrl: null,
      venueCoverFileId: null,
    });
    store.cancelWithOutbox.mockResolvedValue({
      id: "e1",
      status: "cancelled",
    });
    await service.cancel("e1", "force majeure", "a1");
    expect(store.cancelWithOutbox).toHaveBeenCalledWith(
      "e1",
      "force majeure",
      ["draft", "published", "registration_closed"],
      expect.any(Function),
    );
  });

  it("hides draft from member detail and ics", async () => {
    store.findById.mockResolvedValue({
      id: "e1",
      status: "draft",
      venueId: null,
      type: "other",
      title: "t",
      description: null,
      startAt: new Date(),
      cutoffAt: new Date(),
      capacity: null,
      registeredCount: 0,
      cancelReason: null,
      freePlayAfter: false,
      createdBy: "a1",
      createdAt: new Date(),
    });
    store.findTournament.mockResolvedValue(null);
    store.findVenueBits.mockResolvedValue({
      venueId: null,
      venueName: null,
      venueAddress: null,
      venueMapUrl: null,
      venueCoverFileId: null,
    });
    await expect(service.getMember("e1")).rejects.toMatchObject({
      response: { code: "event_not_found" },
    });
    await expect(service.getIcs("e1")).rejects.toMatchObject({
      response: { code: "event_not_found" },
    });
  });

  it("getNextEventSummary returns null when empty", async () => {
    store.findNextPublished.mockResolvedValue(null);
    expect(await service.getNextEventSummary()).toBeNull();
  });

  it("getNextEventSummary maps published row", async () => {
    store.findNextPublished.mockResolvedValue({
      id: "e9",
      type: "club_night",
      title: "Soon",
      status: "published",
      startAt: new Date("2031-01-01T18:00:00.000Z"),
      cutoffAt: new Date("2030-12-31T18:00:00.000Z"),
      capacity: null,
      registeredCount: 0,
      freePlayAfter: false,
      cancelReason: null,
      description: null,
      venueId: "v1",
      venueName: "Hall",
      venueAddress: "Addr",
      venueMapUrl: null,
      venueCoverFileId: null,
      createdBy: "a1",
      createdAt: new Date(),
      tournament: null,
    });
    const next = await service.getNextEventSummary();
    expect(next?.id).toBe("e9");
    expect(next?.venueName).toBe("Hall");
    expect(next?.coverFileId).toBeNull();
    expect(next?.participantsPreview).toEqual([]);
  });

  it("masks hidden catalog members in participantsPreview", async () => {
    store.listMember.mockResolvedValue([
      {
        id: "e1",
        type: "club_night",
        title: "Night",
        status: "published",
        startAt: new Date("2031-01-01T18:00:00.000Z"),
        cutoffAt: new Date("2030-12-31T18:00:00.000Z"),
        capacity: 10,
        registeredCount: 2,
        freePlayAfter: false,
        cancelReason: null,
        description: null,
        venueId: "v1",
        venueName: "Hall",
        venueAddress: "Addr",
        venueMapUrl: null,
        venueCoverFileId: "11111111-1111-1111-1111-111111111111",
        createdBy: "a1",
        createdAt: new Date(),
        tournament: null,
      },
    ]);
    store.listRegistrationPreview.mockResolvedValue(
      new Map([
        [
          "e1",
          [
            { memberId: "m-vis", userId: "u-vis" },
            { memberId: "m-hid", userId: "u-hid" },
          ],
        ],
      ]),
    );
    profiles.getDisplayNames.mockResolvedValue(
      new Map([
        ["u-vis", "Анна"],
        ["u-hid", "Секрет"],
      ]),
    );
    profiles.getVisibilityFlags.mockResolvedValue(
      new Map([
        ["u-vis", { showInCatalog: true }],
        ["u-hid", { showInCatalog: false }],
      ]),
    );
    profiles.getAvatarFileIds.mockResolvedValue(
      new Map([
        ["u-vis", "22222222-2222-2222-2222-222222222222"],
        ["u-hid", "33333333-3333-3333-3333-333333333333"],
      ]),
    );
    const { items } = await service.listMember({ tab: "upcoming" });
    expect(items[0]?.coverFileId).toBe("11111111-1111-1111-1111-111111111111");
    expect(items[0]?.participantsPreview).toEqual([
      {
        displayName: "Анна",
        avatarUrl: "/v1/files/22222222-2222-2222-2222-222222222222/content",
      },
      { displayName: "Участник клуба", avatarUrl: null },
    ]);
  });

  it("maps rapid filter to tournament + timeControl hint", async () => {
    store.listMember.mockResolvedValue([]);
    await service.listMember({ tab: "upcoming", typeFilter: "rapid" });
    expect(store.listMember).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "tournament",
        timeControlHint: "rapid",
      }),
    );
  });

  it("announce claims outbox for published events", async () => {
    store.findById.mockResolvedValue({
      id: "e1",
      type: "club_night",
      title: "Night",
      status: "published",
      startAt: new Date("2031-01-01T18:00:00.000Z"),
      cutoffAt: new Date("2030-12-31T18:00:00.000Z"),
      capacity: 10,
      registeredCount: 0,
      freePlayAfter: false,
      cancelReason: null,
      description: null,
      venueId: "v1",
      createdBy: "a1",
      createdAt: new Date(),
    });
    store.findTournament.mockResolvedValue(null);
    store.findVenueBits.mockResolvedValue({
      venueName: "Hall",
      venueAddress: "Addr",
      venueMapUrl: null,
      venueCoverFileId: null,
    });
    await service.announce("e1", "admin1", "key-1");
    expect(store.claimEventAnnounce).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: "e1",
        actorId: "admin1",
        idempotencyKey: "key-1",
        payload: expect.objectContaining({
          title: "Night",
          venue: "Hall",
          registerUrl: "http://127.0.0.1:5173/",
        }),
      }),
    );
  });

  it("announce replay reuses claim without requiring a second outbox create", async () => {
    store.findById.mockResolvedValue({
      id: "e1",
      type: "club_night",
      title: "Night",
      status: "published",
      startAt: new Date("2031-01-01T18:00:00.000Z"),
      cutoffAt: new Date("2030-12-31T18:00:00.000Z"),
      capacity: 10,
      registeredCount: 0,
      freePlayAfter: false,
      cancelReason: null,
      description: null,
      venueId: "v1",
      createdBy: "a1",
      createdAt: new Date(),
    });
    store.findTournament.mockResolvedValue(null);
    store.findVenueBits.mockResolvedValue({
      venueName: "Hall",
      venueAddress: "Addr",
      venueMapUrl: null,
      venueCoverFileId: null,
    });
    store.claimEventAnnounce
      .mockResolvedValueOnce({ created: true, outboxId: "ob1" })
      .mockResolvedValueOnce({ created: false, outboxId: "ob1" });
    await service.announce("e1", "admin1", "key-replay");
    await service.announce("e1", "admin1", "key-replay");
    expect(store.claimEventAnnounce).toHaveBeenCalledTimes(2);
  });

  it("announce rejects draft events", async () => {
    store.findById.mockResolvedValue({
      id: "e1",
      type: "club_night",
      title: "Night",
      status: "draft",
      startAt: new Date("2031-01-01T18:00:00.000Z"),
      cutoffAt: new Date("2030-12-31T18:00:00.000Z"),
      capacity: 10,
      registeredCount: 0,
      freePlayAfter: false,
      cancelReason: null,
      description: null,
      venueId: "v1",
      createdBy: "a1",
      createdAt: new Date(),
    });
    store.findTournament.mockResolvedValue(null);
    store.findVenueBits.mockResolvedValue({
      venueName: "Hall",
      venueAddress: "Addr",
      venueMapUrl: null,
      venueCoverFileId: null,
    });
    await expect(service.announce("e1", "admin1", "key-1")).rejects.toMatchObject({
      response: { code: "event_announce_forbidden" },
    });
  });
});
