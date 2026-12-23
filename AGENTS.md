# Agent Instructions

Before you edit or review code in this repository:

1. **Read the module contract first.** For each directory under `front_end/`
   that you touch, read its `README.md`. If it has none, read the nearest
   parent `README.md`. Treat `## Public Interface & Entrypoints`,
   `## Local Invariants & Anti-Patterns`, and `## Verification` as binding.
2. **Read `SECURITY.md` when relevant.** Read the nearest `SECURITY.md` (the
   root `SECURITY.md` if there is no closer one) when touching host bindings,
   CDP message handling, file system access, or untrusted-string rendering.
3. **Keep module contracts up to date.** If your change alters public
   entrypoints, `BUILD.gn` `visibility`, or a documented invariant, update the
   directory's `README.md` in the same CL.
4. **Use workspace skills.** Activate the matching skill under
   `.agents/skills/` for repository workflows (for example
   `devtools-verification` before building, running tests, linting, or
   uploading a CL, `devtools-imports`, `ui-widgets`, and `code-review`).

See [`.agents/README.md`](./.agents/README.md) for how skills,
`.agents/rules/`, and per-directory `README.md` contracts split
responsibilities.
