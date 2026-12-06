import type { AuthUser } from "../access/index.js";

export type { AuthUser };

declare module "@nestjs/authentication" {
  interface AuthenticationTypes {
    user: AuthUser;
    refreshTokens: false;
  }
}
