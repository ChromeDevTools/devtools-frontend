// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {renderElementIntoDOM} from '../../../testing/DOMHelpers.js';

import * as Switch from './switch.js';

describe('Switch', () => {
  it('should checked property reflect the current value for whether the Switch is checked or not', () => {
    const component = new Switch.Switch.Switch();
    component.checked = false;
    renderElementIntoDOM(component);

    const checkbox = component.shadowRoot?.querySelector('input')!;

    assert.isFalse(checkbox.checked);
    component.checked = true;
    assert.isTrue(checkbox.checked);
  });

  it('should emit SwitchChangeEvent whenever the checkbox inside is changed', async () => {
    const component = new Switch.Switch.Switch();
    const eventPromise = new Promise<Switch.Switch.SwitchChangeEvent>(resolve => {
      component.addEventListener(Switch.Switch.SwitchChangeEvent.eventName, ev => {
        resolve(ev);
      });
    });
    renderElementIntoDOM(component);

    const checkbox = component.shadowRoot?.querySelector('input')!;
    checkbox.checked = false;
    checkbox.click();

    const event = await eventPromise;
    assert.isTrue(event.checked);
  });

  it('emits only 1 click event when clicked', async () => {
    const component = new Switch.Switch.Switch();
    let clickEventCount = 0;
    const eventPromise = new Promise<MouseEvent>(resolve => {
      component.addEventListener('click', ev => {
        clickEventCount++;
        resolve(ev);
      });
    });
    renderElementIntoDOM(component);
    const slider = component.shadowRoot?.querySelector('span.slider') as HTMLSpanElement;
    slider.click();
    await eventPromise;
    assert.strictEqual(clickEventCount, 1);
  });

  it('toggles and emits SwitchChangeEvent when Enter is pressed', () => {
    const component = new Switch.Switch.Switch();
    const checkedStates: boolean[] = [];
    let hostKeydownCount = 0;
    component.addEventListener(Switch.Switch.SwitchChangeEvent.eventName, ev => {
      checkedStates.push(ev.checked);
    });
    component.addEventListener('keydown', () => {
      hostKeydownCount++;
    });
    renderElementIntoDOM(component);

    const checkbox = component.shadowRoot?.querySelector('input')!;
    for (const expected of [true, false]) {
      const event = new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true, composed: true});
      checkbox.dispatchEvent(event);
      assert.isTrue(event.defaultPrevented);
      assert.strictEqual(component.checked, expected);
      assert.strictEqual(checkbox.checked, expected);
    }
    assert.strictEqual(hostKeydownCount, 0);
    assert.deepEqual(checkedStates, [true, false]);
  });

  it('ignores non-activating keydown events', () => {
    const component = new Switch.Switch.Switch();
    let changeCount = 0;
    let propagatedToHost = false;
    component.addEventListener(Switch.Switch.SwitchChangeEvent.eventName, () => {
      changeCount++;
    });
    component.addEventListener('keydown', () => {
      propagatedToHost = true;
    });
    renderElementIntoDOM(component);

    const checkbox = component.shadowRoot?.querySelector('input')!;
    const cases: Array<{name: string, init: KeyboardEventInit, consumed: boolean, disabled?: boolean}> = [
      {name: 'repeated Enter', init: {key: 'Enter', repeat: true}, consumed: true},
      {name: 'Alt+Enter', init: {key: 'Enter', altKey: true}, consumed: false},
      {name: 'Ctrl+Enter', init: {key: 'Enter', ctrlKey: true}, consumed: false},
      {name: 'Meta+Enter', init: {key: 'Enter', metaKey: true}, consumed: false},
      {name: 'Shift+Enter', init: {key: 'Enter', shiftKey: true}, consumed: false},
      {name: 'Enter while disabled', init: {key: 'Enter'}, disabled: true, consumed: true},
      {name: 'Escape', init: {key: 'Escape'}, consumed: false},
    ];

    for (const {name, init, disabled = false, consumed} of cases) {
      component.disabled = disabled;
      propagatedToHost = false;
      const event = new KeyboardEvent('keydown', {...init, bubbles: true, cancelable: true, composed: true});
      checkbox.dispatchEvent(event);

      assert.strictEqual(event.defaultPrevented, consumed, name);
      assert.strictEqual(propagatedToHost, !consumed, name);
      assert.isFalse(component.checked, name);
      assert.strictEqual(changeCount, 0, name);
    }
  });
});
