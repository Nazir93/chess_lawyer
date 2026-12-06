/** Normalize UCI for equality: lowercase, strip optional dashes. */
export function normalizeUci(raw: string): string {
  return raw.trim().toLowerCase().replace(/-/g, "");
}

export function movesMatch(attempt: string, solutionUci: string): boolean {
  return normalizeUci(attempt) === normalizeUci(solutionUci);
}
