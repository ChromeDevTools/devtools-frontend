---
name: devtools-verification
description: "MANDATORY: Activate this skill ANY TIME you need to build the project, run tests, verify code health, or prepare a CL for upload in DevTools. You MUST use this skill before executing commands like ./dt test, ./dt build, ./dt lint, ./dt check-gn, ./dt verify-cl, autoninja, git cl format, or git cl presubmit (never run package.json scripts through npm or npx), as it contains critical, repository-specific instructions on how to correctly format these commands, filter test runs, and interpret failures."
---

# Instructions on how to verify your changes

## Running scripts

Run the scripts from the root `package.json` (`test`, `lint`, `verify-cl`, `build`, `start`, and so on) with `./dt <script> [args]` from the repository root (on Windows: `.\dt <script> [args]`). Don't use `npm run`, `npm test`, or `npx` for them. Run `./dt` without arguments to list the available scripts. Arguments after the script name are passed to the script as is, so don't add a `--` separator.

## Testing

- To test a file, you can run `./dt test <FILEPATH>` where `FILEPATH` is a path to a `*.test.ts` file, relative to the working directory.
- Test files are usually defined alongside their implementation. So if you are working on `front_end/panels/timeline/TimelinePanel.ts`, you would expect the test file to be defined in `front_end/panels/timeline/TimelinePanel.test.ts`.
- You can also test an entire directory. For example, `./dt test front_end/models/trace` will run all tests in that directory.
- **Verify non-zero test counts**: Always confirm the literal Karma summary lines `Executed N of M ... SUCCESS` and `TOTAL: N SUCCESS` (or `N passing` for `--node-unit-tests`, API tests, and E2E tests) with `N > 0`. A `0` count means no tests ran (for example, a filter mismatch or a target missing from `front_end/BUILD.gn`; see [GN verification](#gn-verification-dt-check-gn)).
- **`--skip-ninja` & `esbuild` vs. `tsc` typecheck gap**: `./dt test --skip-ninja` runs stale `out/Default/gen/` outputs without rebuilding, and `devtools_entrypoint("bundle")` bundles production `.ts` sources via `esbuild` while `-dts` emits declarations with `tsc --noCheck`, so misusing an `import type` binding as a runtime value (`TS1361`) can slip past fast local runs and fail CQ compilation. Always build `autoninja -C out/Default front_end/<module>:unittests` (or `:foundation_unittests`, or full `autoninja -C out/Default`) before uploading.
- **E2E bundle & concurrency**: Unit test runs do **not** build the full DevTools frontend bundle required by E2E tests; run `autoninja -C out/Default` (or one E2E test without `--skip-ninja`) before passing `--skip-ninja` to E2E suites. Never run multiple E2E test suites concurrently on the same host, because Headless Chrome CPU contention causes flaky timeouts.
- **Chromium-embedded checkouts (`BUILD_WITH_CHROMIUM = true`):** When running tests from `third_party/devtools-frontend/src` inside a Chromium checkout (where build outputs live in Chromium's `out/Default`), `./dt test <FILEPATH>` resolves `gen/test/run.js` via `scripts/run_on_target.mjs`; if `./dt test` hits a path error, invoke the built runner directly via `vpython3 third_party/node/node.py --output ../../../out/Default/gen/third_party/devtools-frontend/src/test/run.js --skip-ninja <FILEPATH>`.
- **Mocha teardown ordering and fake timers:** `front_end/testing/test_setup.ts` runs `cleanTestDOM()`, `sinon.clock?.runToLast()`, `sinon.clock?.restore()`, and `flushPendingActivity()` before `runTestTeardowns()` (LIFO callbacks registered via `beforeEachWithTeardown()` or `registerTestTeardown()`), so pending DOM cleanups and fake timers settle while the per-test environment is still intact. Suite-level `afterEach` hooks run before that root `afterEach`; under `sinon.useFakeTimers()`, `Widget.requestUpdate()` schedules rendering on fake `requestAnimationFrame` (`+16ms`), so advance `await clock.tickAsync(16)` before assertions or suite-level `afterEach` resets.
- **Suppressing expected console logs:** Call `expectConsoleLogs({warn, log, error})` (from `front_end/testing/EnvironmentHelpers.js`) at the `describe(...)` level, never inside an `it(...)` block, because it registers `before()` and `after()` hooks and suppresses exact `data.join(' ')` matches across the suite.

## Building & compiling

- Check for build issues by running `autoninja -C out/Default`.
- For targeted module typechecking, build `autoninja -C out/Default front_end/<module>:unittests` or `front_end/<module>:foundation_unittests` (which run both `:*_checked` and foundation `:*_node_typecheck` validations; when a public signature changes, build `front_end:unittests` and `front_end:api_tests` to check cross-module test callers). Prefix targets with `third_party/devtools-frontend/src/` when `out/Default` is in a Chromium checkout.

## Linting & Diff-Range Formatting

- `./dt lint` will execute ESLint, LitAnalyzer, StyleLint, and script type-checking. It will report any violations and automatically fix them where possible.
- To run the linter on a specific file or directory, you can run `./dt lint <PATH>` where `PATH` is a path to a file or directory. This will also automatically fix violations where possible.
  - **`lit-analyzer` on modified Lit templates**: Running ESLint alone (e.g., `eslint` directly) misses `lit-analyzer` diagnostics such as `no-incompatible-type-binding` (for example on `title=${ifDefined(...)}`, `aria-expanded`, or `tabindex`). Always run `./dt lint <modified-files...>` (or `./dt lint --debug <modified-files...>` to bypass `.litanalyzercache`) on modified Lit templates before `git cl upload` so `lit-analyzer` runs locally instead of failing on CQ `dtf_presubmit`.
  - **`--fix` caveat on partial migrations**: On partially migrated widgets that still mutate `this.contentElement` or call literal `document.createElement('div')`, `@devtools/no-imperative-dom-api` autofix can insert duplicate `DEFAULT_VIEW` stubs or broken `TemplateResult` rewrites. Pass `--no-fix` when inspecting partially migrated files.
  - **Local ESLint cache vs. `.css`-only edits**: `scripts/lint/eslint.mjs` caches TypeScript lint results locally unless `--lint-only` or `--debug` is passed, whereas CQ enables `--lint-only` via `LUCI_CONTEXT`. Re-run `./dt lint --debug <importing-file.ts>` or `./dt lint --lint-only` after `.css`-only changes so TypeScript rules that inspect imported stylesheets (such as `@devtools/no-unscoped-light-dom-styles`) re-evaluate.
  - **`eslint.config.mjs` burndown lists**: `@devtools/prefer-private-class-members` uses a self-cleaning `burndown` option list that reports `staleBurndownEntry` once a listed `.ts` file has no violations left; remove the entry in the same CL and never add new files. Do not combine a `burndown` entry with inline `eslint-disable-next-line` comments (remove the file from `burndown` first, otherwise `./dt lint` strips the unused directive).
- **Format changed line ranges with `git cl format --js`**: Always format with `git cl format --js` (without `--full`, or `git cl format --js --py` when Python files also change), because `PRESUBMIT.py` runs `git cl format --js` on diff line ranges only; around unchanged `// clang-format off` blocks inside `DEFAULT_VIEW`, `--full` uses a 6-space continuation indent vs. diff-range 2-space indent and fails presubmit with uncommitted diffs. Before uploading, verify `git diff` vs `git diff -w` has zero pure-whitespace hunks in non-CSS files.
- **Place `// clang-format off` inside `DEFAULT_VIEW` only**: Wrap only the `render(html\`...\`, target)` call inside the function body, never a long typed `DEFAULT_VIEW` signature; skipping formatting on long signatures fails commit-mode `CheckLongLines` (`> 120` columns).

## GN verification (`./dt check-gn`)

- Run `./dt check-gn --dry-run <modified-files...>` (or `./dt check-gn <modified-files...>` to auto-update `BUILD.gn`, or `./dt check-gn --dry-run --all` for the full tree) to verify static `BUILD.gn` invariants without a Ninja build (works in Cog and non-git checkouts):
  - **TypeScript ↔ `BUILD.gn` dependencies**: Verifies every modified file belongs to a GN target and that `deps`/`ts_deps` match TypeScript imports.
  - **Blocking layer, `foundation/`, and `visibility = ["*"]` rules**: Rejects upward layer dependencies (`core` < `models` < `ui` < `panels`), `front_end/foundation` dependencies on `ui/` or `panels/`, and new unrestricted `visibility = ["*"]` declarations on non-`testonly` targets.
  - **Orphan test manifest (`orphan-test-manifest`)**: Runs automatically whenever any argument is a directory, `BUILD.gn`, `*.test.ts`, or `*.test.api.ts`. Verifies test files across `front_end/`, `inspector_overlay/`, and `test/` are reachable from their GN test manifest roots, `devtools_foundation_module` test targets are reachable from `//front_end:foundation_test_inputs`, and `.property.test.ts` files are not reachable from `//front_end:test_inputs`.
- `PRESUBMIT.py` (`CheckBuildGN`) runs `./dt check-gn --dry-run` on upload and commit for edits under `front_end/`, `inspector_overlay/`, `test/`, `for_agents/`, `scripts/gn_deps_verifier/`, and `scripts/build/**/*.gni`.

## CL verification (`./dt verify-cl`)

- Run `./dt verify-cl` to execute fast, build-free advisory git-diff checks: `build-gn-boundary` (newly added cross-panel and cross-directory non-entrypoint compile dependencies) and `visual-coverage` (visual `.css` or Lit template edits under `front_end/panels/` or `front_end/ui/` without `assertScreenshot(` coverage). Both skip silently outside a git checkout such as Cog. Advisory checks (`build-gn-boundary`, `visual-coverage`, `--coverage`, and `--mutate`) still exit `0` when warnings, `not imported` files, `uncovered:` lines, `mutation-skipped`, or surviving mutants are reported, so always inspect stdout/warnings rather than checking only the exit code.
- Pass `--json` (`./dt verify-cl --json`) for structured `{ok, findings, warnings}` output (exit `0` = pass, `1` = blocking findings, `2` = runtime/usage error). See `scripts/verify_cl/README.md` for details.
- Run `./dt verify-cl --run-tests` before uploading to run modified test files and exact sibling `*.test.ts` / `*.test.js` tests for modified production files across Karma, `--node-unit-tests`, and script runners with repeat and shuffle enabled (pass explicit paths when a modified production file has no exact sibling test, when you want broader directory coverage, or in Cog/non-git checkouts; see `scripts/verify_cl/README.md#run-tests`).
- **Diff coverage (`--coverage`):** Reads Karma's `out/<target>/artifacts/karma-coverage/coverage-final.json` (pass explicit Karma test paths or a module directory with `./dt verify-cl --run-tests --coverage [files...]` if auto-discovery would not run any Karma tests, or run `./dt verify-cl --coverage` alone to inspect an existing report). Reports `not imported` files, `uncovered:` lines, and `no-karma-coverage` warnings; requires a git checkout (exits `2` outside git such as Cog—omit `--coverage` there; see `scripts/verify_cl/README.md#coverage`).
- **Diff-scoped mutation testing (`--mutate`):** Runs AST mutants for changed `front_end/**/*.ts` files against matching Node `foundation_unittests` (`foundation_tests.txt`). Requires a git checkout, an unbundled build (`devtools_bundle = false` in `out/<target>/args.gn`, selected with `DEVTOOLS_TARGET=<target>`—default bundled `out/Default` exits `0` with `mutation-skipped`), and built `test/unit:devtools_node_unit_tests` (see `scripts/verify_cl/README.md#mutate`).
- `PRESUBMIT.py` (`CheckVisualCoverage`, `CheckBuildGnBoundary`) runs `visual-coverage` and `build-gn-boundary` on upload and commit as non-blocking notices (build-dependent runtime checks stay local or on CQ test builders; see `scripts/verify_cl/README.md#verification-boundary`).

## Fetching Tryjob Results, Failure Logs, & Screenshot Goldens

Use `scripts/tools/get_cl_test_results.py` to fetch all tryjob build statuses, per-test failure logs, Blink web test text diffs, and screenshot artifacts (`actual_image`, `expected_image`, `image_diff`) for a CL in one command:

```bash
# Fetch all build statuses, failure logs, and artifacts for a CL into an output directory:
scripts/tools/get_cl_test_results.py --cl <CL_NUMBER> --output-dir <OUTPUT_DIR>

# Filter for specific failing tests (e.g. DOMTreeWidget) or specific builders:
scripts/tools/get_cl_test_results.py --cl <CL_NUMBER> --test-filter "DOMTreeWidget" --output-dir <OUTPUT_DIR>

# Also apply Linux actual_image screenshot artifacts directly to test/goldens/linux/...:
scripts/tools/get_cl_test_results.py --cl <CL_NUMBER> --output-dir <OUTPUT_DIR> --apply-goldens
```

### Screenshot Golden & Inspection Rules
- **Linux-only goldens**: Never generate, update, or commit golden PNGs from macOS. Screenshot tests in DevTools only use Linux goldens (`test/goldens/linux/...`) produced by Linux trybots (`dtf_linux_rel` / `dtf_linux_dbg`). Do not run screenshot tests locally on macOS to verify goldens.
- **Multimodal inspection only**: Always inspect `actual_image.png`, `expected_image.png`, and `image_diff.png` directly using your multimodal file viewer (`view_file`). Never write or run programmatic image comparison scripts.
- **Deterministic `ahem` goldens on Linux**: Linux screenshot tests render with the deterministic `ahem` font; never dismiss Linux screenshot failures as font or antialiasing noise. Fix the rendering regression or intentionally update goldens on Linux via `./dt test <file> --on-diff=update` (or `--apply-goldens` from Linux trybots).
- **Screenshot container height `<= 400px`**: Size Karma `assertScreenshot` containers at or below `400px` tall (for example `width: 600, height: 400`) inside Karma's `600px` iframe so Karma's outer scrollbar is not captured along the right edge.

## Pre-upload checklist

Run these checks before `git cl upload` (skip steps 1–3 for docs-only CLs that touch no code, tests, or `BUILD.gn` files):

1. **Build and typecheck:** `autoninja -C out/Default front_end/<module>:unittests` (or `:foundation_unittests`). Run full `autoninja -C out/Default` when editing `config/gni/devtools_grd_files.gni` so `:assert_grd` verifies GRD entries.
2. **Tests and diff coverage:** `./dt verify-cl --run-tests --coverage [files...]` when changing production logic in a git checkout (omit `--coverage` in non-git checkouts such as Cog; run `./dt verify-cl --run-tests [files...]` otherwise). Inspect `not imported` files, `no-karma-coverage` / `no-tests-run` warnings, and every `uncovered:` line on touched production files; add tests for untested logic branches (leave lines uncovered only for unreachable defensive guards or environment paths unit tests cannot exercise).
3. **Area-specific runtime checks:**
   - Logic changes in modules with Node `foundation_unittests` (`front_end/foundation/`, `front_end/core/`, or `front_end/models/`) in a git checkout (skip in non-git checkouts such as Cog): build `test/unit:devtools_node_unit_tests` in an unbundled out dir, run `DEVTOOLS_TARGET=<unbundled-target> ./dt verify-cl --mutate`, confirm neither `mutation-skipped` nor `mutation-error` appeared, and strengthen assertions for surviving mutants.
   - New or changed UI under `front_end/panels/` or `front_end/ui/`: pass `{auditA11y: true}` to `renderElementIntoDOM` or `assertScreenshot` in view/screenshot tests that render real DOM, or run `./dt test <file-or-dir> --audit-a11y` (Karma unit tests only; see `front_end/testing/README.md` for rule overrides).
4. **Static checks, lint, and format:**
   - `./dt verify-cl` (if you did not already run it after your final edits; inspect advisory warnings)
   - `./dt check-gn --dry-run <modified-files...>` (matching `CheckBuildGN` in `PRESUBMIT.py`: modified `.ts`/`.js`/`.css`, `.test.ts`/`.test.api.ts`, and `BUILD.gn` files under `front_end/` [excluding `legacy_test_runner/`, `third_party/`, and `fixtures/`] or `for_agents/{src,tests}/`, plus `BUILD.gn`/`.test.ts`/`.test.api.ts` files under `front_end/third_party/` [excluding `package/`], `inspector_overlay/`, or `test/` [excluding `test/e2e/resources/`])
   - `./dt lint <modified-files...>`
   - `git cl format --js` (or `git cl format --js --py` when Python files change; git checkouts only—skip in Cog)
5. **Commit and presubmit (git checkouts only—skip in Cog):** Commit or amend any changes (including formatter or linter fixes) so `CheckNoUncheckedFiles` passes, then run commit-mode `git cl presubmit --force` once (covers all upload checks plus commit-only checks such as `CheckLongLines` `> 120` chars, and catches ESLint rules such as `@stylistic/no-multiple-empty-lines` that `git cl format --js` ignores).
