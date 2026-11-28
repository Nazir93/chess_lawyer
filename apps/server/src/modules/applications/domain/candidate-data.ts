export type CandidateData = {
  fullName: string;
  professionalCategory: string;
  organization?: string;
  about: string;
  contact: string;
};

export type CandidateDataPatch = {
  fullName?: string;
  professionalCategory?: string;
  organization?: string | null;
  about?: string;
  contact?: string;
};

const LIMITS = {
  fullName: { min: 1, max: 120 },
  professionalCategory: { min: 1, max: 80 },
  organization: { min: 0, max: 120 },
  about: { min: 1, max: 2000 },
  contact: { min: 1, max: 120 },
} as const;

function trimOrEmpty(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export type FieldError = { field: string; message: string };

/** Validate a full candidateData object for submit. */
export function validateCandidateDataComplete(
  raw: unknown,
):
  | { ok: true; value: CandidateData }
  | { ok: false; code: "application_incomplete"; errors: FieldError[] } {
  const obj =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  const errors: FieldError[] = [];
  const fullName = trimOrEmpty(obj.fullName);
  const professionalCategory = trimOrEmpty(obj.professionalCategory);
  const organization = trimOrEmpty(obj.organization);
  const about = trimOrEmpty(obj.about);
  const contact = trimOrEmpty(obj.contact);

  if (fullName.length < LIMITS.fullName.min || fullName.length > LIMITS.fullName.max) {
    errors.push({ field: "fullName", message: "required 1..120" });
  }
  if (
    professionalCategory.length < LIMITS.professionalCategory.min ||
    professionalCategory.length > LIMITS.professionalCategory.max
  ) {
    errors.push({
      field: "professionalCategory",
      message: "required 1..80",
    });
  }
  if (organization.length > LIMITS.organization.max) {
    errors.push({ field: "organization", message: "max 120" });
  }
  if (about.length < LIMITS.about.min || about.length > LIMITS.about.max) {
    errors.push({ field: "about", message: "required 1..2000" });
  }
  if (contact.length < LIMITS.contact.min || contact.length > LIMITS.contact.max) {
    errors.push({ field: "contact", message: "required 1..120" });
  }

  if (errors.length > 0) {
    return { ok: false, code: "application_incomplete", errors };
  }

  const value: CandidateData = {
    fullName,
    professionalCategory,
    about,
    contact,
  };
  if (organization.length > 0) value.organization = organization;
  return { ok: true, value };
}

/** Merge patch into existing jsonb; empty organization clears the field. */
export function mergeCandidateData(
  current: Record<string, unknown>,
  patch: CandidateDataPatch,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...current };

  if (patch.fullName !== undefined) {
    next.fullName = patch.fullName.trim();
  }
  if (patch.professionalCategory !== undefined) {
    next.professionalCategory = patch.professionalCategory.trim();
  }
  if (patch.about !== undefined) {
    next.about = patch.about.trim();
  }
  if (patch.contact !== undefined) {
    next.contact = patch.contact.trim();
  }
  if (patch.organization !== undefined) {
    if (patch.organization === null || patch.organization.trim() === "") {
      delete next.organization;
    } else {
      next.organization = patch.organization.trim();
    }
  }

  return next;
}

export function assertReason(reason: string): string | null {
  const t = reason.trim();
  if (t.length < 1 || t.length > 2000) return null;
  return t;
}

export function assertMessage(message: string): string | null {
  return assertReason(message);
}
