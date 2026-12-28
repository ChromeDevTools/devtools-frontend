// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/*
 * This file is automatically loaded and run by Karma because it automatically
 * loads and injects all *.js files it finds.
 */

import '../third_party/chromium/ahem/ahem.js';

import {after, afterEach, before, beforeEach} from 'mocha';
import sinon from 'sinon';

import * as Common from '../core/common/common.js';
import * as Host from '../core/host/host.js';
import * as Trace from '../models/trace/trace.js';
import * as TraceSourceMapsResolver from '../models/trace_source_maps_resolver/trace_source_maps_resolver.js';
import * as UI from '../ui/legacy/legacy.js';
import * as ThemeSupport from '../ui/legacy/theme_support/theme_support.js';

import {isA11yAuditEnabled, takeRequestedA11yAudit} from './AxeHelpers.js';
import {assertTestDOMIsAccessible} from './DOMHelpers.js';
import {cleanTestDOM, restoreGlobalDOMStateAfterTest, setupTestDOM, snapshotGlobalDOMState} from './DOMHooks.js';
import {createFakeSetting, resetHostConfig} from './EnvironmentHelpers.js';
import {hasPendingTestTeardowns, runTestTeardowns, setRootTeardownRunnerRegistered} from './TestTeardown.js';
import {TraceLoader} from './TraceLoader.js';
import {
  checkForPendingActivity,
  flushPendingActivity,
  startTrackingAsyncActivity,
  stopTrackingAsyncActivity,
} from './TrackAsyncOperations.js';
import {checkForUnexpectedConsoleLogs, startTrackingConsoleLogs, stopTrackingConsoleLogs} from './TrackConsoleLogs.js';

declare global {
  interface Window {
    // Injected from karma when --css-coverage is enabled.
    collectCssCoverage?: () => Promise<void>;
    stopAndSaveCssCoverage?: () => Promise<void>;
  }
}

/**
 * `hasOnly` is not part of Mocha's public API.
 */
interface SuiteWithHasOnly extends Mocha.Suite {
  hasOnly?: () => boolean;
}

interface TestWithExclusiveTests extends Mocha.Test {
  // Custom extension: attached in beforeEach to signal to Karma that exclusive tests (e.g. it.only) are being run.
  hasExclusiveTests?: boolean;
}

/** Hook timeout while auditing; axe can take several seconds on large widgets. */
const A11Y_AUDIT_TIMEOUT_MS = 20_000;

async function setupTestFont() {
  document.documentElement.classList.add('platform-screenshot-test');
  Host.Platform.setFontFamilyForTests('ahem');
}

before(async function() {
  // All setup function should manage their own timeout
  this.timeout(0);
  setRootTeardownRunnerRegistered();
  await setupTestFont();

  // There is no way to provide after each file run via a test set up file.
  // What we do instead is add and after all in all global test suits
  // This is as close as we can get to after each file.
  this.test?.parent?.suites.forEach(function(suite) {
    suite.afterAll(function() {
      TraceLoader.resetCache();
    });
  });
});

beforeEach(async function(this: Mocha.Context) {
  const currentTest: TestWithExclusiveTests|undefined = this.currentTest;
  if (currentTest) {
    const parent: SuiteWithHasOnly|undefined = currentTest.parent;
    currentTest.hasExclusiveTests = parent?.hasOnly?.();
  }

  // Clear out any Sinon stubs or spies between individual tests.
  sinon.restore();
  stopTrackingAsyncActivity();
  stopTrackingConsoleLogs();
  if (hasPendingTestTeardowns()) {
    const title = this.currentTest?.fullTitle();
    console.error(`Leftover test teardowns before "${
        title}"; registerTestTeardown() must only be called while a test is running`);
    try {
      await runTestTeardowns();
    } catch (err) {
      console.error(`Error draining leftover test teardowns before "${title}":`, err);
    }
  }
  resetHostConfig();
  await setupTestDOM();

  // Ensure that no trace data leaks between tests when testing the trace engine.
  for (const handler of Object.values(Trace.Handlers.ModelHandlers)) {
    handler.reset();
  }
  Trace.Helpers.SyntheticEvents.SyntheticEventsManager.reset();
  TraceSourceMapsResolver.SourceMapsResolver.clearResolvedNodeNames();

  // Don't retain host binding listeners across tests. Set this up before initializing ThemeSupport as
  // ThemeSupport adds a host binding listener.
  Host.InspectorFrontendHost.InspectorFrontendHostInstance.events = new Common.ObjectWrapper.ObjectWrapper();

  // Some unit tests exercise code that assumes a ThemeSupport instance is available.
  // Run this in a beforeEach in case an individual test overrides it.
  const setting = createFakeSetting('ui-theme', 'default');
  ThemeSupport.ThemeSupport.instance({forceNew: true, setting});

  // Take this snapshot last, so that it includes everything that this hook sets up.
  snapshotGlobalDOMState();

  startTrackingAsyncActivity();
  startTrackingConsoleLogs();
});

afterEach(async function() {
  const title = this.currentTest?.fullTitle();
  // Run every cleanup step even if an earlier one throws, so that a failure in
  // one step can't leave fake timers, Sinon stubs or tracking stubs installed.
  const errors: unknown[] = [];
  const run = async(step: () => unknown): Promise<void> => {
    try {
      await step();
    } catch (err) {
      errors.push(err);
    }
  };

  // Opt-in axe audit of the rendered test DOM (`./dt test --audit-a11y` or
  // `renderElementIntoDOM(el, {auditA11y: true})`), only for passing tests and before teardown.
  // axe-core schedules real timers, so settle and restore Sinon fake timers first.
  const requestedAudit = takeRequestedA11yAudit();
  if (this.currentTest?.state === 'passed' && (requestedAudit || isA11yAuditEnabled())) {
    // Raise the shared hook timeout only while auditing, and never re-enable it in debug mode (0).
    const previousTimeout = this.timeout();
    if (previousTimeout > 0 && previousTimeout < A11Y_AUDIT_TIMEOUT_MS) {
      this.timeout(A11Y_AUDIT_TIMEOUT_MS);
    }
    try {
      await run(() => sinon.clock?.runToLast());
      await run(() => sinon.clock?.restore());
      await run(() => assertTestDOMIsAccessible(requestedAudit ?? {}));
    } finally {
      this.timeout(previousTimeout);
    }
  }

  // Invariant: everything that can still render (fake timers, DOM cleanup, pending async work)
  // must run while the per-test environment (locale, settings, target manager, actions) is still
  // intact.
  if (window.collectCssCoverage) {
    await run(async () => {
      // Force pending style recalculation before cleanTestDOM() removes test stylesheets.
      void document.documentElement.offsetHeight;
      await window.collectCssCoverage?.();
    });
  }
  await run(() => cleanTestDOM(title));
  await run(() => sinon.clock?.runToLast());
  await run(() => sinon.clock?.restore());
  await run(() => flushPendingActivity(20));
  await run(() => UI.Widget.Widget.flushPendingUpdatesForTesting());
  await run(() => flushPendingActivity(20));

  // Now that all pending renders have settled, run registered per-test teardowns (LIFO order).
  await run(() => runTestTeardowns());

  // Only check for leaked async operations when the test completed normally.
  // Failed or timed-out tests abort mid-execution while async work is still in flight.
  if (this.currentTest?.state === 'passed') {
    await run(() => checkForPendingActivity(title));
  }
  // Restore Sinon (including fake timers) before the tracking stubs, matching
  // the order in the root beforeEach.
  await run(() => sinon.restore());
  await run(() => stopTrackingAsyncActivity());

  // All tests share one document. Undo what this test left on it, and report it if the test completed
  // normally. A failed or timed-out test stops before its own cleanup runs. Do this after `sinon.restore()`,
  // so that a DOM method that the test stubbed cannot get in the way.
  await run(() => {
    const leftBehind = restoreGlobalDOMStateAfterTest();
    if (leftBehind.length > 0 && this.currentTest?.state === 'passed') {
      throw new Error(`The test "${title}" changed the document that all tests share and did not undo it:\n${
          leftBehind.join('\n')}\nUndo the change in the test or in a teardown, see front_end/testing/README.md.`);
    }
  });

  if (this.currentTest?.state === 'passed') {
    await run(() => checkForUnexpectedConsoleLogs(title));
  }
  await run(() => stopTrackingConsoleLogs());

  if (errors.length === 0) {
    return;
  }
  for (const err of errors.slice(1)) {
    console.error(`Additional afterEach cleanup error in "${title}":`, err);
  }
  if (this.currentTest && this.test) {
    // Fail the test itself via Hook.error() instead of failing the root afterEach hook,
    // which would cause Mocha to abort the root suite and skip all remaining tests.
    (this.test as Mocha.Hook).error(errors[0]);
    return;
  }
  throw errors[0];
});

after(async function() {
  this.timeout(0);
  await window.stopAndSaveCssCoverage?.();
});
