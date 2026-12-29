// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Protocol from '../../generated/protocol.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';

import * as SDK from './sdk.js';

describe('EmulationModel', () => {
  setupRuntimeHooks();
  setupLocaleHooks();
  it('should track screen orientation lock state from CDP events', () => {
    const universe = new TestUniverse();
    const parentTarget = universe.createTarget();
    const target = universe.createTarget({parentTarget});
    const emulationModel = target.model(SDK.EmulationModel.EmulationModel);
    assert.isNotNull(emulationModel);

    // Initially not locked.
    assert.isFalse(emulationModel!.isScreenOrientationLocked());
    assert.isNull(emulationModel!.lockedOrientation());

    // Simulate lock event.
    const orientation = {type: 'portraitPrimary' as Protocol.Emulation.ScreenOrientationType, angle: 0};
    emulationModel!.screenOrientationLockChanged({locked: true, orientation});
    assert.isTrue(emulationModel!.isScreenOrientationLocked());
    assert.deepEqual(emulationModel!.lockedOrientation(), orientation);

    // Simulate unlock event.
    emulationModel!.screenOrientationLockChanged({locked: false});
    assert.isFalse(emulationModel!.isScreenOrientationLocked());
    assert.isNull(emulationModel!.lockedOrientation());
  });

  it('should dispatch SCREEN_ORIENTATION_LOCK_CHANGED event', () => {
    const universe = new TestUniverse();
    const parentTarget = universe.createTarget();
    const target = universe.createTarget({parentTarget});
    const emulationModel = target.model(SDK.EmulationModel.EmulationModel);
    assert.isNotNull(emulationModel);

    const eventSpy = sinon.spy();
    emulationModel!.addEventListener(SDK.EmulationModel.EmulationModelEvents.SCREEN_ORIENTATION_LOCK_CHANGED, eventSpy);

    const orientation = {type: 'landscapePrimary' as Protocol.Emulation.ScreenOrientationType, angle: 90};
    emulationModel!.screenOrientationLockChanged({locked: true, orientation});
    sinon.assert.calledOnce(eventSpy);
    assert.deepEqual(eventSpy.firstCall.args[0].data, {locked: true, orientation});
  });

  it('should `emulateTouch` enable touch emulation', async () => {
    const universe = new TestUniverse();
    const parentTarget = universe.createTarget();
    const target = universe.createTarget({parentTarget});
    const emulationModel = target.model(SDK.EmulationModel.EmulationModel);
    const emulationAgent = target.emulationAgent();
    const spySetTouchEmulationEnabled = sinon.stub(emulationAgent, 'invoke_setTouchEmulationEnabled');
    const spySetEmitTouchEventsForMouse = sinon.stub(emulationAgent, 'invoke_setEmitTouchEventsForMouse');
    sinon.assert.notCalled(spySetTouchEmulationEnabled);
    sinon.assert.notCalled(spySetEmitTouchEventsForMouse);

    await emulationModel!.emulateTouch(true, true);

    sinon.assert.calledOnce(spySetTouchEmulationEnabled);
    sinon.assert.calledOnce(spySetEmitTouchEventsForMouse);
    sinon.assert.calledWith(spySetTouchEmulationEnabled, {enabled: true, maxTouchPoints: 1});
  });

  it('should `emulateTouch` not enable touch emulation when `setTouchEmulationAllowed` is called with false',
     async () => {
       const universe = new TestUniverse();
       const parentTarget = universe.createTarget();
       const target = universe.createTarget({parentTarget});
       const emulationModel = target.model(SDK.EmulationModel.EmulationModel);
       const emulationAgent = target.emulationAgent();
       const spySetTouchEmulationEnabled = sinon.stub(emulationAgent, 'invoke_setTouchEmulationEnabled');
       const spySetEmitTouchEventsForMouse = sinon.stub(emulationAgent, 'invoke_setEmitTouchEventsForMouse');
       sinon.assert.notCalled(spySetTouchEmulationEnabled);
       sinon.assert.notCalled(spySetEmitTouchEventsForMouse);

       emulationModel!.setTouchEmulationAllowed(false);
       await emulationModel!.emulateTouch(true, true);

       sinon.assert.notCalled(spySetTouchEmulationEnabled);
       sinon.assert.notCalled(spySetEmitTouchEventsForMouse);
     });

  it('updates disabled image types when JPEG XL format disabling is toggled', () => {
    const universe = new TestUniverse();
    const parentTarget = universe.createTarget();
    const target = universe.createTarget({parentTarget});
    target.model(SDK.EmulationModel.EmulationModel);
    const emulationAgent = target.emulationAgent();
    const spySetDisabledImageTypes = sinon.stub(emulationAgent, 'invoke_setDisabledImageTypes');

    const jpegXlFormatDisabledSetting =
        universe.settings.resolve(SDK.SDKSettings.jpegXlFormatDisabledSettingDescriptor);
    jpegXlFormatDisabledSetting.set(true);

    sinon.assert.calledOnce(spySetDisabledImageTypes);
    sinon.assert.calledWith(spySetDisabledImageTypes, {imageTypes: [Protocol.Emulation.DisabledImageType.Jxl]});
  });

  it('`setSafeAreaInsets` forwards insets to setSafeAreaInsetsOverride', async () => {
    const universe = new TestUniverse();
    const parentTarget = universe.createTarget();
    const target = universe.createTarget({parentTarget});
    const emulationModel = target.model(SDK.EmulationModel.EmulationModel);
    assert.isNotNull(emulationModel);
    const spy = sinon.stub(target.emulationAgent(), 'invoke_setSafeAreaInsetsOverride');

    await emulationModel.setSafeAreaInsets({top: 59, left: 0, bottom: 34, right: 0});

    sinon.assert.calledOnceWithExactly(spy, {insets: {top: 59, left: 0, bottom: 34, right: 0}});
  });

  it('`setSafeAreaInsets` with empty insets clears the override', async () => {
    const universe = new TestUniverse();
    const parentTarget = universe.createTarget();
    const target = universe.createTarget({parentTarget});
    const emulationModel = target.model(SDK.EmulationModel.EmulationModel);
    assert.isNotNull(emulationModel);
    const spy = sinon.stub(target.emulationAgent(), 'invoke_setSafeAreaInsetsOverride');

    await emulationModel.setSafeAreaInsets({});

    sinon.assert.calledOnceWithExactly(spy, {insets: {}});
  });

  it('applies data saver override setting changes to the target', () => {
    const universe = new TestUniverse();
    const parentTarget = universe.createTarget();
    const target = universe.createTarget({parentTarget});
    target.model(SDK.EmulationModel.EmulationModel);
    const emulationAgent = target.emulationAgent();
    const spySetDataSaverOverride = sinon.stub(emulationAgent, 'invoke_setDataSaverOverride');

    const dataSaverSetting = universe.settings.resolve(SDK.SDKSettings.dataSaverSettingDescriptor);
    dataSaverSetting.set(SDK.EmulationModel.DataSaverOverride.ENABLED);

    sinon.assert.calledOnce(spySetDataSaverOverride);
    sinon.assert.calledWith(spySetDataSaverOverride, {dataSaverEnabled: true});
  });

  it('removes data saver setting change listener when disposed', () => {
    const universe = new TestUniverse();
    const parentTarget = universe.createTarget();
    const target = universe.createTarget({parentTarget});
    const emulationModel = target.model(SDK.EmulationModel.EmulationModel);
    assert.isNotNull(emulationModel);
    const emulationAgent = target.emulationAgent();
    const spySetDataSaverOverride = sinon.stub(emulationAgent, 'invoke_setDataSaverOverride');

    target.dispose('test');
    spySetDataSaverOverride.resetHistory();

    const dataSaverSetting = universe.settings.resolve(SDK.SDKSettings.dataSaverSettingDescriptor);
    dataSaverSetting.set(SDK.EmulationModel.DataSaverOverride.DISABLED);

    sinon.assert.notCalled(spySetDataSaverOverride);
  });

  it('does not emulate vision deficiency on startup when set to none, and forwards changes', () => {
    const universe = new TestUniverse();
    universe.settings.resolve(SDK.SDKSettings.emulatedVisionDeficiencySettingDescriptor)
        .set(Protocol.Emulation.SetEmulatedVisionDeficiencyRequestType.None);
    const connection = new MockCDPConnection();
    const sendSpy = sinon.spy(connection, 'send');
    const parentTarget = universe.createTarget({connection});
    const target = universe.createTarget({parentTarget});
    target.model(SDK.EmulationModel.EmulationModel);

    assert.isFalse(sendSpy.getCalls().some(call => call.args[0] === 'Emulation.setEmulatedVisionDeficiency'));

    const spySetVisionDeficiency = sinon.stub(target.emulationAgent(), 'invoke_setEmulatedVisionDeficiency');
    universe.settings.resolve(SDK.SDKSettings.emulatedVisionDeficiencySettingDescriptor)
        .set(Protocol.Emulation.SetEmulatedVisionDeficiencyRequestType.BlurredVision);
    sinon.assert.calledOnceWithExactly(spySetVisionDeficiency,
                                       {type: Protocol.Emulation.SetEmulatedVisionDeficiencyRequestType.BlurredVision});

    universe.settings.resolve(SDK.SDKSettings.emulatedVisionDeficiencySettingDescriptor)
        .set(Protocol.Emulation.SetEmulatedVisionDeficiencyRequestType.None);
    sinon.assert.calledWithExactly(spySetVisionDeficiency,
                                   {type: Protocol.Emulation.SetEmulatedVisionDeficiencyRequestType.None});
  });

  it('removes settings and OverlayModel listeners when disposed via Symbol.dispose', () => {
    const universe = new TestUniverse();
    const parentTarget = universe.createTarget();
    const target = universe.createTarget({parentTarget});
    const emulationModel = target.model(SDK.EmulationModel.EmulationModel);
    assert.isNotNull(emulationModel);
    const overlayModel = emulationModel.overlayModel();
    assert.isNotNull(overlayModel);
    assert.isTrue(overlayModel.hasEventListeners(SDK.OverlayModel.Events.INSPECT_MODE_WILL_BE_TOGGLED));

    const spySetDataSaverOverride = sinon.stub(target.emulationAgent(), 'invoke_setDataSaverOverride');
    emulationModel[Symbol.dispose]();
    spySetDataSaverOverride.resetHistory();

    assert.isFalse(overlayModel.hasEventListeners(SDK.OverlayModel.Events.INSPECT_MODE_WILL_BE_TOGGLED));
    const dataSaverSetting = universe.settings.resolve(SDK.SDKSettings.dataSaverSettingDescriptor);
    dataSaverSetting.set(SDK.EmulationModel.DataSaverOverride.ENABLED);
    sinon.assert.notCalled(spySetDataSaverOverride);
  });

  it('forwards no-preference CSS media feature overrides to Emulation.setEmulatedMedia', () => {
    const universe = new TestUniverse();
    const parentTarget = universe.createTarget();
    const target = universe.createTarget({parentTarget});
    target.model(SDK.EmulationModel.EmulationModel);
    const spySetEmulatedMedia = sinon.stub(target.emulationAgent(), 'invoke_setEmulatedMedia');

    universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeaturePrefersContrastSettingDescriptor)
        .set('no-preference');
    universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeaturePrefersReducedDataSettingDescriptor)
        .set('no-preference');
    universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeaturePrefersReducedMotionSettingDescriptor)
        .set('no-preference');
    universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeaturePrefersReducedTransparencySettingDescriptor)
        .set('no-preference');

    sinon.assert.calledWithExactly(spySetEmulatedMedia.lastCall, {
      media: '',
      features: [
        {name: 'color-gamut', value: ''},
        {name: 'prefers-color-scheme', value: ''},
        {name: 'forced-colors', value: ''},
        {name: 'prefers-contrast', value: 'no-preference'},
        {name: 'prefers-reduced-data', value: 'no-preference'},
        {name: 'prefers-reduced-motion', value: 'no-preference'},
        {name: 'prefers-reduced-transparency', value: 'no-preference'},
      ],
    });
  });
});
