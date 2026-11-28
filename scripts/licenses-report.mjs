/**
 * Regenerates docs/handoff/licenses.md production dependency listing.
 * Usage: pnpm licenses:report
 */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outPath = resolve(root, "docs/handoff/licenses.md");

const header = `# Лицензии зависимостей и шрифтов

Регенерируется командой:

\`\`\`bash
pnpm licenses:report
\`\`\`

Неправите вручную блоки «Generated»; шрифты можно дополнять ниже.

## Шрифты (OFL)

- **Source Sans 3** (UI) — SIL Open Font License 1.1, файлы в \`packages/ui/fonts/\`
- **Source Serif 4** (display) — SIL Open Font License 1.1, файлы в \`packages/ui/fonts/\`
- Источник решения: \`docs/design/design.md\` (Q18)

## Generated production dependencies

`;

const result = spawnSync("pnpm", ["licenses", "list", "--json"], {
  cwd: root,
  encoding: "utf8",
  shell: true,
  maxBuffer: 40 * 1024 * 1024,
});

if (result.status !== 0) {
  console.error(result.stderr || result.stdout || "pnpm licenses list failed");
  process.exit(result.status ?? 1);
}

let parsed;
try {
  parsed = JSON.parse(result.stdout);
} catch {
  console.error("Could not parse pnpm licenses JSON");
  process.exit(1);
}

const rows = [];

/** pnpm licenses list --json → { [license: string]: Package[] } */
if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
  for (const [licenseKey, packages] of Object.entries(parsed)) {
    if (!Array.isArray(packages)) continue;
    for (const pkg of packages) {
      const versions = Array.isArray(pkg.versions)
        ? pkg.versions
        : [pkg.version].filter(Boolean);
      for (const version of versions.length ? versions : [""]) {
        rows.push({
          name: pkg.name ?? "unknown",
          version: String(version),
          license: pkg.license ?? licenseKey,
        });
      }
    }
  }
}

const uniq = new Map();
for (const row of rows) {
  const key = `${row.name}@${row.version}`;
  if (!uniq.has(key)) uniq.set(key, row);
}

const sorted = [...uniq.values()].sort((a, b) => a.name.localeCompare(b.name));

if (sorted.length === 0) {
  console.error("No license rows parsed; refusing to overwrite licenses.md");
  process.exit(1);
}

const table = [
  "| Package | Version | License |",
  "| --- | --- | --- |",
  ...sorted.map((r) => `| \`${r.name}\` | ${r.version || "—"} | ${r.license} |`),
  "",
  `_Generated ${new Date().toISOString().slice(0, 10)}. Via \`pnpm licenses list --json\`._`,
  "",
].join("\n");

writeFileSync(outPath, header + table, "utf8");
console.log(`Wrote ${sorted.length} license rows to ${outPath}`);
