// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as fs from 'node:fs';

import type {Platform} from './platform.js';
import {
  type Expectation,
  type ExpectationResult,
  parseExpectations,
} from './test_expectations_parser.js';

export type {Expectation, ExpectationResult, Platform};

export const TEST_ID_REGEX: RegExp = /^(.*\.[tj]s):(.*)$/;

export function loadExpectationsFile(expectationsPath: string): Expectation[] {
  if (!fs.existsSync(expectationsPath)) {
    return [];
  }
  const content = fs.readFileSync(expectationsPath, 'utf8');
  return parseExpectations(content).filter(e => !e.isCommentOrEmpty);
}

export function matchExpectedResults(
    testId: string,
    expectations: readonly Expectation[],
    currentPlatform: Platform,
    ): ExpectationResult[]|undefined {
  const match = expectations.find(e => {
    if (!e.testName) {
      return false;
    }
    if (e.platforms && e.platforms.length > 0 && !e.platforms.includes(currentPlatform)) {
      return false;
    }
    if (TEST_ID_REGEX.test(e.testName)) {
      return testId === e.testName;
    }
    return testId === e.testName || testId.startsWith(`${e.testName}:`);
  });

  return match?.results;
}

export function isExpectedOutcome({
  exactTestId,
  success,
  skipped,
  expectations,
  currentPlatform,
}: {
  exactTestId: string,
  success: boolean,
  skipped: boolean,
  expectations: readonly Expectation[],
  currentPlatform: Platform,
}): boolean {
  const expectedResults = matchExpectedResults(exactTestId, expectations, currentPlatform);
  if (!expectedResults) {
    return success || skipped;
  }
  if (skipped) {
    return expectedResults.includes('Skip');
  }
  if (success) {
    return expectedResults.includes('Pass');
  }
  return expectedResults.includes('Failure');
}

export function getSkippedTestNames(
    expectations: readonly Expectation[],
    currentPlatform: Platform,
    ): string[] {
  return expectations
      .filter(e => {
        if (!e.testName) {
          return false;
        }
        if (e.results && !e.results.includes('Skip')) {
          return false;
        }
        if (e.platforms && e.platforms.length > 0 && !e.platforms.includes(currentPlatform)) {
          return false;
        }
        return true;
      })
      .map(e => e.testName as string);
}
