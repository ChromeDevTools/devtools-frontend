---
name: devtools/tests/test-property-based-testing
rubric: testing
severity: should_fix
---

**Rule.** Keep checked-in `fast-check` property tests focused on pure algebraic invariants rather than mirroring production logic
- **Look for**: Shadow reference-model mirroring where test oracle helpers duplicate production conditionals or branches; or bloated property bodies (over ~100 LOC) that obscure the invariant under test.
- **Do not flag**: Compact algebraic properties (round-trip, finiteness, bounds, idempotence, scale invariance) that verify invariants without re-implementing production logic.

**Why.** Shadow reference models duplicate production logic and raise maintenance cost whenever behavior changes, while oversized property bodies defeat shrinking and readability.

## Examples

Bad (re-implements production branching logic inside the test):

```ts
import * as Formatter from './formatter.js';

it('formats entries', () => {
  const input = fc.record(
      {x: fc.double({noNaN: true, noDefaultInfinity: true}), label: fc.string()},
      {noNullPrototype: true},
  );
  fc.assert(
      fc.property(input, value => {
        const expected =
            value.x < 0 ? `-${value.label}` : value.x === 0 ? '0' : `${value.label}:${value.x}`;
        assert.strictEqual(Formatter.formatEntry(value), expected);
      }),
  );
});
```

Good (verifies a round-trip invariant without duplicating formatting branches):

```ts
import * as Formatter from './formatter.js';

it('round-trips formatted entries', () => {
  const input = fc.record(
      {x: fc.double({noNaN: true, noDefaultInfinity: true}), label: fc.string()},
      {noNullPrototype: true},
  );
  fc.assert(
      fc.property(input, value => {
        const formatted = Formatter.formatEntry(value);
        assert.deepEqual(Formatter.parseEntry(formatted), value);
      }),
  );
});
```
