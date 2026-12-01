import type { RegistrationStatus } from "@lcc/contracts";

/** Spec 0046: slim list/home registration; position only when waitlisted. */
export function toListRegistration(reg: {
  status: RegistrationStatus;
  waitlistPosition: number | null;
}): {
  status: RegistrationStatus;
  waitlistPosition: number | null;
} {
  return {
    status: reg.status,
    waitlistPosition: reg.status === "waitlisted" ? reg.waitlistPosition : null,
  };
}
