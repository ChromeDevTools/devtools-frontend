// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as Lit from '../../ui/lit/lit.js';

import * as UI from './legacy.js';

const {render, html} = Lit;

describe('NamedBitSetFilterUI', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('is functional from template', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);

    let namedBitSetFilterUI!: UI.FilterBar.NamedBitSetFilterUI;

    const filterItems: UI.FilterBar.Item[] = [
      {
        name: 'filter',
        label: () => 'filter',
        title: 'filter',
        jslogContext: 'filter',
      },
    ];

    // clang-format off
        render(
            html`
            <devtools-named-bit-set-filter
              .options=${{items: filterItems}}
              ${Lit.Directives.ref((el: Element|undefined) => {
                  if(!el || !(el instanceof UI.FilterBar.NamedBitSetFilterUIElement)){
                      return;
                  }
                  namedBitSetFilterUI = el.getOrCreateNamedBitSetFilterUI();
              })}
            ></devtools-named-bit-set-filter>
        `,
        container, {host: this});
    // clang-format on

    assert.isTrue(namedBitSetFilterUI.accept('test'));

    const filter = namedBitSetFilterUI.element().querySelector('.filter') as HTMLElement;
    filter.click();

    assert.isFalse(namedBitSetFilterUI.accept('test'));
  });
});

describe('FilterBar', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  it('preserves required CSS and single-row filter layout across clear() when mounted declaratively', async () => {
    const container = document.createElement('div');
    container.style.width = '800px';
    renderElementIntoDOM(container, {includeCommonStyles: true});

    let filterBar!: UI.FilterBar.FilterBar;
    // clang-format off
    render(html`
          <devtools-widget
            ${UI.Widget.widget(el => new UI.FilterBar.FilterBar('test-filter-bar', true, el))}
            ${UI.Widget.widgetRef(UI.FilterBar.FilterBar, widget => {
              filterBar = widget;
            })}
          ></devtools-widget>
        `, container);
    // clang-format on
    await UI.Widget.Widget.allUpdatesComplete;

    const staleSetting = Common.Settings.Settings.instance().createSetting('test-filter-bar-stale', false);
    const staleFilter = new UI.FilterBar.CheckboxFilterUI(i18n.i18n.lockedString('Stale'), true, staleSetting);
    filterBar.addFilter(staleFilter);
    filterBar.addDivider();

    let changedCount = 0;
    filterBar.addEventListener(UI.FilterBar.FilterBarEvents.CHANGED, () => {
      changedCount++;
    });

    const setting = Common.Settings.Settings.instance().createSetting('test-filter-bar-invert', false);
    const checkboxFilter = new UI.FilterBar.CheckboxFilterUI(i18n.i18n.lockedString('Invert'), true, setting);
    const bitsetItems: UI.FilterBar.Item[] = [
      {name: 'xhr', label: () => 'Fetch/XHR', title: 'Fetch/XHR', jslogContext: 'xhr'},
      {name: 'js', label: () => 'JS', title: 'JS', jslogContext: 'js'},
    ];
    const bitsetFilter = new UI.FilterBar.NamedBitSetFilterUI(bitsetItems);

    filterBar.clear();
    assert.isNull(staleFilter.element().parentElement);
    assert.isNull(filterBar.element.querySelector('.filter-divider'));
    staleFilter.dispatchEventToListeners(UI.FilterBar.FilterUIEvents.FILTER_CHANGED);
    assert.strictEqual(changedCount, 0);

    filterBar.addFilter(checkboxFilter);
    filterBar.addDivider();
    filterBar.addFilter(bitsetFilter);

    assert.isNotNull(filterBar.element.querySelector('style'));
    assert.strictEqual(checkboxFilter.element().parentElement, filterBar.element);
    assert.strictEqual(bitsetFilter.element().parentElement, filterBar.element);
    assert.isNotNull(filterBar.element.querySelector('.filter-divider'));
    assert.strictEqual(getComputedStyle(filterBar.element).flexWrap, 'wrap');
    // `.filter-bitset-filter` specifies `inline-flex`, which CSS flexbox blockifies to `flex` as a flex item.
    assert.strictEqual(getComputedStyle(bitsetFilter.element()).display, 'flex');
    assert.strictEqual(
        Math.round(checkboxFilter.element().getBoundingClientRect().top),
        Math.round(bitsetFilter.element().getBoundingClientRect().top),
    );
  });

  it('renders text, checkbox, divider, and bitset filters', async () => {
    const filterBar = new UI.FilterBar.FilterBar('test-filter-bar-screenshot', true);
    renderElementIntoDOM(filterBar, {includeCommonStyles: true, width: 800, height: 40});

    const textFilter = new UI.FilterBar.TextFilterUI();
    textFilter.setValue('status:200');
    filterBar.addFilter(textFilter);
    filterBar.addDivider();

    const invertSetting = Common.Settings.Settings.instance().createSetting('test-filter-bar-ss-invert', true);
    const checkboxFilter = new UI.FilterBar.CheckboxFilterUI(i18n.i18n.lockedString('Invert'), true, invertSetting);
    filterBar.addFilter(checkboxFilter);
    filterBar.addDivider();

    const bitsetItems: UI.FilterBar.Item[] = [
      {name: 'xhr', label: () => 'Fetch/XHR', title: 'Fetch/XHR', jslogContext: 'xhr'},
      {name: 'js', label: () => 'JS', title: 'JS', jslogContext: 'js'},
      {name: 'css', label: () => 'CSS', title: 'CSS', jslogContext: 'css'},
    ];
    const bitsetFilter = new UI.FilterBar.NamedBitSetFilterUI(bitsetItems);
    filterBar.addFilter(bitsetFilter);
    const xhrOption = bitsetFilter.element().querySelector<HTMLElement>('.xhr');
    assert.exists(xhrOption);
    xhrOption.click();

    await raf();
    await assertScreenshot('filter_bar/filter_bar.png');
  });
});
