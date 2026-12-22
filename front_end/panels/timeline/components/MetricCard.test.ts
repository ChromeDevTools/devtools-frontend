// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';

import * as CrUXManager from '../../../models/crux-manager/crux-manager.js';
import type * as Trace from '../../../models/trace/trace.js';
import {renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';

import * as Components from './components.js';

function getLocalMetricValue(view: Components.MetricCard.MetricCard): HTMLElement {
  const localValueEl = view.contentElement.querySelector<HTMLElement>('#local-value .metric-value');
  assert.exists(localValueEl);
  return localValueEl;
}

function getFieldMetricValue(view: Components.MetricCard.MetricCard): HTMLElement|null {
  return view.contentElement.querySelector<HTMLElement>('#field-value .metric-value');
}

function getFieldHistogramPercents(view: Components.MetricCard.MetricCard): string[] {
  const histogram = view.contentElement.querySelector('.bucket-summaries');
  assert.exists(histogram);
  const percents = Array.from(histogram.querySelectorAll('.histogram-percent'));
  return percents.map(p => p.textContent || '');
}

function getFieldHistogramLabels(view: Components.MetricCard.MetricCard): string[] {
  const histogram = view.contentElement.querySelector<HTMLElement>('.bucket-summaries');
  assert.exists(histogram);
  const percents = Array.from(histogram.querySelectorAll('.bucket-label'));
  return percents.map(p => p.textContent || '');
}

function getCompareText(view: Components.MetricCard.MetricCard): HTMLElement|null {
  return view.contentElement.querySelector<HTMLElement>('.compare-text');
}

function getDetailedCompareText(view: Components.MetricCard.MetricCard): HTMLElement|null {
  return view.contentElement.querySelector<HTMLElement>('.detailed-compare-text');
}

function getWarnings(view: Components.MetricCard.MetricCard): string[] {
  return Array.from(view.contentElement.querySelectorAll('.warning')).map(w => w.textContent || '');
}

function getEnvironmentRecs(view: Components.MetricCard.MetricCard): string[] {
  const recs = Array.from(view.contentElement.querySelectorAll('.environment-recs li'));
  return recs.map(rec => rec.textContent || '');
}

function getSubpartTable(view: Components.MetricCard.MetricCard): string[][]|null {
  const subpartTable = view.contentElement.querySelector('.subpart-table');
  if (!subpartTable) {
    return null;
  }

  const rowEls = Array.from(subpartTable.querySelectorAll('.subpart-table-row:not(.subpart-table-header-row)'));
  return rowEls.map(rowEl => Array.from(rowEl.querySelectorAll('[role="cell"]'))
                                 .map(cellEl => Array.from(cellEl.childNodes)
                                                    .filter(node => node.nodeType === Node.TEXT_NODE)
                                                    .map(node => node.textContent || '')
                                                    .join('')
                                                    .trim()));
}

function createMockHistogram() {
  // start/end values aren't actually used but they are filled out just in case
  // the histogram is therefore usable by all metrics
  return [
    {start: 0, end: 2500, density: 0.5},
    {start: 2500, end: 4000, density: 0.3},
    {start: 4000, density: 0.2},
  ];
}

describe('MetricCard', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  beforeEach(async () => {
    CrUXManager.CrUXManager.instance().getConfigSetting().set({enabled: true, override: ''});
  });

  it('should show LCP value', async () => {
    const view = new Components.MetricCard.MetricCard();
    view.metric = 'LCP';
    view.localValue = 100;
    view.fieldValue = 5000;
    view.histogram = createMockHistogram();

    renderElementIntoDOM(view);
    await view.updateComplete;

    const localValueEl = getLocalMetricValue(view);
    assert.strictEqual(localValueEl.className.trim(), 'metric-value good');
    assert.strictEqual(localValueEl.innerText, '0.10 s');

    const fieldValueEl = getFieldMetricValue(view);
    assert.exists(fieldValueEl);
    assert.strictEqual(fieldValueEl.className.trim(), 'metric-value poor');
    assert.strictEqual(fieldValueEl.innerText, '5.00 s');

    const histogramLabels = getFieldHistogramLabels(view);
    assert.match(histogramLabels[0], /Good\s+\(≤2.50 s\)/);
    assert.match(histogramLabels[1], /Needs improvement\s+\(2.50 s-4.00 s\)/);
    assert.match(histogramLabels[2], /Poor\s+\(>4.00 s\)/);
  });

  it('should show CLS value', async () => {
    const view = new Components.MetricCard.MetricCard();
    view.metric = 'CLS';
    view.localValue = 0.14294789234;
    view.fieldValue = 0;
    view.histogram = createMockHistogram();

    renderElementIntoDOM(view);
    await view.updateComplete;

    const localValueEl = getLocalMetricValue(view);
    assert.strictEqual(localValueEl.className.trim(), 'metric-value needs-improvement');
    assert.strictEqual(localValueEl.innerText, '0.14');

    const fieldValueEl = getFieldMetricValue(view);
    assert.exists(fieldValueEl);
    assert.strictEqual(fieldValueEl.className.trim(), 'metric-value good');
    assert.strictEqual(fieldValueEl.innerText, '0');

    const histogramLabels = getFieldHistogramLabels(view);
    assert.match(histogramLabels[0], /Good\s+\(≤0.10\)/);
    assert.match(histogramLabels[1], /Needs improvement\s+\(0.10-0.25\)/);
    assert.match(histogramLabels[2], /Poor\s+\(>0.25\)/);
  });

  it('should show INP value', async () => {
    const view = new Components.MetricCard.MetricCard();
    view.metric = 'INP';
    view.localValue = 2000;
    view.fieldValue = 1;
    view.histogram = createMockHistogram();

    renderElementIntoDOM(view);
    await view.updateComplete;

    const localValueEl = getLocalMetricValue(view);
    assert.strictEqual(localValueEl.className.trim(), 'metric-value poor');
    assert.strictEqual(localValueEl.innerText, '2,000 ms');

    const fieldValueEl = getFieldMetricValue(view);
    assert.exists(fieldValueEl);
    assert.strictEqual(fieldValueEl.className.trim(), 'metric-value good');
    assert.strictEqual(fieldValueEl.innerText, '1 ms');

    const histogramLabels = getFieldHistogramLabels(view);
    assert.match(histogramLabels[0], /Good\s+\(≤200 ms\)/);
    assert.match(histogramLabels[1], /Needs improvement\s+\(200 ms-500 ms\)/);
    assert.match(histogramLabels[2], /Poor\s+\(>500 ms\)/);
  });

  it('should show empty metric', async () => {
    const view = new Components.MetricCard.MetricCard();

    renderElementIntoDOM(view);
    await view.updateComplete;

    const metricValueEl = getLocalMetricValue(view);
    assert.strictEqual(metricValueEl.className.trim(), 'metric-value waiting');
    assert.strictEqual(metricValueEl.innerText, '-');

    const fieldValueEl = getFieldMetricValue(view);
    assert.exists(fieldValueEl);
    assert.strictEqual(fieldValueEl.className, 'metric-value waiting');
    assert.strictEqual(fieldValueEl.innerText, '-');

    const histogramLabels = getFieldHistogramLabels(view);
    assert.match(histogramLabels[0], /Good\s+\(≤2.50 s\)/);
    assert.match(histogramLabels[1], /Needs improvement\s+\(2.50 s-4.00 s\)/);
    assert.match(histogramLabels[2], /Poor\s+\(>4.00 s\)/);
  });

  it('should show warnings', async () => {
    const view = new Components.MetricCard.MetricCard();
    view.metric = 'LCP';
    view.localValue = 2000;
    view.fieldValue = 1;
    view.histogram = createMockHistogram();
    view.warnings = ['LCP warning'];

    renderElementIntoDOM(view);
    await view.updateComplete;

    const warnings = getWarnings(view);
    assert.deepEqual(warnings, [
      'LCP warning',
    ]);
  });

  describe('subpart table', () => {
    it('should not show if there is no subpart data', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 100;
      view.fieldValue = 200;
      view.histogram = createMockHistogram();
      renderElementIntoDOM(view);

      await view.updateComplete;

      const subpartTable = getSubpartTable(view);
      assert.isNull(subpartTable);
    });

    it('should display subparts in a table format', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 100;
      view.fieldValue = 200;
      view.histogram = createMockHistogram();
      view.subparts = [
        ['TTFB', 500 as Trace.Types.Timing.Milli],
        ['Subpart 1', 0 as Trace.Types.Timing.Milli],
        ['Subpart 2', 123.783458345 as Trace.Types.Timing.Milli],
      ];
      renderElementIntoDOM(view);

      await view.updateComplete;

      const subpartTable = getSubpartTable(view);
      assert.deepEqual(subpartTable, [
        ['TTFB', '500 ms'],
        ['Subpart 1', '0 ms'],
        ['Subpart 2', '124 ms'],
      ]);
    });

    it('should display field data subparts in a table format', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 100;
      view.fieldValue = 200;
      view.histogram = createMockHistogram();
      view.subparts = [
        ['TTFB', 500 as Trace.Types.Timing.Milli, 400 as Trace.Types.Timing.Milli],
        ['Subpart 1', 0 as Trace.Types.Timing.Milli, 10 as Trace.Types.Timing.Milli],
        ['Subpart 2', 123.783458345 as Trace.Types.Timing.Milli, 100 as Trace.Types.Timing.Milli],
      ];
      renderElementIntoDOM(view);

      await view.updateComplete;

      const subpartTable = getSubpartTable(view);
      assert.deepEqual(subpartTable, [
        ['TTFB', '500 ms', '400 ms'],
        ['Subpart 1', '0 ms', '10 ms'],
        ['Subpart 2', '124 ms', '100 ms'],
      ]);
    });
  });

  describe('field data', () => {
    it('should not show when crux is disabled', async () => {
      CrUXManager.CrUXManager.instance().getConfigSetting().set({enabled: false, override: ''});

      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 100;
      view.fieldValue = 200;
      view.histogram = createMockHistogram();
      renderElementIntoDOM(view);

      await view.updateComplete;

      const histogramLabels = getFieldHistogramLabels(view);
      assert.match(histogramLabels[0], /Good\s+\(≤2.50 s\)/);
      assert.match(histogramLabels[1], /Needs improvement\s+\(2.50 s-4.00 s\)/);
      assert.match(histogramLabels[2], /Poor\s+\(>4.00 s\)/);

      const histogramPercents = getFieldHistogramPercents(view);
      assert.lengthOf(histogramPercents, 0);

      const fieldValueEl = getFieldMetricValue(view);
      assert.isNull(fieldValueEl);
    });

    it('should show when crux is enabled', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 100;
      view.fieldValue = 200;
      view.histogram = createMockHistogram();
      renderElementIntoDOM(view);

      await view.updateComplete;

      const histogramLabels = getFieldHistogramLabels(view);
      assert.match(histogramLabels[0], /Good\s+\(≤2.50 s\)/);
      assert.match(histogramLabels[1], /Needs improvement\s+\(2.50 s-4.00 s\)/);
      assert.match(histogramLabels[2], /Poor\s+\(>4.00 s\)/);

      const histogramPercents = getFieldHistogramPercents(view);
      assert.deepEqual(histogramPercents, ['50%', '30%', '20%']);

      const fieldValueEl = getFieldMetricValue(view);
      assert.exists(fieldValueEl);
      assert.strictEqual(fieldValueEl.textContent, '0.20 s');
    });

    it('should show empty values when crux is enabled but there is no field data', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 100;
      renderElementIntoDOM(view);

      await view.updateComplete;

      const histogramLabels = getFieldHistogramLabels(view);
      assert.match(histogramLabels[0], /Good\s+\(≤2.50 s\)/);
      assert.match(histogramLabels[1], /Needs improvement\s+\(2.50 s-4.00 s\)/);
      assert.match(histogramLabels[2], /Poor\s+\(>4.00 s\)/);

      const histogramPercents = getFieldHistogramPercents(view);
      assert.deepEqual(histogramPercents, ['-', '-', '-']);

      const fieldValueEl = getFieldMetricValue(view);
      assert.exists(fieldValueEl);
      assert.strictEqual(fieldValueEl.textContent, '-');
    });
  });

  describe('local/field comparison', () => {
    it('should show message when values are similar', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 100;
      view.fieldValue = 200;
      view.histogram = createMockHistogram();
      renderElementIntoDOM(view);

      await view.updateComplete;

      const compareText = getCompareText(view);
      assert.exists(compareText);
      assert.strictEqual(compareText.innerText,
                         'Your local LCP value of 0.10 s is good, and is similar to your users’ experience');
    });

    it('should show message when local is better', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 100;
      view.fieldValue = 5000;
      view.histogram = createMockHistogram();
      renderElementIntoDOM(view);

      await view.updateComplete;

      const compareText = getCompareText(view);
      assert.exists(compareText);
      assert.strictEqual(
          compareText.innerText,
          'Your local LCP value of 0.10 s is good, but is significantly better than your users’ experience');
    });

    it('should show message when local is worse', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 5000;
      view.fieldValue = 100;
      view.histogram = createMockHistogram();
      renderElementIntoDOM(view);

      await view.updateComplete;

      const compareText = getCompareText(view);
      assert.exists(compareText);
      assert.strictEqual(
          compareText.innerText,
          'Your local LCP value of 5.00 s is poor, but is significantly worse than your users’ experience');
    });

    it('should always be similar if local and field are rated "good"', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 10;
      view.fieldValue = 2490;
      view.histogram = createMockHistogram();
      renderElementIntoDOM(view);

      await view.updateComplete;

      const compareText = getCompareText(view);
      assert.exists(compareText);
      assert.strictEqual(compareText.innerText,
                         'Your local LCP value of 0.01 s is good, and is similar to your users’ experience');
    });

    it('should show generic summary if field is missing', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 3000;
      renderElementIntoDOM(view);

      await view.updateComplete;

      const compareText = getCompareText(view);
      assert.exists(compareText);
      assert.strictEqual(compareText.innerText, 'Your local LCP value of 3.00 s needs improvement');
    });

    it('should suggest interaction if local INP is missing', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'INP';
      renderElementIntoDOM(view);

      await view.updateComplete;

      const compareText = getCompareText(view);
      assert.exists(compareText);
      assert.strictEqual(compareText.innerText, 'Interact with the page to measure INP');
    });
  });

  describe('detailed local/field comparison', () => {
    it('should show message when values are rated the same', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 100;
      view.fieldValue = 1000;
      view.histogram = createMockHistogram();
      renderElementIntoDOM(view);

      await view.updateComplete;

      const compareText = getDetailedCompareText(view);
      assert.exists(compareText);
      assert.strictEqual(
          compareText.textContent,
          'Your local LCP value of 0.10 s is good and is rated the same as 50% of real-user LCP experiences. Additionally, the field metrics 75th percentile LCP value of 1.00 s is good.',
      );
    });

    it('should show message when values are rated differently', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 100;
      view.fieldValue = 5000;
      view.histogram = createMockHistogram();
      renderElementIntoDOM(view);

      await view.updateComplete;

      const compareText = getDetailedCompareText(view);
      assert.exists(compareText);
      assert.strictEqual(
          compareText.textContent,
          'Your local LCP value of 0.10 s is good and is rated the same as 50% of real-user LCP experiences. However, the field metrics 75th percentile LCP value of 5.00 s is poor.',
      );
    });

    it('should show generic summary if field is missing', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 3000;
      renderElementIntoDOM(view);

      await view.updateComplete;

      const compareText = getDetailedCompareText(view);
      assert.exists(compareText);
      assert.strictEqual(compareText.textContent, 'Your local LCP value of 3.00 s needs improvement');
    });

    it('should suggest interaction if local INP is missing', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'INP';
      renderElementIntoDOM(view);

      await view.updateComplete;

      const compareText = getDetailedCompareText(view);
      assert.exists(compareText);
      assert.strictEqual(compareText.textContent, 'Interact with the page to measure INP');
    });
  });

  describe('environment recommendations', () => {
    it('should show nothing if field is missing', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 5000;

      renderElementIntoDOM(view);
      await view.updateComplete;

      const recs = getEnvironmentRecs(view);
      assert.lengthOf(recs, 0);
    });

    it('should show nothing if local/field are similar', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 5000;
      view.fieldValue = 5500;
      view.histogram = createMockHistogram();

      renderElementIntoDOM(view);
      await view.updateComplete;

      const recs = getEnvironmentRecs(view);
      assert.lengthOf(recs, 0);
    });

    it('should show LCP recs', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 50;
      view.fieldValue = 5500;
      view.histogram = createMockHistogram();

      renderElementIntoDOM(view);
      await view.updateComplete;

      const recs = getEnvironmentRecs(view);
      assert.deepEqual(recs, [
        'Real users may experience longer page loads due to slower network conditions. Increasing network throttling will simulate slower network conditions.',
        'Screen size can influence what the LCP element is. Ensure you are testing common viewport sizes.',
        'The LCP element can vary between page loads if content is dynamic',
      ]);
    });

    it('should hide LCP throttling rec if local is bigger', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'LCP';
      view.localValue = 5000;
      view.fieldValue = 50;
      view.histogram = createMockHistogram();

      renderElementIntoDOM(view);
      await view.updateComplete;

      const recs = getEnvironmentRecs(view);
      assert.deepEqual(recs, [
        'Screen size can influence what the LCP element is. Ensure you are testing common viewport sizes.',
        'The LCP element can vary between page loads if content is dynamic',
      ]);
    });

    it('should show CLS recs', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'CLS';
      view.localValue = 0;
      view.fieldValue = 0.2;
      view.histogram = createMockHistogram();

      renderElementIntoDOM(view);
      await view.updateComplete;

      const recs = getEnvironmentRecs(view);
      assert.deepEqual(recs, [
        'Screen size can influence what layout shifts happen. Ensure you are testing common viewport sizes.',
        'How a user interacts with the page can influence layout shifts. Ensure you are testing common interactions like scrolling the page.',
        'Dynamic content can influence what layout shifts happen',
      ]);
    });

    it('should show INP recs', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'INP';
      view.localValue = 100;
      view.fieldValue = 500;
      view.histogram = createMockHistogram();

      renderElementIntoDOM(view);
      await view.updateComplete;

      const recs = getEnvironmentRecs(view);
      assert.deepEqual(recs, [
        'Real users may experience longer interactions due to slower CPU speeds. Increasing CPU throttling will simulate a slower device.',
        'How a user interacts with the page influences interaction delays. Ensure you are testing common interactions.',
      ]);
    });

    it('should hide INP throttling rec if local is bigger', async () => {
      const view = new Components.MetricCard.MetricCard();
      view.metric = 'INP';
      view.localValue = 500;
      view.fieldValue = 100;
      view.histogram = createMockHistogram();

      renderElementIntoDOM(view);
      await view.updateComplete;

      const recs = getEnvironmentRecs(view);
      assert.deepEqual(recs, [
        'How a user interacts with the page influences interaction delays. Ensure you are testing common interactions.',
      ]);
    });
  });

  it('includes the tooltip content in the accessible name of the metric values section', async () => {
    const view = new Components.MetricCard.MetricCard();
    view.metric = 'LCP';
    view.localValue = 100;
    view.fieldValue = 5000;
    view.histogram = createMockHistogram();
    view.subparts = [
      ['TTFB', 50 as Trace.Types.Timing.Milli, 40 as Trace.Types.Timing.Milli],
    ];

    renderElementIntoDOM(view);
    await view.updateComplete;

    const valuesSection = view.contentElement.querySelector<HTMLElement>('.metric-values-section');
    const tooltip = view.contentElement.querySelector<HTMLElement>('devtools-tooltip#tooltip');
    assert.exists(valuesSection);
    assert.exists(tooltip);
    assert.strictEqual(valuesSection.getAttribute('role'), 'group');
    assert.strictEqual(valuesSection.getAttribute('aria-labelledby'), `${valuesSection.id} tooltip`);
    assert.strictEqual(valuesSection.getAttribute('aria-details'), 'tooltip');
    assert.isFalse(valuesSection.hasAttribute('aria-describedby'));
    assert.isFalse(tooltip.hasAttribute('aria-label'));

    const rows = Array.from(tooltip.querySelectorAll('[role="row"]'));
    assert.isNotEmpty(rows);
    for (const row of rows) {
      for (const child of Array.from(row.children)) {
        assert.include(['columnheader', 'cell'], child.getAttribute('role'));
      }
    }
  });
});
