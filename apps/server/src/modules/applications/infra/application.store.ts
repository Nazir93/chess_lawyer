import { Inject, Injectable } from "@nestjs/common";
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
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
      await tx
        .update(applications)
        .set({ candidateData, updatedAt: now })
        .where(eq(applications.id, id));
      const rows = await tx
        .select()
        .from(applications)
        .where(eq(applications.id, id))
        .limit(1);
      const row = rows[0] ?? null;
      if (row && after) await after(tx, row);
      return row;
    });
  }

  /**
   * Conditional status change. Returns null when FROM status no longer matches.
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
      await tx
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
        );
      const rows = await tx
        .select()
        .from(applications)
        .where(eq(applications.id, input.id))
        .limit(1);
      const row = rows[0];
      if (!row || row.status !== input.to) {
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
        await tx.insert(outboxMessages).values({
          id: newId(),
          topic: input.outbox.topic,
          payload: input.outbox.payload,
          createdAt: now,
          publishedAt: null,
        });
      }
      if (input.after) await input.after(tx, row);
      return row;
    });
  }

  async listAdmin(input: {
    status?: ApplicationStatus;
    limit: number;
    cursorUpdatedAt?: Date;
    cursorId?: string;
  }): Promise<ApplicationRecord[]> {
    const conditions = [];
    if (input.status) {
      conditions.push(eq(applications.status, input.status));
    } else {
      conditions.push(ne(applications.status, "draft"));
    }
    if (input.cursorUpdatedAt && input.cursorId) {
      conditions.push(
        sql`(${applications.updatedAt}, ${applications.id}) < (${input.cursorUpdatedAt.toISOString()}::timestamptz, ${input.cursorId}::uuid)`,
      );
    }

    return this.db
      .select()
      .from(applications)
      .where(and(...conditions))
      .orderBy(desc(applications.updatedAt), desc(applications.id))
      .limit(input.limit);
  }
}
