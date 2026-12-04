// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

/**
 * Test runner fixture for
 * DevToolsTestHarness.test_unit_flaky_repeat_failure_summary in
 * scripts/test_harness.py. It is not part of the normal unit test run: the
 * Karma and Node runners load test/harness/unit only when a path under it is
 * passed explicitly. The test fails on its first call and passes on every
 * later call. The harness uses that to check that a failure under --repeat
 * stays in the "Failed tests" summary, while a failure that passes under
 * --retries does not. Running this file without --repeat or --retries fails
 * by design. If you rename the test, update expected_test_id in the harness.
 */
describe('Flaky repeat harness', () => {
  let calls = 0;

  it('fails on first run and passes on second', () => {
    calls++;
    assert.isAbove(calls, 1);
  });
});
