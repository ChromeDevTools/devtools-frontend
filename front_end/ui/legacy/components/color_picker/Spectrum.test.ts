// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../../core/common/common.js';
import * as SDK from '../../../../core/sdk/sdk.js';
import * as TextUtils from '../../../../core/text_utils/text_utils.js';
import {assertScreenshot, doubleRaf, raf, renderElementIntoDOM} from '../../../../testing/DOMHelpers.js';
import {createTarget} from '../../../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';
import * as UI from '../../legacy.js';

import * as ColorPicker from './color_picker.js';

const displayP3Color = Common.Color.parse('color(display-p3 1 1 1)') as Common.Color.Color;
const rgbColor = Common.Color.parse('rgb(255 0 0)') as Common.Color.Color;

describe('ColorPicker aka Spectrum', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  beforeEach(async () => {
    const forceNew = true;
    const actionRegistry = UI.ActionRegistry.ActionRegistry.instance({forceNew});
    UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew, actionRegistry});
  });

  describe('sRGB overlay', () => {
    it('should show sRGB overlay when the format supports display-p3 colors', () => {
      const spectrum = new ColorPicker.Spectrum.Spectrum();

      spectrum.color = displayP3Color;

      assert.isNotNull(spectrum.contentElement.querySelector('devtools-spectrum-srgb-overlay'));
    });

    it('should not show sRGB overlay when the format doesn\'t support display-p3 colors', () => {
      const spectrum = new ColorPicker.Spectrum.Spectrum();

      spectrum.color = rgbColor;

      assert.isNull(spectrum.contentElement.querySelector('devtools-spectrum-srgb-overlay'));
    });
  });

  it('uses appropriate stepping and clipping for keyboard/mousewheel interactions', () => {
    const spectrum = new ColorPicker.Spectrum.Spectrum();
    const textInputs = Array.from(
        spectrum.contentElement.querySelectorAll('.spectrum-text:not(.spectrum-text-hex) .spectrum-text-value'));
    assert.lengthOf(textInputs, 4);

    const increment = (element: Element) => element.dispatchEvent(new WheelEvent('wheel', {deltaX: -1}));
    const decrement = (element: Element) => element.dispatchEvent(new WheelEvent('wheel', {deltaX: 1}));

    spectrum.color = new Common.Color.ColorFunction(Common.Color.Format.XYZ, 0.5, 1, 0, 0.3);
    textInputs.forEach(increment);
    assert.strictEqual(spectrum.color.asString(), 'color(xyz 0.51 1 0.01 / 0.31)');
    textInputs.forEach(decrement);
    textInputs.forEach(decrement);
    assert.strictEqual(spectrum.color.asString(), 'color(xyz 0.49 0.98 0 / 0.29)');

    spectrum.color = new Common.Color.ColorFunction(Common.Color.Format.SRGB, 0.5, 1, 0, 0.3);
    textInputs.forEach(increment);
    assert.strictEqual(spectrum.color.asString(), 'color(srgb 0.51 1 0.01 / 0.31)');
    textInputs.forEach(decrement);
    textInputs.forEach(decrement);
    assert.strictEqual(spectrum.color.asString(), 'color(srgb 0.49 0.98 0 / 0.29)');

    spectrum.color = new Common.Color.Legacy([0.5, 1, 0, 0.3], Common.Color.Format.RGBA);
    assert.strictEqual(spectrum.color.asString(), 'rgb(128 255 0 / 30%)');
    textInputs.forEach(increment);
    assert.strictEqual(spectrum.color.asString(), 'rgb(129 255 1 / 31%)');
    textInputs.forEach(decrement);
    textInputs.forEach(decrement);
    assert.strictEqual(spectrum.color.asString(), 'rgb(127 253 0 / 29%)');
  });

  it('updates hue correctly for near-grayscale colors', () => {
    const spectrum = new ColorPicker.Spectrum.Spectrum();
    const colorElement = spectrum.contentElement.querySelector('.spectrum-color') as HTMLElement;
    assert.exists(colorElement);

    // Scenario 1: Input #3c3d3d only
    spectrum.color = Common.Color.parse('#3c3d3d') as Common.Color.Color;
    // Hue should be 0.5 (Cyan). getColorFromHsva returns rgb(0, 255, 255) for h=0.5, s=1, v=1.
    assert.strictEqual(colorElement.style.backgroundColor, 'rgb(0, 255, 255)');

    // Scenario 2: Input #3d3d3d only
    spectrum.color = Common.Color.parse('#3d3d3d') as Common.Color.Color;
    // #3d3d3d should not be powerless, so it updates to its own calculated hue (0).
    // Hue 0 corresponds to Red.
    assert.strictEqual(colorElement.style.backgroundColor, 'rgb(255, 0, 0)');

    // Scenario 3: First #3c3d3d and then #3d3d3d
    spectrum.color = Common.Color.parse('#3c3d3d') as Common.Color.Color;
    assert.strictEqual(colorElement.style.backgroundColor, 'rgb(0, 255, 255)');
    spectrum.color = Common.Color.parse('#3d3d3d') as Common.Color.Color;
    // Since it is not powerless, it should update and be Red.
    assert.strictEqual(colorElement.style.backgroundColor, 'rgb(255, 0, 0)');
  });

  it('positions the alpha slider at the left when alpha is 0 for display-p3 gamut formats', () => {
    const spectrum = new ColorPicker.Spectrum.Spectrum();
    spectrum.color = Common.Color.parse('rgb(0 0 0 / 0)') as Common.Color.Color;
    renderElementIntoDOM(spectrum);

    const alphaSlider = spectrum.contentElement.querySelector('.spectrum-alpha .spectrum-slider') as HTMLElement;
    assert.exists(alphaSlider);

    const alphaZeroLeft = parseFloat(alphaSlider.style.left);

    spectrum.color = Common.Color.parse('rgb(0 0 0 / 1)') as Common.Color.Color;
    const alphaOneLeft = parseFloat(alphaSlider.style.left);
    assert.isBelow(alphaZeroLeft, alphaOneLeft);

    for (const colorText of ['oklch(0 0 0 / 0)',
                             'lch(0 0 0 / 0)',
                             'lab(0 0 0 / 0)',
                             'oklab(0 0 0 / 0)',
                             'color(display-p3 0 0 0 / 0)',
    ]) {
      spectrum.color = Common.Color.parse(colorText) as Common.Color.Color;
      assert.strictEqual(parseFloat(alphaSlider.style.left), alphaZeroLeft,
                         `alpha slider should be at 0 for ${colorText}`);
    }

    spectrum.color = Common.Color.parse('oklch(0 0 0)') as Common.Color.Color;
    assert.strictEqual(parseFloat(alphaSlider.style.left), alphaOneLeft,
                       'alpha slider should be at 1 when alpha is omitted');
  });

  describe('screenshots', () => {
    async function finishAnimations(root: Element): Promise<void> {
      await raf();
      function finishInRoot(node: Element|ShadowRoot): void {
        if (node instanceof ShadowRoot) {
          for (const animation of node.getAnimations()) {
            animation.finish();
          }
        } else {
          for (const animation of node.getAnimations({subtree: true})) {
            animation.finish();
          }
          if (node.shadowRoot) {
            finishInRoot(node.shadowRoot);
          }
        }
        for (const element of node.querySelectorAll('*')) {
          if (element.shadowRoot) {
            finishInRoot(element.shadowRoot);
          }
        }
      }
      finishInRoot(root);
      await raf();
    }

    async function renderSpectrumWithContrast(): Promise<ColorPicker.Spectrum.Spectrum> {
      const contrastInfo = new ColorPicker.ContrastInfo.ContrastInfo({
        backgroundColors: ['#f4f6f9'],
        computedFontSize: '14px',
        computedFontWeight: '400',
      });
      const spectrum = new ColorPicker.Spectrum.Spectrum(contrastInfo);
      spectrum.color = Common.Color.parse('rgba(88, 128, 214, 0.85)') as Common.Color.Color;
      renderElementIntoDOM(spectrum, {includeCommonStyles: true});
      await doubleRaf();
      await finishAnimations(spectrum.element);
      return spectrum;
    }

    it('renders default color picker', async () => {
      await renderSpectrumWithContrast();
      await assertScreenshot('color_picker/spectrum_default.png');
    });

    it('renders expanded contrast details', async () => {
      const spectrum = await renderSpectrumWithContrast();
      const contrastContainer =
          spectrum.contentElement.querySelector<HTMLElement>('.spectrum-contrast-details div.container');
      assert.exists(contrastContainer);
      contrastContainer.click();
      await doubleRaf();
      await finishAnimations(spectrum.element);
      const contrastLine = spectrum.contentElement.querySelector('.spectrum-contrast-line');
      assert.exists(contrastLine);
      assert.isNotEmpty(contrastLine.getAttribute('d'));
      await assertScreenshot('color_picker/spectrum_contrast_details.png');
    });

    it('renders palette switcher panel', async () => {
      const spectrum = await renderSpectrumWithContrast();
      spectrum.addPalette({
        title: 'Theme',
        mutable: false,
        matchUserFormat: true,
        colors: ['#1a73e8', '#e8710a', '#188038', '#d93025', '#9334e6'],
        colorNames: ['--primary', '--warning', '--success', '--error', '--accent'],
      });
      const paletteSwitcher = spectrum.contentElement.querySelector<HTMLElement>('.spectrum-palette-switcher');
      assert.exists(paletteSwitcher);
      paletteSwitcher.click();
      await doubleRaf();
      await finishAnimations(spectrum.element);
      assert.isTrue(spectrum.contentElement.classList.contains('palette-panel-showing'));
      await assertScreenshot('color_picker/spectrum_palette_panel.png');
    });

    it('renders sRGB overlay for display-p3 color', async () => {
      const spectrum = new ColorPicker.Spectrum.Spectrum();
      spectrum.color = Common.Color.parse('color(display-p3 0.9 0.2 0.2)') as Common.Color.Color;
      renderElementIntoDOM(spectrum, {includeCommonStyles: true});
      await doubleRaf();
      await finishAnimations(spectrum.element);
      const srgbOverlay = spectrum.contentElement.querySelector('devtools-spectrum-srgb-overlay');
      assert.exists(srgbOverlay);
      await assertScreenshot('color_picker/spectrum_srgb_overlay.png');
    });
  });
});

describe('PaletteGenerator', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('does not interpret selectors as colors', async () => {
    createTarget();
    const [model] = SDK.TargetManager.TargetManager.instance().models(SDK.CSSModel.CSSModel);

    assert.exists(model);
    const stylesheet = sinon.createStubInstance(SDK.CSSStyleSheetHeader.CSSStyleSheetHeader);
    sinon.stub(model, 'allStyleSheets').returns([stylesheet]);
    const content = `
    #f00: {
      --#fff: unset;
    }
    body: {color: #0f0;}
    #00f: {}
    `;
    stylesheet.requestContentData.resolves(new TextUtils.ContentData.ContentData(
        content,
        /* isBase64=*/ false, 'text/css'));

    const palette = await new Promise<ColorPicker.Spectrum.Palette>(r => new ColorPicker.Spectrum.PaletteGenerator(r));

    assert.deepEqual(palette.colors, ['#0f0']);
  });
});
