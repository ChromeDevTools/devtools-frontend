// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

describe('suppressed_error_harness', () => {
  it('surfaces both suppressed and disposal errors', () => {
    using stack = new DisposableStack();
    stack.defer(() => {
      throw new Error('disposal cleanup failure');
    });
    assert.strictEqual(1 + 1, 3, 'original assertion failure');
  });
});
