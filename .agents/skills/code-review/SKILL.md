---
name: code-review
description: Generic checklist for reviewing DevTools CLs (your own before upload, or someone else's on Gerrit). Covers test correctness (tautological/vacuous tests, cleanup, leaks), code clarity, CL hygiene, and points to the specialized skills to consult for imports, UI, testing, strings, models, and verification. Use when asked to review a CL, a diff, a patch, or to self-review before `git cl upload`.
---

# Code Review

This checklist comes from recurring reviewer feedback on landed DevTools CLs.
Use it for self-review before upload and for reviewing other people's CLs.

## 1. Gather context

- **Automated Review Agent (diff already in prompt):** Do not run shell
  commands. Use `read_file` to inspect enclosing classes/functions/tests and
  `search_files` to verify callers or conventions across the repository.
- **Local CLI / Interactive session (no diff in prompt):**
  - **Local change:** `git diff origin/main...HEAD` (or `git show HEAD` for a
    single-commit branch). To learn about the branch and upload workflow, see the
    `devtools-version-control` skill.
  - **Gerrit CL:** Use `devtools-version-control` for diffs, comments, messages,
    drafts, votes, and findings. Unauthenticated `curl` fallback (strip the
    leading `)]}'` line to get JSON):
    - Diff: `git cl diff` (for the current branch), or fetch the patch set.
    - Inline comments:
      `curl -s https://chromium-review.googlesource.com/changes/devtools%2Fdevtools-frontend~<CL_NUMBER>/comments | tail -n +2`
    - Messages:
      `.../changes/devtools%2Fdevtools-frontend~<CL_NUMBER>/messages`
  - Read the CL description first. Then check that the diff does what the
    description says, and nothing else.

## 2. Consult the specialized skills and rules

### Read the module contracts first

Before you review or write code in a directory, read its module contract:

- **`README.md`**: For each directory the diff touches, read the
  `README.md` in that directory. If there is none, read the nearest parent
  `README.md` (for example `front_end/panels/sources/README.md` for
  `front_end/panels/sources/components/Foo.ts`). Treat these sections as
  binding:
  - `## Public Interface & Entrypoints`: Flag new `visibility` holes, and
    new exports in the barrel that don't fit the module's stated purpose.
  - `## Local Invariants & Anti-Patterns`: Flag code that matches a ❌
    example, and point to the ✅ pattern.
  - `## Verification`: Check that the CL ran or added the listed tests.
- **`SECURITY.md`**: Read the nearest `SECURITY.md` (the root
  `SECURITY.md` if there is no closer one) when the diff touches host
  bindings, CDP message handling, file system access, or rendering of
  untrusted strings.
- **Stale contracts**: If the diff changes a public entrypoint, a
  `visibility` list, or a documented invariant, the same CL must update the
  `README.md`. If a directory has no `README.md`, you may suggest one with
  the `devtools-readme-bootstrap` skill. Do not block the CL on it.

### Load the matching skills and rules

Load the skill or `.agents/rules/` files that match what the diff touches, and apply their rules:

| If the diff touches… | Load skill or rules |
| :--- | :--- |
| Any `import` statement, or a new cross-module dependency | `devtools-imports` |
| `UI.Widget`, lit-html views, components, CSS, or UI layout changes | `ui-widgets`, `visual-regression-audit` |
| Reviewing UI and widgets (`front_end/(panels|ui)/**/*.{ts,css}`) | `.agents/rules/ui-and-widgets/*.md` |
| Migration of legacy imperative DOM to widgets or Lit | `ui-eng-vision-orchestrator` (and its sub-skills) |
| New or changed tests: choosing unit, API, or E2E | `devtools-testing-guidance` |
| Reviewing tests (`*.test.ts`, `test/**`, `front_end/testing/**`) | `.agents/rules/tests/*.md` |
| Tests that use `describeWithEnvironment`, or foundation modules | `foundation-test-migration` |
| Ported Chromium web tests (`web_tests/http/tests/devtools`) | `migrate-chromium-test` |
| Flaky or disabled tests, or `it.skip` / `it.skipOnPlatforms` | `fix-tests` |
| Rendering user-controlled strings (URLs, names, console text) | `devtools-unicode-escaping` |
| Adding or modifying `UIStrings` or `@description` / `@example` L10n comments | `devtools-uistrings` |
| `front_end/models/*`, `BUILD.gn`, `devtools_grd_files.gni`, entrypoints | `devtools-model-management` |
| Reviewing foundation and models (`front_end/(core|models|entrypoints|generated)/**`) | `.agents/rules/models-and-core/*.md` |
| Merging modules or consolidating `BUILD.gn` | `merging-devtools-module` |
| `Settings` registrations and descriptors | `devtools-setting-migration` |
| Stack traces, source maps, `DebuggerWorkspaceBinding` | `devtools-source-maps` |
| Building, running tests, lint, or pre-upload checks | `devtools-verification` |
| Adding or changing a directory `README.md` module contract | `devtools-readme-bootstrap` |
| Any file under `for_agents/**` | `for_agents/AGENTS.md` (and `for_agents/SECURITY.md` when relevant) |

## 3. Boundaries vs. Interiors

- **Enforce module boundaries strictly:** Prioritize boundary invariants—module
  entrypoints (`foo.ts`, `foo-meta.ts`), GN `visibility` and dependency edges,
  strict `core -> models -> ui -> panels` layering, `SettingDescriptor`
  placement in the lowest layer where used, public widget/component APIs
  (`DEFAULT_VIEW` input/output contracts), CDP protocol contracts, and test
  validity.
- **Avoid uncodified interior style nits:** Do not flag subjective stylistic
  preferences inside module interiors unless backed by a lint rule or an
  explicit rule under `.agents/rules/`.

## 4. Shared False-Positive Guards

Check these guards before reporting any finding (including general review
findings):

- **Lit `@SomeEvent=${handler}` bindings on `<devtools-widget>` (or a
  widget's `element`):**
  - **Do not flag** `@SomeEvent=${handler}` as "never fires" or "lowercased
    by the HTML parser" when the child widget class is built with
    `Common.ObjectWrapper.eventMixin(...)` on top of `UI.Widget.Widget` /
    `UI.Widget.VBox` / `UI.Widget.HBox`:
    1. `eventMixin.dispatchEventToListeners` (`front_end/core/common/Object.ts`)
       also calls `this.dispatchDOMEvent(new CustomEvent(eventType, {detail: eventData[0]}))`,
       and `Widget.dispatchDOMEvent` dispatches it on `widget.element` (which
       is the `<devtools-widget>` host element when instantiated with `widget()`).
    2. Lit preserves the exact case of `@`, `.`, and `?` binding names by
       reading the original template strings (`attrNames[]` in
       `front_end/third_party/lit/lib/lit.js`), not the lowercased attribute
       names from the HTML parser. So `@PaintProfilerRequested` registers
       `addEventListener('PaintProfilerRequested', ...)`, and `event.detail`
       carries the first payload argument.
  - **Do flag** it when:
    1. The event source extends `Common.ObjectWrapper.ObjectWrapper` directly
       or holds one by composition instead of `eventMixin` on `UI.Widget` (it
       has no `dispatchDOMEvent`, so no DOM `CustomEvent` is fired).
    2. The listener is attached on an ancestor element above the widget's
       host element (`new CustomEvent(...)` in `Object.ts` does not set
       `bubbles: true`).
    3. The `@SomeEvent` handler reads `(event as any).data` instead of
       `(event as CustomEvent<T>).detail`.
- **Multi-line `html` template whitespace (`front_end/ui/lit/strip-whitespace.ts`):**
  - **Do not flag** newlines and indentation spaces between expressions and
    inline elements in multi-line `html` templates from `ui/lit/lit.js`.
    DevTools' custom `html` tag strips `\n\s*` outside `<...>` tags at
    runtime.
- **Generated `.css.js` imports in `<style>${styles}</style>`:**
  - **Do not flag** interpolating `*.css.js` default imports into `<style>`
    in Lit templates. Generated `.css.js` files export plain CSS strings, not
    `CSSStyleSheet` objects.

## 5. Test correctness (the most common review feedback)

- **Tautological tests:** A test must exercise real production code. If a
  mock does the thing the test asserts (for example, a mocked `DOM.undo` that
  calls `removeSection()` directly, followed by an assertion that the section
  was removed), the test checks the mock and nothing else. Mock the *boundary*
  instead (for example, have the CDP stub emit `CSSModel.Events.StyleSheetChanged`)
  and let production code react to it.
- **Vacuous tests:** Look for local promises or data that are never connected
  to DevTools logic, or stubs (like `initialize`) that skip the code path under
  test. These tests pass because nothing happens.
- **Assertions that check the setup:** For example,
  `assert.isNull(pane.node())` right after `pane.setNodeForTest(null)`. Each
  assertion should verify the behavior that the test name describes.
- **Test lives where it belongs:** A test in `Foo.test.ts` should exercise
  `Foo`. Move logic-only tests to the model's test file (for example,
  `CSSMatchedStyles.test.ts`). Otherwise, render the UI and assert on the DOM.
- **Test covers the scenario it claims:** For example, an "iframe event
  listeners" test must select a node *inside* the iframe. It is not enough
  that it passes on `<body>` of the main frame.
- **Right suite:** Ask whether an E2E test could be a unit test, or whether the
  E2E coverage is intentional for a user story. See `devtools-testing-guidance`.
- **No `describeWithEnvironment`:** Flag newly added `describeWithEnvironment`
  suite blocks in new or migrated unit tests; prescribe plain `describe` (from
  `'mocha'`) with `TestUniverse` and modular setup hooks (`setupLocaleHooks()`,
  `setupSettingsHooks()`, `setupRuntimeHooks()`; see
  `foundation-test-migration`) instead. Do not require a small bugfix CL that
  only adds or updates an `it()` inside an untouched pre-existing
  `describeWithEnvironment` suite to migrate the whole file.
- **E2E selectors match real UI:** Labels and `aria-label`s must match the
  actual strings, for example "Show user agent shadow DOM" and not "User agent
  shadow DOM". Check that the setting being toggled actually affects the
  scenario.
- **E2E async rendering & split-view selectors:** Watch for two common E2E
  selector races:
  - **Async `requestUpdate()` state transitions:** Bare `waitFor('.pane')` on an
    already-mounted element resolves before the next animation frame runs
    `performUpdate()`. Require a compound state selector such as
    `waitFor('.pane.minimized')` or `waitFor('.pane:not(.minimized)')`.
  - **`<devtools-split-view>` hidden sidebars:** `<devtools-split-view>` hides
    collapsed sidebars via `hideWidget()` (adding `.hidden`) instead of
    `detach()`. Require `:not(.hidden)` in `waitFor` / `waitForNone` sidebar or
    drawer selectors (for example `.drawer-tabbed-pane:not(.hidden)`).
- **Type-signature sweeps & untyped Sinon assertions:** When a constructor,
  method, or `ViewInput` callback signature changes, check untouched `.test.ts`
  and `.test.api.ts` callers across the repository (`devtools_entrypoint`
  bundles with `esbuild` and `--skip-ninja` skips `tsc`, so stale cross-module
  callers are missed until `front_end:unittests` and `front_end:api_tests`
  build). Also inspect untyped `sinon.assert.calledOnceWithExactly(...)` and
  `calledWith(...)` calls, where TypeScript will not flag stale argument lists.
- **Manifest reachability in `front_end/BUILD.gn`:** When a CL adds a new
  subdirectory `:unittests`, `:foundation_unittests`, or `:api_tests` target,
  verify it is wired into the matching root `group(...)` in `front_end/BUILD.gn`
  (see `devtools-testing-guidance`).
- **Fail fast:** Throw or assert when a required value is missing. Don't let
  the test time out later.
- **Pre-migration tests for legacy widgets:** When reviewing tests added ahead of
  replacing a legacy widget (`TreeOutline`, `DataGrid`, `ListControl`,
  `ListWidget`), check that DOM/tree inspection is encapsulated in local test
  helpers (`dumpTree()`, `findTreeItem()`, `activateRow()`) rather than
  repeated across every `it()` block, and ask for `assertScreenshot(...)` golden
  tests so visual regressions are caught independently of the legacy widget
  implementation.

## 6. Test hygiene and cleanup

- Pair every `beforeEach` singleton creation with a cleanup in `afterEach`
  (for example, `CSSWorkspaceBinding.removeInstance()` or
  `WorkspaceImpl.removeInstance()`) so that state does not leak between tests.
- Do not add manual `try { … } finally { clock.restore(); }` or
  `afterEach(() => sinon.restore())` boilerplate: `front_end/testing/test_setup.ts`
  automatically drains and restores Sinon fake timers, stubs, and spies after
  every test, and `@devtools/no-manual-sinon-restore` flags `.restore()` inside
  `afterEach`/`after`. Only call `.restore()` mid-test when re-stubbing a method
  or returning to real timers inside the same `it()` block.
- Don't stub the same method twice without calling `restore()` first. Sinon
  throws `Attempted to wrap … which is already wrapped` when the object is the
  same instance.
- Remove guards that were copied from helpers for no reason (for example,
  `if (!stub.called) …` in a test that stubs the method only once).

## 7. Code clarity

- Don't take detours to reach a value. If a module is imported, call
  `TextUtils.TextRange.TextRange.fromObject(...)` directly instead of going
  through `rule.style.range.constructor`.
- Look for dead code, leftover debug code, commented-out blocks, pure-whitespace
  diff hunks in non-CSS files, and unrelated formatting churn.
- **Live-code & abstraction checks in UI migrations**: Flag `DEFAULT_VIEW` or
  `*_VIEW` functions that have zero production callers in the CL (unused views
  staged for a later CL), stateless single-row/item child `UI.Widget` subclasses
  where a `LitTemplate` helper in the parent view suffices, and call sites that
  inline non-trivial shared helpers (such as `UI.UIUtils.maybeCreateNewBadge`)
  instead of converting the shared helper to return `LitTemplate`.
- Check that the change stays in scope. Flag unrelated refactors that should be
  split into a separate CL.
- Check for lifecycle issues: event listeners and observers that are added
  without being removed, and async work that continues after a widget is
  detached.

## 8. CL hygiene

- The description explains *why*, including external dependencies (for
  example, "V8 will stop emitting X; this must land first").
- Include a `Bug:` or `Fixed:` trailer, or `Bug: None`. Keep lines under 72
  characters, and keep diffs at or under `350` changed lines (`insertions + deletions`)
  where practical.
- **Descriptive subject lines & live vertical splits**: The first line (`<= 72`
  chars) must describe *what the CL changes functionally*, never which step or
  pass of a migration it is (no `Pass 1:`, `(2/6)`, or `Step 3 of migration` in
  the subject; place stack context in the body if needed). Flag split CLs that
  defer unit tests to a follow-up test-only CL or defer dead-code removal to a
  cleanup-only tail CL.
- **Never add Piper `KEY=VALUE` tags:** Flag any column-0 lines matching
  `TAG=`, `CONV=`, `BUG=`, `FIXED=`, or `MARKDOWN=true`. DevTools commit
  descriptions must use standard Git trailers (such as `Bug:`, `Fixed:`, and
  `Ai-Assisted: true` for AI-assisted CLs) rather than Piper tags, which break
  Git trailer parsing and are rejected by `PRESUBMIT.py`. Agent conversations
  should be linked out of band via
  `git config --global cl.upload-conversation-id true`.
- **UI Eng Vision migration completeness & `Fixed:` vs `Bug:`**: Flag
  `Fixed: <id>` on UI Eng Vision migration CLs when core violations remain in
  the target file: legacy `UI.TreeOutline` or `extends UI.TreeOutline.TreeElement`
  subclasses, `UI.ListControl`, `UI.ListWidget`, `UI.InplaceEditor`, non-MVP
  constructors (missing `element?: HTMLElement` or injectable `view = DEFAULT_VIEW`),
  missing `static override readonly INJECT` for Universe dependencies, custom
  `#renderView()` helpers bypassing `override performUpdate()` +
  `this.requestUpdate()`, constructor-bound model/setting listeners instead of
  non-destructive `wasShown()`/`willHide()` subscriptions, synchronous
  `this.performUpdate()` calls in presenter methods, or TypeScript `private`
  fields not required by `legacy_test_runner`/`blink/web_tests`. Note
  explicitly that a clean `@devtools/no-imperative-dom-api` lint pass does
  **not** prove completeness because ESLint misses `TreeElement` subclasses and
  `UI.ListControl`. Intermediate CLs in a multi-CL migration must use
  `Bug: <id>`, reserving `Fixed: <id>` for the final CL.
- **Fixing legacy Blink `http/tests/devtools` web tests:** Flag presenters that
  call synchronous `this.performUpdate()` solely to keep legacy `chromium/src`
  `http/tests/devtools/**` web tests passing (when production code does not
  immediately focus or measure rendered DOM). Update the web test or
  `*TestRunner.js` helper to `await UI.Widget.Widget.allUpdatesComplete` (and
  `devtoolsTree.flushPendingUpdatesForTesting()` when dumping `<devtools-tree>`)
  instead.
- **Component contract preservation**: Flag feature or panel migrations that
  widen `front_end/ui/legacy/` component contracts (such as exporting internal
  classes or turning `*ForTest()` or `*ForTesting()` methods on `Treeoutline.ts`
  into public APIs).
- **`.agents/` rules, skills, & `docs/` changes:** Whenever a CL adds a new
  `.agents/rules/<group>/*.md` file, require registering its path in the root
  `DIR_METADATA` `agentic_review` block (`CheckDirMetadataFormat` in
  `PRESUBMIT.py`) so `ChromiumCodeReviewAgent` loads it. Verify that code
  snippets in `.agents/` and `docs/` use valid TypeScript/GN syntax, reference
  real repository class, method, and GN target names, and preserve coverage from
  existing rule examples.
- Disabled tests reference a bug.
- Presubmit, lint, and format pass. See `devtools-verification`.

## 9. Writing review comments

- Be specific: cite file and line, explain the concrete failure mode (such as
  a leak, a hang, or "passes vacuously"), and suggest a fix. Include a code
  snippet when it helps.
- Separate blocking issues from nits and questions (for example, "Should we
  move this to a unit test?").
- When a reviewer's concern is not an actual bug, reply with the rationale.
  Don't make a silent change.
