import {
  Injectable,
  OnModuleDestroy,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Redis } from "ioredis";
import type { AppEnv } from "../../../env.js";

@Injectable()
export class LeadRateStore implements OnModuleDestroy {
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

  /**
   * Increment fixed-window counters. Returns blocked=true if either limit exceeded
   * after increment (caller should treat as 429). Fail-closed if Valkey is down.
   */
  async consume(input: {
    ip: string;
    contactHash: string;
    maxPerIpPerHour: number;
    maxPerContactPerDay: number;
    skipContactQuota?: boolean;
    now?: Date;
  }): Promise<{ blocked: boolean }> {
    try {
      await this.ensureConnected();
      const now = input.now ?? new Date();
      const hourKey = `lead:ip:${input.ip}:${hourBucket(now)}`;
      const dayKey = `lead:contact:${input.contactHash}:${dayBucket(now)}`;

      const ipCount = await this.incrWithTtl(hourKey, 3600);
      if (ipCount > input.maxPerIpPerHour) {
        return { blocked: true };
      }
      if (!input.skipContactQuota) {
        const contactCount = await this.incrWithTtl(dayKey, 86400);
        if (contactCount > input.maxPerContactPerDay) {
          return { blocked: true };
        }
      }
      return { blocked: false };
    } catch {
      throw new ServiceUnavailableException({
        code: "rate_store_unavailable",
        message: "Rate limit store unavailable",
      });
    }
  }

  private async incrWithTtl(key: string, ttlSec: number): Promise<number> {
    const count = await this.redis.incr(key);
    if (count === 1) {
      await this.redis.expire(key, ttlSec);
    }
    return count;
  }

  private async ensureConnected(): Promise<void> {
    if (this.redis.status === "wait" || this.redis.status === "end") {
      await this.redis.connect();
    }
  }
}

function hourBucket(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const h = String(d.getUTCHours()).padStart(2, "0");
  return `${y}${m}${day}${h}`;
}

function dayBucket(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}
