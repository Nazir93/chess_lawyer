import { t, type MessageKey } from "@lcc/i18n";

/** Map accept-offer API codes to Russian copy (spec 0075). */
export function offerAcceptErrorMessage(code: string | undefined): string {
  const key: MessageKey =
    code === "offer_expired"
      ? "events.offerExpired"
      : code === "event_full"
        ? "events.fullError"
        : "events.offerError";
  return t(key);
}

export type RegistrationPanelKind =
  "registered" | "waitlisted" | "offer_expired" | "offered" | "register_cta" | "none";

export function registrationPanelKind(input: {
  status?: string | null;
  offerId?: string | null;
  offerExpiresAt?: string | null;
  remainingMs: number;
  showRegisterCta: boolean;
}): RegistrationPanelKind {
  if (input.status === "registered") return "registered";
  if (input.status === "waitlisted") return "waitlisted";
  if (input.status === "offered" && input.offerId) {
    if (input.remainingMs <= 0 && input.offerExpiresAt) return "offer_expired";
    return "offered";
  }
  if (input.showRegisterCta) return "register_cta";
  return "none";
}
