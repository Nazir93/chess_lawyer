import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const openapiPath = join(root, "../openapi.json");
const generateScript = join(root, "generate-openapi.mjs");

execFileSync(process.execPath, [generateScript], {
  stdio: "inherit",
  cwd: join(root, ".."),
});

const parsed = JSON.parse(readFileSync(openapiPath, "utf8"));
if (!parsed.openapi || !parsed.info || !parsed.paths || !parsed.components) {
  console.error("generated openapi.json is incomplete");
  process.exit(1);
}

if (process.env.CI === "true") {
  try {
    execFileSync("git", ["diff", "--exit-code", "--", openapiPath], {
      stdio: "inherit",
      cwd: join(root, "../../.."),
    });
  } catch {
    console.error(
      "openapi.json is out of date. Run `pnpm contracts:openapi` and commit the result.",
    );
    process.exit(1);
  }
}

console.log("openapi.json is generated from Zod schemas and up to date");
