import type { EventStatus, RegistrationStatus } from "@lcc/contracts";

const BLOCKING: ReadonlySet<RegistrationStatus> = new Set([
  "registered",
  "waitlisted",
  "offered",
  "attended",
  "no_show",
]);

/** Spec 0043 AC-4: show «Записаться» only when registration is still open for this member. */
export function showEventRegisterCta(input: {
  status: EventStatus | string;
  cutoffAt: string;
  myRegistration: { status: RegistrationStatus } | null;
  now?: Date;
}): boolean {
  if (input.status !== "published") return false;
  const now = input.now ?? new Date();
  if (!(now.getTime() < new Date(input.cutoffAt).getTime())) return false;
  const reg = input.myRegistration;
  if (reg && BLOCKING.has(reg.status)) return false;
  return true;
}
