import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(import.meta.url), "../../../../../..");

describe("privacy documents seed source", () => {
  it("embeds operator seed wording gated on Q33 drafts", () => {
    const src = readFileSync(
      resolve(fileURLToPath(import.meta.url), "../privacy-documents.ts"),
      "utf8",
    );
    expect(src).toMatch(/Оператор:/);
    expect(src).toMatch(/Q33/);
  });

  it("ASVS L2 checklist file exists at docs/security/asvs-l2.md", () => {
    const path = resolve(root, "docs/security/asvs-l2.md");
    const body = readFileSync(path, "utf8");
    expect(body).toMatch(/ASVS 4\.0\.3/);
    expect(body).toMatch(/feature 5/i);
  });
});
