import type { EffectivePrincipal } from "./principal.js";

export type AuthClient = "miniapp" | "pwa" | "admin";

/** Authenticated user shape for Nest authentication (owned by access). */
export type AuthUser = {
  id: string;
  client: AuthClient;
  principal: EffectivePrincipal;
};
