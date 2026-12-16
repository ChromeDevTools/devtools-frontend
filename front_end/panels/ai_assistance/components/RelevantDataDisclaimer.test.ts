// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import {
  assertScreenshot,
  querySelectorErrorOnMissing,
  raf,
  renderElementIntoDOM,
} from '../../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import * as Tooltips from '../../../ui/components/tooltips/tooltips.js';
import * as UI from '../../../ui/legacy/legacy.js';
import * as Lit from '../../../ui/lit/lit.js';
import * as AiAssistance from '../ai_assistance.js';

describe('RelevantDataDisclaimer', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  function renderDisclaimer(options: {includeCommonStyles?: boolean, width?: number, height?: number} = {}):
      HTMLElement {
    const target = document.createElement('div');
    renderElementIntoDOM(target, options);
    Lit.render(AiAssistance.RelevantDataDisclaimer.renderRelevantDataDisclaimer('test-tooltip', 'Disclaimer text'),
               target);
    return target;
  }

  it('renders "Relevant data" as a link followed by the rest of the sentence', () => {
    const target = renderDisclaimer();

    assert.strictEqual(target.innerText.replace(/\s+/g, ' '), 'Relevant data is sent to Google');
    const link = querySelectorErrorOnMissing(target, 'button.link');
    assert.strictEqual(link.innerText, 'Relevant data');
    assert.strictEqual(link.getAttribute('aria-details'), 'test-tooltip');
  });

  it('opens the AI settings when "Relevant data" is clicked', () => {
    const showView = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
    const target = renderDisclaimer();

    querySelectorErrorOnMissing(target, 'button.link').click();

    sinon.assert.calledOnceWithExactly(showView, 'chrome-ai');
  });

  it('shows the disclaimer text and a settings link in the tooltip', () => {
    const showView = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
    const target = renderDisclaimer();

    const tooltip = querySelectorErrorOnMissing(target, 'devtools-tooltip#test-tooltip');
    assert.include(tooltip.textContent, 'Disclaimer text');
    const link = querySelectorErrorOnMissing(tooltip, '.tooltip-link');
    assert.strictEqual(link.textContent?.trim(), 'Learn about AI in DevTools');

    link.click();
    sinon.assert.calledOnceWithExactly(showView, 'chrome-ai');
  });

  it('renders the disclaimer screenshot', async () => {
    renderDisclaimer({includeCommonStyles: true, width: 420, height: 60});
    await assertScreenshot('ai_assistance/relevant_data_disclaimer.png');
  });

  it('renders the focus ring when the disclaimer link has focus-visible', async () => {
    const target = document.createElement('div');
    Lit.render(AiAssistance.RelevantDataDisclaimer.renderRelevantDataDisclaimer('test-tooltip', 'Disclaimer text'),
               target);
    const tooltip = querySelectorErrorOnMissing(target, 'devtools-tooltip#test-tooltip');
    assert.instanceOf(tooltip, Tooltips.Tooltip.Tooltip);
    tooltip.useHotkey = true;
    renderElementIntoDOM(target, {includeCommonStyles: true, width: 420, height: 60});

    const link = querySelectorErrorOnMissing(target, 'button.link');
    (link as HTMLElement & {focus: (opts?: {focusVisible?: boolean}) => void}).focus({focusVisible: true});
    await raf();
    assert.isTrue(link.matches(':focus-visible'));
    await assertScreenshot('ai_assistance/relevant_data_disclaimer_focused.png');
  });

  it('applies expected styles to the link and rich tooltip content', () => {
    const target = renderDisclaimer({includeCommonStyles: true});
    const link = querySelectorErrorOnMissing(target, 'button.link');
    const tooltipContainer = querySelectorErrorOnMissing(target, '.info-tooltip-container');
    const tooltipLink = querySelectorErrorOnMissing(target, '.tooltip-link');

    assert.strictEqual(getComputedStyle(link).textDecorationLine, 'underline');
    assert.strictEqual(getComputedStyle(link).cursor, 'pointer');
    assert.strictEqual(getComputedStyle(link).borderTopStyle, 'none');
    assert.strictEqual(getComputedStyle(link).backgroundColor, 'rgba(0, 0, 0, 0)');
    assert.notStrictEqual(getComputedStyle(tooltipContainer).maxWidth, 'none');
    assert.strictEqual(getComputedStyle(tooltipContainer).paddingTop, '6px');
    assert.strictEqual(getComputedStyle(tooltipContainer).paddingRight, '8px');
    assert.strictEqual(getComputedStyle(tooltipLink).display, 'block');
    assert.strictEqual(getComputedStyle(tooltipLink).marginTop, '6px');
  });
});
