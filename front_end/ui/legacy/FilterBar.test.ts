// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';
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
