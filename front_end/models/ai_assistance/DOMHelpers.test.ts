// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as AiAssistance from './ai_assistance.js';

describe('DOMHelpers', () => {
  describe('stringifyObjectOnThePage', () => {
    describe('HTMLElement', () => {
      it('serializes plain nodes without options', () => {
        const el = document.createElement('div');
        assert.deepEqual(AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(el), {
          json: '"<div></div>"',
          elements: [],
        });
      });

      it('serializes nodes with classes', () => {
        const el = document.createElement('div');
        el.classList.add('section');
        el.classList.add('section-main');
        assert.deepEqual(AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(el), {
          json: '"<div class=\\"section section-main\\"></div>"',
          elements: [],
        });
      });

      it('serializes nodes with id', () => {
        const el = document.createElement('div');
        el.id = 'promotion-section';
        assert.deepEqual(AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(el), {
          json: '"<div id=\\"promotion-section\\"></div>"',
          elements: [],
        });
      });

      it('serializes nodes with class and id', () => {
        const el = document.createElement('div');
        el.id = 'promotion-section';
        el.classList.add('section');
        assert.deepEqual(AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(el), {
          json: '"<div id=\\"promotion-section\\" class=\\"section\\"></div>"',
          elements: [],
        });
      });

      it('serializes nodes with children', () => {
        const el = document.createElement('div');
        const p = document.createElement('p');
        el.appendChild(p);
        assert.deepEqual(AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(el), {
          json: '"<div>...</div>"',
          elements: [],
        });
      });
    });

    it('serializes arrays correctly', () => {
      assert.deepEqual(AiAssistance.DOMHelpers.stringifyObjectOnThePage.call([]), {json: '[]', elements: []});
      assert.deepEqual(AiAssistance.DOMHelpers.stringifyObjectOnThePage.call([1]), {json: '[1]', elements: []});
      assert.deepEqual(AiAssistance.DOMHelpers.stringifyObjectOnThePage.call([1, 2]), {json: '[1,2]', elements: []});
      assert.deepEqual(AiAssistance.DOMHelpers.stringifyObjectOnThePage.call([{key: 1}]), {
        json: '[{"key":1}]',
        elements: [],
      });
    });

    it('serializes objects correctly', () => {
      assert.deepEqual(AiAssistance.DOMHelpers.stringifyObjectOnThePage.call({key: 'str'}), {
        json: '{"key":"str"}',
        elements: [],
      });
      assert.deepEqual(
          AiAssistance.DOMHelpers.stringifyObjectOnThePage.call({key: 'str', secondKey: 'str2'}),
          {json: '{"key":"str","secondKey":"str2"}', elements: []},
      );
      assert.deepEqual(AiAssistance.DOMHelpers.stringifyObjectOnThePage.call({key: 1}), {
        json: '{"key":1}',
        elements: [],
      });
    });

    it('stops serializing cycles', () => {
      const obj: {a: number, itself?: object} = {a: 1};
      obj.itself = obj;
      assert.deepEqual(AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(obj), {
        json: '{"a":1,"itself":"(cycle)"}',
        elements: [],
      });
    });

    it('replaces top-level computed CSSStyleDeclaration with placeholder', () => {
      assert.deepEqual(
          AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(getComputedStyle(document.body)),
          {
            json: JSON.stringify(AiAssistance.DOMHelpers.CSS_STYLE_DECLARATION_PLACEHOLDER),
            elements: [],
          },
      );
    });

    it('replaces inline el.style CSSStyleDeclaration with placeholder', () => {
      const el = document.createElement('div');
      el.style.color = 'red';
      assert.deepEqual(
          AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(el.style),
          {
            json: JSON.stringify(AiAssistance.DOMHelpers.CSS_STYLE_DECLARATION_PLACEHOLDER),
            elements: [],
          },
      );
    });

    it('replaces nested CSSStyleDeclaration alongside collected elements', () => {
      const el = document.createElement('div');
      const result = AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(
          {style: getComputedStyle(document.body), el},
          {maxElements: 50, uidPlaceholderPrefix: '__uid_'},
      );
      assert.strictEqual(
          result.json,
          JSON.stringify({
            style: AiAssistance.DOMHelpers.CSS_STYLE_DECLARATION_PLACEHOLDER,
            el: '__uid_0__<div></div>',
          }),
      );
      assert.deepEqual(result.elements, [el]);
    });

    it('replaces repeated CSSStyleDeclaration references with the placeholder', () => {
      const style = getComputedStyle(document.body);
      assert.deepEqual(
          AiAssistance.DOMHelpers.stringifyObjectOnThePage.call({first: style, second: style}),
          {
            json: JSON.stringify({
              first: AiAssistance.DOMHelpers.CSS_STYLE_DECLARATION_PLACEHOLDER,
              second: AiAssistance.DOMHelpers.CSS_STYLE_DECLARATION_PLACEHOLDER,
            }),
            elements: [],
          },
      );
    });

    function createSvgRect(x: number, y: number, width: number, height: number): SVGRect {
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'svg').createSVGRect();
      rect.x = x;
      rect.y = y;
      rect.width = width;
      rect.height = height;
      return rect;
    }

    it('serializes top-level SVGRect as a plain object', () => {
      const rect = createSvgRect(10, 20, 30, 40);
      assert.deepEqual(
          AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(rect),
          {
            json: '{"x":10,"y":20,"width":30,"height":40}',
            elements: [],
          },
      );
    });

    it('serializes nested SVGRect alongside collected elements', () => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      const rect = createSvgRect(5, 15, 25, 35);
      const result = AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(
          {bbox: rect, el},
          {maxElements: 50, uidPlaceholderPrefix: '__uid_'},
      );
      assert.strictEqual(result.json, '{"bbox":{"x":5,"y":15,"width":25,"height":35},"el":"__uid_0__<rect></rect>"}');
      assert.deepEqual(result.elements, [el]);
    });

    it('serializes repeated SVGRect references as plain objects', () => {
      const rect = createSvgRect(1, 2, 3, 4);
      assert.deepEqual(
          AiAssistance.DOMHelpers.stringifyObjectOnThePage.call({first: rect, second: rect}),
          {
            json: '{"first":{"x":1,"y":2,"width":3,"height":4},"second":{"x":1,"y":2,"width":3,"height":4}}',
            elements: [],
          },
      );
    });

    it('breaks cycles on objects inheriting from SVGRect.prototype with non-numeric fields', () => {
      const spoofed: Record<string, unknown> = Object.create(SVGRect.prototype);
      Object.defineProperties(spoofed, {
        x: {value: spoofed, enumerable: true},
        y: {value: 0, enumerable: true},
        width: {value: 0, enumerable: true},
        height: {value: 0, enumerable: true},
      });
      assert.deepEqual(
          AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(spoofed),
          {
            json: '{"x":"(cycle)","y":0,"width":0,"height":0}',
            elements: [],
          },
      );
    });

    it('serializes SVGElement without options as plain JSON with empty elements', () => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.id = 'icon';
      svg.classList.add('logo');
      assert.deepEqual(AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(svg), {
        json: '"<svg id=\\"icon\\" class=\\"logo\\"></svg>"',
        elements: [],
      });
    });

    it('serializes a plain object with options and collects no elements', () => {
      const result = AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(
          {key: 'str'},
          {maxElements: 50, uidPlaceholderPrefix: '__uid_'},
      );
      assert.deepEqual(result, {
        json: '{"key":"str"}',
        elements: [],
      });
    });

    it('collects elements and emits indexed placeholder prefixes when options are provided', () => {
      const el1 = document.createElement('div');
      el1.id = 'hero';
      el1.classList.add('banner');
      el1.appendChild(document.createElement('p'));
      const el2 = document.createElement('span');
      const result = AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(
          {first: el1, second: el2},
          {maxElements: 50, uidPlaceholderPrefix: '__uid_'},
      );
      assert.strictEqual(
          result.json,
          '{"first":"__uid_0__<div id=\\"hero\\" class=\\"banner\\">...</div>","second":"__uid_1__<span></span>"}',
      );
      assert.deepEqual(result.elements, [el1, el2]);
    });

    it('reuses the formatted tag and placeholder for repeated element references', () => {
      const el1 = document.createElement('div');
      el1.id = 'hero';
      const el2 = document.createElement('span');
      const result = AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(
          {first: el1, list: [el2, el1]},
          {maxElements: 50, uidPlaceholderPrefix: '__uid_'},
      );
      assert.strictEqual(
          result.json,
          JSON.stringify({
            first: '__uid_0__<div id="hero"></div>',
            list: ['__uid_1__<span></span>', '__uid_0__<div id="hero"></div>'],
          }),
      );
      assert.deepEqual(result.elements, [el1, el2]);
    });

    it('reuses formatted tags for repeated element references without options', () => {
      const el = document.createElement('div');
      el.id = 'card';
      assert.deepEqual(AiAssistance.DOMHelpers.stringifyObjectOnThePage.call([el, el]), {
        json: '["<div id=\\"card\\"></div>","<div id=\\"card\\"></div>"]',
        elements: [],
      });
    });

    it('stops collecting elements and emitting placeholders once maxElements is reached', () => {
      const el1 = document.createElement('div');
      const el2 = document.createElement('span');
      const el3 = document.createElement('p');
      const result = AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(
          [el1, el2, el3],
          {maxElements: 2, uidPlaceholderPrefix: '__uid_'},
      );
      assert.strictEqual(
          result.json,
          '["__uid_0__<div></div>","__uid_1__<span></span>","<p></p>"]',
      );
      assert.deepEqual(result.elements, [el1, el2]);
    });

    it('reuses cached placeholders and unprefixed tags across the maxElements cap', () => {
      const el1 = document.createElement('div');
      const el2 = document.createElement('span');
      const result = AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(
          [el1, el2, el1, el2],
          {maxElements: 1, uidPlaceholderPrefix: '__uid_'},
      );
      assert.strictEqual(
          result.json,
          '["__uid_0__<div></div>","<span></span>","__uid_0__<div></div>","<span></span>"]',
      );
      assert.deepEqual(result.elements, [el1]);
    });

    it('snapshots a live HTMLCollection with options before subsequent DOM mutations', () => {
      const container = document.createElement('div');
      const first = document.createElement('div');
      first.id = 'first';
      const second = document.createElement('span');
      second.id = 'second';
      container.append(first, second);

      const result = AiAssistance.DOMHelpers.stringifyObjectOnThePage.call(
          container.children,
          {maxElements: 50, uidPlaceholderPrefix: '__uid_'},
      );
      const prepended = document.createElement('p');
      prepended.id = 'prepended';
      container.prepend(prepended);

      assert.strictEqual(
          result.json,
          '{"0":"__uid_0__<div id=\\"first\\"></div>","1":"__uid_1__<span id=\\"second\\"></span>"}',
      );
      assert.deepEqual(result.elements, [first, second]);
    });

    it('returns undefined json and empty elements for non-JSON-serializable values', () => {
      const result = AiAssistance.DOMHelpers.stringifyObjectOnThePage.call({toJSON: () => undefined});
      assert.deepEqual(result, {json: undefined, elements: []});
    });
  });

  describe('sanitizeStyleChanges', () => {
    it('normalizes camelCase names and keeps vendor prefixes', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        backgroundColor: 'red',
        fontSize: '14px',
        '-webkit-background-clip': 'text',
      });
      assert.deepEqual(sanitized.styles, {
        'background-color': 'red',
        'font-size': '14px',
        '-webkit-background-clip': 'text',
      });
    });

    it('drops invalid CSS property names and values', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        color: 'not-a-valid-color-value',
        unknownProperty: '123',
        constructor: 'x',
      });
      assert.deepEqual(sanitized, {styles: {}, invalid: ['color', 'unknown-property', 'constructor'], disallowed: []});
    });

    it('rejects CSS values containing url(), image-set(), src(), or CSS-escaped url() functions', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        color: 'red',
        backgroundImage: 'url("https://attacker.example/leak")',
        borderImageSource: 'image-set("https://attacker.example/leak.png" 1x)',
        maskImage: '-webkit-image-set(url("https://attacker.example/leak.png") 1x)',
        cursor: 'src("https://attacker.example/cursor.png"), pointer',
        listStyleImage: '\\75\\72\\6c("https://attacker.example/escaped")',
      });
      assert.deepEqual(sanitized, {
        styles: {color: 'red'},
        invalid: [],
        disallowed: ['background-image', 'border-image-source', 'mask-image', 'cursor', 'list-style-image'],
      });
    });

    it('retains valid var() custom property references', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        color: 'var(--theme-text, blue)',
      });
      assert.deepEqual(sanitized.styles, {
        color: 'var(--theme-text, blue)',
      });
    });

    it('retains single-quoted strings that CSSOM serializes with escaped double quotes', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        content: '\'"AI"\'',
      });
      assert.deepEqual(sanitized.styles, {
        content: '"\\"AI\\""',
      });
    });

    it('rejects CSS backslash-escaped url() functions inside var() declarations', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        color: 'red',
        backgroundImage: 'var(--unset, \\75\\72\\6c("https://attacker.example/leak"))',
        maskImage: 'var(--unset, ur\\l("https://attacker.example/leak"))',
      });
      assert.deepEqual(sanitized.styles, {
        color: 'red',
      });
    });

    it('rejects CSS values containing /* comment openers', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        color: 'red',
        content: '"/*" url("https://attacker.example/leak?*/")',
        borderImage: 'var(--unset, stretch/**/url("https://attacker.example/leak"))',
        backgroundColor: 'blue /* comment */',
      });
      assert.deepEqual(sanitized.styles, {
        color: 'red',
      });
    });

    it('preserves !important priority across longhand, shorthand, and var() declarations', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        height: 'auto !important',
        padding: '10px 20px !important',
        color: 'var(--theme-text, blue) !important',
        fontSize: '14px',
      });
      assert.deepEqual(sanitized.styles, {
        height: 'auto !important',
        padding: '10px 20px !important',
        color: 'var(--theme-text, blue) !important',
        'font-size': '14px',
      });
    });

    it('rejects invalid CSS declarations and disallowed URL functions with !important', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        color: 'red !important',
        width: '!important',
        backgroundColor: 'not-a-valid-color-value !important',
        backgroundImage: 'url("https://attacker.example/leak") !important',
      });
      assert.deepEqual(sanitized.styles, {
        color: 'red !important',
      });
    });

    it('sanitizes mixed-priority shorthand and longhand declarations independently', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        padding: '10px',
        paddingTop: '20px !important',
        margin: '8px !important',
        marginBottom: '0px',
      });
      assert.deepEqual(sanitized.styles, {
        padding: '10px',
        'padding-top': '20px !important',
        margin: '8px !important',
        'margin-bottom': '0px',
      });
    });

    it('retains valid border and directional shorthands whose CSSOM serialization is empty', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        border: 'none',
        borderTop: 'none',
        borderBottom: 'none',
        borderBlock: 'none',
        borderInline: 'none',
      });
      assert.deepEqual(sanitized.styles, {
        border: 'none',
        'border-top': 'none',
        'border-bottom': 'none',
        'border-block': 'none',
        'border-inline': 'none',
      });
    });

    it('retains multi-token all-initial shorthands whose CSSOM serialization is empty', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        border: 'medium none currentcolor',
      });
      assert.deepEqual(sanitized.styles, {
        border: 'medium none currentcolor',
      });
    });

    it('preserves !important priority on empty-serialization shorthands', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        border: 'none !important',
        borderBottom: 'none ! important',
        all: 'unset !important',
      });
      assert.deepEqual(sanitized.styles, {
        border: 'none !important',
        'border-bottom': 'none !important',
        all: 'unset !important',
      });
    });

    it('tolerates a single trailing semicolon on CSS values', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        display: 'flex;',
        border: 'none;',
        color: 'red !important;',
      });
      assert.deepEqual(sanitized.styles, {
        display: 'flex',
        border: 'none',
        color: 'red !important',
      });
    });

    it('resets CSSOM state between declarations after an empty-serialization shorthand', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        border: 'none',
        color: 'not-a-color',
        unknownProperty: '123',
      });
      assert.deepEqual(sanitized.styles, {
        border: 'none',
      });
    });

    it('rejects semicolon and brace injection attempts inside CSS values', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        border: 'invalid; color: red',
        borderTop: 'none; color: red;',
        borderBottom: 'none } body { color: red',
      });
      assert.deepEqual(sanitized.styles, {});
    });

    it('rejects duplicate !important priority tokens', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        border: 'none !important !important',
        color: 'red !important !important',
      });
      assert.deepEqual(sanitized.styles, {});
    });

    it('rejects malformed property names containing CSS syntax delimiters', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        '': 'red',
        '-': 'red',
        '1color': 'red',
        '--} }': '1',
        '--foo: bar': '1',
        'border: top': 'none',
        color: 'red',
        'color: }': 'blue',
        '--brand-color': 'red',
        '-_': 'red',
      });
      assert.deepEqual(sanitized, {
        styles: {color: 'red'},
        invalid: ['', '-', '1color', '--} }', '--foo: bar', 'border: top', 'color: }', '--brand-color', '-_'],
        disallowed: [],
      });
    });

    it('rejects double trailing semicolons and lone semicolons', async () => {
      const sanitized = await AiAssistance.DOMHelpers.sanitizeStyleChanges('div', {
        border: 'none;;',
        display: 'flex;;',
        color: ';',
      });
      assert.deepEqual(sanitized.styles, {});
    });
  });

  describe('removeInlineStyleProperties', () => {
    it('removes matching kebab-case properties while preserving others', () => {
      const updated = AiAssistance.DOMHelpers.removeInlineStyleProperties(
          'color: blue; background-color: yellow; font-size: 16px;',
          {color: 'red', 'background-color': 'green'},
      );
      assert.strictEqual(updated, 'font-size: 16px;');
    });

    it('returns empty string when all inline properties are removed', () => {
      const updated = AiAssistance.DOMHelpers.removeInlineStyleProperties(
          'color: blue;',
          {color: 'red'},
      );
      assert.strictEqual(updated, '');
    });
  });

  describe('adoptStyleSheetInShadowRoot', () => {
    it('appends a new adopted stylesheet to a shadow root alongside existing stylesheets', () => {
      const host = document.createElement('div');
      const shadowRoot = host.attachShadow({mode: 'open'});
      const child = document.createElement('button');
      shadowRoot.appendChild(child);

      const preExistingSheet = new CSSStyleSheet();
      preExistingSheet.replaceSync('button { padding: 4px; }');
      // eslint-disable-next-line @devtools/no-adopted-style-sheets
      shadowRoot.adoptedStyleSheets = [preExistingSheet];

      AiAssistance.DOMHelpers.adoptStyleSheetInShadowRoot.call(
          child,
          'ai-style-change',
          '.ai-style-change-1 { button& { color: red; } }',
      );

      // eslint-disable-next-line @devtools/no-adopted-style-sheets
      assert.lengthOf(shadowRoot.adoptedStyleSheets, 2);
      // eslint-disable-next-line @devtools/no-adopted-style-sheets
      assert.include(shadowRoot.adoptedStyleSheets[1].cssRules[0].cssText, 'color: red');
    });

    it('updates an existing AI stylesheet in place when surrounded by non-AI stylesheets', () => {
      const host = document.createElement('div');
      const shadowRoot = host.attachShadow({mode: 'open'});
      const child = document.createElement('button');
      shadowRoot.appendChild(child);

      const preExistingSheet = new CSSStyleSheet();
      preExistingSheet.replaceSync('button { padding: 4px; }');
      const existingAiSheet = new CSSStyleSheet();
      existingAiSheet.replaceSync('.ai-style-change-1 { button& { color: red; } }');
      const trailingSheet = new CSSStyleSheet();
      trailingSheet.replaceSync('button { margin: 2px; }');
      // eslint-disable-next-line @devtools/no-adopted-style-sheets
      shadowRoot.adoptedStyleSheets = [preExistingSheet, existingAiSheet, trailingSheet];

      AiAssistance.DOMHelpers.adoptStyleSheetInShadowRoot.call(
          child,
          'ai-style-change',
          '.ai-style-change-1 { button& { color: blue; } }',
      );

      // eslint-disable-next-line @devtools/no-adopted-style-sheets
      assert.lengthOf(shadowRoot.adoptedStyleSheets, 3);
      // eslint-disable-next-line @devtools/no-adopted-style-sheets
      assert.include(shadowRoot.adoptedStyleSheets[1].cssRules[0].cssText, 'color: blue');
    });

    it('no-ops when element is not inside a ShadowRoot', () => {
      const el = document.createElement('div');
      assert.doesNotThrow(() => {
        AiAssistance.DOMHelpers.adoptStyleSheetInShadowRoot.call(
            el,
            'ai-style-change',
            '.ai-style-change-1 { div& { color: red; } }',
        );
      });
    });
  });
});
