import { Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import type { Redis } from "ioredis";
import { VALKEY } from "../../../infra/valkey/valkey.module.js";

export type AuthReplayKind = "initdata" | "tglogin" | "adminlogin" | "handoff";

@Injectable()
export class InitDataReplayStore {
  constructor(@Inject(VALKEY) private readonly redis: Redis) {}

  private key(hash: string, kind: AuthReplayKind) {
    return `auth:${kind}:${hash}`;
  }

  private userKey(userId: string, kind: AuthReplayKind) {
    return `auth:${kind}:user:${userId}`;
  }

  async tryBegin(
    hash: string,
    ttlSeconds: number,
    kind: AuthReplayKind = "initdata",
  ): Promise<"acquired" | "exists"> {
    const ttl = Math.max(1, Math.floor(ttlSeconds));
    const result = await this.run(() =>
      this.redis.set(this.key(hash, kind), "pending", "EX", ttl, "NX"),
    );
    return result === "OK" ? "acquired" : "exists";
  }

  async getUserId(
    hash: string,
    kind: AuthReplayKind = "initdata",
  ): Promise<string | null> {
    const value = await this.run(() => this.redis.get(this.key(hash, kind)));
    if (!value || value === "pending") return null;
    return value;
  }

  async bindUser(
    hash: string,
    userId: string,
    ttlSeconds: number,
    kind: AuthReplayKind = "initdata",
  ): Promise<void> {
    await this.run(() =>
      this.redis.set(
        this.key(hash, kind),
        userId,
        "EX",
        Math.max(1, Math.floor(ttlSeconds)),
      ),
    );
  }

  async release(hash: string, kind: AuthReplayKind = "initdata"): Promise<void> {
    await this.run(() => this.redis.del(this.key(hash, kind)));
  }

  async releaseByUserId(
    userId: string,
    kinds: AuthReplayKind[] = ["initdata", "tglogin"],
  ): Promise<void> {
    for (const kind of kinds) {
      const hash = await this.run(() => this.redis.get(this.userKey(userId, kind)));
      if (hash) {
        await this.run(() => this.redis.del(this.key(hash, kind)));
        await this.run(() => this.redis.del(this.userKey(userId, kind)));
      }
    }
  }

  async indexUser(
    hash: string,
    userId: string,
    ttlSeconds: number,
    kind: AuthReplayKind = "initdata",
  ): Promise<void> {
    const ttl = Math.max(1, Math.floor(ttlSeconds));
    await this.run(() => this.redis.set(this.userKey(userId, kind), hash, "EX", ttl));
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
