import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { applyThemeRoot } from "./theme-root.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "").trim();
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: string, b: string): number {
  const l1 = luminance(a);
  const l2 = luminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function resolveToken(css: string, themeBlock: string, name: string): string {
  const block =
    themeBlock === "light"
      ? css.match(/:root,\s*:root\[data-theme="light"\][\s\S]*?\{([\s\S]*?)\n\}/)?.[1]
      : css.match(/:root\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/)?.[1];
  if (!block) throw new Error(`no ${themeBlock} block`);
  const brand: Record<string, string> = {
    "--lcc-emerald": "#142b25",
    "--lcc-champagne": "#c6a66d",
    "--lcc-ivory": "#f4f0e8",
    "--lcc-graphite": "#252a2b",
  };
  const direct = block.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]?.trim();
  if (!direct) throw new Error(`missing ${name}`);
  if (direct.startsWith("var(")) {
    const ref = direct.slice(4, -1).trim();
    return brand[ref] ?? resolveToken(css, themeBlock, ref);
  }
  return direct;
}

describe("design tokens", () => {
  it("ships correct latin + cyrillic font files (not ext-only)", () => {
    const latin = join(root, "fonts/source-sans-3-latin.woff2");
    const cyr = join(root, "fonts/source-sans-3-cyrillic.woff2");
    expect(existsSync(latin)).toBe(true);
    expect(existsSync(cyr)).toBe(true);
    expect(statSync(cyr).size).toBeGreaterThan(12_000);
    expect(existsSync(join(root, "fonts/source-serif-4-latin.woff2"))).toBe(true);
    expect(existsSync(join(root, "fonts/OFL-source-sans-3.txt"))).toBe(true);
  });

  it("theme.css disables skeleton animation under reduced motion", () => {
    const css = readFileSync(join(root, "src/theme.css"), "utf8");
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce/);
    expect(css).toMatch(/\.lcc-skeleton[\s\S]*animation:\s*none/);
  });

  it("meets AA for light pairs from theme.css", () => {
    const css = readFileSync(join(root, "src/theme.css"), "utf8");
    const fg = resolveToken(css, "light", "--lcc-fg");
    const bg = resolveToken(css, "light", "--lcc-bg");
    const muted = resolveToken(css, "light", "--lcc-muted");
    const primary = resolveToken(css, "light", "--lcc-primary");
    const onPrimary = resolveToken(css, "light", "--lcc-on-primary");
    const borderStrong = resolveToken(css, "light", "--lcc-border-strong");
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(muted, bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(onPrimary, primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(borderStrong, bg)).toBeGreaterThanOrEqual(3);
    const champagne = "#c6a66d";
    expect(contrast(champagne, bg)).toBeLessThan(4.5);
  });

  it("meets AA for dark pairs from theme.css", () => {
    const css = readFileSync(join(root, "src/theme.css"), "utf8");
    const fg = resolveToken(css, "dark", "--lcc-fg");
    const bg = resolveToken(css, "dark", "--lcc-bg");
    const primary = resolveToken(css, "dark", "--lcc-primary");
    const onPrimary = resolveToken(css, "dark", "--lcc-on-primary");
    const borderStrong = resolveToken(css, "dark", "--lcc-border-strong");
    const surface = resolveToken(css, "dark", "--lcc-surface");
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(onPrimary, primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(borderStrong, surface)).toBeGreaterThanOrEqual(3);
  });

  it("applyThemeRoot sets html data attributes", () => {
    const prev = globalThis.document;
    const el = { dataset: {} as Record<string, string | undefined> };
    (globalThis as { document: { documentElement: typeof el } }).document = {
      documentElement: el,
    };
    applyThemeRoot("dark", "compact");
    expect(el.dataset.theme).toBe("dark");
    expect(el.dataset.density).toBe("compact");
    applyThemeRoot("light", "default");
    expect(el.dataset.theme).toBe("light");
    expect(el.dataset.density).toBeUndefined();
    (globalThis as { document: typeof prev }).document = prev;
  });
});
