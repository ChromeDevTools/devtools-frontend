// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import rule from '../lib/no-conditional-assertions.ts';

import {RuleTester} from './utils/RuleTester.ts';

new RuleTester().run('no-conditional-assertions', rule, {
  valid: [
    {
      name: 'allows unconditional assertions in it()',
      code: `it('works', () => {
        const el = container.querySelector('.item');
        assert.exists(el);
        assert.strictEqual(el.textContent, 'ok');
      });`,
      filename: 'front_end/panels/foo/Foo.test.ts',
    },
    {
      name: 'allows assert.fail inside an if guard',
      code: `it('fails explicitly', () => {
        if (!result) {
          assert.fail('Expected result');
        }
        assert.strictEqual(result.value, 1);
      });`,
      filename: 'front_end/panels/foo/Foo.test.ts',
    },
    {
      name: 'allows assertions in else when then unconditionally fails or throws',
      code: `it('checks union', () => {
        if ('error' in response) {
          assert.fail('Unexpected error');
        } else {
          assert.strictEqual(response.value, 1);
        }
        if (!other) {
          throw new Error('missing');
        } else {
          sinon.assert.calledOnce(spy);
        }
      });`,
      filename: 'front_end/panels/foo/Foo.test.ts',
    },
    {
      name: 'allows assertions in then when else unconditionally fails or throws',
      code: `it('checks union symmetrically', () => {
        if ('value' in response) {
          assert.strictEqual(response.value, 1);
        } else {
          assert.fail('Unexpected error');
        }
        if (other) {
          sinon.assert.calledOnce(spy);
        } else {
          throw new Error('missing');
        }
      });`,
      filename: 'front_end/panels/foo/Foo.test.ts',
    },
    {
      name: 'allows conditional test registration outside it()',
      code: `if (isSupported) {
        it('runs when supported', () => {
          assert.isTrue(true);
        });
      }`,
      filename: 'front_end/panels/foo/Foo.test.ts',
    },
    {
      name: 'allows assertions in helper functions defined outside it()',
      code: `function check(x: number|null) {
        if (x !== null) {
          assert.isAbove(x, 0);
        }
      }`,
      filename: 'front_end/panels/foo/Foo.test.ts',
    },
  ],
  invalid: [
    {
      name: 'flags assert.* inside if in it()',
      code: `it('skips silently when el is null', () => {
        const el = container.querySelector('.item');
        if (el) {
          assert.strictEqual(el.textContent, 'ok');
        }
      });`,
      filename: 'front_end/panels/foo/Foo.test.ts',
      errors: [{messageId: 'conditionalAssertion'}],
    },
    {
      name: 'flags sinon.assert.* inside if in it()',
      code: `it('skips sinon assertion', () => {
        if (ready) {
          sinon.assert.calledOnce(spy);
        }
      });`,
      filename: 'front_end/panels/foo/Foo.test.ts',
      errors: [{messageId: 'conditionalAssertion'}],
    },
    {
      name: 'flags bare assert() inside if/else in it.only()',
      code: `it.only('checks branches', () => {
        if (cond) {
          assert(a);
        } else {
          assert.isTrue(b);
        }
      });`,
      filename: 'front_end/panels/foo/Foo.test.ts',
      errors: [{messageId: 'conditionalAssertion'}, {messageId: 'conditionalAssertion'}],
    },
    {
      name: 'flags assertions inside if in a loop in itScreenshot()',
      code: `itScreenshot('checks items', async () => {
        for (const item of items) {
          if (item.visible) {
            assert.strictEqual(item.label, 'x');
          }
        }
      });`,
      filename: 'front_end/panels/foo/Foo.test.ts',
      errors: [{messageId: 'conditionalAssertion'}],
    },
  ],
});
