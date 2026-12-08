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

describe("visual parity auth/install CSS (spec 0057 Phase D)", () => {
  it("styles auth shell panels and install steps", () => {
    expect(ruleBody(".shell--auth")).toMatch(/box-sizing:\s*border-box/);
    expect(ruleBody(".shell--auth")).toMatch(/max-width/);
    expect(ruleBody(".auth-panel")).toMatch(/box-sizing:\s*border-box/);
    expect(ruleBody(".auth-panel")).toMatch(/border-radius/);
    expect(ruleBody(".auth-panel")).toMatch(/background:\s*var\(--lcc-surface\)/);
    expect(ruleBody(".install-steps")).toMatch(/box-sizing:\s*border-box/);
    expect(ruleBody(".install-steps")).toMatch(/border-radius/);
    expect(ruleBody(".application-status__badge")).toMatch(/border-radius:\s*999px/);
  });
});
