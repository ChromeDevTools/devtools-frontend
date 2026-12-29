// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';

import * as Protocol from '../../../../generated/protocol.js';
import {setupGlobalTestUniverseHooks} from '../../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';
import {render} from '../../../lit/lit.js';

import * as ObjectUI from './object_ui.js';

describe('RemoteObjectPreviewFormatter', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let formatter: ObjectUI.RemoteObjectPreviewFormatter.RemoteObjectPreviewFormatter;

  beforeEach(() => {
    formatter = new ObjectUI.RemoteObjectPreviewFormatter.RemoteObjectPreviewFormatter();
  });

  function renderPreview(preview: Protocol.Runtime.ObjectPreview): string {
    const template = formatter.renderObjectPreview(preview);
    const container = document.createElement('div');
    render(template, container);
    return container.textContent || '';
  }

  it('formats array values on Array.prototype[]', () => {
    const scenarios = [
      {
        name: 'a0',
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
          description: 'Array(0)',
          overflow: false,
          properties: [],
        },
        expected: '[]',
      },
      {
        name: 'a1',
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
          description: 'Array(1)',
          overflow: false,
          properties: [],
        },
        expected: '[empty]',
      },
      {
        name: 'a2',
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
          description: 'Array(5)',
          overflow: false,
          properties: [],
        },
        expected: '(5) [empty × 5]',
      },
      {
        name: 'a3',
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
          description: 'Array(3)',
          overflow: false,
          properties: [
            {name: '1', type: Protocol.Runtime.PropertyPreviewType.Number, value: '2'},
            {name: '2', type: Protocol.Runtime.PropertyPreviewType.Number, value: '3'},
          ],
        },
        expected: '(3) [empty, 2, 3]',
      },
      {
        name: 'a4',
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
          description: 'Array(15)',
          overflow: false,
          properties: [],
        },
        expected: '(15) [empty × 15]',
      },
      {
        name: 'a5',
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
          description: 'Array(15)',
          overflow: false,
          properties: [
            {name: '8', type: Protocol.Runtime.PropertyPreviewType.Number, value: '8'},
          ],
        },
        expected: '(15) [empty × 8, 8, empty × 6]',
      },
      {
        name: 'a6',
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
          description: 'Array(15)',
          overflow: false,
          properties: [
            {name: '0', type: Protocol.Runtime.PropertyPreviewType.Number, value: '0'},
            {name: '10', type: Protocol.Runtime.PropertyPreviewType.Number, value: '10'},
          ],
        },
        expected: '(15) [0, empty × 9, 10, empty × 4]',
      },
      {
        name: 'a7',
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
          description: 'Array(15)',
          overflow: true,
          properties: [
            {name: '3', type: Protocol.Runtime.PropertyPreviewType.Number, value: '4'},
            {name: 'index0', type: Protocol.Runtime.PropertyPreviewType.Number, value: '0'},
            {name: 'index1', type: Protocol.Runtime.PropertyPreviewType.Number, value: '1'},
            {name: 'index2', type: Protocol.Runtime.PropertyPreviewType.Number, value: '2'},
            {name: 'index3', type: Protocol.Runtime.PropertyPreviewType.Number, value: '3'},
            {name: 'index4', type: Protocol.Runtime.PropertyPreviewType.Number, value: '4'},
          ],
        },
        expected: '(15) [3: 4, index0: 0, index1: 1, index2: 2, index3: 3, index4: 4, …]',
      },
      {
        name: 'a8',
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
          description: 'Array(10)',
          overflow: false,
          properties: [
            {name: '0', type: Protocol.Runtime.PropertyPreviewType.Number, value: '0'},
            {name: '1', type: Protocol.Runtime.PropertyPreviewType.Number, value: '1'},
            {name: '2', type: Protocol.Runtime.PropertyPreviewType.Number, value: '2'},
            {name: '3', type: Protocol.Runtime.PropertyPreviewType.Number, value: '3'},
            {name: '4', type: Protocol.Runtime.PropertyPreviewType.Number, value: '4'},
            {name: '5', type: Protocol.Runtime.PropertyPreviewType.Number, value: '5'},
            {name: '6', type: Protocol.Runtime.PropertyPreviewType.Number, value: '6'},
            {name: '7', type: Protocol.Runtime.PropertyPreviewType.Number, value: '7'},
            {name: '8', type: Protocol.Runtime.PropertyPreviewType.Number, value: '8'},
            {name: '9', type: Protocol.Runtime.PropertyPreviewType.Number, value: '9'},
          ],
        },
        expected: '(10) [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]',
      },
      {
        name: 'a9',
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
          description: 'Array(11)',
          overflow: false,
          properties: [
            {name: '1', type: Protocol.Runtime.PropertyPreviewType.Number, value: '1'},
            {name: '2', type: Protocol.Runtime.PropertyPreviewType.Number, value: '2'},
            {name: '3', type: Protocol.Runtime.PropertyPreviewType.Number, value: '3'},
            {name: '4', type: Protocol.Runtime.PropertyPreviewType.Number, value: '4'},
            {name: '6', type: Protocol.Runtime.PropertyPreviewType.Number, value: '6'},
            {name: '7', type: Protocol.Runtime.PropertyPreviewType.Number, value: '7'},
            {name: '8', type: Protocol.Runtime.PropertyPreviewType.Number, value: '8'},
            {name: '9', type: Protocol.Runtime.PropertyPreviewType.Number, value: '9'},
            {name: 'foo', type: Protocol.Runtime.PropertyPreviewType.String, value: 'bar'},
          ],
        },
        expected: '(11) [empty, 1, 2, 3, 4, empty, 6, 7, 8, 9, empty, foo: \'bar\']',
      },
      {
        name: 'a10',
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          description: 'Array',
          overflow: false,
          properties: [],
        },
        expected: 'Array {}',
      },
      {
        name: 'object-with-functions-overflow',
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          description: 'Object',
          overflow: true,
          properties: [
            {name: 'func0', type: Protocol.Runtime.PropertyPreviewType.Function, value: ''},
            {name: 'func1', type: Protocol.Runtime.PropertyPreviewType.Function, value: ''},
            {name: 'func2', type: Protocol.Runtime.PropertyPreviewType.Function, value: ''},
            {name: 'func3', type: Protocol.Runtime.PropertyPreviewType.Function, value: ''},
            {name: 'func4', type: Protocol.Runtime.PropertyPreviewType.Function, value: ''},
          ],
        },
        expected: '{func0: ƒ, func1: ƒ, func2: ƒ, func3: ƒ, func4: ƒ, …}',
      },
    ];

    for (const {name, preview, expected} of scenarios) {
      const text = renderPreview(preview);
      const cleanText = text.replace(/\xa0/g, ' ');
      assert.strictEqual(cleanText, expected, `Scenario ${name} failed`);
    }
  });

  describe('ES6 Map and Set iterators', () => {
    const objectValuePreview: Protocol.Runtime.ObjectPreview = {
      type: Protocol.Runtime.ObjectPreviewType.Object,
      description: 'Object',
      overflow: false,
      properties: [],
    };
    const numberEntryPreview = (value: string): Protocol.Runtime.ObjectPreview => ({
      type: Protocol.Runtime.ObjectPreviewType.Number,
      description: value,
      overflow: false,
      properties: [],
    });

    function assertIteratorPreview(preview: Protocol.Runtime.ObjectPreview, expectedText: string,
                                   expectedObjectTitleCount: number): void {
      const container = document.createElement('div');
      render(formatter.renderObjectPreview(preview), container);
      const cleanText = (container.textContent || '').replace(/\xa0/g, ' ');
      assert.strictEqual(cleanText, expectedText);
      assert.lengthOf(container.querySelectorAll('span[title="Object"]'), expectedObjectTitleCount);
    }

    it('formats collapsed MapIterator previews', () => {
      assertIteratorPreview(
          {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            subtype: Protocol.Runtime.ObjectPreviewSubtype.Iterator,
            description: 'MapIterator',
            overflow: false,
            properties: [],
            entries: [{value: numberEntryPreview('41')}, {value: objectValuePreview}],
          },
          'MapIterator {41, {…}}',
          1,
      );
      assertIteratorPreview(
          {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            subtype: Protocol.Runtime.ObjectPreviewSubtype.Iterator,
            description: 'MapIterator',
            overflow: false,
            properties: [],
            entries: [{value: numberEntryPreview('42')}, {value: objectValuePreview}],
          },
          'MapIterator {42, {…}}',
          1,
      );
      assertIteratorPreview(
          {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            subtype: Protocol.Runtime.ObjectPreviewSubtype.Iterator,
            description: 'MapIterator',
            overflow: false,
            properties: [],
            entries: [
              {key: numberEntryPreview('41'), value: numberEntryPreview('42')},
              {key: objectValuePreview, value: objectValuePreview},
            ],
          },
          'MapIterator {41 => 42, {…} => {…}}',
          2,
      );
      assertIteratorPreview(
          {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            subtype: Protocol.Runtime.ObjectPreviewSubtype.Iterator,
            description: 'MapIterator',
            overflow: false,
            properties: [],
            entries: [{value: objectValuePreview}],
          },
          'MapIterator {{…}}',
          1,
      );
    });

    it('formats collapsed SetIterator previews', () => {
      // Set.prototype.keys and Set.prototype.values are identical and emit the same SetIterator preview.
      assertIteratorPreview(
          {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            subtype: Protocol.Runtime.ObjectPreviewSubtype.Iterator,
            description: 'SetIterator',
            overflow: false,
            properties: [],
            entries: [{value: numberEntryPreview('41')}, {value: objectValuePreview}],
          },
          'SetIterator {41, {…}}',
          1,
      );
      assertIteratorPreview(
          {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            subtype: Protocol.Runtime.ObjectPreviewSubtype.Iterator,
            description: 'SetIterator',
            overflow: false,
            properties: [],
            entries: [
              {key: numberEntryPreview('41'), value: numberEntryPreview('41')},
              {key: objectValuePreview, value: objectValuePreview},
            ],
          },
          'SetIterator {41 => 41, {…} => {…}}',
          2,
      );
      assertIteratorPreview(
          {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            subtype: Protocol.Runtime.ObjectPreviewSubtype.Iterator,
            description: 'SetIterator',
            overflow: false,
            properties: [],
            entries: [{value: objectValuePreview}],
          },
          'SetIterator {{…}}',
          1,
      );
    });

    it('formats wrapper array previews with iterator elements', () => {
      for (const [description, expected] of [['MapIterator', '[MapIterator]'], ['SetIterator', '[SetIterator]']] as
           const) {
        const arrayPreview: Protocol.Runtime.ObjectPreview = {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
          description: 'Array(1)',
          overflow: false,
          properties: [{
            name: '0',
            type: Protocol.Runtime.PropertyPreviewType.Object,
            subtype: Protocol.Runtime.PropertyPreviewSubtype.Iterator,
            value: description,
          }],
        };
        assert.strictEqual(renderPreview(arrayPreview).replace(/\xa0/g, ' '), expected);
      }
    });

    it('formats internal#entry previews without outer braces', () => {
      const internalEntrySubtype = 'internal#entry' as Protocol.Runtime.ObjectPreviewSubtype;
      for (const description of ['{41 => 42}', '{Object => Object}', '{41 => 41}']) {
        const entryPreview: Protocol.Runtime.ObjectPreview = {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: internalEntrySubtype,
          description,
          overflow: false,
          properties: [],
        };
        assert.strictEqual(renderPreview(entryPreview).replace(/\xa0/g, ' '), description);
      }
    });
  });

  describe('console preview formatting and CSS classes', () => {
    function assertObjectPreview(
        preview: Protocol.Runtime.ObjectPreview,
        options: {
          previewText: string,
          names: string[],
          values: Array<{className: string, text: string, title?: string}>,
          description?: string,
          nodeTagNames?: string[],
        },
        ): void {
      const container = document.createElement('div');
      render(formatter.renderObjectPreview(preview), container);
      assert.strictEqual(container.querySelector('.object-description')?.textContent, options.description);
      assert.strictEqual(container.querySelector('.object-properties-preview')?.textContent, options.previewText);
      assert.deepEqual(
          [...container.querySelectorAll('.object-properties-preview > .name')].map(el => el.textContent),
          options.names,
      );
      const valueSpans = [...container.querySelectorAll<HTMLElement>('.object-properties-preview > span:not(.name)')];
      assert.deepEqual(
          valueSpans.map(span => ({
                           className: span.className,
                           text: span.textContent,
                           ...(span.hasAttribute('title') ? {title: span.getAttribute('title') ?? undefined} : {}),
                         })),
          options.values,
      );
      if (options.nodeTagNames) {
        assert.deepEqual(
            [...container.querySelectorAll('.object-value-node > .webkit-html-tag-name')].map(el => el.textContent),
            options.nodeTagNames,
        );
      }
    }

    it('formats sparse array previews with accessor and empty slot classes', () => {
      assertObjectPreview(
          {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
            description: 'Array(6)',
            overflow: false,
            properties: [
              {name: '0', type: Protocol.Runtime.PropertyPreviewType.Number, value: '1'},
              {name: '3', type: Protocol.Runtime.PropertyPreviewType.Number, value: '2'},
              {name: '4', type: Protocol.Runtime.PropertyPreviewType.Accessor},
            ],
          },
          {
            description: '(6)\xA0',
            previewText: '[1, empty × 2, 2, (...), empty]',
            names: [],
            values: [
              {className: 'object-value-number', text: '1'},
              {className: 'object-value-undefined', text: 'empty × 2'},
              {className: 'object-value-number', text: '2'},
              {className: 'object-value-accessor', text: '(...)', title: 'The property is computed with a getter'},
              {className: 'object-value-undefined', text: 'empty'},
            ],
          },
      );
    });

    it('omits accessor properties in plain object previews', () => {
      assertObjectPreview(
          {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            description: 'Object',
            overflow: false,
            properties: [
              {name: 'a', type: Protocol.Runtime.PropertyPreviewType.Number, value: '1'},
              {name: 'foo', type: Protocol.Runtime.PropertyPreviewType.Accessor},
            ],
          },
          {
            previewText: '{a: 1}',
            names: ['a'],
            values: [{className: 'object-value-number', text: '1'}],
          },
      );
    });

    it('formats string and special numeric property values with expected classes', () => {
      assertObjectPreview(
          {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            description: 'Object',
            overflow: false,
            properties: [
              {name: 'str', type: Protocol.Runtime.PropertyPreviewType.String, value: ''},
              {name: 'nan', type: Protocol.Runtime.PropertyPreviewType.Number, value: 'NaN'},
              {name: 'posInf', type: Protocol.Runtime.PropertyPreviewType.Number, value: 'Infinity'},
              {name: 'negInf', type: Protocol.Runtime.PropertyPreviewType.Number, value: '-Infinity'},
              {name: 'negZero', type: Protocol.Runtime.PropertyPreviewType.Number, value: '-0'},
            ],
          },
          {
            previewText: '{str: \'\', nan: NaN, posInf: Infinity, negInf: -Infinity, negZero: -0}',
            names: ['str', 'nan', 'posInf', 'negInf', 'negZero'],
            values: [
              {className: 'object-value-string', text: '\'\'', title: ''},
              {className: 'object-value-number', text: 'NaN'},
              {className: 'object-value-number', text: 'Infinity'},
              {className: 'object-value-number', text: '-Infinity'},
              {className: 'object-value-number', text: '-0'},
            ],
          },
      );
    });

    it('formats null, undefined, RegExp, and boolean property values with expected classes', () => {
      assertObjectPreview(
          {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            description: 'Object',
            overflow: false,
            properties: [
              {
                name: 'null',
                type: Protocol.Runtime.PropertyPreviewType.Object,
                subtype: Protocol.Runtime.PropertyPreviewSubtype.Null,
                value: 'null',
              },
              {name: 'undef', type: Protocol.Runtime.PropertyPreviewType.Undefined, value: 'undefined'},
              {
                name: 're',
                type: Protocol.Runtime.PropertyPreviewType.Object,
                subtype: Protocol.Runtime.PropertyPreviewSubtype.Regexp,
                value: '/^[regexp]$/g',
              },
              {
                name: 'constructedRe',
                type: Protocol.Runtime.PropertyPreviewType.Object,
                subtype: Protocol.Runtime.PropertyPreviewSubtype.Regexp,
                value: '/foo\\/bar/',
              },
              {name: 'bool', type: Protocol.Runtime.PropertyPreviewType.Boolean, value: 'false'},
            ],
          },
          {
            previewText: '{null: null, undef: undefined, re: /^[regexp]$/g, constructedRe: /foo\\/bar/, bool: false}',
            names: ['null', 'undef', 're', 'constructedRe', 'bool'],
            values: [
              {className: 'object-value-null', text: 'null'},
              {className: 'object-value-undefined', text: 'undefined'},
              {className: 'object-value-regexp', text: '/^[regexp]$/g'},
              {className: 'object-value-regexp', text: '/foo\\/bar/'},
              {className: 'object-value-boolean', text: 'false'},
            ],
          },
      );
    });

    it('formats Proxy previews with object-description', () => {
      assertObjectPreview(
          {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            subtype: Protocol.Runtime.ObjectPreviewSubtype.Proxy,
            description: 'Proxy(Object)',
            overflow: false,
            properties: [{name: 'a', type: Protocol.Runtime.PropertyPreviewType.Number, value: '1'}],
          },
          {
            description: 'Proxy(Object)\xA0',
            previewText: '{a: 1}',
            names: ['a'],
            values: [{className: 'object-value-number', text: '1'}],
          },
      );
    });

    it('formats HTMLAllCollection previews with webkit-html-tag-name spans', () => {
      assertObjectPreview(
          {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
            description: 'HTMLAllCollection(4)',
            overflow: false,
            properties: [
              {
                name: '0',
                type: Protocol.Runtime.PropertyPreviewType.Object,
                subtype: Protocol.Runtime.PropertyPreviewSubtype.Node,
                value: 'html',
              },
              {
                name: '1',
                type: Protocol.Runtime.PropertyPreviewType.Object,
                subtype: Protocol.Runtime.PropertyPreviewSubtype.Node,
                value: 'head',
              },
              {
                name: '2',
                type: Protocol.Runtime.PropertyPreviewType.Object,
                subtype: Protocol.Runtime.PropertyPreviewSubtype.Node,
                value: 'base',
              },
              {
                name: '3',
                type: Protocol.Runtime.PropertyPreviewType.Object,
                subtype: Protocol.Runtime.PropertyPreviewSubtype.Node,
                value: 'body',
              },
            ],
          },
          {
            description: 'HTMLAllCollection(4)\xA0',
            previewText: '[html, head, base, body]',
            names: [],
            values: [
              {className: 'object-value-node', text: 'html'},
              {className: 'object-value-node', text: 'head'},
              {className: 'object-value-node', text: 'base'},
              {className: 'object-value-node', text: 'body'},
            ],
            nodeTagNames: ['html', 'head', 'base', 'body'],
          },
      );
    });

    it('formats nested array slice item previews with expected value classes', () => {
      const truncatedErrorValue =
          'Error: custom error with link www.chromium.org\n    at test://evaluations/0/console-format-classes.j…';
      assertObjectPreview(
          {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
            description: 'Array(7)',
            overflow: false,
            properties: [
              {
                name: '0',
                type: Protocol.Runtime.PropertyPreviewType.Object,
                subtype: Protocol.Runtime.PropertyPreviewSubtype.Error,
                value: truncatedErrorValue,
              },
              {
                name: '1',
                type: Protocol.Runtime.PropertyPreviewType.Object,
                subtype: Protocol.Runtime.PropertyPreviewSubtype.Array,
                value: 'Array(6)',
              },
              {name: '2', type: Protocol.Runtime.PropertyPreviewType.Object, value: 'Object'},
              {name: '3', type: Protocol.Runtime.PropertyPreviewType.Object, value: 'Object'},
              {name: '4', type: Protocol.Runtime.PropertyPreviewType.Object, value: 'Object'},
              {
                name: '5',
                type: Protocol.Runtime.PropertyPreviewType.Object,
                subtype: Protocol.Runtime.PropertyPreviewSubtype.Proxy,
                value: 'Proxy(Object)',
              },
              {
                name: '6',
                type: Protocol.Runtime.PropertyPreviewType.Object,
                subtype: Protocol.Runtime.PropertyPreviewSubtype.Array,
                value: 'HTMLAllCollection(4)',
              },
            ],
          },
          {
            description: '(7)\xA0',
            previewText: `[${truncatedErrorValue}, Array(6), {…}, {…}, {…}, Proxy(Object), HTMLAllCollection(4)]`,
            names: [],
            values: [
              {className: 'object-value-error', text: truncatedErrorValue},
              {className: 'object-value-array', text: 'Array(6)'},
              {className: 'object-value-object', text: '{…}', title: 'Object'},
              {className: 'object-value-object', text: '{…}', title: 'Object'},
              {className: 'object-value-object', text: '{…}', title: 'Object'},
              {className: 'object-value-proxy', text: 'Proxy(Object)'},
              {className: 'object-value-array', text: 'HTMLAllCollection(4)'},
            ],
          },
      );
    });
  });
});
