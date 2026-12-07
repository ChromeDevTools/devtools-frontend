// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import type * as SDK from '../../core/sdk/sdk.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';

import * as Elements from './elements.js';

describe('StylePropertyUtils', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('convert CSS declaration to JS property', () => {
    assert.strictEqual(
        Elements.StylePropertyUtils.getCssDeclarationAsJavascriptProperty(
            {name: 'display', value: 'flex'} as SDK.CSSProperty.CSSProperty),
        'display: \'flex\'');
    assert.strictEqual(
        Elements.StylePropertyUtils.getCssDeclarationAsJavascriptProperty(
            {name: 'box-sizing', value: 'border-box'} as SDK.CSSProperty.CSSProperty),
        'boxSizing: \'border-box\'');
    assert.strictEqual(
        Elements.StylePropertyUtils.getCssDeclarationAsJavascriptProperty(
            {name: 'background-color', value: 'var(--color-background-elevation-1)'} as SDK.CSSProperty.CSSProperty),
        'backgroundColor: \'var(--color-background-elevation-1)\'');
    assert.strictEqual(
        Elements.StylePropertyUtils.getCssDeclarationAsJavascriptProperty(
            {name: '--monospace-font-size', value: '12px'} as SDK.CSSProperty.CSSProperty),
        '\'--monospace-font-size\': \'12px\'');
    assert.strictEqual(
        Elements.StylePropertyUtils.getCssDeclarationAsJavascriptProperty(
            {name: 'mask-position', value: 'bottom'} as SDK.CSSProperty.CSSProperty),
        'maskPosition: \'bottom\'');
    assert.strictEqual(
        Elements.StylePropertyUtils.getCssDeclarationAsJavascriptProperty(
            {name: '-webkit-mask-position', value: 'bottom'} as SDK.CSSProperty.CSSProperty),
        'WebkitMaskPosition: \'bottom\'');
    assert.strictEqual(
        Elements.StylePropertyUtils.getCssDeclarationAsJavascriptProperty(
            {name: 'background-image', value: 'url("paper.gif")'} as SDK.CSSProperty.CSSProperty),
        'backgroundImage: \'url("paper.gif")\'');
  });

  it('escapes single quotes in values', () => {
    assert.strictEqual(Elements.StylePropertyUtils.getCssDeclarationAsJavascriptProperty(
                           {name: 'font-family', value: '\'Open Sans\''} as SDK.CSSProperty.CSSProperty),
                       String.raw`fontFamily: '\'Open Sans\''`);
  });

  it('escapes backslashes in values', () => {
    assert.strictEqual(Elements.StylePropertyUtils.getCssDeclarationAsJavascriptProperty(
                           {name: 'content', value: String.raw`'\201C'`} as SDK.CSSProperty.CSSProperty),
                       String.raw`content: '\'\\201C\''`);
  });

  it('escapes backslashes and single quotes in value', () => {
    assert.strictEqual(
        Elements.StylePropertyUtils.getCssDeclarationAsJavascriptProperty(
            {name: '--pwn', value: String.raw`\',x:globalThis.PWNED=1,y:1//`} as SDK.CSSProperty.CSSProperty),
        String.raw`'--pwn': '\\\',x:globalThis.PWNED=1,y:1//'`);
  });

  it('escapes backslashes and single quotes in custom property names', () => {
    assert.strictEqual(Elements.StylePropertyUtils.getCssDeclarationAsJavascriptProperty(
                           {name: String.raw`--a\'b`, value: '1px'} as SDK.CSSProperty.CSSProperty),
                       String.raw`'--a\\\'b': '1px'`);
  });
});
