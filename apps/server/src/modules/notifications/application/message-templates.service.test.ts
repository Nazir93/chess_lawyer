import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import { MessageTemplatesService } from "./message-templates.service.js";

function makeService() {
  const store = {
    listAll: vi.fn(async () => []),
    findByKey: vi.fn(
      async (): Promise<{
        key: string;
        body: string;
        updatedAt: Date;
        updatedBy: string | null;
      } | null> => null,
    ),
    upsertBody: vi.fn(
      async (input: {
        key: string;
        body: string;
        afterWrite?: (tx: unknown, row: unknown) => Promise<void>;
      }) => {
        const r = {
          key: input.key,
          body: input.body,
          updatedAt: new Date("2026-11-28T10:00:00.000Z"),
          updatedBy: "actor",
        };
        if (input.afterWrite) await input.afterWrite({}, r);
        return r;
      },
    ),
    seedDefaults: vi.fn(async () => 0),
  };
  const audit = { write: vi.fn(async () => undefined) };
  const service = new MessageTemplatesService(store as never, audit as never);
  return { service, store, audit };
}

describe("MessageTemplatesService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists registry keys with defaultBody when DB empty", async () => {
    // covers: AC-4
    const { service } = makeService();
    const { items } = await service.list();
    expect(items.some((i) => i.key === "club.announcement")).toBe(true);
    const club = items.find((i) => i.key === "club.announcement")!;
    expect(club.defaultBody).toContain("{{title}}");
    expect(club.wired).toBe(true);
    const announce = items.find((i) => i.key === "event.announce")!;
    expect(announce.wired).toBe(false);
  });

  it("patches body and audits", async () => {
    // covers: AC-4
    const { service, store, audit } = makeService();
    const item = await service.patch(
      "club.announcement",
      "{{title}}\n{{body}}",
      "actor-1",
    );
    expect(item.body).toBe("{{title}}\n{{body}}");
    expect(store.upsertBody).toHaveBeenCalled();
    expect(audit.write).toHaveBeenCalled();
  });

  it("rejects unknown placeholders", async () => {
    // covers: AC-4
    const { service } = makeService();
    await expect(
      service.patch("club.announcement", "{{title}} {{oops}}", "actor"),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it("404 for unknown key", async () => {
    // covers: AC-4
    const { service } = makeService();
    await expect(service.patch("does.not.exist", "x", "actor")).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("resolveBody falls back to DEFAULT_TEMPLATES from DB miss", async () => {
    // covers: AC-4
    const { service } = makeService();
    await expect(service.resolveBody("club.announcement")).resolves.toContain(
      "{{title}}",
    );
    await expect(
      service.render("club.announcement", { title: "Hi", body: "B" }),
    ).resolves.toBe("Hi\n\nB");
  });

  it("render uses DB body so worker sees api patches", async () => {
    // covers: AC-4 (review blocker)
    const { service, store } = makeService();
    store.findByKey.mockResolvedValue({
      key: "club.announcement",
      body: "DB {{title}}",
      updatedAt: new Date(),
      updatedBy: null,
    });
    await expect(
      service.render("club.announcement", { title: "X", body: "" }),
    ).resolves.toBe("DB X");
  });
});
