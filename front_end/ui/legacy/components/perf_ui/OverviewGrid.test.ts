// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {describe, it} from 'mocha';

import * as Trace from '../../../../models/trace/trace.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';

import * as PerfUI from './perf_ui.js';

const {Milli} = Trace.Types.Timing;

describe('OverviewGrid', () => {
  setupLocaleHooks();

  it('renders curtains, resizers, and breadcrumb button for a narrowed window', async () => {
    const calculator = new PerfUI.TimelineOverviewCalculator.TimelineOverviewCalculator();
    calculator.setDisplayWidth(500);
    calculator.setBounds(Milli(0), Milli(200));

    const overviewGrid = new PerfUI.OverviewGrid.OverviewGrid('timeline', calculator);
    overviewGrid.element.style.position = 'relative';
    overviewGrid.element.style.width = '100%';
    overviewGrid.element.style.height = '100%';
    overviewGrid.element.style.overflow = 'hidden';

    const breadcrumbContainer = overviewGrid.enableCreateBreadcrumbsButton();
    renderElementIntoDOM(overviewGrid.element, {includeCommonStyles: true, width: 500, height: 80});

    overviewGrid.updateDividers(calculator);
    overviewGrid.setWindowRatio(0.2, 0.8);
    overviewGrid.element.dispatchEvent(new MouseEvent('mouseover', {bubbles: true}));
    await raf();
    for (const animation of breadcrumbContainer.getAnimations()) {
      animation.finish();
    }
    await raf();

    await assertScreenshot('perf_ui/overview_grid.png');
  });
});
