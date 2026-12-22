// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {assertScreenshot, renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {createViewFunctionStub, type ViewFunctionStub} from '../../../testing/ViewFunctionHelpers.js';

import * as TimelineComponents from './components.js';

describe('TimelineSummary', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  async function setupWidget(): Promise<{
    widget: TimelineComponents.TimelineSummary.CategorySummary,
    view: ViewFunctionStub<typeof TimelineComponents.TimelineSummary.CategorySummary>,
  }> {
    const view = createViewFunctionStub(TimelineComponents.TimelineSummary.CategorySummary);
    const widget = new TimelineComponents.TimelineSummary.CategorySummary(undefined, view);
    await view.nextInput;
    return {widget, view};
  }

  it('correctly renders categories', async function() {
    const categories: TimelineComponents.TimelineSummary.CategoryData[] = [
      {title: 'System', value: 100, color: 'blue'},
      {title: 'Scripting', value: 5, color: 'red'},
      {title: 'Painting', value: 2, color: 'green'},
      {title: 'Loading', value: 1, color: 'white'},
      {title: 'Rendering', value: 0, color: 'black'},
    ];

    const {widget, view} = await setupWidget();
    widget.data = {
      rangeStart: 0,
      rangeEnd: 110,
      total: 110,
      categories,
    };
    await view.nextInput;

    assert.deepEqual(view.input.categories, categories);
    assert.deepEqual(view.input.total, 110);
    assert.deepEqual(view.input.rangeStart, 0);
    assert.deepEqual(view.input.rangeEnd, 110);
  });
  it('no categories should just render Total', async function() {
    const categories: TimelineComponents.TimelineSummary.CategoryData[] = [];

    const {widget, view} = await setupWidget();
    widget.data = {
      rangeStart: 0,
      rangeEnd: 110,
      total: 110,
      categories,
    };
    await view.nextInput;

    assert.deepEqual(view.input.categories, []);
    assert.deepEqual(view.input.total, 110);
    assert.deepEqual(view.input.rangeStart, 0);
    assert.deepEqual(view.input.rangeEnd, 110);
  });

  it('renders the range summary with categories', async function() {
    const widget = new TimelineComponents.TimelineSummary.CategorySummary();
    widget.data = {
      rangeStart: 0,
      rangeEnd: 110,
      total: 110,
      categories: [
        {title: 'Rendering', value: 50, color: '#b085f5'},
        {title: 'System', value: 35, color: '#cccccc'},
        {title: 'Scripting', value: 25, color: '#f0c000'},
      ],
    };
    renderElementIntoDOM(widget, {includeCommonStyles: true, width: 320, height: 180});
    await widget.updateComplete;

    await assertScreenshot('timeline/timeline_summary.png');
  });
});
