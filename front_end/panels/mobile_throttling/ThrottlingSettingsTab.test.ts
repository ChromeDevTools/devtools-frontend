// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../core/sdk/sdk.js';
import {assertScreenshot, dispatchClickEvent, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';

import * as MobileThrottling from './mobile_throttling.js';

const {ThrottlingSettingsTab} = MobileThrottling.ThrottlingSettingsTab;

function makeFakeNetworkConditions(index: number): SDK.NetworkManager.Conditions {
  return {
    key: `USER_CUSTOM_SETTING_${index + 1}`,
    title: () => '',
    download: -1,
    upload: -1,
    latency: 0,
    packetLoss: 0,
    packetReordering: false,
  };
}

async function addAndCommitCustomProfile(
    widget: MobileThrottling.ThrottlingSettingsTab.ThrottlingSettingsTab,
    title = 'Custom Profile',
    ): Promise<void> {
  const addButton = widget.contentElement.querySelector('.add-conditions-button');
  assert.isOk(addButton);
  dispatchClickEvent(addButton);
  await widget.updateComplete;

  const titleInput = widget.contentElement.querySelector<HTMLInputElement>('.editor-container input[type="text"]');
  assert.isOk(titleInput);
  titleInput.value = title;
  titleInput.dispatchEvent(new Event('input'));
  await widget.updateComplete;

  const commitButton = widget.contentElement.querySelectorAll('.editor-buttons devtools-button')[1];
  assert.isOk(commitButton);
  dispatchClickEvent(commitButton);
  await widget.updateComplete;
}

describe('ThrottlingSettingsTab', () => {
  setupLocaleHooks();

  it('can add custom network conditions and sets the key correctly', async () => {
    const universe = new TestUniverse();
    const settings = universe.settings;
    const customConditionsSetting = SDK.NetworkManager.customUserNetworkConditionsSetting(settings);
    assert.lengthOf(customConditionsSetting.get(), 0);

    const widget = new ThrottlingSettingsTab(settings);
    renderElementIntoDOM(widget);
    await widget.updateComplete;

    await addAndCommitCustomProfile(widget);

    assert.lengthOf(customConditionsSetting.get(), 1);
    assert.strictEqual(customConditionsSetting.get().at(-1)?.key, 'USER_CUSTOM_SETTING_1');
  });

  it('uses the right key when custom conditions already exist', async () => {
    const universe = new TestUniverse();
    const settings = universe.settings;
    const customConditionsSetting = SDK.NetworkManager.customUserNetworkConditionsSetting(settings);
    customConditionsSetting.set([
      makeFakeNetworkConditions(0),
      // purposefully add a larger key than the index
      makeFakeNetworkConditions(4),
    ]);

    const widget = new ThrottlingSettingsTab(settings);
    renderElementIntoDOM(widget);
    await widget.updateComplete;

    await addAndCommitCustomProfile(widget);

    assert.lengthOf(customConditionsSetting.get(), 3);
    assert.strictEqual(customConditionsSetting.get().at(-1)?.key, 'USER_CUSTOM_SETTING_6');
  });

  it('still increments the key even if an old condition is deleted', async () => {
    const universe = new TestUniverse();
    const settings = universe.settings;
    const customConditionsSetting = SDK.NetworkManager.customUserNetworkConditionsSetting(settings);
    const fakeConditions1 = makeFakeNetworkConditions(0);
    const fakeConditions2 = makeFakeNetworkConditions(1);
    customConditionsSetting.set([fakeConditions1, fakeConditions2]);

    const widget = new ThrottlingSettingsTab(settings);
    renderElementIntoDOM(widget);
    await widget.updateComplete;

    // Before we add a new one, delete an old one.
    customConditionsSetting.set([fakeConditions1]);
    await widget.updateComplete;

    await addAndCommitCustomProfile(widget);

    assert.lengthOf(customConditionsSetting.get(), 2);
    // The number used in the key is still 3, because it never decrements even
    // when settings are deleted.
    assert.strictEqual(customConditionsSetting.get().at(-1)?.key, 'USER_CUSTOM_SETTING_3');
  });

  it('can handle double digit indexes', async () => {
    const universe = new TestUniverse();
    const settings = universe.settings;
    const customConditionsSetting = SDK.NetworkManager.customUserNetworkConditionsSetting(settings);
    const fakeConditions1 = makeFakeNetworkConditions(0);
    const fakeConditions2 = makeFakeNetworkConditions(9);
    customConditionsSetting.set([fakeConditions1, fakeConditions2]);

    const widget = new ThrottlingSettingsTab(settings);
    renderElementIntoDOM(widget);
    await widget.updateComplete;

    await addAndCommitCustomProfile(widget);

    assert.lengthOf(customConditionsSetting.get(), 3);
    assert.strictEqual(customConditionsSetting.get().at(-1)?.key, 'USER_CUSTOM_SETTING_11');
  });

  it('renders default and custom profiles in separate cards with headers', async () => {
    const expectedHeaders = [
      'Profile name',
      'Download',
      'Upload',
      'Latency',
      'Packet Loss',
      'Packet Queue Length',
      'Packet Reordering',
    ];
    const universe = new TestUniverse();
    const settings = universe.settings;
    const customConditionsSetting = SDK.NetworkManager.customUserNetworkConditionsSetting(settings);
    customConditionsSetting.set([makeFakeNetworkConditions(0)]);

    const widget = new ThrottlingSettingsTab(settings);
    renderElementIntoDOM(widget);
    widget.wasShown();
    await raf();

    const cards = widget.contentElement.querySelectorAll('devtools-card');
    assert.lengthOf(cards, 3);

    assert.strictEqual(cards[0].heading, 'CPU throttling presets');
    assert.strictEqual(cards[1].heading, 'Default profiles');
    assert.strictEqual(cards[2].heading, 'Custom profiles');

    // Check default header and list
    const defaultHeader = cards[1].querySelector('.conditions-list-header');
    assert.isOk(defaultHeader);
    const defaultHeaderColumns = defaultHeader.querySelectorAll('.conditions-list-text');
    assert.lengthOf(defaultHeaderColumns, 7);

    const actualDefaultTexts = Array.from(defaultHeaderColumns).map(col => col.textContent?.trim());
    assert.deepEqual(actualDefaultTexts, expectedHeaders);

    const actualDefaultTooltips = Array.from(defaultHeaderColumns).map(col => col.getAttribute('title') || '');
    assert.deepEqual(actualDefaultTooltips, expectedHeaders);

    const defaultList = cards[1].querySelector('.conditions-list');
    assert.isOk(defaultList);
    assert.isFalse(defaultList.hasAttribute('editable'));
    assert.isFalse(defaultList.hasAttribute('deletable'));
    const defaultItems = defaultList.querySelectorAll('.conditions-list-item');
    assert.lengthOf(defaultItems, 4);

    // Check custom header and list
    const customHeader = cards[2].querySelector('.conditions-list-header');
    assert.isOk(customHeader);
    const customHeaderColumns = customHeader.querySelectorAll('.conditions-list-text');
    assert.lengthOf(customHeaderColumns, 7);

    const actualCustomTexts = Array.from(customHeaderColumns).map(col => col.textContent?.trim());
    assert.deepEqual(actualCustomTexts, expectedHeaders);

    const actualCustomTooltips = Array.from(customHeaderColumns).map(col => col.getAttribute('title') || '');
    assert.deepEqual(actualCustomTooltips, expectedHeaders);

    const customList = cards[2].querySelector('.conditions-list');
    assert.isOk(customList);
    assert.isTrue(customList.hasAttribute('editable'));
    assert.isTrue(customList.hasAttribute('deletable'));
    const customItems = customList.querySelectorAll('.conditions-list-item');
    assert.lengthOf(customItems, 1);
  });

  it('disconnects the compute pressure observer when the tab is hidden', () => {
    const disconnectSpy = sinon.spy();
    const observeSpy = sinon.stub().returns(Promise.resolve());
    class FakePressureObserver {
      observe = observeSpy;
      disconnect = disconnectSpy;
    }
    const globalObject = globalThis as unknown as Record<string, unknown>;
    const originalPressureObserver = globalObject['PressureObserver'];
    globalObject['PressureObserver'] = FakePressureObserver;

    try {
      const universe = new TestUniverse();
      const widget = new ThrottlingSettingsTab(universe.settings);
      renderElementIntoDOM(widget);
      sinon.assert.calledOnce(observeSpy);
      sinon.assert.notCalled(disconnectSpy);

      widget.detach();
      sinon.assert.calledOnce(disconnectSpy);
    } finally {
      globalObject['PressureObserver'] = originalPressureObserver;
    }
  });

  it('renders the custom profile editor with validation errors', async () => {
    const universe = new TestUniverse();
    const settings = universe.settings;
    const customConditionsSetting = SDK.NetworkManager.customUserNetworkConditionsSetting(settings);
    customConditionsSetting.set([{
      key: 'USER_CUSTOM_SETTING_1',
      title: 'Office Wi-Fi',
      download: 5000 * (1000 / 8),
      upload: 2000 * (1000 / 8),
      latency: 40,
      packetLoss: 0,
      packetQueueLength: 0,
      packetReordering: false,
    }]);

    const widget = new ThrottlingSettingsTab(settings);
    renderElementIntoDOM(widget, {includeCommonStyles: true, width: 620, height: 400});
    await widget.updateComplete;

    const addButton = widget.contentElement.querySelector('.add-conditions-button');
    assert.isOk(addButton);
    dispatchClickEvent(addButton);
    await widget.updateComplete;

    const inputs = widget.contentElement.querySelectorAll<HTMLInputElement>('.editor-content input');
    assert.isAtLeast(inputs.length, 2);
    inputs[0].value = '';
    inputs[0].dispatchEvent(new Event('input'));
    inputs[1].value = '-5';
    inputs[1].dispatchEvent(new Event('input'));
    await widget.updateComplete;

    const wrapper = widget.contentElement.querySelector<HTMLElement>('.settings-card-container-wrapper');
    assert.isOk(wrapper);
    wrapper.scrollTop = wrapper.scrollHeight;
    await raf();

    await assertScreenshot('mobile_throttling/throttling_settings_tab_editor.png');
  });
});
