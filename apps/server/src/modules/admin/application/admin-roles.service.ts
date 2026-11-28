import { Injectable } from "@nestjs/common";
import { SessionService } from "@nestjs/authentication";
import { Inject } from "@nestjs/common";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { RoleGrantService } from "../../access/index.js";
import { AuditActions, AuditWriter } from "../../audit/index.js";

@Injectable()
export class AdminRolesService {
  constructor(
    private readonly roles: RoleGrantService,
    private readonly audit: AuditWriter,
    private readonly sessions: SessionService,
    @Inject(DB) private readonly db: AppDatabase,
  ) {}

  list() {
    return this.roles.listGlobalAdmins();
  }

  async assign(input: {
    userId: string;
    role: "admin" | "superadmin";
    grantedBy: string;
  }) {
    return this.db.transaction(async (tx) => {
      const result = await this.roles.insertGlobalAdminInTx(input, tx);
      if (result.created) {
        await this.audit.write(
          {
            actorId: input.grantedBy,
            action: AuditActions.ROLE_ASSIGN,
            entityType: "roles",
            entityId: result.record.id,
            metadata: {
              userId: input.userId,
              role: input.role,
              scope: "global",
            },
          },
          tx,
        );
      }
      return result;
    });
  }

  async revoke(roleId: string, actorId: string) {
    const deleted = await this.db.transaction(async (tx) => {
      const row = await this.roles.deleteGlobalAdminInTx(roleId, tx);
      await this.audit.write(
        {
          actorId,
          action: AuditActions.ROLE_REVOKE,
          entityType: "roles",
          entityId: roleId,
          metadata: {
            userId: row.userId,
            role: row.role,
            scope: "global",
          },
        },
        tx,
      );
      return row;
    });
    await this.sessions.revokeAll(deleted.userId);
    return deleted;
  }
}
