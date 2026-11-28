import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** apps/server/src/db/seed/demo → repo root (up 6). */
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../../..");

describe("handoff pack surfaces (spec 0032)", () => {
  it("ships required handoff and acceptance files", () => {
    const required = [
      "docs/handoff/index.md",
      "docs/handoff/run-local.md",
      "docs/handoff/deploy.md",
      "docs/handoff/schema.md",
      "docs/handoff/demo-data.md",
      "docs/handoff/admin-guide.md",
      "docs/handoff/organizer-guide.md",
      "docs/handoff/design.md",
      "docs/handoff/third-parties.md",
      "docs/handoff/licenses.md",
      "docs/handoff/dry-run-log.md",
      "docs/acceptance/uc-checklist.md",
      "docs/acceptance/qa-checklist.md",
      "docs/acceptance/defects.md",
    ];
    for (const rel of required) {
      expect(existsSync(resolve(repoRoot, rel)), rel).toBe(true);
    }
  });

  it("UC checklist has stable IDs for UC01–UC07", () => {
    const text = readFileSync(
      resolve(repoRoot, "docs/acceptance/uc-checklist.md"),
      "utf8",
    );
    for (const uc of ["UC01", "UC02", "UC03", "UC04", "UC05", "UC06", "UC07"]) {
      expect(text).toMatch(new RegExp(`${uc}-AC1`));
    }
  });

  it("QA checklist covers BR01–BR18 and security bullets", () => {
    const text = readFileSync(
      resolve(repoRoot, "docs/acceptance/qa-checklist.md"),
      "utf8",
    );
    expect(text).toMatch(/BR01–BR18/);
    expect(text).toMatch(/Чужие идентификаторы/);
    expect(text).toMatch(/Rate limit/i);
  });

  it("design handoff cites Q18 Assumed and no Figma for MVP", () => {
    const text = readFileSync(resolve(repoRoot, "docs/handoff/design.md"), "utf8");
    expect(text).toMatch(/Q18/);
    expect(text).toMatch(/Figma/i);
    expect(text).toMatch(/Assumed/i);
  });
});
