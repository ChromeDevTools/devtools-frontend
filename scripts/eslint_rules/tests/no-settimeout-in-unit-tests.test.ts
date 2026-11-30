// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import rule from '../lib/no-settimeout-in-unit-tests.ts';

import {RuleTester} from './utils/RuleTester.ts';

new RuleTester().run('no-settimeout-in-unit-tests', rule, {
  valid: [
    {
      name: 'allows awaiting widget update promises',
      code: `it('renders', async () => {
        widget.requestUpdate();
        await widget.updateComplete;
      });`,
      filename: 'front_end/panels/foo/Foo.test.ts',
    },
    {
      name: 'allows setTimeout that does not resolve a promise',
      code: `it('schedules', () => {
        setTimeout(() => callback(), 10);
      });`,
      filename: 'front_end/panels/foo/Foo.test.ts',
    },
    {
      name: 'allows setTimeout in a promise executor that does not hand over resolve',
      code: `const p = new Promise((resolve, reject) => {
        setTimeout(reject, 100);
      });`,
      filename: 'front_end/panels/foo/Foo.test.ts',
    },
    {
      name: 'allows setTimeout nested in a different function inside the executor',
      code: `const p = new Promise(resolve => {
        emitter.on('done', () => {
          setTimeout(resolve, 0);
        });
      });`,
      filename: 'front_end/panels/foo/Foo.test.ts',
    },
    {
      name: 'allows custom Promise-like constructors',
      code: 'await new Deferred(resolve => setTimeout(resolve, 10));',
      filename: 'front_end/panels/foo/Foo.test.ts',
    },
    {
      name: 'allows setTimeout on arbitrary objects',
      code: 'await new Promise(resolve => clock.setTimeout(resolve, 10));',
      filename: 'front_end/panels/foo/Foo.test.ts',
    },
  ],

  invalid: [
    {
      name: 'disallows awaiting a setTimeout delay',
      code: 'await new Promise(resolve => setTimeout(resolve, 50));',
      filename: 'front_end/panels/foo/Foo.test.ts',
      errors: [{messageId: 'noSetTimeoutPromise'}],
    },
    {
      name: 'disallows a zero-delay setTimeout with a typed promise',
      code: 'await new Promise<void>(r => setTimeout(r));',
      filename: 'front_end/panels/foo/Foo.test.ts',
      errors: [{messageId: 'noSetTimeoutPromise'}],
    },
    {
      name: 'disallows a setTimeout callback that calls resolve',
      code: 'await new Promise(resolve => setTimeout(() => resolve(), 0));',
      filename: 'front_end/panels/foo/Foo.test.ts',
      errors: [{messageId: 'noSetTimeoutPromise'}],
    },
    {
      name: 'disallows a block-bodied executor and a block-bodied callback',
      code: `await new Promise(function(resolve) {
        setTimeout(() => {
          resolve(undefined);
        }, 100);
      });`,
      filename: 'front_end/panels/foo/Foo.test.ts',
      errors: [{messageId: 'noSetTimeoutPromise'}],
    },
    {
      name: 'disallows window.setTimeout, globalThis.setTimeout and self.setTimeout',
      code: `await new Promise(resolve => window.setTimeout(resolve, 10));
      await new Promise(resolve => globalThis.setTimeout(resolve, 10));
      await new Promise(resolve => self.setTimeout(resolve, 10));`,
      filename: 'front_end/panels/foo/Foo.test.ts',
      errors:
          [{messageId: 'noSetTimeoutPromise'}, {messageId: 'noSetTimeoutPromise'}, {messageId: 'noSetTimeoutPromise'}],
    },
  ],
});
