// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import rule from '../lib/fast-check-runner-config.ts';

import {RuleTester} from './utils/RuleTester.ts';

new RuleTester().run('fast-check-runner-config', rule, {
  valid: [
    {
      name: 'allows default options omitted',
      code: 'import * as fc from \'fast-check\'; fc.assert(fc.property(fc.integer(), () => {}));',
    },
    {
      name: 'allows chai assert and unrelated configureGlobal alongside fast-check',
      code: 'import {assert} from \'chai\'; import * as fc from \'fast-check\'; ' +
          'assert(x, {seed: 1, numRuns: 999}); other.configureGlobal({});',
    },
    {
      name: 'allows a helper that forwards its options parameter',
      code: 'import * as fc from \'fast-check\'; function run(p, opts) { fc.assert(p, opts); }',
    },
    {
      name: 'allows type-only fast-check imports and options without runner overrides',
      code: 'import type {configureGlobal} from \'fast-check\'; import * as fc from \'fast-check\'; ' +
          'declare const configureGlobal: () => void; configureGlobal(); fc.assert(prop, {verbose: true});',
    },
  ],

  invalid: [
    {
      name: 'disallows seed on fc.assert',
      code: 'import * as fc from \'fast-check\'; fc.assert(fc.property(fc.integer(), () => {}), {seed: 123});',
      errors: [{messageId: 'noReplayOption', data: {option: 'seed'}}],
    },
    {
      name: 'disallows default import fc.check with string key seed',
      code: 'import fc from \'fast-check\'; fc.check(fc.property(fc.integer(), () => {}), {\'seed\': Date.now()});',
      errors: [{messageId: 'noReplayOption', data: {option: 'seed'}}],
    },
    {
      name: 'disallows named and aliased assert with seed',
      code: 'import {assert as fcAssert} from \'fast-check\'; fcAssert(prop, {seed: 42});',
      errors: [{messageId: 'noReplayOption', data: {option: 'seed'}}],
    },
    {
      name: 'disallows the path and endOnFailure replay options',
      code: 'import * as fc from \'fast-check\'; fc.assert(prop, {path: \'0:1\', endOnFailure: true});',
      errors: [
        {messageId: 'noReplayOption', data: {option: 'path'}},
        {messageId: 'noReplayOption', data: {option: 'endOnFailure'}},
      ],
    },
    {
      name: 'disallows a numRuns override',
      code: 'import * as fc from \'fast-check\'; fc.assert(prop, {numRuns: 100});',
      errors: [{messageId: 'noNumRunsOverride'}],
    },
    {
      name: 'disallows fc.configureGlobal()',
      code: 'import * as fc from \'fast-check\'; fc.configureGlobal({numRuns: 50});',
      errors: [{messageId: 'noGlobalConfig', data: {method: 'configureGlobal'}}],
    },
    {
      name: 'disallows named installGlobalPlugin()',
      code: 'import {installGlobalPlugin} from \'fast-check\'; installGlobalPlugin(() => ({}));',
      errors: [{messageId: 'noGlobalConfig', data: {method: 'installGlobalPlugin'}}],
    },
    {
      name: 'disallows fc.resetConfigureGlobal()',
      code: 'import * as fc from \'fast-check\'; fc.resetConfigureGlobal();',
      errors: [{messageId: 'noGlobalConfig', data: {method: 'resetConfigureGlobal'}}],
    },
    {
      name: 'disallows options wrapped with satisfies',
      code: 'import * as fc from \'fast-check\'; ' +
          'fc.assert(prop, {seed: 1, numRuns: 50} satisfies fc.Parameters<unknown>);',
      errors: [{messageId: 'noReplayOption', data: {option: 'seed'}}, {messageId: 'noNumRunsOverride'}],
    },
    {
      name: 'disallows overrides in a local const options object',
      code: 'import * as fc from \'fast-check\'; const opts = {seed: 123, numRuns: 1000}; fc.assert(prop, opts);',
      errors: [{messageId: 'noReplayOption', data: {option: 'seed'}}, {messageId: 'noNumRunsOverride'}],
    },
    {
      name: 'reports a shared const options object one time',
      code: 'import * as fc from \'fast-check\'; const OPTIONS = {seed: 1} as const; ' +
          'fc.assert(a, OPTIONS); fc.check(b, OPTIONS);',
      errors: [{messageId: 'noReplayOption', data: {option: 'seed'}}],
    },
  ],
});
