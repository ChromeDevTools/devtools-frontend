// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  CONSOLE_ALL_MESSAGES_SELECTOR,
  CONSOLE_MESSAGE_WRAPPER_SELECTOR,
  navigateToConsoleTab,
} from '../helpers/console-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';

interface ConsoleDirCase {
  description: string;
  script: string;
  expected: string[][];
}

const SYMBOL_OBJECT_SETUP = `
  var obj = new Object();
  obj["a"] = 1;
  obj[Symbol()] = 2;
  obj[Symbol("a")] = 3;
  obj[Symbol("a")] = Symbol.iterator;
  obj[Symbol.iterator] = Symbol("foo");
`;

const FOO_CLASS_SETUP = `
  class FooClass {
    jump(x) { return 1 }
    badArrow(x = a => 2) { return "looooooooooooooooooooooooooooooooooooooooooooooooooooong" }
  }
  var fooInstance = new FooClass();
`;

const CONSOLE_DIR_CASES: ConsoleDirCase[] = [
  {
    description: 'formats Symbol properties and standalone Symbol values with console.dir',
    script: `(() => {
      ${SYMBOL_OBJECT_SETUP}
      console.dir(obj);

      // This used to crash in debug build.
      console.dir(Symbol());
    })()`,
    expected: [
      [
        'Object',
        '    a: 1',
        '    Symbol(): 2',
        '    Symbol(Symbol.iterator): Symbol(foo)',
        '    Symbol(a): 3',
        '    Symbol(a): Symbol(Symbol.iterator)',
        '    [[Prototype]]: Object',
      ],
      [
        'Symbol()',
      ],
    ],
  },
  {
    description: 'formats Map, WeakMap, Set, and WeakSet entries with console.dir',
    script: `(() => {
      ${SYMBOL_OBJECT_SETUP}
      [new Map(), new WeakMap()].forEach(function(m) {
        m.set(obj, {foo: 1});
        console.dir(m);
      });
      [new Set(), new WeakSet()].forEach(function(s) {
        s.add(obj);
        console.dir(s);
      });
    })()`,
    expected: [
      [
        'Map(1)',
        '    [[Entries]]',
        '        0: {Object => Object}',
        '    size: 1',
        '    [[Prototype]]: Map',
      ],
      [
        'WeakMap',
        '    [[Entries]]',
        '        0: {Object => Object}',
        '    [[Prototype]]: WeakMap',
      ],
      [
        'Set(1)',
        '    [[Entries]]',
        '        0: Object',
        '    size: 1',
        '    [[Prototype]]: Set',
      ],
      [
        'WeakSet',
        '    [[Entries]]',
        '        0: Object',
        '    [[Prototype]]: WeakSet',
      ],
    ],
  },
  {
    description: 'formats circular Set references and empty WeakMap entries with console.dir',
    script: `(() => {
      // Test circular dependency by entries.
      var s1 = new Set();
      var s2 = new Set();
      s1.add(s2);
      s2.add(s1);
      console.dir(s1);

      // Test "No Entries" placeholder.
      console.dir(new WeakMap());
    })()`,
    expected: [
      [
        'Set(1)',
        '    [[Entries]]',
        '        0: Set(1)',
        '    size: 1',
        '    [[Prototype]]: Set',
      ],
      [
        'WeakMap',
        '    [[Entries]]',
        '        No properties',
        '    [[Prototype]]: WeakMap',
      ],
    ],
  },
  {
    description: 'formats Map iterators with console.dir',
    script: `(() => {
      ${SYMBOL_OBJECT_SETUP}
      // Test Map iterators.
      var m = new Map();
      m.set(obj, {foo: 1});
      console.dir(m.keys());
      console.dir(m.values());
      console.dir(m.entries());
    })()`,
    expected: [
      [
        'MapIterator',
        '    [[Entries]]',
        '        0: Object',
        '    constructor: ƒ Iterator()',
        '    [[Prototype]]: Map Iterator',
        '    [[IteratorHasMore]]: true',
        '    [[IteratorIndex]]: 0',
        '    [[IteratorKind]]: "keys"',
      ],
      [
        'MapIterator',
        '    [[Entries]]',
        '        0: Object',
        '    constructor: ƒ Iterator()',
        '    [[Prototype]]: Map Iterator',
        '    [[IteratorHasMore]]: true',
        '    [[IteratorIndex]]: 0',
        '    [[IteratorKind]]: "values"',
      ],
      [
        'MapIterator',
        '    [[Entries]]',
        '        0: {Object => Object}',
        '    constructor: ƒ Iterator()',
        '    [[Prototype]]: Map Iterator',
        '    [[IteratorHasMore]]: true',
        '    [[IteratorIndex]]: 0',
        '    [[IteratorKind]]: "entries"',
      ],
    ],
  },
  {
    description: 'formats Set iterators with console.dir',
    script: `(() => {
      ${SYMBOL_OBJECT_SETUP}
      // Test Set iterators.
      var s = new Set();
      s.add(obj);
      console.dir(s.keys());
      console.dir(s.values());
      console.dir(s.entries());
    })()`,
    expected: [
      [
        'SetIterator',
        '    [[Entries]]',
        '        0: Object',
        '    constructor: ƒ Iterator()',
        '    [[Prototype]]: Set Iterator',
        '    [[IteratorHasMore]]: true',
        '    [[IteratorIndex]]: 0',
        '    [[IteratorKind]]: "values"',
      ],
      [
        'SetIterator',
        '    [[Entries]]',
        '        0: Object',
        '    constructor: ƒ Iterator()',
        '    [[Prototype]]: Set Iterator',
        '    [[IteratorHasMore]]: true',
        '    [[IteratorIndex]]: 0',
        '    [[IteratorKind]]: "values"',
      ],
      [
        'SetIterator',
        '    [[Entries]]',
        '        0: {Object => Object}',
        '    constructor: ƒ Iterator()',
        '    [[Prototype]]: Set Iterator',
        '    [[IteratorHasMore]]: true',
        '    [[IteratorIndex]]: 0',
        '    [[IteratorKind]]: "entries"',
      ],
    ],
  },
  {
    description: 'formats ES6 class, arrow, rest, and destructured function signatures with console.dir',
    script: `(() => {
      ${FOO_CLASS_SETUP}
      var fns = [
        class{method(){ return 1 }},
        class        classWithWhitespace     {       method(){ return 1 }     },
        FooClass,
        fooInstance.jump,
        class BarClass extends FooClass{},
        class BarClass2 extends class base{} {},
        class BarClass3 extends function base2(a, b) {} {},
        _ => { return 1 },
        (x) => { return 1 },
        (x, y, z) => { return 1 },
        ({}) => { return 1 },
        ([]) => { return 1 },
        () => { return "short" },
        () => { return "looooooooooooooooooooooooooooooooooooooooooooooooooooong" },
        (...x) => { return 1 },
        (x, y, ...z) => { return 1 },
        function (...x) { return 1 },
        function (x, y, ...z) { return 1 },
        function({a}){ return 1 },
        function([a]){ return 1 },
        function({a, b}){ return 1 },
        function(...{a}){ return 1 },
        function(a = (1), b){ return 1 },
        function(a = {x: (1)}, b){ return 1 },
        function(a = (x) => { return 1 }, b){ return 2 },
        function({a: b}){ return 1 },
        function(c = ")", {a: b}){ return 1 }
      ];
      console.dir(fns);
    })()`,
    expected: [
      [
        'Array(27)',
        '    0: class ',
        '    1: class classWithWhitespace',
        '    2: class FooClass',
        '    3: ƒ jump(x)',
        '    4: class BarClass',
        '    5: class BarClass2',
        '    6: class BarClass3',
        '    7: _ => { return 1 }',
        '    8: (x) => { return 1 }',
        '    9: (x, y, z) => { return 1 }',
        '    10: ({}) => { return 1 }',
        '    11: ([]) => { return 1 }',
        '    12: () => { return "short" }',
        '    13: () => {\u2026}',
        '    14: (...x) => { return 1 }',
        '    15: (x, y, ...z) => { return 1 }',
        '    16: ƒ (...x)',
        '    17: ƒ (x, y, ...z)',
        '    18: ƒ ({a})',
        '    19: ƒ ([a])',
        '    20: ƒ ({a, b})',
        '    21: ƒ (...{a})',
        '    22: ƒ (a = (1), b)',
        '    23: ƒ (a = {x: (1)}, b)',
        '    24: ƒ (a = (x) => { return 1 }, b)',
        '    25: ƒ ({a: b})',
        '    26: ƒ (c = ")", {a: b})',
        '    length: 27',
        '    [[Prototype]]: Array(0)',
      ],
    ],
  },
  {
    description: 'formats ES6 default-parameter edge-case function signatures with console.dir',
    script: `(() => {
      ${FOO_CLASS_SETUP}
      var badFns = [
        fooInstance.badArrow,
        function(a = ") {", b){ return 1 },
        function(a = function(){ return 1 }, b){ return 2 },
        function(a = class{ constructor(){} }){ return 2 }
      ];
      console.dir(badFns);
    })()`,
    expected: [
      [
        'Array(4)',
        '    0: badArrow(x = a => {\u2026}',
        '    1: ƒ (a = ")',
        '    2: ƒ (a = function()',
        '    3: ƒ (a = class{ constructor()',
        '    length: 4',
        '    [[Prototype]]: Array(0)',
      ],
    ],
  },
];

async function expandAndGetConsoleDirMessages(
    devToolsPage: DevToolsPage,
    expectedMessageCount: number,
    ): Promise<string[][]> {
  await devToolsPage.waitForFunction(async () => {
    return await devToolsPage.evaluate((textSelector: string, wrapperSelector: string, count: number) => {
      const elements = Array.from(document.querySelectorAll(textSelector));
      if (elements.length !== count || !elements.every(node => (node.deepTextContent() ?? '').trim().length > 0)) {
        return false;
      }
      const wrappers = Array.from(document.querySelectorAll(wrapperSelector));
      if (wrappers.length !== count) {
        return false;
      }
      return wrappers.every(wrapper => {
        const tree = wrapper.querySelector('devtools-tree');
        return !tree ||
            tree.shadowRoot?.querySelector('.object-properties-section-root-element')?.getAttribute('aria-expanded') ===
            'false';
      });
    }, CONSOLE_ALL_MESSAGES_SELECTOR, CONSOLE_MESSAGE_WRAPPER_SELECTOR, expectedMessageCount);
  });

  const wrappers = await devToolsPage.$$(CONSOLE_MESSAGE_WRAPPER_SELECTOR);
  try {
    assert.lengthOf(wrappers, expectedMessageCount);
    const results: string[][] = [];

    for (let i = 0; i < wrappers.length; ++i) {
      const wrapper = wrappers[i];
      const hasTree = await wrapper.evaluate(node => Boolean(node.querySelector('devtools-tree')));
      if (!hasTree) {
        const plainText = await wrapper.evaluate(
            node =>
                (node.querySelector('.console-message-text')?.deepTextContent() ?? '').replace(/\u200b/g, '').trim());
        assert.isNotEmpty(plainText);
        results.push([plainText]);
        continue;
      }

      const clicked = await devToolsPage.click('.object-properties-section-root-element', {root: wrapper});
      await clicked.dispose();

      const lines = await devToolsPage.waitForFunction(async () => {
        return await wrapper.evaluate(node => {
          const shadow = node.querySelector('devtools-tree')?.shadowRoot;
          if (!shadow) {
            return undefined;
          }
          const treeItemSelector = 'li[role="treeitem"]:not(.object-properties-filter-item)';
          if (!shadow.querySelector(
                  `.object-properties-section-root-element[aria-expanded="true"] ~ ol.expanded > ${treeItemSelector}`,
                  )) {
            return undefined;
          }
          const entriesSelector = 'li[data-object-property-name-for-test="[[Entries]]"]';
          if (shadow.querySelector(entriesSelector) &&
              !shadow.querySelector(
                  `${entriesSelector}[aria-expanded="true"] ~ ol.expanded > ${treeItemSelector}`,
                  )) {
            return undefined;
          }

          const rendered = Array.from(shadow.querySelectorAll(treeItemSelector)).map(item => {
            let depth = 0;
            for (let parent = item.parentElement; parent; parent = parent.parentElement) {
              if (parent.tagName === 'OL' && parent.classList.contains('expanded')) {
                depth++;
              }
            }
            return {
              depth,
              text: item.deepTextContent().replace(/\u200b/g, ''),
            };
          });
          if (rendered.length <= 1 || rendered.some(entry => entry.text.trim() === '')) {
            return undefined;
          }
          return rendered.map(entry => `${'    '.repeat(entry.depth)}${entry.text}`);
        });
      }, undefined, `Waiting for console.dir message ${i} to expand`);
      results.push(lines);
    }

    return results;
  } finally {
    await Promise.all(wrappers.map(wrapper => wrapper.dispose()));
  }
}

describe('The Console Tab', () => {
  for (const {description, script, expected} of CONSOLE_DIR_CASES) {
    it(description, async ({devToolsPage, inspectedPage}) => {
      await navigateToConsoleTab(devToolsPage);
      await inspectedPage.evaluate(script);
      const messages = await expandAndGetConsoleDirMessages(devToolsPage, expected.length);
      assert.deepEqual(messages, expected);
    });
  }
});
