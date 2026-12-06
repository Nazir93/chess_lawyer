/** Peer row among current waitlisted registrations for one event. */
export type WaitlistPeer = {
  id: string;
  waitlistPosition: number | null;
  createdAt: Date;
};

function peerSortKey(p: WaitlistPeer): [number, number, string] {
  const pos =
    typeof p.waitlistPosition === "number" && p.waitlistPosition > 0
      ? p.waitlistPosition
      : Number.MAX_SAFE_INTEGER;
  return [pos, p.createdAt.getTime(), p.id];
}

function comparePeers(a: WaitlistPeer, b: WaitlistPeer): number {
  const [ap, at, aid] = peerSortKey(a);
  const [bp, bt, bid] = peerSortKey(b);
  if (ap !== bp) return ap - bp;
  if (at !== bt) return at - bt;
  return aid < bid ? -1 : aid > bid ? 1 : 0;
}

/**
 * Spec 0048: 1-based dense rank among current waitlisted peers (FIFO).
 * Ticket gaps do not appear in the returned rank.
 */
export function denseWaitlistRank(
  mineId: string,
  peers: readonly WaitlistPeer[],
): number | null {
  const ordered = [...peers].sort(comparePeers);
  const index = ordered.findIndex((p) => p.id === mineId);
  if (index < 0) return null;
  return index + 1;
}
