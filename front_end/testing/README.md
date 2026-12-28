# Chromium DevTools Unit Testing Helpers

This folder contains helpers for writing Karma unit tests, most of which exist to help render and test components.

See the [unit testing documentation](../../test/unit/README.md) for more information.

[TOC]

## DOM Helpers

### Rendering a component in a test

When running a Karma unit test, the DOM that you create during a test is automatically cleaned up for you before the next test, ensuring that no tests are impacted by stray DOM left behind from a previous test.

To ensure you render your component into the test DOM, use the `renderElementIntoDOM` helper, which takes any `HTMLElement` and renders it. By using this helper you ensure that it's cleaned up at the end of the test.

### Changing the document outside of the test container

All tests on a Karma page share one document. The cleanup above only empties the test container. It does not reset the attributes of `document.body` and `document.documentElement` (for example classes and inline styles), the children of `document.head`, or `document.adoptedStyleSheets`.

The test harness takes a snapshot of this state before each test and restores it after the test, so a change cannot reach later tests. If a test that passed left a change behind, the harness fails that test and lists the changes. To fix such a failure, undo the change in the test, in an `afterEach` hook, or with `registerTestTeardown()`.

The harness itself resets the color scheme and the `inactive` class of the body, so tests do not need to.

### Accessibility audits with axe

`AxeHelpers.ts` bundles axe-core. `getAxeViolations(element)` returns violations for one element. `assertNoAxeViolations(element)` throws with a readable list of violations.

You can also audit the rendered test DOM (the test container and any open glass panes) automatically. The audit runs after a test passes and before its DOM is cleaned up. A violation fails the test.

- For one test, pass `auditA11y` to `renderElementIntoDOM(component, {auditA11y: true})`, or to `assertScreenshot('folder/image.png', {auditA11y: true})` to audit right after the screenshot.
- For a whole run, pass `--audit-a11y` to `./dt test` (Karma unit tests only), for example `./dt test front_end/panels/elements --audit-a11y`.

Audits use `DISABLED_RULES` plus `A11Y_AUDIT_RULE_OVERRIDES`, which re-enables `aria-toggle-field-name`. `aria-input-field-name` finds real but numerous issues, so it stays opt-in. `aria-required-children` stays disabled because the bundled axe-core 3.3.2 reports false positives for children rendered through slots or across shadow roots. To change rules for one test, pass `{auditA11y: {rules: {'rule-id': {enabled: true}}}}`.

Audits drop `aria-required-parent` for an item rendered without any role-bearing ancestor (for example a tree element tested on its own), because that only happens when a component is tested in isolation. `filterKnownAxeFalsePositives` implements this. Direct `getAxeViolations` calls are not filtered.

### Asserting presence of variables for TypeScript

When trying to read a component's shadow DOM, TypeScript will ask that you check it's not null first:

```
component.shadowRoot.querySelector('.foo') // TS will error here: shadowRoot may be `null`.
```

The `assert.isNotNull` method will do this for you and fail the test if the shadow root is not present:

```
assert.isNotNull(component.shadowRoot);
component.shadowRoot.querySelector('.foo') // TS is happy!
```

When you query elements from the DOM, you can use `assert.instanceOf` or `assertElements` to check that an element is the expected type. This will ensure the test fails if the DOM is not as expected, and satisfy TypeScript:

```
const button = component.shadowRoot.querySelector('button.foo');
assert.instanceOf(button, HTMLButtonElement);

const allDivs = component.shadowRoot.querySelectorAll('div');
assertElements(allDivs, HTMLDivElement);
```

## Mutation helpers

When building components we want to ensure that they are efficient and do not update the DOM more than necessary. We can use the mutation helpers to assert on the amount of DOM changes in a given test. These use a [Mutation Observer](https://developer.mozilla.org/en/docs/Web/API/MutationObserver) to track any mutations.

_Important!_: These tests are async, so you must `await` them.

### Expecting mutations

If you are expecting mutations, you can wrap the part of the test that triggers the mutation in a `withMutation` call. The first argument is an array of mutations you expect (read on for the structure of it), the second is the element to observe (will nearly always be `component.shadowRoot`, and a callback function that takes the observed shadow root. It is this function that will be executed whilst the DOM is being observed for mutations.

```
it('adds a new button when the data changes', async () => {
  const component = new MyComponent();
  component.data = {...}
  renderElementIntoDOM(component);

  await withMutations([{
    type: MutationType.ADD, // MutationType is an exported enum from MutationHelpers
    tagName: 'button',
    max: 2, // the maximum number of mutations to allow; defaults to 10
  }], component.shadowRoot, shadowRoot => {
    // do something that updates the component and causes mutations
    component.data = {...}
  })
})
```

This test will assert that updating the component causes _at most 2 additions_ to the component's shadow DOM. You can pass `MutationType.ADD` or `MutationType.REMOVE` as the `type` to watch for just additions/removals, or you can omit the `type` key and have the test watch for both additions and removals.

You don't need to wrap every test in a `withMutation` block, but if you are testing some code that should update the DOM, it's a good idea to ensure we aren't unexpectedly doing much more work than expected.

### Expecting no mutations

If you have a test where no DOM should mutate, you can use `withNoMutations`. This is the opposite of `withMutations`; it will fail the test should it detect any DOM mutations. Using this helper when testing the `ElementBreadcrumbs` component discovered that when we scrolled the breadcrumbs we caused _over 70 DOM mutations_ (!), which is what lead to the creation of this helper. It's a great way to verify that we're not doing work that can be avoided.

```
it('does not mutate the DOM when we scroll the component', async () => {
  const component = new MyComponent();
  component.data = {...}
  renderElementIntoDOM(component);

  await withNoMutations(component.shadowRoot, shadowRoot => {
    // Imagine there's code here to cause the component to scroll
  })
})
```

The above test will fail if any DOM mutations are detected.

## SnapshotTester

For Karma unit tests, you can add regression tests for string output (similar to Jest snapshots) via SnapshotTester.

> Note: Prefer unit tests that test behavior more directly when possible. Some good candidates for snapshot tests is code that formats long strings. A bad candidate would be a `JSON.stringify` of a complex object structure (prefer explicit asserts instead).

Results for all snapshots for a test file `MyFile.test.ts` are written to `MyFile.snapshot.txt`.

To add snapshot tests to a new test file, add this within the `describe` test suite:

```
const snapshotTester = new SnapshotTester(this, import.meta);
```

Then inside a test, call `snapshotTester.assert(this, output)`. For an example, see SnapshotTester.test.ts.

To update snapshots, run `./dt test --on-diff=update ...`
