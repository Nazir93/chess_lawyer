import {
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { eq } from "drizzle-orm";
import { ZodError } from "zod";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { businessRules } from "../../../db/schema/settings.js";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import {
  brValueSchemas,
  parseBusinessRuleValue,
  type BusinessRuleCode,
} from "../domain/business-rules.schema.js";

@Injectable()
export class SettingsService {
  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly audit: AuditWriter,
  ) {}

  /** Always reads DB (no process cache) so api/worker stay consistent. */
  async getBusinessRule<C extends BusinessRuleCode>(code: C) {
    const rows = await this.db
      .select()
      .from(businessRules)
      .where(eq(businessRules.code, code))
      .limit(1);
    const row = rows[0];
    if (!row) {
      throw new Error(`Business rule ${code} is not seeded`);
    }
    return parseBusinessRuleValue(code, row.value) as ReturnType<
      typeof parseBusinessRuleValue
    >;
  }

  async listAll() {
    const rows = await this.db.select().from(businessRules);
    const byCode = new Map(rows.map((r) => [r.code, r]));
    return {
      items: (Object.keys(brValueSchemas) as BusinessRuleCode[]).map((code) => {
        const row = byCode.get(code);
        if (!row) {
          throw new Error(`Business rule ${code} is not seeded`);
        }
        return {
          code,
          value: parseBusinessRuleValue(code, row.value),
          updatedAt: row.updatedAt.toISOString(),
          updatedBy: row.updatedBy,
        };
      }),
    };
  }

  async patch(code: string, value: unknown, actorId: string) {
    if (!Object.hasOwn(brValueSchemas, code)) {
      throw new NotFoundException({
        code: "business_rule_not_found",
        message: "Business rule not found",
      });
    }
    let parsed: unknown;
    try {
      parsed = parseBusinessRuleValue(code, value);
    } catch (error) {
      if (error instanceof ZodError) {
        throw new UnprocessableEntityException({
          code: "business_rule_invalid",
          message: "Invalid business rule value",
          details: error.flatten(),
        });
      }
      throw error;
    }

    return this.db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(businessRules)
        .where(eq(businessRules.code, code))
        .limit(1);
      const row = existing[0];
      if (!row) {
        throw new NotFoundException({
          code: "business_rule_not_found",
          message: "Business rule not found",
        });
      }
      const oldValue = parseBusinessRuleValue(code, row.value);
      const now = new Date();
      const [updated] = await tx
        .update(businessRules)
        .set({
          value: parsed as object,
          updatedAt: now,
          updatedBy: actorId,
        })
        .where(eq(businessRules.code, code))
        .returning();
      await this.audit.write(
        {
          actorId,
          action: AuditActions.SETTINGS_UPDATE,
          entityType: "business_rules",
          entityId: code,
          metadata: { code, oldValue, newValue: parsed },
        },
        tx,
      );
      return {
        code: updated!.code,
        value: parsed,
        updatedAt: updated!.updatedAt.toISOString(),
        updatedBy: updated!.updatedBy,
      };
    });
  }
}
