import { beforeEach, describe, expect, it, vi } from "vitest";
import { BadRequestException, ServiceUnavailableException } from "@nestjs/common";
import { LeadsService } from "./leads.service.js";

function makeService() {
  const store = {
    latestLeadConsentVersion: vi.fn(async () => "1"),
    findByContactHash: vi.fn(async () => null),
    insertNew: vi.fn(async () => ({
      id: "11111111-1111-1111-1111-111111111111",
    })),
    upsertByHash: vi.fn(),
  };
  const rates = {
    consume: vi.fn(async () => ({ blocked: false })),
  };
  const captcha = {
    verify: vi.fn(async () => true),
  };
  const settings = {
    getBusinessRule: vi.fn(async (code: string) => {
      if (code === "BR16") return { maxPerIpPerHour: 3, maxPerContactPerDay: 1 };
      if (code === "BR15") return { retainDays: 180 };
      throw new Error(code);
    }),
  };
  const invites = { issue: vi.fn() };
  const audit = { write: vi.fn(async () => undefined) };
  const config = {
    get: vi.fn((key: string) => {
      if (key === "LEADS_PUBLIC_ENABLED") return true;
      if (key === "PUBLIC_SITE_ORIGIN") return "http://localhost:4321";
      return undefined;
    }),
  };
  const service = new LeadsService(
    store as never,
    rates as never,
    captcha as never,
    settings as never,
    invites as never,
    audit as never,
    config as never,
  );
  return { service, store, rates, captcha, config, audit };
}

const body = {
  name: "Anna",
  contactKind: "telegram" as const,
  contactValue: "@anna",
  consent: true as const,
  consentVersion: "1",
};

describe("LeadsService.submitPublic", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects when leads disabled", async () => {
    const { service, config } = makeService();
    config.get.mockImplementation(((key: string) => {
      if (key === "LEADS_PUBLIC_ENABLED") return false;
      if (key === "PUBLIC_SITE_ORIGIN") return "http://localhost:4321";
      return undefined;
    }) as never);
    await expect(
      service.submitPublic({
        body,
        ip: "1.1.1.1",
        origin: "http://localhost:4321",
        bypassHeader: undefined,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it("rejects bad origin", async () => {
    const { service } = makeService();
    await expect(
      service.submitPublic({
        body,
        ip: "1.1.1.1",
        origin: "http://evil.test",
        bypassHeader: undefined,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("creates a new lead and returns ok", async () => {
    const { service, store, audit } = makeService();
    const result = await service.submitPublic({
      body,
      ip: "1.1.1.1",
      origin: "http://localhost:4321",
      bypassHeader: "x",
    });
    expect(result).toEqual({ ok: true });
    expect(store.insertNew).toHaveBeenCalled();
    expect(audit.write).toHaveBeenCalled();
  });

  it("upserts on duplicate contact without second insert", async () => {
    const { service, store } = makeService();
    store.findByContactHash.mockResolvedValue({
      id: "11111111-1111-1111-1111-111111111111",
      status: "new",
    } as never);
    const result = await service.submitPublic({
      body,
      ip: "1.1.1.1",
      origin: "http://localhost:4321",
      bypassHeader: "x",
    });
    expect(result).toEqual({ ok: true });
    expect(store.insertNew).not.toHaveBeenCalled();
    expect(store.upsertByHash).toHaveBeenCalled();
  });
});
