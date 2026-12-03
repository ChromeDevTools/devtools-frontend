---
name: devtools-readme-bootstrap
description: Bootstraps or corrects owner-grade README.md module contracts for directories under front_end/ (core, models, ui, panels). Reads BUILD.gn targets, entrypoints, visibility lists, and key classes, and writes a code-grounded README with Overview, Public Interface & Entrypoints, Local Invariants & Anti-Patterns, and Verification sections. Use when asked to document a DevTools module, add a README to a front_end/ directory, or refresh a stale module contract.
---

# Bootstrap DevTools module READMEs

A module `README.md` is the contract for one directory under `front_end/`.
Authors and reviewers (humans and agents) read it before they touch the
directory. The `code-review` skill tells them to do this.

A good contract answers four questions:

1. What is this module for, and what is it **not** for?
2. Which files are public (the `bundle` entrypoint), which are internal, and
   which modules may depend on it (`visibility` in `BUILD.gn`)?
3. Which local rules do reviewers keep repeating? Show each rule as a
   ❌ / ✅ pair with real code.
4. How do I test a change here?

This skill is the DevTools version of the Elephant-and-Goldfish (EGM)
`egm-bootstrap` skill. It uses GN instead of Blaze, `./dt test` instead of
`blaze test`, and plain Gitiles Markdown.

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
  title, prose, design-doc links, and diagrams. Add the missing sections around
  them.
- **Stay short.** Aim for 80–200 lines. Point to other skills and READMEs
  instead of copying their content.
- **Don't copy what the code already says.** Don't list every export of the
  barrel, every `visibility` entry, or every consumer. Those lists go stale
  within weeks. Point to `<dir>.ts` and `BUILD.gn` instead.
- **Don't restate repo-wide rules.** Skip rules that ESLint, another skill,
  or an `.agents/rules/` file already covers for every module. Examples:
  barrel-only imports (`@devtools/es-modules-import`); lazy `-meta.ts`
  loading or resolving settings through `SettingDescriptor`s
  (`.agents/rules/ui-and-widgets/ui-panel-and-meta-registration.md`); pure
  views, injected `view` functions, and Lit instead of imperative DOM
  (`.agents/rules/ui-and-widgets/`); injecting models through the constructor
  or `INJECT` instead of calling `.instance()`, and scheduling updates with
  `requestUpdate()` (`front_end/foundation/README.md`,
  `.agents/rules/ui-and-widgets/`); and how to test views and presenters
  (`createViewFunctionStub`, `TestUniverse`; `.agents/rules/tests/`). Module
  setup that tests need (for example a fake for this module's backend) is
  fine.
  Ask: "would this rule be true for every `-meta.ts` or every panel?" If
  yes, it belongs in a shared rule, not here. Document only what is specific
  to this module.
- **Safety gate.** If the request covers more than 15 directories, ask the
  user to confirm the list before you start.

## Step 1: Pick the directories

Start with directories that have no `README.md` and get the most review
churn. To list the directories without a README:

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

Read these sources in this order. Don't read `*.test.ts` files for the
interface, but you can use them to confirm behavior.

1. **`BUILD.gn`.** Record every target and its role:
   - `devtools_module`, `devtools_foundation_module`, or `devtools_ui_module`
     — the implementation `sources` and their `ts_deps`.
     `devtools_foundation_module` code must also run in Node.js (see
     `front_end/foundation/README.md`).
   - `devtools_entrypoint("bundle")` — the public barrel file (`<dir>.ts`).
     Other modules import only this file.
   - `devtools_entrypoint("meta")` — the `<dir>-meta.ts` file that registers
     views, actions, settings, and revealers without loading the module.
   - Any other `devtools_entrypoint` (for example `impl` in
     `models/stack_trace`) — an extra, often restricted, entrypoint.
   - `visibility` lists — who may depend on each target. `"*"` means anyone.
     `devtools_panels_visibility` and `devtools_visibility` come from
     `front_end/panels/visibility.gni` and `front_end/visibility.gni`.
   - `unittests` / `foundation_unittests` targets — where the tests live.
2. **Entrypoints.** Read `<dir>.ts` and `<dir>-meta.ts`. The barrel lists the
   public surface. The meta file lists lazy registrations
   (`UI.ViewManager.registerViewExtension`, `UI.ActionRegistration.registerActionExtension`,
   `Common.Settings.registerSettingExtension`, `Common.Revealer.registerRevealer`).
3. **Key classes.** Read the 3–6 largest or most-imported implementation files.
   Note singletons (`static instance()`), `INJECT` declarations, event types,
   settings, and CDP domains they use.
4. **Consumers.** Search for imports of the barrel to see how other modules use
   it:

   ```bash
   git grep -l "<dir>/<dir>.js'" -- front_end | grep -v "^front_end/<layer>/<dir>/"
   ```

5. **Recurring review feedback.** Look at `.agents/rules/**` and the
   `code-review` skill for rules that apply to this directory. If you have
   Gerrit access, read recent review comments on CLs that touch the directory.

## Step 3: Write the README

Use this template. Keep the four required headings exactly as written so
agents can find them.

````markdown
# <Module name> (`front_end/<layer>/<dir>/`)

## Overview

<2–5 sentences: what the module does, which layer it is in, and what it
must not do. Link to related module READMEs with relative paths.>

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `<dir>.ts` | <who, in words> | <public surface> |
| `:meta` | `<dir>-meta.ts` | `../../entrypoints/*` | <registrations> |
| `:<dir>` | — (implementation) | — | <internal sources> |

`<dir>.ts` defines the public surface. Files it does not re-export are
internal. `BUILD.gn` has the exact `visibility` lists.

- **Key classes:** 3–6 entry points to the code, one line each, with the
  file name.

## Local Invariants & Anti-Patterns

### 1. <Rule name>

<One sentence: the rule and why it exists.>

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

- **Overview.** State the layer (`core`, `models`, `ui`, or `panels`) and the
  dependency direction (`core -> models -> ui -> panels`). Say what belongs in
  a lower layer.
- **Public Interface & Entrypoints.** Summarize who may depend on each target
  in words (for example "entrypoints and a few sibling panels"). Explain
  anything surprising, such as a restricted extra entrypoint. Don't copy the
  lists themselves.
- **Local Invariants & Anti-Patterns.** Write 2–5 rules. Each rule needs a
  ❌ / ✅ pair with real symbol names from this module. Good sources:
  - Ordering, lifecycle, or ownership contracts between classes in this module.
  - Module-specific registration details, such as a host config `condition`
    that gates the whole module.
  - Host and CDP boundaries (`core/host`, `core/sdk`), or cross-module
    contracts this module owns.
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

2. Every GN target and `visibility` entry matches `BUILD.gn`.
3. Every relative link resolves to an existing file.
4. The four required headings are present.
5. No `google3`, `go/`, or `freshness` text:

   ```bash
   grep -nE "google3|go/|freshness" front_end/<layer>/<dir>/README.md
   ```

6. ❌ / ✅ snippets use valid TypeScript and real APIs.

## Step 5: Upload

- READMEs need no `BUILD.gn` or `devtools_grd_files.gni` changes.
- Put up to 8 READMEs in one CL. Add the module OWNERS as reviewers so they
  can correct the invariants.
- Ask OWNERS to confirm the anti-patterns. Agents copy them as rules, so a
  wrong rule spreads.

## Related

- `code-review` — reviewers read the touched directory's `README.md`.
- `devtools-imports` — barrel and cross-module import rules.
- `devtools-model-management` — `BUILD.gn` targets for `front_end/models/`.
- `devtools-verification` — `./dt test`, `autoninja`, and `./dt lint`.
- Exemplars: `front_end/core/sdk/README.md` and
  `front_end/models/stack_trace/README.md`.
