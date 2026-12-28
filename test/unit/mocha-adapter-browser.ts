// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type * as Mocha from 'mocha';

import {findAssertionError, formatError} from '../../front_end/testing/ErrorFormatting.js';
import {
  checkForDuplicateTests,
  createTestIdMap,
  duplicateTests,
  pruneSuite,
  shuffleSuite,
} from '../../front_end/testing/MochaHelpers.js';

import {karmaWindow} from './browser-globals.js';
import {installDevtoolsBdd} from './mocha-interface.js';

interface KarmaResult {
  id: string;
  description: string;
  suite: string[];
  success: boolean;
  skipped: boolean;
  pending: boolean;
  time: number;
  log: string[];
  assertionErrors: AssertionError[];
  mocha: Record<string, unknown>;
}

interface AssertionError {
  name: string;
  message: string;
  showDiff: boolean;
  actual?: string;
  expected?: string;
}

const errorsSymbol = Symbol('errors');
const assertionErrorsSymbol = Symbol('assertionErrors');
const endedSymbol = Symbol('ended');

interface TestExt extends Mocha.Runnable {
  [errorsSymbol]?: string[];
  [assertionErrorsSymbol]?: AssertionError[];
  [endedSymbol]?: boolean;
  type?: string;
}

const karma = karmaWindow.__karma__;
const mocha = karmaWindow.mocha;

const karmaMochaConfig = karma.config.mocha || {};
const mochaConfig: Record<string, unknown> = {
  ...karmaMochaConfig,
};
// Remove opts mocha does not support.
delete mochaConfig.expose;
delete mochaConfig.require;
// The interface is installed by `installDevtoolsBdd()`. Setting it up via the
// `ui` option would install `describe`, `it`, ... on the global object.
delete mochaConfig.ui;

mochaConfig.reporter = function() {};
mocha.setup(mochaConfig);
installDevtoolsBdd();

const processAssertionError = (error: unknown): AssertionError|undefined => {
  const assertionErr = findAssertionError(error);
  if (assertionErr) {
    const assertionError: AssertionError = {
      name: assertionErr.name,
      message: assertionErr.message,
      showDiff: Boolean(assertionErr.showDiff),
    };
    if (assertionErr.showDiff && mocha.utils) {
      assertionError.actual = mocha.utils.stringify(assertionErr.actual);
      assertionError.expected = mocha.utils.stringify(assertionErr.expected);
    }
    return assertionError;
  }
  return undefined;
};

const reportTestResult = (test: TestExt, reReported = false) => {
  const result: KarmaResult = {
    id: '',
    description: test.title,
    suite: [],
    success: test.state === 'passed',
    skipped: test.pending === true,
    pending: test.pending === true,
    time: test.duration || 0,
    log: test[errorsSymbol] || [],
    assertionErrors: test[assertionErrorsSymbol] || [],
    mocha: {
      reReported,
    },
  };

  let parent = test.parent;
  while (parent && !parent.root) {
    result.suite.unshift(parent.title);
    parent = parent.parent;
  }

  if (karma.config.mocha?.expose) {
    for (const prop of karma.config.mocha.expose) {
      if (prop in test) {
        result.mocha[prop] = test[prop as keyof typeof test];
      }
    }
  }

  karma.result(result);
};

karma.start = () => {
  const reportedTests = new Set<TestExt>();
  const testIds = new Set(karma.config.testIds);
  const skippedTests = karma.config.skippedTests || [];

  const testIdMap = createTestIdMap(mocha.suite);
  checkForDuplicateTests(testIdMap);
  pruneSuite(mocha.suite, testIdMap, {testIds, skippedTests});
  duplicateTests(mocha.suite, karma.config.repetitions);
  if (karma.config.shuffleSeed !== undefined) {
    shuffleSuite(mocha.suite, karma.config.shuffleSeed);
  }

  const runner = mocha.run(() => {
    karma.complete({coverage: karmaWindow.__coverage__});
  });

  runner.on('start', () => {
    karma.info({total: runner.total});
  });

  runner.on('test', (test: TestExt) => {
    test[errorsSymbol] = [];
    test[assertionErrorsSymbol] = [];
  });

  runner.on('fail', (test: TestExt, error: Error) => {
    const isHook = test.type === 'hook';
    const isGlobalHook = isHook && !test.ctx?.currentTest;
    const isTestHook = isHook && Boolean(test.ctx?.currentTest);

    // Resolve the target test block. If the failure originated from a global hook,
    // there is no current test, so we fall back to the hook itself.
    const targetTest = (test.ctx?.currentTest ?? test) as TestExt;

    if (isHook) {
      targetTest.state = 'failed';
    }

    const simpleError = isHook ? `(failed in ${test.title})\n${formatError(error)}` : formatError(error);
    const assertionError = processAssertionError(error);

    targetTest[errorsSymbol] ??= [];
    targetTest[errorsSymbol].push(simpleError);
    if (assertionError) {
      targetTest[assertionErrorsSymbol] ??= [];
      targetTest[assertionErrorsSymbol].push(assertionError);
    }

    if (isGlobalHook) {
      karma.error(simpleError);
    } else if (isTestHook || targetTest[endedSymbol]) {
      // For beforeEach/afterEach hooks, Mocha may abort execution and fail to emit a 'test end' event.
      // To prevent the test from hanging in an unreported state, we forcefully report it now.
      // Additionally, if a test has already officially ended (endedSymbol is true) but fails later
      // (e.g. due to an unhandled promise rejection), we re-report the updated failure.
      const reReported = reportedTests.has(targetTest);
      reportedTests.add(targetTest);
      reportTestResult(targetTest, reReported);
    }
  });

  runner.on('test end', (test: TestExt) => {
    test[endedSymbol] = true;
    if (!reportedTests.has(test)) {
      reportedTests.add(test);
      reportTestResult(test, false);
    }
  });
};
