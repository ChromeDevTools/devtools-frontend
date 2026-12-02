// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import rule from '../lib/no-describe-with-environment.ts';

import {RuleTester} from './utils/RuleTester.ts';

new RuleTester().run('no-describe-with-environment', rule, {
  valid: [
    {
      name: 'allows describe with a TestUniverse',
      code: `describe('Foo', () => {
        setupLocaleHooks();
        it('works', () => {
          const universe = new TestUniverse();
        });
      });`,
      filename: 'front_end/panels/foo/Foo.test.ts',
    },
    {
      name: 'allows describeWithMockConnection',
      code: 'describeWithMockConnection(\'Foo\', () => {});',
      filename: 'front_end/panels/foo/Foo.test.ts',
    },
    {
      name: 'allows mentioning describeWithEnvironment without calling it',
      code: 'const name = \'describeWithEnvironment\';',
      filename: 'front_end/panels/foo/Foo.test.ts',
    },
  ],

  invalid: [
    {
      name: 'disallows describeWithEnvironment',
      code: 'describeWithEnvironment(\'Foo\', () => {});',
      filename: 'front_end/panels/foo/Foo.test.ts',
      errors: [{messageId: 'noDescribeWithEnvironment'}],
    },
    {
      name: 'disallows describeWithEnvironment.only and .skip',
      code: `describeWithEnvironment.only('Foo', () => {});
      describeWithEnvironment.skip('Bar', () => {});`,
      filename: 'front_end/panels/foo/Foo.test.ts',
      errors: [{messageId: 'noDescribeWithEnvironment'}, {messageId: 'noDescribeWithEnvironment'}],
    },
  ],
});
