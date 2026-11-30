# Review, feat/tooling, 2026-11-26

**Reviewed by**: Claude Opus (author on a different model)
**Scope**: tooling slice of 95 tracked + untracked files, uncommitted vs `main` (focus: ESLint 9, Prettier, Husky, lint-staged, gitleaks, GitHub Actions, OpenAPI stub, `packages/config`)
**Verdict**: Changes requested

## Summary

The change installs the quality toolchain that spec 0001 picked: a shared ESLint 9 flat config and Prettier config in `packages/config`, Husky + lint-staged with an optional local gitleaks scan, and a GitHub Actions workflow running format check, lint, typecheck, tests, depcruise, the OpenAPI stub check and gitleaks. I ran every gate locally: `pnpm lint`, `pnpm format:check`, `pnpm typecheck` (11/11), `pnpm test` (contracts 5, server 7 passing), `pnpm depcruise` (0 violations) and `pnpm contracts:openapi` all pass. Two problems should be settled before merge: the spec still says feature 2 delivers OpenAPI generation from Zod, schema diff in CI and SOPS, while the scope marks feature 2's install work done without them; and the repo has no `.gitattributes`, so on this Windows machine (`core.autocrlf=true`) `prettier --check` with `endOfLine: "lf"` will fail on every file after the first checkout.

## Major

### 🟠 Feature 2 is marked done but the spec still assigns it work that wasn't delivered, `docs/specs/0001-stack-and-architecture/index.md:21`, `:24`, `:299` vs `docs/scope/foundations.md:24-28`

**Problem**: According to spec 0001, feature 2 closes AC-2 in full (OpenAPI generated from Zod plus a schema diff in CI) and AC-5 in full (gitleaks + pre-commit + SOPS). The scope ticks "Install tooling" and all its sub-bullets, but OpenAPI is still a hand-written stub, there is no schema diff, and SOPS doesn't exist in the repo (it appears only in `.gitignore`/`.prettierignore` patterns). The scope's own "Done when" (lint, format, typecheck and tests pass in CI) is met, so the scope and the spec now disagree about what feature 2 is.
**Why it matters**: When `/document` and `/sync` close feature 2, the spec follow-up at line 299 will stay open with no owner. AC-2 is the guarantee against drift between Zod and OpenAPI, and nothing will schedule it.
**Suggested fix**: Pick one path and record it. Either keep these items in feature 2 and add unticked scope sub-items for Zod→OpenAPI generation with a CI diff and for SOPS, or have `/architect` move them to a named later feature (for example the first feature with a real endpoint) and update lines 21, 24 and 299 of the spec. Don't let the scope tick a feature that its spec says is incomplete.

### 🟠 No `.gitattributes`, so `format:check` will fail locally on Windows after checkout, `packages/config/prettier.config.mjs:7`

**Problem**: Prettier enforces `endOfLine: "lf"`, but this machine has `core.autocrlf=true` and the repo has no `.gitattributes`. `git status` already warns "LF will be replaced by CRLF" for every file. `format:check` passes today only because the files were just written with LF and have never been checked out. After the first commit and checkout (switching branches, a clone, a pull), the working tree will contain CRLF files, `prettier --check .` will report every file, and lint-staged will rewrite every staged file back to LF.
**Why it matters**: The primary dev environment is Windows. Contributors will see a red `format:check` that CI (Linux) doesn't reproduce, and diffs will fill up with line-ending noise.
**Suggested fix**: Add a `.gitattributes` containing `* text=auto eol=lf` (mark binary assets such as images and fonts as `binary`), then renormalize once with `git add --renormalize .`. Optionally note this in the AGENTS.md Tooling section.

## Minor

### 🟡 `apps/site` "typecheck" is actually a full build, `apps/site/package.json:10`

**Problem**: `"typecheck": "astro build"` doesn't type-check `.astro` files or their frontmatter. `astro build` performs no TypeScript checking, and root ESLint doesn't lint `.astro` files either.
**Why it matters**: AGENTS.md says `tsc --noEmit` gates every package. For the site that isn't true, and the gate also runs a slow production build.
**Suggested fix**: Use `astro check` (which needs `@astrojs/check`). If that isn't wanted yet, note the gap explicitly.

### 🟡 Per-package `lint` scripts are `echo ok`, and the turbo `lint` task is dead, `turbo.json:8-10`, `apps/*/package.json`, `packages/*/package.json`

**Problem**: The real lint is root `eslint .`. Every workspace still has a `"lint": "echo ok"` placeholder, `packages/ui` and `packages/config` have `"typecheck": "echo ok"`, and `turbo.json` defines a `lint` task with `dependsOn: ["^build"]` that nothing calls.
**Why it matters**: The placeholders look like real gates. Someone running `turbo run lint` gets green without any linting.
**Suggested fix**: Remove the per-package `lint` placeholders and the turbo `lint` task, or make them run `eslint .` in each package. Pick one model.

### 🟡 No type-aware or React rules in the shared ESLint config, `packages/config/eslint.base.mjs:18-19`

**Problem**: The config uses `tseslint.configs.recommended`, which isn't type-checked. Rules such as `no-floating-promises` and `no-misused-promises` are therefore off, and there is no `eslint-plugin-react-hooks` for `apps/web` and `apps/admin`. Only `globals.node` is configured, even for browser apps (harmless for TS today because `no-undef` is off, but wrong for any future `.js` code in web/admin).
**Why it matters**: A NestJS + BullMQ + outbox codebase is exactly where unawaited promises silently lose jobs and errors. Rules-of-hooks bugs are a common React regression. Both are cheap to catch now and expensive to retrofit after many files exist.
**Suggested fix**: Add a `recommendedTypeChecked` block (with `parserOptions.projectService`) scoped to `apps/server/src/**` and the packages, plus `react-hooks` for `apps/{web,admin}/src/**/*.tsx` and browser globals for those folders.

### 🟡 gitleaks pre-commit is optional, and the command used is deprecated, `.husky/pre-commit:6-10`

**Problem**: If gitleaks isn't installed, the hook only prints a message, so a secret can be committed and pushed before CI flags it. Once pushed, the secret has to be rotated, not just removed. `gitleaks protect` is also deprecated in gitleaks ≥ 8.19 in favour of `gitleaks git --staged`.
**Why it matters**: AC-5 ("pre-commit") is only partly met. CI catches leaks after they have already left the machine.
**Suggested fix**: Document installing gitleaks as a dev prerequisite in AGENTS.md (or fail the hook with a clear install message), and switch to `gitleaks git --staged --redact`.

### 🟡 Husky v9 deprecated preamble prints a warning on every commit, `.husky/pre-commit:1-2`

**Problem**: `.husky/_/husky.sh` in v9 is a stub that `echo`s "husky - DEPRECATED … They WILL FAIL in v10.0.0". `2>/dev/null` doesn't suppress it because the message goes to stdout.
**Suggested fix**: Delete the first two lines. Husky 9 hooks are plain shell scripts.

### 🟡 CI workflow has no `permissions` block, and gitleaks-action may need a license, `.github/workflows/ci.yml:1-71`

**Problem**: Without `permissions: contents: read`, `GITHUB_TOKEN` gets the repository default, which may be write. Also, `gitleaks/gitleaks-action@v2` requires a `GITLEAKS_LICENSE` secret when the repo belongs to a GitHub organization, and the job fails without it.
**Suggested fix**: Add a top-level `permissions: contents: read` (gitleaks-action needs `pull-requests: read` on PRs). Confirm whether the repo will be org-owned, and either add the license secret or run the gitleaks CLI directly.

## Nits

- ⚪ `.github/workflows/ci.yml:54-55`: `CI: true` is redundant because GitHub Actions already sets `CI=true`.
- ⚪ `.github/workflows/ci.yml:52`: the step name "OpenAPI stub honesty" is unclear. "Validate openapi.json (hand stub)" says what it does.
- ⚪ `package.json:20`: `contracts:openapi` reads like a generator but only validates. Rename it to `contracts:openapi:check` until generation exists, or note that in the AGENTS.md command list.
- ⚪ `packages/contracts/scripts/openapi.mjs:16` and `src/openapi-stub.test.ts:17-22`: the same validation lives in two places. Keep one (the test runs in CI already), or have the script check `openapi` with `/^3\./` like the test does.
- ⚪ `.github/workflows/ci.yml`: actions are pinned to major tags, not commit SHAs. That's acceptable for now; consider SHAs or Dependabot for supply-chain hardening.

## Strengths

- Every gate is green locally, and CI runs them in a sensible order with `--frozen-lockfile`, a pnpm cache, concurrency cancellation and timeouts.
- The shared config lives in one place (`packages/config`), and the root files only re-export it, so there's no duplication. `eslint-config-prettier` sits last, so formatting and lint rules don't conflict.
- The OpenAPI stub is honest about what it is: the script and the scope both say Zod generation is still owed, and the vitest check pins the `/live` and `/ready` paths instead of only checking that the file parses.
- gitleaks in CI uses `fetch-depth: 0`, so the whole history is scanned, not just the tip.

## Test coverage

Tests are configured (Vitest). The tooling itself is configuration, so its "tests" are the gates, and all of them pass locally. `openapi-stub.test.ts` meaningfully asserts the OpenAPI version, `info` and the two health paths. The only new logic (`scripts/openapi.mjs`) has no direct test, but it duplicates the vitest check, so the gap is low risk. No test covers the pre-commit hook or the line-ending behaviour from the second Major finding; those are best proved by `/check verify` (make a fresh clone on Windows, run `pnpm format:check`, then commit a file containing a fake secret).
