# `verify_cl`

Static verification utilities and checks for DevTools, executed directly by Node.js without requiring a full Ninja build.

## Modules

- `gn_reader.ts`: Disk-only `GnBuildReader` for parsing `BUILD.gn` target metadata (`resolvedSources`, `allDeps`, `testonly`) and querying test-graph reachability and unresolved dependency labels via `getReachableTargets()`. Assumes conditionals in `BUILD.gn` use additive (`+=`) assignments on dependencies rather than branch-overwriting assignments.

## Development

Type-check and run the unit test suite:

```bash
autoninja -C out/Default scripts/verify_cl
./dt test scripts/verify_cl/tests
```
