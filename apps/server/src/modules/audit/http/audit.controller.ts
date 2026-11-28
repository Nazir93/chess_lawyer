import {
  Controller,
  Get,
  Header,
  Inject,
  Query,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { and, desc, eq, lt, or } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { auditLogs } from "../../../db/schema/infra.js";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { AuditWriter } from "../application/audit-writer.service.js";
import { AuditActions } from "../domain/actions.js";
import { decodeAuditCursor, encodeAuditCursor } from "../domain/audit-cursor.js";

@Controller("v1/admin")
export class AuditController {
  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly audit: AuditWriter,
  ) {}

  @Get("audit")
  @Header("Cache-Control", "no-store")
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
    const parsed = Number(limitRaw ?? 50);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 100) {
      throw new UnprocessableEntityException({
        code: "audit_limit_invalid",
        message: "limit must be 1..100",
      });
    }
    const limit = Math.trunc(parsed);
    const filters = [];
    if (actorId) filters.push(eq(auditLogs.actorId, actorId));
    if (action) filters.push(eq(auditLogs.action, action));
    if (entityType) filters.push(eq(auditLogs.entityType, entityType));
    if (entityId) filters.push(eq(auditLogs.entityId, entityId));
    if (cursor) {
      const decoded = decodeAuditCursor(cursor);
      if (!decoded) {
        throw new UnprocessableEntityException({
          code: "audit_cursor_invalid",
          message: "Invalid cursor",
        });
      }
      filters.push(
        or(
          lt(auditLogs.createdAt, decoded.createdAt),
          and(eq(auditLogs.createdAt, decoded.createdAt), lt(auditLogs.id, decoded.id)),
        ),
      );
    }

    const rows = await this.db
      .select()
      .from(auditLogs)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(limit);

    await this.audit.write({
      actorId: user.id,
      action: AuditActions.AUDIT_READ,
      entityType: "audit_logs",
      entityId: "list",
      metadata: { limit, count: rows.length },
    });

    const nextCursor =
      rows.length === limit
        ? encodeAuditCursor(rows[rows.length - 1]!.createdAt, rows[rows.length - 1]!.id)
        : null;

    return {
      items: rows.map((r) => ({
        id: r.id,
        actorId: r.actorId,
        action: r.action,
        entityType: r.entityType,
        entityId: r.entityId,
        reason: r.reason,
        createdAt: r.createdAt.toISOString(),
        metadata: (r.metadata ?? null) as Record<string, unknown> | null,
      })),
      nextCursor,
    };
  }
}
