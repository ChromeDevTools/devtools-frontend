// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';

import * as Common from '../../../core/common/common.js';
import {assertScreenshot, raf, renderElementIntoDOM, setColorScheme} from '../../../testing/DOMHelpers.js';
import {
  setupLocaleHooks,
} from '../../../testing/LocaleHelpers.js';
import * as Dialogs from '../dialogs/dialogs.js';

import * as Menus from './menus.js';

function createMenu(): Menus.Menu.Menu {
  const menuItems = [
    {
      name: 'Option 1',
      value: '1',
      group: '',
    },
    {
      name: 'Option 2',
      value: '2',
      group: '',
    },
    {
      name: 'Option 3',
      value: '3',
      group: '',
    },
    {
      name: 'Option 4',
      value: '4',
      group: '',
    },
  ];

  const menu = new Menus.Menu.Menu();
  menu.position = Dialogs.Dialog.DialogVerticalPosition.BOTTOM;
  menu.origin = () => new DOMPoint(0, 0);
  menuItems.forEach(item => {
    const menuItem = new Menus.Menu.MenuItem();
    menuItem.value = item.value;
    menuItem.textContent = item.name;
    menu.appendChild(menuItem);
  });

  return menu;
}

describe('Menu', () => {
  setupLocaleHooks();

  describe('focus indicator', () => {
    afterEach(() => setColorScheme('light'));

    for (const theme of ['light', 'dark'] as const) {
      it(`has at least 3:1 contrast in the ${theme} theme`, async () => {
        setColorScheme(theme);
        const menu = createMenu();
        renderElementIntoDOM(menu);
        const dialog = menu.shadowRoot?.querySelector('devtools-dialog');
        const menuContainer = menu.shadowRoot?.querySelector('#container');
        assert.exists(dialog);
        assert.exists(menuContainer);
        await dialog.setDialogVisible(true);
        const surfaceElement = dialog.shadowRoot?.querySelector('#content');
        assert.exists(surfaceElement);
        const items = menu.querySelectorAll('devtools-menu-item');
        menuContainer.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true}));
        assert.isTrue(items[0].matches(':focus-visible'));

        const firstItem = items[0].shadowRoot?.querySelector('.menu-item');
        const secondItem = items[1].shadowRoot?.querySelector('.menu-item');
        assert.exists(firstItem);
        assert.exists(secondItem);
        const style = getComputedStyle(firstItem, '::after');
        assert.strictEqual(style.outlineStyle, 'solid');
        assert.strictEqual(style.outlineWidth, '2px');
        assert.strictEqual(style.outlineOffset, '-2px');
        assert.strictEqual(getComputedStyle(secondItem, '::after').outlineStyle, 'none');

        const outline = Common.Color.parse(style.outlineColor);
        const surface = Common.Color.parse(getComputedStyle(surfaceElement).backgroundColor);
        const focus = Common.Color.parse(style.backgroundColor);
        assert.exists(outline);
        assert.exists(surface);
        assert.exists(focus);
        const surfaceRGBA = surface.asLegacyColor().rgba();
        const focusRGBA = Common.ColorUtils.blendColors(focus.asLegacyColor().rgba(), surfaceRGBA);
        for (const background of [surfaceRGBA, focusRGBA]) {
          assert.isAtLeast(Common.ColorUtils.contrastRatio(outline.asLegacyColor().rgba(), background), 3);
        }

        items[0].dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true}));
        assert.isTrue(items[1].matches(':focus-visible'));
        assert.strictEqual(getComputedStyle(firstItem, '::after').outlineStyle, 'none');
        assert.strictEqual(getComputedStyle(secondItem, '::after').outlineStyle, 'solid');
        await dialog.setDialogVisible(false);
      });
    }
  });

  it('can render multiple options as selected at once', async () => {
    const menu = createMenu();
    renderElementIntoDOM(menu);
    [...menu.querySelectorAll('devtools-menu-item')][0].selected = true;
    [...menu.querySelectorAll('devtools-menu-item')][1].selected = true;
    assert.isNotNull(menu.shadowRoot);
    const devtoolsDialog = menu.shadowRoot.querySelector('devtools-dialog');
    await devtoolsDialog?.setDialogVisible(true);
    const selectedItems = [...menu.querySelectorAll('devtools-menu-item')].filter(item => item.selected);
    assert.deepEqual(selectedItems.map(item => item.innerText), ['Option 1', 'Option 2']);
  });

  it('resolves the origin element by ID from the origin attribute', () => {
    const container = document.createElement('div');
    const anchor = document.createElement('button');
    anchor.id = 'menu-anchor';
    const menu = new Menus.Menu.Menu();
    menu.setAttribute('origin', 'menu-anchor');
    container.append(anchor, menu);
    renderElementIntoDOM(container);

    assert.isFunction(menu.origin);
    assert.strictEqual((menu.origin as () => unknown)(), anchor);
  });

  it('caches the origin callback for the same origin attribute', () => {
    const menu = new Menus.Menu.Menu();
    menu.setAttribute('origin', 'menu-anchor');
    const firstOrigin = menu.origin;
    menu.setAttribute('origin', 'menu-anchor');

    assert.strictEqual(menu.origin, firstOrigin);
  });

  it('resolves a replaced element with the same origin ID', () => {
    const container = document.createElement('div');
    const firstAnchor = document.createElement('button');
    firstAnchor.id = 'menu-anchor';
    const menu = new Menus.Menu.Menu();
    menu.setAttribute('origin', 'menu-anchor');
    container.append(firstAnchor, menu);
    renderElementIntoDOM(container);

    const secondAnchor = document.createElement('button');
    secondAnchor.id = 'menu-anchor';
    firstAnchor.replaceWith(secondAnchor);

    assert.strictEqual((menu.origin as () => unknown)(), secondAnchor);
  });

  it('updates CSS custom properties when showDivider and showSelectedItem change after connection', () => {
    const menu = new Menus.Menu.Menu();
    renderElementIntoDOM(menu);

    assert.strictEqual(menu.style.getPropertyValue('--override-divider-line'), 'none');
    assert.strictEqual(menu.style.getPropertyValue('--menu-checkmark-width'), 'var(--sys-size-8)');
    assert.strictEqual(menu.style.getPropertyValue('--menu-checkmark-height'), '12px');

    menu.showDivider = true;
    menu.showSelectedItem = false;

    assert.strictEqual(menu.style.getPropertyValue('--override-divider-line'), '1px var(--divider-line) solid');
    assert.strictEqual(menu.style.getPropertyValue('--menu-checkmark-width'), '0px');
    assert.strictEqual(menu.style.getPropertyValue('--menu-checkmark-height'), '0px');

    menu.showDivider = false;
    menu.showSelectedItem = true;

    assert.strictEqual(menu.style.getPropertyValue('--override-divider-line'), 'none');
    assert.strictEqual(menu.style.getPropertyValue('--menu-checkmark-width'), 'var(--sys-size-8)');
    assert.strictEqual(menu.style.getPropertyValue('--menu-checkmark-height'), '12px');
  });

  it('marks items as menuitemradios checked like the checkmark when the menu shows the selected item', () => {
    const menu = createMenu();
    renderElementIntoDOM(menu);
    const items = [...menu.querySelectorAll('devtools-menu-item')];
    items[1].selected = true;
    assert.deepEqual(items.map(item => item.getAttribute('role')), Array(4).fill('menuitemradio'));
    assert.deepEqual(items.map(item => item.getAttribute('aria-checked')), ['false', 'true', 'false', 'false']);
    assert.isFalse(items.some(item => item.hasAttribute('aria-selected')));
  });

  it('marks items as plain menuitems when the menu does not show the selected item', () => {
    const menu = createMenu();
    menu.showSelectedItem = false;
    renderElementIntoDOM(menu);
    const [item] = menu.querySelectorAll('devtools-menu-item');
    item.selected = true;
    assert.strictEqual(item.getAttribute('role'), 'menuitem');
    assert.isFalse(item.hasAttribute('aria-checked'));
  });

  it('updates item roles when showSelectedItem changes', () => {
    const menu = createMenu();
    menu.showSelectedItem = false;
    renderElementIntoDOM(menu);
    const [item] = menu.querySelectorAll('devtools-menu-item');
    item.selected = true;
    menu.showSelectedItem = true;
    assert.strictEqual(item.getAttribute('role'), 'menuitemradio');
    assert.strictEqual(item.getAttribute('aria-checked'), 'true');
  });

  describe('rendering', () => {
    let menu: Menus.Menu.Menu|null = null;

    afterEach(() => {
      if (menu) {
        menu.open = false;
        menu = null;
      }
    });

    it('renders an open menu with a selected item', async () => {
      menu = createMenu();
      menu.origin = () => new DOMPoint(16, 16);
      const firstItem = menu.querySelector('devtools-menu-item');
      assert.exists(firstItem);
      firstItem.selected = true;
      renderElementIntoDOM(menu, {includeCommonStyles: true, width: 220, height: 180});
      menu.open = true;
      await raf();
      await assertScreenshot('menus/open.png');
    });
  });
});
