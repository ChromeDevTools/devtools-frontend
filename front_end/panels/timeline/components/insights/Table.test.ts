// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import type * as Trace from '../../../../models/trace/trace.js';
import {assertScreenshot, dispatchClickEvent, renderElementIntoDOM} from '../../../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';
import * as Lit from '../../../../ui/lit/lit.js';

import * as Insights from './insights.js';

const {BaseInsightComponent} = Insights.BaseInsightComponent;
const {createLimitedRows, Table} = Insights.Table;

class TestInsightComponent extends BaseInsightComponent<Trace.Insights.Types.InsightModel> {
  override internalName = 'test-insight';

  override renderContent(): Lit.LitTemplate {
    return Lit.nothing;
  }
}

describe('Table', () => {
  setupLocaleHooks();

  it('renders rows and nested subRows with interactive selection', async () => {
    const insight = new TestInsightComponent();

    const table = new Table();
    table.data = {
      insight,
      headers: ['Subpart', 'Duration'],
      rows: [
        {
          values: ['TTFB', '42 ms'],
          overlays: [],
        },
        {
          values: ['Load delay', '149 ms'],
          overlays: [],
          subRows: [
            {
              values: ['styles/main.css', '64 ms'],
              overlays: [],
              subRows: [
                {
                  values: ['fonts/inter.woff2', '85 ms'],
                  overlays: [],
                },
              ],
            },
          ],
        },
        {
          values: ['Render delay', '120 ms'],
          overlays: [],
        },
      ],
    };

    renderElementIntoDOM(table, {
      includeCommonStyles: true,
      width: 300,
      height: 180,
    });
    await table.updateComplete;

    const shadowRoot = table.element.shadowRoot;
    assert.isNotNull(shadowRoot);
    const bodyRows = shadowRoot.querySelectorAll('tbody tr');
    assert.lengthOf(bodyRows, 5);

    dispatchClickEvent(bodyRows[1], {bubbles: true});
    assert.isTrue(bodyRows[1].classList.contains('selected'));

    await assertScreenshot('timeline/insights_table.png');
  });
});

describe('rowLimitAggregate', () => {
  const aggregator: Insights.Table.RowLimitAggregator<number> = {
    mapToRow: num => ({values: [num]}),
    createAggregatedTableRow: others => ({values: [`${others.length} others`]}),
  };

  it('handles empty array', () => {
    const rows = createLimitedRows([], aggregator);
    assert.deepEqual(rows, []);
  });

  it('respects limit 0', () => {
    const rows = createLimitedRows([1, 2], aggregator, 0);
    assert.deepEqual(rows, []);
  });

  it('respects limit 1', () => {
    const rows = createLimitedRows([1, 2, 3], aggregator, 1);
    assert.deepEqual(rows, [
      {values: ['3 others']},
    ]);
  });

  it('correctly limits rows', () => {
    const rows = createLimitedRows([1, 2, 3, 4, 5], aggregator, 3);
    assert.deepEqual(rows, [
      {values: [1]},
      {values: [2]},
      {values: ['3 others']},
    ]);
  });

  it('does not aggregate if input shorter than the limit', () => {
    const rows = createLimitedRows([1, 2], aggregator, 3);
    assert.deepEqual(rows, [
      {values: [1]},
      {values: [2]},
    ]);
  });

  it('does not aggregate if input is exactly at the limit', () => {
    const rows = createLimitedRows([1, 2, 3], aggregator, 3);
    assert.deepEqual(rows, [
      {values: [1]},
      {values: [2]},
      {values: [3]},
    ]);
  });
});
