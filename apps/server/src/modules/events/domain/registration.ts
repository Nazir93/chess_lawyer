export type RegistrationStatus =
  | "registered"
  | "waitlisted"
  | "offered"
  | "offer_expired"
  | "cancelled"
  | "attended"
  | "no_show";

export function canRegister(input: {
  eventStatus: string;
  cutoffAt: Date;
  now: Date;
  capacity: number | null;
  registeredCount: number;
}): { ok: true; mode: "register" | "waitlist" } | { ok: false; code: string } {
  if (input.eventStatus !== "published") {
    return { ok: false, code: "event_not_open" };
  }
  if (!(input.now.getTime() < input.cutoffAt.getTime())) {
    return { ok: false, code: "event_cutoff_passed" };
  }
  if (input.capacity === null) {
    return { ok: true, mode: "register" };
  }
  if (input.registeredCount >= input.capacity) {
    return { ok: true, mode: "waitlist" };
  }
  return { ok: true, mode: "register" };
}

export function canAcceptOffer(input: {
  offerStatus: string;
  registrationStatus: string;
  expiresAt: Date;
  now: Date;
  capacity: number | null;
  registeredCount: number;
}): { ok: true } | { ok: false; code: string } {
  if (input.offerStatus !== "pending") {
    return { ok: false, code: "offer_not_pending" };
  }
  if (input.registrationStatus !== "offered") {
    return { ok: false, code: "registration_not_offered" };
  }
  if (!(input.now.getTime() < input.expiresAt.getTime())) {
    return { ok: false, code: "offer_expired" };
  }
  if (input.capacity !== null && input.registeredCount >= input.capacity) {
    return { ok: false, code: "event_full" };
  }
  return { ok: true };
}

/** On-site: seat required, no waitlist, cutoff ignored (door check-in). */
export function canOnsiteRegister(input: {
  eventStatus: string;
  capacity: number | null;
  registeredCount: number;
}): { ok: true } | { ok: false; code: string } {
  if (
    input.eventStatus !== "published" &&
    input.eventStatus !== "registration_closed"
  ) {
    return { ok: false, code: "event_not_open" };
  }
  if (input.capacity !== null && input.registeredCount >= input.capacity) {
    return { ok: false, code: "event_full" };
  }
  return { ok: true };
}

/**
 * Staff seat from waitlist/offer: immediate register, capacity enforced, no new offer.
 * Pending offers reserve seats (`reservedOfferCount`); promoting an `offered` row
 * must pass reservedOfferCount that excludes that registration's own offer.
 */
export function canPromoteFromWaitlist(input: {
  registrationStatus: string;
  eventStatus: string;
  capacity: number | null;
  registeredCount: number;
  reservedOfferCount: number;
}): { ok: true } | { ok: false; code: string } {
  if (
    input.eventStatus !== "published" &&
    input.eventStatus !== "registration_closed"
  ) {
    return { ok: false, code: "event_not_open" };
  }
  if (
    input.registrationStatus !== "waitlisted" &&
    input.registrationStatus !== "offered"
  ) {
    return { ok: false, code: "registration_not_waitlisted" };
  }
  const occupied = input.registeredCount + input.reservedOfferCount;
  if (input.capacity !== null && occupied >= input.capacity) {
    return { ok: false, code: "event_full" };
  }
  return { ok: true };
}

export function canUnregister(input: {
  cutoffAt: Date;
  now: Date;
  status: RegistrationStatus;
}): { ok: true } | { ok: false; code: string } {
  if (input.status === "cancelled") {
    return { ok: true };
  }
  if (input.status !== "registered" && input.status !== "waitlisted") {
    return { ok: false, code: "registration_not_cancellable" };
  }
  if (!(input.now.getTime() < input.cutoffAt.getTime())) {
    return { ok: false, code: "event_cutoff_passed" };
  }
  return { ok: true };
}
