import { t } from "@lcc/i18n";

/** S08 / Home list: occupied / total seats (ТЗ «занято / всего»). */
export function spotsLabel(ev: {
  capacity: number | null;
  registeredCount: number;
}): string {
  if (ev.capacity == null) return t("events.capacityUnlimited");
  return t("events.spotsFilled", {
    registered: String(ev.registeredCount),
    capacity: String(ev.capacity),
  });
}

/** S09 detail: remaining free seats. */
export function spotsRemainingLabel(ev: {
  capacity: number | null;
  registeredCount: number;
}): string {
  if (ev.capacity == null) return t("events.capacityUnlimited");
  return t("plurals.seats", {
    count: Math.max(ev.capacity - ev.registeredCount, 0),
  });
}
