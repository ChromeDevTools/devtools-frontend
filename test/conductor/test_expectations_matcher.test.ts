// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import {
  type Expectation,
  getSkippedTestNames,
  isExpectedOutcome,
  loadExpectationsFile,
  matchExpectedResults,
} from './test_expectations_matcher.js';

function makeExpectation(overrides: Partial<Expectation>): Expectation {
  return {
    line: '',
    bugs: [],
    platforms: [],
    ...overrides,
  };
}

describe('test_expectations_matcher', () => {
  describe('loadExpectationsFile', () => {
    it('loads entries and filters comments and empty lines', () => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'expectations-matcher-'));
      try {
        const filePath = path.join(dir, 'TestExpectations');
        fs.writeFileSync(
            filePath,
            [
              '# Comment',
              '',
              'crbug.com/123 [ linux ] test/e2e/foo.test.ts:suite:case_a [ Pass Failure ]',
              'crbug.com/456 test/e2e/bar.test.ts [ Skip ]',
            ].join('\n'),
        );

        const expectations = loadExpectationsFile(filePath);
        assert.deepEqual(
            expectations.map(e => e.testName),
            ['test/e2e/foo.test.ts:suite:case_a', 'test/e2e/bar.test.ts'],
        );
      } finally {
        fs.rmSync(dir, {recursive: true, force: true});
      }
    });

    it('returns an empty list when the file does not exist', () => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'expectations-matcher-'));
      try {
        assert.deepEqual(loadExpectationsFile(path.join(dir, 'missing')), []);
      } finally {
        fs.rmSync(dir, {recursive: true, force: true});
      }
    });
  });

  describe('matchExpectedResults', () => {
    it('matches an exact test ID', () => {
      const expectations = [
        makeExpectation({
          testName: 'test/foo.test.ts:suite:flaky',
          results: ['Pass', 'Failure'],
        }),
      ];

      assert.deepEqual(
          matchExpectedResults('test/foo.test.ts:suite:flaky', expectations, 'linux'),
          ['Pass', 'Failure'],
      );
    });

    it('does not prefix-match a longer test ID against an exact-ID entry', () => {
      const expectations = [
        makeExpectation({
          testName: 'test/foo.test.ts:suite:flaky',
          results: ['Pass', 'Failure'],
        }),
      ];

      assert.isUndefined(matchExpectedResults('test/foo.test.ts:suite:flaky:more', expectations, 'linux'));
    });

    it('matches subtests under a file-level entry', () => {
      const expectations = [
        makeExpectation({
          testName: 'test/bar.test.ts',
          results: ['Skip'],
        }),
      ];

      assert.deepEqual(matchExpectedResults('test/bar.test.ts:any:test', expectations, 'win32'), ['Skip']);
    });

    it('filters entries by platform', () => {
      const expectations = [
        makeExpectation({
          platforms: ['linux'],
          testName: 'test/foo.test.ts:suite:flaky',
          results: ['Pass', 'Failure'],
        }),
      ];

      assert.isUndefined(matchExpectedResults('test/foo.test.ts:suite:flaky', expectations, 'mac'));
    });

    it('uses the first matching entry when multiple entries match', () => {
      const expectations = [
        makeExpectation({
          testName: 'test/foo.test.ts:suite:flaky',
          results: ['Pass', 'Failure'],
        }),
        makeExpectation({
          testName: 'test/foo.test.ts',
          results: ['Skip'],
        }),
      ];

      assert.deepEqual(
          matchExpectedResults('test/foo.test.ts:suite:flaky', expectations, 'linux'),
          ['Pass', 'Failure'],
      );
    });
  });

  describe('isExpectedOutcome', () => {
    it('allows passing or skipped outcomes and rejects failures when no entry matches', () => {
      assert.isTrue(isExpectedOutcome({
        exactTestId: 'test/unmatched.test.ts:case',
        success: true,
        skipped: false,
        expectations: [],
        currentPlatform: 'linux',
      }));
      assert.isTrue(isExpectedOutcome({
        exactTestId: 'test/unmatched.test.ts:case',
        success: false,
        skipped: true,
        expectations: [],
        currentPlatform: 'linux',
      }));
      assert.isFalse(isExpectedOutcome({
        exactTestId: 'test/unmatched.test.ts:case',
        success: false,
        skipped: false,
        expectations: [],
        currentPlatform: 'linux',
      }));
    });

    it('accepts an expected failure', () => {
      const expectations = [
        makeExpectation({
          platforms: ['linux'],
          testName: 'test/foo.test.ts:suite:flaky',
          results: ['Pass', 'Failure'],
        }),
      ];

      assert.isTrue(isExpectedOutcome({
        exactTestId: 'test/foo.test.ts:suite:flaky',
        success: false,
        skipped: false,
        expectations,
        currentPlatform: 'linux',
      }));
    });

    it('rejects an unexpected pass when only Failure is expected', () => {
      const expectations = [
        makeExpectation({
          platforms: ['mac'],
          testName: 'test/foo.test.ts:suite:failing',
          results: ['Failure'],
        }),
      ];

      assert.isFalse(isExpectedOutcome({
        exactTestId: 'test/foo.test.ts:suite:failing',
        success: true,
        skipped: false,
        expectations,
        currentPlatform: 'mac',
      }));
    });

    it('accepts an expected skip', () => {
      const expectations = [
        makeExpectation({
          testName: 'test/bar.test.ts',
          results: ['Skip'],
        }),
      ];

      assert.isTrue(isExpectedOutcome({
        exactTestId: 'test/bar.test.ts:any:test',
        success: false,
        skipped: true,
        expectations,
        currentPlatform: 'linux',
      }));
    });
  });

  describe('getSkippedTestNames', () => {
    it('returns skipped test names filtered by platform', () => {
      const expectations = [
        makeExpectation({
          platforms: ['linux'],
          testName: 'test/a.test.ts',
          results: ['Skip'],
        }),
        makeExpectation({
          platforms: ['mac'],
          testName: 'test/b.test.ts',
          results: ['Skip'],
        }),
        makeExpectation({
          testName: 'test/c.test.ts:suite:skip_me',
          results: ['Skip'],
        }),
        makeExpectation({
          testName: 'test/d.test.ts:suite:keep_me',
          results: ['Pass', 'Failure'],
        }),
      ];

      assert.deepEqual(getSkippedTestNames(expectations, 'linux'), [
        'test/a.test.ts',
        'test/c.test.ts:suite:skip_me',
      ]);
    });

    it('includes entries whose results field is undefined', () => {
      const expectations = [
        makeExpectation({
          testName: 'test/default_skip.test.ts',
          results: undefined,
        }),
      ];

      assert.deepEqual(getSkippedTestNames(expectations, 'linux'), ['test/default_skip.test.ts']);
    });
  });
});
