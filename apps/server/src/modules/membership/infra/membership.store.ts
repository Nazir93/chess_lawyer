import { Inject, Injectable } from "@nestjs/common";
import { and, asc, desc, eq, gt, sql } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { formatMembershipNumber } from "../../../db/membership-number.js";
import { outboxMessages } from "../../../db/schema/infra.js";
import { memberships } from "../../../db/schema/membership.js";
import { newId } from "../../../db/uuid.js";

export type MembershipRecord = typeof memberships.$inferSelect;

type Tx = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

@Injectable()
export class MembershipStore {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async findByUserId(userId: string, executor: Tx | AppDatabase = this.db) {
    const rows = await executor
      .select()
      .from(memberships)
      .where(eq(memberships.userId, userId))
      .limit(1);
    return rows[0] ?? null;
  }

  async findById(id: string) {
    const rows = await this.db
      .select()
      .from(memberships)
      .where(eq(memberships.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  async findByNumber(number: string) {
    const rows = await this.db
      .select()
      .from(memberships)
      .where(eq(memberships.number, number.trim()))
      .limit(1);
    return rows[0] ?? null;
  }

  async insertGrant(
    input: {
      userId: string;
      prefix: string;
      pad: number;
    },
    tx: Tx,
  ): Promise<MembershipRecord> {
    const result = await tx.execute(
      sql`select nextval('membership_number_seq')::bigint as nextval`,
    );
    const pgResult = result as unknown as {
      rows?: Array<{ nextval: string | number }>;
    };
    const seq = Number(pgResult.rows?.[0]?.nextval);
    if (!Number.isFinite(seq) || seq < 1) {
      throw new Error("membership_number_seq nextval failed");
    }
    const number = formatMembershipNumber(seq, input.prefix, input.pad);
    const today = new Date().toISOString().slice(0, 10);
    const now = new Date();
    const inserted = await tx
      .insert(memberships)
      .values({
        id: newId(),
        userId: input.userId,
        number,
        type: "regular",
        honorary: false,
        startDate: today,
        endDate: null,
        status: "active",
        statusChangedAt: now,
        createdAt: now,
      })
      .returning();
    const row = inserted[0];
    if (!row) throw new Error("membership insert returned no row");
    await tx.insert(outboxMessages).values({
      id: newId(),
      topic: "membership.granted",
      payload: { membershipId: row.id, userId: input.userId },
    });
    return row;
  }

  async listAllOrderedByNumber(): Promise<MembershipRecord[]> {
    return this.db.select().from(memberships).orderBy(asc(memberships.number));
  }

  async countByStatus(status: MembershipRecord["status"]): Promise<number> {
    const rows = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(memberships)
      .where(eq(memberships.status, status));
    return rows[0]?.n ?? 0;
  }

  /** Active user ids in stable ascending order for fan-out (spec 0029). */
  async listActiveUserIds(input: {
    cursorUserId?: string | null;
    limit: number;
  }): Promise<string[]> {
    const conditions = [eq(memberships.status, "active")];
    if (input.cursorUserId) {
      conditions.push(gt(memberships.userId, input.cursorUserId));
    }
    const rows = await this.db
      .select({ userId: memberships.userId })
      .from(memberships)
      .where(and(...conditions))
      .orderBy(asc(memberships.userId))
      .limit(input.limit);
    return rows.map((r) => r.userId);
  }

  async listAdmin(input: {
    status?: MembershipRecord["status"];
    limit: number;
    cursorStartDate?: string | null;
    cursorId?: string;
  }): Promise<MembershipRecord[]> {
    const conditions = [];
    if (input.status) {
      conditions.push(eq(memberships.status, input.status));
    }
    if (input.cursorId && input.cursorStartDate) {
      conditions.push(
        sql`(${memberships.startDate}, ${memberships.id}) < (${input.cursorStartDate}::date, ${input.cursorId}::uuid)`,
      );
    }
    const where =
      conditions.length === 0
        ? undefined
        : conditions.length === 1
          ? conditions[0]
          : and(...conditions);

    return this.db
      .select()
      .from(memberships)
      .where(where)
      .orderBy(desc(memberships.startDate), desc(memberships.id))
      .limit(input.limit);
  }

  async updateAdminNote(
    id: string,
    adminNote: string | null,
  ): Promise<MembershipRecord | null> {
    const [row] = await this.db
      .update(memberships)
      .set({ adminNote })
      .where(eq(memberships.id, id))
      .returning();
    return row ?? null;
  }

  async updateStatus(
    input: {
      id: string;
      status: MembershipRecord["status"];
      endDate: string | null;
      outbox: {
        topic: string;
        payload: Record<string, unknown>;
      };
    },
    tx: Tx,
  ): Promise<MembershipRecord | null> {
    const [row] = await tx
      .update(memberships)
      .set({
        status: input.status,
        endDate: input.endDate,
        statusChangedAt: new Date(),
      })
      .where(eq(memberships.id, input.id))
      .returning();
    if (!row) return null;
    await tx.insert(outboxMessages).values({
      id: newId(),
      topic: input.outbox.topic,
      payload: input.outbox.payload,
    });
    return row;
  }
}
