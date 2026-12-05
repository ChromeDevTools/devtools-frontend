---
name: devtools/models-and-core/core-gn-build-and-module-layering
rubric: correctness
severity: blocking
---

**Rule.** Enforce strict GN bundle visibility
- **Look for**: `visibility = [ "*" ]` on new panel `BUILD.gn` targets, or missing `foundation_unittests` entries.
- **Do not flag**: Core utility libraries intentionally exposed to the entire codebase with `visibility = [ "*" ]`.
- **Enforced by lint (do not re-flag)**: `no-restricted-imports`, `@devtools/es-modules-import`, `check-gn`, `assert_grd.py`

**Why.** In `BUILD.gn`, register new files in `foundation_unittests` and restrict panel `visibility`.

## Examples

Bad:

```ts
devtools_entrypoint("bundle") {
  entrypoint = "my_panel.ts"
  deps = [ ":my_panel" ]
  visibility = [ "*" ]
}
```
