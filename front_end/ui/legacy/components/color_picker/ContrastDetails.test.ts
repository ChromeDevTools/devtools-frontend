// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../../core/common/common.js';
import * as Host from '../../../../core/host/host.js';
import * as SDK from '../../../../core/sdk/sdk.js';
import {renderElementIntoDOM} from '../../../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';
import {setupSettingsHooks} from '../../../../testing/SettingsHelpers.js';
import {createViewFunctionStub} from '../../../../testing/ViewFunctionHelpers.js';
import type * as Buttons from '../../../components/buttons/buttons.js';
import * as UI from '../../legacy.js';

import * as ColorPicker from './color_picker.js';
import spectrumStyles from './spectrum.css.js';

const {ContrastDetails, DEFAULT_VIEW, Events} = ColorPicker.ContrastDetails;
const {ContrastInfo} = ColorPicker.ContrastInfo;

function parseLegacyColor(text: string): Common.Color.Legacy {
  const color = Common.Color.parse(text)?.asLegacyColor();
  assert.exists(color);
  return color;
}

function assertLoaded(input: ColorPicker.ContrastDetails.ViewInput):
    asserts input is ColorPicker.ContrastDetails.LoadedViewInput {
  assert.strictEqual(input.state, 'loaded');
}

describe('ContrastDetails', () => {
  setupLocaleHooks();
  setupSettingsHooks();

  async function createWidget(contrastInfo: ColorPicker.ContrastInfo.ContrastInfo) {
    const view = createViewFunctionStub(ContrastDetails);
    const widget = new ContrastDetails(undefined, view);
    widget.contrastInfo = contrastInfo;
    renderElementIntoDOM(widget);
    await view.nextInput;
    return {view, widget};
  }

  it('passes unavailable state for null ContrastInfo', async () => {
    const contrastInfo = new ContrastInfo(null);
    const {view} = await createWidget(contrastInfo);

    assert.deepEqual(view.input, {state: 'unavailable'});
  });

  it('computes WCAG contrast thresholds, pass/fail flags, and suggested colors', async () => {
    const contrastInfo = new ContrastInfo({
      backgroundColors: ['#f4f6f9'],
      computedFontSize: '14px',
      computedFontWeight: '400',
    });
    contrastInfo.setColor(parseLegacyColor('rgba(88 128 214 / 85%)'), Common.Color.Format.HEX);
    const {view, widget} = await createWidget(contrastInfo);

    assertLoaded(view.input);
    assert.isFalse(view.input.useAPCA);
    assert.strictEqual(view.input.targetColorFormat, Common.Color.Format.HEX);
    assert.isNotNull(view.input.contrastRatio);
    assert.exists(view.input.aa);
    assert.exists(view.input.aaa);
    assert.isFalse(view.input.aa.passes);
    assert.isFalse(view.input.aaa.passes);
    assert.exists(view.input.aa.suggestedColor);
    assert.exists(view.input.aaa.suggestedColor);
    assert.notStrictEqual(view.input.aa.suggestedColor.asString(Common.Color.Format.RGBA),
                          view.input.aaa.suggestedColor.asString(Common.Color.Format.RGBA));
    assert.isUndefined(view.input.apca);

    const suggestedSpy = sinon.spy();
    widget.addEventListener(Events.COLOR_SUGGESTED, suggestedSpy);
    view.input.onSuggestColor(view.input.aa.suggestedColor);
    sinon.assert.calledOnceWithExactly(suggestedSpy, sinon.match({data: view.input.aa.suggestedColor}));

    contrastInfo.setColor(parseLegacyColor('#000000'), Common.Color.Format.HEX);
    const passingInput = await view.nextInput;
    assertLoaded(passingInput);
    assert.isTrue(passingInput.aa?.passes);
    assert.isTrue(passingInput.aaa?.passes);
    assert.isUndefined(passingInput.aa?.suggestedColor);
    assert.isUndefined(passingInput.aaa?.suggestedColor);
  });

  it('computes APCA contrast when APCA setting is enabled', async () => {
    Common.Settings.Settings.instance().resolve(SDK.SDKSettings.apcaSettingDescriptor).set(true);
    const contrastInfo = new ContrastInfo({
      backgroundColors: ['#ffffff'],
      computedFontSize: '24px',
      computedFontWeight: '400',
    });
    contrastInfo.setColor(parseLegacyColor('#cccccc'), Common.Color.Format.RGB);
    const {view} = await createWidget(contrastInfo);

    assertLoaded(view.input);
    assert.isTrue(view.input.useAPCA);
    assert.isNotNull(view.input.contrastRatio);
    assert.exists(view.input.apca);
    assert.isNotNull(view.input.apca.threshold);
    assert.isFalse(view.input.apca.passes);
    assert.exists(view.input.apca.suggestedColor);
    assert.isUndefined(view.input.aa);
    assert.isUndefined(view.input.aaa);
  });

  it('starts background color picker when expanding with unknown contrast', async () => {
    const setEyeDropperActive =
        sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'setEyeDropperActive');
    const contrastInfo = new ContrastInfo({
      backgroundColors: ['#ffffff', '#000000'],
      computedFontSize: '14px',
      computedFontWeight: '400',
    });
    contrastInfo.setColor(parseLegacyColor('#333333'));
    const {view, widget} = await createWidget(contrastInfo);

    assertLoaded(view.input);
    assert.isNull(view.input.contrastRatio);
    assert.isFalse(view.input.colorPickerActive);

    const expansionSpy = sinon.spy();
    const mainPickerSpy = sinon.spy();
    widget.addEventListener(Events.EXPANSION_CHANGED, expansionSpy);
    widget.addEventListener(Events.MAIN_COLOR_PICKER_TOGGLED, mainPickerSpy);

    view.input.toggleExpand();
    const expandedInput = await view.nextInput;

    assertLoaded(expandedInput);
    assert.isTrue(expandedInput.expanded);
    assert.isTrue(expandedInput.colorPickerActive);
    sinon.assert.calledWithExactly(setEyeDropperActive, true);
    sinon.assert.calledOnceWithExactly(mainPickerSpy, sinon.match({data: false}));
    sinon.assert.calledOnceWithExactly(expansionSpy, sinon.match({data: true}));
  });

  it('survives re-entrant stopPickingColor during startPickingColor and cleans up on willHide', async () => {
    const setEyeDropperActive =
        sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'setEyeDropperActive');
    const contrastInfo = new ContrastInfo({
      backgroundColors: ['#f4f6f9'],
      computedFontSize: '14px',
      computedFontWeight: '400',
    });
    contrastInfo.setColor(parseLegacyColor('#333333'));
    const {view, widget} = await createWidget(contrastInfo);

    // Mimic Spectrum.contrastDetailsBackgroundColorPickerToggled calling toggleColorPicker(false).
    const toggledEvents: boolean[] = [];
    widget.addEventListener(Events.BACKGROUND_COLOR_PICKER_WILL_BE_TOGGLED, event => {
      toggledEvents.push(event.data);
      if (event.data) {
        widget.stopPickingColor();
      }
    });

    assertLoaded(view.input);
    view.input.toggleBackgroundColorPicker();
    const activeInput = await view.nextInput;

    assertLoaded(activeInput);
    assert.isTrue(activeInput.colorPickerActive);
    assert.deepEqual(toggledEvents, [true]);
    sinon.assert.calledOnceWithExactly(setEyeDropperActive, true);

    widget.detach();
    assert.deepEqual(toggledEvents, [true, false]);
    sinon.assert.calledWithExactly(setEyeDropperActive.secondCall, false);
  });

  it('updates background color and stops eyedropper on EyeDropperPickedColor', async () => {
    const setEyeDropperActive =
        sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'setEyeDropperActive');
    const bringToFront = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'bringToFront');
    const contrastInfo = new ContrastInfo({
      backgroundColors: ['#ffffff', '#000000'],
      computedFontSize: '14px',
      computedFontWeight: '400',
    });
    contrastInfo.setColor(parseLegacyColor('#000000'));
    const {view, widget} = await createWidget(contrastInfo);

    widget.startPickingColor();
    const pickingInput = await view.nextInput;
    assertLoaded(pickingInput);
    assert.isTrue(pickingInput.colorPickerActive);

    Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.dispatchEventToListeners(
        Host.InspectorFrontendHostAPI.Events.EyeDropperPickedColor, {r: 255, g: 255, b: 255, a: 255});

    const updatedInput = await view.nextInput;
    assertLoaded(updatedInput);
    assert.isFalse(updatedInput.colorPickerActive);
    assert.isNotNull(updatedInput.bgColor);
    assert.isNotNull(updatedInput.contrastRatio);
    assert.isTrue(updatedInput.aa?.passes);
    sinon.assert.calledWithExactly(setEyeDropperActive.lastCall, false);
    sinon.assert.calledOnce(bringToFront);
  });

  it('swaps contrastInfo listeners when contrastInfo is replaced while showing', async () => {
    const firstInfo = new ContrastInfo({
      backgroundColors: ['#ffffff'],
      computedFontSize: '14px',
      computedFontWeight: '400',
    });
    firstInfo.setColor(parseLegacyColor('#000000'));
    const {view, widget} = await createWidget(firstInfo);
    const initialCalls = view.callCount;

    const secondInfo = new ContrastInfo({
      backgroundColors: ['#000000'],
      computedFontSize: '14px',
      computedFontWeight: '400',
    });
    secondInfo.setColor(parseLegacyColor('#ffffff'));
    widget.contrastInfo = secondInfo;
    await view.nextInput;
    const callsAfterSwap = view.callCount;
    assert.isAbove(callsAfterSwap, initialCalls);

    // Updating the detached firstInfo must not trigger a re-render.
    firstInfo.setColor(parseLegacyColor('#ff0000'));
    await widget.updateComplete;
    sinon.assert.callCount(view, callsAfterSwap);

    // Updating the active secondInfo triggers a re-render.
    secondInfo.setColor(parseLegacyColor('#222222'));
    const nextInput = await view.nextInput;
    assertLoaded(nextInput);
    assert.isFalse(nextInput.aa?.passes);
  });

  it('updates contrast info while preserving fgColor and clearing stale values on null', async () => {
    const setEyeDropperActive =
        sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'setEyeDropperActive');
    const contrastInfo = new ContrastInfo(null, true);
    contrastInfo.setColor(parseLegacyColor('#000000'), Common.Color.Format.HEX);
    const {view, widget} = await createWidget(contrastInfo);
    assert.deepEqual(view.input, {state: 'loading'});

    contrastInfo.update({
      backgroundColors: ['#ffffff'],
      computedFontSize: '14px',
      computedFontWeight: '400',
    });
    const loadedInput = await view.nextInput;
    assertLoaded(loadedInput);
    assert.strictEqual(loadedInput.targetColorFormat, Common.Color.Format.HEX);
    assert.isNotNull(loadedInput.fgColor);
    assert.closeTo(loadedInput.contrastRatio!, 21, 0.01);

    widget.startPickingColor();
    const pickingInput = await view.nextInput;
    assertLoaded(pickingInput);
    assert.isTrue(pickingInput.colorPickerActive);
    sinon.assert.calledOnceWithExactly(setEyeDropperActive, true);

    const callsBeforeClear = view.callCount;
    contrastInfo.update(null);
    const clearedInput = await view.nextInput;
    await widget.updateComplete;
    assert.deepEqual(clearedInput, {state: 'unavailable'});
    sinon.assert.callCount(view, callsBeforeClear + 1);
    assert.isNull(contrastInfo.bgColor());
    assert.isNull(contrastInfo.contrastRatio());
    sinon.assert.calledTwice(setEyeDropperActive);
    sinon.assert.calledWithExactly(setEyeDropperActive.secondCall, false);
  });

  describe('view', () => {
    function createViewInput(overrides: Partial<ColorPicker.ContrastDetails.LoadedViewInput> = {}):
        ColorPicker.ContrastDetails.LoadedViewInput {
      return {
        state: 'loaded',
        toggleBackgroundColorPicker: sinon.spy(),
        onSuggestColor: sinon.spy(),
        toggleExpand: sinon.spy(),
        onShowHelp: sinon.spy(),
        colorPickerActive: false,
        expanded: false,
        expanderId: 'expander-1',
        useAPCA: false,
        fgColor: parseLegacyColor('#000000'),
        bgColor: parseLegacyColor('#ffffff'),
        targetColorFormat: Common.Color.Format.HEX,
        contrastRatio: 21,
        aa: {threshold: 4.5, passes: true},
        aaa: {threshold: 7, passes: true},
        ...overrides,
      };
    }

    it('renders empty collapsed row while loading', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      DEFAULT_VIEW({state: 'loading'}, undefined, target);

      assert.isTrue(target.classList.contains('spectrum-contrast-details'));
      assert.isTrue(target.classList.contains('collapsed'));
      assert.notExists(target.querySelector('.no-contrast-info-available'));
    });

    it('renders no-contrast-info-available with flex-none when unavailable', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      DEFAULT_VIEW({state: 'unavailable'}, undefined, target);

      assert.isTrue(target.classList.contains('flex-none'));
      assert.isFalse(target.classList.contains('spectrum-contrast-details'));
      assert.exists(target.querySelector('.no-contrast-info-available'));
    });

    it('does not set contrast-fail when contrast is unknown', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      DEFAULT_VIEW(createViewInput({
                     bgColor: null,
                     contrastRatio: null,
                     aa: undefined,
                     aaa: undefined,
                   }),
                   undefined, target);

      assert.isFalse(target.classList.contains('contrast-fail'));
      assert.exists(target.querySelector('.contrast-details-value.contrast-unknown'));
      assert.exists(target.querySelector('.no-contrast-info-available'));
      assert.isTrue(target.querySelector('.swatch')?.classList.contains('swatch-inner-white'));
    });

    it('renders APCA threshold without AA/AAA rows', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      DEFAULT_VIEW(createViewInput({
                     expanded: true,
                     useAPCA: true,
                     contrastRatio: 85,
                     apca: {threshold: 60, passes: true},
                     aa: undefined,
                     aaa: undefined,
                   }),
                   undefined, target);

      assert.isFalse(target.classList.contains('contrast-fail'));
      const labels = Array.from(target.querySelectorAll('.contrast-link-label')).map(el => el.textContent?.trim());
      assert.deepEqual(labels, ['APCA']);
    });

    it('shows the icon that matches the contrast level', () => {
      const target = document.createElement('div');
      UI.DOMUtilities.appendStyle(target, spectrumStyles);
      renderElementIntoDOM(target);
      const visibleIcons = (aa: boolean, aaa: boolean): Array<string|null> => {
        DEFAULT_VIEW(createViewInput({aa: {threshold: 4.5, passes: aa}, aaa: {threshold: 7, passes: aaa}}), undefined,
                     target);
        return Array.from(target.querySelectorAll('.contrast-details-value devtools-icon'))
            .filter(icon => getComputedStyle(icon).display !== 'none')
            .map(icon => icon.getAttribute('name'));
      };

      assert.deepEqual(visibleIcons(true, true), ['check-double']);
      assert.deepEqual(visibleIcons(true, false), ['checkmark']);
      assert.deepEqual(visibleIcons(false, false), ['clear']);
    });

    it('does not toggle the background color picker button on click', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      DEFAULT_VIEW(createViewInput({expanded: true}), undefined, target);

      const pickerButton = target.querySelector<Buttons.Button.Button>('.spectrum-eye-dropper devtools-button');
      assert.exists(pickerButton);
      pickerButton.click();
      assert.isFalse(pickerButton.toggled);
    });
  });
});
