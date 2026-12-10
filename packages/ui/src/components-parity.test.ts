import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "components.css"),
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

describe("visual parity primitives CSS (spec 0057)", () => {
  it("uses pill CTAs and 16/9 event covers", () => {
    expect(ruleBody(".lcc-btn")).toMatch(/border-radius:\s*999px/);
    expect(ruleBody(".lcc-event-card__cover")).toMatch(/aspect-ratio:\s*16\s*\/\s*9/);
  });

  it("uses a floating frosted TabBar with a sliding thumb", () => {
    const bar = ruleBody(".lcc-tab-bar");
    expect(bar).toMatch(/border-radius:\s*999px/);
    expect(bar).toMatch(/backdrop-filter:\s*blur\(/);
    const thumb = ruleBody(".lcc-tab-bar__thumb");
    expect(thumb).toMatch(/transition:\s*transform/);
    const active = ruleBody(".lcc-tab--active");
    expect(active).toMatch(/background:\s*transparent/);
  });

  it("medals top rating rows", () => {
    expect(ruleBody(".lcc-row--medal")).toMatch(/background:/);
    expect(ruleBody(".lcc-row__rating-value")).toMatch(
      /font-family:\s*var\(--lcc-font-display\)/,
    );
  });
});
