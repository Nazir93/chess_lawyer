import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** apps/server/src/db/seed/demo → repo root (up 6). */
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../../..");

describe("pilot acceptance surfaces (spec 0033)", () => {
  it("CI quality job runs handoff:hygiene (AC-5)", () => {
    const ci = readFileSync(resolve(repoRoot, ".github/workflows/ci.yml"), "utf8");
    expect(ci).toMatch(/pnpm handoff:hygiene/);
  });

  it("dry-run log has author and human executor fields (AC-1)", () => {
    const text = readFileSync(resolve(repoRoot, "docs/handoff/dry-run-log.md"), "utf8");
    expect(text).toMatch(/Автор handoff/);
    expect(text).toMatch(/Исполнитель \(человек\)/);
    expect(text).toMatch(/Reviewer tick/);
    expect(text).toMatch(/\*\*pass\*\*/);
  });

  it("pilot-runbook cites Q01/Q33, noindex, staging auth, metrics non-goal (AC-4,6,7,8)", () => {
    const text = readFileSync(
      resolve(repoRoot, "docs/handoff/pilot-runbook.md"),
      "utf8",
    );
    expect(text).toMatch(/Q01/);
    expect(text).toMatch(/Q33/);
    expect(text).toMatch(/без.*индекс|noindex|NFR15/i);
    expect(text).toMatch(/DEV_SESSION_ISSUER/);
    expect(text).toMatch(/APP_ENV=local|local-only|запрещён/i);
    expect(text).toMatch(/staging.*bot|Отдельный \*\*staging\*\* bot/i);
    expect(text).toMatch(/вне.*repo acceptance|Метрики пилота/i);
  });

  it("ships pilot runbook and customer blockers", () => {
    for (const rel of [
      "docs/handoff/pilot-runbook.md",
      "docs/handoff/customer-blockers.md",
      "docs/specs/0033-pilot-acceptance/index.md",
      "docs/specs/0033-pilot-acceptance/verify.md",
    ]) {
      expect(existsSync(resolve(repoRoot, rel)), rel).toBe(true);
    }
  });
});
