import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "components.css"),
  "utf8",
);

describe("visual parity primitives CSS (spec 0057)", () => {
  it("uses pill CTAs and 16/9 event covers", () => {
    expect(css).toMatch(/\.lcc-btn\s*\{[\s\S]*border-radius:\s*999px/);
    expect(css).toMatch(
      /\.lcc-event-card__cover\s*\{[\s\S]*aspect-ratio:\s*16\s*\/\s*9/,
    );
  });

  it("keeps TabBar active glow without pill fill", () => {
    expect(css).toMatch(
      /\.lcc-tab--active\s*\{[\s\S]*background:\s*transparent[\s\S]*text-shadow/,
    );
  });

  it("medals top rating rows", () => {
    expect(css).toMatch(/\.lcc-row--medal\s*\{/);
    expect(css).toMatch(/\.lcc-row__rating-value\s*\{[\s\S]*font-display/);
  });
});
