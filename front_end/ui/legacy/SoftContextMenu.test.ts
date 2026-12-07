// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import {
  dispatchKeyDownEvent,
  renderElementIntoDOM,
} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';

import * as UI from './legacy.js';

describe('SoftContextMenu', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  const items: UI.SoftContextMenu.SoftContextMenuDescriptor[] = [
    {
      type: 'item',
      id: 0,
      label: 'First',
      enabled: true,
    },
    {
      type: 'subMenu',
      label: 'Second',
      enabled: true,
      subItems: [
        {
          type: 'subMenu',
          label: 'Child 1',
          enabled: true,
          subItems: [
            {type: 'item', label: 'Grandchild', id: 2, enabled: true},
          ],
        },
        {type: 'item', label: 'Child 2', enabled: true},
        {type: 'item', label: 'Child 3', enabled: true},
        {type: 'item', label: 'Child 4', enabled: true},
      ],
    },
    {
      type: 'separator',
    },
    {
      type: 'item',
      id: 1,
      label: 'Third',
      enabled: true,
    },
  ];

  function getOpenMenus(): HTMLElement[] {
    const glassPanes = document.querySelectorAll('div[data-devtools-glass-pane]');
    return Array.from(glassPanes)
        .map(pane => pane.shadowRoot?.querySelector('.widget > .soft-context-menu') as HTMLElement);
  }

  function getSelectedText(menuElement: HTMLElement): string|null {
    const selected = menuElement.querySelector('.soft-context-menu-item-mouse-over');
    if (!selected) {
      return null;
    }
    return selected.textContent?.trim() || null;
  }

  function getSelection(): string {
    const menus = getOpenMenus();
    if (menus.length === 0) {
      return '';
    }
    return menus
        .map(menu => {
          const selected = getSelectedText(menu);
          return selected ? `[${selected}]` : 'null';
        })
        .join(' -> ');
  }

  function dispatchKeyDown(key: string) {
    const activeElement = UI.DOMUtilities.deepActiveElement(document);
    if (activeElement) {
      dispatchKeyDownEvent(activeElement, {key, bubbles: true});
    } else {
      assert.fail('No active element found to dispatch keydown event');
    }
  }

  it('navigates with keyboard', () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    const itemSelected = sinon.spy();
    const menu = new UI.SoftContextMenu.SoftContextMenu(items, itemSelected, true);
    menu.show(document, new AnchorBox(50, 50, 0, 0));

    assert.strictEqual(getSelection(), '[First]');

    dispatchKeyDown('ArrowDown');
    assert.strictEqual(getSelection(), '[Second]');

    dispatchKeyDown('ArrowDown');
    assert.strictEqual(getSelection(), '[Third]');

    dispatchKeyDown('ArrowDown');  // Does not wrap
    assert.strictEqual(getSelection(), '[Third]');

    dispatchKeyDown('ArrowUp');
    assert.strictEqual(getSelection(), '[Second]');

    dispatchKeyDown('ArrowUp');
    assert.strictEqual(getSelection(), '[First]');

    dispatchKeyDown('ArrowUp');  // Does not wrap
    assert.strictEqual(getSelection(), '[First]');

    dispatchKeyDown('ArrowDown');
    assert.strictEqual(getSelection(), '[Second]');

    dispatchKeyDown('ArrowRight');  // Enters submenu
    assert.strictEqual(getSelection(), '[Second] -> [Child 1]');

    dispatchKeyDown('ArrowDown');
    assert.strictEqual(getSelection(), '[Second] -> [Child 2]');

    dispatchKeyDown('ArrowDown');
    assert.strictEqual(getSelection(), '[Second] -> [Child 3]');

    dispatchKeyDown('ArrowDown');
    assert.strictEqual(getSelection(), '[Second] -> [Child 4]');

    dispatchKeyDown('ArrowLeft');  // Leaves submenu
    assert.strictEqual(getSelection(), '[Second]');

    dispatchKeyDown('ArrowRight');  // Enters submenu
    assert.strictEqual(getSelection(), '[Second] -> [Child 1]');

    dispatchKeyDown('Escape');  // Closes submenu
    assert.strictEqual(getSelection(), '[Second]');

    dispatchKeyDown(' ');  // Opens on Space
    assert.strictEqual(getSelection(), '[Second] -> [Child 1]');

    dispatchKeyDown('Enter');  // Opens on Enter
    assert.strictEqual(getSelection(), '[Second] -> [Child 1] -> [Grandchild]');

    dispatchKeyDown('Enter');  // Selects item
    sinon.assert.calledWith(itemSelected, 2);

    menu.discard();
  });

  it('renders a new-badge template with the new-feature accessible label', () => {
    const promotionId = 'test-menu-promotion';
    localStorage.removeItem(promotionId);
    const menu = new UI.SoftContextMenu.SoftContextMenu([{
                                                          type: 'item',
                                                          id: 0,
                                                          label: 'Action',
                                                          enabled: true,
                                                          element: UI.UIUtils.maybeCreateNewBadge(promotionId),
                                                        }],
                                                        () => {}, true);
    try {
      menu.show(document, new AnchorBox(50, 50, 0, 0));
      const [menuElement] = getOpenMenus();
      assert.isOk(menuElement);
      const itemElement = menuElement.querySelector('.soft-context-menu-item');
      assert.instanceOf(itemElement, HTMLElement);
      const badge = itemElement.querySelector('.new-badge');
      assert.instanceOf(badge, HTMLElement);
      assert.strictEqual(badge.textContent, 'NEW');
      assert.strictEqual(itemElement.getAttribute('aria-label'), 'Action, This is a new feature');
    } finally {
      menu.discard();
      localStorage.removeItem(promotionId);
    }
  });
});
