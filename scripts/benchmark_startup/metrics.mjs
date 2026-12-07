// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/**
 * Trace metric extraction and statistical aggregation helpers for the DevTools
 * startup benchmark harness.
 */

export const METRIC_KEYS = [
  'tabsMs',
  'elementsMs',
  'stylesMs',
  'panelMs',
  'p0Ms',
  'p1p2Ms',
  'p3Ms',
  'p4Ms',
  'mainCreateMs',
  'showAppUIMs',
  'initializeTargetMs',
  'v8EvalModuleMs',
  'updateLayoutTreeMs',
];

// Maximum allowed positive timestamp drift (5 ms) when NavigationTotal is
// recorded slightly after navigationStart.
const MAX_NAVIGATION_TOTAL_DRIFT_US = 5_000;

/**
 * Sums non-overlapping duration intervals (in microseconds) to avoid
 * double-counting inclusive time of nested trace slices.
 *
 * @param {Array<[number, number]>} spans Pairs of `[startUs, endUs]`.
 * @returns {number} Total covered microseconds.
 */
export function sumNonOverlappingDurationUs(spans) {
  if (spans.length === 0) {
    return 0;
  }
  const sorted = [...spans].sort((a, b) => a[0] - b[0]);
  let total = 0;
  let curStart = sorted[0][0];
  let curEnd = sorted[0][1];
  for (let i = 1; i < sorted.length; i++) {
    const [start, end] = sorted[i];
    if (start <= curEnd) {
      if (end > curEnd) {
        curEnd = end;
      }
    } else {
      total += curEnd - curStart;
      curStart = start;
      curEnd = end;
    }
  }
  total += curEnd - curStart;
  return total;
}

/**
 * Extracts DevTools startup phase timings and CPU counters from Chrome trace
 * events collected during a single DevTools launch.
 *
 * @param {Array<Record<string, any>>} events Raw Chrome trace events.
 * @param {{minimalTrace?: boolean}} [options] Extraction options.
 * @returns {Record<string, number|null>} Parsed metrics in milliseconds.
 */
export function extractStartupMetrics(events, options = {}) {
  const {minimalTrace = false} = options;
  const nav = events.find(
      e => e.name === 'navigationStart' &&
          typeof e.args?.data?.documentLoaderURL === 'string' &&
          e.args.data.documentLoaderURL.startsWith('devtools://'));
  if (!nav) {
    throw new Error('Trace did not capture devtools:// navigationStart.');
  }

  const matchesMainThread = e =>
      e.pid === nav.pid && (nav.tid === undefined || e.tid === undefined || e.tid === nav.tid);

  // Anchor t=0 at the DevTools WebContentsImpl::Init strictly between any prior
  // non-DevTools navigation and the DevTools navigation itself.
  const devtoolsNavTotal = events.find(
      e => e.name === 'NavigationTotal' &&
          typeof e.args?.page_load?.url === 'string' &&
          e.args.page_load.url.startsWith('devtools://') &&
          e.ts <= nav.ts + MAX_NAVIGATION_TOTAL_DRIFT_US);
  const upperBoundUs = devtoolsNavTotal ? Math.min(devtoolsNavTotal.ts, nav.ts) : nav.ts;

  let prevOtherNavUs = Number.NEGATIVE_INFINITY;
  for (const e of events) {
    if (e.ts > upperBoundUs) {
      continue;
    }
    const navUrl = e.name === 'navigationStart' ? e.args?.data?.documentLoaderURL :
                   e.name === 'NavigationTotal' ? e.args?.page_load?.url :
                                                  null;
    if (typeof navUrl === 'string' && navUrl.length > 0 && !navUrl.startsWith('devtools://')) {
      if (e.ts > prevOtherNavUs) {
        prevOtherNavUs = e.ts;
      }
    }
  }

  let dtWc = null;
  for (const e of events) {
    if (e.name === 'WebContentsImpl::Init' && e.ph === 'X' && e.ts <= upperBoundUs && e.ts > prevOtherNavUs) {
      if (!dtWc || e.ts > dtWc.ts) {
        dtWc = e;
      }
    }
  }
  const t0Us = dtWc ? dtWc.ts : upperBoundUs;
  const toMs = event => (event ? (event.ts - t0Us) / 1000 : null);

  const domLoading = events.find(e => e.name === 'domLoading' && matchesMainThread(e) && e.ts >= nav.ts);
  const mainCreate = events.find(e => e.name === 'Main._createAppUI' && e.ph === 'b' && matchesMainThread(e));
  const showAppUIEnd = events.find(e => e.name === 'Main._showAppUI' && e.ph === 'e' && matchesMainThread(e));
  const initializeTargetEnd =
      events.find(e => e.name === 'Main._initializeTarget' && e.ph === 'e' && matchesMainThread(e));
  const tabsMark = events.find(e => e.name === 'f12-tabs-ready' && matchesMainThread(e));
  const elementsMark = events.find(e => e.name === 'f12-elements-ready' && matchesMainThread(e));
  const stylesMark = events.find(e => e.name === 'f12-styles-ready' && matchesMainThread(e));
  const panelMark = events.find(e => e.name === 'f12-panel-ready' && matchesMainThread(e));

  const navStartMs = toMs(nav);
  const domLoadingMs = toMs(domLoading);
  const mainCreateMs = toMs(mainCreate);
  const showAppUIMs = toMs(showAppUIEnd);
  const initializeTargetMs = toMs(initializeTargetEnd);
  const tabsMs = toMs(tabsMark);
  const elementsMs = toMs(elementsMark);
  const stylesMs = toMs(stylesMark);
  const panelMs = toMs(panelMark);

  const terminalMarks = [tabsMark, elementsMark, stylesMark, panelMark].filter(Boolean);
  const endWindowUs = terminalMarks.length > 0 ?
      Math.max(...terminalMarks.map(m => m.ts)) :
      Number.POSITIVE_INFINITY;

  let v8EvalModuleMs = null;
  let updateLayoutTreeMs = null;
  if (!minimalTrace) {
    const v8Spans = [];
    const layoutSpans = [];
    for (const e of events) {
      if (!matchesMainThread(e) || !Number.isFinite(e.ts) || !Number.isFinite(e.dur) || e.dur <= 0 || e.ts < nav.ts ||
          e.ts > endWindowUs) {
        continue;
      }
      if (e.name === 'v8.evaluateModule') {
        v8Spans.push([e.ts, Math.min(e.ts + e.dur, endWindowUs)]);
      } else if (e.name === 'UpdateLayoutTree') {
        layoutSpans.push([e.ts, Math.min(e.ts + e.dur, endWindowUs)]);
      }
    }
    v8EvalModuleMs = sumNonOverlappingDurationUs(v8Spans) / 1000;
    updateLayoutTreeMs = sumNonOverlappingDurationUs(layoutSpans) / 1000;
  }

  const p4TargetMs = elementsMs ?? panelMs;
  return {
    tabsMs,
    elementsMs,
    stylesMs,
    panelMs,
    p0Ms: domLoadingMs,
    p1p2Ms: domLoadingMs !== null && mainCreateMs !== null ? mainCreateMs - domLoadingMs : null,
    p3Ms: mainCreateMs !== null && tabsMs !== null ? tabsMs - mainCreateMs : null,
    p4Ms: tabsMs !== null && p4TargetMs !== null ? p4TargetMs - tabsMs : null,
    navStartMs,
    domLoadingMs,
    mainCreateMs,
    showAppUIMs,
    initializeTargetMs,
    v8EvalModuleMs,
    updateLayoutTreeMs,
  };
}

/**
 * Computes summary statistics for a non-empty array of numeric samples.
 *
 * @param {number[]} values Metric samples.
 * @returns {{count: number, median: number, mean: number, min: number, max: number, stdev: number}}
 */
export function summarizeNumbers(values) {
  if (values.length === 0) {
    throw new Error('summarizeNumbers requires a non-empty array.');
  }
  const sorted = [...values].sort((a, b) => a - b);
  const count = sorted.length;
  const mid = Math.floor(count / 2);
  const median = count % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const mean = sorted.reduce((acc, v) => acc + v, 0) / count;
  const variance = count > 1 ? sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (count - 1) : 0;
  return {
    count,
    median,
    mean,
    min: sorted[0],
    max: sorted[count - 1],
    stdev: Math.sqrt(variance),
  };
}

/**
 * Aggregates a list of trial metric objects into per-metric summary stats.
 *
 * @param {Array<Record<string, number|null>>} trials Trial metric records.
 * @returns {Record<string, ReturnType<typeof summarizeNumbers>>} Summary per metric.
 */
export function summarizeTrials(trials) {
  const summary = {};
  for (const key of METRIC_KEYS) {
    const vals = trials.map(t => t[key]).filter(v => typeof v === 'number' && Number.isFinite(v));
    if (vals.length > 0) {
      summary[key] = summarizeNumbers(vals);
    }
  }
  return summary;
}

/**
 * Computes median deltas between baseline and candidate summaries.
 *
 * @param {Record<string, ReturnType<typeof summarizeNumbers>>} baseline Summary for baseline.
 * @param {Record<string, ReturnType<typeof summarizeNumbers>>} candidate Summary for candidate.
 * @returns {Record<string, {deltaMs: number, pct: number}>} Delta map.
 */
export function compareVariants(baseline, candidate) {
  const comparison = {};
  for (const key of METRIC_KEYS) {
    if (!baseline[key] || !candidate[key]) {
      continue;
    }
    const baseMed = baseline[key].median;
    const candMed = candidate[key].median;
    const deltaMs = candMed - baseMed;
    const pct = baseMed !== 0 ? (deltaMs / baseMed) * 100 : 0;
    comparison[key] = {deltaMs, pct};
  }
  return comparison;
}
