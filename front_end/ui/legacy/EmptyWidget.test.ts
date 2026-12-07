// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as Buttons from '../components/buttons/buttons.js';
import {html, render} from '../lit/lit.js';

import * as UI from './legacy.js';

describe('EmptyWidget', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('renders header and text', () => {
    const widget = new UI.EmptyWidget.EmptyWidget('No Data', 'Please select an item');
    widget.markAsRoot();
    renderElementIntoDOM(widget);

    const header = widget.contentElement.querySelector('.empty-state-header');
    assert.strictEqual(header?.textContent, 'No Data');

    const text = widget.contentElement.querySelector('.empty-state-description span');
    assert.strictEqual(text?.textContent, 'Please select an item');
  });

  it('renders elements in the default slot', () => {
    const widget = new UI.EmptyWidget.EmptyWidget('No Recording', 'Click to start');

    const button = document.createElement('button');
    button.id = 'test-button';
    button.textContent = 'Start';
    widget.element.appendChild(button);

    widget.markAsRoot();
    renderElementIntoDOM(widget);

    const slot = widget.contentElement.querySelector('slot');
    assert.exists(slot);
    const assignedNodes = slot?.assignedNodes();
    assert.strictEqual(assignedNodes?.length, 1);
    assert.strictEqual(assignedNodes?.[0], button);
  });
});

describe('EmptyWidget slotted button styling', () => {
  setupLocaleHooks();

  it('applies top margin to a slotted devtools-button', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    // clang-format off
    render(html`
      <devtools-widget ${UI.Widget.widget(UI.EmptyWidget.EmptyWidget, {
        header: 'No Recording',
        text: 'Click to start',
      })}>
        <devtools-button .variant=${Buttons.Button.Variant.TONAL}>Start</devtools-button>
      </devtools-widget>
    `, container);
    // clang-format on

    const emptyWidgetElement = container.querySelector('devtools-widget');
    assert.exists(emptyWidgetElement);
    const emptyWidget = UI.Widget.Widget.get(emptyWidgetElement);
    assert.instanceOf(emptyWidget, UI.EmptyWidget.EmptyWidget);
    await emptyWidget.updateComplete;

    const button = emptyWidgetElement.querySelector('devtools-button');
    assert.exists(button);
    assert.strictEqual(getComputedStyle(button).marginTop, '14px');
  });
});
