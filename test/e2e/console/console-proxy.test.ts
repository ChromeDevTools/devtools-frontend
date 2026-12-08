// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/* eslint-disable no-console */

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {navigateToConsoleTab} from '../helpers/console-helpers.js';

describe('The Console Tab', () => {
  it('logs proxies without triggering get traps and expands internal slots', async ({devToolsPage, inspectedPage}) => {
    await navigateToConsoleTab(devToolsPage);

    await inspectedPage.evaluate(() => {
      const win = window as unknown as {accessedGet: boolean};
      win.accessedGet = false;
      const proxied = new Proxy<Record<PropertyKey, unknown>>({boo: 42}, {
        get(target, name) {
          win.accessedGet = true;
          return target[name];
        },
        set(target, name, value) {
          target[name] = value;
          return Boolean(value);
        },
      });
      proxied['foo'] = 43;
      console.log(proxied);
      const proxied2 = new Proxy(proxied, {});
      console.log(proxied2);
    });

    await devToolsPage.waitForFunction(async () => {
      return await devToolsPage.evaluate(() => {
        const wrappers = document.querySelectorAll('.console-message-wrapper');
        if (wrappers.length !== 2) {
          return false;
        }
        return Array.from(wrappers).every(wrapper => {
          const text = wrapper.querySelector('.console-message-text')?.deepTextContent()?.trim() ?? '';
          return text.startsWith('Proxy(Object)');
        });
      });
    });

    const initialState = await devToolsPage.evaluate(() => {
      const wrappers = Array.from(document.querySelectorAll('.console-message-wrapper'));
      return wrappers.map(wrapper => {
        const text = wrapper.querySelector('.console-message-text')?.deepTextContent()?.trim() ?? '';
        const note = wrapper.querySelector('devtools-tree')?.shadowRoot?.querySelector('.object-state-note.info-note');
        return {
          text,
          infoNoteDisplay: note ? getComputedStyle(note).display : null,
        };
      });
    });

    assert.deepEqual(initialState, [
      {text: 'Proxy(Object)\u00a0{boo: 42, foo: 43}', infoNoteDisplay: 'none'},
      {text: 'Proxy(Object)\u00a0{boo: 42, foo: 43}', infoNoteDisplay: 'none'},
    ]);

    assert.isFalse(await inspectedPage.evaluate(() => (window as unknown as {accessedGet: boolean}).accessedGet));

    const wrappers = await devToolsPage.$$('.console-message-wrapper');
    assert.lengthOf(wrappers, 2);

    const expandedState = [];
    for (const wrapper of wrappers) {
      await devToolsPage.click('.console-view-object-properties-section', {root: wrapper});
      const state = await devToolsPage.waitForFunction(async () => {
        return await wrapper.evaluate(node => {
          const shadow = node.querySelector('devtools-tree')?.shadowRoot;
          if (!shadow) {
            return undefined;
          }
          const rootEl = shadow.querySelector('.object-properties-section-root-element');
          if (!rootEl?.classList.contains('expanded')) {
            return undefined;
          }
          const note = shadow.querySelector('.object-state-note.info-note');
          const infoNoteDisplay = note ? getComputedStyle(note).display : null;
          const slotRows = Array.from(shadow.querySelectorAll('li[data-object-property-name-for-test]'))
                               .map(row => ({
                                      name: row.getAttribute('data-object-property-name-for-test') ?? '',
                                      text: row.querySelector('.name-and-value')?.deepTextContent()?.trim() ?? '',
                                    }));
          if (slotRows.length < 3 || slotRows.some(r => !r.text)) {
            return undefined;
          }
          const fullText = node.querySelector('.console-message-text')?.deepTextContent()?.trim() ?? '';
          return {infoNoteDisplay, fullText, slotRows};
        });
      });
      expandedState.push(state);
    }

    assert.deepEqual(expandedState, [
      {
        infoNoteDisplay: 'inline-block',
        fullText: 'Proxy(Object)\u00a0{boo: 42, foo: 43}[[Handler]]: Object[[Target]]: Object[[IsRevoked]]: false',
        slotRows: [
          {name: '[[Handler]]', text: '[[Handler]]: Object'},
          {name: '[[Target]]', text: '[[Target]]: Object'},
          {name: '[[IsRevoked]]', text: '[[IsRevoked]]: false'},
        ],
      },
      {
        infoNoteDisplay: 'inline-block',
        fullText:
            'Proxy(Object)\u00a0{boo: 42, foo: 43}[[Handler]]: Object[[Target]]: Proxy(Object)[[IsRevoked]]: false',
        slotRows: [
          {name: '[[Handler]]', text: '[[Handler]]: Object'},
          {name: '[[Target]]', text: '[[Target]]: Proxy(Object)'},
          {name: '[[IsRevoked]]', text: '[[IsRevoked]]: false'},
        ],
      },
    ]);

    assert.isFalse(await inspectedPage.evaluate(() => (window as unknown as {accessedGet: boolean}).accessedGet));
  });
});
