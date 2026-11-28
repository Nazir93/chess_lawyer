/** Assumed from Q05: when cutoff is closer than this, offer all waitlisted. */
export const BROADCAST_WITHIN_MS = 2 * 60 * 60 * 1000;

export function offerExpiresAt(input: {
  now: Date;
  cutoffAt: Date;
  offerHours: number;
}): Date {
  const byTtl = new Date(input.now.getTime() + input.offerHours * 60 * 60 * 1000);
  return byTtl.getTime() < input.cutoffAt.getTime() ? byTtl : new Date(input.cutoffAt);
}

export function shouldBroadcastOffers(input: { now: Date; cutoffAt: Date }): boolean {
  return input.cutoffAt.getTime() - input.now.getTime() < BROADCAST_WITHIN_MS;
}

export function nextWaitlistPosition(maxPosition: number | null): number {
  return (maxPosition ?? 0) + 1;
}
