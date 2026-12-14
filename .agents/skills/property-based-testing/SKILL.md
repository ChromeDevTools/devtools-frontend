---
name: property-based-testing
description: Write Node-only fast-check property-based tests (*.property.test.ts) or run local exploratory fast-check audits to find edge-case bugs.
---

# Property-Based Testing

## Two-Tier Workflow

- **Tier 1 — Checked-in `*.property.test.ts`:** Test pure algebraic invariants (round-trip, finiteness, bounds, idempotence, scale invariance) under `front_end/core/`, `front_end/models/`, or `front_end/services/`. ESLint blocks `fast-check` elsewhere. Keep each property under `100` LOC, rely on the default `numRuns` (`200`) without overriding it, and keep runtime under `500ms`.
- **Tier 2 — Local exploratory audits:** Run stateful `fc.commands` or async `fc.scheduler()` sweeps locally to discover edge-case bugs. Distill each confirmed bug into a small deterministic regression test in `Foo.test.ts` and discard the exploratory harness. Check in an `fc.commands` test only when it stays small and asserts invariants (such as apply-then-undo restoring the original state) without a shadow reference model.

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

`test/unit/mocha-hooks.ts` sets deterministic defaults (`seed: 42`, `numRuns: 200`, `includeErrorInReport: true`) globally across Node unit tests; omit the options object in checked-in tests (only pass `seed` temporarily when replaying a failure locally). Run a single file with `./dt test <file>`, or run all Node unit tests with `./dt test front_end --node-unit-tests`.

## Generator Edge Cases

- Empty segments (`""`, empty arrays, whitespace-only strings).
- Repeated delimiters (consecutive slashes, commas, colons, or whitespace).
- Negative or out-of-gamut floats with `{min, max, noNaN: true}` (pass `noDefaultInfinity: true` only when omitting `min` or `max`).
- Multiple escapes (consecutive backslashes, nested quotes, or percent-encoded sequences).

## DevTools Pitfalls

- **Null-prototype records:** Pass `{noNullPrototype: true}` to `fc.record()` when APIs or assertions expect plain objects (`fast-check` 4 defaults to `null`-prototype objects).
- **Input filtering:** Narrow arbitraries (such as `fc.integer({min: 1})`) or call `fc.pre(condition)` instead of guarding `assert.*` inside `if` branches.
- **`TestUniverse` cleanup:** Call `universe.dispose()` in a `finally` block inside each property iteration.
- **Readable failures:** Pass descriptive messages to `assert.*` (including inputs and intermediate values) rather than bare `assert.isTrue(...)`, and pass separate arbitraries to `fc.property(a, b, c, ...)` instead of wrapping them in `fc.tuple(...)` so counterexamples print `[a, b, c]` rather than nested `[[a, b, c]]`.
