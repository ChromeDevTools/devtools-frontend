// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import rule from '../lib/no-assert-isnotnull-on-undefined.ts';

import {RuleTester, typeCheckingOptions} from './utils/RuleTester.ts';

new RuleTester(typeCheckingOptions).run('no-assert-isnotnull-on-undefined', rule, {
  valid: [
    {
      name: 'allows isNotNull on a value that can only be null',
      code: `declare const element: HTMLElement|null;
      assert.isNotNull(element);`,
    },
    {
      name: 'allows isNotNull on a querySelector result',
      code: `declare const root: HTMLElement;
      assert.isNotNull(root.querySelector('div'), 'message');`,
    },
    {
      name: 'allows exists on a value that can be undefined',
      code: `declare const map: Map<string, number>;
      assert.exists(map.get('a'));`,
    },
    {
      name: 'allows isNotNull on any',
      code: `declare const value: any;
      assert.isNotNull(value);`,
    },
    {
      name: 'allows isNotNull on unknown',
      code: `declare const value: unknown;
      assert.isNotNull(value);`,
    },
    {
      name: 'allows other methods named isNotNull',
      code: `declare const value: string|undefined;
      expect.isNotNull(value);`,
    },
  ],

  invalid: [
    {
      name: 'disallows isNotNull on a value that can be undefined',
      code: `declare const value: string|undefined;
      assert.isNotNull(value);`,
      output: `declare const value: string|undefined;
      assert.exists(value);`,
      errors: [{messageId: 'useAssertExists'}],
    },
    {
      name: 'disallows isNotNull on a Map lookup and keeps the message',
      code: `declare const map: Map<string, number>;
      assert.isNotNull(map.get('a'), 'expected an entry');`,
      output: `declare const map: Map<string, number>;
      assert.exists(map.get('a'), 'expected an entry');`,
      errors: [{messageId: 'useAssertExists'}],
    },
    {
      name: 'disallows isNotNull on optional chaining',
      code: `declare const root: HTMLElement|undefined;
      assert.isNotNull(root?.querySelector('div'));`,
      output: `declare const root: HTMLElement|undefined;
      assert.exists(root?.querySelector('div'));`,
      errors: [{messageId: 'useAssertExists'}],
    },
    {
      name: 'disallows isNotNull on an optional property',
      code: `declare const options: {label?: string};
      assert.isNotNull(options.label);`,
      output: `declare const options: {label?: string};
      assert.exists(options.label);`,
      errors: [{messageId: 'useAssertExists'}],
    },
  ],
});
