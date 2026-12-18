# `gn_deps_verifier` (`./dt check-gn`)

Static GN verification for `devtools-frontend`, executed directly by Node.js with no Ninja build required.

## Usage

```bash
./dt check-gn [--dry-run] [--all] [--skip-orphan-check] [files...]
```

Options:

- `--dry-run`: Fail on the first issue without modifying `BUILD.gn` files.
- `--all`: Check all targets under `front_end`, `inspector_overlay`, `test`, and `for_agents`.
- `--skip-orphan-check`: Skip Phase 5 (`orphan-test-manifest`).
- `--root <dir>`: Repository root directory (defaults to the `devtools-frontend` checkout root).
- `--verbose`: Enable verbose logging.

## Checks

1. **TypeScript-to-GN dependencies**: Verifies that modified files belong to a GN target and that `deps` and `ts_deps` match TypeScript imports.
2. **Static `BUILD.gn` rules (`checks/gn_rules.ts`)**: Blocks upward layer dependencies (`core` < `models` < `ui` < `panels`), `front_end/foundation` dependencies on `ui/` or `panels/`, and unrestricted `visibility = ["*"]` (or omitted `visibility` on entrypoint templates) outside the self-cleaning allowlist.
3. **Orphan test manifest (`checks/orphan_test_manifest.ts`)**: Runs automatically whenever any input is a directory, `BUILD.gn`, `*.test.ts`, or `*.test.api.ts` (unless `--skip-orphan-check` is passed).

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

Blocking errors (exit code `1`):

- `missing-manifest-root`: A configured manifest root target could not be found in its `BUILD.gn`. Restore the target or update `MANIFEST_DOMAINS` (or `FRONT_END_FOUNDATION_ROOT` for `//front_end:foundation_test_inputs`) in `scripts/gn_deps_verifier/checks/orphan_test_manifest.ts`.
- `unwired-test-file`: Add the test file to `sources` of a `testonly = true` `ts_library`-based target in its owning `BUILD.gn`, and ensure that target is listed in `deps` (directly or through an intermediate group) of the reported manifest root. If a `.property.test.ts` file is flagged against `//front_end:test_inputs`, move it out of Karma-reachable targets into a `devtools_property_test_module("property_unittests")` target reachable only from `//front_end:foundation_test_inputs`.
- `unreachable-foundation-test-target`: Add the reported `devtools_foundation_module` test target to `deps` of `//front_end:foundation_test_inputs` (typically in `front_end/BUILD.gn`).

Non-blocking warnings (printed to `stderr`, exit code `0` when no blocking errors exist):

- `unresolved-gn-target`: Static traversal from a manifest root encountered a transitive GN dependency label that could not be resolved to a literal target (for example, a typo or a target defined inside a `foreach`/template block). To avoid false-positive `unwired-test-file` and `unreachable-foundation-test-target` findings for files potentially wired behind that target, orphan and foundation checks are skipped under that label's directory — unless the label sits at the domain's top-level directory or an ancestor, in which case all domain checks stay active. Verify the label exists in `BUILD.gn` or update the dependency so `GnBuildFile` can traverse it statically.

### Presubmit Bypass

`CheckBuildGN` in `PRESUBMIT.py` runs `./dt check-gn --dry-run` on upload and commit. Add a `Skip-Orphan-Test-Manifest-Check: <reason>` footer to the CL description to pass `--skip-orphan-check` and bypass only the orphan manifest check if an unrelated issue on `main` blocks upload or submission.

## Development

Type-check and run the unit test suite:

```bash
autoninja -C out/Default scripts/gn_deps_verifier
./dt test scripts/gn_deps_verifier/tests
```
