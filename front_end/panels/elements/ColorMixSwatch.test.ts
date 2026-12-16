// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Common from '../../core/common/common.js';
import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';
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
});
