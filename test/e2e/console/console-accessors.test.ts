// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  CONSOLE_TAB_SELECTOR,
  focusConsolePrompt,
  typeIntoConsole,
} from '../helpers/console-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';

async function waitForPropertyText(
    devToolsPage: DevToolsPage,
    propertyName: string,
    root: Awaited<ReturnType<DevToolsPage['waitFor']>>,
    ): Promise<string> {
  return await devToolsPage.waitForFunction(async () => {
    const element =
        await devToolsPage.$(`li[data-object-property-name-for-test="${propertyName}"] .name-and-value`, root);
    const text = await element?.evaluate(el => el.textContent ?? '');
    return text || undefined;
  });
}

describe('The Console Tab', () => {
  it('correctly expands getters on string properties', async ({devToolsPage}) => {
    await devToolsPage.click(CONSOLE_TAB_SELECTOR);
    await focusConsolePrompt(devToolsPage);

    await typeIntoConsole(devToolsPage, 'new class ClassWithStringGetter { get x() { return 84 / 2; }}');

    await devToolsPage.click('.console-view-object-properties-section');
    await devToolsPage.click('.object-value-calculate-value-button');

    const value = await devToolsPage.waitFor('.object-value-number').then(e => e.evaluate(e => e.textContent));
    assert.strictEqual(value, '42');
  });

  it('correctly expands getters on symbol properties', async ({devToolsPage}) => {
    await devToolsPage.click(CONSOLE_TAB_SELECTOR);
    await focusConsolePrompt(devToolsPage);

    await typeIntoConsole(devToolsPage, 'new class ClassWithSymbolGetter { get [Symbol("foo")]() { return 21 + 21; }}');

    await devToolsPage.click('.console-view-object-properties-section');
    await devToolsPage.click('.object-value-calculate-value-button');

    const value = await devToolsPage.waitFor('.object-value-number').then(e => e.evaluate(e => e.textContent));
    assert.strictEqual(value, '42');
  });

  it('correctly expands private getters', async ({devToolsPage}) => {
    await devToolsPage.click(CONSOLE_TAB_SELECTOR);
    await focusConsolePrompt(devToolsPage);

    await typeIntoConsole(devToolsPage, 'new class ClassWithPrivateGetter { get #x() { return 21 << 1; }}');

    await devToolsPage.click('.console-view-object-properties-section');
    await devToolsPage.click('.object-value-calculate-value-button');

    const value = await devToolsPage.waitFor('.object-value-number').then(e => e.evaluate(e => e.textContent));
    assert.strictEqual(value, '42');
  });

  it('invokes prototype getters on the object instance across prototype chains',
     async ({devToolsPage, inspectedPage}) => {
       await devToolsPage.click(CONSOLE_TAB_SELECTOR);
       await focusConsolePrompt(devToolsPage);

       await inspectedPage.evaluate(`
      (() => {
        var A = function() { this.value = 239; };
        A.prototype = {
          constructor: A,
          get foo() {
            return this.value;
          },
        };
        var B = function() { A.call(this); };
        B.prototype = {
          constructor: B,
          __proto__: A.prototype,
        };
        console.log(new B());
      })()
    `);

       const root = await devToolsPage.waitFor('.console-view-object-properties-section');
       await devToolsPage.click('.console-view-object-properties-section');

       const rootChildren = await devToolsPage.waitFor('li.parent[aria-expanded="true"] ~ ol.expanded', root);
       const protoAHeaderText = await waitForPropertyText(devToolsPage, '[[Prototype]]', rootChildren);
       assert.strictEqual(protoAHeaderText, '[[Prototype]]: A');
       await devToolsPage.click('li[data-object-property-name-for-test="[[Prototype]]"]', {root: rootChildren});

       const protoAChildren = await devToolsPage.waitFor(
           'li[data-object-property-name-for-test="[[Prototype]]"][aria-expanded="true"] ~ ol.expanded', rootChildren);
       const protoObjHeaderText = await waitForPropertyText(devToolsPage, '[[Prototype]]', protoAChildren);
       assert.strictEqual(protoObjHeaderText, '[[Prototype]]: Object');
       await devToolsPage.click('li[data-object-property-name-for-test="[[Prototype]]"]', {root: protoAChildren});

       const protoObjectChildren = await devToolsPage.waitFor(
           'li[data-object-property-name-for-test="[[Prototype]]"][aria-expanded="true"] ~ ol.expanded',
           protoAChildren);
       const [ownValueText, protoAConstructorText, protoObjConstructorText, getFooText, protoBaseText] =
           await Promise.all([
             waitForPropertyText(devToolsPage, 'value', rootChildren),
             waitForPropertyText(devToolsPage, 'constructor', protoAChildren),
             waitForPropertyText(devToolsPage, 'constructor', protoObjectChildren),
             waitForPropertyText(devToolsPage, 'get foo', protoObjectChildren),
             waitForPropertyText(devToolsPage, '[[Prototype]]', protoObjectChildren),
           ]);
       assert.strictEqual(ownValueText, 'value: 239');
       assert.strictEqual(protoAConstructorText, 'constructor: ƒ ()');
       assert.strictEqual(protoObjConstructorText, 'constructor: ƒ ()');
       assert.strictEqual(getFooText, 'get foo: ƒ foo()');
       assert.strictEqual(protoBaseText, '[[Prototype]]: Object');

       const calculateButtonSelector =
           'li[data-object-property-name-for-test="foo"] .object-value-calculate-value-button';
       await devToolsPage.waitForFunction(async () => {
         const buttons = await devToolsPage.$$(calculateButtonSelector, root);
         return buttons.length === 3 ? true : undefined;
       });
       for (let remaining = 2; remaining >= 0; --remaining) {
         await devToolsPage.click(calculateButtonSelector, {root});
         await devToolsPage.waitForFunction(async () => {
           const buttons = await devToolsPage.$$(calculateButtonSelector, root);
           return buttons.length === remaining;
         });
       }

       const fooTexts = await devToolsPage.waitForFunction(async () => {
         const buttons = await devToolsPage.$$(calculateButtonSelector, root);
         if (buttons.length > 0) {
           return undefined;
         }
         const items = await devToolsPage.$$('li[data-object-property-name-for-test="foo"] .name-and-value', root);
         if (items.length !== 3) {
           return undefined;
         }
         const texts = await Promise.all(items.map(el => el.evaluate(node => node.textContent ?? '')));
         return texts.every(Boolean) ? texts : undefined;
       });
       assert.deepEqual(fooTexts, ['foo: 239', 'foo: 239', 'foo: 239']);
     });
});
