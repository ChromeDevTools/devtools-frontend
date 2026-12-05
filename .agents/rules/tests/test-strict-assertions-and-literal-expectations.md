---
name: devtools/tests/test-strict-assertions-and-literal-expectations
rubric: testing
severity: blocking
---

**Rule.** Use strict Chai and Sinon assertions against literal expected values rather than assert.isNotNull on undefined-unions or conditional guards
- **Enforced by lint (do not re-flag)**: `if (el) { assert... }` / `sinon.assert...` conditional assertions in `front_end/**/*.test.ts` (`@devtools/no-conditional-assertions`).
- **Look for**: `assert.isNotNull(...)` on `container?.querySelector` / `Map.get` / `Array.find` / optional properties / array indexing (`array[i]`, `array.at(...)`), `assert.isTrue(spy.called)` instead of `sinon.assert.calledWith`, assertions comparing output against production formatting helpers, or case-insensitive sorting tests whose inputs already sort identically under case-sensitive ASCII comparison (e.g. `['Alpha', 'beta']` where `'A' < 'b'` in ASCII; require inputs like `['zebra', 'alpha', 'Beta']` where ASCII and case-insensitive orders differ), or tautological assertions that still pass when the code under test is reverted: asserting an attribute the element was just queried by (`querySelector('[placeholder="Name"]')` followed by asserting its `placeholder`), computing the expected value by calling the production function under test (`expected = snapshot.queryObjects(...)`), assertions that run before the production `.then()` / `await` microtask they should check (so removing a stale-update guard such as `if (updateId !== this.#updateId) return;` still passes; await the presenter's update or `expectCall(...)` before asserting), asserting a property whose value is the same before and after a deferred switch (`dataGrid.scrollContainer.scrollTop` is still `100` if `scrollContainer` never switched) without asserting that the target object or class actually changed, or testing only the negative or no-op case of a click or filter (a click that must be ignored, a filter that matches everything) without a positive case or a check that the row count changed.
- **Do not flag**: Variables whose static return type is strictly `T | null` (and never `undefined`), excluding unchecked array indexing like `array[i]`. Sanity checks on fixture setup that are clearly labeled as preconditions and are followed by a real assertion on the behavior under test.

**Why.** Calling `assert.isNotNull(x)` on a value typed as `T | undefined`—or on unchecked array indexing (`array[0]` has static type `T` when `noUncheckedIndexedAccess` is off yet evaluates to `undefined` at runtime on an empty array)—passes when `x` is `undefined`, silently skipping assertions; use `assert.isOk(x)` for truthy object references or `assert.exists(x)` for non-nullish primitives (`0`, `''`, `false`). The `@devtools/no-assert-isnotnull-on-undefined` ESLint rule flags the typed cases and autofixes them to `assert.exists(x)`; unchecked array indexing still needs review. Similarly, wrapping assertions inside `if (el)` or computing expected values by calling the same production helper under test allows broken code to pass. A good test fails when the line it covers is removed: ask "would this still pass if I reverted the change?" and, if so, assert on the output the change produces (view input, rendered DOM, backend call), add the positive case next to the negative one, or try the revert locally as reviewers do.

## Examples

Bad:

```ts
const item = list.find(x => x.id === 'a');
assert.isNotNull(item);
if (item) {
  assert.strictEqual(item.label, formatLabel('a'));
}

const nameInput = form.querySelector<HTMLInputElement>('input[placeholder="Name"]');
assert.strictEqual(nameInput?.placeholder, 'Name');  // True by construction.
```

Good:

```ts
const item = list.find(x => x.id === 'a');
assert.isOk(item);
assert.strictEqual(item.label, 'Expected literal label');

const nameInput = form.querySelector<HTMLInputElement>('input[placeholder="Name"]');
assert.isOk(nameInput);
assert.strictEqual(nameInput.value, 'Expected default name');
```
