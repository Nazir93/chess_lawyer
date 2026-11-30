export const EVENT_STATUSES = [
  "draft",
  "published",
  "registration_closed",
  "completed",
  "cancelled",
] as const;

export type EventStatus = (typeof EVENT_STATUSES)[number];

const TRANSITIONS: Record<EventStatus, readonly EventStatus[]> = {
  draft: ["published", "cancelled"],
  published: ["registration_closed", "cancelled", "completed"],
  registration_closed: ["cancelled", "completed"],
  completed: [],
  cancelled: [],
};

export function canTransition(from: EventStatus, to: EventStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function assertTransition(from: EventStatus, to: EventStatus): void {
  if (!canTransition(from, to)) {
    throw new Error(`invalid_event_transition:${from}->${to}`);
  }
}

/** Member-visible catalog statuses (draft excluded). */
export const MEMBER_LIST_STATUSES: readonly EventStatus[] = [
  "published",
  "registration_closed",
  "completed",
];

export const MEMBER_DETAIL_STATUSES: readonly EventStatus[] = [
  "published",
  "registration_closed",
  "completed",
  "cancelled",
];

export function isEditable(status: EventStatus): boolean {
  return status === "draft" || status === "published";
}
