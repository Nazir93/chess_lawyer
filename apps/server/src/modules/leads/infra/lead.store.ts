import { Inject, Injectable } from "@nestjs/common";
import { and, asc, desc, eq, lt, sql } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { privacyDocuments } from "../../../db/schema/content.js";
import { outboxMessages } from "../../../db/schema/infra.js";
import { leads } from "../../../db/schema/leads.js";
import { newId } from "../../../db/uuid.js";
import type { ContactKind } from "../domain/contact.js";
import type { LeadStatus } from "../domain/lead-status.js";

export type LeadRecord = typeof leads.$inferSelect;

type Tx = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

@Injectable()
export class LeadStore {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async latestLeadConsentVersion(): Promise<string | null> {
    const rows = await this.db
      .select()
      .from(privacyDocuments)
      .where(eq(privacyDocuments.document, "lead_consent"))
      .orderBy(desc(privacyDocuments.version))
      .limit(1);
    return rows[0]?.version ?? null;
  }

  async findById(id: string): Promise<LeadRecord | null> {
    const rows = await this.db.select().from(leads).where(eq(leads.id, id)).limit(1);
    return rows[0] ?? null;
  }

  async findByContactHash(hash: string): Promise<LeadRecord | null> {
    const rows = await this.db
      .select()
      .from(leads)
      .where(eq(leads.contactHash, hash))
      .limit(1);
    return rows[0] ?? null;
  }

  async countByStatus(status: LeadStatus): Promise<number> {
    const rows = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(leads)
      .where(eq(leads.status, status));
    return rows[0]?.n ?? 0;
  }

  /** Oldest first for dashboard queue (spec 0028 AC-2). */
  async listNewOldest(limit: number): Promise<LeadRecord[]> {
    return this.db
      .select()
      .from(leads)
      .where(eq(leads.status, "new"))
      .orderBy(asc(leads.createdAt), asc(leads.id))
      .limit(limit);
  }

  async list(input: {
    status?: LeadStatus;
    cursor?: string;
    limit?: number;
  }): Promise<{ items: LeadRecord[]; nextCursor: string | null }> {
    const limit = input.limit ?? 20;
    const conds = [];
    if (input.status) conds.push(eq(leads.status, input.status));
    if (input.cursor) {
      const [ts, id] = input.cursor.split("|");
      if (ts && id) {
        conds.push(
          sql`(${leads.createdAt}, ${leads.id}) < (${new Date(ts)}::timestamptz, ${id}::uuid)`,
        );
      }
    }
    const rows = await this.db
      .select()
      .from(leads)
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(leads.createdAt), desc(leads.id))
      .limit(limit + 1);
    const slice = rows.slice(0, limit);
    const next =
      rows.length > limit
        ? `${slice[slice.length - 1]!.createdAt.toISOString()}|${slice[slice.length - 1]!.id}`
        : null;
    return { items: slice, nextCursor: next };
  }

  async insertNew(input: {
    name: string;
    contactKind: ContactKind;
    contactValue: string;
    contactHash: string;
    practiceArea: string | null;
    chessLevel: string | null;
    comment: string | null;
    consentVersion: string;
    utm: Record<string, unknown>;
  }): Promise<LeadRecord> {
    return this.db.transaction(async (tx) => {
      const id = newId();
      const [row] = await tx
        .insert(leads)
        .values({
          id,
          name: input.name,
          contactKind: input.contactKind,
          contactValue: input.contactValue,
          contactHash: input.contactHash,
          practiceArea: input.practiceArea,
          chessLevel: input.chessLevel,
          comment: input.comment,
          consentVersion: input.consentVersion,
          source: "site_form",
          utm: input.utm,
          status: "new",
        })
        .returning();
      await tx.insert(outboxMessages).values({
        id: newId(),
        topic: "lead.created",
        payload: { leadId: id, idempotencyKey: `lead.created:${id}` },
      });
      return row!;
    });
  }

  async upsertByHash(input: {
    existing: LeadRecord;
    name: string;
    contactKind: ContactKind;
    contactValue: string;
    practiceArea: string | null;
    chessLevel: string | null;
    comment: string | null;
    consentVersion: string;
    utm: Record<string, unknown>;
  }): Promise<LeadRecord> {
    const reactivate =
      input.existing.status === "new" || input.existing.status === "contacted";
    const [row] = await this.db
      .update(leads)
      .set({
        name: input.name,
        contactKind: input.contactKind,
        contactValue: input.contactValue,
        practiceArea: input.practiceArea,
        chessLevel: input.chessLevel,
        comment: input.comment,
        consentVersion: input.consentVersion,
        utm: input.utm,
        ...(reactivate ? { status: "new" as const, statusChangedAt: new Date() } : {}),
      })
      .where(eq(leads.id, input.existing.id))
      .returning();
    return row!;
  }

  async updateStatus(input: {
    id: string;
    status?: LeadStatus;
    adminNote?: string | null;
    inviteId?: string | null;
  }): Promise<LeadRecord | null> {
    const patch: Partial<typeof leads.$inferInsert> = {};
    if (input.status !== undefined) {
      patch.status = input.status;
      patch.statusChangedAt = new Date();
    }
    if (input.adminNote !== undefined) patch.adminNote = input.adminNote;
    if (input.inviteId !== undefined) patch.inviteId = input.inviteId;
    if (Object.keys(patch).length === 0) {
      return this.findById(input.id);
    }
    const [row] = await this.db
      .update(leads)
      .set(patch)
      .where(eq(leads.id, input.id))
      .returning();
    return row ?? null;
  }

  async deleteByInviteId(inviteId: string): Promise<number> {
    const result = await this.db
      .delete(leads)
      .where(eq(leads.inviteId, inviteId))
      .returning({ id: leads.id });
    return result.length;
  }

  async purgeOlderThan(cutoff: Date): Promise<number> {
    const result = await this.db
      .delete(leads)
      .where(lt(leads.statusChangedAt, cutoff))
      .returning({ id: leads.id });
    return result.length;
  }

  async withTx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.db.transaction(fn);
  }
}
