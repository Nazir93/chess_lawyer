import { Inject, Injectable } from "@nestjs/common";
import { and, asc, desc, eq, inArray, isNotNull, lt, ne, sql } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { applicationMessages, applications } from "../../../db/schema/applications.js";
import { outboxMessages } from "../../../db/schema/infra.js";
import { newId } from "../../../db/uuid.js";
import type { ApplicationStatus } from "../domain/application-status.js";

export type ApplicationRecord = typeof applications.$inferSelect;
export type MessageRecord = typeof applicationMessages.$inferSelect;

type Tx = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

export type OutboxTopic =
  | "application.submitted"
  | "application.needs_info"
  | "application.approved"
  | "application.rejected"
  | "application.withdrawn";

@Injectable()
export class ApplicationStore {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async findLatestByUser(userId: string): Promise<ApplicationRecord | null> {
    const rows = await this.db
      .select()
      .from(applications)
      .where(eq(applications.userId, userId))
      .orderBy(desc(applications.updatedAt), desc(applications.id))
      .limit(1);
    return rows[0] ?? null;
  }

  async findById(id: string): Promise<ApplicationRecord | null> {
    const rows = await this.db
      .select()
      .from(applications)
      .where(eq(applications.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  async listInviteIdsForUser(userId: string): Promise<string[]> {
    const rows = await this.db
      .select({ inviteId: applications.inviteId })
      .from(applications)
      .where(eq(applications.userId, userId));
    return rows.map((r) => r.inviteId);
  }

  async listMessages(applicationId: string): Promise<MessageRecord[]> {
    return this.db
      .select()
      .from(applicationMessages)
      .where(eq(applicationMessages.applicationId, applicationId))
      .orderBy(applicationMessages.createdAt);
  }

  async insertDraft(
    input: {
      userId: string;
      inviteId: string;
    },
    after?: (tx: Tx, row: ApplicationRecord) => Promise<void>,
  ): Promise<ApplicationRecord> {
    return this.db.transaction(async (tx) => {
      const id = newId();
      const now = new Date();
      await tx.insert(applications).values({
        id,
        userId: input.userId,
        inviteId: input.inviteId,
        candidateData: {},
        status: "draft",
        createdAt: now,
        updatedAt: now,
      });
      const rows = await tx
        .select()
        .from(applications)
        .where(eq(applications.id, id))
        .limit(1);
      const row = rows[0]!;
      if (after) await after(tx, row);
      return row;
    });
  }

  async updateCandidateData(
    id: string,
    candidateData: Record<string, unknown>,
    after?: (tx: Tx, row: ApplicationRecord) => Promise<void>,
  ): Promise<ApplicationRecord | null> {
    return this.db.transaction(async (tx) => {
      const now = new Date();
      const updated = await tx
        .update(applications)
        .set({ candidateData, updatedAt: now })
        .where(
          and(
            eq(applications.id, id),
            inArray(applications.status, ["draft", "needs_info"]),
          ),
        )
        .returning();
      const row = updated[0] ?? null;
      if (row && after) await after(tx, row);
      return row;
    });
  }

  /**
   * Conditional status change. Returns null when FROM status no longer matches
   * (0 rows updated), so same-target races cannot write duplicate audit/outbox.
   */
  async transition(input: {
    id: string;
    fromStatuses: ApplicationStatus[];
    to: ApplicationStatus;
    patch?: Partial<{
      candidateData: Record<string, unknown>;
      reviewerId: string | null;
      decisionReason: string | null;
      submittedAt: Date | null;
      decidedAt: Date | null;
    }>;
    message?: { authorId: string; body: string };
    outbox?: {
      topic: OutboxTopic;
      payload: Record<string, unknown>;
    };
    after?: (tx: Tx, row: ApplicationRecord) => Promise<void>;
  }): Promise<ApplicationRecord | null> {
    return this.db.transaction(async (tx) => {
      const now = new Date();
      const updated = await tx
        .update(applications)
        .set({
          status: input.to,
          updatedAt: now,
          ...input.patch,
        })
        .where(
          and(
            eq(applications.id, input.id),
            inArray(applications.status, input.fromStatuses),
          ),
        )
        .returning();
      const row = updated[0];
      if (!row) {
        return null;
      }
      if (input.message) {
        await tx.insert(applicationMessages).values({
          id: newId(),
          applicationId: input.id,
          authorId: input.message.authorId,
          body: input.message.body,
          createdAt: now,
        });
      }
      if (input.outbox) {
        const idempotencyKey = `${input.id}:${input.outbox.topic}:${row.updatedAt.toISOString()}`;
        await tx.insert(outboxMessages).values({
          id: newId(),
          topic: input.outbox.topic,
          payload: { ...input.outbox.payload, idempotencyKey },
          createdAt: now,
          publishedAt: null,
        });
      }
      if (input.after) await input.after(tx, row);
      return row;
    });
  }

  async countInReview(): Promise<number> {
    const rows = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(applications)
      .where(inArray(applications.status, ["submitted", "needs_info"]));
    return rows[0]?.n ?? 0;
  }

  async listStaleSubmitted(input: {
    olderThan: Date;
    limit: number;
  }): Promise<ApplicationRecord[]> {
    return this.db
      .select()
      .from(applications)
      .where(
        and(
          eq(applications.status, "submitted"),
          isNotNull(applications.submittedAt),
          lt(applications.submittedAt, input.olderThan),
        ),
      )
      .orderBy(asc(applications.submittedAt), asc(applications.id))
      .limit(input.limit);
  }

  async countStaleSubmitted(olderThan: Date): Promise<number> {
    const rows = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(applications)
      .where(
        and(
          eq(applications.status, "submitted"),
          isNotNull(applications.submittedAt),
          lt(applications.submittedAt, olderThan),
        ),
      );
    return rows[0]?.n ?? 0;
  }

  async listAdmin(input: {
    status?: ApplicationStatus;
    limit: number;
    cursorSubmittedAt?: Date | null;
    cursorId?: string;
  }): Promise<ApplicationRecord[]> {
    const conditions = [];
    if (input.status) {
      if (input.status === "draft") {
        // Drafts are not listed for admin (PII before consent / submit).
        return [];
      }
      conditions.push(eq(applications.status, input.status));
    } else {
      conditions.push(ne(applications.status, "draft"));
    }
    if (input.cursorId) {
      if (input.cursorSubmittedAt) {
        conditions.push(
          sql`(${applications.submittedAt}, ${applications.id}) < (${input.cursorSubmittedAt.toISOString()}::timestamptz, ${input.cursorId}::uuid)`,
        );
      } else {
        conditions.push(
          and(
            sql`${applications.submittedAt} is null`,
            sql`${applications.id} < ${input.cursorId}::uuid`,
          ),
        );
      }
    }

    return this.db
      .select()
      .from(applications)
      .where(and(...conditions))
      .orderBy(sql`${applications.submittedAt} desc nulls last`, desc(applications.id))
      .limit(input.limit);
  }
}
