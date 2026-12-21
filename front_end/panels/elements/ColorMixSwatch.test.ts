// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Common from '../../core/common/common.js';
import {assertScreenshot, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as Lit from '../../ui/lit/lit.js';

import * as Elements from './elements.js';
import stylePropertiesTreeOutlineStyles from './stylePropertiesTreeOutline.css.js';

const {html} = Lit;

const {mixedColor, renderColorMixSwatch, serializeColorMix} = Elements.ColorMixSwatch;

function renderSwatch(colorMixText: string, colors: string[], tooltipId?: string) {
  const host = renderElementIntoDOM(document.createElement('div'));
  Lit.render(html`<style>${stylePropertiesTreeOutlineStyles}</style><div>${
                 renderColorMixSwatch({colorMixText, colors, tooltipId})}</div>`,
             host);
  return host.querySelector('div')!;
}

describe('ColorMixSwatch', () => {
  setupLocaleHooks();

  it('should render color-mix swatch icon when the syntax is correct', () => {
    const colorMixText = serializeColorMix('in srgb', ['red', 'blue']);
    const target = renderSwatch(colorMixText, ['red', 'blue']);

    const swatchIcon = target.querySelector('.swatch-icon');
    assert.strictEqual(colorMixText, 'color-mix(in srgb, red, blue)');
    assert.exists(swatchIcon);
    assert.lengthOf(target.querySelectorAll('.swatch'), 3);
  });

  it('renders plain text when colorMixText or any color is empty', () => {
    const target = renderSwatch('color-mix(in srgb, red, blue)', ['red', '']);

    assert.isNull(target.querySelector('.swatch-icon'));
    assert.strictEqual(target.textContent, 'color-mix(in srgb, red, blue)');
  });

  for (const [items, text] of [[['teal'], 'color-mix(teal)'],
                               [['red', 'green', 'blue'], 'color-mix(red, green, blue)'],
  ] as Array<[string[], string]>) {
    it(`shows only the mixed color of ${text}`, () => {
      const target = renderSwatch(serializeColorMix('', items), items);

      const swatches = target.querySelectorAll<HTMLElement>('.swatch-icon.mix-only .swatch');
      assert.lengthOf(swatches, 1);
      assert.strictEqual(swatches[0].style.getPropertyValue('--color'), text);
    });
  }

  it('returns the computed mixed color of the rendered swatch', () => {
    const target = renderSwatch(serializeColorMix('in srgb', ['red', 'red']), ['red', 'red']);
    const swatch = target.querySelector('.color-mix-swatch');

    assert.strictEqual(mixedColor(swatch)?.as(Common.Color.Format.HEX).asString(), '#ff0000');
  });

  it('sets aria-label and aria-details', () => {
    const target = renderSwatch('color-mix(in srgb, red, blue)', ['red', 'blue'], 'tooltip-1');
    const swatch = target.querySelector('.color-mix-swatch');

    assert.exists(swatch);
    assert.strictEqual(swatch.getAttribute('aria-label'), 'color-mix(in srgb, red, blue)');
    assert.strictEqual(swatch.getAttribute('aria-details'), 'tooltip-1');
  });

  it('keeps the swatch icon on the same line as the following text when wrapping', () => {
    const host = renderElementIntoDOM(document.createElement('div'), {includeCommonStyles: true});
    // clang-format off
    Lit.render(html`
      <style>${stylePropertiesTreeOutlineStyles}</style>
      <div class="line" style="width: 1000px; white-space: normal; overflow-wrap: break-word;"><span
        class="prefix">linear-gradient(90deg, </span>${renderColorMixSwatch({
          colorMixText: 'color-mix(in srgb, red, blue)',
          colors: ['red', 'blue'],
        })}<span class="label">color-mix(in srgb, red, blue)</span></div>
    `, host);
    // clang-format on

    const line = host.querySelector<HTMLElement>('.line');
    const prefix = host.querySelector<HTMLElement>('.prefix');
    const swatch = host.querySelector<HTMLElement>('.color-mix-swatch');
    const swatchIcon = host.querySelector<HTMLElement>('.swatch-icon');
    const label = host.querySelector<HTMLElement>('.label');
    assert.isOk(line);
    assert.isOk(prefix);
    assert.isOk(swatch);
    assert.isOk(swatchIcon);
    assert.isOk(label);

    // Leave enough room on the first line for the untransformed swatch box alone, but not for "color-".
    const wideLineRect = line.getBoundingClientRect();
    const wideSwatchRect = swatch.getBoundingClientRect();
    line.style.width = `${Math.ceil(wideSwatchRect.right - wideLineRect.left) + 4}px`;

    const prefixRect = prefix.getBoundingClientRect();
    const swatchRect = swatchIcon.getBoundingClientRect();
    const labelFirstLine = label.getClientRects()[0];
    assert.isOk(labelFirstLine);
    assert.isAbove(swatchRect.top, prefixRect.top + prefixRect.height / 2);
    const swatchMidY = swatchRect.top + swatchRect.height / 2;
    const labelMidY = labelFirstLine.top + labelFirstLine.height / 2;
    assert.isBelow(Math.abs(swatchMidY - labelMidY), labelFirstLine.height / 2);
    assert.strictEqual(line.textContent, 'linear-gradient(90deg, color-mix(in srgb, red, blue)');
    assert.notInclude(line.innerText, '\u2060');
  });

  it('allows fallback plain text without a swatch icon to wrap normally', () => {
    const target = renderSwatch('color-mix(in srgb, red, blue)', ['red', '']);
    const swatch = target.querySelector('.color-mix-swatch');

    assert.isOk(swatch);
    assert.strictEqual(getComputedStyle(swatch).whiteSpace, 'normal');
    assert.strictEqual(getComputedStyle(swatch, '::after').content, 'none');
  });

  describe('screenshots', () => {
    it('renders two-color and mix-only swatches', async () => {
      const host = document.createElement('div');
      host.style.padding = '8px';
      host.style.display = 'flex';
      host.style.flexDirection = 'column';
      host.style.gap = '6px';
      host.style.width = '200px';
      renderElementIntoDOM(host, {includeCommonStyles: true});
      // clang-format off
      Lit.render(html`
        <style>${stylePropertiesTreeOutlineStyles}</style>
        <div>${renderColorMixSwatch({
          colorMixText: 'color-mix(in srgb, #1a73e8, #e91e63)',
          colors: ['#1a73e8', '#e91e63'],
        })}<span>two-color</span></div>
        <div>${renderColorMixSwatch({
          colorMixText: 'color-mix(in srgb, rgb(255 193 7 / 75%), rgb(0 150 136 / 55%))',
          colors: ['rgb(255 193 7 / 75%)', 'rgb(0 150 136 / 55%)'],
        })}<span>alpha</span></div>
        <div>${renderColorMixSwatch({
          colorMixText: '#00897b',
          colors: ['#00897b'],
        })}<span>mix-only</span></div>
      `, host);
      // clang-format on

      await assertScreenshot('elements/color_mix_swatch.png');
    });
  });
});
