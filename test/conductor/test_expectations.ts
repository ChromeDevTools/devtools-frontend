// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as fs from 'node:fs';
import * as path from 'node:path';

import {DEVTOOLS_SOURCE_ROOT, resolveBuildTestId, SOURCE_ROOT} from './paths.js';
import {platform} from './platform.js';
import {TestConfig} from './test_config.js';
import {
  type Expectation,
  type ExpectationResult,
  getSkippedTestNames,
  isExpectedOutcome,
  loadExpectationsFile,
  matchExpectedResults,
} from './test_expectations_matcher.js';
import {parseExpectations, serializeExpectations} from './test_expectations_parser.js';

export type {Expectation, ExpectationResult};
export {parseExpectations, serializeExpectations};
const parsedExpectations = new Map<string, Expectation[]>();

function getExpectationsPath(): string {
  if (TestConfig.expectationsFile) {
    return path.resolve(TestConfig.expectationsFile);
  }
  const sourceExpectations = path.join(SOURCE_ROOT, 'test', 'TestExpectations');
  if (fs.existsSync(sourceExpectations)) {
    return sourceExpectations;
  }
  return path.join(DEVTOOLS_SOURCE_ROOT, 'test', 'TestExpectations');
}

function getCachedExpectations(): Expectation[] {
  const expectationsPath = getExpectationsPath();
  let expectations = parsedExpectations.get(expectationsPath);
  if (!expectations) {
    expectations = loadExpectationsFile(expectationsPath);
    parsedExpectations.set(expectationsPath, expectations);
  }
  return expectations;
}

export function getExpectedResults(testId: string): ExpectationResult[]|undefined {
  return matchExpectedResults(testId, getCachedExpectations(), platform);
}

export function isExpectedResult(
    {exactTestId, success, skipped}: {exactTestId: string, success: boolean, skipped: boolean}): boolean {
  return isExpectedOutcome({
    exactTestId,
    success,
    skipped,
    expectations: getCachedExpectations(),
    currentPlatform: platform,
  });
}

export function getSkippedTests(): string[] {
  const skippedFromExpectations =
      getSkippedTestNames(getCachedExpectations(), platform).map(name => resolveBuildTestId(name));
  return [...skippedFromExpectations, ...TestConfig.excludedTests];
}
