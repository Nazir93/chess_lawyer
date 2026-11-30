import { describe, expect, it, vi, afterEach } from "vitest";
import { QueueHealthService } from "./queue-health.service.js";
import type { ConfigService } from "@nestjs/config";
import type { AppDatabase } from "../../db/db.module.js";

describe("QueueHealthService (AC-2)", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  function config(url: string): ConfigService {
    return {
      get: (key: string) => (key === "UPTIME_KUMA_PUSH_URL_QUEUE" ? url : undefined),
    } as unknown as ConfigService;
  }

  function dbWithOldest(oldest: Date | null): AppDatabase {
    return {
      select: () => ({
        from: () => ({
          where: async () => [{ oldest }],
        }),
      }),
    } as unknown as AppDatabase;
  }

  it("does not start a timer when push URL is empty", () => {
    const spy = vi.spyOn(globalThis, "setInterval");
    const service = new QueueHealthService(dbWithOldest(null), config(""));
    service.onModuleInit();
    expect(spy).not.toHaveBeenCalled();
  });

  it("pushes up when outbox is empty", async () => {
    const calls: string[] = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      calls.push(String(input));
      return new Response("ok");
    }) as typeof fetch;
    const service = new QueueHealthService(
      dbWithOldest(null),
      config("http://kuma.example/push/abc"),
    );
    await service.tick("http://kuma.example/push/abc");
    expect(calls[0]).toContain("status=up");
  });

  it("pushes down when oldest unpublished outbox is older than 5 minutes", async () => {
    const calls: string[] = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      calls.push(String(input));
      return new Response("ok");
    }) as typeof fetch;
    const old = new Date(Date.now() - 6 * 60_000);
    const service = new QueueHealthService(
      dbWithOldest(old),
      config("http://kuma.example/push/abc"),
    );
    await service.tick("http://kuma.example/push/abc");
    expect(calls[0]).toContain("status=down");
  });
});
