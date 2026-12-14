// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as fc from 'fast-check';
import sinon from 'sinon';

import * as Common from '../../front_end/core/common/common.js';
import * as Host from '../../front_end/core/host/host.js';
import {createPropertyFailureError} from '../conductor/fast_check_reporter.js';

const DEFAULT_FAST_CHECK_CONFIG: fc.GlobalParameters = {
  seed: 42,
  numRuns: 200,
  includeErrorInReport: true,
};
fc.configureGlobal(DEFAULT_FAST_CHECK_CONFIG);

/**
 * Replaces fast-check's default failure report with a concise summary for
 * counterexample failures across all Node property tests.
 *
 * fast-check's default report includes a long internal shrink path (e.g.
 * `path: "0:0:0:..."`), internal `node_modules/fast-check` stack frames, and
 * no indication that `seed: 42` is pinned globally so re-running reproduces
 * deterministically without extra flags. Non-counterexample failures (such as
 * `fc.pre` too-many-skips or timeouts) fall through to fast-check's built-in
 * reporter.
 *
 * Example output:
 * ```text
 * Property failed after 1 run(s) (seed: 42, shrunk 63 time(s))
 *   Counterexample: [0,0,-5e-324]
 *   Error: xyzd65ToOklab(0, 0, -5e-324) returned non-finite values [NaN, NaN, NaN]
 *   Next step: re-run this test to reproduce deterministically (seed 42 is fixed),
 *   or copy the counterexample into a focused unit test to debug and fix.
 * ```
 */
function reportFastCheckFailure(details: fc.RunDetails<unknown>): void {
  if (!details.failed || details.counterexample === null) {
    return;
  }
  throw createPropertyFailureError({
    numRuns: details.numRuns,
    seed: details.seed,
    numShrinks: details.numShrinks,
    counterexample: fc.stringify(details.counterexample),
    error: details.errorInstance,
  });
}

// Register in the 'post' phase so plugins passed to `fc.assert()` complete before this reporter throws.
fc.installGlobalPlugin(() => ({onAllRunsComplete: reportFastCheckFailure}), 'post');

export const mochaHooks = {
  async afterEach(): Promise<void> {
    fc.configureGlobal(DEFAULT_FAST_CHECK_CONFIG);
    await sinon.clock?.runAllAsync();
    sinon.restore();
    // Don't retain host binding listeners across tests.
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.events = new Common.ObjectWrapper.ObjectWrapper();
  },
};
