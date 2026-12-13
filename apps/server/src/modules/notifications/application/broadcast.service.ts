import {
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from "@nestjs/common";
import { and, eq } from "drizzle-orm";
import { Inject } from "@nestjs/common";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { idempotencyKeys, outboxMessages } from "../../../db/schema/infra.js";
import { newId } from "../../../db/uuid.js";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import { MembershipService } from "../../membership/index.js";
import type { BroadcastReason } from "../domain/channel-matrix.js";

@Injectable()
export class BroadcastService {
  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly membership: MembershipService,
    private readonly audit: AuditWriter,
  ) {}

  async preview(): Promise<{ recipientEstimate: number }> {
    const recipientEstimate = await this.membership.countActive();
    return { recipientEstimate };
  }

  /** Sends the composed broadcast only to the acting admin (Telegram/push). */
  async sendTest(
    input: {
      reason: BroadcastReason;
      note: string;
      title: string;
      body: string;
    },
    actorId: string,
  ) {
    const outboxId = newId();
    await this.db.transaction(async (tx) => {
      await tx.insert(outboxMessages).values({
        id: outboxId,
        topic: "broadcast.requested",
        payload: {
          reason: input.reason,
          note: input.note,
          title: input.title,
          body: input.body,
          actorId,
          onlyUserIds: [actorId],
          idempotencyKey: `broadcast.test:${outboxId}`,
        },
      });
      await this.audit.write(
        {
          actorId,
          action: AuditActions.BROADCAST_SEND,
          entityType: "broadcasts",
          entityId: outboxId,
          metadata: {
            reason: input.reason,
            note: input.note,
            test: true,
            estimate: 1,
          },
        },
        tx,
      );
    });
    return { id: outboxId, recipientEstimate: 1 as const };
  }

  async send(
    input: {
      reason: BroadcastReason;
      note: string;
      title: string;
      body: string;
    },
    actorId: string,
    idempotencyKey: string,
  ) {
    const key = idempotencyKey.trim();
    if (!key) {
      throw new UnprocessableEntityException({
        code: "idempotency_key_required",
        message: "Idempotency-Key header is required",
      });
    }

    const existing = await this.db
      .select()
      .from(idempotencyKeys)
      .where(
        and(
          eq(idempotencyKeys.userId, actorId),
          eq(idempotencyKeys.operation, "broadcast.send"),
          eq(idempotencyKeys.key, key),
        ),
      )
      .limit(1);
    if (existing[0]) {
      const stored = existing[0].response as {
        id?: string;
        recipientEstimate?: number;
        title?: string;
        body?: string;
        reason?: string;
      };
      if (
        stored.title !== input.title ||
        stored.body !== input.body ||
        stored.reason !== input.reason
      ) {
        throw new ConflictException({
          code: "idempotency_payload_mismatch",
          message: "Idempotency-Key was used with a different body",
        });
      }
      return {
        id: stored.id!,
        recipientEstimate: stored.recipientEstimate ?? 0,
      };
    }

    const recipientEstimate = await this.membership.countActive();
    const outboxId = newId();

    await this.db.transaction(async (tx) => {
      const claimed = await tx
        .insert(idempotencyKeys)
        .values({
          id: newId(),
          key,
          userId: actorId,
          operation: "broadcast.send",
          response: {
            id: outboxId,
            recipientEstimate,
            title: input.title,
            body: input.body,
            reason: input.reason,
          },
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
        return;
      }

      await tx.insert(outboxMessages).values({
        id: outboxId,
        topic: "broadcast.requested",
        payload: {
          reason: input.reason,
          note: input.note,
          title: input.title,
          body: input.body,
          actorId,
          idempotencyKey: `broadcast.requested:${outboxId}`,
        },
      });

      await this.audit.write(
        {
          actorId,
          action: AuditActions.BROADCAST_SEND,
          entityType: "broadcasts",
          entityId: outboxId,
          metadata: {
            reason: input.reason,
            note: input.note,
            estimate: recipientEstimate,
          },
        },
        tx,
      );
    });

    const again = await this.db
      .select()
      .from(idempotencyKeys)
      .where(
        and(
          eq(idempotencyKeys.userId, actorId),
          eq(idempotencyKeys.operation, "broadcast.send"),
          eq(idempotencyKeys.key, key),
        ),
      )
      .limit(1);
    const stored = again[0]?.response as {
      id?: string;
      recipientEstimate?: number;
    };
    return {
      id: stored?.id ?? outboxId,
      recipientEstimate: stored?.recipientEstimate ?? recipientEstimate,
    };
  }
}
