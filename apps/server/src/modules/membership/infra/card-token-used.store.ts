import { Inject, Injectable } from "@nestjs/common";
import { Redis } from "ioredis";
import { VALKEY } from "../../../infra/valkey/valkey.module.js";

@Injectable()
export class CardTokenUsedStore {
  constructor(@Inject(VALKEY) private readonly redis: Redis) {}

  /** Returns true if this is the first consume (SET NX). */
  async consumeOnce(jti: string, ttlSeconds: number): Promise<boolean> {
    const key = `card:qr:used:${jti}`;
    const ttl = Math.max(1, Math.ceil(ttlSeconds));
    const res = await this.redis.set(key, "1", "EX", ttl, "NX");
    return res === "OK";
  }
}
