import { describe, expect, it } from "vitest";
import { CreateEventBodySchema, PatchEventBodySchema } from "./index.js";

const base = {
  type: "club_night" as const,
  venueId: "11111111-1111-4111-8111-111111111111",
  startAt: "2026-12-20T18:00:00.000Z",
};

describe("CreateEventBodySchema privacyPolicyAck (spec 0073)", () => {
  it("requires privacyPolicyAck true on create", () => {
    expect(() => CreateEventBodySchema.parse(base)).toThrow();
    expect(() =>
      CreateEventBodySchema.parse({ ...base, privacyPolicyAck: false }),
    ).toThrow();
    expect(
      CreateEventBodySchema.parse({ ...base, privacyPolicyAck: true }),
    ).toMatchObject({ privacyPolicyAck: true, type: "club_night" });
  });

  it("keeps patch free of privacyPolicyAck", () => {
    expect(PatchEventBodySchema.parse({ title: "Вечер" })).toEqual({
      title: "Вечер",
    });
  });

  it("still requires tournament object for tournament type", () => {
    expect(() =>
      CreateEventBodySchema.parse({
        ...base,
        type: "tournament",
        privacyPolicyAck: true,
      }),
    ).toThrow();
  });

  it("accepts optional nullable coverFileId on create and patch (0080)", () => {
    const coverFileId = "22222222-2222-4222-8222-222222222222";
    expect(
      CreateEventBodySchema.parse({
        ...base,
        privacyPolicyAck: true,
        coverFileId,
      }),
    ).toMatchObject({ coverFileId });
    expect(
      CreateEventBodySchema.parse({
        ...base,
        privacyPolicyAck: true,
        coverFileId: null,
      }),
    ).toMatchObject({ coverFileId: null });
    expect(PatchEventBodySchema.parse({ coverFileId: null })).toEqual({
      coverFileId: null,
    });
    expect(() => PatchEventBodySchema.parse({ coverFileId: "not-a-uuid" })).toThrow();
  });
});
