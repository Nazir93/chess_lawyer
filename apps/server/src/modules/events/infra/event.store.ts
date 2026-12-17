import { Inject, Injectable } from "@nestjs/common";
import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  inArray,
  lt,
  lte,
  max,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { events, registrations, seatOffers } from "../../../db/schema/events.js";
import { memberships } from "../../../db/schema/membership.js";
import { tournaments } from "../../../db/schema/tournaments.js";
import { venues } from "../../../db/schema/venues.js";
import { idempotencyKeys, outboxMessages } from "../../../db/schema/infra.js";
import { newId } from "../../../db/uuid.js";
import { canCheckIn } from "../domain/checkin.js";
import type { EventStatus } from "../domain/status.js";
import {
  canAcceptOffer,
  canOnsiteRegister,
  canPromoteFromWaitlist,
  canRegister,
  canUnregister,
} from "../domain/registration.js";
import {
  nextWaitlistPosition,
  offerExpiresAt,
  shouldBroadcastOffers,
} from "../domain/waitlist.js";
import { denseWaitlistRank } from "../domain/dense-waitlist-rank.js";

export type RegistrationRecord = typeof registrations.$inferSelect;
export type SeatOfferRecord = typeof seatOffers.$inferSelect;

type Tx = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

export type EventRecord = typeof events.$inferSelect;
export type TournamentRecord = typeof tournaments.$inferSelect;
export type VenueJoin = {
  venueId: string | null;
  venueName: string | null;
  venueAddress: string | null;
  venueMetro: string | null;
  venueMapUrl: string | null;
  venueCoverFileId: string | null;
};

@Injectable()
export class EventStore {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async countAttendedByMemberIds(memberIds: string[]): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    for (const id of memberIds) map.set(id, 0);
    if (memberIds.length === 0) return map;
    const rows = await this.db
      .select({
        memberId: registrations.memberId,
        n: sql<number>`count(*)::int`,
      })
      .from(registrations)
      .where(
        and(
          inArray(registrations.memberId, memberIds),
          eq(registrations.status, "attended"),
        ),
      )
      .groupBy(registrations.memberId);
    for (const row of rows) {
      map.set(row.memberId, row.n);
    }
    return map;
  }

  async insertEvent(
    input: {
      type: EventRecord["type"];
      title: string;
      venueId: string;
      description: string | null;
      startAt: Date;
      cutoffAt: Date;
      capacity: number | null;
      freePlayAfter: boolean;
      coverFileId?: string | null;
      createdBy: string;
      tournament?: {
        system: TournamentRecord["system"];
        timeControl: string;
        rounds: number;
        ratingPolicy: TournamentRecord["ratingPolicy"];
      };
    },
    afterInsert?: (tx: Pick<AppDatabase, "insert">, eventId: string) => Promise<void>,
  ): Promise<{ event: EventRecord; tournament: TournamentRecord | null }> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(events)
        .values({
          id: newId(),
          type: input.type,
          title: input.title,
          venueId: input.venueId,
          coverFileId: input.coverFileId ?? null,
          description: input.description,
          startAt: input.startAt,
          cutoffAt: input.cutoffAt,
          capacity: input.capacity,
          freePlayAfter: input.freePlayAfter,
          createdBy: input.createdBy,
          status: "draft",
        })
        .returning();
      let tournament: TournamentRecord | null = null;
      if (input.tournament) {
        const [t] = await tx
          .insert(tournaments)
          .values({
            id: newId(),
            eventId: row!.id,
            system: input.tournament.system,
            timeControl: input.tournament.timeControl,
            rounds: input.tournament.rounds,
            ratingPolicy: input.tournament.ratingPolicy,
          })
          .returning();
        tournament = t!;
      }
      if (afterInsert) await afterInsert(tx, row!.id);
      return { event: row!, tournament };
    });
  }

  async findById(id: string): Promise<EventRecord | null> {
    const rows = await this.db.select().from(events).where(eq(events.id, id)).limit(1);
    return rows[0] ?? null;
  }

  async findTournament(eventId: string): Promise<TournamentRecord | null> {
    const rows = await this.db
      .select()
      .from(tournaments)
      .where(eq(tournaments.eventId, eventId))
      .limit(1);
    return rows[0] ?? null;
  }

  async findVenueBits(venueId: string | null): Promise<VenueJoin> {
    if (!venueId) {
      return {
        venueId: null,
        venueName: null,
        venueAddress: null,
        venueMetro: null,
        venueMapUrl: null,
        venueCoverFileId: null,
      };
    }
    const rows = await this.db
      .select({
        venueId: venues.id,
        venueName: venues.name,
        venueAddress: venues.address,
        venueMetro: venues.metro,
        venueMapUrl: venues.mapUrl,
        venueCoverFileId: venues.coverFileId,
      })
      .from(venues)
      .where(eq(venues.id, venueId))
      .limit(1);
    const row = rows[0];
    if (!row) {
      return {
        venueId,
        venueName: null,
        venueAddress: null,
        venueMetro: null,
        venueMapUrl: null,
        venueCoverFileId: null,
      };
    }
    return row;
  }

  async updateEvent(
    id: string,
    patch: Partial<{
      title: string;
      venueId: string;
      coverFileId: string | null;
      description: string | null;
      startAt: Date;
      cutoffAt: Date;
      capacity: number | null;
      freePlayAfter: boolean;
      status: EventStatus;
      cancelReason: string | null;
    }>,
    opts?: { fromStatuses?: EventStatus[] },
  ): Promise<EventRecord | null> {
    const conditions = [eq(events.id, id)];
    if (opts?.fromStatuses?.length) {
      conditions.push(inArray(events.status, opts.fromStatuses));
    }
    const [row] = await this.db
      .update(events)
      .set(patch)
      .where(and(...conditions))
      .returning();
    return row ?? null;
  }

  async upsertTournament(
    eventId: string,
    input: {
      system: TournamentRecord["system"];
      timeControl: string;
      rounds: number;
      ratingPolicy: TournamentRecord["ratingPolicy"];
    },
  ): Promise<TournamentRecord> {
    const existing = await this.findTournament(eventId);
    if (existing) {
      const [row] = await this.db
        .update(tournaments)
        .set({
          system: input.system,
          timeControl: input.timeControl,
          rounds: input.rounds,
          ratingPolicy: input.ratingPolicy,
        })
        .where(eq(tournaments.id, existing.id))
        .returning();
      return row!;
    }
    const [row] = await this.db
      .insert(tournaments)
      .values({
        id: newId(),
        eventId,
        system: input.system,
        timeControl: input.timeControl,
        rounds: input.rounds,
        ratingPolicy: input.ratingPolicy,
      })
      .returning();
    return row!;
  }

  async cancelWithOutbox(
    id: string,
    reason: string,
    fromStatuses: EventStatus[],
    afterUpdate?: (tx: Pick<AppDatabase, "insert">) => Promise<void>,
  ): Promise<EventRecord | null> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(events)
        .set({ status: "cancelled", cancelReason: reason })
        .where(and(eq(events.id, id), inArray(events.status, fromStatuses)))
        .returning();
      if (!row) return null;
      await tx.insert(outboxMessages).values({
        id: newId(),
        topic: "event.cancelled",
        payload: {
          eventId: row.id,
          title: row.title,
          reason: reason.trim() || null,
          idempotencyKey: `event.cancelled:${row.id}`,
        },
      });
      if (afterUpdate) await afterUpdate(tx);
      return row;
    });
  }

  async transitionStatus(
    id: string,
    status: EventStatus,
    fromStatuses: EventStatus[],
    afterUpdate?: (tx: Pick<AppDatabase, "insert">) => Promise<void>,
  ): Promise<EventRecord | null> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(events)
        .set({ status })
        .where(and(eq(events.id, id), inArray(events.status, fromStatuses)))
        .returning();
      if (!row) return null;
      if (afterUpdate) await afterUpdate(tx);
      return row;
    });
  }

  async completeWithNoShows(
    id: string,
    fromStatuses: EventStatus[],
    afterUpdate?: (
      tx: Pick<AppDatabase, "insert">,
      noShowCount: number,
    ) => Promise<void>,
  ): Promise<EventRecord | null> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(events)
        .set({ status: "completed" })
        .where(and(eq(events.id, id), inArray(events.status, fromStatuses)))
        .returning();
      if (!row) return null;
      const noShowCount = await this.markNoShows(id, tx);
      if (afterUpdate) await afterUpdate(tx, noShowCount);
      return row;
    });
  }

  async listAdmin(input: {
    status?: EventStatus;
  }): Promise<
    Array<EventRecord & VenueJoin & { tournament: TournamentRecord | null }>
  > {
    const where = input.status ? eq(events.status, input.status) : undefined;
    const rows = await this.db
      .select({
        event: events,
        venueId: venues.id,
        venueName: venues.name,
        venueAddress: venues.address,
        venueMetro: venues.metro,
        venueMapUrl: venues.mapUrl,
        venueCoverFileId: venues.coverFileId,
      })
      .from(events)
      .leftJoin(venues, eq(events.venueId, venues.id))
      .where(where)
      .orderBy(desc(events.startAt));

    return this.attachTournaments(rows);
  }

  async listMember(input: {
    tab: "upcoming" | "past";
    type?: EventRecord["type"];
    timeControlHint?: "rapid" | "blitz";
    now: Date;
    statuses: readonly EventStatus[];
  }): Promise<
    Array<EventRecord & VenueJoin & { tournament: TournamentRecord | null }>
  > {
    const conditions = [inArray(events.status, [...input.statuses])];
    if (input.tab === "upcoming") {
      // Completed never belongs in upcoming even if seed left startAt in the future.
      conditions.push(gt(events.startAt, input.now), ne(events.status, "completed"));
    } else {
      // Past: completed always, or anything already started (align with listMine).
      conditions.push(
        or(lt(events.startAt, input.now), eq(events.status, "completed"))!,
      );
    }
    if (input.type) {
      conditions.push(eq(events.type, input.type));
    }

    const rows = await this.db
      .select({
        event: events,
        venueId: venues.id,
        venueName: venues.name,
        venueAddress: venues.address,
        venueMetro: venues.metro,
        venueMapUrl: venues.mapUrl,
        venueCoverFileId: venues.coverFileId,
      })
      .from(events)
      .leftJoin(venues, eq(events.venueId, venues.id))
      .where(and(...conditions))
      .orderBy(input.tab === "upcoming" ? asc(events.startAt) : desc(events.startAt));

    let enriched = await this.attachTournaments(rows);
    if (input.timeControlHint) {
      const needle = input.timeControlHint === "rapid" ? /rap|рап/i : /blitz|блиц/i;
      enriched = enriched.filter(
        (r) =>
          r.type === "tournament" &&
          r.tournament &&
          needle.test(r.tournament.timeControl),
      );
    }
    return enriched;
  }

  /** Spec 0044: nearest published / registration_closed, startAt ASC then id, capped. */
  async findUpcomingPublished(
    now: Date,
    limit: number,
  ): Promise<Array<EventRecord & VenueJoin & { tournament: TournamentRecord | null }>> {
    if (limit <= 0) return [];
    const rows = await this.db
      .select({
        event: events,
        venueId: venues.id,
        venueName: venues.name,
        venueAddress: venues.address,
        venueMetro: venues.metro,
        venueMapUrl: venues.mapUrl,
        venueCoverFileId: venues.coverFileId,
      })
      .from(events)
      .leftJoin(venues, eq(events.venueId, venues.id))
      .where(
        and(
          inArray(events.status, ["published", "registration_closed"]),
          gt(events.startAt, now),
        ),
      )
      .orderBy(asc(events.startAt), asc(events.id))
      .limit(limit);
    if (rows.length === 0) return [];
    return this.attachTournaments(rows);
  }

  private async attachTournaments(
    rows: Array<{
      event: EventRecord;
      venueId: string | null;
      venueName: string | null;
      venueAddress: string | null;
      venueMetro: string | null;
      venueMapUrl: string | null;
      venueCoverFileId: string | null;
    }>,
  ): Promise<Array<EventRecord & VenueJoin & { tournament: TournamentRecord | null }>> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.event.id);
    const tRows = await this.db
      .select()
      .from(tournaments)
      .where(inArray(tournaments.eventId, ids));
    const byEvent = new Map(tRows.map((t) => [t.eventId, t]));
    return rows.map((r) => ({
      ...r.event,
      venueId: r.venueId ?? r.event.venueId,
      venueName: r.venueName,
      venueAddress: r.venueAddress,
      venueMetro: r.venueMetro,
      venueMapUrl: r.venueMapUrl,
      venueCoverFileId: r.venueCoverFileId,
      tournament: byEvent.get(r.event.id) ?? null,
    }));
  }

  async findIdempotentResponse(input: {
    userId: string;
    operation: string;
    key: string;
  }): Promise<unknown | null> {
    const rows = await this.db
      .select()
      .from(idempotencyKeys)
      .where(
        and(
          eq(idempotencyKeys.userId, input.userId),
          eq(idempotencyKeys.operation, input.operation),
          eq(idempotencyKeys.key, input.key),
        ),
      )
      .limit(1);
    return rows[0]?.response ?? null;
  }

  async findRegistration(
    eventId: string,
    memberId: string,
  ): Promise<RegistrationRecord | null> {
    const rows = await this.db
      .select()
      .from(registrations)
      .where(
        and(eq(registrations.eventId, eventId), eq(registrations.memberId, memberId)),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  /** Spec 0043: batch status lookup for one membership across events. */
  async findRegistrationsByEvents(
    memberId: string,
    eventIds: string[],
  ): Promise<Map<string, RegistrationRecord>> {
    const map = new Map<string, RegistrationRecord>();
    if (eventIds.length === 0) return map;
    const rows = await this.db
      .select()
      .from(registrations)
      .where(
        and(
          eq(registrations.memberId, memberId),
          inArray(registrations.eventId, eventIds),
        ),
      );
    for (const row of rows) map.set(row.eventId, row);
    return map;
  }

  /**
   * Spec 0048: current waitlisted peers per event for dense display rank.
   * Sorted for stable FIFO: ticket ASC, createdAt ASC, id ASC.
   */
  async findWaitlistedPeersByEvents(
    eventIds: string[],
  ): Promise<
    Map<string, Array<{ id: string; waitlistPosition: number | null; createdAt: Date }>>
  > {
    const map = new Map<
      string,
      Array<{ id: string; waitlistPosition: number | null; createdAt: Date }>
    >();
    if (eventIds.length === 0) return map;
    for (const id of eventIds) map.set(id, []);
    const rows = await this.db
      .select({
        id: registrations.id,
        eventId: registrations.eventId,
        waitlistPosition: registrations.waitlistPosition,
        createdAt: registrations.createdAt,
      })
      .from(registrations)
      .where(
        and(
          inArray(registrations.eventId, eventIds),
          eq(registrations.status, "waitlisted"),
        ),
      )
      .orderBy(
        asc(registrations.waitlistPosition),
        asc(registrations.createdAt),
        asc(registrations.id),
      );
    for (const row of rows) {
      const list = map.get(row.eventId) ?? [];
      list.push({
        id: row.id,
        waitlistPosition: row.waitlistPosition,
        createdAt: row.createdAt,
      });
      map.set(row.eventId, list);
    }
    return map;
  }

  /** Earliest registered/attended active members per event (AvatarStack, cap in SQL). */
  async listRegistrationPreview(
    eventIds: string[],
    perEvent: number,
  ): Promise<Map<string, Array<{ memberId: string; userId: string }>>> {
    const map = new Map<string, Array<{ memberId: string; userId: string }>>();
    if (eventIds.length === 0 || perEvent <= 0) return map;
    for (const id of eventIds) map.set(id, []);
    // One bounded LIMIT query per event (member lists are small; avoids full-table scan + JS cap).
    await Promise.all(
      eventIds.map(async (eventId) => {
        const rows = await this.db
          .select({
            memberId: registrations.memberId,
            userId: memberships.userId,
          })
          .from(registrations)
          .innerJoin(memberships, eq(memberships.id, registrations.memberId))
          .where(
            and(
              eq(registrations.eventId, eventId),
              inArray(registrations.status, ["registered", "attended"]),
              eq(memberships.status, "active"),
            ),
          )
          .orderBy(asc(registrations.createdAt), asc(registrations.id))
          .limit(perEvent);
        map.set(
          eventId,
          rows.map((r) => ({ memberId: r.memberId, userId: r.userId })),
        );
      }),
    );
    return map;
  }

  async findPendingOffer(registrationId: string): Promise<SeatOfferRecord | null> {
    const rows = await this.db
      .select()
      .from(seatOffers)
      .where(
        and(
          eq(seatOffers.registrationId, registrationId),
          eq(seatOffers.status, "pending"),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  /**
   * Spec 0049: pending seat offers for slim list/home `offerExpiresAt`.
   * Map key = registrationId.
   */
  async findPendingOffersByRegistrationIds(
    registrationIds: string[],
  ): Promise<Map<string, SeatOfferRecord>> {
    const map = new Map<string, SeatOfferRecord>();
    if (registrationIds.length === 0) return map;
    const rows = await this.db
      .select()
      .from(seatOffers)
      .where(
        and(
          inArray(seatOffers.registrationId, registrationIds),
          eq(seatOffers.status, "pending"),
        ),
      );
    for (const row of rows) map.set(row.registrationId, row);
    return map;
  }

  async registerMember(input: {
    eventId: string;
    memberId: string;
    userId: string;
    idempotencyKey: string;
    now: Date;
    afterWrite?: (
      tx: Pick<AppDatabase, "insert">,
      result: { registrationId: string; status: string },
    ) => Promise<void>;
  }): Promise<
    | { ok: true; registration: RegistrationRecord; created: boolean }
    | { ok: false; code: string }
  > {
    return this.db.transaction(async (tx) => {
      const [event] = await tx
        .select()
        .from(events)
        .where(eq(events.id, input.eventId))
        .for("update")
        .limit(1);
      if (!event) return { ok: false, code: "event_not_found" };

      const existing = await tx
        .select()
        .from(registrations)
        .where(
          and(
            eq(registrations.eventId, input.eventId),
            eq(registrations.memberId, input.memberId),
          ),
        )
        .limit(1);
      const current = existing[0];
      if (current?.status === "registered" || current?.status === "waitlisted") {
        const response = toRegResponse(current);
        await tx
          .insert(idempotencyKeys)
          .values({
            id: newId(),
            key: input.idempotencyKey,
            userId: input.userId,
            operation: "event_register",
            response,
          })
          .onConflictDoNothing({
            target: [
              idempotencyKeys.userId,
              idempotencyKeys.operation,
              idempotencyKeys.key,
            ],
          });
        return { ok: true, registration: current, created: false };
      }

      const gate = canRegister({
        eventStatus: event.status,
        cutoffAt: event.cutoffAt,
        now: input.now,
        capacity: event.capacity,
        registeredCount: event.registeredCount,
      });
      if (!gate.ok) return { ok: false, code: gate.code };

      let registration: RegistrationRecord;
      if (gate.mode === "waitlist") {
        const [{ value: maxPos }] = await tx
          .select({ value: max(registrations.waitlistPosition) })
          .from(registrations)
          .where(
            and(
              eq(registrations.eventId, input.eventId),
              eq(registrations.status, "waitlisted"),
            ),
          );
        const position = nextWaitlistPosition(maxPos ?? null);
        if (current) {
          const [updated] = await tx
            .update(registrations)
            .set({ status: "waitlisted", waitlistPosition: position })
            .where(eq(registrations.id, current.id))
            .returning();
          registration = updated!;
        } else {
          const [inserted] = await tx
            .insert(registrations)
            .values({
              id: newId(),
              eventId: input.eventId,
              memberId: input.memberId,
              status: "waitlisted",
              waitlistPosition: position,
            })
            .returning();
          registration = inserted!;
        }
        await tx.insert(outboxMessages).values({
          id: newId(),
          topic: "registration.waitlisted",
          payload: {
            eventId: input.eventId,
            membershipId: input.memberId,
            registrationId: registration.id,
            position,
            idempotencyKey: `registration.waitlisted:${registration.id}`,
          },
        });
      } else {
        if (current) {
          const [updated] = await tx
            .update(registrations)
            .set({ status: "registered", waitlistPosition: null })
            .where(eq(registrations.id, current.id))
            .returning();
          registration = updated!;
        } else {
          const [inserted] = await tx
            .insert(registrations)
            .values({
              id: newId(),
              eventId: input.eventId,
              memberId: input.memberId,
              status: "registered",
            })
            .returning();
          registration = inserted!;
        }
        await tx
          .update(events)
          .set({ registeredCount: sql`${events.registeredCount} + 1` })
          .where(eq(events.id, input.eventId));
        await tx.insert(outboxMessages).values({
          id: newId(),
          topic: "registration.created",
          payload: {
            eventId: input.eventId,
            membershipId: input.memberId,
            registrationId: registration.id,
            idempotencyKey: `registration.created:${registration.id}`,
          },
        });
      }

      const response = toRegResponse(registration);
      await tx.insert(idempotencyKeys).values({
        id: newId(),
        key: input.idempotencyKey,
        userId: input.userId,
        operation: "event_register",
        response,
      });

      if (input.afterWrite) {
        await input.afterWrite(tx, {
          registrationId: registration.id,
          status: registration.status,
        });
      }
      return { ok: true, registration, created: true };
    });
  }

  async unregisterMember(input: {
    eventId: string;
    memberId: string;
    now: Date;
    offerHours: number;
    afterWrite?: (tx: Pick<AppDatabase, "insert">) => Promise<void>;
  }): Promise<
    { ok: true; registration: RegistrationRecord } | { ok: false; code: string }
  > {
    return this.db.transaction(async (tx) => {
      const [event] = await tx
        .select()
        .from(events)
        .where(eq(events.id, input.eventId))
        .for("update")
        .limit(1);
      if (!event) return { ok: false, code: "event_not_found" };

      const [current] = await tx
        .select()
        .from(registrations)
        .where(
          and(
            eq(registrations.eventId, input.eventId),
            eq(registrations.memberId, input.memberId),
          ),
        )
        .limit(1);
      if (!current) return { ok: false, code: "registration_not_found" };

      const gate = canUnregister({
        cutoffAt: event.cutoffAt,
        now: input.now,
        status: current.status,
      });
      if (!gate.ok) return { ok: false, code: gate.code };
      if (current.status === "cancelled") {
        return { ok: true, registration: current };
      }

      const wasRegistered = current.status === "registered";
      const [updated] = await tx
        .update(registrations)
        .set({ status: "cancelled", waitlistPosition: null })
        .where(eq(registrations.id, current.id))
        .returning();

      if (wasRegistered) {
        await tx
          .update(events)
          .set({
            registeredCount: sql`greatest(${events.registeredCount} - 1, 0)`,
          })
          .where(eq(events.id, input.eventId));
        await this.offerSeats(tx, {
          eventId: input.eventId,
          cutoffAt: event.cutoffAt,
          now: input.now,
          offerHours: input.offerHours,
        });
      }

      await tx.insert(outboxMessages).values({
        id: newId(),
        topic: "registration.cancelled",
        payload: {
          eventId: input.eventId,
          membershipId: input.memberId,
          registrationId: current.id,
          idempotencyKey: `registration.cancelled:${current.id}`,
        },
      });

      if (input.afterWrite) await input.afterWrite(tx);
      return { ok: true, registration: updated! };
    });
  }

  /**
   * Spec 0081: admin seats a waitlisted member immediately when capacity allows.
   * Dense-renumbers remaining waitlist tickets; expires pending offers for this reg.
   */
  async promoteFromWaitlist(input: {
    eventId: string;
    registrationId: string;
    afterWrite?: (tx: Pick<AppDatabase, "insert">) => Promise<void>;
  }): Promise<
    { ok: true; registration: RegistrationRecord } | { ok: false; code: string }
  > {
    return this.db.transaction(async (tx) => {
      const [event] = await tx
        .select()
        .from(events)
        .where(eq(events.id, input.eventId))
        .for("update")
        .limit(1);
      if (!event) return { ok: false, code: "event_not_found" };

      const [reg] = await tx
        .select()
        .from(registrations)
        .where(
          and(
            eq(registrations.id, input.registrationId),
            eq(registrations.eventId, input.eventId),
          ),
        )
        .for("update")
        .limit(1);
      if (!reg) return { ok: false, code: "registration_not_found" };

      const pendingOnEvent = await tx
        .select({
          id: seatOffers.id,
          registrationId: seatOffers.registrationId,
        })
        .from(seatOffers)
        .innerJoin(registrations, eq(registrations.id, seatOffers.registrationId))
        .where(
          and(
            eq(registrations.eventId, input.eventId),
            eq(seatOffers.status, "pending"),
          ),
        );
      const reservedOfferCount = pendingOnEvent.filter(
        (o) => o.registrationId !== reg.id,
      ).length;

      const gate = canPromoteFromWaitlist({
        registrationStatus: reg.status,
        eventStatus: event.status,
        capacity: event.capacity,
        registeredCount: event.registeredCount,
        reservedOfferCount,
      });
      if (!gate.ok) return { ok: false, code: gate.code };

      const ownPending = pendingOnEvent.filter((o) => o.registrationId === reg.id);
      for (const offer of ownPending) {
        await tx
          .update(seatOffers)
          .set({ status: "expired" })
          .where(eq(seatOffers.id, offer.id));
      }

      const [updated] = await tx
        .update(registrations)
        .set({ status: "registered", waitlistPosition: null })
        .where(eq(registrations.id, reg.id))
        .returning();

      await tx
        .update(events)
        .set({ registeredCount: sql`${events.registeredCount} + 1` })
        .where(eq(events.id, input.eventId));

      // Two-phase dense renumber so unique (event_id, waitlist_position) never
      // collides with offered rows that still hold a ticket, or with peer swaps.
      const peers = await tx
        .select({
          id: registrations.id,
          waitlistPosition: registrations.waitlistPosition,
          createdAt: registrations.createdAt,
        })
        .from(registrations)
        .where(
          and(
            eq(registrations.eventId, input.eventId),
            eq(registrations.status, "waitlisted"),
          ),
        )
        .orderBy(asc(registrations.waitlistPosition), asc(registrations.createdAt));
      const offset = 1_000_000;
      for (let i = 0; i < peers.length; i++) {
        await tx
          .update(registrations)
          .set({ waitlistPosition: offset + i })
          .where(eq(registrations.id, peers[i]!.id));
      }
      for (let i = 0; i < peers.length; i++) {
        const dense = denseWaitlistRank(peers[i]!.id, peers);
        if (dense !== null) {
          await tx
            .update(registrations)
            .set({ waitlistPosition: dense })
            .where(eq(registrations.id, peers[i]!.id));
        }
      }

      await tx.insert(outboxMessages).values({
        id: newId(),
        topic: "registration.created",
        payload: {
          eventId: input.eventId,
          membershipId: reg.memberId,
          registrationId: reg.id,
          idempotencyKey: `registration.promoted:${reg.id}`,
        },
      });

      if (input.afterWrite) await input.afterWrite(tx);
      return { ok: true, registration: updated! };
    });
  }

  async acceptOffer(input: {
    eventId: string;
    offerId: string;
    memberId: string;
    now: Date;
    afterWrite?: (tx: Pick<AppDatabase, "insert">) => Promise<void>;
  }): Promise<
    { ok: true; registration: RegistrationRecord } | { ok: false; code: string }
  > {
    return this.db.transaction(async (tx) => {
      const [event] = await tx
        .select()
        .from(events)
        .where(eq(events.id, input.eventId))
        .for("update")
        .limit(1);
      if (!event) return { ok: false, code: "event_not_found" };

      const [offer] = await tx
        .select()
        .from(seatOffers)
        .where(eq(seatOffers.id, input.offerId))
        .for("update")
        .limit(1);
      if (!offer) return { ok: false, code: "offer_not_found" };

      const [reg] = await tx
        .select()
        .from(registrations)
        .where(eq(registrations.id, offer.registrationId))
        .limit(1);
      if (!reg || reg.memberId !== input.memberId || reg.eventId !== input.eventId) {
        return { ok: false, code: "offer_forbidden" };
      }

      const gate = canAcceptOffer({
        offerStatus: offer.status,
        registrationStatus: reg.status,
        expiresAt: offer.expiresAt,
        now: input.now,
        capacity: event.capacity,
        registeredCount: event.registeredCount,
      });
      if (!gate.ok) return { ok: false, code: gate.code };

      await tx
        .update(seatOffers)
        .set({ status: "accepted" })
        .where(eq(seatOffers.id, offer.id));

      const [updated] = await tx
        .update(registrations)
        .set({ status: "registered", waitlistPosition: null })
        .where(eq(registrations.id, reg.id))
        .returning();

      await tx
        .update(events)
        .set({ registeredCount: sql`${events.registeredCount} + 1` })
        .where(eq(events.id, input.eventId));

      // Expire sibling pending offers for this event (broadcast losers).
      const siblings = await tx
        .select({
          offer: seatOffers,
          registration: registrations,
        })
        .from(seatOffers)
        .innerJoin(registrations, eq(seatOffers.registrationId, registrations.id))
        .where(
          and(
            eq(registrations.eventId, input.eventId),
            eq(seatOffers.status, "pending"),
          ),
        );
      for (const row of siblings) {
        await tx
          .update(seatOffers)
          .set({ status: "expired" })
          .where(eq(seatOffers.id, row.offer.id));
        await tx
          .update(registrations)
          .set({ status: "offer_expired", waitlistPosition: null })
          .where(eq(registrations.id, row.registration.id));
      }

      await tx.insert(outboxMessages).values({
        id: newId(),
        topic: "registration.created",
        payload: {
          eventId: input.eventId,
          membershipId: input.memberId,
          registrationId: reg.id,
          idempotencyKey: `registration.created:${reg.id}:offer`,
        },
      });

      if (input.afterWrite) await input.afterWrite(tx);
      return { ok: true, registration: updated! };
    });
  }

  async declineOffer(input: {
    eventId: string;
    offerId: string;
    memberId: string;
    now: Date;
    offerHours: number;
    afterWrite?: (tx: Pick<AppDatabase, "insert">) => Promise<void>;
  }): Promise<
    { ok: true; registration: RegistrationRecord } | { ok: false; code: string }
  > {
    return this.db.transaction(async (tx) => {
      const [event] = await tx
        .select()
        .from(events)
        .where(eq(events.id, input.eventId))
        .for("update")
        .limit(1);
      if (!event) return { ok: false, code: "event_not_found" };

      const [offer] = await tx
        .select()
        .from(seatOffers)
        .where(eq(seatOffers.id, input.offerId))
        .for("update")
        .limit(1);
      if (!offer || offer.status !== "pending") {
        return { ok: false, code: "offer_not_pending" };
      }

      const [reg] = await tx
        .select()
        .from(registrations)
        .where(eq(registrations.id, offer.registrationId))
        .limit(1);
      if (!reg || reg.memberId !== input.memberId || reg.eventId !== input.eventId) {
        return { ok: false, code: "offer_forbidden" };
      }

      await tx
        .update(seatOffers)
        .set({ status: "cancelled" })
        .where(eq(seatOffers.id, offer.id));
      const [updated] = await tx
        .update(registrations)
        .set({ status: "cancelled", waitlistPosition: null })
        .where(eq(registrations.id, reg.id))
        .returning();

      await this.offerSeats(tx, {
        eventId: input.eventId,
        cutoffAt: event.cutoffAt,
        now: input.now,
        offerHours: input.offerHours,
      });

      if (input.afterWrite) await input.afterWrite(tx);
      return { ok: true, registration: updated! };
    });
  }

  async listMyRegistrations(input: {
    memberId: string;
    tab: "upcoming" | "waitlist" | "past";
    now: Date;
  }): Promise<
    Array<{
      event: EventRecord;
      venue: VenueJoin;
      tournament: TournamentRecord | null;
      registration: RegistrationRecord;
    }>
  > {
    const conditions = [eq(registrations.memberId, input.memberId)];
    if (input.tab === "upcoming") {
      conditions.push(
        inArray(registrations.status, ["registered", "offered"]),
        gt(events.startAt, input.now),
      );
    } else if (input.tab === "waitlist") {
      conditions.push(eq(registrations.status, "waitlisted"));
    } else {
      conditions.push(
        or(lt(events.startAt, input.now), eq(events.status, "completed"))!,
        inArray(registrations.status, [
          "attended",
          "no_show",
          "registered",
          "cancelled",
          "offer_expired",
        ]),
      );
    }

    const rows = await this.db
      .select({
        event: events,
        venueId: venues.id,
        venueName: venues.name,
        venueAddress: venues.address,
        venueMetro: venues.metro,
        venueMapUrl: venues.mapUrl,
        venueCoverFileId: venues.coverFileId,
        registration: registrations,
      })
      .from(registrations)
      .innerJoin(events, eq(registrations.eventId, events.id))
      .leftJoin(venues, eq(events.venueId, venues.id))
      .where(and(...conditions))
      .orderBy(input.tab === "past" ? desc(events.startAt) : asc(events.startAt));

    const enriched = await this.attachTournaments(
      rows.map((r) => ({
        event: r.event,
        venueId: r.venueId,
        venueName: r.venueName,
        venueAddress: r.venueAddress,
        venueMetro: r.venueMetro,
        venueMapUrl: r.venueMapUrl,
        venueCoverFileId: r.venueCoverFileId,
      })),
    );
    return enriched.map((ev, i) => ({
      event: ev,
      venue: {
        venueId: ev.venueId,
        venueName: ev.venueName,
        venueAddress: ev.venueAddress,
        venueMetro: ev.venueMetro,
        venueMapUrl: ev.venueMapUrl,
        venueCoverFileId: ev.venueCoverFileId,
      },
      tournament: ev.tournament,
      registration: rows[i]!.registration,
    }));
  }

  async listParticipants(eventId: string): Promise<
    Array<{
      registration: RegistrationRecord;
      membershipNumber: string;
      userId: string;
    }>
  > {
    const rows = await this.db
      .select({
        registration: registrations,
        membershipNumber: memberships.number,
        userId: memberships.userId,
      })
      .from(registrations)
      .innerJoin(memberships, eq(registrations.memberId, memberships.id))
      .where(
        and(
          eq(registrations.eventId, eventId),
          inArray(registrations.status, [
            "registered",
            "waitlisted",
            "offered",
            "attended",
            "no_show",
          ]),
        ),
      )
      .orderBy(asc(registrations.createdAt));
    return rows;
  }

  async listNotifyRecipients(
    eventId: string,
  ): Promise<Array<{ membershipId: string; userId: string }>> {
    const rows = await this.db
      .select({
        membershipId: memberships.id,
        userId: memberships.userId,
      })
      .from(registrations)
      .innerJoin(memberships, eq(registrations.memberId, memberships.id))
      .where(
        and(
          eq(registrations.eventId, eventId),
          inArray(registrations.status, [
            "registered",
            "offered",
            "waitlisted",
            "attended",
          ]),
        ),
      );
    return rows;
  }

  async listReminderDue(input: {
    now: Date;
    hoursBefore: number;
    skewMinutes: number;
  }): Promise<
    Array<{
      eventId: string;
      title: string;
      startAt: Date;
      membershipId: string;
      userId: string;
    }>
  > {
    const target = new Date(input.now.getTime() + input.hoursBefore * 3600_000);
    const skewMs = input.skewMinutes * 60_000;
    const from = new Date(target.getTime() - skewMs);
    const to = new Date(target.getTime() + skewMs);

    const rows = await this.db
      .select({
        eventId: events.id,
        title: events.title,
        startAt: events.startAt,
        membershipId: memberships.id,
        userId: memberships.userId,
      })
      .from(events)
      .innerJoin(registrations, eq(registrations.eventId, events.id))
      .innerJoin(memberships, eq(registrations.memberId, memberships.id))
      .where(
        and(
          inArray(events.status, ["published", "registration_closed"]),
          gte(events.startAt, from),
          lte(events.startAt, to),
          inArray(registrations.status, ["registered", "offered"]),
        ),
      );
    return rows;
  }

  async insertOutbox(topic: string, payload: Record<string, unknown>): Promise<void> {
    await this.db.insert(outboxMessages).values({
      id: newId(),
      topic,
      payload,
    });
  }

  /**
   * Claim idempotency for club-wide event announce; insert outbox only on first claim.
   * Returns whether a new outbox row was created.
   */
  async claimEventAnnounce(input: {
    eventId: string;
    actorId: string;
    idempotencyKey: string;
    payload: Record<string, unknown>;
    afterWrite?: (tx: Pick<AppDatabase, "insert">) => Promise<void>;
  }): Promise<{ created: boolean; outboxId: string }> {
    const outboxId = newId();
    return this.db.transaction(async (tx) => {
      const claimed = await tx
        .insert(idempotencyKeys)
        .values({
          id: newId(),
          key: input.idempotencyKey,
          userId: input.actorId,
          operation: "event_announce",
          response: { outboxId, eventId: input.eventId },
        })
        .onConflictDoNothing({
          target: [
            idempotencyKeys.userId,
            idempotencyKeys.operation,
            idempotencyKeys.key,
          ],
        })
        .returning({ id: idempotencyKeys.id });

      if (claimed.length === 0) {
        const existing = await tx
          .select({ response: idempotencyKeys.response })
          .from(idempotencyKeys)
          .where(
            and(
              eq(idempotencyKeys.userId, input.actorId),
              eq(idempotencyKeys.operation, "event_announce"),
              eq(idempotencyKeys.key, input.idempotencyKey),
            ),
          )
          .limit(1);
        const prev = existing[0]?.response as { outboxId?: string } | undefined;
        return { created: false, outboxId: prev?.outboxId ?? outboxId };
      }

      await tx.insert(outboxMessages).values({
        id: outboxId,
        topic: "event.announce",
        payload: {
          ...input.payload,
          idempotencyKey: `event.announce:${outboxId}`,
        },
      });
      if (input.afterWrite) await input.afterWrite(tx);
      return { created: true, outboxId };
    });
  }

  async findRegistrationById(
    registrationId: string,
  ): Promise<RegistrationRecord | null> {
    const rows = await this.db
      .select()
      .from(registrations)
      .where(eq(registrations.id, registrationId))
      .limit(1);
    return rows[0] ?? null;
  }

  async checkIn(input: {
    eventId: string;
    registrationId?: string;
    memberId?: string;
    now: Date;
    afterWrite?: (
      tx: Pick<AppDatabase, "insert">,
      reg: RegistrationRecord,
    ) => Promise<void>;
  }): Promise<
    { ok: true; registration: RegistrationRecord } | { ok: false; code: string }
  > {
    return this.db.transaction(async (tx) => {
      const [event] = await tx
        .select()
        .from(events)
        .where(eq(events.id, input.eventId))
        .for("update")
        .limit(1);
      if (!event) return { ok: false, code: "event_not_found" };

      let current: RegistrationRecord | undefined;
      if (input.registrationId) {
        const [row] = await tx
          .select()
          .from(registrations)
          .where(eq(registrations.id, input.registrationId))
          .for("update")
          .limit(1);
        current = row;
      } else if (input.memberId) {
        const [row] = await tx
          .select()
          .from(registrations)
          .where(
            and(
              eq(registrations.eventId, input.eventId),
              eq(registrations.memberId, input.memberId),
            ),
          )
          .for("update")
          .limit(1);
        current = row;
      }
      if (!current || current.eventId !== input.eventId) {
        return { ok: false, code: "registration_not_found" };
      }

      const gate = canCheckIn(current.status as Parameters<typeof canCheckIn>[0]);
      if (!gate.ok) return { ok: false, code: gate.code };

      if (current.status === "attended") {
        return { ok: true, registration: current };
      }

      const [updated] = await tx
        .update(registrations)
        .set({ status: "attended", checkedInAt: input.now })
        .where(eq(registrations.id, current.id))
        .returning();

      if (input.afterWrite) await input.afterWrite(tx, updated!);
      return { ok: true, registration: updated! };
    });
  }

  async onsiteRegisterAndCheckIn(input: {
    eventId: string;
    memberId: string;
    now: Date;
    afterWrite?: (
      tx: Pick<AppDatabase, "insert">,
      reg: RegistrationRecord,
      created: boolean,
    ) => Promise<void>;
  }): Promise<
    { ok: true; registration: RegistrationRecord } | { ok: false; code: string }
  > {
    return this.db.transaction(async (tx) => {
      const [event] = await tx
        .select()
        .from(events)
        .where(eq(events.id, input.eventId))
        .for("update")
        .limit(1);
      if (!event) return { ok: false, code: "event_not_found" };

      const [existing] = await tx
        .select()
        .from(registrations)
        .where(
          and(
            eq(registrations.eventId, input.eventId),
            eq(registrations.memberId, input.memberId),
          ),
        )
        .for("update")
        .limit(1);

      let registration = existing;
      let created = false;

      if (!registration) {
        const gate = canOnsiteRegister({
          eventStatus: event.status,
          capacity: event.capacity,
          registeredCount: event.registeredCount,
        });
        if (!gate.ok) return { ok: false, code: gate.code };
        const [inserted] = await tx
          .insert(registrations)
          .values({
            id: newId(),
            eventId: input.eventId,
            memberId: input.memberId,
            status: "registered",
          })
          .returning();
        registration = inserted!;
        created = true;
        await tx
          .update(events)
          .set({ registeredCount: sql`${events.registeredCount} + 1` })
          .where(eq(events.id, input.eventId));
      } else if (
        registration.status !== "registered" &&
        registration.status !== "attended"
      ) {
        return { ok: false, code: "checkin_not_registered" };
      }

      if (registration.status === "attended") {
        if (input.afterWrite) {
          await input.afterWrite(tx, registration, created);
        }
        return { ok: true, registration };
      }

      const [updated] = await tx
        .update(registrations)
        .set({ status: "attended", checkedInAt: input.now })
        .where(eq(registrations.id, registration.id))
        .returning();

      if (input.afterWrite) await input.afterWrite(tx, updated!, created);
      return { ok: true, registration: updated! };
    });
  }

  /**
   * Cancel open upcoming registrations for a membership (suspend/terminate).
   * Does not offer waitlist seats (member left the club).
   */
  async cancelUpcomingForMember(input: {
    membershipId: string;
    now: Date;
  }): Promise<number> {
    const open = await this.db
      .select({
        registration: registrations,
        event: events,
      })
      .from(registrations)
      .innerJoin(events, eq(events.id, registrations.eventId))
      .where(
        and(
          eq(registrations.memberId, input.membershipId),
          inArray(registrations.status, ["registered", "waitlisted", "offered"]),
          gt(events.startAt, input.now),
          inArray(events.status, ["published", "draft"]),
        ),
      );

    let cancelled = 0;
    for (const row of open) {
      await this.db.transaction(async (tx) => {
        const wasRegistered = row.registration.status === "registered";
        await tx
          .update(registrations)
          .set({ status: "cancelled", waitlistPosition: null })
          .where(eq(registrations.id, row.registration.id));
        if (wasRegistered) {
          await tx
            .update(events)
            .set({
              registeredCount: sql`greatest(${events.registeredCount} - 1, 0)`,
            })
            .where(eq(events.id, row.event.id));
        }
        await tx
          .update(seatOffers)
          .set({ status: "cancelled" })
          .where(
            and(
              eq(seatOffers.registrationId, row.registration.id),
              eq(seatOffers.status, "pending"),
            ),
          );
      });
      cancelled += 1;
    }
    return cancelled;
  }

  async markNoShows(eventId: string, tx: Tx): Promise<number> {
    const result = await tx
      .update(registrations)
      .set({ status: "no_show" })
      .where(
        and(eq(registrations.eventId, eventId), eq(registrations.status, "registered")),
      )
      .returning({ id: registrations.id });
    return result.length;
  }

  /** Expire pending offers and advance the queue. Returns number processed. */
  async expireOffers(now: Date, offerHours: number): Promise<number> {
    const expired = await this.db
      .select({
        offer: seatOffers,
        registration: registrations,
        event: events,
      })
      .from(seatOffers)
      .innerJoin(registrations, eq(seatOffers.registrationId, registrations.id))
      .innerJoin(events, eq(registrations.eventId, events.id))
      .where(and(eq(seatOffers.status, "pending"), lt(seatOffers.expiresAt, now)))
      .limit(50);

    let n = 0;
    for (const row of expired) {
      await this.db.transaction(async (tx) => {
        const [offer] = await tx
          .select()
          .from(seatOffers)
          .where(eq(seatOffers.id, row.offer.id))
          .for("update")
          .limit(1);
        if (!offer || offer.status !== "pending") return;

        await tx
          .update(seatOffers)
          .set({ status: "expired" })
          .where(eq(seatOffers.id, offer.id));
        await tx
          .update(registrations)
          .set({ status: "offer_expired", waitlistPosition: null })
          .where(eq(registrations.id, row.registration.id));

        await this.offerSeats(tx, {
          eventId: row.event.id,
          cutoffAt: row.event.cutoffAt,
          now,
          offerHours,
        });
      });
      n += 1;
    }
    return n;
  }

  private async offerSeats(
    tx: Tx,
    input: {
      eventId: string;
      cutoffAt: Date;
      now: Date;
      offerHours: number;
    },
  ): Promise<void> {
    const expiresAt = offerExpiresAt({
      now: input.now,
      cutoffAt: input.cutoffAt,
      offerHours: input.offerHours,
    });
    if (!(expiresAt.getTime() > input.now.getTime())) return;

    const pendingExists = await tx
      .select({ id: seatOffers.id })
      .from(seatOffers)
      .innerJoin(registrations, eq(seatOffers.registrationId, registrations.id))
      .where(
        and(eq(registrations.eventId, input.eventId), eq(seatOffers.status, "pending")),
      )
      .limit(1);
    if (pendingExists.length > 0 && !shouldBroadcastOffers(input)) {
      return;
    }

    const waitlisted = await tx
      .select()
      .from(registrations)
      .where(
        and(
          eq(registrations.eventId, input.eventId),
          eq(registrations.status, "waitlisted"),
        ),
      )
      .orderBy(asc(registrations.waitlistPosition), asc(registrations.createdAt));

    if (waitlisted.length === 0) return;

    const targets = shouldBroadcastOffers(input) ? waitlisted : [waitlisted[0]!];

    for (const reg of targets) {
      await tx
        .update(registrations)
        .set({ status: "offered" })
        .where(eq(registrations.id, reg.id));
      const [offer] = await tx
        .insert(seatOffers)
        .values({
          id: newId(),
          registrationId: reg.id,
          offeredAt: input.now,
          expiresAt,
          status: "pending",
        })
        .returning();
      await tx.insert(outboxMessages).values({
        id: newId(),
        topic: "seat_offer.created",
        payload: {
          eventId: input.eventId,
          registrationId: reg.id,
          offerId: offer!.id,
          expiresAt: expiresAt.toISOString(),
          idempotencyKey: `seat_offer.created:${offer!.id}`,
        },
      });
    }
  }

  private upcomingWhere(now: Date, eventIds: string[] | null) {
    const conds = [
      inArray(events.status, ["published", "registration_closed"]),
      gte(events.startAt, now),
    ];
    if (eventIds !== null) {
      if (eventIds.length === 0) return null;
      conds.push(inArray(events.id, eventIds));
    }
    return and(...conds);
  }

  async countUpcomingDashboard(
    now: Date,
    eventIds: string[] | null = null,
  ): Promise<number> {
    const where = this.upcomingWhere(now, eventIds);
    if (where === null) return 0;
    const rows = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(events)
      .where(where);
    return rows[0]?.n ?? 0;
  }

  async countOpenRegistrationsUpcoming(
    now: Date,
    eventIds: string[] | null = null,
  ): Promise<number> {
    const where = this.upcomingWhere(now, eventIds);
    if (where === null) return 0;
    const rows = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(registrations)
      .innerJoin(events, eq(registrations.eventId, events.id))
      .where(and(where, inArray(registrations.status, ["registered", "offered"])));
    return rows[0]?.n ?? 0;
  }

  async listUpcomingDashboard(
    now: Date,
    eventIds: string[] | null,
    limit: number,
  ): Promise<
    Array<{
      id: string;
      title: string;
      startAt: Date;
      capacity: number | null;
      registeredCount: number;
    }>
  > {
    const where = this.upcomingWhere(now, eventIds);
    if (where === null) return [];
    const rows = await this.db
      .select({
        id: events.id,
        title: events.title,
        startAt: events.startAt,
        capacity: events.capacity,
      })
      .from(events)
      .where(where)
      .orderBy(asc(events.startAt), asc(events.id))
      .limit(limit);
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const counts = await this.db
      .select({
        eventId: registrations.eventId,
        n: sql<number>`count(*)::int`,
      })
      .from(registrations)
      .where(
        and(
          inArray(registrations.eventId, ids),
          inArray(registrations.status, ["registered", "offered"]),
        ),
      )
      .groupBy(registrations.eventId);
    const byId = new Map(counts.map((c) => [c.eventId, c.n]));
    return rows.map((r) => ({
      ...r,
      registeredCount: byId.get(r.id) ?? 0,
    }));
  }
}

function toRegResponse(reg: RegistrationRecord) {
  return {
    id: reg.id,
    eventId: reg.eventId,
    status: reg.status,
    waitlistPosition: reg.waitlistPosition,
    createdAt: reg.createdAt.toISOString(),
  };
}
