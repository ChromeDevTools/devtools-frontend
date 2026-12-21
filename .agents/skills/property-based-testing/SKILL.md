---
name: property-based-testing
description: Write Node-only fast-check property-based tests (*.property.test.ts) or run local exploratory fast-check audits to find edge-case bugs.
---

# Property-Based Testing

## Two-Tier Workflow

- **Property or plain test:** Before you check in any property (Tier 1 or a small `fc.commands` test), check the inputs and the setup. When the inputs are few enough to enumerate, or the code needs environment setup (`TestUniverse`, targets, registered handlers), write a plain test in `Foo.test.ts` instead.
- **Tier 1 — Checked-in `*.property.test.ts`:** Test pure algebraic invariants (round-trip, finiteness, bounds, idempotence, scale invariance) under `front_end/core/`, `front_end/models/`, or `front_end/services/`. ESLint blocks `fast-check` elsewhere. Keep each property under `100` LOC, rely on the default `numRuns` (`200`) without overriding it, and keep runtime under `500ms`. Move payload builders into named helpers.
- **Tier 2 — Local exploratory audits:** Run stateful `fc.commands` or async `fc.scheduler()` sweeps locally to discover edge-case bugs. A counterexample shows that the code mishandles an input, not that the input occurs: for protocol event orders, confirm the order is reachable before you write a fix. Distill each confirmed bug into a small deterministic regression test in `Foo.test.ts`, quote the shrunk counterexample in the CL description, and discard the exploratory harness. Check in an `fc.commands` test only when it stays small and asserts invariants (such as apply-then-undo restoring the original state) without a shadow reference model.

## GN Wiring

Add `devtools_property_test_module("property_unittests")` to the owning `BUILD.gn` (see `front_end/core/common/BUILD.gn`):

```gn
devtools_property_test_module("property_unittests") {
  sources = [ "ColorConverter.property.test.ts" ]
  ts_deps = [ ":bundle" ]
}
```

Add the target to `group("property_unittests")` in `front_end/BUILD.gn`. Do not add it to `group("unittests")` or `foundation_unittests`; property tests run in Node only and never in Karma.

## Canonical Template

```ts
import {assert} from 'chai';
import * as fc from 'fast-check';
import {describe, it} from 'mocha';

import * as Common from './common.js';

describe('ColorConverter properties', () => {
  it('returns finite Oklab values and round-trips XYZ D65 inputs', () => {
    const coordinate = fc.double({min: -1, max: 2, noNaN: true});
    // Converting XYZ D65 to Oklab gives finite values, and converting back
    // returns the input.
    fc.assert(
        fc.property(coordinate, coordinate, coordinate, (x, y, z) => {
          const oklab = Common.ColorConverter.ColorConverter.xyzd65ToOklab(x, y, z);
          assert.isTrue(
              oklab.every(Number.isFinite),
              `xyzd65ToOklab(${x}, ${y}, ${z}) returned non-finite values [${oklab.join(', ')}]`,
          );
          const roundTripped = Common.ColorConverter.ColorConverter.oklabToXyzd65(...oklab);
          assert.closeTo(roundTripped[0], x, 1e-4);
          assert.closeTo(roundTripped[1], y, 1e-4);
          assert.closeTo(roundTripped[2], z, 1e-4);
        }),
    );
  });
});
```

`test/unit/mocha-hooks.ts` sets deterministic defaults (`seed: 42`, `numRuns: 200`, `includeErrorInReport: true`) globally across Node unit tests. In checked-in tests, omit the options object (ESLint rejects `seed`, `numRuns`, `path`, and `endOnFailure` overrides); to replay a failure, re-run the test. Run a single file with `./dt test <file>`, or run all Node unit tests with `./dt test front_end --node-unit-tests`.

## Generator Edge Cases

- Empty segments (`""`, empty arrays, whitespace-only strings).
- Repeated delimiters (consecutive slashes, commas, colons, or whitespace).
- Negative or out-of-gamut floats with `{min, max, noNaN: true}` (pass `noDefaultInfinity: true` only when omitting `min` or `max`).
- Multiple escapes (consecutive backslashes, nested quotes, or percent-encoded sequences).

## DevTools Pitfalls

- **Null-prototype records:** Pass `{noNullPrototype: true}` to `fc.record()` when APIs or assertions expect plain objects (`fast-check` 4 defaults to `null`-prototype objects).
- **Input filtering:** Narrow arbitraries (such as `fc.integer({min: 1})`) or call `fc.pre(condition)` instead of guarding `assert.*` inside `if` branches.
- **`TestUniverse` cleanup in local audits:** Call `universe.dispose()` in a `finally` block inside each property iteration.
- **Mutated inputs:** When a counterexample contains a value the arbitrary cannot produce, the code under test modified a generated value (`fast-check` reuses generated values while shrinking). Generate plain primitives and build the object inside the property, or pass a copy (`structuredClone(value)`; `{...value}` copies only the top level).
- **Assert after every step:** When a property runs a sequence of state updates, check invariants after each step rather than only at the end, so a later valid call does not mask an invalid intermediate state.
- **Readable failures:** Pass descriptive messages to `assert.*` (including inputs and intermediate values) rather than bare `assert.isTrue(...)`. Pass same-kind inputs as separate arbitraries (`fc.property(x, y, z, ...)`) and mixed inputs as one `fc.record({...})` with descriptive keys, so the counterexample reads `[{"interceptorsBefore":0,"hasNetworkRequest":false}]` rather than `[0,false]`, or `[[0,false]]` with `fc.tuple(...)`.
