// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {findAssertionError, formatError, isSuppressedError} from './ErrorFormatting.js';

describe('ErrorFormatting', () => {
  describe('formatError', () => {
    it('formats a plain Error with its stack', () => {
      const error = new Error('something went wrong');
      const formatted = formatError(error);
      assert.include(formatted, 'something went wrong');
      assert.strictEqual(formatted, error.stack);
    });

    it('prepends message when stack omits it', () => {
      const error = new Error('missing from stack');
      error.stack = 'at testFile.ts:1:1';
      assert.strictEqual(formatError(error), 'missing from stack\nat testFile.ts:1:1');
    });

    it('falls back to message when stack is absent', () => {
      const error = new Error('no stack');
      error.stack = undefined;
      assert.strictEqual(formatError(error), 'no stack');
    });

    it('formats non-Error values as strings', () => {
      assert.strictEqual(formatError('boom'), 'boom');
      assert.strictEqual(formatError(42), '42');
      assert.strictEqual(formatError(null), 'null');
      assert.strictEqual(formatError(Object.create(null)), '[object Object]');
    });

    it('expands SuppressedError with both suppressed and disposal errors', () => {
      const original = new Error('original assertion failure');
      const disposal = new Error('disposer failed');
      const suppressed = new SuppressedError(disposal, original, 'An error was suppressed during disposal.');

      const formatted = formatError(suppressed);
      assert.include(formatted, 'An error was suppressed during disposal.');
      assert.include(formatted, '[Suppressed error]:');
      assert.include(formatted, 'original assertion failure');
      assert.include(formatted, '[Disposal error]:');
      assert.include(formatted, 'disposer failed');
    });

    it('expands nested SuppressedErrors recursively', () => {
      const first = new Error('first failure');
      const second = new Error('second failure');
      const third = new Error('third failure');
      const inner = new SuppressedError(second, first);
      const outer = new SuppressedError(third, inner);

      const formatted = formatError(outer);
      assert.include(formatted, 'first failure');
      assert.include(formatted, 'second failure');
      assert.include(formatted, 'third failure');
    });

    it('expands Error.cause recursively', () => {
      const rootCause = new Error('root cause');
      const outer = new Error('outer error', {cause: rootCause});

      const formatted = formatError(outer);
      assert.include(formatted, 'outer error');
      assert.include(formatted, '[Caused by]:');
      assert.include(formatted, 'root cause');
    });

    it('omits top-level cause when includeCause is false', () => {
      const rootCause = new Error('top-level cause');
      const innerCause = new Error('inner cause');
      const original = new Error('original failure', {cause: innerCause});
      const disposal = new Error('disposal failure');
      const suppressed = new SuppressedError(disposal, original, 'suppressed msg');
      (suppressed as {cause?: unknown}).cause = rootCause;

      const formatted = formatError(suppressed, {includeCause: false});
      assert.include(formatted, 'original failure');
      assert.include(formatted, 'inner cause');
      assert.include(formatted, 'disposal failure');
      assert.notInclude(formatted, 'top-level cause');
    });

    it('handles circular references without infinite recursion', () => {
      const a = new Error('error A');
      const b = new SuppressedError(a, a, 'circular');
      (a as {cause?: unknown}).cause = b;

      const formatted = formatError(b);
      assert.include(formatted, 'error A');
      assert.include(formatted, '[Circular]');
    });
  });

  describe('isSuppressedError', () => {
    it('returns true for SuppressedError instances', () => {
      assert.isTrue(isSuppressedError(new SuppressedError(new Error('a'), new Error('b'))));
    });

    it('returns false for plain Errors and primitives', () => {
      assert.isFalse(isSuppressedError(new Error('plain')));
      assert.isFalse(isSuppressedError('plain'));
      assert.isFalse(isSuppressedError(null));
    });
  });

  describe('findAssertionError', () => {
    it('returns a top-level assertion error directly', () => {
      const assertionErr = Object.assign(new Error('expected 1 to equal 2'), {
        showDiff: true,
        actual: 1,
        expected: 2,
      });
      assert.strictEqual(findAssertionError(assertionErr), assertionErr);
    });

    it('unwraps an assertion error from SuppressedError.suppressed', () => {
      const assertionErr = Object.assign(new Error('expected 1 to equal 2'), {
        showDiff: true,
        actual: 1,
        expected: 2,
      });
      const suppressed = new SuppressedError(new Error('cleanup failed'), assertionErr);
      assert.strictEqual(findAssertionError(suppressed), assertionErr);
    });

    it('unwraps an assertion error from SuppressedError.error', () => {
      const assertionErr = Object.assign(new Error('disposal assertion'), {
        showDiff: true,
        actual: 'a',
        expected: 'b',
      });
      const suppressed = new SuppressedError(assertionErr, new Error('body failed'));
      assert.strictEqual(findAssertionError(suppressed), assertionErr);
    });

    it('returns undefined when no assertion error is present', () => {
      const suppressed = new SuppressedError(new Error('a'), new Error('b'));
      assert.isUndefined(findAssertionError(suppressed));
      assert.isUndefined(findAssertionError('not an error'));
    });
  });
});
