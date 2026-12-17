# `verify_cl`

Verification checks for DevTools CLs, executed directly by Node.js. By default, checks are static and require no Ninja
build; pass `--run-tests` to also execute changed or specified tests across unit, node-unit, and script runners, or
`--coverage` to report Karma diff coverage from an existing `coverage-final.json`.

## Usage

```bash
./dt verify-cl [options] [files...]
```

Options:

- `--json`: Output a machine-readable JSON report to `stdout`.
- `--root <dir>`: Repository root directory (defaults to the `devtools-frontend` checkout root).
- `--run-tests`: Run changed or explicit `[files...]` tests via `test/run.ts` with repeat and shuffle enabled.
- `--repeat <count>`: Number of repetitions per test when `--run-tests` is set (integer `>= 1`, default `3`).
- `--shuffle-seed <seed>`: Deterministic uint32 shuffle seed in `[0, 0xffffffff]` when `--run-tests` is set (passes `--shuffle` if omitted).
- `--skip-ninja`: Pass `--skip-ninja` to the test runner when `--run-tests` is set.
- `--coverage`: Report Karma diff and whole-file coverage from
  `out/<target>/artifacts/karma-coverage/coverage-final.json` (forwards `--coverage` to the test runner when combined
  with `--run-tests`; otherwise reads existing on-disk coverage without running Karma).
- `--mutate`: Run advisory diff-scoped mutation testing against matching Node foundation unit tests (requires an
  unbundled build with `devtools_bundle = false` in `out/<target>/args.gn`).
- `[files...]`: Explicit test files or directories to run instead of git changed-file discovery (requires `--run-tests`).

## Output Schema and Exit Codes

Exit codes:

- `0`: No blocking errors (`ok === true`; non-blocking warnings may still be present).
- `1`: One or more blocking errors (`ok === false`).
- `2`: Usage or runtime error (details written to `stderr`).

JSON output (`--json`; entries in `warnings` use the same `{code, file, message, reference}` shape as `findings`):

```json
{
  "ok": false,
  "findings": [
    {
      "code": "unwired-test-file",
      "file": "front_end/panels/demo/Demo.test.ts",
      "message": "Not reachable from manifest root \"//front_end:test_inputs\".",
      "reference": "scripts/verify_cl/README.md#orphan-test-manifest"
    }
  ],
  "warnings": []
}
```

When `--run-tests` is passed, `--json` also includes `executedTestFiles` (the deduplicated list of test files executed
by the runner). When `--coverage` is passed, `--json` also includes `coverage` (the `DiffCoverageReport` object with
`coverageFile`, `stale`, `summary`, and `files`). When `--mutate` is passed, `--json` also includes `mutation` (a
`MutationReport` with `status: "ok"` and `{tested, killed, survived, capped, survivors}`, or `status: "skipped"` with
`reason`; omitted if a runtime error triggers a `mutation-error` warning).

## Modules

- `gn_reader.ts`: `GnBuildReader` for parsing `BUILD.gn` target metadata (`resolvedSources`, `compileDeps`, `allDeps`, `visibility`, `testonly`) from disk or in-memory content (`parseBuildContent()`), and querying test-graph reachability and unresolved dependency labels via `getReachableTargets()`. Strips trailing toolchain suffixes and assumes conditionals in `BUILD.gn` use additive (`+=`) assignments on dependencies rather than branch-overwriting assignments.
- `checks/build_gn_boundary.ts`: Diffs changed and untracked `BUILD.gn` files against git merge-base to warn on newly added boundary-crossing compile dependencies and unrestricted `"*"` `visibility` widening on non-`testonly` targets.
- `checks/orphan_test_manifest.ts`: Verifies test files on disk are wired into their GN test manifest roots.
- `checks/run_tests.ts`: Delegates changed or explicit test execution to `scripts/run_on_target.mjs gen/test/run.js --summary-json=...` and maps suite failures and skipped slow suites into `verify-cl` findings and warnings.
- `checks/diff_coverage.ts`: Intersects git diff lines against Karma's Istanbul `coverage-final.json` and detects when
  the coverage artifact is older than touched source or test files on disk.
- `mutation/mutator.ts`: Generates Tier 1 AST mutants (`logical`, `comparison`, `nullish-coalescing`, `statement-removal`, and `unary`) scoped to changed lines in a TypeScript file.
- `mutation/runner.ts` and `mutation/load_hook.mjs`: Runs diff-scoped mutants against Node foundation unit tests via a
  Node `registerHooks({load})` hook without mutating `out/<target>/gen/` on disk.
- `cli.ts`: CLI entrypoint for `./dt verify-cl`.

## orphan-test-manifest

Verifies that test files on disk are reachable from their GN test manifest roots through `testonly` `ts_library`-based targets, and that `devtools_foundation_module` test targets reachable from `//front_end:test_inputs` are also reachable from `//front_end:foundation_test_inputs`. Note that `no_emit = true` on `ts_library` targets is not checked statically.

| Directory | Suffix | Manifest root |
| --- | --- | --- |
| `front_end` | `.test.ts` (excluding `.property.test.ts`) | `//front_end:test_inputs` |
| `front_end` | `.property.test.ts` | `//front_end:foundation_test_inputs` (excluded from `//front_end:test_inputs`) |
| `front_end` | `.test.api.ts` | `//front_end:api_test_inputs` |
| `inspector_overlay` | `.test.ts` | `//inspector_overlay:test_inputs` |
| `test/e2e` | `.test.ts` | `//test/e2e:test_inputs` |
| `test/perf` | `.test.ts` | `//test/perf:test_inputs` |
| `test/harness/e2e` | `.test.ts` | `//test/harness:e2e_test_inputs` |
| `test/harness/unit` | `.test.ts` | `//test/harness:unit_test_inputs` |
| `test/harness/unit` | `.test.ts` | `//test/harness:foundation_test_inputs` |

Each row is enforced independently, so `test/harness/unit` `.test.ts` files must be reachable from both `//test/harness:unit_test_inputs` and `//test/harness:foundation_test_inputs`.

Files under `/fixtures/`, `/node_modules/`, `front_end/third_party/*/package/`, `front_end/legacy_test_runner/`, and `test/e2e/resources/` are excluded.

### Fixing Findings

Blocking errors (reported in `findings`, exit code `1`):

- `missing-manifest-root`: A configured manifest root target could not be found in its `BUILD.gn`. Restore the target or update `MANIFEST_DOMAINS` (or `FRONT_END_FOUNDATION_ROOT` for `//front_end:foundation_test_inputs`) in `scripts/verify_cl/checks/orphan_test_manifest.ts`.
- `unwired-test-file`: Add the test file to `sources` of a `testonly = true` `ts_library`-based target in its owning `BUILD.gn`, and ensure that target is listed in `deps` (directly or via an intermediate group) of the reported manifest root. If a `.property.test.ts` file is flagged against `//front_end:test_inputs`, move it out of Karma-reachable targets into a `devtools_property_test_module("property_unittests")` target reachable only from `//front_end:foundation_test_inputs`.
- `unreachable-foundation-test-target`: Add the reported `devtools_foundation_module` test target to `deps` of `//front_end:foundation_test_inputs` (typically via `front_end/BUILD.gn`).

Non-blocking warnings (reported in `warnings`, exit code `0` when no blocking errors exist):

- `unresolved-gn-target`: Static traversal from a manifest root encountered a transitive GN dependency label that could not be resolved to a literal target (for example, a typo or a target defined inside a `foreach`/template block). To avoid false-positive `unwired-test-file` and `unreachable-foundation-test-target` findings for files potentially wired behind that target, orphan and foundation checks are skipped under that label's directory — unless the label sits at the domain's top-level directory or an ancestor, in which case all domain checks stay active. Verify the label exists in `BUILD.gn` or update the dependency so `GnBuildReader` can traverse it statically.

## build-gn-boundary

Compares changed and untracked `BUILD.gn` files against `git merge-base HEAD @{upstream}` (falling back to `origin/main`) to emit advisory, non-blocking warnings when a CL introduces new architectural boundary crossings or widens `visibility` to `"*"` on non-`testonly` targets. Outside a git checkout (such as Cog or a non-git directory), this check skips silently and returns no warnings.

Non-blocking warnings (reported in `warnings`, exit code `0` when no blocking errors exist):

- `build-gn-boundary-dep`: A non-`testonly` target added a compile-time dependency (`deps`, `ts_deps`, or `public_deps`) violating one of the compile-dependency rules below.
- `build-gn-visibility-widening`: A non-`testonly` target added an explicit unrestricted wildcard (`"*"`, `"//*"`, or a relative wildcard resolving to repo root such as `"../*"`) to `visibility` when its base target did not already allow one.

Rules enforced:

1. **Cross-directory non-entrypoint target**: Cross-directory compile dependencies must target `:bundle`, `:meta`, `//front_end/generated:{generated,aria_properties,deprecation,inspector_backend_metadata,supported_css_properties}`, `//front_end/Images:{Images,optimize_images}`, `//extension-api:extension-api`, or `front_end/third_party/*`.
2. **Cross-panel dependency**: Targets under `front_end/panels/<a>` must not depend on `front_end/panels/<b>` when `a !== b` and `b` is not `"common"` or `"utils"`.
3. **Upward layer dependency**: Lower layers must not depend on higher layers (`core` < `models` < `ui` < `panels`).
4. **`foundation/` dependency on non-`core` layer**: Targets under `front_end/foundation/` must not add dependencies on `front_end/models/`, `front_end/ui/`, or `front_end/panels/`.
5. **Unrestricted `visibility`**: Adding an explicit unrestricted repo-root wildcard (`"*"`, `"//*"`, or relative equivalent) to `visibility` when the base target did not already include one.

Scope and exclusions:

- Checked files: `BUILD.gn` files under `front_end/<subdir>/...` (excluding `front_end/testing/` and any `/fixtures/` directory). Root `BUILD.gn`, `front_end/BUILD.gn`, `scripts/`, and `test/` are outside scope.
- Global exclusions: `testonly` targets (explicit or template-default), `data_deps`, `sources`-only edits, dependency removals, targets whose base `visibility` already included an unrestricted wildcard, and same-directory dependencies are ignored.
- Cross-panel exemptions (Rule 2 only): `panels/common`, legacy shared-helper `panels/utils` (new shared panel code belongs in `panels/common`), and intra-panel subdirectories targeting public entrypoints (`:bundle`, `:meta`) are exempt from cross-panel checks, while still subject to Rule 1 (non-entrypoint targets) and layer rules.

## run-tests

Enabled by passing `--run-tests`. After running `orphan-test-manifest`, `./dt verify-cl` invokes `scripts/run_on_target.mjs gen/test/run.js` with `--repeat` (default `3`), `--shuffle` (or `--shuffle-seed=<seed>`), and `--summary-json=<tmp>`.

- When no positional `[files...]` are passed, `test/run.ts --changed` discovers modified test files and existing exact sibling `*.test.ts` / `*.test.js` files for modified `.ts` / `.js` production files via git (against upstream or `origin/main`), and routes them across Karma (`unit`), Node foundation (`node-unit`), and script (`scripts`) runners under one shared shuffle seed. Pass explicit `[files...]` when a modified production file has no exact sibling test, when you want broader directory coverage, or in Cog/non-git checkouts (where git discovery fails with exit code `2`).

Blocking errors (reported in `findings`, exit code `1`):

- `test-failure`: A test suite or runner invocation failed (including repeat/shuffle test failures, Ninja build errors, runner crashes, or unmatched explicit files). Suite failures report the suite name, repeat/seed parameters, a `Replay: ./dt test ...` command, and the stripped failure output tail.

Non-blocking warnings (reported in `warnings`, exit code `0` when no blocking errors exist):

- `skipped-test-file`: A changed test file belongs to a slower suite skipped by `test/run.ts --changed` (such as `e2e` or `perf`). Run it directly with `./dt test <file>`.
- `no-tests-run`: `--run-tests` succeeded without executing any unit, node-unit, or script test files (for example, a docs-only CL or a production-only CL whose modified files have no exact sibling tests under `--changed`).

## coverage

Enabled by passing `--coverage`. Reads Karma's existing on-disk
`out/<target>/artifacts/karma-coverage/coverage-final.json` (where `<target>` comes from `DEVTOOLS_TARGET`, defaulting
to `Default`, and falls back to the Chromium checkout's `out/<target>` in full-checkout mode) and intersects added
lines in the current git diff (against upstream or `origin/main`, plus untracked production files) with Istanbul
statement coverage.

- When combined with `--run-tests`, `--coverage` is forwarded to `test/run.js` so Karma generates fresh coverage before
  the diff analysis runs (skipped if `--run-tests` reports test or build failures so those findings are not masked).
  Pass explicit Karma test paths or a module directory if `--run-tests` discovery (see `#run-tests`) would not run any
  Karma test suite.
- Without `--run-tests`, `--coverage` reads the existing on-disk `coverage-final.json` without invoking Karma (run
  `./dt test --coverage` beforehand to generate it).
- Coverage reporting is advisory: it never sets `ok` to `false` or exits `1`. Missing `coverage-final.json` or a
  failed git diff exits `2`.
- Non-unit-tested files (`front_end/legacy_test_runner/`, `*.docs.ts`, `*-meta.ts`,
  `front_end/ui/visual_logging/KnownContextValues.ts`, `front_end/core/host/UserMetricsEnums.ts`) and zero-statement
  barrel or type-only files are omitted from coverage reports.

Non-blocking warnings (reported in `warnings`, exit code `0` when no blocking errors exist):

- `no-karma-coverage`: `--run-tests --coverage` completed without running any Karma `unit` test suite (for example, a
  script-test-only CL or a production-only CL with no exact sibling Karma tests under `--changed`), so diff coverage
  was skipped rather than failing or reading an unrelated `coverage-final.json`. Pass explicit unit test paths or a
  module directory, or run `./dt test --coverage`.
- `stale-coverage`: `coverage-final.json` has a modification time older than one or more touched `.ts`, `.js`, or `.mjs`
  files under `front_end/` or `inspector_overlay/` (including tests and `testing/` helpers). Re-run
  `./dt test --coverage` to refresh the coverage report.

## mutate

Enabled by passing `--mutate`. Runs diff-scoped AST mutants (`logical`, `comparison`, `nullish-coalescing`,
`statement-removal`, and `unary`) for changed TypeScript production files under `front_end/` against matching Node
`foundation_unittests` (co-located `<Stem>.test.ts` plus same-directory foundation tests modified in the CL) without
writing mutated files into `out/<target>/gen/`.

- **Preconditions**: Requires an unbundled build (`devtools_bundle = false` as the last assignment in
  `out/<target>/args.gn`) and built Node foundation tests (`autoninja -C out/<target> test/unit:devtools_node_unit_tests`,
  providing `foundation_tests.txt` and `test/unit/run-mocha.js`). When combined with `--run-tests`, mutation testing is
  skipped if `--run-tests` reports build or test failures.
- **Advisory and fail-open**: Mutation testing never adds blocking `findings` or changes the exit code. Precondition
  gaps return `{status: "skipped", reason}` with a `mutation-skipped` warning; runtime errors emit a `mutation-error`
  warning and omit `mutation` from `--json`.

Non-blocking warnings (reported in `warnings`, exit code `0` when no blocking errors exist):

- `mutation-skipped`: Build preconditions were not met (missing or bundled `args.gn`, or missing `foundation_tests.txt`
  or `test/unit/run-mocha.js` from `test/unit:devtools_node_unit_tests`).
- `mutation-error`: Mutation testing failed at runtime (for example, git diff computation failed in a non-git checkout).

## Presubmit Integration

`CheckOrphanTestManifest` in `PRESUBMIT.py` runs `orphan-test-manifest` on upload and commit whenever a CL adds or
modifies `*.test.ts`, `*.test.api.ts`, `BUILD.gn`, `scripts/build/**/*.gni`, or files under `scripts/verify_cl/` or
`scripts/gn_deps_verifier/`. Add a `Skip-Orphan-Test-Manifest-Check: <reason>` footer in the CL description to bypass
only this check if an unrelated issue on `main` blocks upload or submission.

## Development

Type-check and run the unit test suite:

```bash
autoninja -C out/Default scripts/verify_cl
./dt test scripts/verify_cl/tests
```
