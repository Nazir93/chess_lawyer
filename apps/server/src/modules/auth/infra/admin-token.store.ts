import { Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import type { Redis } from "ioredis";
import { VALKEY } from "../../../infra/valkey/valkey.module.js";

export type AdminTokenKind = "enroll" | "mfa" | "pending_secret";

const DEFAULT_TTL = 600; // Assumed 10 min (spec 0007)

@Injectable()
export class AdminTokenStore {
  constructor(@Inject(VALKEY) private readonly redis: Redis) {}

  issueToken(kind: "enroll" | "mfa", userId: string, ttlSeconds = DEFAULT_TTL) {
    const token = randomBytes(32).toString("base64url");
    return this.put(kind, token, userId, ttlSeconds).then(() => token);
  }

  async put(
    kind: AdminTokenKind,
    token: string,
    value: string,
    ttlSeconds = DEFAULT_TTL,
  ): Promise<void> {
    await this.run(() =>
      this.redis.set(
        this.key(kind, token),
        value,
        "EX",
        Math.max(1, Math.floor(ttlSeconds)),
      ),
    );
  }

  async get(kind: AdminTokenKind, token: string): Promise<string | null> {
    return this.run(() => this.redis.get(this.key(kind, token)));
  }

  async consume(kind: AdminTokenKind, token: string): Promise<string | null> {
    const value = await this.get(kind, token);
    if (value) {
      await this.run(() => this.redis.del(this.key(kind, token)));
    }
    return value;
  }

  async peek(kind: AdminTokenKind, token: string): Promise<string | null> {
    return this.get(kind, token);
  }

  private key(kind: AdminTokenKind, token: string) {
    return `auth:admin:${kind}:${token}`;
  }

  private async run<T>(op: () => Promise<T>): Promise<T> {
    try {
      if (this.redis.status === "wait" || this.redis.status === "end") {
        await this.redis.connect();
      }
      return await op();
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      throw new ServiceUnavailableException({
        code: "auth_unavailable",
        message: "Auth storage unavailable",
      });
    }
  }
}
