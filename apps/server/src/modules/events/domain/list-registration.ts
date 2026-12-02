import type { RegistrationStatus } from "@lcc/contracts";

/**
 * Spec 0046 + 0048: slim list/home registration.
 * Position only when waitlisted; displayPosition is dense rank when provided.
 */
export function toListRegistration(
  reg: {
    status: RegistrationStatus;
    waitlistPosition: number | null;
  },
  displayPosition?: number | null,
): {
  status: RegistrationStatus;
  waitlistPosition: number | null;
} {
  if (reg.status !== "waitlisted") {
    return { status: reg.status, waitlistPosition: null };
  }
  const position =
    displayPosition !== undefined ? displayPosition : reg.waitlistPosition;
  return {
    status: reg.status,
    waitlistPosition: position,
  };
}
