// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {expectError} from '../../conductor/events.js';
import {describe, it} from '../conductor/mocha-interface.js';
import {
  CONSOLE_ALL_MESSAGES_SELECTOR,
  getConsoleMessages,
  getCurrentConsoleMessages,
  navigateToConsoleTab,
  showVerboseMessages,
  waitForConsoleMessagesToBeNonEmpty,
} from '../helpers/console-helpers.js';

describe('The Console Tab', () => {
  it('shows BigInts formatted', async ({devToolsPage, inspectedPage}) => {
    const messages = await getConsoleMessages(devToolsPage, inspectedPage, 'big-int', false,
                                              () => waitForConsoleMessagesToBeNonEmpty(devToolsPage, 5));

    assert.deepEqual(messages, [
      '1n',
      'BigInt\xA0{2n}',
      '[1n]',
      '[BigInt]',
      'null 1n BigInt\xA0{2n}',
    ]);
  });

  it('shows uncaught promises', async ({devToolsPage, inspectedPage}) => {
    const messages = await getConsoleMessages(devToolsPage, inspectedPage, 'uncaught-promise', false,
                                              () => waitForConsoleMessagesToBeNonEmpty(devToolsPage, 2));

    assert.deepEqual(messages, [
      `Uncaught (in promise) Error: err1
    at uncaught-promise.html:7:18`,
      `Uncaught (in promise) Error: err2
    at uncaught-promise.html:25:10`,
      `Uncaught (in promise) NotFoundError: Failed to execute 'removeChild' on 'Node': The node to be removed is not a child of this node.
    at throwDOMException (uncaught-promise.html:40:7)
    at catcher (uncaught-promise.html:33:5)`,
    ]);
  });

  it('shows structured objects', async ({devToolsPage, inspectedPage}) => {
    const messages = await getConsoleMessages(devToolsPage, inspectedPage, 'structured-objects', false,
                                              () => waitForConsoleMessagesToBeNonEmpty(devToolsPage, 9));

    assert.deepEqual(messages, [
      '{}',
      'ƒ Object() { [native code] }',
      '{__defineGetter__: ƒ, __defineSetter__: ƒ, hasOwnProperty: ƒ, __lookupGetter__: ƒ, __lookupSetter__: ƒ,\xA0…}',
      '{foo: \'foo\'}',
      '{bar: \'bar\'}',
      '[\'test\']',
      '(10)\xA0[\'test\', \'test2\', empty × 2, \'test4\', empty × 5, foo: {…}]',
      '(200)\xA0[1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, …]',
      '(2)\xA0[1, Array(2)]',
    ]);
  });

  it('escapes and substitutes correctly', async ({devToolsPage, inspectedPage}) => {
    const messages = await getConsoleMessages(devToolsPage, inspectedPage, 'escaping', false,
                                              () => waitForConsoleMessagesToBeNonEmpty(devToolsPage, 9));

    assert.deepEqual(messages, [
      'Test for zero "0" in formatter',
      '% self-escape1 dummy',
      '%s self-escape2 dummy',
      '%ss self-escape3 dummy',
      '%sdummy%s self-escape4',
      '%%% self-escape5 dummy',
      '%dummy self-escape6',
      '(2)\xA0[\'test\', \'test2\']',
      'Array(2)',
    ]);
  });

  it('shows built-in objects', async ({devToolsPage, inspectedPage}) => {
    const messages = await getConsoleMessages(devToolsPage, inspectedPage, 'built-ins', false,
                                              () => waitForConsoleMessagesToBeNonEmpty(devToolsPage, 29));

    assert.deepEqual(messages, [
      '/^url\\(\\s*(?:(?:\"(?:[^\\\\\\\"]|(?:\\\\[\\da-f]{1,6}\\s?|\\.))*\"|\'(?:[^\\\\\\\']|(?:\\\\[\\da-f]{1,6}\\s?|\\.))*\')|(?:[!#$%&*-~\\w]|(?:\\\\[\\da-f]{1,6}\\s?|\\.))*)\\s*\\)/i',
      '/foo\\\\bar\\sbaz/i',
      'Error\n    at built-ins.html:13:17',
      'Error: My error message\n    at built-ins.html:16:28',
      'Error: my multiline\nerror message\n    at built-ins.html:19:37',
      'ƒ () { return 1; }',
      'ƒ () {\n    return 2;\n  }',
      'ƒ ( /**/ foo/**/, /*/**/bar,\n  /**/baz) {}',
      'Arguments(2)\xA0[1, \'2\', callee: (...), Symbol(Symbol.iterator): ƒ]',
      'Uint8Array\xA0[3, buffer: ArrayBuffer(1), byteLength: 1, byteOffset: 0, length: 1, Symbol(Symbol.toStringTag): \'Uint8Array\']',
      'Uint8Array(400)\xA0[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, …]',
      'Uint8Array(400000000)\xA0[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, …]',
      'Uint16Array(3)\xA0[1, 2, 3, buffer: ArrayBuffer(6), byteLength: 6, byteOffset: 0, length: 3, Symbol(Symbol.toStringTag): \'Uint16Array\']',
      'Promise\xA0{<rejected>: -0}',
      'Promise\xA0{<fulfilled>: 1}',
      'Promise\xA0{<pending>}',
      'Symbol()',
      'Symbol(a)',
      '{a: Symbol(), Symbol(a): 2}',
      'Map(1)\xA0{{…} => {…}}',
      'WeakMap\xA0{{…} => {…}}',
      'Set(1)\xA0{{…}}',
      'WeakSet\xA0{{…}}',
      'Map(1)\xA0{Map(1) => WeakMap}',
      'Map(1)\xA0{Map(0) => WeakMap}',
      'Set(1)\xA0{WeakSet}',
      'Set(1)\xA0{WeakSet}',
      'Map(6)\xA0{\' from str \' => \' to str \', undefined => undefined, null => null, 42 => 42, {…} => {…}, …}',
      'genFunction\xA0{<suspended>}',
    ]);
  });

  it('shows primitives', async ({devToolsPage, inspectedPage}) => {
    const messages = await getConsoleMessages(devToolsPage, inspectedPage, 'primitives', false,
                                              () => waitForConsoleMessagesToBeNonEmpty(devToolsPage, 15));

    assert.deepEqual(messages, [
      'null',
      'undefined',
      'NaN',
      '{}',
      '[ƒ]',
      '[\'test\']',
      'Infinity',
      '-Infinity',
      'Number\xA0{42}',
      'String\xA0{\'abc\'}',
      '0.12',
      '-0',
      'test',
      'test named \"test\"',
      'https://chromium.org',
      'Number\xA0{42, 1: \'foo\', a: \'bar\'}',
      'String\xA0{\'abc\', 3: \'foo\', 01: \'foo\', a: \'bar\'}',
    ]);
  });

  it('can handle prototype fields', async ({devToolsPage, inspectedPage}) => {
    const messages = await getConsoleMessages(devToolsPage, inspectedPage, 'prototypes', false,
                                              () => waitForConsoleMessagesToBeNonEmpty(devToolsPage, 13));

    assert.deepEqual(messages, [
      '{enumerableProp: 4, __underscoreEnumerableProp__: 5, __underscoreNonEnumerableProp: 2, abc: 3, getFoo: ƒ,\xA0…}',
      '{longSubNamespace: {…}}',
      'namespace.longSubNamespace.x.className\xA0{}',
      '{}',
      'ArrayLike\xA0{length: 5}',
      'ArrayLike\xA0{length: 4294967295}',
      'ArrayLike\xA0{length: -5}',
      'ArrayLike\xA0{length: 5.6}',
      'ArrayLike\xA0{length: NaN}',
      'ArrayLike\xA0{length: Infinity}',
      'ArrayLike\xA0{length: -0}',
      'ArrayLike\xA0{length: 4294967296}',
      'NonArrayWithLength\xA0{keys: Array(0)}',
    ]);
  });

  it('can show DOM interactions', async ({devToolsPage, inspectedPage}) => {
    const messages = await getConsoleMessages(devToolsPage, inspectedPage, 'dom-interactions', undefined, undefined);

    try {
      // Note depending on whether we got a remote object or not we have
      // slightly different representations of DOM. Both are correct.
      assert.deepEqual(messages, [
        '<div id=\u200b"p">\u200b</div>\u200b',
        'attr=\u200b""',
        'attr=\u200b"value"',
        'id=\u200b"first-child"',
        '#text',
        'HTMLCollection\xA0[select, sel: select]',
        'HTMLCollection\xA0[]',
        'HTMLOptionsCollection(2)\xA0[option, option, selectedIndex: 0]',
        'HTMLAllCollection(12)\xA0[html, head, body, div#first-child.c1.c2.c3, div#p, form, select, option, option, input, input, script, first-child: div#first-child.c1.c2.c3, p: div#p, sel: select, input: HTMLCollection(2)]',
        'HTMLFormControlsCollection(3)\xA0[select, input, input, sel: select, input: RadioNodeList(2)]',
        'RadioNodeList(2)\xA0[input, input, value: \'\']',
        'DOMTokenList(3)\xA0[\'c1\', \'c2\', \'c3\', value: \'c1 c2 c3\']',
        'NotFoundError: Failed to execute \'removeChild\' on \'Node\': The node to be removed is not a child of this node.',
      ]);
    } catch {
      assert.deepEqual(messages, [
        'div#p',
        'attr',
        'attr',
        'id',
        '#text',
        'HTMLCollection\xA0[select, sel: select]',
        'HTMLCollection\xA0[]',
        'HTMLOptionsCollection(2)\xA0[option, option, selectedIndex: 0]',
        'HTMLAllCollection(12)\xA0[html, head, body, div#first-child.c1.c2.c3, div#p, form, select, option, option, input, input, script, first-child: div#first-child.c1.c2.c3, p: div#p, sel: select, input: HTMLCollection(2)]',
        'HTMLFormControlsCollection(3)\xA0[select, input, input, sel: select, input: RadioNodeList(2)]',
        'RadioNodeList(2)\xA0[input, input, value: \'\']',
        'DOMTokenList(3)\xA0[\'c1\', \'c2\', \'c3\', value: \'c1 c2 c3\']',
        'NotFoundError: Failed to execute \'removeChild\' on \'Node\': The node to be removed is not a child of this node.',
      ]);
    }
  });

  it('can handle sourceURLs in exceptions', async ({devToolsPage, inspectedPage}) => {
    const messages = await getConsoleMessages(devToolsPage, inspectedPage, 'source-url-exceptions', false,
                                              () => waitForConsoleMessagesToBeNonEmpty(devToolsPage, 1));

    assert.deepEqual(messages, [
      `Uncaught ReferenceError: FAIL is not defined
    at foo (foo2.js:1:18)
    at source-url-exceptions.html:9:3`,
    ]);
  });

  it('can handle repeated messages from data URLs in exceptions', async ({devToolsPage, inspectedPage}) => {
    const messages = await getConsoleMessages(devToolsPage, inspectedPage, 'data-url-exceptions', false,
                                              () => waitForConsoleMessagesToBeNonEmpty(devToolsPage, 1));

    assert.deepEqual(messages, [
      'msg',  // 5 times from eval script, collapsed
      'msg',  // 5 times from data url script, collapsed
      `Uncaught Error: Failed
    at fail (data-url-exceptions.html:12:11)
    at foo1 (data:text/javascript…sgZm9vMSgpOyB9:1:19)
    at foo2 (data:text/javascript…sgZm9vMSgpOyB9:2:20)
    at bar1 (data:text/javascript…ogYmFyMigpOw==:1:19)
    at bar2 (data:text/javascript…ogYmFyMigpOw==:2:20)
    at data:text/javascript…AogYmFyMigpOw==:3:2`,
    ]);
  });

  it('can show stackoverflow exceptions', async ({devToolsPage, inspectedPage}) => {
    const messages = await getConsoleMessages(devToolsPage, inspectedPage, 'stack-overflow', false,
                                              () => waitForConsoleMessagesToBeNonEmpty(devToolsPage, 1));

    const expectedOld = `Uncaught RangeError: Maximum call stack size exceeded
    at boo (foo2.js:2:2)
    at boo (foo2.js:2:2)
    at boo (foo2.js:2:2)
    at boo (foo2.js:2:2)
    at boo (foo2.js:2:2)
    at boo (foo2.js:2:2)
    at boo (foo2.js:2:2)
    at boo (foo2.js:2:2)
    at boo (foo2.js:2:2)
    at boo (foo2.js:2:2)`;

    const expectedNew = `Uncaught RangeError: Maximum call stack size exceeded
    at boo (foo2.js:1:13)
    at boo (foo2.js:2:2)
    at boo (foo2.js:2:2)
    at boo (foo2.js:2:2)
    at boo (foo2.js:2:2)
    at boo (foo2.js:2:2)
    at boo (foo2.js:2:2)
    at boo (foo2.js:2:2)
    at boo (foo2.js:2:2)
    at boo (foo2.js:2:2)`;

    // V8 behavior changed: the top frame of a stack overflow exception may point to the function entry (line 1)
    // instead of the call site (line 2). We accept both to avoid flakiness across V8 versions.
    assert.isTrue(
        messages[0] === expectedOld || messages[0] === expectedNew,
        `Expected stack trace to match either old or new format. Actual:\n${messages[0]}`);
  });

  it('can show document.write messages', async ({devToolsPage, inspectedPage}) => {
    const messages = await getConsoleMessages(devToolsPage, inspectedPage, 'document-write', false,
                                              () => waitForConsoleMessagesToBeNonEmpty(devToolsPage, 2));

    assert.deepEqual(messages, [
      'script element',
      'document.write from onload',
    ]);
  });

  it('can show verbose promise unhandledrejections', async ({devToolsPage, inspectedPage}) => {
    await navigateToConsoleTab(devToolsPage);
    await showVerboseMessages(devToolsPage);
    await devToolsPage.waitFor('[aria-label="Log level: All levels"]');

    const messages = await getConsoleMessages(devToolsPage, inspectedPage, 'onunhandledrejection', false, async () => {
      await waitForConsoleMessagesToBeNonEmpty(devToolsPage, 5);
      await devToolsPage.waitFor('.console-message-text .symbolized-error-widget');
    });

    assert.deepEqual(messages, [
      'onunhandledrejection1',
      'onrejectionhandled1',
      'onunhandledrejection2',
      `Uncaught (in promise) Error: e
    at runSecondPromiseRejection (onunhandledrejection.html:23:44)`,
      'onrejectionhandled2',
    ]);
  });

  describe('shows messages from before', () => {
    it('iframe removal', async ({devToolsPage, inspectedPage}) => {
      const messages = await getConsoleMessages(devToolsPage, inspectedPage, 'navigation/after-removal', false,
                                                () => waitForConsoleMessagesToBeNonEmpty(devToolsPage, 3));

      assert.deepEqual(messages, [
        'A message with first argument string Second argument which should not be discarded',
        '2011 \'A message with first argument integer\'',
        'Window\xA0{window: Window, self: Window, document: document, name: \'\', location: Location,\xA0…} \'A message with first argument window\'',
      ]);
    });

    it('and after iframe navigation', async ({devToolsPage, inspectedPage}) => {
      const messages = await getConsoleMessages(devToolsPage, inspectedPage, 'navigation/after-navigation', false,
                                                () => waitForConsoleMessagesToBeNonEmpty(devToolsPage, 4));

      assert.deepEqual(messages, [
        'A message with first argument string Second argument which should not be discarded',
        '2011 \'A message with first argument integer\'',
        'Window\xA0{window: Window, self: Window, document: document, name: \'\', location: Location,\xA0…} \'A message with first argument window\'',
        'After iframe navigation.',
      ]);
    });
  });

  it('formats XML documents with preserved tag casing', async ({devToolsPage, inspectedPage}) => {
    await inspectedPage.goToResource('empty.html');
    await navigateToConsoleTab(devToolsPage);

    await inspectedPage.evaluate(() => {
      // eslint-disable-next-line no-console
      console.dirxml(new DOMParser().parseFromString('<MixedCase> Test </MixedCase>', 'text/xml'));
      const danglingNode = document.implementation.createDocument('', 'books');
      // eslint-disable-next-line no-console
      console.dirxml(danglingNode.createElement('Book'));
    });

    await waitForConsoleMessagesToBeNonEmpty(devToolsPage, 2);
    await devToolsPage.waitForFunction(async () => {
      const trees = await devToolsPage.$$('.console-message-text devtools-tree');
      return trees.length === 2;
    });
    const [documentTree, elementTree] = await devToolsPage.$$('.console-message-text devtools-tree');
    await Promise.all([
      devToolsPage.waitFor('li[role="treeitem"][aria-expanded="false"]', documentTree),
      devToolsPage.waitFor('li[role="treeitem"]', elementTree),
    ]);

    // Hovering and selecting a detached DOMParser document node triggers Overlay.highlightNode.
    const highlightErrorMessage =
        'Request Overlay.highlightNode failed. {"code":-32600,"message":"The node\'s document is not active"}';
    expectError(highlightErrorMessage);
    expectError(highlightErrorMessage);

    await devToolsPage.click('li[role="treeitem"][aria-expanded="false"]', {
      root: documentTree,
      clickOptions: {count: 2},
    });
    const messages = await devToolsPage.waitForFunction(async () => {
      return await devToolsPage.evaluate((selector: string) => {
        const messageElements = Array.from(document.querySelectorAll(selector));
        if (messageElements.length !== 2) {
          return undefined;
        }
        const documentTreeEl = messageElements[0].querySelector('devtools-tree');
        const expandedChild = documentTreeEl?.shadowRoot?.querySelector(
            'li[role="treeitem"][aria-expanded="true"] ~ ol.expanded li[role="treeitem"]',
        );
        if (!expandedChild || (expandedChild.deepTextContent() || '') === '') {
          return undefined;
        }
        const textContents = messageElements.map(message => message.deepTextContent() || '');
        return textContents.every(text => text !== '') ? textContents : undefined;
      }, CONSOLE_ALL_MESSAGES_SELECTOR);
    });
    assert.deepEqual(messages, [
      `#document (${inspectedPage.getResourcesPath()}/empty.html)<MixedCase>\u200b Test \u200b</MixedCase>\u200b`,
      '<Book>\u200b</Book>\u200b',
    ]);
  });

  it('formats object shorthand methods, getters, setters, and generators', async ({devToolsPage, inspectedPage}) => {
    await navigateToConsoleTab(devToolsPage);
    await inspectedPage.evaluate(`
      (() => {
        var object = {
          foo(a,b) {
            console.log(42);
          },
          boo: function(c,d) {
            console.log(42);
          },
          get baz() {},
          set baz(x) {},
          * gen() {}
        };
        console.log(object);
      })();
    `);

    await waitForConsoleMessagesToBeNonEmpty(devToolsPage, 1);
    const collapsedMessages = await getCurrentConsoleMessages(devToolsPage);
    assert.deepEqual(collapsedMessages, ['{foo: ƒ, boo: ƒ, gen: ƒ}']);

    const section = await devToolsPage.click('.console-view-object-properties-section');
    try {
      const protoRow = await devToolsPage.waitFor('li[data-object-property-name-for-test="[[Prototype]]"]', section);
      await protoRow.dispose();

      const rowTexts = await devToolsPage.waitForFunction(async () => {
        const rows = await devToolsPage.$$('li[data-object-property-name-for-test]', section);
        try {
          if (rows.length === 0) {
            return undefined;
          }
          const texts = await Promise.all(rows.map(row => row.evaluate(el => el.deepTextContent()?.trim() ?? '')));
          return texts.every(text => text.includes(': ')) ? texts : undefined;
        } finally {
          await Promise.all(rows.map(row => row.dispose()));
        }
      });
      assert.deepEqual(rowTexts, [
        'baz: (...)',
        'boo: ƒ (c,d)',
        'foo: ƒ foo(a,b)',
        'gen: ƒ* gen()',
        'get baz: ƒ baz()',
        'set baz: ƒ baz(x)',
        '[[Prototype]]: Object',
      ]);
    } finally {
      await section.dispose();
    }
  });
});
