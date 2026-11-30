import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Redis } from "ioredis";
import type { AppEnv } from "../../../env.js";
import {
  isFailCounterBlocked,
  nextFailCounts,
  type FailCounterState,
} from "../domain/fail-counter.js";

/** Namespaced BR03-style counters so flows do not share lockouts. */
export type FailCounterScope = "admin_mfa" | "invite_redeem";

@Injectable()
export class FailCounterStore implements OnModuleDestroy {
  private readonly redis: Redis;

  constructor(config: ConfigService<AppEnv, true>) {
    this.redis = new Redis(config.get("VALKEY_URL", { infer: true }), {
      maxRetriesPerRequest: 1,
      enableReadyCheck: true,
      lazyConnect: true,
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit().catch(() => undefined);
  }

  async isBlocked(input: {
    scope: FailCounterScope;
    userKey: string | null;
    ip: string;
    maxFails: number;
  }): Promise<boolean> {
    await this.ensureConnected();
    const userFails = input.userKey
      ? Number((await this.redis.get(this.userKey(input.scope, input.userKey))) ?? 0)
      : 0;
    const ipFails = Number(
      (await this.redis.get(this.ipKey(input.scope, input.ip))) ?? 0,
    );
    return isFailCounterBlocked({
      userFails,
      ipFails,
      maxFails: input.maxFails,
    });
  }

  async recordFailure(input: {
    scope: FailCounterScope;
    userKey: string | null;
    ip: string;
    maxFails: number;
    windowSeconds: number;
  }): Promise<{ blocked: boolean; state: FailCounterState }> {
    await this.ensureConnected();
    const userRedisKey = input.userKey
      ? this.userKey(input.scope, input.userKey)
      : null;
    const ipRedisKey = this.ipKey(input.scope, input.ip);

    const userFails = userRedisKey
      ? await this.incrWithTtl(userRedisKey, input.windowSeconds)
      : 0;
    const ipFails = await this.incrWithTtl(ipRedisKey, input.windowSeconds);
    const state: FailCounterState = {
      userFails,
      ipFails,
      maxFails: input.maxFails,
    };
    return { blocked: isFailCounterBlocked(state), state };
  }

  async reset(input: {
    scope: FailCounterScope;
    userKey: string | null;
    ip?: string | null;
  }): Promise<void> {
    await this.ensureConnected();
    const keys: string[] = [];
    if (input.ip) keys.push(this.ipKey(input.scope, input.ip));
    if (input.userKey) keys.push(this.userKey(input.scope, input.userKey));
    if (keys.length) await this.redis.del(...keys);
  }

  /** Pure helper for unit tests without Redis. */
  previewNext(state: Pick<FailCounterState, "userFails" | "ipFails">) {
    return nextFailCounts(state);
  }

  /** Exposed for tests asserting key isolation. */
  keyFor(scope: FailCounterScope, kind: "user" | "ip", id: string): string {
    return kind === "user" ? this.userKey(scope, id) : this.ipKey(scope, id);
  }

  private userKey(scope: FailCounterScope, userKey: string): string {
    return `rl:fail:${scope}:user:${userKey}`;
  }

  private ipKey(scope: FailCounterScope, ip: string): string {
    return `rl:fail:${scope}:ip:${ip}`;
  }

  private async incrWithTtl(key: string, windowSeconds: number): Promise<number> {
    const count = await this.redis.incr(key);
    if (count === 1) {
      await this.redis.expire(key, windowSeconds);
    }
    return count;
  }

  private async ensureConnected(): Promise<void> {
    if (this.redis.status === "wait" || this.redis.status === "end") {
      await this.redis.connect();
    }
  }
}
