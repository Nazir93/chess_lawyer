import { UnprocessableEntityException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FilesService } from "./files.service.js";

describe("FilesService.assertVenueFile (0080 AC-6)", () => {
  const store = {
    findById: vi.fn(),
  };
  let service: FilesService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new FilesService(store as never, {} as never, {} as never, {} as never);
  });

  it("accepts an active venue file", async () => {
    store.findById.mockResolvedValue({
      id: "f1",
      kind: "venue",
      deletedAt: null,
    });
    await expect(service.assertVenueFile("f1")).resolves.toBeUndefined();
  });

  it("rejects missing, deleted, or non-venue files with file_invalid_cover", async () => {
    store.findById.mockResolvedValue(null);
    await expect(service.assertVenueFile("missing")).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );

    store.findById.mockResolvedValue({
      id: "f2",
      kind: "venue",
      deletedAt: new Date(),
    });
    try {
      await service.assertVenueFile("f2");
      expect.fail("expected throw");
    } catch (err) {
      expect(err).toBeInstanceOf(UnprocessableEntityException);
      expect((err as UnprocessableEntityException).getResponse()).toMatchObject({
        code: "file_invalid_cover",
      });
    }

    store.findById.mockResolvedValue({
      id: "f3",
      kind: "avatar",
      deletedAt: null,
    });
    await expect(service.assertVenueFile("f3")).rejects.toMatchObject({
      response: { code: "file_invalid_cover" },
    });
  });
});
