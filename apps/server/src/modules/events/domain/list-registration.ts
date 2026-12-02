import type { RegistrationStatus } from "@lcc/contracts";

/**
 * Spec 0046 + 0048 + 0049: slim list/home registration.
 * When waitlisted, `displayPosition` must be the dense rank (never the raw ticket).
 * When offered, `offerExpiresAt` is the pending seat offer expiry (ISO), else null.
 */
export function toListRegistration(
  reg: {
    status: RegistrationStatus;
    waitlistPosition: number | null;
  },
  displayPosition: number | null = null,
  offerExpiresAt: string | null = null,
): {
  status: RegistrationStatus;
  waitlistPosition: number | null;
  offerExpiresAt: string | null;
} {
  if (reg.status === "waitlisted") {
    return {
      status: reg.status,
      waitlistPosition: displayPosition,
      offerExpiresAt: null,
    };
  }
  if (reg.status === "offered") {
    return {
      status: reg.status,
      waitlistPosition: null,
      offerExpiresAt,
    };
  }
  return {
    status: reg.status,
    waitlistPosition: null,
    offerExpiresAt: null,
  };
}
