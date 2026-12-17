import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "styles.css"),
  "utf8",
);

function ruleBody(selector: string): string {
  const re = new RegExp(
    `${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`,
  );
  const match = css.match(re);
  expect(match?.[1], `missing rule ${selector}`).toBeTruthy();
  return match![1]!;
}

describe("admin visual parity CSS (spec 0058)", () => {
  it("styles panel list filters and A06 toggle cards", () => {
    expect(ruleBody(".admin-panel")).toMatch(/box-sizing:\s*border-box/);
    expect(ruleBody(".admin-panel")).toMatch(/background:\s*var\(--lcc-surface\)/);
    expect(ruleBody(".admin-list")).toMatch(/list-style:\s*none/);
    expect(ruleBody(".admin-toggle-card")).toMatch(/display:\s*flex/);
    expect(ruleBody(".admin-toggle-card")).toMatch(
      /border-radius:\s*var\(--lcc-radius-lg\)/,
    );
    expect(ruleBody(".admin-field")).toMatch(/display:\s*grid/);
    expect(ruleBody(".results-game-row")).toMatch(/display:\s*grid/);
  });

  it("keeps @lcc/ui Button and Switch out of raw button chrome", () => {
    expect(css).toMatch(
      /:where\(button\):not\(\.lcc-btn\):not\(\.lcc-switch\):not\(\.lcc-icon-btn\)/,
    );
    expect(css).toMatch(/\.lcc-btn:disabled/);
    expect(css).not.toMatch(
      /\.stack button\[type="button"\]\s*\{[^}]*background:\s*var\(--lcc-primary\)/,
    );
  });

  it("avoids ad hoc hex and foreign display fonts", () => {
    expect(css).not.toMatch(/#9b1c1c|#b45309|#fff\b/i);
    expect(css).not.toMatch(/Cormorant|Segoe UI/i);
  });

  it("keeps elevated auth stage and emerald rail", () => {
    expect(css).toMatch(/\.admin-auth-stage/);
    expect(css).toMatch(/\.admin-rail/);
    expect(ruleBody(".admin-auth-card")).toMatch(/backdrop-filter/);
  });

  it("draws surfaces without outlines", () => {
    expect(css).not.toMatch(/border:\s*1px solid/);
    expect(css).not.toMatch(/outline:\s*1px solid/);
    expect(css).not.toMatch(/box-shadow:\s*inset 0 0 0 1px/);
    expect(ruleBody(".admin-panel")).toMatch(/border:\s*none/);
    expect(ruleBody(".admin-auth-card")).toMatch(/border:\s*none/);
  });
});
