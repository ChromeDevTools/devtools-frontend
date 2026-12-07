// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

// Run these tests with:
//   vpython3 third_party/node/node.py --output node_modules/mocha/bin/mocha.js scripts/benchmark_startup/metrics.test.mjs

import {assert} from 'chai';

import {
  compareVariants,
  extractStartupMetrics,
  summarizeNumbers,
  summarizeTrials,
  sumNonOverlappingDurationUs,
} from './metrics.mjs';

describe('benchmark_startup/metrics', () => {
  describe('sumNonOverlappingDurationUs', () => {
    it('merges nested and overlapping intervals without double-counting', () => {
      assert.strictEqual(sumNonOverlappingDurationUs([]), 0);
      assert.strictEqual(
          sumNonOverlappingDurationUs([
            [100, 200],
            [120, 150],
            [180, 250],
            [300, 340],
          ]),
          190);
    });
  });

  describe('extractStartupMetrics', () => {
    it('computes tabsMs, elementsMs, stylesMs, and P0-P4 phases relative to WebContentsImpl::Init', () => {
      const events = [
        // Earlier non-DevTools WebContents and navigation should not be used as t=0.
        {name: 'WebContentsImpl::Init', ph: 'X', ts: 900_000},
        {name: 'navigationStart', pid: 10, tid: 10, ts: 905_000, args: {data: {documentLoaderURL: 'http://127.0.0.1/'}}},
        {name: 'WebContentsImpl::Init', ph: 'X', ts: 1_000_000},
        {
          name: 'navigationStart',
          pid: 42,
          tid: 42,
          ts: 1_002_000,
          args: {data: {documentLoaderURL: 'devtools://devtools/bundled/devtools_app.html'}},
        },
        {name: 'domLoading', pid: 42, tid: 42, ts: 1_015_000},
        // Nested v8.evaluateModule inside the outer slice must not double-count.
        {name: 'v8.evaluateModule', pid: 42, tid: 42, ph: 'X', ts: 1_100_000, dur: 45_000},
        {name: 'v8.evaluateModule', pid: 42, tid: 42, ph: 'X', ts: 1_110_000, dur: 20_000},
        {name: 'v8.evaluateModule', pid: 42, tid: 42, ph: 'X', ts: 1_150_000, dur: 15_000},
        // Worker thread event in same pid must be excluded.
        {name: 'v8.evaluateModule', pid: 42, tid: 99, ph: 'X', ts: 1_160_000, dur: 50_000},
        {name: 'Main._createAppUI', pid: 42, tid: 42, ph: 'b', ts: 1_330_000},
        {name: 'Main._showAppUI', pid: 42, tid: 42, ph: 'e', ts: 1_480_000},
        {name: 'Main._initializeTarget', pid: 42, tid: 42, ph: 'e', ts: 1_510_000},
        {name: 'UpdateLayoutTree', pid: 42, tid: 42, ph: 'X', ts: 1_400_000, dur: 12_500},
        {name: 'UpdateLayoutTree', pid: 42, tid: 99, ph: 'X', ts: 1_400_000, dur: 30_000},
        // Marks from another pid must be ignored.
        {name: 'f12-tabs-ready', pid: 10, tid: 10, ts: 1_100_000},
        {name: 'f12-tabs-ready', pid: 42, tid: 42, ts: 1_435_000},
        {name: 'f12-elements-ready', pid: 42, tid: 42, ts: 1_980_000},
        {name: 'f12-styles-ready', pid: 42, tid: 42, ts: 2_010_000},
      ];

      const metrics = extractStartupMetrics(events);
      assert.strictEqual(metrics.navStartMs, 2);
      assert.strictEqual(metrics.domLoadingMs, 15);
      assert.strictEqual(metrics.mainCreateMs, 330);
      assert.strictEqual(metrics.showAppUIMs, 480);
      assert.strictEqual(metrics.initializeTargetMs, 510);
      assert.strictEqual(metrics.tabsMs, 435);
      assert.strictEqual(metrics.elementsMs, 980);
      assert.strictEqual(metrics.stylesMs, 1010);
      assert.strictEqual(metrics.p0Ms, 15);
      assert.strictEqual(metrics.p1p2Ms, 315);
      assert.strictEqual(metrics.p3Ms, 105);
      assert.strictEqual(metrics.p4Ms, 545);
      assert.strictEqual(metrics.v8EvalModuleMs, 60);
      assert.strictEqual(metrics.updateLayoutTreeMs, 12.5);
    });

    it('falls back to devtools navigationStart when no unambiguous WebContentsImpl::Init precedes it', () => {
      const events = [
        // Belongs to the inspected page, not DevTools.
        {name: 'WebContentsImpl::Init', ph: 'X', ts: 1_900_000},
        {name: 'navigationStart', pid: 5, tid: 5, ts: 1_950_000, args: {data: {documentLoaderURL: 'http://127.0.0.1/'}}},
        {
          name: 'navigationStart',
          pid: 7,
          tid: 7,
          ts: 2_000_000,
          args: {data: {documentLoaderURL: 'devtools://devtools/bundled/devtools_app.html'}},
        },
        {name: 'f12-tabs-ready', pid: 7, tid: 7, ts: 2_300_000},
        {name: 'f12-panel-ready', pid: 7, tid: 7, ts: 2_550_000},
      ];

      const metrics = extractStartupMetrics(events, {minimalTrace: true});
      assert.strictEqual(metrics.navStartMs, 0);
      assert.strictEqual(metrics.tabsMs, 300);
      assert.strictEqual(metrics.panelMs, 550);
      assert.strictEqual(metrics.p4Ms, 250);
      assert.isNull(metrics.v8EvalModuleMs);
      assert.isNull(metrics.updateLayoutTreeMs);
    });

    it('uses NavigationTotal as t=0 fallback and never yields negative navStartMs', () => {
      const earlierTotal = extractStartupMetrics([
        {
          name: 'NavigationTotal',
          ts: 1_995_000,
          args: {page_load: {url: 'devtools://devtools/bundled/devtools_app.html'}},
        },
        {
          name: 'navigationStart',
          pid: 7,
          tid: 7,
          ts: 2_000_000,
          args: {data: {documentLoaderURL: 'devtools://devtools/bundled/devtools_app.html'}},
        },
        {name: 'f12-tabs-ready', pid: 7, tid: 7, ts: 2_300_000},
      ]);
      assert.strictEqual(earlierTotal.navStartMs, 5);
      assert.strictEqual(earlierTotal.tabsMs, 305);

      // When NavigationTotal arrives slightly after navigationStart, t=0 clamps to nav.ts.
      const laterTotal = extractStartupMetrics([
        {
          name: 'NavigationTotal',
          ts: 2_003_000,
          args: {page_load: {url: 'devtools://devtools/bundled/devtools_app.html'}},
        },
        {
          name: 'navigationStart',
          pid: 7,
          tid: 7,
          ts: 2_000_000,
          args: {data: {documentLoaderURL: 'devtools://devtools/bundled/devtools_app.html'}},
        },
        {name: 'f12-tabs-ready', pid: 7, tid: 7, ts: 2_300_000},
      ]);
      assert.strictEqual(laterTotal.navStartMs, 0);
      assert.strictEqual(laterTotal.tabsMs, 300);
    });

    it('clips and excludes CPU slices outside [nav.ts, endWindowUs]', () => {
      const metrics = extractStartupMetrics([
        {
          name: 'navigationStart',
          pid: 9,
          tid: 9,
          ts: 1_000_000,
          args: {data: {documentLoaderURL: 'devtools://devtools/bundled/devtools_app.html'}},
        },
        // Before nav.ts: must be excluded.
        {name: 'v8.evaluateModule', pid: 9, tid: 9, ph: 'X', ts: 900_000, dur: 20_000},
        // Inside window: full 30 ms counted.
        {name: 'v8.evaluateModule', pid: 9, tid: 9, ph: 'X', ts: 1_100_000, dur: 30_000},
        // Crosses endWindowUs (1_500_000): only 10 ms inside window counted.
        {name: 'v8.evaluateModule', pid: 9, tid: 9, ph: 'X', ts: 1_490_000, dur: 40_000},
        // After endWindowUs: must be excluded.
        {name: 'v8.evaluateModule', pid: 9, tid: 9, ph: 'X', ts: 1_600_000, dur: 50_000},
        {name: 'f12-tabs-ready', pid: 9, tid: 9, ts: 1_500_000},
      ]);
      assert.strictEqual(metrics.v8EvalModuleMs, 40);
    });

    it('ignores malformed CPU slices with non-finite ts/dur or non-positive dur', () => {
      const metrics = extractStartupMetrics([
        {
          name: 'navigationStart',
          pid: 9,
          tid: 9,
          ts: 1_000_000,
          args: {data: {documentLoaderURL: 'devtools://devtools/bundled/devtools_app.html'}},
        },
        // Valid slice: 25 ms.
        {name: 'v8.evaluateModule', pid: 9, tid: 9, ph: 'X', ts: 1_100_000, dur: 25_000},
        // Missing ts, NaN dur, Infinity dur, zero dur, and negative dur must be skipped.
        {name: 'v8.evaluateModule', pid: 9, tid: 9, ph: 'X', dur: 10_000},
        {name: 'v8.evaluateModule', pid: 9, tid: 9, ph: 'X', ts: 1_200_000, dur: Number.NaN},
        {name: 'v8.evaluateModule', pid: 9, tid: 9, ph: 'X', ts: 1_210_000, dur: Number.POSITIVE_INFINITY},
        {name: 'v8.evaluateModule', pid: 9, tid: 9, ph: 'X', ts: 1_220_000, dur: 0},
        {name: 'v8.evaluateModule', pid: 9, tid: 9, ph: 'X', ts: 1_230_000, dur: -5_000},
        {name: 'UpdateLayoutTree', pid: 9, tid: 9, ph: 'X', ts: Number.NaN, dur: 15_000},
        {name: 'UpdateLayoutTree', pid: 9, tid: 9, ph: 'X', ts: 1_250_000, dur: -10_000},
        {name: 'f12-tabs-ready', pid: 9, tid: 9, ts: 1_500_000},
      ]);
      assert.strictEqual(metrics.v8EvalModuleMs, 25);
      assert.strictEqual(metrics.updateLayoutTreeMs, 0);
    });

    it('throws when no devtools:// navigationStart event is present', () => {
      assert.throws(
          () => extractStartupMetrics([
            {name: 'navigationStart', pid: 1, tid: 1, ts: 1000, args: {data: {documentLoaderURL: 'http://127.0.0.1/'}}},
          ]),
          /devtools:\/\/ navigationStart/);
    });
  });

  describe('summarizeNumbers and compareVariants', () => {
    it('computes median, mean, min, max, and stdev cleanly', () => {
      const stats = summarizeNumbers([10, 30, 20, 40]);
      assert.strictEqual(stats.count, 4);
      assert.strictEqual(stats.median, 25);
      assert.strictEqual(stats.mean, 25);
      assert.strictEqual(stats.min, 10);
      assert.strictEqual(stats.max, 40);
      assert.isAbove(stats.stdev, 12.9);
    });

    it('handles single-element and odd-length arrays and throws on empty input', () => {
      assert.throws(() => summarizeNumbers([]), /non-empty array/);

      const single = summarizeNumbers([42]);
      assert.deepStrictEqual(single, {count: 1, median: 42, mean: 42, min: 42, max: 42, stdev: 0});

      const odd = summarizeNumbers([30, 10, 20]);
      assert.strictEqual(odd.count, 3);
      assert.strictEqual(odd.median, 20);
      assert.strictEqual(odd.mean, 20);
      assert.strictEqual(odd.min, 10);
      assert.strictEqual(odd.max, 30);
      assert.strictEqual(odd.stdev, 10);
    });

    it('computes A/B deltas between baseline and candidate trials', () => {
      const base = summarizeTrials([
        {tabsMs: 500, elementsMs: 1000},
        {tabsMs: 520, elementsMs: 1020},
      ]);
      const cand = summarizeTrials([
        {tabsMs: 400, elementsMs: 900},
        {tabsMs: 420, elementsMs: 920},
      ]);
      const delta = compareVariants(base, cand);
      assert.strictEqual(delta.tabsMs.deltaMs, -100);
      assert.closeTo(delta.tabsMs.pct, -19.6078, 0.01);
      assert.strictEqual(delta.elementsMs.deltaMs, -100);
    });

    it('filters non-finite samples in summarizeTrials and handles zero-base or missing keys in compareVariants', () => {
      const base = summarizeTrials([
        {tabsMs: 0, elementsMs: null, stylesMs: Number.NaN, p0Ms: 10},
        {tabsMs: Number.POSITIVE_INFINITY, elementsMs: Number.NaN, p0Ms: 20},
      ]);
      assert.strictEqual(base.tabsMs.count, 1);
      assert.strictEqual(base.tabsMs.median, 0);
      assert.isUndefined(base.elementsMs);
      assert.isUndefined(base.stylesMs);
      assert.strictEqual(base.p0Ms.median, 15);

      const cand = summarizeTrials([
        {tabsMs: 12, stylesMs: 100},
      ]);
      const delta = compareVariants(base, cand);
      assert.deepStrictEqual(delta, {
        tabsMs: {deltaMs: 12, pct: 0},
      });
    });
  });
});
