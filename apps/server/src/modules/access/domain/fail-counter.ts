/**
 * BR03-style fail counter decision (pure).
 * Storage (Valkey INCR + TTL) lives in infra; this decides block vs allow.
 */
export type FailCounterState = {
  userFails: number;
  ipFails: number;
  maxFails: number;
};

export function isFailCounterBlocked(state: FailCounterState): boolean {
  return state.userFails >= state.maxFails || state.ipFails >= state.maxFails;
}

export function nextFailCounts(
  state: Pick<FailCounterState, "userFails" | "ipFails">,
): { userFails: number; ipFails: number } {
  return {
    userFails: state.userFails + 1,
    ipFails: state.ipFails + 1,
  };
}
