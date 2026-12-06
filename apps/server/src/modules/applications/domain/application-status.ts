export type ApplicationStatus =
  "draft" | "submitted" | "needs_info" | "approved" | "rejected" | "withdrawn";

export type TransitionActor = "candidate" | "admin";

export type TransitionAction =
  "submit" | "withdraw" | "needs_info" | "approve" | "reject";

const OPEN: ReadonlySet<ApplicationStatus> = new Set([
  "draft",
  "submitted",
  "needs_info",
]);

const REVIEWABLE: ReadonlySet<ApplicationStatus> = new Set(["submitted", "needs_info"]);

/** Target status for each action. */
export function targetStatus(action: TransitionAction): ApplicationStatus {
  switch (action) {
    case "submit":
      return "submitted";
    case "withdraw":
      return "withdrawn";
    case "needs_info":
      return "needs_info";
    case "approve":
      return "approved";
    case "reject":
      return "rejected";
  }
}

/**
 * Pure transition table (ТЗ 3.3 / spec 0009).
 * Race safety is enforced by conditional UPDATE in infra.
 */
export function canTransition(
  from: ApplicationStatus,
  action: TransitionAction,
  actor: TransitionActor,
): boolean {
  switch (action) {
    case "submit":
      return actor === "candidate" && (from === "draft" || from === "needs_info");
    case "withdraw":
      return actor === "candidate" && OPEN.has(from);
    case "needs_info":
      return actor === "admin" && REVIEWABLE.has(from);
    case "approve":
    case "reject":
      return actor === "admin" && REVIEWABLE.has(from);
    default: {
      const _exhaustive: never = action;
      return _exhaustive;
    }
  }
}

export type TransitionDecision =
  | { ok: true; next: ApplicationStatus }
  | { ok: false; code: "application_invalid_transition" };

export function decideTransition(input: {
  from: ApplicationStatus;
  action: TransitionAction;
  actor: TransitionActor;
}): TransitionDecision {
  if (!canTransition(input.from, input.action, input.actor)) {
    return { ok: false, code: "application_invalid_transition" };
  }
  return { ok: true, next: targetStatus(input.action) };
}

export function isOpenStatus(status: ApplicationStatus): boolean {
  return OPEN.has(status);
}

export function isReviewableStatus(status: ApplicationStatus): boolean {
  return REVIEWABLE.has(status);
}
