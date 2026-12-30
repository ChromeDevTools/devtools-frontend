// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import type * as Protocol from '../../generated/protocol.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';

import * as SDK from './sdk.js';

describe('CSSProperty', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  describe('formatStyle', () => {
    const formatStyle = (styleText: string, indentation = ' ', endIndentation = '') =>
        SDK.CSSProperty.CSSProperty.formatStyle(styleText, indentation, endIndentation);
    it('formats a style declaration with a single trailing semicolon correctly', () => {
      assert.strictEqual(formatStyle('color: red;'), '\n color: red;\n');
    });
    it('formats a style declaration with multiple trailing semicolons correctly', () => {
      assert.strictEqual(formatStyle('color: red;;;'), '\n color: red;\n');
    });
    it('formats two style declarations correctly', () => {
      assert.strictEqual(formatStyle('color: red;;;color: blue'), '\n color: red;\n color: blue\n');
    });
    it('formats multiple style declarations correctly', () => {
      assert.strictEqual(formatStyle('color: var(-);margin: 0;padding:0'),
                         '\n color: var(-);\n margin: 0;\n padding:0\n');
    });
    it('formats style declarations with comments correctly', () => {
      assert.strictEqual(formatStyle('color: red;/* a comment */;color: blue'),
                         '\n color: red;/* a comment */\n color: blue\n');
    });
    it('formats an empty decalaration correctly', () => {
      assert.strictEqual(formatStyle(':; color: red; color: blue'), ':;\n color: red;\n color: blue\n');
    });
    it('formats an empty decalaration correctly and doesn\'t format comments', () => {
      assert.strictEqual(formatStyle('color: red;/* a comment;;; */ :; color: blue;'),
                         '\n color: red;/* a comment;;; */ :;\n color: blue;\n');
    });
    it('formats a decalaration with line names correctly', () => {
      assert.strictEqual(
          formatStyle('grid: [first-row-start] "a a" 10px [first-row-end] [second-row-start] "b b" 20px / 100px'),
          '\n grid: [first-row-start] "a a" 10px [first-row-end] [second-row-start] "b b" 20px / 100px\n');
    });
    it('formats grid area defining properties with multiline values correctly', () => {
      assert.strictEqual(formatStyle('grid: "a a" "b b"'), '\n grid:\n  "a a"\n  "b b"\n');
      assert.strictEqual(formatStyle('grid-template-areas: \'a a\' \'b b\''),
                         '\n grid-template-areas:\n  \'a a\'\n  \'b b\'\n');
    });
    it('formats shorthand declaration with a variable correctly', () => {
      assert.strictEqual(formatStyle('border: 1px solid var(--border-color);;', '', ''),
                         'border: 1px solid var(--border-color);');
    });
    it('formats shorthand declaration with a function correctly', () => {
      assert.strictEqual(formatStyle('border: 1px solid rgb(0,0,0);;', '', ''), 'border: 1px solid rgb(0,0,0);');
    });
    it('formats declaration with unknown property that contains a function correctly', () => {
      assert.strictEqual(formatStyle('unknownProperty: rgba(0,0,0,0);;', '', ''), 'unknownProperty: rgba(0,0,0,0);');
    });
    // Regression test for crbug/1392813
    it('formats complex CSS variable declaration', () => {
      assert.strictEqual(
          formatStyle('--_name: background var(--another-name)', '', ''),
          '--_name: background var(--another-name)',
      );
    });

    // Regression test for crbug/1518839
    it('formats CSS variable declarations without newline at the start of the var params', () => {
      assert.strictEqual(formatStyle('--b: var(--non-existent, 2);'), '\n --b: var(--non-existent, 2);\n');
    });

    it('preserves nested pseudo-class selectors', () => {
      assert.strictEqual(formatStyle('&:hover { color: blue; }'), '&:hover {\n color: blue; }\n');
    });

    it('preserves nested type and attribute selectors', () => {
      assert.strictEqual(formatStyle('& div { color: blue; }'), '& div {\n color: blue; }\n');
      assert.strictEqual(formatStyle('div { color: blue; }'), 'div {\n color: blue; }\n');
      assert.strictEqual(formatStyle('&[data-x="foo"] { color: blue; }'), '&[data-x="foo"] {\n color: blue; }\n');
    });

    it('preserves container style queries', () => {
      assert.strictEqual(formatStyle('@container style(color: red) { color: blue; margin: 0; }'),
                         '@container style(color: red) {\n color: blue;\n margin: 0; }\n');
    });

    it('handles malformed declarations without duplicating tokens', () => {
      assert.strictEqual(formatStyle('margin 10px;'), 'margin 10px;\n');
    });

    it('formats declarations after an empty declaration and a comment', () => {
      assert.strictEqual(formatStyle(':; /* a comment */ color: red; color: blue'),
                         ':; /* a comment */\n color: red;\n color: blue\n');
    });
  });

  it('should correctly construct new CSSProperty', () => {
    const stubStyle = {} as SDK.CSSStyleDeclaration.CSSStyleDeclaration;

    const property1 =
        new SDK.CSSProperty.CSSProperty(stubStyle, 0, 'display', 'block', false, false, true, false, 'display: block');
    assert.deepEqual(property1.getLonghandProperties(), []);

    const stubLonghands = [
      {name: 'margin-top', value: '1px'} as Protocol.CSS.CSSProperty,
      {name: 'margin-right', value: '1px'} as Protocol.CSS.CSSProperty,
      {name: 'margin-bottom', value: '1px'} as Protocol.CSS.CSSProperty,
      {name: 'margin-left', value: '1px'} as Protocol.CSS.CSSProperty,
    ];
    const property2 = new SDK.CSSProperty.CSSProperty(
        stubStyle, 1, 'margin', '1px', false, false, true, false, 'margin: 1px', undefined, stubLonghands);
    assert.deepEqual(
        property2.getLonghandProperties().map(property => property.propertyText),
        [
          'margin-top: 1px;',
          'margin-right: 1px;',
          'margin-bottom: 1px;',
          'margin-left: 1px;',
        ],
        'supplied longhand components should be added correctly');

    const property3 = new SDK.CSSProperty.CSSProperty(
        stubStyle, 1, 'margin', 'var(--margin)', false, false, true, false, 'margin: var(--margin)', undefined, []);
    assert.deepEqual(
        property3.getLonghandProperties().map(property => property.propertyText),
        [
          'margin-top: ;',
          'margin-right: ;',
          'margin-bottom: ;',
          'margin-left: ;',
        ],
        'locally added longhand components should be parsed with empty values');
  });

  it('should correctly disable CSS property', async () => {
    const stubStyle = {} as SDK.CSSStyleDeclaration.CSSStyleDeclaration;
    const setText = sinon.spy();

    const property =
        new SDK.CSSProperty.CSSProperty(stubStyle, 0, 'margin', '10px', false, false, true, false, 'margin: 10px');
    property.setText = setText;
    await property.setDisabled(true);
    assert.strictEqual(setText.firstCall.firstArg, '/* margin: 10px; */');

    const propertyWithComment = new SDK.CSSProperty.CSSProperty(
        stubStyle, 0, 'margin', '/* comment */ 10px', false, false, true, false, 'margin: /* comment */ 10px');
    propertyWithComment.setText = setText;
    await propertyWithComment.setDisabled(true);
    assert.strictEqual(setText.secondCall.firstArg, '/* margin:  10px; */');

    const propertyWithMultilineComment = new SDK.CSSProperty.CSSProperty(
        stubStyle, 0, 'margin', '/* com\nment */ 10px', false, false, true, false, 'margin: /* com\nment */ 10px');
    propertyWithMultilineComment.setText = setText;
    await propertyWithMultilineComment.setDisabled(true);
    assert.strictEqual(setText.thirdCall.firstArg, '/* margin:  10px; */');
  });

  describe('setText', () => {
    let cssModel: SDK.CSSModel.CSSModel;

    beforeEach(() => {
      const universe = new TestUniverse();
      cssModel = new SDK.CSSModel.CSSModel(universe.createTarget());
    });

    function createStyle(payload: Partial<Protocol.CSS.CSSStyle>): SDK.CSSStyleDeclaration.CSSStyleDeclaration {
      return new SDK.CSSStyleDeclaration.CSSStyleDeclaration(cssModel, null, {
        styleSheetId: 'STYLE_SHEET_ID' as Protocol.DOM.StyleSheetId,
        cssProperties: [],
        shorthandEntries: [],
        ...payload,
      } as Protocol.CSS.CSSStyle,
                                                             SDK.CSSStyleDeclaration.Type.Regular);
    }

    function createNestedDeclarationsStyle(): SDK.CSSStyleDeclaration.CSSStyleDeclaration {
      // CSSNestedDeclarations rule: Blink starts at the first declaration and ends at the last semicolon.
      return createStyle({
        cssText: 'color: red;\n  background: blue;',
        range: {startLine: 5, startColumn: 2, endLine: 6, endColumn: 19},
        cssProperties: [
          {
            name: 'color',
            value: 'red',
            text: 'color: red;',
            range: {startLine: 5, startColumn: 2, endLine: 5, endColumn: 13},
          },
          {
            name: 'background',
            value: 'blue',
            text: 'background: blue;',
            range: {startLine: 6, startColumn: 2, endLine: 6, endColumn: 19},
          },
        ],
      });
    }

    it('omits trailing newline when editing an outer rule with nested children', async () => {
      // Outer rule containing nested child rules: Blink ends the declarations range at the last semicolon.
      const style = createStyle({
        cssText: '\n  width: 150px;\n  height: 150px;',
        range: {startLine: 0, startColumn: 8, endLine: 2, endColumn: 16},
        cssProperties: [
          {
            name: 'width',
            value: '150px',
            text: 'width: 150px;',
            range: {startLine: 1, startColumn: 2, endLine: 1, endColumn: 15},
          },
          {
            name: 'height',
            value: '150px',
            text: 'height: 150px;',
            range: {startLine: 2, startColumn: 2, endLine: 2, endColumn: 16},
          },
        ],
      });
      const setText = sinon.stub(style, 'setText').resolves(true);
      await style.allProperties()[0].setText('width: 160px;', true, false);
      sinon.assert.calledOnceWithExactly(setText, '\n  width: 160px;\n  height: 150px;', true);
    });

    it('omits leading and trailing newlines when editing a CSSNestedDeclarations rule', async () => {
      const style = createNestedDeclarationsStyle();
      const setText = sinon.stub(style, 'setText').resolves(true);
      await style.allProperties()[0].setText('color: green;', true, false);
      sinon.assert.calledOnceWithExactly(setText, 'color: green;\n  background: blue;', true);
    });

    it('omits leading and trailing newlines when disabling a CSSNestedDeclarations property', async () => {
      const style = createNestedDeclarationsStyle();
      const setText = sinon.stub(style, 'setText').resolves(true);
      await style.allProperties()[0].setDisabled(true);
      sinon.assert.calledOnceWithExactly(setText, '/* color: red; */\n  background: blue;', true);
    });

    it('preserves multiline indentation when editing a regular rule', async () => {
      const style = createStyle({
        cssText: '\n    width: 50px;\n  ',
        range: {startLine: 4, startColumn: 12, endLine: 6, endColumn: 2},
        cssProperties: [
          {
            name: 'width',
            value: '50px',
            text: 'width: 50px;',
            range: {startLine: 5, startColumn: 4, endLine: 5, endColumn: 16},
          },
        ],
      });
      const setText = sinon.stub(style, 'setText').resolves(true);
      await style.allProperties()[0].setText('width: 60px;', true, false);
      sinon.assert.calledOnceWithExactly(setText, '\n    width: 60px;\n  ', true);
    });

    it('adds leading and trailing newlines when editing an empty rule', async () => {
      const style = createStyle({
        cssText: '',
        range: {startLine: 0, startColumn: 8, endLine: 0, endColumn: 8},
        cssProperties: [],
      });
      const setText = sinon.stub(style, 'setText').resolves(true);
      await style.newBlankProperty().setText('color: red;', true, false);
      sinon.assert.calledOnceWithExactly(setText, '\n    color: red;\n', true);
    });
  });
});
