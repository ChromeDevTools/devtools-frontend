---
name: migrate-chromium-test
description: Use when migrating Chromium layout tests to DevTools unit tests, API tests, or E2E tests.
---

## Workflow

### 1. Identify the Test to Move

- You should have already received the issue ID, the test title, and the exact local paths of the downloaded legacy test file (`.js`) and its expectation file (`-expected.txt`) in your initial prompt.
- Refer to these local copies as you write the new modern test.

### 2. Determine Target Location & Test Suite Type

Investigate what files are being tested, start location should be `front_end/`.Consult the `devtools-testing-guidance` skill to select the appropriate test suite.
- **Pure CDP protocol tests:** If a legacy `http/tests/devtools/` test exercises only Blink or V8 CDP backend commands (`TestRunner.*Agent.invoke_*`) without testing `front_end/` logic, migrate it in `chromium/src` to `third_party/blink/web_tests/inspector-protocol/` (or `third_party/blink/web_tests/http/tests/inspector-protocol/` when OOPIFs or an HTTP server are needed), starting any new Blink HTML test resource with `<!DOCTYPE html>`.
- **Lowest suite that can observe the behavior:** Choose the suite before you write code. Try them in this order and stop at the first one that works: `inspector-protocol/` test (see above), unit test, API test, E2E test. Most legacy tests ran in a real browser but assert frontend logic (formatting, rendering, click handling, model or binding state). A unit test can reach that logic, for example with `SDK.RemoteObject.RemoteObject.fromLocalObject(...)`, `createContentProviderUISourceCodes(...)` from `front_end/testing/UISourceCodeHelpers.js`, `MockCDPConnection`, or `renderElementIntoDOM`. Use an API test when the test needs a real page or real V8/Blink behavior over CDP, but asserts no DevTools UI. Write an E2E test only when the assertion needs the real DevTools UI and a real inspected page together, and give that reason in the CL description.
- **Split mixed legacy tests:** If only a part of a legacy test needs a real browser, move the other parts to unit tests and keep the E2E part small.
- **Keep CLs small and scoped:** Split migrations along module or panel boundaries (for example `sdk/` vs. `panels/`) rather than bundling multiple panels into one CL. Keep live API tests (`*.test.api.ts`) in separate CLs from mocked unit tests (`*.test.ts`). When a migration exposes a production bug or requires refactoring production code to expose a testable seam, land that production change and its own unit tests in a standalone prerequisite CL first.
- **Placement:** Add the test to a file whose suite already covers the same feature (`Foo.test.ts` exercises `Foo`; an E2E file that is named after one feature holds tests for that feature only). Never append to an unrelated file because its setup is convenient. If no file fits, create a dedicated file (for E2E tests `test/e2e/<panel>/<feature>.test.ts`) and add it to `BUILD.gn`. For E2E tests the file also matters on the CQ: the flake detection step runs every test in a modified E2E test file 10 times, so a flaky test that was already in the file can fail your CL.
- **Existing coverage:** Before you add a test, read the tests that are already in the target file. For an E2E test, also read the unit tests of the code that it exercises. If the behavior is already covered, do not add a duplicate. Add only the cases or assertions that are missing.

### 3. Convert the Test Content

- **Testing Style:** Rewrite legacy `TestRunner` calls into modern Mocha (`describe`, `it`) and Chai assertions (`assert.strictEqual`, `assert.isTrue`, `assert.deepEqual`, `assert.isNotNull`, `assert.instanceOf`).
- **Import Conventions:** Strictly follow the `devtools-imports` skill:
  - Import cross-module code via module entrypoints (e.g., `import * as Module from '../module/module.js'`).
  - Always use `import * as` for cross-module imports.
- **Environment & Setup Selection:** Both foundation and UI/widget tests use plain `describe` (from `'mocha'`) with `TestUniverse` and modular setup hooks (`setupLocaleHooks()`, `setupSettingsHooks()`, `setupRuntimeHooks()`).
  - **Foundation / Non-UI Tests:** Follow the `foundation-test-migration` skill. Use `TestUniverse` and setup hooks (`setupLocaleHooks()`, `setupSettingsHooks()`, `setupRuntimeHooks()`) instead of DOM-heavy singletons or `describeWithEnvironment`. Use `universe.createTarget()` and `MockCDPConnection` for CDP mocking.
  - **UI & Widget Tests:** Follow the `devtools-ui-widgets` skill. Use `renderElementIntoDOM` from `front_end/testing/DOMHelpers.js` for mounting elements, or `createViewFunctionStub` and `view.nextInput` from `front_end/testing/ViewFunctionHelpers.js` for testing MVP widget presenters. When a test only verifies rendered DOM markup, layout, or accessibility, call `DEFAULT_VIEW(...)` directly with explicit `ViewInput` state into a mounted container rather than instantiating the full presenter widget (which avoids `wasShown()` side effects and unawaited background work).
  - **Accessibility Audits (Unit Tests):** Prefer `assertNoAxeViolations(element)` (from `front_end/testing/AxeHelpers.js`) or `renderElementIntoDOM(el, {auditA11y: true})` over raw `getAxeViolations(...)`. Do not run a redundant second audit on child custom elements or shadow roots inside an already-audited container (`assertNoAxeViolations` already traverses open shadow trees). Always assert that expected populated content has rendered before auditing so an empty placeholder does not pass vacuously.
- **Code Comments:**
  - Must be full sentences ending with a period (except when the entire comment is a URL).
  - Do **not** include comments like `// Replaces web test: http/tests/devtools/...`. Since migrated web tests are deleted, these references become stale.
- **Accessing Private Members & Events:** Avoid calling private methods or accessing internal tokens. Test public APIs or trigger behavior by dispatching standard DOM/SDK events instead.
- **No Manual Shadow DOM Piercing:** Never access `.shadowRoot` or `.templateRoot` (or pierce child custom element shadow DOM manually with `>>>` or shadow selectors) on DevTools UI components in unit or E2E tests. Use public component and test APIs instead (for example `element.deepInnerText()`, `CheckboxLabel.getLabelText()`, `Buttons.Button.Button` properties such as `accessibleLabel`, `UI.Widget.Widget.get(...)` / `EmptyWidget.header`, `tree.getInternalTreeOutlineForTest()`, `createViewFunctionStub`, or `assertNoAxeViolations(element)` which already traverses open shadow trees).
- **E2E Tests:** Read `test/e2e/README.md` first, and apply these rules:
  - **Check every selector against the current source:** Before you use a selector, class name, `aria-label`, or helper, open the production file on current `origin/main` that renders the element (or the helper in `test/e2e/helpers/`) and confirm that it still matches. Do not copy selectors from the legacy test, from an older E2E test, or from memory. The DevTools DOM changes often (for example, a wrapper `<div>` becomes a `<devtools-widget>`), and a stale selector only shows as a timeout. Prefer the existing helpers in `test/e2e/helpers/`. When a helper and your test need the same selector, export it from the helper file instead of copying it.
  - **Know what a helper checks:** Read a helper before you rely on it. For example, `waitForHighlightedLine` waits for `.cm-highlightedLine` (a revealed location), not for the line where the debugger is paused (`.cm-executionLine`).
  - **Click with `devToolsPage.click(selector)`:** It retries until the click succeeds and then drains the task queue. Do not call `.click()` on an `ElementHandle` that you got earlier, because DevTools can render the element again in between (`clickElement` is deprecated for this reason). Do not click at pixel offsets; click the child element that the user would click (for example the expand icon). The retry only happens when the click throws. It does not help when rows that load asynchronously above the target move it, so that the click lands on a different element. Wait until the content above the click target has finished loading before you click.
  - **Wait for the state that you assert:** `waitFor(selector)` resolves as soon as a matching element exists, also when the element is hidden or is a placeholder that the next render replaces. Use a selector that describes the final state (for example `:not([hidden])`), and query inside `waitForFunction` instead of keeping a handle across renders. Wait until link text is not empty before you compare it, because locations are linkified asynchronously.
  - **Wait for the old state to go away after `inspectedPage.reload()`:** The call returns before DevTools has processed the navigation. First wait until something that existed only before the reload is gone (`waitForNone`), then assert the state after the reload. Otherwise the assertions can pass against the old DOM.
  - **Do not prove a negative with a delay:** `drainTaskQueue()` waits for one `setTimeout(0)`, and `raf()` or `timeout()` are no better. An assertion that nothing happened after such a wait also passes when the action is only slow. Assert that something does not happen in a unit test, where the code under test runs synchronously.
  - **One test per code path:** Each `it()` gets a fresh browser context and reloads DevTools. When several cases exercise the same code path with different inputs, cover them in one test and reset the state between the cases. Unit tests keep one behavior per `it()`.
  - **Do not restore state at the end of a test:** Because each `it()` gets a fresh browser context, it is not necessary to reset a setting or other state in `finally`. Such cleanup also hides failures: the screenshots of a failed test are taken after `finally` has run, so cleanup that changes the UI (for example, opening Settings to reset a preference) replaces the failing state.
  - **Operating system state is shared between tests:** The browser process is reused, so a fresh browser context does not isolate the system clipboard. Test copy actions in a unit test, where you can stub `InspectorFrontendHostInstance.copyText`. If an E2E test must read the clipboard, assert the exact expected text and not only that the clipboard is not empty, because the clipboard can still hold the text from an earlier test.
- **API Tests:** `ApiStateProvider` navigates the page to `empty.html` before DevTools attaches, and `TargetUniverse` waits for the startup CDP commands before the test body runs. Do not reload the page or wait for models to become ready at the start of a test. Avoid racy CDP session handling: do not race Puppeteer's separate CDP session against the DevTools target session without explicit synchronization, never leave an unawaited `inspectedPage.evaluate` pending across a `debugger;` pause, create the resume promise with `const resumed = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerResumed);` before calling `debuggerModel.resume();` and `await resumed` afterwards, and always release manually created `runtimeModel.createRemoteObject(...)` handles in `try`/`finally` (`obj.release()`).
- **Protocol Event Handlers (`inspector-protocol/`):** Never emit racy CDP session handlers. Register CDP event listeners before issuing the triggering command, never assume relative ordering across independent pipes or domains (such as `Network.requestWillBeSent` vs. `Network.responseReceivedExtraInfo` or `Network.signedExchangeReceived`), never gate one listener on state captured by another, use deterministic protocol synchronization (such as `Fetch` request pausing) instead of wall-clock delays, and fail fast when unexpected extra requests or events arrive rather than waiting until timeout.

### 4. Update BUILD.gn Configuration

Every newly created test file must be added to the appropriate target in its folder's `BUILD.gn`:

> [!IMPORTANT]
> If you omit the test file from `BUILD.gn`, the test target will not be compiled by Ninja and will be skipped by test runners.
When adding a brand-new `unittests`, `foundation_unittests`, or `api_tests` target in a subdirectory `BUILD.gn`, also wire it into the matching root `group(...)` in `front_end/BUILD.gn` (see `devtools-testing-guidance`).

### 5. Verify the Changes

Use the `devtools-verification` skill to build and verify your changes.
- **E2E tests:** Rebase onto the latest `origin/main` and run the new test repeatedly immediately before you upload (`./dt test --repeat=10 <FILEPATH>`). A migration that was written against an older checkout can pass there and fail against the current DevTools DOM.

### 6. Evaluate Test Completeness and Utility

- Critically review the newly created test to ensure it provides meaningful coverage. Cross-reference it with the original Chromium layout test to verify that all original behaviors, edge cases, and assertions have been fully migrated.
- If the newly added test does not test any logic from the component but only tests getters from mocked data, explain to the user that this test does not add value and it is better to close it without adding the test. Provide a command without executing it to close the issue as "Fixed".

### 7. Upload the CL

Follow the `devtools-version-control` skill when uploading CLs.
Follow the following format and constraints:
   - **Title line:** `[test-migration] Migrate <short test name> test to <unit|API|E2E> test`
   - **Body:** `This CL migrates the legacy layout test <long test name> to a <unit|API|E2E> test in <new test name>. <optional additional explanation; for an E2E test, why a unit or API test cannot cover it>`
   - **Body appendix:** `https://crsrc.org/c/third_party/blink/web_tests/<long test name>;drc=4d51e9cab50efd0f8029c45a486e199a1d519fd1`
   - **Bug line:** `Bug: <issue number>` on the `devtools-frontend` CL when a follow-up `chromium/src` CL still needs to delete the legacy web test, and `Fixed: <issue number>` only on the final CL that completes the migration (such as the `chromium/src` deletion CL or a single-CL `inspector-protocol/` migration, where you may also pair the issue's active parent tracker in `Bug:`; never reference closed bug `407751692`).
   - **AI-assisted trailer:** Include `Ai-Assisted: true` in the footer block for AI-assisted CLs.
   - **Line Length Constraint:** Wrap all lines in the commit message to a maximum of 72 characters per line.
   - **No Piper tags:** Never add Piper `KEY=VALUE` tags (such as `TAG=agy` or `CONV=...`); use Git trailers only (`PRESUBMIT.py` rejects Piper tags).
   - **Clean up `chromium/src` expectations on deletion:** When deleting the legacy `.js` and `-expected.txt` files in `chromium/src`, remove any matching entries from `TestExpectations`, `MSANExpectations`, `ASANExpectations`, `LeakExpectations`, `FlagExpectations/*`, `SlowTests`, and `NeverFixTests` under `third_party/blink/web_tests/`.

Example commit message:

```text
[test-migration] Migrate console-eval-global test to unit test

This CL migrates the legacy layout test
http/tests/devtools/console/console-eval-global.js to a unit test in
ConsolePrompt.test.ts. It verifies that the evaluation in ConsolePrompt
is performed in the correct execution context (the active one) and with
the correct expression.

https://crsrc.org/c/third_party/blink/web_tests/http/tests/devtools/console/console-eval-global.js;drc=4d51e9cab50efd0f8029c45a486e199a1d519fd1

Bug: <issue number>
Ai-Assisted: true
```


---

## Conversion Examples

### Example 1: UI Unit Test (`DataGrid.test.ts`)

#### Legacy Test (`datagrid-editable-longtext.js`)

```javascript
import {TestRunner} from 'test_runner';
import * as DataGrid from 'devtools/ui/legacy/components/data_grid/data_grid.js';

(async function () {
  TestRunner.addResult('This tests long text in datagrid.');
  // ... setup grid ...
  TestRunner.addResult('Original lengths');
  // ... dump results ...
  TestRunner.completeTest();
})();
```

#### Converted UI Test (`DataGrid.test.ts`)

```typescript
import {assert} from 'chai';
import {describe, it} from 'mocha';

import {renderElementIntoDOM} from '../../../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';

import * as DataGrid from './data_grid.js';

describe('DataGrid', () => {
  setupLocaleHooks();

  it('tests long text in datagrid', () => {
    // ... setup grid ...
    const grid = new DataGrid.DataGrid.DataGridImpl({...});
    renderElementIntoDOM(grid.element);

    // Use Chai assertions instead of printing results.
    assert.strictEqual(keyElement.textContent.length, 1500);
  });
});
```

---

## Tips & Troubleshooting

- **TypeScript Type Mismatches:** Legacy tests often use plain strings for properties that now require branded types like `LocalizedString`. You can bypass this in tests by casting (`as DataGrid.DataGrid.ColumnDescriptor[]`) or by using `i18n.i18n.lockedString` where appropriate.
- **Accessing Private Methods:** Legacy tests frequently called private methods (e.g., `dataGrid.update()`). Look for public alternatives (e.g., `updateInstantly()`) or trigger the behavior by dispatching standard DOM/SDK events (e.g., `element.dispatchEvent(new Event('scroll'))`).
- **Domain Test Helpers in `front_end/testing/`:** Check existing helper utilities before writing custom boilerplate:
  - `DOMHelpers.ts`: `renderElementIntoDOM`, `dispatchAndAwait`.
  - `ViewFunctionHelpers.ts`: `createViewFunctionStub`, `view.nextInput` (for MVP widget tests).
  - `MockCDPConnection.ts`: Scoped protocol mocking.
  - `SourceMapHelpers.ts`, `TraceHelpers.ts`, `ConsoleHelpers.ts`, `SettingsHelpers.ts` etc.
- **Async Settling, Timers, & Background Loops:** Wait explicitly on widget updates (`await widget.updateComplete`, `await UI.Widget.Widget.allUpdatesComplete`, `await view.nextInput`), domain model events (`model.once(...)`), or `getEventPromise` / `checkForPendingActivity()` rather than blind `raf()` calls, which race with `Common.Throttler.Throttler` timers (`setTimeout`) and `setInterval` polling. Use `sinon.useFakeTimers()` (advancing `await clock.tickAsync(...)`) to drive throttlers and timers deterministically, prefer observing model state or events over incidental CDP or `refresh()` call counts, and dispose or stub background polling loops (such as `IsolateManager.#poll()` via `[Symbol.dispose]()` or stubbing `observeIsolates`) so timers do not leak past teardown.
- **Recursive Expansion Limits:** Methods like `TreeElement.expandRecursively()` have default depth limits (e.g. 3). Pass a higher max depth argument if your test requires deeper tree expansion: `expandRecursively(10)`.
- **Mocking Complex Objects:** Look for existing mock helpers in related test files (e.g., `createDeepRemoteObjectMock` in `ObjectPropertiesSection.test.ts`) instead of instantiating real objects from scratch.
- **Ignoring Infrastructure Log Warnings:** In some local environments, test runs may print leak messages (e.g., `WebFrame LEAKED`) or `Corp Airlock` warnings. Always inspect the summary line at the end of the test log for `TOTAL: X SUCCESS` to confirm if test logic passed.

---

## After Finishing the Migration

If you encountered any novel issues, workarounds, or helpful tips during the migration that are not already documented, please inform the user so the skill documentation can be further updated.
