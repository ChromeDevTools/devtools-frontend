// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import {assertScreenshot, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as Lit from '../../ui/lit/lit.js';

import * as Elements from './elements.js';
import stylePropertiesTreeOutlineStyles from './stylePropertiesTreeOutline.css.js';

const {html} = Lit;

const {renderCSSShadowSwatch} = Elements.CSSShadowSwatch;

function createOptions(overrides: Partial<Elements.CSSShadowSwatch.CSSShadowSwatchOptions> = {}):
    Elements.CSSShadowSwatch.CSSShadowSwatchOptions {
  return {
    onClick: () => {},
    onKeydown: () => {},
    onMousedown: () => {},
    ...overrides,
  };
}

describe('CSSShadowSwatch', () => {
  setupLocaleHooks();

  it('renders the shadow icon with button attributes', () => {
    const target = document.createElement('div');
    renderElementIntoDOM(target);

    Lit.render(renderCSSShadowSwatch(createOptions()), target);

    const swatch = target.querySelector('.css-shadow-swatch');
    assert.isOk(swatch);
    assert.strictEqual(swatch.getAttribute('role'), 'button');
    assert.strictEqual(swatch.getAttribute('title'), 'Open shadow editor');
    assert.strictEqual(swatch.getAttribute('jslog'), 'ShowStyleEditor; context: css-shadow; track: click');
    const icon = swatch.querySelector('devtools-icon');
    assert.isOk(icon);
    assert.isTrue(icon.classList.contains('shadow-swatch-icon'));
    assert.strictEqual(icon.getAttribute('name'), 'shadow');
    assert.strictEqual(icon.getAttribute('tabindex'), '-1');
  });

  it('forwards event listeners', () => {
    const target = document.createElement('div');
    renderElementIntoDOM(target);
    const onClick = sinon.spy();
    const onKeydown = sinon.spy();
    const onMousedown = sinon.spy();

    Lit.render(renderCSSShadowSwatch({onClick, onKeydown, onMousedown}), target);

    const swatch = target.querySelector<HTMLElement>('.css-shadow-swatch');
    assert.isOk(swatch);
    swatch.dispatchEvent(new MouseEvent('mousedown'));
    swatch.click();
    swatch.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter'}));
    sinon.assert.calledOnce(onMousedown);
    sinon.assert.calledOnce(onClick);
    sinon.assert.calledOnce(onKeydown);
  });

  it('keeps a single icon on re-render', () => {
    const target = document.createElement('div');
    renderElementIntoDOM(target);

    Lit.render(renderCSSShadowSwatch(createOptions()), target);
    const firstIcon = target.querySelector('devtools-icon');
    Lit.render(renderCSSShadowSwatch(createOptions()), target);

    assert.lengthOf(target.querySelectorAll('devtools-icon'), 1);
    assert.strictEqual(target.querySelector('devtools-icon'), firstIcon);
  });

  describe('screenshots', () => {
    it('renders the shadow swatch icon inline with text', async () => {
      const target = document.createElement('div');
      target.style.padding = '8px';
      target.style.width = '200px';
      renderElementIntoDOM(target, {includeCommonStyles: true});

      // clang-format off
      Lit.render(html`
        <style>${stylePropertiesTreeOutlineStyles}</style>
        <div>${renderCSSShadowSwatch(createOptions())}<span>0 4px 12px red</span></div>
      `, target);
      // clang-format on

      await assertScreenshot('elements/css_shadow_swatch.png');
    });
  });
});
