import { BadRequestException, UnprocessableEntityException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EventsService } from "./events.service.js";

describe("EventsService", () => {
  const files = { assertVenueFile: vi.fn(async () => undefined) };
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
    findUpcomingPublished: vi.fn(),
    listRegistrationPreview: vi.fn(),
    listParticipants: vi.fn(),
    claimEventAnnounce: vi.fn(),
    findRegistration: vi.fn(),
    findRegistrationsByEvents: vi.fn(),
    findWaitlistedPeersByEvents: vi.fn(),
    findPendingOffersByRegistrationIds: vi.fn(),
    listMyRegistrations: vi.fn(),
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
    listOrganizersForEvents: vi.fn(),
  };
  const matrix = {
    allow: vi.fn().mockReturnValue(false),
  };
  const tournaments = {
    getPublishedTop3ByEventIds: vi.fn().mockResolvedValue(new Map()),
  };
  const ratingReads = {
    listCurrentChromeByMemberIds: vi.fn().mockResolvedValue(new Map()),
  };
  const config = {
    get: vi.fn((key: string) => (key === "APP_ORIGIN" ? "http://127.0.0.1:5173" : "")),
  };

  let service: EventsService;

  beforeEach(() => {
    vi.clearAllMocks();
    store.listRegistrationPreview.mockResolvedValue(new Map());
    store.listParticipants.mockResolvedValue([]);
    store.claimEventAnnounce.mockResolvedValue({
      created: true,
      outboxId: "ob1",
    });
    roles.listEventOrganizers.mockResolvedValue({ items: [] });
    roles.listOrganizersForEvents.mockResolvedValue(new Map());
    store.findRegistrationsByEvents.mockResolvedValue(new Map());
    store.findWaitlistedPeersByEvents.mockResolvedValue(new Map());
    store.findPendingOffersByRegistrationIds.mockResolvedValue(new Map());
    store.findRegistration.mockResolvedValue(null);
    membership.findActiveByUserId.mockResolvedValue(null);
    profiles.getDisplayNames.mockResolvedValue(new Map());
    profiles.getDisplayName.mockResolvedValue(null);
    profiles.getVisibilityFlags.mockResolvedValue(new Map());
    profiles.getAvatarFileIds.mockResolvedValue(new Map());
    matrix.allow.mockReturnValue(false);
    tournaments.getPublishedTop3ByEventIds.mockResolvedValue(new Map());
    ratingReads.listCurrentChromeByMemberIds.mockResolvedValue(new Map());
    files.assertVenueFile.mockResolvedValue(undefined);
    service = new EventsService(
      store as never,
      venues as never,
      files as never,
      settings as never,
      audit as never,
      membership as never,
      cards as never,
      profiles as never,
      roles as never,
      matrix as never,
      tournaments as never,
      ratingReads as never,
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

  it("rejects invalid coverFileId on create (0080 AC-6)", async () => {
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
    files.assertVenueFile.mockRejectedValueOnce(
      new UnprocessableEntityException({ code: "file_invalid_cover" }),
    );
    await expect(
      service.create(
        {
          type: "club_night",
          venueId: "v1",
          startAt: "2030-06-15T18:00:00.000Z",
          coverFileId: "11111111-1111-4111-8111-111111111111",
        },
        "a1",
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(store.insertEvent).not.toHaveBeenCalled();
  });

  it("rejects invalid coverFileId on update without writing (0080 AC-6)", async () => {
    store.findById.mockResolvedValue({
      id: "e1",
      status: "draft",
      venueId: "v1",
      type: "club_night",
      title: "t",
      description: null,
      startAt: new Date("2030-06-15T18:00:00.000Z"),
      cutoffAt: new Date("2030-06-14T18:00:00.000Z"),
      capacity: null,
      registeredCount: 0,
      cancelReason: null,
      freePlayAfter: false,
      coverFileId: null,
      createdBy: "a1",
      createdAt: new Date(),
    });
    files.assertVenueFile.mockRejectedValueOnce(
      new UnprocessableEntityException({ code: "file_invalid_cover" }),
    );
    await expect(
      service.update(
        "e1",
        { coverFileId: "11111111-1111-4111-8111-111111111111" },
        "a1",
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(store.updateEvent).not.toHaveBeenCalled();
  });

  it("clears coverFileId on update without assertVenueFile (0080 AC-2)", async () => {
    const draftRow = {
      id: "e1",
      status: "draft",
      venueId: "v1",
      type: "club_night",
      title: "t",
      description: null,
      startAt: new Date("2030-06-15T18:00:00.000Z"),
      cutoffAt: new Date("2030-06-14T18:00:00.000Z"),
      capacity: null,
      registeredCount: 0,
      cancelReason: null,
      freePlayAfter: false,
      coverFileId: "22222222-2222-4222-8222-222222222222",
      createdBy: "a1",
      createdAt: new Date(),
    };
    store.findById
      .mockResolvedValueOnce(draftRow)
      .mockResolvedValueOnce({ ...draftRow, coverFileId: null });
    store.findTournament.mockResolvedValue(null);
    store.findVenueBits.mockResolvedValue({
      venueId: "v1",
      venueName: "Hall",
      venueAddress: "Addr",
      venueMetro: null,
      venueMapUrl: null,
      venueCoverFileId: "33333333-3333-4333-8333-333333333333",
    });
    store.updateEvent.mockResolvedValue(undefined);
    const detail = await service.update("e1", { coverFileId: null }, "a1");
    expect(files.assertVenueFile).not.toHaveBeenCalled();
    expect(store.updateEvent).toHaveBeenCalledWith(
      "e1",
      expect.objectContaining({ coverFileId: null }),
    );
    expect(detail.coverFileId).toBe("33333333-3333-4333-8333-333333333333");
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
      venueMetro: null,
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

  it("listParticipants maps waitlist tickets to dense rank (AC-1 / 0048)", async () => {
    matrix.allow.mockReturnValue(true);
    store.findById.mockResolvedValue({
      id: "e1",
      status: "published",
      venueId: "v1",
      type: "club_night",
      title: "t",
      description: null,
      startAt: new Date(),
      cutoffAt: new Date(),
      capacity: 10,
      registeredCount: 1,
      cancelReason: null,
      freePlayAfter: false,
      createdBy: "a1",
      createdAt: new Date(),
    });
    store.listParticipants.mockResolvedValue([
      {
        registration: {
          id: "reg-a",
          eventId: "e1",
          memberId: "m-a",
          status: "waitlisted",
          waitlistPosition: 2,
          createdAt: new Date("2026-01-01T00:00:00Z"),
          checkedInAt: null,
        },
        membershipNumber: "LCC-0001",
        userId: "u-a",
      },
      {
        registration: {
          id: "reg-b",
          eventId: "e1",
          memberId: "m-b",
          status: "waitlisted",
          waitlistPosition: 5,
          createdAt: new Date("2026-01-02T00:00:00Z"),
          checkedInAt: null,
        },
        membershipNumber: "LCC-0002",
        userId: "u-b",
      },
      {
        registration: {
          id: "reg-c",
          eventId: "e1",
          memberId: "m-c",
          status: "waitlisted",
          waitlistPosition: 6,
          createdAt: new Date("2026-01-03T00:00:00Z"),
          checkedInAt: null,
        },
        membershipNumber: "LCC-0003",
        userId: "u-c",
      },
      {
        registration: {
          id: "reg-ok",
          eventId: "e1",
          memberId: "m-ok",
          status: "registered",
          waitlistPosition: null,
          createdAt: new Date("2026-01-01T00:00:00Z"),
          checkedInAt: null,
        },
        membershipNumber: "LCC-0004",
        userId: "u-ok",
      },
    ]);
    store.findWaitlistedPeersByEvents.mockResolvedValue(
      new Map([
        [
          "e1",
          [
            { id: "reg-a", waitlistPosition: 2, createdAt: new Date("2026-01-01") },
            { id: "reg-b", waitlistPosition: 5, createdAt: new Date("2026-01-02") },
            { id: "reg-c", waitlistPosition: 6, createdAt: new Date("2026-01-03") },
          ],
        ],
      ]),
    );
    profiles.getDisplayNames.mockResolvedValue(
      new Map([
        ["u-a", "A"],
        ["u-b", "B"],
        ["u-c", "C"],
        ["u-ok", "Ok"],
      ]),
    );
    const { items } = await service.listParticipants("e1", {
      id: "staff",
    } as never);
    expect(items.map((i) => i.waitlistPosition)).toEqual([1, 2, 3, null]);
    expect(items.map((i) => i.userId)).toEqual(["u-a", "u-b", "u-c", "u-ok"]);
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
      venueMetro: null,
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
      venueMetro: null,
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
      venueMetro: null,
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

  it("listUpcomingSummaries returns empty array when none", async () => {
    store.findUpcomingPublished.mockResolvedValue([]);
    expect(await service.listUpcomingSummaries("u1")).toEqual([]);
    expect(store.findUpcomingPublished).toHaveBeenCalledWith(
      expect.any(Date),
      EventsService.HOME_UPCOMING_LIMIT,
    );
  });

  it("listUpcomingSummaries maps published rows", async () => {
    store.findUpcomingPublished.mockResolvedValue([
      {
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
        venueMetro: null,
        venueMapUrl: null,
        venueCoverFileId: null,
        createdBy: "a1",
        createdAt: new Date(),
        tournament: null,
      },
    ]);
    const items = await service.listUpcomingSummaries("u1");
    expect(items).toHaveLength(1);
    expect(items[0]?.id).toBe("e9");
    expect(items[0]?.venueName).toBe("Hall");
    expect(items[0]?.coverFileId).toBeNull();
    expect(items[0]?.participantsPreview).toEqual([]);
    expect(items[0]?.status).toBe("published");
    expect(items[0]?.cutoffAt).toBe("2030-12-31T18:00:00.000Z");
    expect(items[0]?.hostName).toBeNull();
    expect(items[0]?.myRegistration).toBeNull();
    expect(items[0]?.capacity).toBeNull();
    expect(items[0]?.registeredCount).toBe(0);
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
        venueMetro: null,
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
    const { items } = await service.listMember({
      tab: "upcoming",
      userId: "u1",
    });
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
    await service.listMember({
      tab: "upcoming",
      typeFilter: "rapid",
      userId: "u1",
    });
    expect(store.listMember).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "tournament",
        timeControlHint: "rapid",
      }),
    );
  });

  it("getMember completed exposes organizers summary and Q28 no-shows", async () => {
    store.findById.mockResolvedValue({
      id: "e1",
      type: "club_night",
      title: "Past",
      status: "completed",
      startAt: new Date("2026-01-01T18:00:00.000Z"),
      cutoffAt: new Date("2025-12-31T18:00:00.000Z"),
      capacity: 10,
      registeredCount: 2,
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
      venueMetro: null,
      venueMapUrl: null,
      venueCoverFileId: null,
    });
    roles.listEventOrganizers.mockResolvedValue({
      items: [
        {
          userId: "u-org",
          roleId: "r1",
          grantedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    });
    store.listParticipants.mockResolvedValue([
      {
        registration: {
          id: "reg1",
          eventId: "e1",
          memberId: "m1",
          status: "attended",
          waitlistPosition: null,
          createdAt: new Date(),
          checkedInAt: new Date(),
        },
        membershipNumber: "LCC-0001",
        userId: "u-att",
      },
      {
        registration: {
          id: "reg2",
          eventId: "e1",
          memberId: "m2",
          status: "no_show",
          waitlistPosition: null,
          createdAt: new Date(),
          checkedInAt: null,
        },
        membershipNumber: "LCC-0002",
        userId: "u-noshow",
      },
    ]);
    profiles.getDisplayNames.mockResolvedValue(
      new Map([
        ["u-org", "Ольга Орг"],
        ["u-noshow", "Никита Неявка"],
      ]),
    );
    profiles.getVisibilityFlags.mockResolvedValue(
      new Map([["u-noshow", { showInCatalog: true }]]),
    );
    ratingReads.listCurrentChromeByMemberIds.mockResolvedValue(
      new Map([["m2", { rating: 1291, provisional: false }]]),
    );
    matrix.allow.mockReturnValue(true);
    const detail = await service.getMember("e1", {
      id: "admin1",
      principal: { roles: [] },
    } as never);
    expect(detail.organizers).toEqual([{ displayName: "Ольга Орг" }]);
    expect(detail.completionSummary).toEqual({
      attendedCount: 1,
      noShowCount: 1,
    });
    expect(detail.noShows).toEqual([
      {
        displayName: "Никита Неявка",
        avatarUrl: null,
        rating: 1291,
        provisional: false,
      },
    ]);
    expect(matrix.allow).toHaveBeenCalledWith(expect.anything(), "checkin.verify", {
      eventId: "e1",
    });
  });

  it("getMember hides other no-shows from regular members", async () => {
    store.findById.mockResolvedValue({
      id: "e1",
      type: "club_night",
      title: "Past",
      status: "completed",
      startAt: new Date("2026-01-01T18:00:00.000Z"),
      cutoffAt: new Date("2025-12-31T18:00:00.000Z"),
      capacity: 10,
      registeredCount: 1,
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
      venueMetro: null,
      venueMapUrl: null,
      venueCoverFileId: null,
    });
    roles.listEventOrganizers.mockResolvedValue({ items: [] });
    store.listParticipants.mockResolvedValue([
      {
        registration: {
          id: "reg2",
          eventId: "e1",
          memberId: "m2",
          status: "no_show",
          waitlistPosition: null,
          createdAt: new Date(),
          checkedInAt: null,
        },
        membershipNumber: "LCC-0002",
        userId: "u-other",
      },
    ]);
    membership.findActiveByUserId.mockResolvedValue({
      id: "m-self",
      userId: "u-self",
      number: "LCC-0009",
    });
    store.findRegistration.mockResolvedValue({
      id: "reg-self",
      eventId: "e1",
      memberId: "m-self",
      status: "attended",
      waitlistPosition: null,
      createdAt: new Date(),
      checkedInAt: new Date(),
    });
    const detail = await service.getMember("e1", {
      id: "u-self",
      principal: { roles: [] },
    } as never);
    expect(detail.noShows).toEqual([]);
    expect(detail.completionSummary?.noShowCount).toBe(1);
  });

  it("getMember shows only self when member is a no-show", async () => {
    store.findById.mockResolvedValue({
      id: "e1",
      type: "club_night",
      title: "Past",
      status: "completed",
      startAt: new Date("2026-01-01T18:00:00.000Z"),
      cutoffAt: new Date("2025-12-31T18:00:00.000Z"),
      capacity: 10,
      registeredCount: 2,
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
      venueMetro: null,
      venueMapUrl: null,
      venueCoverFileId: null,
    });
    roles.listEventOrganizers.mockResolvedValue({ items: [] });
    store.listParticipants.mockResolvedValue([
      {
        registration: {
          id: "reg-other",
          eventId: "e1",
          memberId: "m-other",
          status: "no_show",
          waitlistPosition: null,
          createdAt: new Date(),
          checkedInAt: null,
        },
        membershipNumber: "LCC-0002",
        userId: "u-other",
      },
      {
        registration: {
          id: "reg-self",
          eventId: "e1",
          memberId: "m-self",
          status: "no_show",
          waitlistPosition: null,
          createdAt: new Date(),
          checkedInAt: null,
        },
        membershipNumber: "LCC-0009",
        userId: "u-self",
      },
    ]);
    membership.findActiveByUserId.mockResolvedValue({
      id: "m-self",
      userId: "u-self",
      number: "LCC-0009",
    });
    store.findRegistration.mockResolvedValue({
      id: "reg-self",
      eventId: "e1",
      memberId: "m-self",
      status: "no_show",
      waitlistPosition: null,
      createdAt: new Date(),
      checkedInAt: null,
    });
    profiles.getDisplayName.mockResolvedValue("Саша Свой");
    profiles.getDisplayNames.mockResolvedValue(
      new Map([
        ["u-other", "Никита Неявка"],
        ["u-self", "Саша Свой"],
      ]),
    );
    profiles.getVisibilityFlags.mockResolvedValue(
      new Map([["u-self", { showInCatalog: true }]]),
    );
    ratingReads.listCurrentChromeByMemberIds.mockResolvedValue(
      new Map([["m-self", { rating: 1200, provisional: true }]]),
    );
    const detail = await service.getMember("e1", {
      id: "u-self",
      principal: { roles: [] },
    } as never);
    expect(detail.noShows).toEqual([
      {
        displayName: "Саша Свой",
        avatarUrl: null,
        rating: 1200,
        provisional: true,
      },
    ]);
    expect(detail.completionSummary).toEqual({
      attendedCount: 0,
      noShowCount: 2,
    });
    expect(ratingReads.listCurrentChromeByMemberIds).toHaveBeenCalledWith(["m-self"]);
  });

  it("getMember returns empty no-shows and null summary before completed", async () => {
    store.findById.mockResolvedValue({
      id: "e1",
      type: "club_night",
      title: "Live",
      status: "published",
      startAt: new Date("2031-01-01T18:00:00.000Z"),
      cutoffAt: new Date("2030-12-31T18:00:00.000Z"),
      capacity: 10,
      registeredCount: 1,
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
      venueMetro: null,
      venueMapUrl: null,
      venueCoverFileId: null,
    });
    roles.listEventOrganizers.mockResolvedValue({
      items: [
        {
          userId: "u-org",
          roleId: "r1",
          grantedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    });
    profiles.getDisplayNames.mockResolvedValue(new Map([["u-org", "Ольга Орг"]]));
    matrix.allow.mockReturnValue(true);
    const detail = await service.getMember("e1", {
      id: "admin1",
      principal: { roles: [] },
    } as never);
    expect(detail.organizers).toEqual([{ displayName: "Ольга Орг" }]);
    expect(detail.noShows).toEqual([]);
    expect(detail.completionSummary).toBeNull();
    expect(store.listParticipants).not.toHaveBeenCalled();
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
      venueMetro: null,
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
      venueMetro: null,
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
      venueMetro: null,
      venueMapUrl: null,
      venueCoverFileId: null,
    });
    await expect(service.announce("e1", "admin1", "key-1")).rejects.toMatchObject({
      response: { code: "event_announce_forbidden" },
    });
  });

  const publishedListRow = {
    id: "e1",
    type: "club_night" as const,
    title: "Night",
    status: "published" as const,
    startAt: new Date("2031-01-01T18:00:00.000Z"),
    cutoffAt: new Date("2030-12-31T18:00:00.000Z"),
    capacity: 10,
    registeredCount: 1,
    freePlayAfter: false,
    cancelReason: null,
    description: null,
    venueId: "v1",
    venueName: "Hall",
    venueAddress: "Addr",
    venueMetro: null,
    venueMapUrl: null,
    venueCoverFileId: null,
    createdBy: "a1",
    createdAt: new Date(),
    tournament: null,
  };

  it("listMember attaches myRegistration.status for the caller's membership (AC-3/AC-6)", async () => {
    store.listMember.mockResolvedValue([publishedListRow]);
    membership.findActiveByUserId.mockResolvedValue({
      id: "m-self",
      userId: "u1",
      number: "LCC-0001",
    });
    store.findRegistrationsByEvents.mockResolvedValue(
      new Map([
        [
          "e1",
          {
            id: "reg1",
            eventId: "e1",
            memberId: "m-self",
            status: "registered",
            waitlistPosition: null,
            createdAt: new Date(),
            checkedInAt: null,
          },
        ],
      ]),
    );
    const { items } = await service.listMember({
      tab: "upcoming",
      userId: "u1",
    });
    expect(store.findRegistrationsByEvents).toHaveBeenCalledWith("m-self", ["e1"]);
    expect(items[0]?.myRegistration).toEqual({
      status: "registered",
      waitlistPosition: null,
      offerExpiresAt: null,
    });
  });

  it("listMember past attaches resultsTop from tournaments batch (0050)", async () => {
    store.listMember.mockResolvedValue([
      {
        ...publishedListRow,
        id: "e-past",
        status: "completed",
        startAt: new Date("2020-01-01T18:00:00.000Z"),
        tournament: {
          id: "t1",
          eventId: "e-past",
          system: "swiss",
          timeControl: "15+10",
          rounds: 5,
          ratingPolicy: "rated",
          status: "published",
        },
      },
    ]);
    tournaments.getPublishedTop3ByEventIds.mockResolvedValue(
      new Map([["e-past", [{ place: 1, displayName: "Анна", points: 4.5 }]]]),
    );
    const { items } = await service.listMember({
      tab: "past",
      userId: "u1",
    });
    expect(tournaments.getPublishedTop3ByEventIds).toHaveBeenCalledWith(["e-past"]);
    expect(items[0]?.resultsTop).toEqual([
      { place: 1, displayName: "Анна", points: 4.5 },
    ]);
  });

  it("listMember past skips tournaments batch when no eligible events (0050)", async () => {
    store.listMember.mockResolvedValue([
      {
        ...publishedListRow,
        id: "e-cancel",
        status: "cancelled",
        startAt: new Date("2020-01-01T18:00:00.000Z"),
        tournament: null,
      },
    ]);
    const { items } = await service.listMember({
      tab: "past",
      userId: "u1",
    });
    expect(tournaments.getPublishedTop3ByEventIds).not.toHaveBeenCalled();
    expect(items[0]?.resultsTop).toEqual([]);
  });

  it("listMember upcoming keeps resultsTop empty without batch (0050)", async () => {
    store.listMember.mockResolvedValue([publishedListRow]);
    const { items } = await service.listMember({
      tab: "upcoming",
      userId: "u1",
    });
    expect(tournaments.getPublishedTop3ByEventIds).not.toHaveBeenCalled();
    expect(items[0]?.resultsTop).toEqual([]);
  });

  it("listMine past attaches resultsTop (0054)", async () => {
    membership.findActiveByUserId.mockResolvedValue({ id: "m1" });
    store.listMyRegistrations.mockResolvedValue([
      {
        event: {
          ...publishedListRow,
          id: "e-mine-past",
          status: "completed",
          startAt: new Date("2020-01-01T18:00:00.000Z"),
        },
        venue: { venueName: "Hall", venueCoverFileId: null },
        tournament: {
          id: "t1",
          eventId: "e-mine-past",
          system: "swiss",
          timeControl: "15+10",
          rounds: 5,
          ratingPolicy: "rated",
          status: "published",
        },
        registration: {
          id: "r1",
          eventId: "e-mine-past",
          memberId: "m1",
          status: "attended",
          waitlistPosition: null,
          checkedInAt: null,
          createdAt: new Date("2020-01-01T10:00:00.000Z"),
        },
      },
    ]);
    tournaments.getPublishedTop3ByEventIds.mockResolvedValue(
      new Map([["e-mine-past", [{ place: 1, displayName: "Анна", points: 3 }]]]),
    );
    const { items } = await service.listMine("u1", "past");
    expect(tournaments.getPublishedTop3ByEventIds).toHaveBeenCalledWith([
      "e-mine-past",
    ]);
    expect(items[0]?.event.resultsTop).toEqual([
      { place: 1, displayName: "Анна", points: 3 },
    ]);
  });

  it("listMine upcoming keeps resultsTop empty (0054)", async () => {
    membership.findActiveByUserId.mockResolvedValue({ id: "m1" });
    store.listMyRegistrations.mockResolvedValue([
      {
        event: publishedListRow,
        venue: { venueName: "Hall", venueCoverFileId: null },
        tournament: null,
        registration: {
          id: "r1",
          eventId: publishedListRow.id,
          memberId: "m1",
          status: "registered",
          waitlistPosition: null,
          checkedInAt: null,
          createdAt: new Date("2020-01-01T10:00:00.000Z"),
        },
      },
    ]);
    const { items } = await service.listMine("u1", "upcoming");
    expect(tournaments.getPublishedTop3ByEventIds).not.toHaveBeenCalled();
    expect(items[0]?.event.resultsTop).toEqual([]);
  });

  it("listMember leaves myRegistration null without active membership", async () => {
    store.listMember.mockResolvedValue([publishedListRow]);
    membership.findActiveByUserId.mockResolvedValue(null);
    const { items } = await service.listMember({
      tab: "upcoming",
      userId: "u1",
    });
    expect(store.findRegistrationsByEvents).not.toHaveBeenCalled();
    expect(items[0]?.myRegistration).toBeNull();
  });

  it("listMember hostName picks earliest organizer via batch lookup", async () => {
    store.listMember.mockResolvedValue([publishedListRow]);
    roles.listOrganizersForEvents.mockResolvedValue(
      new Map([
        [
          "e1",
          [
            {
              userId: "u-late",
              roleId: "r-b",
              grantedAt: "2026-02-01T00:00:00.000Z",
            },
            {
              userId: "u-early",
              roleId: "r-a",
              grantedAt: "2026-01-01T00:00:00.000Z",
            },
          ],
        ],
      ]),
    );
    profiles.getDisplayNames.mockResolvedValue(
      new Map([
        ["u-late", "Позже"],
        ["u-early", "Раньше"],
      ]),
    );
    const { items } = await service.listMember({
      tab: "upcoming",
      userId: "u1",
    });
    expect(roles.listOrganizersForEvents).toHaveBeenCalledWith(["e1"]);
    expect(roles.listEventOrganizers).not.toHaveBeenCalled();
    expect(profiles.getDisplayNames).toHaveBeenCalledWith(
      expect.arrayContaining(["u-late", "u-early"]),
    );
    expect(items[0]?.hostName).toBe("Раньше");
  });

  it("listAdmin always nulls myRegistration (AC-3)", async () => {
    store.listAdmin.mockResolvedValue([publishedListRow]);
    membership.findActiveByUserId.mockResolvedValue({
      id: "m-admin",
      userId: "admin1",
      number: "LCC-0009",
    });
    const { items } = await service.listAdmin();
    expect(items[0]?.myRegistration).toBeNull();
    expect(store.findRegistrationsByEvents).not.toHaveBeenCalled();
    expect(roles.listOrganizersForEvents).toHaveBeenCalledWith(["e1"]);
  });

  it("listUpcomingSummaries attaches myRegistration via batch for active member", async () => {
    store.findUpcomingPublished.mockResolvedValue([publishedListRow]);
    membership.findActiveByUserId.mockResolvedValue({
      id: "m-self",
      userId: "u1",
      number: "LCC-0001",
    });
    store.findRegistrationsByEvents.mockResolvedValue(
      new Map([
        [
          "e1",
          {
            id: "reg1",
            eventId: "e1",
            memberId: "m-self",
            status: "waitlisted",
            waitlistPosition: 5,
            createdAt: new Date("2030-01-02T00:00:00.000Z"),
            checkedInAt: null,
          },
        ],
      ]),
    );
    store.findWaitlistedPeersByEvents.mockResolvedValue(
      new Map([
        [
          "e1",
          [
            {
              id: "reg-earlier",
              waitlistPosition: 1,
              createdAt: new Date("2030-01-01T00:00:00.000Z"),
            },
            {
              id: "reg1",
              waitlistPosition: 5,
              createdAt: new Date("2030-01-02T00:00:00.000Z"),
            },
          ],
        ],
      ]),
    );
    const items = await service.listUpcomingSummaries("u1");
    expect(store.findRegistrationsByEvents).toHaveBeenCalledWith("m-self", ["e1"]);
    expect(store.findWaitlistedPeersByEvents).toHaveBeenCalledWith(["e1"]);
    expect(store.findPendingOffersByRegistrationIds).not.toHaveBeenCalled();
    expect(items[0]?.myRegistration).toEqual({
      status: "waitlisted",
      waitlistPosition: 2,
      offerExpiresAt: null,
    });
  });

  it("listUpcomingSummaries attaches offerExpiresAt for offered registration", async () => {
    store.findUpcomingPublished.mockResolvedValue([publishedListRow]);
    membership.findActiveByUserId.mockResolvedValue({
      id: "m-self",
      userId: "u1",
      number: "LCC-0001",
    });
    store.findRegistrationsByEvents.mockResolvedValue(
      new Map([
        [
          "e1",
          {
            id: "reg1",
            eventId: "e1",
            memberId: "m-self",
            status: "offered",
            waitlistPosition: null,
            createdAt: new Date("2030-01-02T00:00:00.000Z"),
            checkedInAt: null,
          },
        ],
      ]),
    );
    store.findPendingOffersByRegistrationIds.mockResolvedValue(
      new Map([
        [
          "reg1",
          {
            id: "offer1",
            registrationId: "reg1",
            status: "pending",
            expiresAt: new Date("2030-05-01T12:15:00.000Z"),
          },
        ],
      ]),
    );
    const items = await service.listUpcomingSummaries("u1");
    expect(store.findWaitlistedPeersByEvents).not.toHaveBeenCalled();
    expect(store.findPendingOffersByRegistrationIds).toHaveBeenCalledWith(["reg1"]);
    expect(items[0]?.myRegistration).toEqual({
      status: "offered",
      waitlistPosition: null,
      offerExpiresAt: "2030-05-01T12:15:00.000Z",
    });
  });

  it("listUpcomingSummaries leaves myRegistration null without membership", async () => {
    store.findUpcomingPublished.mockResolvedValue([publishedListRow]);
    membership.findActiveByUserId.mockResolvedValue(null);
    const items = await service.listUpcomingSummaries("u1");
    expect(store.findRegistrationsByEvents).not.toHaveBeenCalled();
    expect(items[0]?.myRegistration).toBeNull();
  });

  it("listUpcomingSummaries requests HOME_UPCOMING_LIMIT and keeps store order", async () => {
    const early = {
      ...publishedListRow,
      id: "e-early",
      startAt: new Date("2031-01-01T18:00:00.000Z"),
    };
    const mid = {
      ...publishedListRow,
      id: "e-mid",
      startAt: new Date("2031-02-01T18:00:00.000Z"),
    };
    const late = {
      ...publishedListRow,
      id: "e-late",
      startAt: new Date("2031-03-01T18:00:00.000Z"),
    };
    store.findUpcomingPublished.mockResolvedValue([early, mid, late]);
    const items = await service.listUpcomingSummaries("u1");
    expect(store.findUpcomingPublished).toHaveBeenCalledWith(
      expect.any(Date),
      EventsService.HOME_UPCOMING_LIMIT,
    );
    expect(items.map((i) => i.id)).toEqual(["e-early", "e-mid", "e-late"]);
  });

  it("listUpcomingSummaries maps registration only for matching event ids", async () => {
    const first = { ...publishedListRow, id: "e-a" };
    const second = {
      ...publishedListRow,
      id: "e-b",
      startAt: new Date("2031-02-01T18:00:00.000Z"),
    };
    store.findUpcomingPublished.mockResolvedValue([first, second]);
    membership.findActiveByUserId.mockResolvedValue({
      id: "m-self",
      userId: "u1",
      number: "LCC-0001",
    });
    store.findRegistrationsByEvents.mockResolvedValue(
      new Map([
        [
          "e-b",
          {
            id: "reg-b",
            eventId: "e-b",
            memberId: "m-self",
            status: "registered",
            waitlistPosition: null,
            createdAt: new Date(),
            checkedInAt: null,
          },
        ],
      ]),
    );
    const items = await service.listUpcomingSummaries("u1");
    expect(store.findRegistrationsByEvents).toHaveBeenCalledWith("m-self", [
      "e-a",
      "e-b",
    ]);
    expect(items[0]?.myRegistration).toBeNull();
    expect(items[1]?.myRegistration).toEqual({
      status: "registered",
      waitlistPosition: null,
      offerExpiresAt: null,
    });
  });
});
