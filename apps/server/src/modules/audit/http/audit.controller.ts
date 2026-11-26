import { Controller, Get, Inject, Query } from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { and, desc, eq, lt } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { auditLogs } from "../../../db/schema/infra.js";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { AuditWriter } from "../application/audit-writer.service.js";
import { AuditActions } from "../domain/actions.js";

@Controller("v1/admin")
export class AuditController {
  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly audit: AuditWriter,
  ) {}

  @Get("audit")
  @Can(MatrixPolicy, "auditRead")
  async list(
    @CurrentUser() user: AuthUser,
    @Query("limit") limitRaw?: string,
    @Query("cursor") cursor?: string,
    @Query("actorId") actorId?: string,
    @Query("action") action?: string,
    @Query("entityType") entityType?: string,
    @Query("entityId") entityId?: string,
  ) {
    const limit = Math.min(Math.max(Number(limitRaw ?? 50) || 50, 1), 100);
    const filters = [];
    if (actorId) filters.push(eq(auditLogs.actorId, actorId));
    if (action) filters.push(eq(auditLogs.action, action));
    if (entityType) filters.push(eq(auditLogs.entityType, entityType));
    if (entityId) filters.push(eq(auditLogs.entityId, entityId));
    if (cursor) {
      filters.push(lt(auditLogs.createdAt, new Date(cursor)));
    }

    const rows = await this.db
      .select()
      .from(auditLogs)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit);

    await this.audit.write({
      actorId: user.id,
      action: AuditActions.AUDIT_READ,
      entityType: "audit_logs",
      entityId: "list",
      metadata: { limit, count: rows.length },
    });

    const nextCursor =
      rows.length === limit ? rows[rows.length - 1]?.createdAt.toISOString() : null;

    return {
      items: rows.map((r) => ({
        id: r.id,
        actorId: r.actorId,
        action: r.action,
        entityType: r.entityType,
        entityId: r.entityId,
        reason: r.reason,
        createdAt: r.createdAt.toISOString(),
        metadata: r.metadata,
      })),
      nextCursor,
    };
  }
}
