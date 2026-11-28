import { Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import type { AdminDashboardAction, AdminDashboardResponse } from "@lcc/contracts";
import { RoleGrantService, type AuthUser } from "../../access/index.js";
import { ApplicationsService } from "../../applications/index.js";
import { EventsService } from "../../events/index.js";
import { LeadsService } from "../../leads/index.js";
import { MembershipService } from "../../membership/index.js";
import { SettingsService } from "../../settings/index.js";
import { TournamentsService } from "../../tournaments/index.js";

const QUEUE_FETCH = 20;
const ACTIONS_LIMIT = 20;
const UPCOMING_LIMIT = 5;

type QueueItem = AdminDashboardAction;

@Injectable()
export class AdminDashboardService {
  private readonly log = new Logger(AdminDashboardService.name);

  constructor(
    private readonly settings: SettingsService,
    private readonly memberships: MembershipService,
    private readonly applications: ApplicationsService,
    private readonly leads: LeadsService,
    private readonly events: EventsService,
    private readonly tournaments: TournamentsService,
    private readonly roles: RoleGrantService,
  ) {}

  async getDashboard(user: AuthUser): Promise<AdminDashboardResponse> {
    const now = new Date();
    try {
      const isAdmin = isGlobalAdmin(user);
      if (isAdmin) {
        return await this.buildAdmin(now);
      }
      const eventIds = await this.roles.listOrganizerEventIds(user.id);
      return await this.buildOrganizer(now, eventIds);
    } catch (err) {
      const detail = err instanceof Error ? (err.stack ?? err.message) : String(err);
      this.log.error(`dashboard_unavailable userId=${user.id} ${detail}`);
      throw new ServiceUnavailableException({
        code: "dashboard_unavailable",
        message: "Dashboard temporarily unavailable",
      });
    }
  }

  private async buildAdmin(now: Date): Promise<AdminDashboardResponse> {
    const br18 = (await this.settings.getBusinessRule("BR18")) as {
      days: number;
    };

    const [
      activeMembers,
      applicationsInReview,
      upcomingCount,
      openRegistrations,
      stale,
      leadsNew,
      awaitingPublish,
      upcomingEvents,
    ] = await Promise.all([
      this.memberships.countActive(),
      this.applications.countInReview(),
      this.events.countUpcomingDashboard(now, null),
      this.events.countOpenRegistrationsUpcoming(now, null),
      this.applications.listStaleSubmitted(now, br18.days, QUEUE_FETCH),
      this.leads.listNewForDashboard(QUEUE_FETCH),
      this.tournaments.listSubmittedForDashboard(null, QUEUE_FETCH),
      this.events.listUpcomingDashboard(now, null, UPCOMING_LIMIT),
    ]);

    const tier1: QueueItem[] = [
      ...stale.items.map((a): QueueItem => ({
        kind: "application_stale",
        id: a.id,
        eventId: null,
        title: a.title,
        createdAt: a.createdAt,
        hrefHint: "applications",
        severity: "warning",
      })),
      ...awaitingPublish.items.map((t): QueueItem => ({
        kind: "tournament_awaiting_publish",
        id: t.id,
        eventId: t.eventId,
        title: t.title,
        createdAt: t.createdAt,
        hrefHint: `results:${t.eventId}`,
        severity: "warning",
      })),
    ];
    sortByCreatedThenId(tier1);

    const tier2: QueueItem[] = leadsNew.items.map((l): QueueItem => ({
      kind: "lead_new",
      id: l.id,
      eventId: null,
      title: l.title,
      createdAt: l.createdAt,
      hrefHint: "leads",
      severity: "info",
    }));
    sortByCreatedThenId(tier2);

    const actionQueueSize = stale.total + awaitingPublish.total + leadsNew.total;
    const actions = [...tier1, ...tier2].slice(0, ACTIONS_LIMIT);

    return {
      kpis: {
        activeMembers,
        applicationsInReview,
        upcomingEvents: upcomingCount,
        openRegistrations,
        actionQueueSize,
      },
      actionQueueSize,
      actions,
      upcomingEvents,
    };
  }

  private async buildOrganizer(
    now: Date,
    eventIds: string[],
  ): Promise<AdminDashboardResponse> {
    const [awaitingPublish, awaitingSubmit, upcomingEvents] = await Promise.all([
      this.tournaments.listSubmittedForDashboard(eventIds, QUEUE_FETCH),
      this.tournaments.listDraftDueForDashboard(eventIds, now, QUEUE_FETCH),
      this.events.listUpcomingDashboard(now, eventIds, UPCOMING_LIMIT),
    ]);

    const publish: QueueItem[] = awaitingPublish.items.map((t): QueueItem => ({
      kind: "tournament_awaiting_publish",
      id: t.id,
      eventId: t.eventId,
      title: t.title,
      createdAt: t.createdAt,
      hrefHint: `results:${t.eventId}`,
      severity: "info",
    }));
    sortByCreatedThenId(publish);

    const submit: QueueItem[] = awaitingSubmit.items.map((t): QueueItem => ({
      kind: "tournament_awaiting_submit",
      id: t.id,
      eventId: t.eventId,
      title: t.title,
      createdAt: t.createdAt,
      hrefHint: `results:${t.eventId}`,
      severity: "info",
    }));
    sortByCreatedThenId(submit);

    const actionQueueSize = awaitingPublish.total + awaitingSubmit.total;
    const actions = [...publish, ...submit].slice(0, ACTIONS_LIMIT);

    return {
      kpis: null,
      actionQueueSize,
      actions,
      upcomingEvents,
    };
  }
}

function isGlobalAdmin(user: AuthUser): boolean {
  return user.principal.roles.some(
    (r) => r.scopeType === "global" && (r.role === "admin" || r.role === "superadmin"),
  );
}

function sortByCreatedThenId(items: QueueItem[]): void {
  items.sort((a, b) => {
    const t = a.createdAt.localeCompare(b.createdAt);
    if (t !== 0) return t;
    return a.id.localeCompare(b.id);
  });
}
