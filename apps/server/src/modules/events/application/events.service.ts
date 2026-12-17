import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { MatrixPolicy, RoleGrantService, type AuthUser } from "../../access/index.js";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import type { AppEnv } from "../../../env.js";
import { CardService, MembershipService } from "../../membership/index.js";
import { isListedInCatalog, ProfileSeedService } from "../../profiles/index.js";
import { RatingReadService } from "../../rating/index.js";
import { SettingsService } from "../../settings/index.js";
import { TournamentsService } from "../../tournaments/index.js";
import { FilesService } from "../../files/index.js";
import { VenuesService } from "../../venues/index.js";
import { resolveEventCoverFileId } from "../domain/event-cover.js";
import { pickHostName } from "../domain/host-name.js";
import { buildEventIcs } from "../domain/ics.js";
import { denseWaitlistRank, type WaitlistPeer } from "../domain/dense-waitlist-rank.js";
import { toListRegistration } from "../domain/list-registration.js";
import { regulationLine } from "../domain/regulation.js";
import {
  assertTransition,
  isEditable,
  MEMBER_DETAIL_STATUSES,
  MEMBER_LIST_STATUSES,
  type EventStatus,
} from "../domain/status.js";
import { defaultCutoffAt, defaultEventTitle } from "../domain/title.js";
import {
  EventStore,
  type EventRecord,
  type RegistrationRecord,
  type TournamentRecord,
  type VenueJoin,
} from "../infra/event.store.js";

type Enriched = EventRecord & VenueJoin & { tournament: TournamentRecord | null };

type ParticipantPreview = { displayName: string; avatarUrl: string | null };

const PREVIEW_CAP = 5;
/** Q27 label for members hidden from the catalog. */
const HIDDEN_PREVIEW_LABEL = "Участник клуба";

@Injectable()
export class EventsService {
  constructor(
    private readonly store: EventStore,
    private readonly venues: VenuesService,
    private readonly files: FilesService,
    private readonly settings: SettingsService,
    private readonly audit: AuditWriter,
    private readonly membership: MembershipService,
    private readonly cards: CardService,
    private readonly profiles: ProfileSeedService,
    private readonly roles: RoleGrantService,
    private readonly matrix: MatrixPolicy,
    private readonly tournaments: TournamentsService,
    private readonly ratingReads: RatingReadService,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  async countAttendedByMemberIds(memberIds: string[]): Promise<Map<string, number>> {
    return this.store.countAttendedByMemberIds(memberIds);
  }

  async create(
    input: {
      type: EventRecord["type"];
      title?: string;
      venueId: string;
      coverFileId?: string | null;
      description?: string | null;
      startAt: string;
      cutoffAt?: string;
      capacity?: number | null;
      freePlayAfter?: boolean;
      tournament?: {
        system: TournamentRecord["system"];
        timeControl: string;
        rounds: number;
        ratingPolicy: TournamentRecord["ratingPolicy"];
      };
    },
    actorId: string,
  ) {
    const venue = await this.venues.getAdmin(input.venueId);
    if (venue.archivedAt) {
      throw new BadRequestException({
        code: "venue_archived",
        message: "Cannot create event on archived venue",
      });
    }
    const startAt = new Date(input.startAt);
    if (Number.isNaN(startAt.getTime())) {
      throw new BadRequestException({
        code: "event_invalid_start",
        message: "Invalid startAt",
      });
    }
    let cutoffAt: Date;
    if (input.cutoffAt) {
      cutoffAt = new Date(input.cutoffAt);
    } else {
      const br08 = (await this.settings.getBusinessRule("BR08")) as {
        defaultCutoffHoursBeforeStart: number;
      };
      cutoffAt = defaultCutoffAt(startAt, br08.defaultCutoffHoursBeforeStart);
    }
    if (!(cutoffAt.getTime() < startAt.getTime())) {
      throw new BadRequestException({
        code: "event_invalid_cutoff",
        message: "cutoffAt must be before startAt",
      });
    }
    const title = input.title?.trim() || defaultEventTitle(venue.name, startAt);
    if (input.coverFileId) {
      await this.files.assertVenueFile(input.coverFileId);
    }
    const { event, tournament } = await this.store.insertEvent(
      {
        type: input.type,
        title,
        venueId: input.venueId,
        coverFileId: input.coverFileId ?? null,
        description: input.description ?? null,
        startAt,
        cutoffAt,
        capacity: input.capacity === undefined ? null : input.capacity,
        freePlayAfter: input.freePlayAfter ?? false,
        createdBy: actorId,
        tournament: input.tournament,
      },
      async (tx, eventId) => {
        await this.audit.write(
          {
            actorId,
            action: AuditActions.EVENT_CREATE,
            entityType: "events",
            entityId: eventId,
            metadata: { type: input.type },
          },
          tx,
        );
      },
    );
    return this.toDetail({
      ...event,
      venueId: venue.id,
      venueName: venue.name,
      venueAddress: venue.address,
      venueMetro: venue.metro,
      venueMapUrl: venue.mapUrl,
      venueCoverFileId: venue.coverFileId,
      tournament,
    });
  }

  async listAdmin(status?: EventStatus) {
    const rows = await this.store.listAdmin({ status });
    // Member-surface field only (spec 0036); admin lists skip preview queries.
    // Spec 0043: hostName filled, myRegistration always null for admin.
    const hosts = await this.hostNameForEvents(rows.map((r) => r.id));
    return {
      items: rows.map((r) =>
        this.toListItem(r, [], {
          hostName: hosts.get(r.id) ?? null,
          myRegistration: null,
        }),
      ),
    };
  }

  /** Admin sees all; organizer-only sees granted events (spec 0028 A08 links). */
  async listAdminForViewer(user: AuthUser, status?: EventStatus) {
    const isAdmin = user.principal.roles.some(
      (r) =>
        r.scopeType === "global" && (r.role === "admin" || r.role === "superadmin"),
    );
    if (isAdmin) {
      if (!this.matrix.eventsManage(user)) {
        throw new ForbiddenException({ code: "forbidden" });
      }
      return this.listAdmin(status);
    }
    const eventIds = user.principal.roles
      .filter(
        (r) => r.role === "organizer" && r.scopeType === "event" && Boolean(r.scopeId),
      )
      .map((r) => r.scopeId!);
    if (eventIds.length === 0) return { items: [] };
    const rows = await this.store.listAdmin({ status });
    const filtered = rows.filter((r) => eventIds.includes(r.id));
    const hosts = await this.hostNameForEvents(filtered.map((r) => r.id));
    return {
      items: filtered.map((r) =>
        this.toListItem(r, [], {
          hostName: hosts.get(r.id) ?? null,
          myRegistration: null,
        }),
      ),
    };
  }

  async getAdmin(id: string) {
    const row = await this.loadEnriched(id);
    return this.toDetail(row);
  }

  async update(
    id: string,
    input: {
      title?: string;
      venueId?: string;
      coverFileId?: string | null;
      description?: string | null;
      startAt?: string;
      cutoffAt?: string;
      capacity?: number | null;
      freePlayAfter?: boolean;
      tournament?: {
        system: TournamentRecord["system"];
        timeControl: string;
        rounds: number;
        ratingPolicy: TournamentRecord["ratingPolicy"];
      };
    },
    actorId: string,
  ) {
    const current = await this.requireEvent(id);
    if (!isEditable(current.status as EventStatus)) {
      throw new BadRequestException({
        code: "event_not_editable",
        message: "Event cannot be edited in current status",
      });
    }
    if (input.venueId) {
      const venue = await this.venues.getAdmin(input.venueId);
      if (venue.archivedAt) {
        throw new BadRequestException({
          code: "venue_archived",
          message: "Cannot move event to archived venue",
        });
      }
    }
    if (input.coverFileId) {
      await this.files.assertVenueFile(input.coverFileId);
    }
    const patch: Parameters<EventStore["updateEvent"]>[1] = {};
    if (input.title !== undefined) patch.title = input.title;
    if (input.venueId !== undefined) patch.venueId = input.venueId;
    if (input.coverFileId !== undefined) patch.coverFileId = input.coverFileId;
    if (input.description !== undefined) patch.description = input.description;
    if (input.startAt !== undefined) patch.startAt = new Date(input.startAt);
    if (input.cutoffAt !== undefined) patch.cutoffAt = new Date(input.cutoffAt);
    if (input.capacity !== undefined) patch.capacity = input.capacity;
    if (input.freePlayAfter !== undefined) patch.freePlayAfter = input.freePlayAfter;

    const nextStart = patch.startAt ?? current.startAt;
    const nextCutoff = patch.cutoffAt ?? current.cutoffAt;
    if (!(nextCutoff.getTime() < nextStart.getTime())) {
      throw new BadRequestException({
        code: "event_invalid_cutoff",
        message: "cutoffAt must be before startAt",
      });
    }
    const startChanged =
      patch.startAt !== undefined &&
      patch.startAt.getTime() !== current.startAt.getTime();
    const venueChanged =
      patch.venueId !== undefined && patch.venueId !== current.venueId;

    if (Object.keys(patch).length > 0) {
      await this.store.updateEvent(id, patch);
    }
    if (input.tournament) {
      await this.store.upsertTournament(id, input.tournament);
    }
    await this.audit.write({
      actorId,
      action: AuditActions.EVENT_UPDATE,
      entityType: "events",
      entityId: id,
      metadata: {},
    });
    if (
      (startChanged || venueChanged) &&
      (current.status === "published" || current.status === "registration_closed")
    ) {
      const enriched = await this.loadEnriched(id);
      await this.store.insertOutbox("event.updated", {
        eventId: id,
        title: enriched.title,
        startAt: enriched.startAt.toISOString(),
        idempotencyKey: `event.updated:${id}:${enriched.startAt.toISOString()}:${enriched.venueId ?? "none"}`,
      });
    }
    return this.toDetail(await this.loadEnriched(id));
  }

  async listNotifyRecipients(eventId: string) {
    return this.store.listNotifyRecipients(eventId);
  }

  async listReminderDue(input: {
    now: Date;
    hoursBefore: number;
    skewMinutes: number;
  }) {
    return this.store.listReminderDue(input);
  }

  async enqueueReminderOutbox(input: {
    eventId: string;
    title: string;
    startAt: Date;
    membershipId: string;
    userId: string;
    hoursBefore: number;
  }) {
    await this.store.insertOutbox("event.reminder", {
      eventId: input.eventId,
      title: input.title,
      startAt: input.startAt.toISOString(),
      membershipId: input.membershipId,
      userId: input.userId,
      hoursBefore: input.hoursBefore,
      idempotencyKey: `event.reminder:${input.eventId}:${input.membershipId}:${input.hoursBefore}`,
    });
  }

  async announce(id: string, actorId: string, idempotencyKey: string) {
    const key = idempotencyKey.trim();
    if (!key) {
      throw new BadRequestException({
        code: "idempotency_key_required",
        message: "Idempotency-Key header is required",
      });
    }
    const row = await this.loadEnriched(id);
    if (row.status !== "published" && row.status !== "registration_closed") {
      throw new ConflictException({
        code: "event_announce_forbidden",
        message: "Announce is only allowed for published events",
      });
    }
    const appOrigin = this.config.get("APP_ORIGIN", { infer: true }).replace(/\/$/, "");
    const regulation = regulationLine(
      row.type,
      row.tournament
        ? {
            system: row.tournament.system,
            timeControl: row.tournament.timeControl,
            rounds: row.tournament.rounds,
          }
        : null,
    );
    const format = regulation;
    const timeControl = row.tournament?.timeControl ?? "";
    await this.store.claimEventAnnounce({
      eventId: id,
      actorId,
      idempotencyKey: key,
      payload: {
        eventId: id,
        title: row.title,
        venue: row.venueName ?? "",
        address: row.venueAddress ?? "",
        startAt: row.startAt.toISOString(),
        format,
        timeControl,
        registerUrl: `${appOrigin}/`,
      },
      afterWrite: async (tx) => {
        await this.audit.write(
          {
            actorId,
            action: AuditActions.EVENT_ANNOUNCE,
            entityType: "events",
            entityId: id,
            metadata: {},
          },
          tx,
        );
      },
    });
    return this.toDetail(row);
  }

  async publish(id: string, actorId: string) {
    const current = await this.requireEvent(id);
    try {
      assertTransition(current.status as EventStatus, "published");
    } catch {
      throw new BadRequestException({
        code: "event_invalid_transition",
        message: "Cannot publish from current status",
      });
    }
    const published = await this.store.transitionStatus(
      id,
      "published",
      ["draft"],
      async (tx) => {
        await this.audit.write(
          {
            actorId,
            action: AuditActions.EVENT_PUBLISH,
            entityType: "events",
            entityId: id,
            metadata: {},
          },
          tx,
        );
      },
    );
    if (!published) {
      throw new BadRequestException({
        code: "event_invalid_transition",
        message: "Cannot publish from current status",
      });
    }
    return this.toDetail(await this.loadEnriched(id));
  }

  async cancel(id: string, reason: string, actorId: string) {
    const trimmed = reason.trim();
    if (!trimmed) {
      throw new BadRequestException({
        code: "event_cancel_reason_required",
        message: "Cancel reason is required",
      });
    }
    const current = await this.requireEvent(id);
    try {
      assertTransition(current.status as EventStatus, "cancelled");
    } catch {
      throw new BadRequestException({
        code: "event_invalid_transition",
        message: "Cannot cancel from current status",
      });
    }
    const cancellable: EventStatus[] = ["draft", "published", "registration_closed"];
    const row = await this.store.cancelWithOutbox(
      id,
      trimmed,
      cancellable,
      async (tx) => {
        await this.audit.write(
          {
            actorId,
            action: AuditActions.EVENT_CANCEL,
            entityType: "events",
            entityId: id,
            reason: trimmed,
            metadata: {},
          },
          tx,
        );
      },
    );
    if (!row) {
      throw new BadRequestException({
        code: "event_invalid_transition",
        message: "Cannot cancel from current status",
      });
    }
    return this.toDetail(await this.loadEnriched(id));
  }

  async complete(id: string, actorId: string) {
    const current = await this.requireEvent(id);
    try {
      assertTransition(current.status as EventStatus, "completed");
    } catch {
      throw new BadRequestException({
        code: "event_invalid_transition",
        message: "Cannot complete from current status",
      });
    }
    const completed = await this.store.completeWithNoShows(
      id,
      ["published", "registration_closed"],
      async (tx, noShowCount) => {
        await this.audit.write(
          {
            actorId,
            action: AuditActions.EVENT_COMPLETE,
            entityType: "events",
            entityId: id,
            metadata: { noShowCount },
          },
          tx,
        );
      },
    );
    if (!completed) {
      throw new BadRequestException({
        code: "event_invalid_transition",
        message: "Cannot complete from current status",
      });
    }
    return this.toDetail(await this.loadEnriched(id));
  }

  async listMine(userId: string, tab: "upcoming" | "waitlist" | "past") {
    const member = await this.membership.findActiveByUserId(userId);
    if (!member) {
      throw new ForbiddenException({
        code: "registration_forbidden",
        message: "Only active members can list their events",
      });
    }
    const rows = await this.store.listMyRegistrations({
      memberId: member.id,
      tab,
      now: new Date(),
    });
    const eventIds = rows.map((r) => r.event.id);
    const previews = await this.buildPreviews(eventIds);
    const hosts = await this.hostNameForEvents(eventIds);
    const waitlistEventIds = rows
      .filter((r) => r.registration.status === "waitlisted")
      .map((r) => r.event.id);
    const peersByEvent =
      waitlistEventIds.length > 0
        ? await this.store.findWaitlistedPeersByEvents(waitlistEventIds)
        : new Map();
    const offerExpiresByReg = await this.offerExpiresByRegistrations(
      rows.map((r) => r.registration),
    );
    const enrichedRows = rows.map((r) => ({
      ...r.event,
      ...r.venue,
      tournament: r.tournament,
    }));
    const resultsTopByEvent =
      tab === "past"
        ? await this.resultsTopForPastRows(enrichedRows as never)
        : new Map<
            string,
            Array<{ place: number; displayName: string; points: number }>
          >();
    return {
      items: rows.map((r) => {
        const display = this.displayWaitlistPosition(
          r.registration,
          peersByEvent.get(r.event.id) ?? [],
        );
        return {
          event: this.toListItem(
            {
              ...r.event,
              ...r.venue,
              tournament: r.tournament,
            },
            previews.get(r.event.id) ?? [],
            {
              hostName: hosts.get(r.event.id) ?? null,
              myRegistration: toListRegistration(
                r.registration,
                display,
                offerExpiresByReg.get(r.registration.id) ?? null,
              ),
              resultsTop: resultsTopByEvent.get(r.event.id) ?? [],
            },
          ),
          registration: {
            id: r.registration.id,
            status: r.registration.status,
            waitlistPosition: r.registration.status === "waitlisted" ? display : null,
            checkedInAt: r.registration.checkedInAt?.toISOString() ?? null,
            createdAt: r.registration.createdAt.toISOString(),
          },
        };
      }),
    };
  }

  assertCheckin(user: AuthUser, eventId: string) {
    if (!this.matrix.allow(user, "checkin.verify", { eventId })) {
      throw new ForbiddenException({
        code: "checkin_forbidden",
        message: "Not allowed to verify check-in for this event",
      });
    }
  }

  async listParticipants(eventId: string, user: AuthUser) {
    this.assertCheckin(user, eventId);
    const event = await this.requireEvent(eventId);
    const rows = await this.store.listParticipants(eventId);
    const names = await this.profiles.getDisplayNames(rows.map((r) => r.userId));
    const waitlisted = rows.some((r) => r.registration.status === "waitlisted");
    const peers = waitlisted
      ? ((await this.store.findWaitlistedPeersByEvents([eventId])).get(eventId) ?? [])
      : [];
    return {
      items: rows.map((r) => ({
        registrationId: r.registration.id,
        memberId: r.registration.memberId,
        userId: r.userId,
        membershipNumber: r.membershipNumber,
        displayName: names.get(r.userId)?.trim() || r.membershipNumber,
        status: r.registration.status,
        waitlistPosition: this.displayWaitlistPosition(r.registration, peers),
        checkedInAt: r.registration.checkedInAt?.toISOString() ?? null,
      })),
      capacity: event.capacity,
      registeredCount: event.registeredCount,
    };
  }

  async promoteFromWaitlist(
    eventId: string,
    registrationId: string,
    user: AuthUser,
    reason?: string,
  ) {
    this.assertCheckin(user, eventId);
    await this.requireEvent(eventId);
    // Gate (status + reserved offers + capacity) runs inside the store txn.
    const result = await this.store.promoteFromWaitlist({
      eventId,
      registrationId,
      afterWrite: async (tx) => {
        await this.audit.write(
          {
            actorId: user.id,
            action: AuditActions.REGISTRATION_PROMOTE,
            entityType: "registrations",
            entityId: registrationId,
            metadata: {
              eventId,
              ...(reason ? { reason } : {}),
            },
          },
          tx,
        );
      },
    });
    if (!result.ok) throw mapRegError(result.code);
    return this.toRegistrationDto(result.registration);
  }

  async checkIn(
    eventId: string,
    user: AuthUser,
    body: { membershipNumber?: string; registrationId?: string },
  ) {
    this.assertCheckin(user, eventId);
    await this.requireEvent(eventId);

    let memberId: string | undefined;
    if (body.membershipNumber) {
      const member = await this.membership.findActiveByNumber(body.membershipNumber);
      if (!member) {
        throw new NotFoundException({
          code: "membership_not_found",
          message: "Membership not found",
        });
      }
      memberId = member.id;
    }

    const result = await this.store.checkIn({
      eventId,
      registrationId: body.registrationId,
      memberId,
      now: new Date(),
      afterWrite: async (tx, reg) => {
        await this.audit.write(
          {
            actorId: user.id,
            action: AuditActions.CHECKIN,
            entityType: "registrations",
            entityId: reg.id,
            metadata: { eventId },
          },
          tx,
        );
      },
    });
    if (!result.ok) throw mapRegError(result.code);
    return this.toRegistrationDto(result.registration);
  }

  async verifyQrCheckin(user: AuthUser, input: { eventId: string; token: string }) {
    this.assertCheckin(user, input.eventId);
    await this.requireEvent(input.eventId);

    const consumed = await this.cards.consumeToken(input.token.trim());
    if (!consumed.ok) {
      throw new BadRequestException({
        code: consumed.code,
        message: consumed.code,
      });
    }

    const member = await this.cards.findMembershipForVerify(consumed.membershipId);
    if (!member || member.status !== "active") {
      return {
        outcome: "suspended" as const,
        displayName: null,
        membershipNumber: member?.number ?? null,
      };
    }

    const displayName =
      (await this.profiles.getDisplayName(member.userId))?.trim() || member.number;

    const now = new Date();
    const result = await this.store.checkIn({
      eventId: input.eventId,
      memberId: member.id,
      now,
      afterWrite: async (tx, reg) => {
        await this.audit.write(
          {
            actorId: user.id,
            action: AuditActions.CHECKIN,
            entityType: "registrations",
            entityId: reg.id,
            metadata: { eventId: input.eventId, via: "qr" },
          },
          tx,
        );
      },
    });

    if (!result.ok) {
      if (result.code === "checkin_not_registered") {
        return {
          outcome: "not_registered" as const,
          displayName,
          membershipNumber: member.number,
        };
      }
      throw mapRegError(result.code);
    }

    const fresh = result.registration.checkedInAt?.getTime() === now.getTime();
    return {
      outcome: fresh ? ("admitted" as const) : ("already_checked_in" as const),
      displayName,
      membershipNumber: member.number,
      registration: await this.toRegistrationDto(result.registration),
    };
  }

  async onsiteRegister(eventId: string, user: AuthUser, membershipNumber: string) {
    this.assertCheckin(user, eventId);
    await this.requireEvent(eventId);
    const member = await this.membership.findActiveByNumber(membershipNumber);
    if (!member) {
      throw new NotFoundException({
        code: "membership_not_found",
        message: "Membership not found",
      });
    }
    const result = await this.store.onsiteRegisterAndCheckIn({
      eventId,
      memberId: member.id,
      now: new Date(),
      afterWrite: async (tx, reg, created) => {
        if (created) {
          await this.audit.write(
            {
              actorId: user.id,
              action: AuditActions.ONSITE_REGISTER,
              entityType: "registrations",
              entityId: reg.id,
              metadata: { eventId },
            },
            tx,
          );
        }
        await this.audit.write(
          {
            actorId: user.id,
            action: AuditActions.CHECKIN,
            entityType: "registrations",
            entityId: reg.id,
            metadata: { eventId, onsite: true },
          },
          tx,
        );
      },
    });
    if (!result.ok) throw mapRegError(result.code);
    return this.toRegistrationDto(result.registration);
  }

  async assignOrganizer(eventId: string, userId: string, actorId: string) {
    await this.requireEvent(eventId);
    const grant = await this.roles.assignEventOrganizer({
      userId,
      eventId,
      grantedBy: actorId,
    });
    if (grant.created) {
      await this.audit.write({
        actorId,
        action: AuditActions.ROLE_ASSIGN,
        entityType: "roles",
        entityId: grant.roleId,
        metadata: {
          role: "organizer",
          scopeType: "event",
          scopeId: eventId,
          userId,
        },
      });
    }
    return {
      userId: grant.userId,
      roleId: grant.roleId,
      grantedAt: grant.grantedAt,
    };
  }

  async listOrganizers(eventId: string) {
    await this.requireEvent(eventId);
    return this.roles.listEventOrganizers(eventId);
  }

  async listMember(input: {
    tab: "upcoming" | "past";
    typeFilter?: string;
    userId: string;
  }) {
    const { type, timeControlHint } = mapTypeFilter(input.typeFilter);
    const rows = await this.store.listMember({
      tab: input.tab,
      type,
      timeControlHint,
      now: new Date(),
      statuses: MEMBER_LIST_STATUSES,
    });
    const ids = rows.map((r) => r.id);
    const previews = await this.buildPreviews(ids);
    const hosts = await this.hostNameForEvents(ids);
    const member = await this.membership.findActiveByUserId(input.userId);
    const regs = member
      ? await this.store.findRegistrationsByEvents(member.id, ids)
      : new Map();
    const waitlistEventIds = ids.filter((id) => regs.get(id)?.status === "waitlisted");
    const peersByEvent =
      waitlistEventIds.length > 0
        ? await this.store.findWaitlistedPeersByEvents(waitlistEventIds)
        : new Map();
    const offerExpiresByReg = await this.offerExpiresByRegistrations(regs.values());
    const resultsTopByEvent =
      input.tab === "past"
        ? await this.resultsTopForPastRows(rows)
        : new Map<
            string,
            Array<{ place: number; displayName: string; points: number }>
          >();
    return {
      items: rows.map((r) => {
        const reg = regs.get(r.id);
        const display = reg
          ? this.displayWaitlistPosition(reg, peersByEvent.get(r.id) ?? [])
          : null;
        return this.toListItem(r, previews.get(r.id) ?? [], {
          hostName: hosts.get(r.id) ?? null,
          myRegistration: reg
            ? toListRegistration(reg, display, offerExpiresByReg.get(reg.id) ?? null)
            : null,
          resultsTop: resultsTopByEvent.get(r.id) ?? [],
        });
      }),
    };
  }

  async getMember(id: string, user?: AuthUser) {
    const row = await this.loadEnriched(id);
    if (!MEMBER_DETAIL_STATUSES.includes(row.status as EventStatus)) {
      throw new NotFoundException({
        code: "event_not_found",
        message: "Event not found",
      });
    }
    let myRegistration: RegistrationRecord | null = null;
    let membershipNumber: string | null = null;
    let offerExpiresAt: string | null = null;
    let offerId: string | null = null;
    const userId = user?.id;
    if (userId) {
      const member = await this.membership.findActiveByUserId(userId);
      if (member) {
        membershipNumber = member.number;
        myRegistration = await this.store.findRegistration(id, member.id);
        if (myRegistration?.status === "offered") {
          const offer = await this.store.findPendingOffer(myRegistration.id);
          offerExpiresAt = offer?.expiresAt.toISOString() ?? null;
          offerId = offer?.id ?? null;
        }
      }
    }
    const previews = await this.buildPreviews([id]);
    const orgRows = await this.roles.listEventOrganizers(id);
    const orgNames = await this.profiles.getDisplayNames(
      orgRows.items.map((o) => o.userId),
    );
    const organizers = orgRows.items.map((o) => ({
      displayName: orgNames.get(o.userId)?.trim() || "Организатор",
    }));
    const hostName = pickHostName(
      orgRows.items.map((o) => ({
        displayName: orgNames.get(o.userId) ?? "",
        grantedAt: o.grantedAt,
        id: o.roleId,
      })),
    );

    let noShows: Array<{
      displayName: string;
      avatarUrl: string | null;
      rating: number | null;
      provisional: boolean;
    }> = [];
    let completionSummary: {
      attendedCount: number;
      noShowCount: number;
    } | null = null;
    if (row.status === "completed") {
      const parts = await this.store.listParticipants(id);
      const noShowRows = parts.filter((p) => p.registration.status === "no_show");
      const attendedCount = parts.filter(
        (p) => p.registration.status === "attended",
      ).length;
      completionSummary = {
        attendedCount,
        noShowCount: noShowRows.length,
      };
      const canSeeAllNoShows =
        !!user && this.matrix.allow(user, "checkin.verify", { eventId: id });
      if (canSeeAllNoShows) {
        noShows = await this.enrichNoShowRows(
          noShowRows.map((p) => ({
            userId: p.userId,
            membershipNumber: p.membershipNumber,
            memberId: p.registration.memberId,
          })),
        );
      } else if (myRegistration?.status === "no_show" && userId) {
        const selfRow = noShowRows.find((p) => p.userId === userId);
        if (selfRow) {
          noShows = await this.enrichNoShowRows([
            {
              userId: selfRow.userId,
              membershipNumber: selfRow.membershipNumber,
              memberId: selfRow.registration.memberId,
            },
          ]);
        } else {
          const selfName = await this.profiles.getDisplayName(userId);
          noShows = [
            {
              displayName:
                selfName?.trim() || membershipNumber || myRegistration.id.slice(0, 8),
              avatarUrl: null,
              rating: null,
              provisional: false,
            },
          ];
        }
      }
    }

    let waitlistDisplayPosition: number | null | undefined;
    if (myRegistration?.status === "waitlisted") {
      const peersByEvent = await this.store.findWaitlistedPeersByEvents([id]);
      waitlistDisplayPosition = this.displayWaitlistPosition(
        myRegistration,
        peersByEvent.get(id) ?? [],
      );
    }

    return this.toDetail(
      row,
      myRegistration,
      { offerExpiresAt, offerId },
      previews.get(id) ?? [],
      {
        organizers,
        noShows,
        completionSummary,
        hostName,
        waitlistDisplayPosition,
      },
    );
  }

  async register(eventId: string, userId: string, idempotencyKey: string) {
    const key = idempotencyKey.trim();
    if (!key || key.length > 128) {
      throw new BadRequestException({
        code: "idempotency_key_required",
        message: "Idempotency-Key header is required",
      });
    }
    const cached = await this.store.findIdempotentResponse({
      userId,
      operation: "event_register",
      key,
    });
    if (cached) return cached;

    const member = await this.membership.findActiveByUserId(userId);
    if (!member) {
      throw new ForbiddenException({
        code: "registration_forbidden",
        message: "Only active members can register",
      });
    }

    const result = await this.store.registerMember({
      eventId,
      memberId: member.id,
      userId,
      idempotencyKey: key,
      now: new Date(),
      afterWrite: async (tx, info) => {
        await this.audit.write(
          {
            actorId: userId,
            action: AuditActions.REGISTRATION_CREATE,
            entityType: "registrations",
            entityId: info.registrationId,
            metadata: { eventId },
          },
          tx,
        );
      },
    });
    if (!result.ok) {
      throw mapRegError(result.code);
    }
    return this.toRegistrationDto(result.registration);
  }

  async cancelUpcomingForMember(membershipId: string): Promise<number> {
    return this.store.cancelUpcomingForMember({
      membershipId,
      now: new Date(),
    });
  }

  async unregister(eventId: string, userId: string) {
    const member = await this.membership.findActiveByUserId(userId);
    if (!member) {
      throw new ForbiddenException({
        code: "registration_forbidden",
        message: "Only active members can unregister",
      });
    }
    const br10 = (await this.settings.getBusinessRule("BR10")) as {
      offerHours: number;
    };
    const result = await this.store.unregisterMember({
      eventId,
      memberId: member.id,
      now: new Date(),
      offerHours: br10.offerHours,
      afterWrite: async (tx) => {
        await this.audit.write(
          {
            actorId: userId,
            action: AuditActions.REGISTRATION_CANCEL,
            entityType: "registrations",
            entityId: eventId,
            metadata: { eventId, membershipId: member.id },
          },
          tx,
        );
      },
    });
    if (!result.ok) {
      throw mapRegError(result.code);
    }
    return this.toRegistrationDto(result.registration);
  }

  async acceptOffer(eventId: string, offerId: string, userId: string) {
    const member = await this.membership.findActiveByUserId(userId);
    if (!member) {
      throw new ForbiddenException({
        code: "registration_forbidden",
        message: "Only active members can accept offers",
      });
    }
    const result = await this.store.acceptOffer({
      eventId,
      offerId,
      memberId: member.id,
      now: new Date(),
      afterWrite: async (tx) => {
        await this.audit.write(
          {
            actorId: userId,
            action: AuditActions.SEAT_OFFER_ACCEPT,
            entityType: "seat_offers",
            entityId: offerId,
            metadata: { eventId },
          },
          tx,
        );
      },
    });
    if (!result.ok) throw mapRegError(result.code);
    return this.toRegistrationDto(result.registration);
  }

  async declineOffer(eventId: string, offerId: string, userId: string) {
    const member = await this.membership.findActiveByUserId(userId);
    if (!member) {
      throw new ForbiddenException({
        code: "registration_forbidden",
        message: "Only active members can decline offers",
      });
    }
    const br10 = (await this.settings.getBusinessRule("BR10")) as {
      offerHours: number;
    };
    const result = await this.store.declineOffer({
      eventId,
      offerId,
      memberId: member.id,
      now: new Date(),
      offerHours: br10.offerHours,
      afterWrite: async (tx) => {
        await this.audit.write(
          {
            actorId: userId,
            action: AuditActions.SEAT_OFFER_DECLINE,
            entityType: "seat_offers",
            entityId: offerId,
            metadata: { eventId },
          },
          tx,
        );
      },
    });
    if (!result.ok) throw mapRegError(result.code);
    return this.toRegistrationDto(result.registration);
  }

  async expireSeatOffers(): Promise<number> {
    const br10 = (await this.settings.getBusinessRule("BR10")) as {
      offerHours: number;
    };
    return this.store.expireOffers(new Date(), br10.offerHours);
  }

  async getIcs(id: string): Promise<{ body: string; filename: string }> {
    const row = await this.loadEnriched(id);
    if (row.status === "draft") {
      throw new NotFoundException({
        code: "event_not_found",
        message: "Event not found",
      });
    }
    const body = buildEventIcs({
      id: row.id,
      title: row.title,
      description: row.description,
      startAt: row.startAt,
      status: row.status,
      location: row.venueAddress,
    });
    return { body, filename: `event-${row.id}.ics` };
  }

  /** Spec 0044: Home upcoming feed; hard cap (not a BR). */
  static readonly HOME_UPCOMING_LIMIT = 3;

  async listUpcomingSummaries(userId: string) {
    const rows = await this.store.findUpcomingPublished(
      new Date(),
      EventsService.HOME_UPCOMING_LIMIT,
    );
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const previews = await this.buildPreviews(ids);
    const hosts = await this.hostNameForEvents(ids);
    const member = await this.membership.findActiveByUserId(userId);
    const regs = member
      ? await this.store.findRegistrationsByEvents(member.id, ids)
      : new Map();
    const waitlistEventIds = ids.filter((id) => regs.get(id)?.status === "waitlisted");
    const peersByEvent =
      waitlistEventIds.length > 0
        ? await this.store.findWaitlistedPeersByEvents(waitlistEventIds)
        : new Map();
    const offerExpiresByReg = await this.offerExpiresByRegistrations(regs.values());
    return rows.map((row) => {
      const reg = regs.get(row.id);
      const display = reg
        ? this.displayWaitlistPosition(reg, peersByEvent.get(row.id) ?? [])
        : null;
      return {
        id: row.id,
        title: row.title,
        type: row.type,
        status: row.status,
        startAt: row.startAt.toISOString(),
        cutoffAt: row.cutoffAt.toISOString(),
        capacity: row.capacity,
        registeredCount: row.registeredCount,
        venueName: row.venueName,
        regulation: regulationLine(
          row.type,
          row.tournament
            ? {
                system: row.tournament.system,
                timeControl: row.tournament.timeControl,
                rounds: row.tournament.rounds,
              }
            : null,
        ),
        coverFileId: resolveEventCoverFileId(row.coverFileId, row.venueCoverFileId),
        participantsPreview: previews.get(row.id) ?? [],
        hostName: hosts.get(row.id) ?? null,
        myRegistration: reg
          ? toListRegistration(reg, display, offerExpiresByReg.get(reg.id) ?? null)
          : null,
      };
    });
  }

  private async requireEvent(id: string): Promise<EventRecord> {
    const row = await this.store.findById(id);
    if (!row) {
      throw new NotFoundException({
        code: "event_not_found",
        message: "Event not found",
      });
    }
    return row;
  }

  private async loadEnriched(id: string): Promise<Enriched> {
    const event = await this.requireEvent(id);
    const tournament = await this.store.findTournament(id);
    const venue = await this.store.findVenueBits(event.venueId);
    return { ...event, ...venue, tournament };
  }

  private async hostNameForEvents(
    eventIds: string[],
  ): Promise<Map<string, string | null>> {
    const map = new Map<string, string | null>();
    if (eventIds.length === 0) return map;
    const organizersByEvent = await this.roles.listOrganizersForEvents(eventIds);
    const allUserIds = [
      ...new Set(
        [...organizersByEvent.values()].flatMap((items) => items.map((o) => o.userId)),
      ),
    ];
    const names = await this.profiles.getDisplayNames(allUserIds);
    for (const eventId of eventIds) {
      const items = organizersByEvent.get(eventId) ?? [];
      map.set(
        eventId,
        pickHostName(
          items.map((o) => ({
            displayName: names.get(o.userId) ?? "",
            grantedAt: o.grantedAt,
            id: o.roleId,
          })),
        ),
      );
    }
    return map;
  }

  /** Spec 0049: pending offer expiry ISO by registration id (offered only). */
  private async offerExpiresByRegistrations(
    regs: Iterable<{ id: string; status: string }>,
  ): Promise<Map<string, string>> {
    const offeredIds: string[] = [];
    for (const reg of regs) {
      if (reg.status === "offered") offeredIds.push(reg.id);
    }
    const map = new Map<string, string>();
    if (offeredIds.length === 0) return map;
    const offers = await this.store.findPendingOffersByRegistrationIds(offeredIds);
    for (const [registrationId, offer] of offers) {
      map.set(registrationId, offer.expiresAt.toISOString());
    }
    return map;
  }

  private async resultsTopForPastRows(
    rows: Enriched[],
  ): Promise<
    Map<string, Array<{ place: number; displayName: string; points: number }>>
  > {
    // Publish visibility is owned by tournaments (listPublishedByEventIds).
    const eligible = rows
      .filter((r) => r.status === "completed" && r.tournament != null)
      .map((r) => r.id);
    if (eligible.length === 0) {
      return new Map();
    }
    return this.tournaments.getPublishedTop3ByEventIds(eligible);
  }

  private toListItem(
    row: Enriched,
    preview: ParticipantPreview[] = [],
    extras?: {
      hostName?: string | null;
      myRegistration?: {
        status: RegistrationRecord["status"];
        waitlistPosition: number | null;
        offerExpiresAt: string | null;
      } | null;
      resultsTop?: Array<{ place: number; displayName: string; points: number }>;
    },
  ) {
    return {
      id: row.id,
      type: row.type,
      title: row.title,
      status: row.status,
      startAt: row.startAt.toISOString(),
      cutoffAt: row.cutoffAt.toISOString(),
      capacity: row.capacity,
      registeredCount: row.registeredCount,
      freePlayAfter: row.freePlayAfter,
      venueName: row.venueName,
      regulation: regulationLine(
        row.type,
        row.tournament
          ? {
              system: row.tournament.system,
              timeControl: row.tournament.timeControl,
              rounds: row.tournament.rounds,
            }
          : null,
      ),
      cancelReason: row.cancelReason,
      coverFileId: resolveEventCoverFileId(row.coverFileId, row.venueCoverFileId),
      participantsPreview: preview,
      hostName: extras?.hostName ?? null,
      myRegistration: extras?.myRegistration ?? null,
      resultsTop: extras?.resultsTop ?? [],
    };
  }

  private toDetail(
    row: Enriched,
    myRegistration: RegistrationRecord | null = null,
    offer?: { offerExpiresAt: string | null; offerId: string | null },
    preview: ParticipantPreview[] = [],
    extras?: {
      organizers?: Array<{ displayName: string }>;
      noShows?: Array<{
        displayName: string;
        avatarUrl?: string | null;
        rating?: number | null;
        provisional?: boolean;
      }>;
      completionSummary?: {
        attendedCount: number;
        noShowCount: number;
      } | null;
      hostName?: string | null;
      waitlistDisplayPosition?: number | null;
    },
  ) {
    const display =
      myRegistration?.status === "waitlisted"
        ? (extras?.waitlistDisplayPosition ?? null)
        : null;
    return {
      ...this.toListItem(row, preview, {
        hostName: extras?.hostName ?? null,
        myRegistration: myRegistration
          ? toListRegistration(myRegistration, display)
          : null,
      }),
      description: row.description,
      venue:
        row.venueId && row.venueName && row.venueAddress
          ? {
              id: row.venueId,
              name: row.venueName,
              address: row.venueAddress,
              metro: row.venueMetro,
              mapUrl: row.venueMapUrl,
              coverFileId: row.venueCoverFileId,
            }
          : null,
      tournament: row.tournament
        ? {
            system: row.tournament.system,
            timeControl: row.tournament.timeControl,
            rounds: row.tournament.rounds,
            ratingPolicy: row.tournament.ratingPolicy,
          }
        : null,
      myRegistration: myRegistration
        ? {
            id: myRegistration.id,
            status: myRegistration.status,
            waitlistPosition: myRegistration.status === "waitlisted" ? display : null,
            offerId: offer?.offerId ?? null,
            offerExpiresAt: offer?.offerExpiresAt ?? null,
            createdAt: myRegistration.createdAt.toISOString(),
          }
        : null,
      participantsPreview: preview,
      organizers: extras?.organizers ?? [],
      noShows: extras?.noShows ?? [],
      completionSummary: extras?.completionSummary ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  /** Spec 0048: dense display rank among current waitlisted peers. */
  private displayWaitlistPosition(
    reg: RegistrationRecord,
    peers: WaitlistPeer[],
  ): number | null {
    if (reg.status !== "waitlisted") return null;
    return denseWaitlistRank(reg.id, peers);
  }

  private async toRegistrationDto(reg: RegistrationRecord) {
    if (reg.status !== "waitlisted") {
      return toRegDto(reg, null);
    }
    const peersByEvent = await this.store.findWaitlistedPeersByEvents([reg.eventId]);
    const display = this.displayWaitlistPosition(
      reg,
      peersByEvent.get(reg.eventId) ?? [],
    );
    return toRegDto(reg, display);
  }

  private async enrichNoShowRows(
    rows: Array<{ userId: string; membershipNumber: string; memberId?: string }>,
  ): Promise<
    Array<{
      displayName: string;
      avatarUrl: string | null;
      rating: number | null;
      provisional: boolean;
    }>
  > {
    if (rows.length === 0) return [];
    const userIds = rows.map((r) => r.userId);
    const memberIds = rows
      .map((r) => r.memberId)
      .filter((id): id is string => Boolean(id));
    const [names, flags, avatars, chrome] = await Promise.all([
      this.profiles.getDisplayNames(userIds),
      this.profiles.getVisibilityFlags(userIds),
      this.profiles.getAvatarFileIds(userIds),
      memberIds.length > 0
        ? this.ratingReads.listCurrentChromeByMemberIds(memberIds)
        : Promise.resolve(new Map<string, { rating: number; provisional: boolean }>()),
    ]);
    return rows.map((p) => {
      const visible = isListedInCatalog(flags.get(p.userId));
      const avatarFileId = avatars.get(p.userId) ?? null;
      const ratingRow = p.memberId ? chrome.get(p.memberId) : undefined;
      return {
        displayName: visible
          ? names.get(p.userId)?.trim() || p.membershipNumber
          : HIDDEN_PREVIEW_LABEL,
        avatarUrl: visible && avatarFileId ? `/v1/files/${avatarFileId}/content` : null,
        rating: ratingRow?.rating ?? null,
        provisional: ratingRow?.provisional ?? false,
      };
    });
  }

  private async buildPreviews(
    eventIds: string[],
  ): Promise<Map<string, ParticipantPreview[]>> {
    const raw = await this.store.listRegistrationPreview(eventIds, PREVIEW_CAP);
    const userIds = [
      ...new Set([...raw.values()].flatMap((people) => people.map((p) => p.userId))),
    ];
    const [names, flags, avatars] = await Promise.all([
      this.profiles.getDisplayNames(userIds),
      this.profiles.getVisibilityFlags(userIds),
      this.profiles.getAvatarFileIds(userIds),
    ]);
    const out = new Map<string, ParticipantPreview[]>();
    for (const [eventId, people] of raw) {
      out.set(
        eventId,
        people.map((p) => {
          const visible = isListedInCatalog(flags.get(p.userId));
          const avatarFileId = avatars.get(p.userId) ?? null;
          return {
            displayName: visible
              ? names.get(p.userId)?.trim() || HIDDEN_PREVIEW_LABEL
              : HIDDEN_PREVIEW_LABEL,
            avatarUrl:
              visible && avatarFileId ? `/v1/files/${avatarFileId}/content` : null,
          };
        }),
      );
    }
    return out;
  }

  async countUpcomingDashboard(now: Date, eventIds: string[] | null = null) {
    return this.store.countUpcomingDashboard(now, eventIds);
  }

  async countOpenRegistrationsUpcoming(now: Date, eventIds: string[] | null = null) {
    return this.store.countOpenRegistrationsUpcoming(now, eventIds);
  }

  async listUpcomingDashboard(now: Date, eventIds: string[] | null, limit: number) {
    const rows = await this.store.listUpcomingDashboard(now, eventIds, limit);
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      startAt: r.startAt.toISOString(),
      registeredCount: r.registeredCount,
      capacity: r.capacity,
    }));
  }
}

function toRegDto(reg: RegistrationRecord, displayPosition: number | null = null) {
  return {
    id: reg.id,
    eventId: reg.eventId,
    status: reg.status,
    waitlistPosition: reg.status === "waitlisted" ? displayPosition : null,
    checkedInAt: reg.checkedInAt?.toISOString() ?? null,
    createdAt: reg.createdAt.toISOString(),
  };
}

function mapRegError(code: string): Error {
  if (
    code === "event_not_found" ||
    code === "registration_not_found" ||
    code === "offer_not_found"
  ) {
    return new NotFoundException({ code, message: code });
  }
  if (code === "offer_forbidden") {
    return new ForbiddenException({ code, message: code });
  }
  if (code === "event_full") {
    return new ConflictException({ code, message: "Event is full" });
  }
  return new ConflictException({ code, message: code });
}

function mapTypeFilter(raw?: string): {
  type?: EventRecord["type"];
  timeControlHint?: "rapid" | "blitz";
} {
  if (!raw) return {};
  if (raw === "rapid") return { type: "tournament", timeControlHint: "rapid" };
  if (raw === "blitz") return { type: "tournament", timeControlHint: "blitz" };
  if (
    raw === "club_night" ||
    raw === "tournament" ||
    raw === "lecture" ||
    raw === "other"
  ) {
    return { type: raw };
  }
  return {};
}
