import { Inject, Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { businessRules } from "../../../db/schema/settings.js";
import {
  parseBusinessRuleValue,
  type BusinessRuleCode,
} from "../domain/business-rules.schema.js";

@Injectable()
export class SettingsService {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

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
}
