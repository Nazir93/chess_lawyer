/**
 * Spec 0032 AC-7: seed allowlist integrity, optional denylist, index links,
 * no dump markers, no secrets in handoff.
 */
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { resolve, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
let failed = false;

function fail(msg) {
  console.error(`FAIL: ${msg}`);
  failed = true;
}

function walkFiles(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "dist" || name === ".git") continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walkFiles(p, acc);
    else acc.push(p);
  }
  return acc;
}

function read(p) {
  return readFileSync(p, "utf8");
}

const indexPath = resolve(root, "docs/handoff/index.md");
if (!existsSync(indexPath)) {
  fail("docs/handoff/index.md missing");
} else {
  const index = read(indexPath);
  const requiredSnippets = [
    "run-local.md",
    "deploy.md",
    "admin-guide.md",
    "organizer-guide.md",
    "dry-run-log.md",
    "pilot-runbook.md",
    "customer-blockers.md",
    "design.md",
    "schema.md",
    "demo-data.md",
    "third-parties.md",
    "licenses.md",
    "uc-checklist.md",
    "qa-checklist.md",
    "defects.md",
    "TODO(customer)",
    "60 дней",
    "портфолио",
  ];
  for (const snip of requiredSnippets) {
    if (!index.includes(snip)) {
      fail(`docs/handoff/index.md missing required mention: ${snip}`);
    }
  }

  const linkRe = /\[[^\]]*]\(([^)]+)\)/g;
  let m;
  while ((m = linkRe.exec(index))) {
    let rel = m[1].trim();
    if (
      rel.startsWith("http://") ||
      rel.startsWith("https://") ||
      rel.startsWith("#")
    ) {
      continue;
    }
    const hash = rel.indexOf("#");
    if (hash >= 0) rel = rel.slice(0, hash);
    if (!rel.startsWith("./") && !rel.startsWith("../")) continue;
    const target = resolve(dirname(indexPath), rel);
    if (!existsSync(target)) fail(`broken handoff link: ${m[1]}`);
  }
}

const handoffFiles = walkFiles(resolve(root, "docs/handoff"));
for (const f of handoffFiles) {
  if (!f.endsWith(".md") && !f.endsWith(".sql")) continue;
  const text = read(f);
  if (
    /^COPY public\./m.test(text) ||
    /^-- Data for Name:/m.test(text) ||
    /\bINSERT INTO \w+ VALUES \(/i.test(text)
  ) {
    fail(`production dump marker in ${relative(root, f)}`);
  }
}

const datasetPath = resolve(root, "apps/server/src/db/seed/demo/dataset.ts");
if (!existsSync(datasetPath)) {
  fail("demo dataset.ts missing");
}

const allowlist = new Set();
if (existsSync(datasetPath)) {
  const ds = read(datasetPath);
  if (!/DEMO_NAME_ALLOWLIST/.test(ds)) {
    fail("DEMO_NAME_ALLOWLIST missing from dataset.ts");
  }
  if (!/9000000001/.test(ds) || !/9000000012/.test(ds)) {
    fail("reserved telegram id range incomplete");
  }
  const nameRe = /displayName:\s*"([^"]+)"/g;
  let nm;
  while ((nm = nameRe.exec(ds))) {
    allowlist.add(nm[1]);
  }
  if (allowlist.size < 12) {
    fail(`expected ≥12 demo displayName entries, got ${allowlist.size}`);
  }
}

/** Optional plaintext denylist (gitignored). Never commit real reference names. */
const denylistPath = resolve(root, "docs/design/references/.name-denylist");
const banned = new Set();
if (existsSync(denylistPath)) {
  for (const line of read(denylistPath).split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    banned.add(t);
  }
}

const personLike = /[А-ЯЁ][а-яё]{2,}(?:\s+[А-ЯЁ][а-яё]{2,})+/g;

const scopeDirs = [
  resolve(root, "apps/server/src/db/seed"),
  resolve(root, "docs/handoff"),
  resolve(root, "docs/acceptance"),
];
const scopeFiles = scopeDirs.flatMap((d) => walkFiles(d));
for (const dist of [
  resolve(root, "apps/web/dist"),
  resolve(root, "apps/admin/dist"),
  resolve(root, "apps/site/dist"),
]) {
  if (existsSync(dist)) scopeFiles.push(...walkFiles(dist));
}
const changelog = resolve(root, "CHANGELOG.md");
if (existsSync(changelog)) scopeFiles.push(changelog);

for (const f of scopeFiles) {
  if (!/\.(ts|tsx|js|mjs|md|json|css|html)$/.test(f)) continue;
  const rel = relative(root, f);
  if (rel.includes(join("docs", "design", "references"))) continue;
  const text = read(f);
  for (const name of banned) {
    if (text.includes(name)) {
      fail(`denylist name "${name}" found in ${rel}`);
    }
  }
  // In seed sources, every multi-word Cyrillic person-like string must be allowlisted.
  if (rel.includes(join("apps", "server", "src", "db", "seed"))) {
    let pm;
    const re = new RegExp(personLike.source, "g");
    while ((pm = re.exec(text))) {
      const token = pm[0];
      if (!allowlist.has(token) && !/вымышленн/i.test(token)) {
        // Allow phrases that are not people (addresses etc. without two name parts from allowlist).
        if (
          /Москва|улица|Патриаршие|Полянка|Арбат|Клубный|Переговорная|Библиотека|Демо/.test(
            token,
          )
        ) {
          continue;
        }
        fail(`seed person-like "${token}" not in DEMO allowlist (${rel})`);
      }
    }
  }
}

for (const f of handoffFiles) {
  if (!f.endsWith(".md")) continue;
  const text = read(f);
  if (/-----BEGIN (RSA |OPENSSH |PRIVATE )?KEY-----/.test(text)) {
    fail(`private key material in ${relative(root, f)}`);
  }
  if (/TELEGRAM_BOT_TOKEN=\d+:[A-Za-z0-9_-]{20,}/.test(text)) {
    fail(`bot token-like secret in ${relative(root, f)}`);
  }
}

if (failed) {
  process.exit(1);
}
console.log(
  `handoff hygiene OK (allowlist=${allowlist.size}, denylist=${banned.size}${existsSync(denylistPath) ? "" : ", denylist file absent — structural allowlist only"})`,
);
