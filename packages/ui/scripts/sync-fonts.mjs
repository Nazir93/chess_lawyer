import { copyFileSync, mkdirSync, existsSync, readdirSync, unlinkSync } from "node:fs";
import { dirname, join, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const outDir = join(root, "fonts");
mkdirSync(outDir, { recursive: true });

function pkgDir(name) {
  return dirname(require.resolve(`${name}/package.json`));
}

function listWoff2(fromDir) {
  const files = [];
  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (entry.name.endsWith(".woff2")) files.push(p);
    }
  }
  walk(fromDir);
  return files;
}

/** Exact subset match: `-latin-wght-normal`, not `-latin-ext-`. */
function pickExact(files, subsetToken, styleToken) {
  const needle = `-${subsetToken}-${styleToken}-normal.woff2`;
  const hit = files.find(
    (f) => basename(f).endsWith(needle) || basename(f).includes(needle),
  );
  if (!hit) {
    const loose = files.find(
      (f) =>
        basename(f).includes(`-${subsetToken}-`) &&
        basename(f).includes(`-${styleToken}-`) &&
        basename(f).includes("-normal") &&
        !basename(f).includes(`${subsetToken}-ext`) &&
        (subsetToken.includes("ext") || !basename(f).includes("-ext-")),
    );
    if (!loose) throw new Error(`No font for subset ${subsetToken} / ${styleToken}`);
    return loose;
  }
  return hit;
}

function copyOfl(fromDir, destName) {
  for (const name of ["OFL.txt", "LICENSE", "LICENSE.txt"]) {
    const p = join(fromDir, name);
    if (existsSync(p)) {
      copyFileSync(p, join(outDir, destName));
      console.log("copied", p, "->", destName);
      return;
    }
  }
}

const sans = pkgDir("@fontsource-variable/source-sans-3");
const serif = pkgDir("@fontsource-variable/source-serif-4");
const sansFiles = listWoff2(sans);
const serifFiles = listWoff2(serif);

const jobs = [
  [pickExact(sansFiles, "latin", "wght"), "source-sans-3-latin.woff2"],
  [pickExact(sansFiles, "latin-ext", "wght"), "source-sans-3-latin-ext.woff2"],
  [pickExact(sansFiles, "cyrillic", "wght"), "source-sans-3-cyrillic.woff2"],
  [pickExact(serifFiles, "latin", "standard"), "source-serif-4-latin.woff2"],
  [pickExact(serifFiles, "latin-ext", "standard"), "source-serif-4-latin-ext.woff2"],
  [pickExact(serifFiles, "cyrillic", "standard"), "source-serif-4-cyrillic.woff2"],
];

for (const stale of readdirSync(outDir)) {
  if (stale.endsWith(".woff2") || stale.startsWith("OFL-")) {
    unlinkSync(join(outDir, stale));
  }
}

for (const [src, dest] of jobs) {
  copyFileSync(src, join(outDir, dest));
  console.log(
    "copied",
    basename(src),
    "->",
    dest,
    `(${require("node:fs").statSync(src).size} bytes)`,
  );
}

copyOfl(sans, "OFL-source-sans-3.txt");
copyOfl(serif, "OFL-source-serif-4.txt");
