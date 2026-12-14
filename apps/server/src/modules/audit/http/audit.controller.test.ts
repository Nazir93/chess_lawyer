import { UnprocessableEntityException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { AuditController } from "./audit.controller.js";

function mockDb() {
  const insert = vi.fn();
  const limit = vi.fn(async () => []);
  const orderBy = vi.fn(() => ({ limit }));
  const where = vi.fn(() => ({ orderBy }));
  const from = vi.fn(() => ({ where }));
  const select = vi.fn(() => ({ from }));
  return { db: { select, insert }, insert, where };
}

describe("AuditController", () => {
  it("does not write an audit row on GET (AC-7)", async () => {
    const { db, insert } = mockDb();
    const controller = new AuditController(db as never);
    await controller.list();
    expect(insert).not.toHaveBeenCalled();
  });

  it("rejects an invalid from date with 422", async () => {
    const { db } = mockDb();
    const controller = new AuditController(db as never);
    await expect(
      controller.list(
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        "not-a-date",
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    try {
      await controller.list(
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        "not-a-date",
      );
    } catch (err) {
      expect((err as UnprocessableEntityException).getResponse()).toMatchObject({
        code: "audit_from_invalid",
      });
    }
  });

  it("rejects an invalid to date with 422", async () => {
    const { db } = mockDb();
    const controller = new AuditController(db as never);
    try {
      await controller.list(
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        "nope",
      );
      expect.unreachable();
    } catch (err) {
      expect((err as UnprocessableEntityException).getResponse()).toMatchObject({
        code: "audit_to_invalid",
      });
    }
  });
});
