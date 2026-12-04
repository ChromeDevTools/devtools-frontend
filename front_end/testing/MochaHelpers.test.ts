// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {
  checkForDuplicateTests,
  createTestIdMap,
  duplicateTests,
  pruneSuite,
  shuffleSuite,
} from './MochaHelpers.js';
import {createSeededRandom, shuffleInPlace} from './Shuffle.js';

interface MockTestOptions {
  file?: string;
  titlePath: string[];
  pending?: boolean;
}

function createMockTest(options: MockTestOptions): Mocha.Test {
  return {
    file: options.file,
    titlePath: () => options.titlePath,
    pending: options.pending ?? false,
  } as unknown as Mocha.Test;
}

describe('MochaHelpers', () => {
  describe('createTestIdMap', () => {
    it('creates a map of Mocha.Test to computed test ID for all tests in suites', () => {
      const test1 = createMockTest({file: 'base/test.ts', titlePath: ['Suite', 'test 1']});
      const test2 = createMockTest({file: 'base/test.ts', titlePath: ['Suite', 'sub suite', 'test 2']});
      const subSuite: Mocha.Suite = {
        tests: [test2],
        suites: [],
      } as unknown as Mocha.Suite;
      const rootSuite: Mocha.Suite = {
        tests: [test1],
        suites: [subSuite],
      } as unknown as Mocha.Suite;

      const map = createTestIdMap(rootSuite);
      assert.strictEqual(map.get(test1), 'base/test.ts:suite:test_1');
      assert.strictEqual(map.get(test2), 'base/test.ts:suite:sub_suite:test_2');
      assert.strictEqual(map.size, 2);
    });

    it('throws an error if test does not have a file', () => {
      const test = createMockTest({titlePath: ['Suite', 'test 1']});
      const suite: Mocha.Suite = {
        tests: [test],
        suites: [],
      } as unknown as Mocha.Suite;

      assert.throws(() => createTestIdMap(suite), /Test Suite,test 1 does not have a file\./);
    });
  });

  describe('checkForDuplicateTests', () => {
    it('passes when there are no duplicates', () => {
      const test1 = createMockTest({file: 'base/test.ts', titlePath: ['Suite', 'test 1']});
      const test2 = createMockTest({file: 'base/test.ts', titlePath: ['Suite', 'test 2']});
      const map = new Map<Mocha.Test, string>([
        [test1, 'base/test.ts:suite:test_1'],
        [test2, 'base/test.ts:suite:test_2'],
      ]);

      assert.doesNotThrow(() => checkForDuplicateTests(map));
    });

    it('throws when duplicate tests are found', () => {
      const test1 = createMockTest({file: 'base/test.ts', titlePath: ['Suite', 'test 1']});
      const test2 = createMockTest({file: 'base/test.ts', titlePath: ['Suite', 'test 1']});
      const map = new Map<Mocha.Test, string>([
        [test1, 'base/test.ts:suite:test_1'],
        [test2, 'base/test.ts:suite:test_1'],
      ]);

      assert.throws(() => checkForDuplicateTests(map), /Duplicate test base\/test\.ts:suite:test_1/);
    });
  });

  describe('pruneSuite', () => {
    it('recursively filters tests in suites using testIds', () => {
      const test1 = createMockTest({file: 'base/test.ts', titlePath: ['Suite', 'test 1']});
      const test2 = createMockTest({file: 'base/test.ts', titlePath: ['Suite', 'sub suite', 'test 2']});
      const test3 = createMockTest({file: 'base/test.ts', titlePath: ['Suite', 'sub suite', 'test 3']});

      const subSuite: Mocha.Suite = {
        tests: [test2, test3],
        suites: [],
      } as unknown as Mocha.Suite;

      const rootSuite: Mocha.Suite = {
        tests: [test1],
        suites: [subSuite],
      } as unknown as Mocha.Suite;

      const map = createTestIdMap(rootSuite);
      pruneSuite(rootSuite, map, {
        testIds: new Set(['base/test.ts:suite:sub_suite:test_2']),
      });

      assert.deepEqual(rootSuite.tests, []);
      assert.deepEqual(subSuite.tests, [test2]);
    });

    it('marks skipped tests as pending (by exact match or prefix)', () => {
      const test1 = createMockTest({file: 'base/test.ts', titlePath: ['Suite', 'test 1']});
      const test2 = createMockTest({file: 'base/test.ts', titlePath: ['Suite', 'sub suite', 'test 2']});

      const subSuite: Mocha.Suite = {
        tests: [test2],
        suites: [],
      } as unknown as Mocha.Suite;

      const rootSuite: Mocha.Suite = {
        tests: [test1],
        suites: [subSuite],
      } as unknown as Mocha.Suite;

      const map = createTestIdMap(rootSuite);
      pruneSuite(rootSuite, map, {
        skippedTests: ['base/test.ts:suite:test_1', 'base/test.ts:suite:sub_suite'],
      });

      assert.isTrue(test1.pending);
      assert.isTrue(test2.pending);
      assert.deepEqual(rootSuite.tests, [test1]);
      assert.deepEqual(subSuite.tests, [test2]);
    });

    it('keeps all tests when testIds is empty', () => {
      const test1 = createMockTest({file: 'base/test.ts', titlePath: ['Suite', 'test 1']});
      const suite: Mocha.Suite = {
        tests: [test1],
        suites: [],
      } as unknown as Mocha.Suite;

      const map = createTestIdMap(suite);
      pruneSuite(suite, map, {testIds: new Set()});

      assert.deepEqual(suite.tests, [test1]);
    });
  });

  describe('duplicateTests', () => {
    it('duplicates tests in suites according to repetitions', () => {
      const originalTest = {
        pending: false,
        clone(): {pending: boolean} {
          return {pending: originalTest.pending};
        },
      } as unknown as Mocha.Test;

      const suite: Mocha.Suite = {
        tests: [originalTest],
        suites: [],
        _onlyTests: [] as Mocha.Test[],
        addTest(test: Mocha.Test) {
          suite.tests.push(test);
        },
      } as unknown as Mocha.Suite;

      duplicateTests(suite, 3);
      assert.lengthOf(suite.tests, 3);
    });
  });

  describe('createSeededRandom', () => {
    it('produces identical float values in [0, 1) for a given seed', () => {
      const rng1 = createSeededRandom(42);
      const rng2 = createSeededRandom(42);
      const seq1 = [rng1(), rng1(), rng1(), rng1(), rng1()];
      const seq2 = [rng2(), rng2(), rng2(), rng2(), rng2()];
      assert.deepEqual(seq1, seq2);
      assert.isTrue(seq1.every(val => val >= 0 && val < 1));
      assert.isAbove(new Set(seq1).size, 1);
    });
  });

  describe('shuffleSuite', () => {
    function createClonableTest(title: string): Mocha.Test {
      const test = {
        title,
        pending: false,
        clone(): Mocha.Test {
          return createClonableTest(test.title);
        },
      };
      return test as unknown as Mocha.Test;
    }

    function createMockSuite(title: string, tests: Mocha.Test[], suites: Mocha.Suite[] = []): Mocha.Suite {
      const suite = {
        title,
        tests,
        suites,
        _onlyTests: [] as Mocha.Test[],
        addTest(test: Mocha.Test) {
          suite.tests.push(test);
        },
      };
      return suite as unknown as Mocha.Suite;
    }

    function createNestedSuiteTree(): Mocha.Suite {
      return createMockSuite(
          'root',
          [],
          ['S1', 'S2', 'S3'].map(s => createMockSuite(s, ['T1', 'T2', 'T3', 'T4'].map(createClonableTest))),
      );
    }

    function collectOrder(root: Mocha.Suite): string[] {
      return root.suites.flatMap(subSuite => subSuite.tests.map(test => `${subSuite.title}:${test.title}`));
    }

    it('deterministically shuffles nested suites and tests', () => {
      const tree1 = createNestedSuiteTree();
      const tree2 = createNestedSuiteTree();
      const originalOrder = collectOrder(tree1);

      shuffleSuite(tree1, 42);
      shuffleSuite(tree2, 42);

      const shuffled1 = collectOrder(tree1);
      const shuffled2 = collectOrder(tree2);
      assert.deepEqual(shuffled1, shuffled2);
      assert.notDeepEqual(shuffled1, originalOrder);
      assert.sameMembers(shuffled1, originalOrder);
      assert.notDeepEqual(tree1.suites.map(subSuite => subSuite.title), ['S1', 'S2', 'S3']);
      assert.isTrue(
          tree1.suites.some(subSuite => subSuite.tests.map(test => test.title).join(',') !== 'T1,T2,T3,T4'),
      );
    });

    it('shuffles duplicated tests away from declaration orders', () => {
      const suite = createMockSuite('root', [
        createClonableTest('A'),
        createClonableTest('B'),
        createClonableTest('C'),
      ]);

      duplicateTests(suite, 3);
      shuffleSuite(suite, 42);

      const titles = suite.tests.map(test => test.title);
      assert.deepEqual([...titles].sort(), ['A', 'A', 'A', 'B', 'B', 'B', 'C', 'C', 'C']);
      assert.notDeepEqual(titles, ['A', 'A', 'A', 'B', 'B', 'B', 'C', 'C', 'C']);
      assert.notDeepEqual(titles, ['A', 'B', 'C', 'A', 'B', 'C', 'A', 'B', 'C']);
    });

    it('preserves shuffled order in _onlyTests after duplicateTests', () => {
      const onlyA = createClonableTest('A');
      const normalB = createClonableTest('B');
      const onlyC = createClonableTest('C');
      const suite = createMockSuite('root', [onlyA, normalB, onlyC]);
      // @ts-expect-error _onlyTests is internal.
      suite._onlyTests = [onlyA, onlyC];

      duplicateTests(suite, 3);
      shuffleSuite(suite, 42);

      // @ts-expect-error _onlyTests is internal.
      const onlyTests: Mocha.Test[] = suite._onlyTests;
      const onlyTitles = onlyTests.map(test => test.title);
      const expectedOnlyTitles = suite.tests.filter(test => test.title !== 'B').map(test => test.title);
      assert.deepEqual(onlyTitles, expectedOnlyTitles);
      assert.notDeepEqual(onlyTitles, ['A', 'A', 'A', 'C', 'C', 'C']);
      assert.lengthOf(onlyTitles, 6);
    });

    it('allows both orderings across seeds when files are pre-shuffled', () => {
      const firstSuites = new Set<string>();
      for (let seed = 0; seed < 32; seed++) {
        const fileOrder = shuffleInPlace(['A', 'B'], createSeededRandom(seed));
        const root = createMockSuite(
            'root',
            [],
            fileOrder.map(title => createMockSuite(title, [])),
        );
        shuffleSuite(root, seed);
        firstSuites.add(root.suites[0].title);
      }

      assert.sameMembers([...firstSuites], ['A', 'B']);
    });
  });
});
