import type { RegistrationStatus } from "@lcc/contracts";

/**
 * Spec 0046 + 0048: slim list/home registration.
 * When waitlisted, `displayPosition` must be the dense rank (never the raw ticket).
 */
export function toListRegistration(
  reg: {
    status: RegistrationStatus;
    waitlistPosition: number | null;
  },
  displayPosition: number | null = null,
): {
  status: RegistrationStatus;
  waitlistPosition: number | null;
} {
  if (reg.status !== "waitlisted") {
    return { status: reg.status, waitlistPosition: null };
  }
  return {
    status: reg.status,
    waitlistPosition: displayPosition,
  };
}
