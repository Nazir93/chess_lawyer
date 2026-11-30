import { describe, expect, it } from "vitest";
import { extractPlaceholders, renderTemplate } from "./default-templates.js";

describe("renderTemplate", () => {
  it("replaces known placeholders; null → empty; unknown left intact", () => {
    expect(
      renderTemplate(
        "{{title}}\n{{reason}} {{unknown}}",
        { title: "Hi", reason: null },
        ["title", "reason"],
      ),
    ).toBe("Hi\n {{unknown}}");
  });

  it("is single-pass", () => {
    expect(renderTemplate("{{a}}", { a: "{{b}}", b: "x" }, ["a", "b"])).toBe("{{b}}");
  });
});

describe("extractPlaceholders", () => {
  it("lists names", () => {
    expect(extractPlaceholders("{{title}} {{body}}")).toEqual(["title", "body"]);
  });
});
