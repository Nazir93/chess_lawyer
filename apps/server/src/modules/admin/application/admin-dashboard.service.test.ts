import { ServiceUnavailableException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "../../access/index.js";
import { AdminDashboardService } from "./admin-dashboard.service.js";

function adminUser(): AuthUser {
  return {
    id: "11111111-1111-1111-1111-111111111111",
    client: "admin",
    principal: {
      userId: "11111111-1111-1111-1111-111111111111",
      membershipStatus: null,
      roles: [{ role: "admin", scopeType: "global", scopeId: null }],
    },
  } as AuthUser;
}

function organizerUser(eventId: string): AuthUser {
  return {
    id: "22222222-2222-2222-2222-222222222222",
    client: "admin",
    principal: {
      userId: "22222222-2222-2222-2222-222222222222",
      membershipStatus: "active",
      roles: [{ role: "organizer", scopeType: "event", scopeId: eventId }],
    },
  } as AuthUser;
}

describe("AdminDashboardService", () => {
  const settings = { getBusinessRule: vi.fn() };
  const memberships = { countActive: vi.fn() };
  const applications = {
    countInReview: vi.fn(),
    listStaleSubmitted: vi.fn(),
  };
  const leads = { listNewForDashboard: vi.fn() };
  const events = {
    countUpcomingDashboard: vi.fn(),
    countOpenRegistrationsUpcoming: vi.fn(),
    listUpcomingDashboard: vi.fn(),
  };
  const tournaments = {
    listSubmittedForDashboard: vi.fn(),
    listDraftDueForDashboard: vi.fn(),
  };
  const roles = { listOrganizerEventIds: vi.fn() };

  let service: AdminDashboardService;

  beforeEach(() => {
    vi.clearAllMocks();
    settings.getBusinessRule.mockResolvedValue({ days: 3 });
    memberships.countActive.mockResolvedValue(10);
    applications.countInReview.mockResolvedValue(2);
    events.countUpcomingDashboard.mockResolvedValue(3);
    events.countOpenRegistrationsUpcoming.mockResolvedValue(4);
    events.listUpcomingDashboard.mockResolvedValue([]);
    applications.listStaleSubmitted.mockResolvedValue({ total: 0, items: [] });
    leads.listNewForDashboard.mockResolvedValue({ total: 0, items: [] });
    tournaments.listSubmittedForDashboard.mockResolvedValue({
      total: 0,
      items: [],
    });
    tournaments.listDraftDueForDashboard.mockResolvedValue({
      total: 0,
      items: [],
    });
    service = new AdminDashboardService(
      settings as never,
      memberships as never,
      applications as never,
      leads as never,
      events as never,
      tournaments as never,
      roles as never,
    );
  });

  it("returns admin KPIs and empty queue", async () => {
    const res = await service.getDashboard(adminUser());
    expect(res.kpis).toEqual({
      activeMembers: 10,
      applicationsInReview: 2,
      upcomingEvents: 3,
      openRegistrations: 4,
      actionQueueSize: 0,
    });
    expect(res.actionQueueSize).toBe(0);
    expect(res.actions).toEqual([]);
    expect(settings.getBusinessRule).toHaveBeenCalledWith("BR18");
  });

  it("includes stale submitted and excludes needs_info from queue via helper", async () => {
    applications.listStaleSubmitted.mockResolvedValue({
      total: 1,
      items: [
        {
          id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
          title: "Иван Тестов",
          createdAt: "2026-11-20T10:00:00.000Z",
        },
      ],
    });
    leads.listNewForDashboard.mockResolvedValue({
      total: 1,
      items: [
        {
          id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
          title: "Lead Name",
          createdAt: "2026-11-21T10:00:00.000Z",
        },
      ],
    });
    const res = await service.getDashboard(adminUser());
    expect(res.actionQueueSize).toBe(2);
    expect(res.actions.map((a) => a.kind)).toEqual(["application_stale", "lead_new"]);
    expect(res.actions[0]!.severity).toBe("warning");
    expect(res.actions[1]!.severity).toBe("info");
  });

  it("sorts tier1 by createdAt then id before tier2", async () => {
    applications.listStaleSubmitted.mockResolvedValue({
      total: 1,
      items: [
        {
          id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa02",
          title: "B",
          createdAt: "2026-11-20T12:00:00.000Z",
        },
      ],
    });
    tournaments.listSubmittedForDashboard.mockResolvedValue({
      total: 1,
      items: [
        {
          id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa01",
          eventId: "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee",
          title: "Event",
          createdAt: "2026-11-20T12:00:00.000Z",
        },
      ],
    });
    leads.listNewForDashboard.mockResolvedValue({
      total: 1,
      items: [
        {
          id: "cccccccc-cccc-cccc-cccc-cccccccccccc",
          title: "Lead",
          createdAt: "2026-11-01T00:00:00.000Z",
        },
      ],
    });
    const res = await service.getDashboard(adminUser());
    expect(res.actions.map((a) => a.kind)).toEqual([
      "tournament_awaiting_publish",
      "application_stale",
      "lead_new",
    ]);
  });

  it("organizer gets kpis null and scoped tournament actions only", async () => {
    const eventId = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee";
    roles.listOrganizerEventIds.mockResolvedValue([eventId]);
    tournaments.listSubmittedForDashboard.mockResolvedValue({
      total: 1,
      items: [
        {
          id: "tttttttt-tttt-tttt-tttt-tttttttttttt",
          eventId,
          title: "My event",
          createdAt: "2026-11-20T10:00:00.000Z",
        },
      ],
    });
    tournaments.listDraftDueForDashboard.mockResolvedValue({
      total: 0,
      items: [],
    });
    events.listUpcomingDashboard.mockResolvedValue([
      {
        id: eventId,
        title: "My event",
        startAt: "2026-12-01T18:00:00.000Z",
        registeredCount: 1,
        capacity: 10,
      },
    ]);

    const res = await service.getDashboard(organizerUser(eventId));
    expect(res.kpis).toBeNull();
    expect(res.actionQueueSize).toBe(1);
    expect(res.actions).toHaveLength(1);
    expect(res.actions[0]!.kind).toBe("tournament_awaiting_publish");
    expect(res.actions[0]!.severity).toBe("info");
    expect(applications.listStaleSubmitted).not.toHaveBeenCalled();
    expect(leads.listNewForDashboard).not.toHaveBeenCalled();
    expect(tournaments.listSubmittedForDashboard).toHaveBeenCalledWith([eventId], 20);
  });

  it("admin+organizer uses full admin payload", async () => {
    const user = {
      ...adminUser(),
      principal: {
        ...adminUser().principal,
        roles: [
          { role: "admin", scopeType: "global", scopeId: null },
          {
            role: "organizer",
            scopeType: "event",
            scopeId: "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee",
          },
        ],
      },
    } as AuthUser;
    await service.getDashboard(user);
    expect(roles.listOrganizerEventIds).not.toHaveBeenCalled();
    expect(memberships.countActive).toHaveBeenCalled();
  });

  it("throws 503 when BR18 missing", async () => {
    settings.getBusinessRule.mockRejectedValue(new Error("missing"));
    await expect(service.getDashboard(adminUser())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it("throws 503 when a module helper fails", async () => {
    memberships.countActive.mockRejectedValue(new Error("db down"));
    await expect(service.getDashboard(adminUser())).rejects.toMatchObject({
      response: { code: "dashboard_unavailable" },
    });
  });
});
