// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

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

  async function setupBreadcrumbButton() {
    const calculator = new PerfUI.TimelineOverviewCalculator.TimelineOverviewCalculator();
    calculator.setDisplayWidth(500);
    calculator.setBounds(Milli(0), Milli(200));

    const overviewGrid = new PerfUI.OverviewGrid.OverviewGrid('timeline', calculator);
    overviewGrid.element.style.position = 'relative';
    overviewGrid.element.style.width = '100%';
    overviewGrid.element.style.height = '100%';

    const breadcrumbContainer = overviewGrid.enableCreateBreadcrumbsButton();
    renderElementIntoDOM(overviewGrid.element, {includeCommonStyles: true, width: 500, height: 80});
    overviewGrid.setWindowRatio(0.2, 0.8);
    overviewGrid.element.dispatchEvent(new MouseEvent('mouseover', {bubbles: true}));
    await raf();
    for (const animation of breadcrumbContainer.getAnimations()) {
      animation.finish();
    }

    const onBreadcrumbAdded = sinon.stub();
    const onWindowChanged = sinon.stub();
    overviewGrid.addEventListener(PerfUI.OverviewGrid.Events.BREADCRUMB_ADDED, onBreadcrumbAdded);
    overviewGrid.addEventListener(PerfUI.OverviewGrid.Events.WINDOW_CHANGED_WITH_POSITION, onWindowChanged);

    const button = overviewGrid.element.querySelector<HTMLElement>('.create-breadcrumb-button');
    assert.exists(button);
    const rect = button.getBoundingClientRect();
    assert.isAbove(rect.width, 0);
    assert.isAbove(rect.height, 0);
    return {
      button,
      rect,
      centerX: rect.left + rect.width / 2,
      centerY: rect.top + rect.height / 2,
      onBreadcrumbAdded,
      onWindowChanged,
    };
  }

  it('suppresses breadcrumb click and updates selection on horizontal drag off the button', async () => {
    const {button, rect, centerX, centerY, onBreadcrumbAdded, onWindowChanged} = await setupBreadcrumbButton();

    button.dispatchEvent(
        new PointerEvent('pointerdown', {bubbles: true, button: 0, buttons: 1, clientX: centerX, clientY: centerY}));
    document.dispatchEvent(
        new PointerEvent('pointermove', {bubbles: true, buttons: 1, clientX: rect.left - 50, clientY: centerY}));
    button.dispatchEvent(
        new PointerEvent('pointerup', {bubbles: true, button: 0, clientX: rect.left - 50, clientY: centerY}));
    button.dispatchEvent(new MouseEvent('click', {bubbles: true}));

    sinon.assert.calledOnce(onWindowChanged);
    sinon.assert.notCalled(onBreadcrumbAdded);
  });

  it('suppresses breadcrumb click and updates selection on horizontal drag within the button', async () => {
    const {button, centerX, centerY, onBreadcrumbAdded, onWindowChanged} = await setupBreadcrumbButton();

    button.dispatchEvent(new PointerEvent(
        'pointerdown', {bubbles: true, button: 0, buttons: 1, clientX: centerX - 4, clientY: centerY}));
    document.dispatchEvent(
        new PointerEvent('pointermove', {bubbles: true, buttons: 1, clientX: centerX + 4, clientY: centerY}));
    button.dispatchEvent(
        new PointerEvent('pointerup', {bubbles: true, button: 0, clientX: centerX + 4, clientY: centerY}));
    button.dispatchEvent(new MouseEvent('click', {bubbles: true}));

    sinon.assert.calledOnce(onWindowChanged);
    sinon.assert.notCalled(onBreadcrumbAdded);
  });

  it('suppresses breadcrumb click without changing selection on vertical drag off the button', async () => {
    const {button, rect, centerX, centerY, onBreadcrumbAdded, onWindowChanged} = await setupBreadcrumbButton();

    button.dispatchEvent(
        new PointerEvent('pointerdown', {bubbles: true, button: 0, buttons: 1, clientX: centerX, clientY: centerY}));
    document.dispatchEvent(
        new PointerEvent('pointermove', {bubbles: true, buttons: 1, clientX: centerX, clientY: rect.bottom + 20}));
    button.dispatchEvent(
        new PointerEvent('pointerup', {bubbles: true, button: 0, clientX: centerX, clientY: rect.bottom + 20}));
    button.dispatchEvent(new MouseEvent('click', {bubbles: true}));

    sinon.assert.notCalled(onWindowChanged);
    sinon.assert.notCalled(onBreadcrumbAdded);
  });

  it('creates a breadcrumb on a normal click inside the button', async () => {
    const {button, centerX, centerY, onBreadcrumbAdded} = await setupBreadcrumbButton();

    button.dispatchEvent(
        new PointerEvent('pointerdown', {bubbles: true, button: 0, buttons: 1, clientX: centerX, clientY: centerY}));
    button.dispatchEvent(new PointerEvent('pointerup', {bubbles: true, button: 0, clientX: centerX, clientY: centerY}));
    button.dispatchEvent(new MouseEvent('click', {bubbles: true}));

    sinon.assert.calledOnce(onBreadcrumbAdded);
  });

  it('creates a breadcrumb on a subsequent normal click after dragging off without a trailing click', async () => {
    const {button, rect, centerX, centerY, onBreadcrumbAdded} = await setupBreadcrumbButton();

    // Drag off the button without a trailing synthesized click.
    button.dispatchEvent(
        new PointerEvent('pointerdown', {bubbles: true, button: 0, buttons: 1, clientX: centerX, clientY: centerY}));
    document.dispatchEvent(
        new PointerEvent('pointermove', {bubbles: true, buttons: 1, clientX: rect.left - 50, clientY: centerY}));
    button.dispatchEvent(
        new PointerEvent('pointerup', {bubbles: true, button: 0, clientX: rect.left - 50, clientY: centerY}));
    sinon.assert.notCalled(onBreadcrumbAdded);

    // Re-read the button rect because the horizontal drag moved the selection window and button.
    const updatedRect = button.getBoundingClientRect();
    const updatedCenterX = updatedRect.left + updatedRect.width / 2;
    const updatedCenterY = updatedRect.top + updatedRect.height / 2;

    // A subsequent normal click should reset the suppression flag and add a breadcrumb.
    button.dispatchEvent(new PointerEvent(
        'pointerdown', {bubbles: true, button: 0, buttons: 1, clientX: updatedCenterX, clientY: updatedCenterY}));
    button.dispatchEvent(
        new PointerEvent('pointerup', {bubbles: true, button: 0, clientX: updatedCenterX, clientY: updatedCenterY}));
    button.dispatchEvent(new MouseEvent('click', {bubbles: true}));

    sinon.assert.calledOnce(onBreadcrumbAdded);
  });

  it('creates a breadcrumb on a subsequent click after suppressing a drag click', async () => {
    const {button, rect, centerX, centerY, onBreadcrumbAdded} = await setupBreadcrumbButton();

    // Drag off the button with a trailing synthesized click, which should be suppressed and clear the flag.
    button.dispatchEvent(
        new PointerEvent('pointerdown', {bubbles: true, button: 0, buttons: 1, clientX: centerX, clientY: centerY}));
    document.dispatchEvent(
        new PointerEvent('pointermove', {bubbles: true, buttons: 1, clientX: rect.left - 50, clientY: centerY}));
    button.dispatchEvent(
        new PointerEvent('pointerup', {bubbles: true, button: 0, clientX: rect.left - 50, clientY: centerY}));
    button.dispatchEvent(new MouseEvent('click', {bubbles: true}));
    sinon.assert.notCalled(onBreadcrumbAdded);

    // A direct click (e.g. keyboard activation without pointerdown) should now succeed.
    button.dispatchEvent(new MouseEvent('click', {bubbles: true}));

    sinon.assert.calledOnce(onBreadcrumbAdded);
  });
});
