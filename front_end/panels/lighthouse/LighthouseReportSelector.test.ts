// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import type * as LighthouseModel from '../../models/lighthouse/lighthouse.js';
import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {render} from '../../ui/lit/lit.js';

import type * as LighthouseModule from './lighthouse.js';

function createReport(finalDisplayedUrl: string): LighthouseModel.ReporterTypes.ReportJSON {
  const report: Partial<LighthouseModel.ReporterTypes.ReportJSON> = {
    finalDisplayedUrl,
    fetchTime: '2026-01-01T00:00:00.000Z',
  };
  return report as LighthouseModel.ReporterTypes.ReportJSON;
}

describe('LighthouseReportSelector', () => {
  setupLocaleHooks();
  let lighthouse: typeof LighthouseModule;

  beforeEach(async () => {
    lighthouse = await import('./lighthouse.js');
  });

  function createItem(finalDisplayedUrl = 'https://example.com/') {
    const report = createReport(finalDisplayedUrl);
    const renderReport = sinon.stub();
    const showLanding = sinon.stub();
    const item = new lighthouse.LighthouseReportSelector.Item(report, renderReport, showLanding);
    return {item, report, renderReport, showLanding};
  }

  describe('Item', () => {
    it('uses the time and the domain of the report as its label', () => {
      const {item} = createItem('https://example.com/page');

      assert.match(item.label, / - example\.com$/);
    });

    it('gives every item a different id', () => {
      assert.notStrictEqual(createItem().item.id, createItem().item.id);
    });
  });

  describe('ReportSelector', () => {
    function createSelector(renderNewLighthouseView = sinon.stub()) {
      let lastInput!: LighthouseModule.LighthouseReportSelector.ReportSelectorInput;
      const view = {
        get input(): LighthouseModule.LighthouseReportSelector.ReportSelectorInput {
          return lastInput;
        },
      };
      const selector = new lighthouse.LighthouseReportSelector.ReportSelector(renderNewLighthouseView, input => {
        lastInput = input;
      });
      return {selector, view, renderNewLighthouseView};
    }

    it('prepends items in newest-first order and selects the prepended item', () => {
      const {selector, view} = createSelector();
      const first = createItem('https://first.example/');
      const second = createItem('https://second.example/');

      selector.prepend(first.item);
      selector.prepend(second.item);

      assert.isTrue(selector.hasItems());
      assert.deepEqual(view.input.items.map(i => i.id), [second.item.id, first.item.id]);
      assert.strictEqual(view.input.selectedId, second.item.id);
      sinon.assert.calledOnce(first.renderReport);
      sinon.assert.calledOnce(second.renderReport);
    });

    it('invokes item.select or renderNewLighthouseView via onSelect', () => {
      const {selector, view, renderNewLighthouseView} = createSelector();
      const {item, renderReport} = createItem();
      selector.prepend(item);
      renderReport.resetHistory();

      view.input.onSelect(null);
      assert.isNull(view.input.selectedId);
      sinon.assert.calledOnce(renderNewLighthouseView);

      view.input.onSelect(item.id);
      assert.strictEqual(view.input.selectedId, item.id);
      sinon.assert.calledOnce(renderReport);
    });

    it('selects new report without invoking renderNewLighthouseView', () => {
      const {selector, view, renderNewLighthouseView} = createSelector();
      selector.prepend(createItem().item);

      selector.selectNewReport();

      assert.isNull(view.input.selectedId);
      sinon.assert.notCalled(renderNewLighthouseView);
    });

    it('selects a matching report via selectReport', () => {
      const {selector, view} = createSelector();
      const first = createItem();
      selector.prepend(first.item);
      selector.prepend(createItem().item);
      first.renderReport.resetHistory();

      selector.selectReport(first.report);

      assert.strictEqual(view.input.selectedId, first.item.id);
      sinon.assert.calledOnce(first.renderReport);
    });

    it('clears all items without invoking per-item landing callbacks in a loop on clearAll', () => {
      const {selector, view} = createSelector();
      const first = createItem();
      const second = createItem();
      selector.prepend(first.item);
      selector.prepend(second.item);

      selector.clearAll();

      assert.isFalse(selector.hasItems());
      assert.isEmpty(view.input.items);
      assert.isNull(view.input.selectedId);
      sinon.assert.notCalled(first.showLanding);
      sinon.assert.notCalled(second.showLanding);
    });
  });

  describe('renderReportSelector', () => {
    function renderSelector(input: LighthouseModule.LighthouseReportSelector.ReportSelectorInput): HTMLSelectElement {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      render(lighthouse.LighthouseReportSelector.renderReportSelector(input), target);
      const select = target.querySelector('select');
      assert.isOk(select);
      return select;
    }

    it('renders a disabled select with only the new report when there are no reports', () => {
      const select = renderSelector({items: [], selectedId: null, onSelect: sinon.stub()});

      assert.isTrue(select.disabled);
      assert.strictEqual(select.getAttribute('aria-label'), 'Reports');
      assert.deepEqual([...select.options].map(option => option.textContent), ['(new report)']);
      assert.isTrue(select.options[0].selected);
    });

    it('renders the reports before the new report and selects the selected report', () => {
      const select = renderSelector({
        items: [{id: 3, label: 'Newer report'}, {id: 2, label: 'Older report'}],
        selectedId: 2,
        onSelect: sinon.stub(),
      });

      assert.isFalse(select.disabled);
      assert.deepEqual([...select.options].map(option => option.textContent),
                       ['Newer report', 'Older report', '(new report)']);
      assert.strictEqual(select.value, '2');
    });

    it('calls onSelect with the id of the selected report, or null for the new report', () => {
      const onSelect = sinon.stub();
      const select = renderSelector({items: [{id: 5, label: 'Report'}], selectedId: null, onSelect});

      select.value = '5';
      select.dispatchEvent(new Event('change'));
      select.value = '';
      select.dispatchEvent(new Event('change'));

      assert.deepEqual(onSelect.args, [[5], [null]]);
    });
  });
});
