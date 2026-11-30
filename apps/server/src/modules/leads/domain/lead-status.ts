export type LeadStatus = "new" | "contacted" | "invited" | "declined" | "spam";

const ALLOWED: Record<LeadStatus, readonly LeadStatus[]> = {
  new: ["contacted", "invited", "declined", "spam"],
  contacted: ["invited", "declined", "spam"],
  invited: [],
  declined: [],
  spam: [],
};

export function canTransition(from: LeadStatus, to: LeadStatus): boolean {
  if (from === to) return true;
  return ALLOWED[from].includes(to);
}
