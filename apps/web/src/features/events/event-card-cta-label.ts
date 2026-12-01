import type { EventStatus, RegistrationStatus } from "@lcc/contracts";
import { t } from "@lcc/i18n";
import { showEventRegisterCta } from "./event-card-cta.js";

/** Spec 0046 AC-3: CTA copy for Home / Events list cards. */
export function eventCardCtaLabel(input: {
  status: EventStatus | string;
  cutoffAt: string;
  myRegistration: {
    status: RegistrationStatus;
    waitlistPosition?: number | null;
  } | null;
  now?: Date;
  /** Override register copy (e.g. next-upcoming CTA). */
  registerLabel?: string;
}): string {
  const reg = input.myRegistration;
  // Cancelled / completed: open detail even if still waitlisted in DB.
  if (input.status === "cancelled" || input.status === "completed") {
    return t("events.openDetail");
  }
  if (reg?.status === "waitlisted") {
    const pos = reg.waitlistPosition;
    if (typeof pos === "number" && pos > 0) {
      return t("events.waitlistedCta", { position: String(pos) });
    }
    return t("events.waitlistedCtaUnknown");
  }
  if (
    showEventRegisterCta({
      status: input.status,
      cutoffAt: input.cutoffAt,
      myRegistration: reg,
      now: input.now,
    })
  ) {
    return input.registerLabel ?? t("actions.register");
  }
  return t("events.openDetail");
}
