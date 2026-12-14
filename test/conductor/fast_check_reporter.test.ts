// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {createPropertyFailureError} from './fast_check_reporter.js';

const TEST_FRAME = '    at file:///src/front_end/core/common/Foo.property.test.ts:37:20';
const MOCHA_FRAME = '    at Context.<anonymous> (file:///src/front_end/core/common/Foo.property.test.ts:57:5)';
const POSIX_FAST_CHECK_FRAME = '    at Property.run (file:///src/node_modules/fast-check/lib/fast-check.js:1348:24)';
const WINDOWS_FAST_CHECK_FRAME =
    '    at Property.run (C:\\b\\s\\w\\ir\\node_modules\\fast-check\\lib\\fast-check.js:1348:24)';

function errorWithFrames(message: string, frames: string[]): Error {
  const error = new Error(message);
  error.stack = [`AssertionError: ${message}`, ...frames].join('\n');
  return error;
}

describe('fast_check_reporter', () => {
  describe('createPropertyFailureError', () => {
    it('summarizes the run, the counterexample, the cause, and the next step', () => {
      const error = createPropertyFailureError({
        numRuns: 5,
        seed: 42,
        numShrinks: 29,
        counterexample: '[-0.5,0,0]',
        error: new Error('channel 0 mismatch'),
      });

      const expectedMessage = [
        'Property failed after 5 run(s) (seed: 42, shrunk 29 time(s))',
        '  Counterexample: [-0.5,0,0]',
        '  Error: channel 0 mismatch',
        '  Next step: re-run this test to reproduce deterministically (seed 42 is fixed), or copy the counterexample into a focused unit test to debug and fix.',
      ].join('\n');
      assert.strictEqual(error.message, expectedMessage);
    });

    it('drops fast-check frames with POSIX paths from the stack', () => {
      const error = createPropertyFailureError({
        numRuns: 1,
        seed: 42,
        numShrinks: 0,
        counterexample: '[0]',
        error: errorWithFrames('boom', [TEST_FRAME, POSIX_FAST_CHECK_FRAME, MOCHA_FRAME]),
      });

      assert.strictEqual(error.stack, `Error: ${error.message}\n${TEST_FRAME}\n${MOCHA_FRAME}`);
    });

    it('drops fast-check frames with Windows paths from the stack', () => {
      const error = createPropertyFailureError({
        numRuns: 1,
        seed: 42,
        numShrinks: 0,
        counterexample: '[0]',
        error: errorWithFrames('boom', [TEST_FRAME, WINDOWS_FAST_CHECK_FRAME, MOCHA_FRAME]),
      });

      assert.strictEqual(error.stack, `Error: ${error.message}\n${TEST_FRAME}\n${MOCHA_FRAME}`);
    });

    it('reports a thrown non-Error value as a string', () => {
      const error = createPropertyFailureError({
        numRuns: 1,
        seed: 42,
        numShrinks: 0,
        counterexample: '[0]',
        error: 'boom',
      });

      assert.include(error.message, '\n  Error: boom\n');
    });
  });
});
