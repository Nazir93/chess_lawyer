import { Inject, Injectable } from "@nestjs/common";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { auditLogs } from "../../../db/schema/infra.js";
import { newId } from "../../../db/uuid.js";
import { AuditActions, type AuditAction } from "../domain/actions.js";

export type WriteAuditInput = {
  actorId: string | null;
  action: AuditAction;
  entityType: string;
  entityId: string;
  reason?: string | null;
  metadata?: Record<string, unknown>;
};

type DbExecutor = Pick<AppDatabase, "insert">;

@Injectable()
export class AuditWriter {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  /** Prefer calling inside `db.transaction` with the tx as `executor`. */
  async write(input: WriteAuditInput, executor: DbExecutor = this.db): Promise<void> {
    await executor.insert(auditLogs).values({
      id: newId(),
      actorId: input.actorId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      reason: input.reason ?? null,
      metadata: input.metadata ?? {},
    });
  }
}

export { AuditActions };
