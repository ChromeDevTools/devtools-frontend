// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as ComputedStyle from '../../models/computed_style/computed_style.js';
import {dispatchClickEvent, doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupActionRegistry, setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {getMatchedStyles} from '../../testing/StyleHelpers.js';
import * as Tooltips from '../../ui/components/tooltips/tooltips.js';
import * as ColorPicker from '../../ui/legacy/components/color_picker/color_picker.js';
import * as InlineEditor from '../../ui/legacy/components/inline_editor/inline_editor.js';

import * as Elements from './elements.js';

describe('ColorSwatchPopoverIcon', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let connection: MockCDPConnection;
  let helper: InlineEditor.SwatchPopoverHelper.SwatchPopoverHelper;
  setupActionRegistry();
  beforeEach(() => {
    connection = new MockCDPConnection();
    Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding.instance();
    helper = new InlineEditor.SwatchPopoverHelper.SwatchPopoverHelper();
  });
  afterEach(() => {
    helper.hide(true);
  });

  async function createTreeElement(color: string) {
    const property =
        new SDK.CSSProperty.CSSProperty(sinon.createStubInstance(SDK.CSSStyleDeclaration.CSSStyleDeclaration), 0,
                                        'color', color, true, false, true, false, '', undefined, []);
    return new Elements.StylePropertyTreeElement.StylePropertyTreeElement({
      stylesContainer:
          new Elements.StylesSidebarPane.StylesSidebarPane(new ComputedStyle.ComputedStyleModel.ComputedStyleModel()),
      section: Object.assign(sinon.createStubInstance(Elements.StylePropertiesSection.StylePropertiesSection),
                             {sectionTooltipIdFactory: new Tooltips.Tooltip.IdFactory()}),
      matchedStyles: await getMatchedStyles({connection}),
      property,
      isShorthand: false,
      inherited: false,
      overloaded: false,
      newProperty: true,
    });
  }

  function createRenderedSwatch(color: string) {
    const swatch = new InlineEditor.ColorSwatch.ColorSwatch();
    renderElementIntoDOM(swatch, {allowMultipleChildren: true});
    swatch.renderColor(Common.Color.parse(color)!);
    const inner = swatch.shadowRoot!.querySelector('.color-swatch-inner');
    assert.instanceOf(inner, HTMLElement);
    return {swatch, inner};
  }

  /**
   * Simulates a user click (`mousedown`, default focus move, then `click`).
   * Synthetic `mousedown` events do not move focus on their own, so we focus
   * the swatch manually unless a listener called `preventDefault()`.
   */
  function simulateMouseClick(swatch: InlineEditor.ColorSwatch.ColorSwatch, inner: HTMLElement): MouseEvent {
    const mouseDownEvent = new MouseEvent('mousedown', {bubbles: true, cancelable: true, composed: true});
    inner.dispatchEvent(mouseDownEvent);
    if (!mouseDownEvent.defaultPrevented) {
      swatch.focus();
    }
    dispatchClickEvent(inner, {bubbles: true, composed: true});
    return mouseDownEvent;
  }

  it('correctly reports changed colors with custom property color names', async () => {
    const treeElement = await createTreeElement('red');
    const swatch = new InlineEditor.ColorSwatch.ColorSwatch();
    swatch.setColor(Common.Color.parse('red')!);
    const showPopoverStub = sinon.stub(helper, 'show');
    const icon = new Elements.ColorSwatchPopoverIcon.ColorSwatchPopoverIcon(treeElement, helper, swatch);
    const iconColorChanged = sinon.stub<[Common.EventTarget.EventTargetEvent<
        Common.Color.Color, Elements.ColorSwatchPopoverIcon.ColorSwatchPopoverIconEventTypes>]>();
    icon.addEventListener(Elements.ColorSwatchPopoverIcon.ColorSwatchPopoverIconEvents.COLOR_CHANGED, iconColorChanged);
    icon.showPopover();
    sinon.assert.calledOnce(showPopoverStub);
    const spectrum = showPopoverStub.args[0][0];
    assert.instanceOf(spectrum, ColorPicker.Spectrum.Spectrum);
    sinon.stub(spectrum, 'colorName').returns('--yellow');
    spectrum.element.dispatchEvent(new ColorPicker.Spectrum.ColorChangedEvent('yellow'));
    sinon.assert.calledOnce(iconColorChanged);
    assert.strictEqual(iconColorChanged.args[0][0].data.asString(), '#ffff00');
    assert.strictEqual(iconColorChanged.args[0][0].data.getAuthoredText(), 'var(--yellow)');
  });

  it('closes the color picker on a single click on the same swatch', async () => {
    const treeElement = await createTreeElement('red');
    const {swatch, inner} = createRenderedSwatch('red');
    new Elements.ColorSwatchPopoverIcon.ColorSwatchPopoverIcon(treeElement, helper, swatch);

    // First click opens the color picker.
    simulateMouseClick(swatch, inner);
    assert.isTrue(helper.isShowing());

    // Second click on the same swatch prevents mousedown focus steal and closes the color picker.
    const secondMouseDown = simulateMouseClick(swatch, inner);
    assert.isTrue(secondMouseDown.defaultPrevented);
    assert.isFalse(helper.isShowing());

    // After closing, mousedown on the swatch is no longer prevented.
    const afterCloseMouseDown = new MouseEvent('mousedown', {bubbles: true, cancelable: true, composed: true});
    inner.dispatchEvent(afterCloseMouseDown);
    assert.isFalse(afterCloseMouseDown.defaultPrevented);
  });

  it('switches to another color swatch on a single click', async () => {
    const treeElement1 = await createTreeElement('red');
    const treeElement2 = await createTreeElement('blue');
    const {swatch: swatch1, inner: inner1} = createRenderedSwatch('red');
    const {swatch: swatch2, inner: inner2} = createRenderedSwatch('blue');
    new Elements.ColorSwatchPopoverIcon.ColorSwatchPopoverIcon(treeElement1, helper, swatch1);
    new Elements.ColorSwatchPopoverIcon.ColorSwatchPopoverIcon(treeElement2, helper, swatch2);
    const showSpy = sinon.spy(helper, 'show');

    // Open popover for swatch1.
    simulateMouseClick(swatch1, inner1);
    assert.isTrue(helper.isShowing());

    // Clicking swatch2 should not prevent default on mousedown, allowing
    // focusout to close swatch1 and click to open swatch2.
    const swatch2MouseDown = simulateMouseClick(swatch2, inner2);
    assert.isFalse(swatch2MouseDown.defaultPrevented);
    sinon.assert.calledTwice(showSpy);
    assert.strictEqual(showSpy.secondCall.args[1], swatch2);
    assert.isTrue(helper.isShowing());
  });

  it('refreshes contrast info each time the color picker opens', async () => {
    const treeElement = await createTreeElement('black');
    const cssModel = sinon.createStubInstance(SDK.CSSModel.CSSModel);
    const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    node.id = 1 as Protocol.DOM.NodeId;
    sinon.stub(treeElement.stylesContainer(), 'cssModel').returns(cssModel);
    sinon.stub(treeElement.stylesContainer(), 'node').returns(node);

    const staleRequest = Promise.withResolvers<SDK.CSSModel.ContrastInfo|null>();
    cssModel.getBackgroundColors.onFirstCall().returns(staleRequest.promise);
    cssModel.getBackgroundColors.onSecondCall().resolves({
      backgroundColors: ['rgb(0, 0, 0)'],
      computedFontSize: '24px',
      computedFontWeight: '400',
    });
    cssModel.getBackgroundColors.onThirdCall().resolves({
      backgroundColors: ['rgb(255, 255, 255)'],
      computedFontSize: '24px',
      computedFontWeight: '400',
    });

    const {swatch, inner} = createRenderedSwatch('black');
    new Elements.ColorSwatchPopoverIcon.ColorSwatchPopoverIcon(treeElement, helper, swatch);
    const showSpy = sinon.spy(helper, 'show');
    const updateSpy = sinon.spy(ColorPicker.ContrastInfo.ContrastInfo.prototype, 'update');

    // Open and close before the first request settles; show no unavailable message while loading
    // and ignore its late result once reopened.
    simulateMouseClick(swatch, inner);
    await doubleRaf();
    assert.isNull(showSpy.firstCall.args[0].contentElement.querySelector('.no-contrast-info-available'));
    helper.hide(true);

    // Second open sees a black background (contrast ratio 1 against black text).
    simulateMouseClick(swatch, inner);
    staleRequest.resolve({
      backgroundColors: ['rgb(255, 255, 255)'],
      computedFontSize: '24px',
      computedFontWeight: '400',
    });
    await doubleRaf();
    const reopenedSpectrum = showSpy.secondCall.args[0];
    assert.instanceOf(reopenedSpectrum, ColorPicker.Spectrum.Spectrum);
    assert.strictEqual(
        reopenedSpectrum.contentElement.querySelector('.contrast-details-value span')?.textContent?.trim(),
        '1',
    );
    sinon.assert.calledOnce(updateSpy);
    helper.hide(true);

    // Third open fetches fresh contrast info after the background changes to white (ratio 21).
    simulateMouseClick(swatch, inner);
    await doubleRaf();
    const latestSpectrum = showSpy.thirdCall.args[0];
    assert.instanceOf(latestSpectrum, ColorPicker.Spectrum.Spectrum);
    assert.strictEqual(
        latestSpectrum.contentElement.querySelector('.contrast-details-value span')?.textContent?.trim(),
        '21',
    );
    sinon.assert.calledTwice(updateSpy);
    sinon.assert.calledThrice(cssModel.getBackgroundColors);
  });

  it('marks contrast info unavailable when getBackgroundColors rejects or is unstubbed', async () => {
    const treeElement = await createTreeElement('black');
    const cssModel = sinon.createStubInstance(SDK.CSSModel.CSSModel);
    const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    node.id = 1 as Protocol.DOM.NodeId;
    sinon.stub(treeElement.stylesContainer(), 'cssModel').returns(cssModel);
    sinon.stub(treeElement.stylesContainer(), 'node').returns(node);

    const {swatch, inner} = createRenderedSwatch('black');
    new Elements.ColorSwatchPopoverIcon.ColorSwatchPopoverIcon(treeElement, helper, swatch);
    const showSpy = sinon.spy(helper, 'show');

    // Unstubbed getBackgroundColors() returns undefined and must not throw in showPopover().
    simulateMouseClick(swatch, inner);
    assert.isTrue(helper.isShowing());
    await doubleRaf();
    assert.isNotNull(showSpy.firstCall.args[0].contentElement.querySelector('.no-contrast-info-available'));
    helper.hide(true);

    // Rejecting getBackgroundColors() transitions out of loading to unavailable without an unhandled rejection.
    cssModel.getBackgroundColors.rejects(new Error('failed'));
    simulateMouseClick(swatch, inner);
    assert.isTrue(helper.isShowing());
    await doubleRaf();
    assert.isNotNull(showSpy.secondCall.args[0].contentElement.querySelector('.no-contrast-info-available'));
    helper.hide(true);
  });
});
