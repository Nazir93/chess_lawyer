import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("WdlBar styles (spec 0041 player stats)", () => {
  const css = readFileSync(join(root, "src/components.css"), "utf8");

  it("defines the progress track and legend dots", () => {
    expect(css).toContain(".lcc-wdl__track");
    expect(css).toContain(".lcc-wdl__seg--w");
    expect(css).toContain(".lcc-wdl__seg--d");
    expect(css).toContain(".lcc-wdl__seg--l");
    expect(css).toContain(".lcc-wdl__dot--w");
    expect(css).toContain(".lcc-wdl__legend");
  });

  it("keeps Montserrat as the UI font token", () => {
    const theme = readFileSync(join(root, "src/theme.css"), "utf8");
    expect(theme).toMatch(/--lcc-font-ui:\s*"Montserrat"/);
  });
});
