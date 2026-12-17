import { describe, expect, it } from "vitest";
import {
  CatalogMemberDetailSchema,
  CatalogMemberListItemSchema,
  MemberDetailSchema,
  PatchMemberNoteBodySchema,
  PromoteRegistrationBodySchema,
  VenueBodySchema,
} from "./index.js";

describe("desk extras contracts (spec 0081)", () => {
  it("caps metro at 80 and empty string becomes null (AC-3)", () => {
    const ok = VenueBodySchema.parse({
      name: "Зал",
      address: "Москва",
      metro: "Третьяковская",
    });
    expect(ok.metro).toBe("Третьяковская");

    expect(
      VenueBodySchema.parse({
        name: "Зал",
        address: "Москва",
        metro: "",
      }).metro,
    ).toBeNull();

    expect(() =>
      VenueBodySchema.parse({
        name: "Зал",
        address: "Москва",
        metro: "x".repeat(81),
      }),
    ).toThrow();
  });

  it("caps adminNote at 2000 and allows null (AC-4)", () => {
    expect(PatchMemberNoteBodySchema.parse({ adminNote: null })).toEqual({
      adminNote: null,
    });
    expect(PatchMemberNoteBodySchema.parse({ adminNote: "  note  " }).adminNote).toBe(
      "note",
    );
    expect(() =>
      PatchMemberNoteBodySchema.parse({ adminNote: "n".repeat(2001) }),
    ).toThrow();
  });

  it("keeps adminNote on member dossier but not on catalog (AC-4)", () => {
    expect("adminNote" in MemberDetailSchema.shape).toBe(true);
    expect("adminNote" in CatalogMemberListItemSchema.shape).toBe(false);
    expect("adminNote" in CatalogMemberDetailSchema.shape).toBe(false);
  });

  it("allows optional promote reason up to 500 (AC-1)", () => {
    expect(PromoteRegistrationBodySchema.parse({})).toEqual({});
    expect(PromoteRegistrationBodySchema.parse({ reason: "seat staff" })).toEqual({
      reason: "seat staff",
    });
    expect(() =>
      PromoteRegistrationBodySchema.parse({ reason: "r".repeat(501) }),
    ).toThrow();
  });
});
