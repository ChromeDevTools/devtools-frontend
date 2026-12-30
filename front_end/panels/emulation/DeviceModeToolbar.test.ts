// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as EmulationModel from '../../models/emulation/emulation.js';
import {assertScreenshot, doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {createViewFunctionStub, type ViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import type * as Buttons from '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Emulation from './emulation.js';

describe('DeviceModeToolbar', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();

  let tabTarget: SDK.Target.Target|undefined;
  let target: SDK.Target.Target;
  let deviceModeModel: EmulationModel.DeviceModeModel.DeviceModeModel;
  let toolbar: Emulation.DeviceModeToolbar.DeviceModeToolbar;

  beforeEach(() => {
    i18n.DevToolsLocale.DevToolsLocale.instance({
      create: true,
      data: {
        navigatorLanguage: 'en-US',
        settingLanguage: 'en-US',
        lookupClosestDevToolsLocale: () => 'en-US',
      },
    });
    tabTarget = createTarget({type: SDK.Target.Type.TAB});
    createTarget({parentTarget: tabTarget, subtype: 'prerender'});
    target = createTarget({parentTarget: tabTarget});
    deviceModeModel = EmulationModel.DeviceModeModel.DeviceModeModel.instance();

    toolbar = new Emulation.DeviceModeToolbar.DeviceModeToolbar();
    toolbar.model = deviceModeModel;
  });

  afterEach(async () => {
    await UI.Widget.Widget.allUpdatesComplete;
    toolbar?.detach();
    deviceModeModel?.[Symbol.dispose]();
  });

  /**
   * Finds the rotate/screen-rotation toolbar button inside the toolbar element.
   * The button is a devtools-button with jslogContext 'screen-rotation'.
   */
  function findRotateButton(): Buttons.Button.Button {
    const buttons = toolbar.element.querySelectorAll<Buttons.Button.Button>('devtools-button.toolbar-button');
    const button = [...buttons].find(b => b.getAttribute('jslog')?.includes('screen-rotation'));
    assert.exists(button, 'Could not find rotate button');
    return button;
  }

  describe('UI updates on model changes', () => {
    let renderSpy: sinon.SinonSpy;

    beforeEach(async () => {
      renderSpy = sinon.spy(Emulation.DeviceModeToolbar.DeviceModeToolbar.prototype, 'performUpdate');
      // Re-create toolbar so that it registers the spied update method.
      // Stub the view, as rendering the default view into the DOM caches select widths across tests.
      toolbar = new Emulation.DeviceModeToolbar.DeviceModeToolbar(
          undefined, createViewFunctionStub(Emulation.DeviceModeToolbar.DeviceModeToolbar));
      toolbar.model = deviceModeModel;
      // The toolbar only listens to model changes while it is shown.
      renderElementIntoDOM(toolbar);
      await UI.Widget.Widget.allUpdatesComplete;
      renderSpy.resetHistory();
    });

    it('updates UI when scale changes', async () => {
      deviceModeModel.scaleSetting().set(1.5);
      await toolbar.updateComplete;
      sinon.assert.called(renderSpy);
    });

    it('updates UI when User Agent changes', async () => {
      deviceModeModel.uaSetting().set(EmulationModel.DeviceModeModel.UA.DESKTOP);
      await toolbar.updateComplete;
      sinon.assert.called(renderSpy);
    });

    it('updates UI when Device Pixel Ratio changes', async () => {
      deviceModeModel.deviceScaleFactorSetting().set(2);
      await toolbar.updateComplete;
      sinon.assert.called(renderSpy);
    });

    it('updates UI on generic model update events', async () => {
      deviceModeModel.dispatchEventToListeners(EmulationModel.DeviceModeModel.Events.UPDATED);
      await toolbar.updateComplete;
      sinon.assert.called(renderSpy);
    });
  });

  it('only reacts to model, settings and device list changes while shown', async () => {
    // Stub the view, as the default view renders child widgets that have their own listeners.
    const view = createViewFunctionStub(Emulation.DeviceModeToolbar.DeviceModeToolbar);
    toolbar = new Emulation.DeviceModeToolbar.DeviceModeToolbar(undefined, view);
    toolbar.model = deviceModeModel;
    renderElementIntoDOM(toolbar);
    await UI.Widget.Widget.allUpdatesComplete;
    const {showUserAgentTypeSetting} = view.input;

    function triggerChanges(): void {
      deviceModeModel.dispatchEventToListeners(EmulationModel.DeviceModeModel.Events.UPDATED);
      deviceModeModel.scaleSetting().set(deviceModeModel.scaleSetting().get() + 1);
      showUserAgentTypeSetting.set(!showUserAgentTypeSetting.get());
      EmulationModel.EmulatedDevices.EmulatedDevicesList.instance().dispatchEventToListeners(
          EmulationModel.EmulatedDevices.Events.CUSTOM_DEVICES_UPDATED);
    }

    toolbar.detach();
    view.resetHistory();
    triggerChanges();
    await UI.Widget.Widget.allUpdatesComplete;
    sinon.assert.notCalled(view);

    renderElementIntoDOM(toolbar);
    await UI.Widget.Widget.allUpdatesComplete;
    view.resetHistory();
    triggerChanges();
    await UI.Widget.Widget.allUpdatesComplete;
    sinon.assert.called(view);
  });

  describe('screen orientation lock', () => {
    it('disables the rotate button when screen orientation is locked', async () => {
      // Set up responsive mode so the rotate button is initially enabled.
      deviceModeModel.emulate(EmulationModel.DeviceModeModel.Type.Responsive, null, null);
      toolbar.requestUpdate();
      await toolbar.updateComplete;

      const modeButton = findRotateButton();
      assert.isFalse(modeButton.disabled, 'rotate button should initially be enabled');

      // Lock orientation.
      const emulationModel = target.model(SDK.EmulationModel.EmulationModel);
      assert.isNotNull(emulationModel);
      emulationModel.screenOrientationLockChanged({
        locked: true,
        orientation: {type: Protocol.Emulation.ScreenOrientationType.PortraitPrimary, angle: 0},
      });
      toolbar.requestUpdate();
      await toolbar.updateComplete;

      const updatedModeButton = findRotateButton();
      assert.isTrue(updatedModeButton.disabled, 'rotate button should be disabled when orientation is locked');
      assert.include(updatedModeButton.title, 'locked');
    });

    it('re-enables the rotate button when screen orientation is unlocked', async () => {
      // Set up responsive mode.
      deviceModeModel.emulate(EmulationModel.DeviceModeModel.Type.Responsive, null, null);
      toolbar.requestUpdate();
      await toolbar.updateComplete;

      // Lock, then unlock orientation.
      const emulationModel = target.model(SDK.EmulationModel.EmulationModel);
      assert.isNotNull(emulationModel);
      emulationModel.screenOrientationLockChanged({
        locked: true,
        orientation: {type: Protocol.Emulation.ScreenOrientationType.PortraitPrimary, angle: 0},
      });
      toolbar.requestUpdate();
      await toolbar.updateComplete;

      const modeButton = findRotateButton();
      assert.isTrue(modeButton.disabled, 'rotate button should be disabled when locked');

      emulationModel.screenOrientationLockChanged({locked: false});
      toolbar.requestUpdate();
      await toolbar.updateComplete;

      const updatedModeButton = findRotateButton();
      assert.isFalse(updatedModeButton.disabled, 'rotate button should be re-enabled after unlock');
      assert.include(updatedModeButton.title, 'Rotate');
    });

    it('does not rotate when screen orientation is locked and rotate button is clicked', async () => {
      // Set up responsive mode.
      deviceModeModel.emulate(EmulationModel.DeviceModeModel.Type.Responsive, null, null);
      toolbar.requestUpdate();
      await toolbar.updateComplete;

      // Lock orientation.
      const emulationModel = target.model(SDK.EmulationModel.EmulationModel);
      assert.isNotNull(emulationModel);
      emulationModel.screenOrientationLockChanged({
        locked: true,
        orientation: {type: Protocol.Emulation.ScreenOrientationType.PortraitPrimary, angle: 0},
      });
      toolbar.requestUpdate();
      await toolbar.updateComplete;

      // Spy on setWidth/setHeight to ensure no rotation happens.
      const setWidthSpy = sinon.spy(deviceModeModel, 'setWidth');
      const setHeightSpy = sinon.spy(deviceModeModel, 'setHeight');

      // Click the rotate button.
      const modeButton = findRotateButton();
      modeButton.click();

      sinon.assert.notCalled(setWidthSpy);
      sinon.assert.notCalled(setHeightSpy);
    });
  });

  describe('device mode switching', () => {
    it('tests toolbar state when switching modes', async () => {
      const fakePhone = EmulationModel.EmulatedDevices.EmulatedDevicesList.instance().standard()[0];

      deviceModeModel.emulate(EmulationModel.DeviceModeModel.Type.None, null, null);
      await toolbar.updateComplete;

      assert.strictEqual(deviceModeModel.type(), EmulationModel.DeviceModeModel.Type.None);
      assert.isNull(deviceModeModel.device());

      const select = toolbar.element.querySelector('.toolbar-has-dropdown-shrinkable') as HTMLSelectElement;

      select.value = 'Responsive';
      select.dispatchEvent(new Event('change'));
      toolbar.requestUpdate();
      await toolbar.updateComplete;

      assert.strictEqual(deviceModeModel.type(), EmulationModel.DeviceModeModel.Type.Responsive);
      assert.isNull(deviceModeModel.device());
      let rotateButton = findRotateButton();
      assert.isFalse(rotateButton.disabled);
      let widthInput = toolbar.element.querySelector('.device-mode-size-input') as HTMLInputElement;
      assert.isFalse(widthInput.disabled);

      deviceModeModel.emulate(EmulationModel.DeviceModeModel.Type.None, null, null);
      await toolbar.updateComplete;

      assert.strictEqual(deviceModeModel.type(), EmulationModel.DeviceModeModel.Type.None);
      assert.isNull(deviceModeModel.device());

      select.value = fakePhone.title;
      select.dispatchEvent(new Event('change'));
      toolbar.requestUpdate();
      await toolbar.updateComplete;

      assert.strictEqual(deviceModeModel.type(), EmulationModel.DeviceModeModel.Type.Device);
      assert.strictEqual(deviceModeModel.device(), fakePhone);
      rotateButton = findRotateButton();
      assert.isFalse(rotateButton.disabled);
      widthInput = toolbar.element.querySelector('.device-mode-size-input') as HTMLInputElement;
      assert.isTrue(widthInput.disabled);

      select.value = 'Responsive';
      select.dispatchEvent(new Event('change'));
      toolbar.requestUpdate();
      await toolbar.updateComplete;

      assert.strictEqual(deviceModeModel.type(), EmulationModel.DeviceModeModel.Type.Responsive);
      assert.isNull(deviceModeModel.device());
      rotateButton = findRotateButton();
      assert.isFalse(rotateButton.disabled);
      widthInput = toolbar.element.querySelector('.device-mode-size-input') as HTMLInputElement;
      assert.isFalse(widthInput.disabled);

      select.value = fakePhone.title;
      select.dispatchEvent(new Event('change'));
      toolbar.requestUpdate();
      await toolbar.updateComplete;

      assert.strictEqual(deviceModeModel.type(), EmulationModel.DeviceModeModel.Type.Device);
      assert.strictEqual(deviceModeModel.device(), fakePhone);
      rotateButton = findRotateButton();
      assert.isFalse(rotateButton.disabled);
      widthInput = toolbar.element.querySelector('.device-mode-size-input') as HTMLInputElement;
      assert.isTrue(widthInput.disabled);
    });

    function registerFakePhone(
        title: string,
        vertical = {width: 320, height: 480},
        horizontal = {width: 480, height: 320},
        ): EmulationModel.EmulatedDevices.EmulatedDevice {
      const device = EmulationModel.EmulatedDevices.EmulatedDevice.fromJSONV1({
        'show-by-default': true,
        title,
        screen: {
          horizontal,
          'device-pixel-ratio': 2,
          vertical,
        },
        capabilities: ['touch', 'mobile'],
        'user-agent': 'fakeUserAgent',
        type: 'phone',
        modes: [
          {title: 'default', orientation: EmulationModel.EmulatedDevices.Vertical},
          {title: 'default', orientation: EmulationModel.EmulatedDevices.Horizontal},
        ],
      });
      assert.exists(device);
      EmulationModel.EmulatedDevices.EmulatedDevicesList.instance().addCustomDevice(device);
      return device;
    }

    async function fireSelectChange(handler: (event: Event) => void, value: string): Promise<void> {
      const select = document.createElement('select');
      select.add(new Option(value, value));
      select.value = value;
      select.addEventListener('change', handler);
      select.dispatchEvent(new Event('change'));
      await toolbar.updateComplete;
    }

    async function selectDevice(
        view: ViewFunctionStub<typeof Emulation.DeviceModeToolbar.DeviceModeToolbar>,
        title: string,
        ): Promise<void> {
      await fireSelectChange(view.input.onDeviceChange, title);
    }

    async function selectZoom(
        view: ViewFunctionStub<typeof Emulation.DeviceModeToolbar.DeviceModeToolbar>,
        value: string,
        ): Promise<void> {
      await fireSelectChange(view.input.onScaleChange, value);
    }

    async function rotateDevice(
        view: ViewFunctionStub<typeof Emulation.DeviceModeToolbar.DeviceModeToolbar>,
        ): Promise<void> {
      view.input.onModeMenuClick(new MouseEvent('click'));
      await toolbar.updateComplete;
    }

    async function setupDeviceSwitchingToolbar(): Promise<{
      phoneA: EmulationModel.EmulatedDevices.EmulatedDevice,
      phoneB: EmulationModel.EmulatedDevices.EmulatedDevice,
      phoneLarge: EmulationModel.EmulatedDevices.EmulatedDevice,
      view: ViewFunctionStub<typeof Emulation.DeviceModeToolbar.DeviceModeToolbar>,
    }> {
      const phoneA = registerFakePhone('Fake Phone A');
      const phoneB = registerFakePhone('Fake Phone B');
      const phoneLarge = registerFakePhone(
          'Fake Phone Large',
          {width: 720, height: 3840},
          {width: 3840, height: 720},
      );
      const view = createViewFunctionStub(Emulation.DeviceModeToolbar.DeviceModeToolbar);
      toolbar = new Emulation.DeviceModeToolbar.DeviceModeToolbar(undefined, view);
      toolbar.model = deviceModeModel;
      renderElementIntoDOM(toolbar);
      await toolbar.updateComplete;
      deviceModeModel.setAvailableSize(new Platform.Size(800, 600), new Platform.Size(800, 600));
      await toolbar.updateComplete;
      return {phoneA, phoneB, phoneLarge, view};
    }

    it('auto-adjusts scale to fit when switching devices and rotating', async () => {
      const {phoneA, phoneB, phoneLarge, view} = await setupDeviceSwitchingToolbar();

      await selectDevice(view, phoneA.title);
      assert.strictEqual(deviceModeModel.device(), phoneA);
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 1);
      assert.strictEqual(view.input.scaleOptions.find(o => o.selected)?.value, 0);

      deviceModeModel.scaleSetting().set(0.5);
      await toolbar.updateComplete;
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 0.5);

      await selectDevice(view, phoneB.title);
      assert.strictEqual(deviceModeModel.device(), phoneB);
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 1);

      await selectDevice(view, phoneLarge.title);
      assert.strictEqual(deviceModeModel.device(), phoneLarge);
      assert.strictEqual(deviceModeModel.mode()?.orientation, EmulationModel.EmulatedDevices.Vertical);
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 0.15);

      await rotateDevice(view);
      assert.strictEqual(deviceModeModel.mode()?.orientation, EmulationModel.EmulatedDevices.Horizontal);
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 0.2);

      await rotateDevice(view);
      assert.strictEqual(deviceModeModel.mode()?.orientation, EmulationModel.EmulatedDevices.Vertical);
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 0.15);

      await selectDevice(view, phoneA.title);
      assert.strictEqual(deviceModeModel.device(), phoneA);
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 1);
    });

    it('preserves fixed scale when rotating and restores per-device scale across switches', async () => {
      const {phoneA, phoneB, phoneLarge, view} = await setupDeviceSwitchingToolbar();

      await selectDevice(view, phoneA.title);
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 1);

      await selectZoom(view, '0.75');
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 0.75);

      await selectDevice(view, phoneB.title);
      assert.strictEqual(deviceModeModel.device(), phoneB);
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 1);
      assert.strictEqual(view.input.scaleOptions.find(o => o.selected)?.value, 0);

      await selectDevice(view, phoneLarge.title);
      assert.strictEqual(deviceModeModel.device(), phoneLarge);
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 0.15);

      await selectZoom(view, '0.75');
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 0.75);

      await rotateDevice(view);
      assert.strictEqual(deviceModeModel.mode()?.orientation, EmulationModel.EmulatedDevices.Horizontal);
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 0.75);

      await rotateDevice(view);
      assert.strictEqual(deviceModeModel.mode()?.orientation, EmulationModel.EmulatedDevices.Vertical);
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 0.75);

      await selectDevice(view, phoneA.title);
      assert.strictEqual(deviceModeModel.device(), phoneA);
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 0.75);
      assert.strictEqual(view.input.scaleOptions.find(o => o.selected)?.value, 0.75);
    });

    it('recomputes fit scale when switching from fixed zoom back to Fit to window', async () => {
      const {phoneLarge, view} = await setupDeviceSwitchingToolbar();

      await selectDevice(view, phoneLarge.title);
      await selectZoom(view, '0.75');
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 0.75);

      await selectZoom(view, '0');
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 0.15);
      assert.strictEqual(view.input.scaleOptions.find(o => o.selected)?.value, 0);
    });

    it('preserves device orientation when switching away and back', async () => {
      const {phoneA, phoneLarge, view} = await setupDeviceSwitchingToolbar();

      await selectDevice(view, phoneLarge.title);
      assert.strictEqual(deviceModeModel.mode()?.orientation, EmulationModel.EmulatedDevices.Vertical);

      await rotateDevice(view);
      assert.strictEqual(deviceModeModel.mode()?.orientation, EmulationModel.EmulatedDevices.Horizontal);
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 0.2);

      await selectDevice(view, phoneA.title);
      assert.strictEqual(deviceModeModel.device(), phoneA);
      assert.strictEqual(deviceModeModel.mode()?.orientation, EmulationModel.EmulatedDevices.Vertical);

      await selectDevice(view, phoneLarge.title);
      assert.strictEqual(deviceModeModel.device(), phoneLarge);
      assert.strictEqual(deviceModeModel.mode()?.orientation, EmulationModel.EmulatedDevices.Horizontal);
      assert.strictEqual(deviceModeModel.scaleSetting().get(), 0.2);
    });
  });

  it('resets the device dropdown to the current device when "Edit" is selected', async () => {
    deviceModeModel.emulate(EmulationModel.DeviceModeModel.Type.Responsive, null, null);
    toolbar.requestUpdate();
    await toolbar.updateComplete;

    const select = toolbar.element.querySelector('select');
    assert.instanceOf(select, HTMLSelectElement);
    assert.strictEqual(select.value, 'Responsive');

    // Simulate selecting "Edit"
    select.value = 'Edit';
    select.dispatchEvent(new Event('change'));

    await toolbar.updateComplete;

    // It should have reverted to "Responsive"
    assert.strictEqual(select.value, 'Responsive');
  });

  it('shows "Fit to window" at top of zoom menu and no auto-adjust zoom button', async () => {
    deviceModeModel.emulate(EmulationModel.DeviceModeModel.Type.Responsive, null, null);
    toolbar.requestUpdate();
    await toolbar.updateComplete;

    // Ensure no auto-adjust zoom toolbar button exists.
    const buttons = toolbar.element.querySelectorAll<Buttons.Button.Button>('devtools-button.toolbar-button');
    const autoAdjustButton = [...buttons].find(b => b.title === 'Auto-adjust zoom');
    assert.isUndefined(autoAdjustButton, 'Auto-adjust zoom button should be removed from toolbar');

    // Check zoom dropdown menu options.
    const selects = toolbar.element.querySelectorAll<HTMLSelectElement>('select');
    const zoomSelect = [...selects].find(s => s.getAttribute('aria-label') === 'Zoom');
    assert.exists(zoomSelect, 'Zoom select should exist');

    const options = [...zoomSelect.options].map(o => o.text);
    assert.strictEqual(options[0], 'Fit to window', 'First option should be "Fit to window" without percentage');
  });

  it('renders standard devices grouped into optgroups by form factor', async () => {
    deviceModeModel.emulate(EmulationModel.DeviceModeModel.Type.Responsive, null, null);
    toolbar.requestUpdate();
    await toolbar.updateComplete;

    const deviceSelect = toolbar.element.querySelector<HTMLSelectElement>('select[aria-label="Device type"]');
    assert.exists(deviceSelect);

    const optgroups = deviceSelect.querySelectorAll('optgroup');
    const labels = [...optgroups].map(og => og.label);
    assert.include(labels, 'Mobile');
    assert.include(labels, 'Foldables');
    assert.include(labels, 'Tablets & Desktops');
    assert.include(labels, 'Smart Displays');
  });

  it('keeps the zoom dropdown in sync when leaving a non-preset zoom', async () => {
    const device =
        EmulationModel.EmulatedDevices.EmulatedDevicesList.instance().standard().find(d => d.title === 'Nest Hub Max');
    assert.exists(device);
    deviceModeModel.emulate(EmulationModel.DeviceModeModel.Type.Device, device, device.modes[0], 0.78);
    deviceModeModel.setAvailableSize(new Platform.Size(1000, 1000), new Platform.Size(1000, 1000));
    toolbar.requestUpdate();
    await toolbar.updateComplete;

    const zoomSelect = toolbar.element.querySelector<HTMLSelectElement>('select[aria-label="Zoom"]');
    assert.exists(zoomSelect);
    assert.deepEqual(
        [...zoomSelect.options].map(o => `${o.text}#${o.value}`),
        ['Fit to window#0', '50%#0.5', '75%#0.75', '78%#0.78', '100%#1', '125%#1.25', '150%#1.5', '200%#2']);
    assert.strictEqual(zoomSelect.value, '0.78');

    zoomSelect.value = '1';
    zoomSelect.dispatchEvent(new Event('change'));
    toolbar.requestUpdate();
    await toolbar.updateComplete;

    assert.strictEqual(deviceModeModel.scaleSetting().get(), 1);
    assert.strictEqual(zoomSelect.selectedOptions[0].text, '100%');
    assert.strictEqual(zoomSelect.value, '1');
  });

  describe('device preset stepper', () => {
    it('steps forward through presets and wraps back to Responsive', async () => {
      const view = createViewFunctionStub(Emulation.DeviceModeToolbar.DeviceModeToolbar);
      toolbar = new Emulation.DeviceModeToolbar.DeviceModeToolbar(undefined, view);
      toolbar.model = deviceModeModel;
      deviceModeModel.emulate(EmulationModel.DeviceModeModel.Type.Responsive, null, null);
      renderElementIntoDOM(toolbar);
      await toolbar.updateComplete;

      const expectedDevices = view.input.deviceModeOptions.groups.flatMap(g => g.options.map(o => o.device))
                                  .filter((d): d is EmulationModel.EmulatedDevices.EmulatedDevice => d !== null);
      assert.isAbove(expectedDevices.length, 1);
      assert.isTrue(view.input.hasDevicePresets);

      view.input.onNextDevice();
      await toolbar.updateComplete;
      assert.strictEqual(deviceModeModel.type(), EmulationModel.DeviceModeModel.Type.Device);
      assert.strictEqual(deviceModeModel.device(), expectedDevices[0]);

      view.input.onNextDevice();
      await toolbar.updateComplete;
      assert.strictEqual(deviceModeModel.device(), expectedDevices[1]);

      // Jump to the last preset and verify Next wraps back to Responsive.
      const lastDevice = expectedDevices[expectedDevices.length - 1];
      deviceModeModel.emulate(EmulationModel.DeviceModeModel.Type.Device, lastDevice, lastDevice.modes[0]);
      await toolbar.updateComplete;
      assert.strictEqual(deviceModeModel.device(), lastDevice);

      view.input.onNextDevice();
      await toolbar.updateComplete;
      assert.strictEqual(deviceModeModel.type(), EmulationModel.DeviceModeModel.Type.Responsive);
      assert.isNull(deviceModeModel.device());
    });

    it('wraps backward from Responsive to the last enabled preset', async () => {
      const view = createViewFunctionStub(Emulation.DeviceModeToolbar.DeviceModeToolbar);
      toolbar = new Emulation.DeviceModeToolbar.DeviceModeToolbar(undefined, view);
      toolbar.model = deviceModeModel;
      deviceModeModel.emulate(EmulationModel.DeviceModeModel.Type.Responsive, null, null);
      renderElementIntoDOM(toolbar);
      await toolbar.updateComplete;

      const expectedDevices = view.input.deviceModeOptions.groups.flatMap(g => g.options.map(o => o.device))
                                  .filter((d): d is EmulationModel.EmulatedDevices.EmulatedDevice => d !== null);
      const lastDevice = expectedDevices[expectedDevices.length - 1];

      view.input.onPreviousDevice();
      await toolbar.updateComplete;

      assert.strictEqual(deviceModeModel.type(), EmulationModel.DeviceModeModel.Type.Device);
      assert.strictEqual(deviceModeModel.device(), lastDevice);
    });

    it('reports hasDevicePresets false when no device presets are enabled', async () => {
      const devicesList = EmulationModel.EmulatedDevices.EmulatedDevicesList.instance();
      sinon.stub(devicesList, 'standard').returns([]);
      sinon.stub(devicesList, 'custom').returns([]);
      const view = createViewFunctionStub(Emulation.DeviceModeToolbar.DeviceModeToolbar);
      toolbar = new Emulation.DeviceModeToolbar.DeviceModeToolbar(undefined, view);
      toolbar.model = deviceModeModel;
      deviceModeModel.emulate(EmulationModel.DeviceModeModel.Type.Responsive, null, null);
      renderElementIntoDOM(toolbar);
      await toolbar.updateComplete;

      assert.isFalse(view.input.hasDevicePresets);
    });

    function createStepperViewInput(
        deviceModeOptions: Emulation.DeviceModeToolbar.DeviceModeOptions,
        hasDevicePresets = true,
        ): Emulation.DeviceModeToolbar.ViewInput {
      const settings = Common.Settings.Settings.instance();
      return {
        isResponsive: true,
        isFullHeight: false,
        hasDevicePresets,
        widthValue: '400',
        heightValue: '800',
        heightPlaceholder: '',
        modeButtonTitle: '',
        modeButtonDisabled: false,
        showSpanButton: false,
        showPostureItem: false,
        deviceModeOptions,
        scaleOptions: [],
        dprOptions: [],
        uaOptions: [],
        postureOptions: [],
        selectedDeviceOption: deviceModeOptions.responsive,
        deviceText: 'Responsive',
        scaleText: '100%',
        dprText: '2',
        uaText: 'Mobile',
        postureText: 'Continuous',
        onDeviceChange: () => {},
        onPreviousDevice: () => {},
        onNextDevice: () => {},
        onWidthChange: () => {},
        onHeightChange: () => {},
        onScaleChange: () => {},
        onDeviceScaleChange: () => {},
        onUAChange: () => {},
        onPostureChange: () => {},
        onModeMenuClick: () => {},
        onSpanClick: () => {},
        onMoreOptionsClick: () => {},
        autoAdjustScaleSetting: settings.createSetting('test-auto-adjust-scale', false),
        showDeviceScaleFactorSetting: settings.createSetting('test-show-dpr', false),
        showUserAgentTypeSetting: settings.createSetting('test-show-ua', false),
      };
    }

    it('includes the adjacent preset names in previous and next stepper tooltips', () => {
      const container = document.createElement('div');
      Emulation.DeviceModeToolbar.DEFAULT_VIEW(
          createStepperViewInput({
            responsive: {device: null, title: 'Responsive', selected: true, jslogContext: 'responsive'},
            groups: [{
              label: 'Devices',
              options: [
                {device: null, title: 'Pixel 7', selected: false, jslogContext: 'pixel-7'},
                {device: null, title: 'iPhone 14', selected: false, jslogContext: 'iphone-14'},
              ],
            }],
            edit: {title: 'Edit…', jslogContext: 'edit'},
          }),
          undefined, container);

      const previousButton = container.querySelector<HTMLElement>('devtools-button[jslog*="previous-device"]');
      const nextButton = container.querySelector<HTMLElement>('devtools-button[jslog*="next-device"]');
      assert.exists(previousButton);
      assert.exists(nextButton);
      assert.strictEqual(previousButton.title, 'Previous device: iPhone 14');
      assert.strictEqual(nextButton.title, 'Next device: Pixel 7');

      Emulation.DeviceModeToolbar.DEFAULT_VIEW(
          createStepperViewInput({
            responsive: {device: null, title: 'Responsive', selected: false, jslogContext: 'responsive'},
            groups: [{
              label: 'Devices',
              options: [
                {device: null, title: 'Pixel 7', selected: true, jslogContext: 'pixel-7'},
                {device: null, title: 'iPhone 14', selected: false, jslogContext: 'iphone-14'},
              ],
            }],
            edit: {title: 'Edit…', jslogContext: 'edit'},
          }),
          undefined, container);

      assert.strictEqual(previousButton.title, 'Previous device: Responsive');
      assert.strictEqual(nextButton.title, 'Next device: iPhone 14');
    });

    it('falls back to generic stepper tooltips when no presets are enabled', () => {
      const container = document.createElement('div');
      Emulation.DeviceModeToolbar.DEFAULT_VIEW(
          createStepperViewInput({
            responsive: {device: null, title: 'Responsive', selected: true, jslogContext: 'responsive'},
            groups: [],
            edit: {title: 'Edit…', jslogContext: 'edit'},
          },
                                 false),
          undefined, container);

      const previousButton = container.querySelector<HTMLElement>('devtools-button[jslog*="previous-device"]');
      const nextButton = container.querySelector<HTMLElement>('devtools-button[jslog*="next-device"]');
      assert.exists(previousButton);
      assert.exists(nextButton);
      assert.strictEqual(previousButton.title, 'Previous device');
      assert.strictEqual(nextButton.title, 'Next device');
    });

    it('renders device preset stepper buttons screenshot', async () => {
      deviceModeModel.emulate(EmulationModel.DeviceModeModel.Type.Responsive, null, null);
      toolbar.element.style.display = 'flex';
      renderElementIntoDOM(toolbar, {includeCommonStyles: true, width: 720, height: 32});
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();

      await assertScreenshot('emulation/device_mode_toolbar_stepper.png');
    });
  });
});
