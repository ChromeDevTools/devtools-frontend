---
name: devtools-readme-bootstrap
description: Bootstraps or corrects concise, owner-grade README.md module contracts for directories under front_end/ (core, models, ui, panels). Reads BUILD.gn, entrypoints, and key code, and writes a tight README with Overview, Public Interface & Entrypoints (non-obvious splits/visibility only), Local Invariants & Anti-Patterns, and Verification sections. Use when asked to document a DevTools module, add a README to a front_end/ directory, or refresh a stale module contract.
---

# Bootstrap DevTools module READMEs

A module `README.md` is the contract for one directory under `front_end/`.
Authors and reviewers (humans and agents) read it before touching the
directory (`AGENTS.md` and the `code-review` skill point to it).

A good contract answers four questions without repeating what `BUILD.gn`,
`<dir>.ts`, or ESLint already say:

1. What does this module own, and what belongs in sibling or lower modules?
2. What is its barrel (`<dir>.ts`), and are there any non-obvious entrypoint
   splits or `visibility` exceptions?
3. Which 2–4 local invariants cannot be caught by linters or types? Show each
   as a ❌ / ✅ pair with real code.
4. How do I test a change here?

## Constraints

- **Docs only.** Do not change `.ts`, `.css`, `BUILD.gn`, or `.gni` files.
  If you find a bug or a layering violation, list it in your report. Do not
  fix it in the same CL.
- **Ground every claim in code.** Every class, function, setting, GN target,
  and file name in the README must exist in the checkout. Never infer an API
  from a file name alone. If you can't find proof for a rule, leave it out.
- **Gitiles Markdown only.** No `http://google3/...` or `go/` links, no
  `<!--* freshness: ... *-->` blocks, and no g3doc-only syntax. Use relative
  links (`../../core/sdk/README.md`) for files in this repository. Link only
  to files that exist.
- **Don't overwrite owner content.** If a `README.md` already exists, keep the
  title, prose, design-doc links, and diagrams. Tighten or add missing
  sections around them.
- **Stay short.** Aim for 50–120 lines. Point to other skills and READMEs
  instead of copying their content.
- **Don't restate `BUILD.gn` or file listings.** Never include a GN target
  table (`| GN target | Entrypoint | Visibility | Purpose |`), a list of
  barrel exports, a list of consumers, or a `- **Key classes:**` file-by-file
  inventory. Readers can open `BUILD.gn` and `<dir>.ts`.
- **Don't restate lint- or GN-enforced rules.** Delete generic boilerplate
  such as `Dependencies go core -> models -> ui -> panels`, `Do not import
  ui/ or panels/ code here`, `BUILD.gn uses devtools_foundation_module`,
  barrel-only imports (`@devtools/es-modules-import`), lazy `-meta.ts` loading
  or `SettingDescriptor` usage
  (`.agents/rules/ui-and-widgets/ui-panel-and-meta-registration.md`), pure
  views / Lit vs. imperative DOM (`.agents/rules/ui-and-widgets/`),
  constructor/`INJECT` DI and `requestUpdate()`, and standard view/presenter
  test helpers (`createViewFunctionStub`, `TestUniverse`;
  `.agents/rules/tests/`). Ask: "would a linter, type check, or shared rule
  already catch this, or would it be true for every panel?" If yes, leave it
  out.
- **Safety gate.** If the request covers more than 15 directories, ask the
  user to confirm the list before you start.

## Step 1: Pick the directories

Start with directories that have no `README.md` and get the most review
churn. To list directories without a README:

```bash
for d in front_end/{core,models,ui,panels}/*/; do
  [ -f "$d/README.md" ] || echo "$d"
done
```

Skip directories that hold only tests, fixtures, or generated code
(`front_end/testing`, `front_end/generated`, `front_end/third_party`).

When you document more than 5 directories, use one subagent per directory.
Give each subagent this skill and one target path. Each subagent writes only
its own `README.md`.

## Step 2: Scan the module

Read these sources in this order (you may also use `*.test.ts` to confirm
behavior):

1. **`BUILD.gn`.** Check for non-obvious entrypoint splits (for example an
   extra restricted entrypoint like `impl` in `models/stack_trace`, or a
   `forward` barrel), unusual `visibility` restrictions or holes, and the
   real unit test target name (`:unittests`, `:foundation_unittests`, or
   both).
2. **Entrypoints and core classes.** Read `<dir>.ts`, any `<dir>-meta.ts`,
   and the main implementation files to understand ownership boundaries and
   non-obvious runtime invariants.
3. **Recurring review feedback.** Read recent human review comments on CLs
   touching the directory (and check `.agents/rules/**` to avoid duplicating
   repo-wide rules).

## Step 3: Write the README

Use this template. Keep the four required headings verbatim so agents can
find them.

````markdown
# <Module name> (`front_end/<layer>/<dir>/`)

## Overview

<2–4 sentences: what this module owns, and what belongs in sibling or lower
modules. Link to related module READMEs with relative paths. No generic
layering or `devtools_foundation_module` boilerplate.>

## Public Interface & Entrypoints

<1–3 sentences naming the barrel (`<dir>.ts`) and calling out ONLY
non-obvious entrypoint splits or visibility exceptions (like
`models/stack_trace/README.md`). No GN target table and no file-by-file
key-classes inventory.>

## Local Invariants & Anti-Patterns

### 1. <Rule name>

<1–3 sentences: the module-specific rule and why it exists.>

```ts
// ❌ BAD: <why>
...
```

```ts
// ✅ GOOD: <why>
...
```

## Verification

```bash
./dt test front_end/<layer>/<dir>
autoninja -C out/Default front_end/<layer>/<dir>:unittests
./dt lint front_end/<layer>/<dir>
```
````

Guidance for each section:

- **Overview.** 2–4 sentences covering what this directory owns and where
  neighboring responsibilities live instead. Skip generic layer-direction and
  GN-template statements.
- **Public Interface & Entrypoints.** 1–3 sentences naming `<dir>.ts` (and
  any secondary entrypoint such as `<dir>-meta.ts`, `forward/forward.ts`, or
  a restricted `impl` target) plus any non-obvious `visibility` exception.
  Do not add a GN target table or a key-classes inventory.
- **Local Invariants & Anti-Patterns.** Write 2–4 module-specific rules that
  linters and TypeScript cannot catch. Each rule needs a ❌ / ✅ pair with
  real symbol names. Good sources:
  - Ordering, lifecycle, or ownership contracts between classes in this
    module.
  - Module-specific registration details, such as a host config `condition`
    that gates the whole module.
  - Host, CDP, or cross-module contracts this module owns.
- **Verification.** Use the real test target name from `BUILD.gn`
  (`unittests`, `foundation_unittests`, or both). If the module has E2E tests
  under `test/e2e/<dir>`, add `./dt test test/e2e/<dir>`. Don't use
  `npm run` or `npx` (see `devtools-verification`).

## Step 4: Check the README

Re-read every README you wrote or changed, and check:

1. Every symbol and file name exists:

   ```bash
   git grep -n "class <Name>\|function <Name>\|export .*<Name>" -- front_end/<layer>/<dir>
   ```

2. Every relative link resolves to an existing file.
3. The four required headings are present, with no GN target table and no
   key-classes inventory.
4. No `google3`, `go/`, or `freshness` text:

   ```bash
   grep -nE "google3|go/|freshness" front_end/<layer>/<dir>/README.md
   ```

5. ❌ / ✅ snippets use valid TypeScript and real APIs.

## Step 5: Upload

- READMEs need no `BUILD.gn` or `devtools_grd_files.gni` changes.
- Use one CL per directory so each module's OWNERS review only their own
  contract.
- Ask OWNERS to confirm the anti-patterns. Agents copy them as rules, so a
  wrong rule spreads.

## Related

- `code-review` — reviewers read the touched directory's `README.md`.
- `devtools-imports` — barrel and cross-module import rules.
- `devtools-model-management` — `BUILD.gn` targets for `front_end/models/`.
- `devtools-verification` — test, build, lint, and pre-upload verification commands.
- Exemplars: `front_end/core/sdk/README.md` and
  `front_end/models/stack_trace/README.md`.
