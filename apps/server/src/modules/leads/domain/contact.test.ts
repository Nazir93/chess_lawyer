import { describe, expect, it } from "vitest";
import { contactHashFor, normalizeContact } from "./contact.js";

describe("normalizeContact", () => {
  it("strips @ and lowercases telegram", () => {
    expect(normalizeContact("telegram", "@Alice_Bot")).toBe("alice_bot");
  });

  it("normalizes RU mobile 8… to 7…", () => {
    expect(normalizeContact("phone", "+7 (916) 123-45-67")).toBe("79161234567");
    expect(normalizeContact("phone", "8 916 123-45-67")).toBe("79161234567");
  });
});

describe("contactHashFor", () => {
  it("is stable for equivalent telegram values", () => {
    expect(contactHashFor("telegram", "@Foo")).toBe(contactHashFor("telegram", "foo"));
  });
});
