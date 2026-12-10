import { t } from "@lcc/i18n";

/** Remaining seats line for EventCard meta (S06 / S08). */
export function spotsLabel(ev: {
  capacity: number | null;
  registeredCount: number;
}): string {
  if (ev.capacity == null) return t("events.capacityUnlimited");
  return t("plurals.seats", {
    count: Math.max(ev.capacity - ev.registeredCount, 0),
  });
}
