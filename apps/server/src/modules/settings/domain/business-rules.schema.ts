import { z } from "zod";

export const brValueSchemas = {
  BR01: z.object({ days: z.number().int().positive() }),
  BR02: z.object({
    namedMaxUses: z.number().int().positive(),
    groupMaxUses: z.number().int().positive(),
  }),
  BR03: z
    .object({
      maxFails: z.number().int().positive(),
      windowHours: z.number().int().positive().optional(),
      lockoutHours: z.number().int().positive().optional(),
    })
    .transform((v) => ({
      maxFails: v.maxFails,
      windowHours: v.windowHours ?? v.lockoutHours ?? 1,
    })),
  BR04: z.object({ maxAgeHours: z.number().int().positive() }),
  BR05: z.object({ slidingDays: z.number().int().positive() }),
  BR06: z.object({
    absoluteHours: z.number().int().positive(),
    idleMinutes: z.number().int().positive(),
  }),
  BR07: z.object({ ttlSeconds: z.number().int().positive() }),
  BR08: z.object({
    defaultCutoffHoursBeforeStart: z.number().int().nonnegative(),
  }),
  BR09: z.object({ strategy: z.literal("fifo") }),
  BR10: z.object({ offerHours: z.number().int().positive() }),
  BR11: z.object({ enforcePenalties: z.boolean() }),
  BR12: z.object({
    engine: z.literal("lcc_elo"),
    startRating: z.number().int().positive(),
  }),
  BR13: z.object({
    prefix: z.string().min(1),
    pad: z.number().int().positive(),
  }),
  BR14: z.object({ fulfillWithinDays: z.number().int().positive() }),
  BR15: z.object({ retainDays: z.number().int().positive() }),
  BR16: z.object({
    maxPerIpPerHour: z.number().int().positive(),
    maxPerContactPerDay: z.number().int().positive(),
  }),
  BR17: z.object({
    hoursBefore: z.array(z.number().int().positive()).min(1),
    skewMinutes: z.number().int().positive(),
  }),
  BR18: z.object({ days: z.number().int().positive() }),
} as const;

export type BusinessRuleCode = keyof typeof brValueSchemas;

export function parseBusinessRuleValue(code: string, value: unknown) {
  const schema = brValueSchemas[code as BusinessRuleCode];
  if (!schema) {
    throw new Error(`Unknown business rule code: ${code}`);
  }
  return schema.parse(value);
}
