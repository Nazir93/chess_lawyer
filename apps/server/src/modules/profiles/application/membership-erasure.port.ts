export const MEMBERSHIP_ERASURE_PORT = Symbol("MEMBERSHIP_ERASURE_PORT");

export type MembershipErasurePort = {
  terminateForErasure(input: {
    userId: string;
    actorId: string;
    tx: unknown;
  }): Promise<void>;
  findNumberByUserId(userId: string): Promise<string | null>;
};
