import { newId } from "../uuid.js";

/** Default BR01–BR17 values (Q22 / ТЗ §4 + BR15–BR17). */
export const businessRuleSeeds: Array<{ code: string; value: unknown }> = [
  { code: "BR01", value: { days: 14 } },
  { code: "BR02", value: { namedMaxUses: 1, groupMaxUses: 20 } },
  { code: "BR03", value: { maxFails: 5, windowHours: 1 } },
  { code: "BR04", value: { maxAgeHours: 24 } },
  { code: "BR05", value: { slidingDays: 30 } },
  // Customer 2026-12-12: stay signed in for weeks; idle slides on activity (TZ BR06 was a proposal).
  { code: "BR06", value: { absoluteHours: 720, idleMinutes: 20160 } },
  { code: "BR07", value: { ttlSeconds: 60 } },
  { code: "BR08", value: { defaultCutoffHoursBeforeStart: 24 } },
  { code: "BR09", value: { strategy: "fifo" } },
  { code: "BR10", value: { offerHours: 12 } },
  { code: "BR11", value: { enforcePenalties: false } },
  { code: "BR12", value: { engine: "lcc_elo", startRating: 1200 } },
  { code: "BR13", value: { prefix: "LCC-", pad: 4 } },
  { code: "BR14", value: { fulfillWithinDays: 30 } },
  { code: "BR15", value: { retainDays: 180 } },
  { code: "BR16", value: { maxPerIpPerHour: 3, maxPerContactPerDay: 1 } },
  { code: "BR17", value: { hoursBefore: [24, 2], skewMinutes: 5 } },
  { code: "BR18", value: { days: 3 } },
];

export function businessRuleInsertRows() {
  return businessRuleSeeds.map((row) => ({
    id: newId(),
    code: row.code,
    value: row.value,
  }));
}
