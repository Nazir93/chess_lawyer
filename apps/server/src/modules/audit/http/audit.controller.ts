import {
  Controller,
  Get,
  Header,
  Inject,
  Query,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { and, desc, eq, gte, inArray, lt, lte, ne, or } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { auditLogs } from "../../../db/schema/infra.js";
import { memberships } from "../../../db/schema/membership.js";
import { profiles } from "../../../db/schema/profiles.js";
import { MatrixPolicy } from "../../access/index.js";
import { AuditActions } from "../domain/actions.js";
import { pickActorLabel } from "../domain/actor-label.js";
import { decodeAuditCursor, encodeAuditCursor } from "../domain/audit-cursor.js";
import { excludeDefaultAuditRead } from "../domain/journal-query.js";

@Controller("v1/admin")
export class AuditController {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  @Get("audit")
  @Header("Cache-Control", "no-store")
  @Can(MatrixPolicy, "auditRead")
  async list(
    @Query("limit") limitRaw?: string,
    @Query("cursor") cursor?: string,
    @Query("actorId") actorId?: string,
    @Query("action") action?: string,
    @Query("entityType") entityType?: string,
    @Query("entityId") entityId?: string,
    @Query("from") fromRaw?: string,
    @Query("to") toRaw?: string,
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
    // Reading the journal must not pollute it (admin daily-ops).
    if (excludeDefaultAuditRead(action)) {
      filters.push(ne(auditLogs.action, AuditActions.AUDIT_READ));
    }
    if (actorId) filters.push(eq(auditLogs.actorId, actorId));
    if (action) filters.push(eq(auditLogs.action, action));
    if (entityType) filters.push(eq(auditLogs.entityType, entityType));
    if (entityId) filters.push(eq(auditLogs.entityId, entityId));
    if (fromRaw) {
      const from = new Date(fromRaw);
      if (Number.isNaN(from.getTime())) {
        throw new UnprocessableEntityException({
          code: "audit_from_invalid",
          message: "from must be an ISO date",
        });
      }
      filters.push(gte(auditLogs.createdAt, from));
    }
    if (toRaw) {
      const to = new Date(toRaw);
      if (Number.isNaN(to.getTime())) {
        throw new UnprocessableEntityException({
          code: "audit_to_invalid",
          message: "to must be an ISO date",
        });
      }
      filters.push(lte(auditLogs.createdAt, to));
    }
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

    const nextCursor =
      rows.length === limit
        ? encodeAuditCursor(rows[rows.length - 1]!.createdAt, rows[rows.length - 1]!.id)
        : null;

    const actorIds = [
      ...new Set(
        rows
          .map((r) => r.actorId)
          .filter((id): id is string => typeof id === "string" && id.length > 0),
      ),
    ];
    const labels = new Map<string, string>();
    if (actorIds.length > 0) {
      const [nameRows, numberRows] = await Promise.all([
        this.db
          .select({
            userId: profiles.userId,
            displayName: profiles.displayName,
          })
          .from(profiles)
          .where(inArray(profiles.userId, actorIds)),
        this.db
          .select({
            userId: memberships.userId,
            number: memberships.number,
          })
          .from(memberships)
          .where(inArray(memberships.userId, actorIds)),
      ]);
      const names = new Map(nameRows.map((r) => [r.userId, r.displayName]));
      const numbers = new Map(numberRows.map((r) => [r.userId, r.number]));
      for (const id of actorIds) {
        const label = pickActorLabel({
          displayName: names.get(id),
          membershipNumber: numbers.get(id),
        });
        if (label) labels.set(id, label);
      }
    }

    return {
      items: rows.map((r) => ({
        id: r.id,
        actorId: r.actorId,
        actorLabel: r.actorId ? (labels.get(r.actorId) ?? null) : null,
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
