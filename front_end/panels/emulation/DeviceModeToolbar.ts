// Copyright 2016 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import '../../ui/legacy/legacy.js';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as EmulationModel from '../../models/emulation/emulation.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directive, Directives, html, i18nTemplate, type LitTemplate, noChange, render} from '../../ui/lit/lit.js';
import * as SettingsUI from '../../ui/settings/settings.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import * as MobileThrottling from '../mobile_throttling/mobile_throttling.js';

class AutoWidthSelectDirective extends Directive.Directive {
  static itemWidthCache = new Map<string, string>();

  constructor(partInfo: Directive.PartInfo) {
    super(partInfo);
    if (partInfo.type !== Directive.PartType.ELEMENT) {
      throw new Error('AutoWidthSelectDirective must be used as an element directive');
    }
  }

  override update(part: Directive.ElementPart, [text]: [string]): unknown {
    const select = part.element as HTMLSelectElement;

    let widthPx = AutoWidthSelectDirective.itemWidthCache.get(text);
    if (!widthPx) {
      // eslint-disable-next-line @devtools/no-imperative-dom-api
      const measuringElement = document.createElement('select');
      measuringElement.className = select.className;
      measuringElement.style.width = 'fit-content';
      measuringElement.style.position = 'absolute';
      measuringElement.style.visibility = 'hidden';
      measuringElement.style.pointerEvents = 'none';

      measuringElement.appendChild(document.createElement('option'));
      measuringElement.options[0].textContent = text;

      // Append to the select's parent so it inherits the exact same Shadow DOM styles
      select.parentElement?.appendChild(measuringElement);
      const width = measuringElement.offsetWidth;
      measuringElement.remove();

      widthPx = width ? `${width}px` : '';
      if (width > 0) {
        AutoWidthSelectDirective.itemWidthCache.set(text, widthPx);
      }
    }

    select.style.width = widthPx;
    return this.render(text);
  }

  render(_text: string): unknown {
    return noChange;
  }
}

const autoWidthSelect = Directive.directive(AutoWidthSelectDirective);

const UIStrings = {
  /**
   * @description Title of the device dimensions selection item in the device mode toolbar.
   * @example {Responsive} PH1
   */
  dimensions: 'Dimensions: {PH1}',
  /**
   * @description Tooltip text and accessible label for the button in the device
   * mode toolbar that switches to the previous emulated device preset when no
   * target preset is available.
   */
  previousDevice: 'Previous device',
  /**
   * @description Tooltip text and accessible label for the button in the device
   * mode toolbar that switches to a specific previous emulated device preset.
   * @example {iPhone SE} PH1
   */
  previousDeviceS: 'Previous device: {PH1}',
  /**
   * @description Tooltip text and accessible label for the button in the device
   * mode toolbar that switches to the next emulated device preset when no
   * target preset is available.
   */
  nextDevice: 'Next device',
  /**
   * @description Tooltip text and accessible label for the button in the device
   * mode toolbar that switches to a specific next emulated device preset.
   * @example {iPhone SE} PH1
   */
  nextDeviceS: 'Next device: {PH1}',
  /**
   * @description Title of the device pixel ratio selection item in the device mode toolbar.
   * @example {2.0} PH1
   */
  dpr: 'DPR: {PH1}',
  /**
   * @description Title of the width input textbox in the device mode toolbar, for the width of the
   * webpage in pixels.
   */
  width: 'Width',
  /**
   * @description Title of the height input textbox in the device mode toolbar, for the height of the
   * webpage in pixels. 'leave empty for full' is an instruction to the user - the webpage will be
   * full-height if this textbox is left empty.
   */
  heightLeaveEmptyForFull: 'Height (leave empty for full)',
  /**
   * @description Tooltip for a drop-down menu where the user can select the zoom percentage of
   * the webpage preview.
   */
  zoom: 'Zoom',
  /**
   * @description Tooltip for a drop-down menu where the user can select the device pixel ratio
   * (the ratio between physical pixels on a screen and CSS logical pixels) of the webpage
   * preview.
   */
  devicePixelRatio: 'Device pixel ratio',
  /**
   * @description Tooltip for a drop-down menu where the user can select the device type (e.g.
   * Mobile or Desktop).
   */
  deviceType: 'Device type',
  /**
   * @description Tooltip text for a three dots menu button which shows an expanded set of options.
   */
  moreOptions: 'More options',
  /**
   * @description A menu item in the drop-down box that allows the user to select the zoom level.
   * Labels the option to automatically fit the preview to the available window space in the device mode toolbar.
   */
  fitToWindow: 'Fit to window',
  /**
   * @description A menu item in the drop-down box that allows the user to select the device pixel
   * ratio. Labels the default value which varies between device types, represented by the
   * placeholder, which is a number, in the device mode toolbar.
   * @example {4.3} PH1
   */
  defaultF: '{PH1} (default)',

  /**
   * @description Command to hide a display in the device mode toolbar that shows the different media
   * queries for the device, above the device screen.
   * https://web.dev/learn/design/media-queries
   */
  hideMediaQueries: 'Hide media queries',
  /**
   * @description Command to show a display in the device mode toolbar that shows the different media
   * queries for the device, above the device screen.
   * https://web.dev/learn/design/media-queries
   */
  showMediaQueries: 'Show media queries',
  /**
   * @description Command in the device mode toolbar to hide a virtual ruler,
   * displayed above and next to the device screen.
   */
  hideRulers: 'Hide rulers',
  /**
   * @description Command in the device mode toolbar to show a virtual ruler,
   * displayed above and next to the device screen.
   */
  showRulers: 'Show rulers',
  /**
   * @description Command in the device mode toolbar to remove the drop-down menu from the toolbar
   * that lets the user override the device pixel ratio of the emulated device.
   */
  removeDevicePixelRatio: 'Remove device pixel ratio',
  /**
   * @description Command in the device mode toolbar to add the drop-down menu to the toolbar
   * that lets the user override the device pixel ratio of the emulated device.
   */
  addDevicePixelRatio: 'Add device pixel ratio',
  /**
   * @description Command in the device mode toolbar to remove the drop-down menu from the toolbar
   * that lets the user set the device type (e.g. Desktop or Mobile).
   */
  removeDeviceType: 'Remove device type',
  /**
   * @description Command in the device mode toolbar to add the drop-down menu to the toolbar
   * that lets the user set the device type (e.g. Desktop or Mobile).
   */
  addDeviceType: 'Add device type',
  /**
   * @description A context menu item in the device mode toolbar that resets all settings back to
   * their default values.
   */
  resetToDefaults: 'Reset to defaults',
  /**
   * @description A menu command in the device mode toolbar that closes DevTools.
   */
  closeDevtools: 'Close DevTools',
  /**
   * @description Title of the device selected in the device mode toolbar. The responsive device is
   * not a specific phone or tablet model but a virtual device that can change its height and width
   * dynamically by clicking and dragging the sides. Responsive refers to responsive design:
   * https://web.dev/learn/design
   */
  responsive: 'Responsive',
  /**
   * @description A context menu item in the device mode toolbar that takes the user to a screen
   * where they can add, edit, or remove custom devices.
   */
  edit: 'Edit…',
  /**
   * @description Group label for user-defined emulated devices in the device selector dropdown of
   * the device mode toolbar.
   */
  custom: 'Custom',
  /**
   * @description Text describing the portrait orientation of the emulated device.
   */
  portrait: 'Portrait',
  /**
   * @description Text describing the landscape orientation of the emulated device.
   */
  landscape: 'Landscape',
  /**
   * @description Title of a button in the device mode toolbar which rotates the device 90 degrees.
   */
  rotate: 'Rotate',
  /**
   * @description Tooltip of the rotate screen orientation button.
   */
  screenOrientationOptions: 'Screen orientation options',
  /**
   * @description Tooltip shown on the rotate button when screen orientation is locked by the page.
   */
  screenOrientationLocked: 'Screen orientation is locked by the page',
  /**
   * @description Tooltip for a button which toggles dual-screen mode to emulate devices with two screens.
   */
  toggleDualscreenMode: 'Toggle dual-screen mode',
  /**
   * @description Tooltip for a drop-down menu where the user can select the device
   * posture (e.g. Continuous or Folded).
   */
  devicePosture: 'Device posture',
  /**
   * @description Title of the network throttling selection in the device mode toolbar.
   */
  throttling: 'Throttling',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/emulation/DeviceModeToolbar.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const {ifDefined, live} = Directives;
const {widget} = UI.Widget;

export interface DeviceModeOption {
  device: EmulationModel.EmulatedDevices.EmulatedDevice|null;
  title: string;
  selected: boolean;
  jslogContext: string;
}

export interface DeviceGroup {
  label: string;
  options: DeviceModeOption[];
}

export interface DeviceModeOptions {
  responsive: DeviceModeOption;
  groups: DeviceGroup[];
  edit: {title: string, jslogContext: string};
}

function getSelectableDeviceOptions(deviceModeOptions: DeviceModeOptions): DeviceModeOption[] {
  return [
    deviceModeOptions.responsive,
    ...deviceModeOptions.groups.flatMap(group => group.options),
  ];
}

function getAdjacentDeviceOption(selectableOptions: DeviceModeOption[], delta: -1|1): DeviceModeOption|null {
  if (selectableOptions.length <= 1) {
    return null;
  }
  const currentIndex = selectableOptions.findIndex(option => option.selected);
  const startIndex = currentIndex === -1 ? 0 : currentIndex;
  return selectableOptions[(startIndex + delta + selectableOptions.length) % selectableOptions.length];
}

export interface ViewInput {
  isResponsive: boolean;
  isFullHeight: boolean;
  hasDevicePresets: boolean;
  widthValue: string;
  heightValue: string;
  heightPlaceholder: string;
  modeButtonTitle: string;
  modeButtonDisabled: boolean;
  showSpanButton: boolean;
  showPostureItem: boolean;
  deviceModeOptions: DeviceModeOptions;
  scaleOptions: Array<{title: string, value: number, selected: boolean, jslogContext: string}>;
  dprOptions: Array<{title: string, value: number, selected: boolean, jslogContext: string}>;
  uaOptions: Array<{title: string, value: EmulationModel.DeviceModeModel.UA, selected: boolean, jslogContext: string}>;
  postureOptions: Array<{title: string, value: string, selected: boolean}>;
  selectedDeviceOption: {title: string, selected: boolean, jslogContext: string}|undefined;
  deviceText: string;
  scaleText: string;
  dprText: string;
  uaText: string;
  postureText: string;
  onDeviceChange: (event: Event) => void;
  onPreviousDevice: () => void;
  onNextDevice: () => void;
  onWidthChange: (event: Event) => void;
  onHeightChange: (event: Event) => void;
  onScaleChange: (event: Event) => void;
  onDeviceScaleChange: (event: Event) => void;
  onUAChange: (event: Event) => void;
  onPostureChange: (event: Event) => void;
  onModeMenuClick: (event: Event) => void;
  onSpanClick: () => void;
  onMoreOptionsClick: (event: Event) => void;
  autoAdjustScaleSetting: Common.Settings.Setting<boolean>;
  showDeviceScaleFactorSetting: Common.Settings.Setting<boolean>;
  showUserAgentTypeSetting: Common.Settings.Setting<boolean>;
}

export type View = (input: ViewInput, output: undefined, target: HTMLElement|DocumentFragment) => void;

function createSizeInput(title: string, jslogContext: string, value: string|undefined, disabled: boolean|undefined,
                         placeholder: string|undefined, onChange: (event: Event) => void): LitTemplate {
  return html`
      <input type="number"
             max=${EmulationModel.DeviceModeModel.MaxDeviceSize}
             min=${EmulationModel.DeviceModeModel.MinDeviceSize}
             title=${title}
             class="device-mode-size-input"
             .disabled=${disabled ?? false}
             jslog=${VisualLogging.textField().track({change: true}).context(jslogContext)}
             .value=${value ?? ''}
             placeholder=${ifDefined(placeholder)}
             @change=${onChange}
             @keydown=${(event: Event): void => {
    const input = event.target as HTMLInputElement;
    let modifiedValue = UI.UIUtils.modifiedFloatNumber(Number(input.value), event);
    if (modifiedValue === null) {
      return;
    }
    modifiedValue = Math.min(modifiedValue, EmulationModel.DeviceModeModel.MaxDeviceSize);
    modifiedValue = Math.max(modifiedValue, EmulationModel.DeviceModeModel.MinDeviceSize);

    event.preventDefault();
    input.value = String(modifiedValue);
    input.dispatchEvent(new Event('change'));
  }}>`;
}

export const DEFAULT_VIEW: View = (input, _output, target) => {
  const selectableDeviceOptions = getSelectableDeviceOptions(input.deviceModeOptions);
  const previousDeviceOption = getAdjacentDeviceOption(selectableDeviceOptions, -1);
  const nextDeviceOption = getAdjacentDeviceOption(selectableDeviceOptions, 1);
  const previousDeviceTitle = previousDeviceOption ?
      i18nString(UIStrings.previousDeviceS, {PH1: previousDeviceOption.title}) :
      i18nString(UIStrings.previousDevice);
  const nextDeviceTitle = nextDeviceOption ? i18nString(UIStrings.nextDeviceS, {PH1: nextDeviceOption.title}) :
                                             i18nString(UIStrings.nextDevice);

  // clang-format off
  render(html`
    <devtools-toolbar class="main-toolbar">
      <div class="device-mode-empty-toolbar-element"></div>
      ${i18nTemplate(str_, UIStrings.dimensions, {PH1: html`
        <select class="dark-text toolbar-has-dropdown-shrinkable"
                ${autoWidthSelect(input.deviceText)}
                title=${i18nString(UIStrings.deviceType)}
                aria-label=${i18nString(UIStrings.deviceType)}
                @change=${input.onDeviceChange}
                .value=${live(input.selectedDeviceOption === input.deviceModeOptions.responsive ? 'Responsive' : (input.selectedDeviceOption?.title || 'Responsive'))}
                jslog=${VisualLogging.dropDown().track({change: true}).context('device')}>
          <option value="Responsive" .selected=${input.deviceModeOptions.responsive.selected} jslog=${VisualLogging.item(input.deviceModeOptions.responsive.jslogContext).track({click: true})}>
            ${input.deviceModeOptions.responsive.title}
          </option>
          ${input.deviceModeOptions.groups.map(group => html`
            <optgroup label=${group.label}>
              ${Directives.repeat(
                  group.options, o => o.title,
                  o => html`<option value=${o.title} .selected=${o.selected} jslog=${VisualLogging.item(o.jslogContext).track({click: true})}>${o.title}</option>`)}
            </optgroup>
          `)}
          <option value="Edit" jslog=${VisualLogging.item(input.deviceModeOptions.edit.jslogContext).track({click: true})}>
            ${input.deviceModeOptions.edit.title}
          </option>
        </select>`})}
      <devtools-button class="toolbar-button"
                       .data=${{
                         variant: Buttons.Button.Variant.TOOLBAR,
                         size: Buttons.Button.Size.MICRO,
                         iconName: 'chevron-left',
                         title: previousDeviceTitle,
                         disabled: !input.hasDevicePresets,
                       } as Buttons.Button.ButtonData}
                       jslog=${VisualLogging.action('previous-device').track({click: true})}
                       @click=${input.onPreviousDevice}>
      </devtools-button>
      <devtools-button class="toolbar-button"
                       .data=${{
                         variant: Buttons.Button.Variant.TOOLBAR,
                         size: Buttons.Button.Size.MICRO,
                         iconName: 'chevron-right',
                         title: nextDeviceTitle,
                         disabled: !input.hasDevicePresets,
                       } as Buttons.Button.ButtonData}
                       jslog=${VisualLogging.action('next-device').track({click: true})}
                       @click=${input.onNextDevice}>
      </devtools-button>

      ${createSizeInput(i18nString(UIStrings.width), 'width', input.widthValue, !input.isResponsive, '', input.onWidthChange)}

      <div class="device-mode-x">×</div>
      ${createSizeInput(i18nString(UIStrings.heightLeaveEmptyForFull), 'height', input.heightValue, !input.isResponsive, input.heightPlaceholder, input.onHeightChange)}

      <div class="device-mode-empty-toolbar-element"></div>
      <select class="dark-text toolbar-has-dropdown-shrinkable"
              ${autoWidthSelect(input.scaleText)}
              title=${i18nString(UIStrings.zoom)}
              aria-label=${i18nString(UIStrings.zoom)}
              @change=${input.onScaleChange}
              .value=${String(input.scaleOptions.find(o => o.selected)?.value ?? '')}
              jslog=${VisualLogging.dropDown().track({change: true}).context('scale')}>
        ${Directives.repeat(
            input.scaleOptions, o => o.value,
            o => html`<option value=${o.value} .selected=${o.selected} jslog=${VisualLogging.item(o.jslogContext).track({click: true})}>${o.title}</option>`)}
      </select>

      <div class="device-mode-empty-toolbar-element"></div>

      ${input.showDeviceScaleFactorSetting.get() ? html`
        <div class="toolbar-text">
          ${i18nTemplate(str_, UIStrings.dpr, {
            PH1: html`
              <select class="dark-text toolbar-has-dropdown-shrinkable"
                      ${autoWidthSelect(input.dprText)}
                    title=${i18nString(UIStrings.devicePixelRatio)}
                    aria-label=${i18nString(UIStrings.devicePixelRatio)}
                    @change=${input.onDeviceScaleChange}
                    .value=${String(input.dprOptions.find(o => o.selected)?.value ?? '')}
                    jslog=${VisualLogging.dropDown().track({change: true}).context('device-pixel-ratio')}
                    ?disabled=${!input.isResponsive}>
                ${Directives.repeat(
                    input.dprOptions, o => o.value,
                    o => html`<option value=${o.value} .selected=${o.selected} jslog=${VisualLogging.item(o.jslogContext).track({click: true})}>${o.title}</option>`)}
              </select>`,
          })}
        </div>` : ''}

      <div class="device-mode-empty-toolbar-element"></div>
      ${input.showUserAgentTypeSetting.get() ? html`
        <select class="dark-text toolbar-has-dropdown-shrinkable"
                ${autoWidthSelect(input.uaText)}
                title=${i18nString(UIStrings.deviceType)}
                aria-label=${i18nString(UIStrings.deviceType)}
                @change=${input.onUAChange}
                .value=${input.uaOptions.find(o => o.selected)?.value || ''}
                jslog=${VisualLogging.dropDown().track({change: true}).context('device-type')}
                ?disabled=${!input.isResponsive}>
          ${input.uaOptions.map(o => html`<option value=${o.value} .selected=${o.selected} jslog=${VisualLogging.item(o.jslogContext).track({click: true})}>${o.title}</option>`)}
        </select>` : ''}
      <select class="dark-text" ${widget(MobileThrottling.NetworkThrottlingSelector.NetworkThrottlingSelect, {
        title: i18nString(UIStrings.throttling),
        bindToGlobalConditions: true,
      })}></select>
      <select class="dark-text toolbar-has-dropdown-shrinkable" ${widget(
          MobileThrottling.ThrottlingManager.SaveDataOverrideSelect)}></select>

      <div class="device-mode-empty-toolbar-element"></div>
      <devtools-button class="toolbar-button"
                       .data=${{variant: Buttons.Button.Variant.TOOLBAR, iconName: 'screen-rotation'} as Buttons.Button.ButtonData}
                       jslog=${VisualLogging.action('screen-rotation').track({click: true})}
                       @click=${input.onModeMenuClick}
                       .title=${input.modeButtonTitle}
                       .disabled=${input.modeButtonDisabled}>
      </devtools-button>

      <!-- Show dual screen toolbar -->
      ${input.showSpanButton ? html`
        <devtools-button class="toolbar-button"
                         .data=${{variant: Buttons.Button.Variant.TOOLBAR, iconName: 'device-fold'} as Buttons.Button.ButtonData}
                         jslog=${VisualLogging.action('device-fold').track({click: true})}
                         .title=${i18nString(UIStrings.toggleDualscreenMode)}
                         @click=${input.onSpanClick}>
        </devtools-button>` : ''}

      <!-- Show posture toolbar menu for foldable devices. -->
      <div class="device-mode-empty-toolbar-element"></div>
      ${input.showPostureItem ? html`
        <select class="dark-text toolbar-has-dropdown-shrinkable"
                ${autoWidthSelect(input.postureText)}
                title=${i18nString(UIStrings.devicePosture)}
                aria-label=${i18nString(UIStrings.devicePosture)}
                @change=${input.onPostureChange}
                .value=${input.postureOptions.find(o => o.selected)?.value || ''}
                jslog=${VisualLogging.dropDown().track({change: true}).context('device-posture')}>
          ${input.postureOptions.map(o => html`<option value=${o.value} .selected=${o.selected} jslog=${VisualLogging.item(o.value.toLowerCase()).track({click: true})}>${o.title}</option>`)}
        </select>` : ''}
    </devtools-toolbar>
    <devtools-toolbar class="device-mode-toolbar-options" wrappable>
      <div class="device-mode-empty-toolbar-element"></div>
      <devtools-button
        .data=${{variant: Buttons.Button.Variant.TOOLBAR, iconName: 'dots-vertical', title: i18nString(UIStrings.moreOptions)} as Buttons.Button.ButtonData}
        @click=${input.onMoreOptionsClick}
        jslog=${VisualLogging.dropDown('more-options').track({click: true})}
      ></devtools-button></devtools-toolbar>
  `, target, {container: {
      classes: ['device-mode-toolbar'],
      attributes: {jslog: `${VisualLogging.toolbar('device-mode').track({resize: true})}`,
    },
  }});
  // clang-format on
};

export class DeviceModeToolbar extends UI.Widget.Widget {
  #model?: EmulationModel.DeviceModeModel.DeviceModeModel;
  readonly #showMediaInspectorSetting: Common.Settings.Setting<boolean>;
  readonly #showRulersSetting: Common.Settings.Setting<boolean>;
  readonly #showDeviceScaleFactorSetting: Common.Settings.Setting<boolean>;
  readonly #showUserAgentTypeSetting: Common.Settings.Setting<boolean>;
  readonly #autoAdjustScaleSetting: Common.Settings.Setting<boolean>;
  readonly #lastMode: Map<EmulationModel.EmulatedDevices.EmulatedDevice, EmulationModel.EmulatedDevices.Mode>;
  readonly #emulatedDevicesList: EmulationModel.EmulatedDevices.EmulatedDevicesList;
  readonly #persistenceSetting: Common.Settings.Setting<{device: string, orientation: string, mode: string}>;
  readonly #view: View;

  constructor(element?: HTMLElement, view: View = DEFAULT_VIEW) {
    super(element);
    this.#view = view;

    this.#showMediaInspectorSetting = Common.Settings.Settings.instance().resolve(
        SettingsUI.EmulationSettings.showMediaQueryInspectorSettingDescriptor);
    this.#showRulersSetting =
        Common.Settings.Settings.instance().resolve(SettingsUI.EmulationSettings.showRulersSettingDescriptor);
    this.#showDeviceScaleFactorSetting =
        Common.Settings.Settings.instance().createSetting('emulation.show-device-scale-factor', false);

    this.#showUserAgentTypeSetting =
        Common.Settings.Settings.instance().createSetting('emulation.show-user-agent-type', false);

    this.#autoAdjustScaleSetting =
        Common.Settings.Settings.instance().createSetting('emulation.auto-adjust-scale', true);

    this.#lastMode = new Map();

    this.#emulatedDevicesList = EmulationModel.EmulatedDevices.EmulatedDevicesList.instance();

    this.#persistenceSetting = Common.Settings.Settings.instance().createSetting(
        'emulation.device-mode-value', {device: '', orientation: '', mode: ''});
  }

  get model(): EmulationModel.DeviceModeModel.DeviceModeModel|undefined {
    return this.#model;
  }

  set model(model: EmulationModel.DeviceModeModel.DeviceModeModel) {
    if (this.#model === model) {
      return;
    }
    if (this.isShowing()) {
      this.#removeModelListeners();
    }
    this.#model = model;
    if (this.isShowing()) {
      this.#addModelListeners();
    }
    this.requestUpdate();
  }

  #addModelListeners(): void {
    if (!this.#model) {
      return;
    }
    this.#model.toolbarControlsEnabledSetting().addChangeListener(this.requestUpdate, this);
    this.#model.scaleSetting().addChangeListener(this.requestUpdate, this);
    this.#model.uaSetting().addChangeListener(this.requestUpdate, this);
    this.#model.deviceScaleFactorSetting().addChangeListener(this.requestUpdate, this);
    this.#model.addEventListener(EmulationModel.DeviceModeModel.Events.UPDATED, this.requestUpdate, this);
  }

  #removeModelListeners(): void {
    if (!this.#model) {
      return;
    }
    this.#model.toolbarControlsEnabledSetting().removeChangeListener(this.requestUpdate, this);
    this.#model.scaleSetting().removeChangeListener(this.requestUpdate, this);
    this.#model.uaSetting().removeChangeListener(this.requestUpdate, this);
    this.#model.deviceScaleFactorSetting().removeChangeListener(this.requestUpdate, this);
    this.#model.removeEventListener(EmulationModel.DeviceModeModel.Events.UPDATED, this.requestUpdate, this);
  }

  override wasShown(): void {
    super.wasShown();
    this.#showMediaInspectorSetting.addChangeListener(this.requestUpdate, this);
    this.#showRulersSetting.addChangeListener(this.requestUpdate, this);
    this.#showDeviceScaleFactorSetting.addChangeListener(this.requestUpdate, this);
    this.#showUserAgentTypeSetting.addChangeListener(this.requestUpdate, this);
    this.#autoAdjustScaleSetting.addChangeListener(this.requestUpdate, this);
    this.#emulatedDevicesList.addEventListener(EmulationModel.EmulatedDevices.Events.CUSTOM_DEVICES_UPDATED,
                                               this.#deviceListChanged, this);
    this.#emulatedDevicesList.addEventListener(EmulationModel.EmulatedDevices.Events.STANDARD_DEVICES_UPDATED,
                                               this.#deviceListChanged, this);
    this.#addModelListeners();
    // TODO(crbug.com/407750803): Revisit once DeviceModeView is migrated.
    this.performUpdate();  // Trigger a manual update eagerly, DeviceModeView needs to measure our height.
    this.#restore();
  }

  override willHide(): void {
    super.willHide();
    this.#showMediaInspectorSetting.removeChangeListener(this.requestUpdate, this);
    this.#showRulersSetting.removeChangeListener(this.requestUpdate, this);
    this.#showDeviceScaleFactorSetting.removeChangeListener(this.requestUpdate, this);
    this.#showUserAgentTypeSetting.removeChangeListener(this.requestUpdate, this);
    this.#autoAdjustScaleSetting.removeChangeListener(this.requestUpdate, this);
    this.#emulatedDevicesList.removeEventListener(EmulationModel.EmulatedDevices.Events.CUSTOM_DEVICES_UPDATED,
                                                  this.#deviceListChanged, this);
    this.#emulatedDevicesList.removeEventListener(EmulationModel.EmulatedDevices.Events.STANDARD_DEVICES_UPDATED,
                                                  this.#deviceListChanged, this);
    this.#removeModelListeners();
  }

  override performUpdate(): void {
    if (!this.model) {
      return;
    }
    const isResponsive = this.model.type() === EmulationModel.DeviceModeModel.Type.Responsive;
    const isFullHeight = isResponsive && this.model.isFullHeight();
    const size = this.model.appliedDeviceSize();
    const widthValue = String(size.width);
    const heightValue = isFullHeight ? '' : String(size.height);
    const heightPlaceholder = String(size.height);

    const device = this.model.device();

    if (this.model.type() !== EmulationModel.DeviceModeModel.Type.None) {
      if (this.model.type() === EmulationModel.DeviceModeModel.Type.Device && device) {
        this.#lastMode.set(device, (this.model.mode() as EmulationModel.EmulatedDevices.Mode));
      }

      const value = this.#persistenceSetting.get();
      const currentMode = this.model.mode();
      if (device) {
        value.device = device.title;
        value.orientation = currentMode ? currentMode.orientation : '';
        value.mode = currentMode ? currentMode.title : '';
      } else {
        value.device = '';
        value.orientation = '';
        value.mode = '';
      }
      this.#persistenceSetting.set(value);
    }

    let modeButtonTitle = i18nString(UIStrings.rotate);
    let modeButtonDisabled = false;
    if (this.model.isScreenOrientationLocked()) {
      modeButtonDisabled = true;
      modeButtonTitle = i18nString(UIStrings.screenOrientationLocked);
    } else if (device) {
      const modeCount = device.modes.length;
      modeButtonDisabled = modeCount < 2;
      modeButtonTitle = modeCount === 2 ? i18nString(UIStrings.rotate) : i18nString(UIStrings.screenOrientationOptions);
    } else if (isResponsive) {
      modeButtonDisabled = false;
      modeButtonTitle = i18nString(UIStrings.rotate);
    } else {
      modeButtonDisabled = true;
    }

    const showSpanButton = Boolean(device?.isDualScreen);
    const showPostureItem = Boolean(!device?.isDualScreen && device?.isFoldableScreen);

    const deviceModeOptions = this.#getDeviceModeOptions();
    const scaleOptions = this.#getScaleOptions();
    const dprOptions = this.#getDeviceScaleFactorOptions();
    const uaOptions = this.#getUserAgentOptions();
    const postureOptions = this.#getDevicePostureOptions();

    const selectableDeviceOptions = getSelectableDeviceOptions(deviceModeOptions);
    const hasDevicePresets = selectableDeviceOptions.length > 1;
    const selectedDeviceOption = selectableDeviceOptions.find(o => o.selected);
    const deviceText = selectedDeviceOption ? selectedDeviceOption.title : deviceModeOptions.responsive.title;

    let scaleText = scaleOptions.find(o => o.selected)?.title || '';
    if (scaleText.includes(' (')) {
      scaleText = scaleText.substring(0, scaleText.indexOf(' ('));
    }

    let dprText = dprOptions.find(o => o.selected)?.title || '';
    if (dprText.includes(' (')) {
      dprText = dprText.substring(0, dprText.indexOf(' ('));
    }

    const uaText = uaOptions.find(o => o.selected)?.title || '';
    const postureText = postureOptions.find(o => o.selected)?.title || '';

    const enabled = this.model.toolbarControlsEnabledSetting().get();
    this.contentElement.classList.toggle('disabled', !enabled);

    const input: ViewInput = {
      isResponsive,
      isFullHeight,
      hasDevicePresets,
      widthValue,
      heightValue,
      heightPlaceholder,
      modeButtonTitle,
      modeButtonDisabled,
      showSpanButton,
      showPostureItem,
      deviceModeOptions,
      scaleOptions,
      dprOptions,
      uaOptions,
      postureOptions,
      selectedDeviceOption,
      deviceText,
      scaleText,
      dprText,
      uaText,
      postureText,
      onDeviceChange: this.#onDeviceChange.bind(this),
      onPreviousDevice: () => this.#stepDevice(-1),
      onNextDevice: () => this.#stepDevice(1),
      onWidthChange: (event: Event) => {
        const width = Number((event.target as HTMLInputElement).value);
        if (this.#autoAdjustScaleSetting.get()) {
          this.model?.setWidthAndScaleToFit(width);
        } else {
          this.model?.setWidth(width);
        }
      },
      onHeightChange: (event: Event) => {
        const height = Number((event.target as HTMLInputElement).value);
        if (this.#autoAdjustScaleSetting.get()) {
          this.model?.setHeightAndScaleToFit(height);
        } else {
          this.model?.setHeight(height);
        }
      },
      onScaleChange: this.#onScaleChange.bind(this),
      onDeviceScaleChange: this.#onDeviceScaleChange.bind(this),
      onUAChange: this.#onUAChange.bind(this),
      onPostureChange: this.#onPostureChange.bind(this),
      onModeMenuClick: this.#modeMenuClicked.bind(this),
      onSpanClick: this.#spanClicked.bind(this),
      onMoreOptionsClick: (event: Event) => {
        const contextMenu = new UI.ContextMenu.ContextMenu(event);
        this.#appendOptionsMenuItems(contextMenu);
        void contextMenu.show();
      },
      autoAdjustScaleSetting: this.#autoAdjustScaleSetting,
      showDeviceScaleFactorSetting: this.#showDeviceScaleFactorSetting,
      showUserAgentTypeSetting: this.#showUserAgentTypeSetting,
    };

    this.#view(input, undefined, this.contentElement);
  }

  #getDevicePostureOptions(): Array<{title: string, value: string, selected: boolean}> {
    const currentPosture = this.#currentDevicePosture();
    return ['Continuous', 'Folded'].map(title => ({title, value: title, selected: currentPosture === title}));
  }

  #onPostureChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (value !== this.#currentDevicePosture()) {
      this.#spanClicked();
    }
  }

  #currentDevicePosture(): string {
    const mode = this.model?.mode();
    if (mode &&
        (mode.orientation === EmulationModel.EmulatedDevices.VerticalSpanned ||
         mode.orientation === EmulationModel.EmulatedDevices.HorizontalSpanned)) {
      return 'Folded';
    }
    return 'Continuous';
  }

  #getScaleOptions(): Array<{title: string, value: number, selected: boolean, jslogContext: string}> {
    if (!this.model) {
      return [];
    }
    const values = [0.5, 0.75, 1, 1.25, 1.5, 2];
    const isAutoAdjusting = this.#autoAdjustScaleSetting.get();
    const currentScale = this.model.scaleSetting().get();

    if (!isAutoAdjusting && !values.includes(currentScale)) {
      values.push(currentScale);
      values.sort((a, b) => a - b);
    }

    const options: Array<{title: string, value: number, selected: boolean, jslogContext: string}> = [
      {
        title: i18nString(UIStrings.fitToWindow),
        value: 0,
        selected: isAutoAdjusting,
        jslogContext: 'fit-to-window',
      },
    ];

    for (const value of values) {
      const title = (value * 100).toFixed(0) + '%';
      options.push({
        title,
        value,
        selected: !isAutoAdjusting && currentScale === value,
        jslogContext: title,
      });
    }
    return options;
  }

  #onScaleChange(event: Event): void {
    if (!this.model) {
      return;
    }
    const value = Number((event.target as HTMLSelectElement).value);
    if (value === 0) {
      this.#autoAdjustScaleSetting.set(true);
      if (this.model.type() === EmulationModel.DeviceModeModel.Type.Responsive) {
        const appliedSize = this.model.appliedDeviceSize();
        this.model.setSizeAndScaleToFit(appliedSize.width, appliedSize.height);
      } else {
        const device = this.model.device();
        const mode = this.model.mode();
        if (device && mode) {
          this.model.emulate(EmulationModel.DeviceModeModel.Type.Device, device, mode, undefined);
        }
      }
    } else {
      this.#autoAdjustScaleSetting.set(false);
      this.model.scaleSetting().set(value);
    }
  }

  #getDeviceScaleFactorOptions(): Array<{title: string, value: number, selected: boolean, jslogContext: string}> {
    if (!this.model) {
      return [];
    }
    const deviceScaleFactorSetting = this.model.deviceScaleFactorSetting();
    const defaultValue = this.model.uaSetting().get() === EmulationModel.DeviceModeModel.UA.MOBILE ||
            this.model.uaSetting().get() === EmulationModel.DeviceModeModel.UA.MOBILE_NO_TOUCH ?
        EmulationModel.DeviceModeModel.defaultMobileScaleFactor :
        window.devicePixelRatio;
    const values = [1, 2, 3];
    if (!values.includes(defaultValue)) {
      values.push(defaultValue);
      values.sort((a, b) => a - b);
    }

    const currentDPR = deviceScaleFactorSetting.get();
    return values.map(value => {
      let title = String(value);
      let jslogContext = `dpr-${value}`;
      if (value === defaultValue) {
        title = i18nString(UIStrings.defaultF, {PH1: value});
        jslogContext = 'dpr-default';
      }
      return {
        title,
        value: value === defaultValue ? 0 : value,
        selected: currentDPR === value || (value === defaultValue && currentDPR === 0),
        jslogContext,
      };
    });
  }

  #onDeviceScaleChange(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    this.model?.deviceScaleFactorSetting().set(value);
  }

  #getUserAgentOptions():
      Array<{title: string, value: EmulationModel.DeviceModeModel.UA, selected: boolean, jslogContext: string}> {
    if (!this.model) {
      return [];
    }
    const uaSetting = this.model.uaSetting();
    const currentUserAgent = uaSetting.get();
    return [
      EmulationModel.DeviceModeModel.UA.MOBILE,
      EmulationModel.DeviceModeModel.UA.MOBILE_NO_TOUCH,
      EmulationModel.DeviceModeModel.UA.DESKTOP,
      EmulationModel.DeviceModeModel.UA.DESKTOP_TOUCH,
    ].map(value => ({
            title: value,
            value,
            selected: currentUserAgent === value,
            jslogContext: Platform.StringUtilities.toKebabCase(value),
          }));
  }

  #onUAChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as EmulationModel.DeviceModeModel.UA;
    this.model?.uaSetting().set(value);
  }

  #appendOptionsMenuItems(contextMenu: UI.ContextMenu.ContextMenu): void {
    if (!this.model) {
      return;
    }
    const model = this.model;

    appendToggleItem(contextMenu.headerSection(), this.#showMediaInspectorSetting,
                     i18nString(UIStrings.hideMediaQueries), i18nString(UIStrings.showMediaQueries), undefined,
                     'media-queries');
    appendToggleItem(contextMenu.headerSection(), this.#showRulersSetting, i18nString(UIStrings.hideRulers),
                     i18nString(UIStrings.showRulers), undefined, 'rulers');
    appendToggleItem(contextMenu.defaultSection(), this.#showDeviceScaleFactorSetting,
                     i18nString(UIStrings.removeDevicePixelRatio), i18nString(UIStrings.addDevicePixelRatio), undefined,
                     'device-pixel-ratio');
    appendToggleItem(contextMenu.defaultSection(), this.#showUserAgentTypeSetting,
                     i18nString(UIStrings.removeDeviceType), i18nString(UIStrings.addDeviceType), undefined,
                     'device-type');
    contextMenu.appendItemsAtLocation('deviceModeMenu');
    contextMenu.footerSection().appendItem(i18nString(UIStrings.resetToDefaults), this.#reset.bind(this),
                                           {jslogContext: 'reset-to-defaults'});
    contextMenu.footerSection().appendItem(i18nString(UIStrings.closeDevtools),
                                           Host.InspectorFrontendHost.InspectorFrontendHostInstance.closeWindow.bind(
                                               Host.InspectorFrontendHost.InspectorFrontendHostInstance),
                                           {jslogContext: 'close-dev-tools'});

    function appendToggleItem(section: UI.ContextMenu.Section, setting: Common.Settings.Setting<unknown>,
                              title1: string, title2: string, disabled?: boolean, context?: string): void {
      if (typeof disabled === 'undefined') {
        disabled = model.type() === EmulationModel.DeviceModeModel.Type.None;
      }

      const isEnabled = Boolean(setting.get() && !disabled);
      const jslogContext = `${context}-${isEnabled ? 'disable' : 'enable'}`;
      section.appendItem(isEnabled ? title1 : title2, setting.set.bind(setting, !setting.get()),
                         {disabled, jslogContext});
    }
  }

  #reset(): void {
    this.#showDeviceScaleFactorSetting.set(false);
    this.#showUserAgentTypeSetting.set(false);
    this.#showMediaInspectorSetting.set(false);
    this.#showRulersSetting.set(false);
    this.model?.reset();
  }

  #emulateDevice(device: EmulationModel.EmulatedDevices.EmulatedDevice): void {
    if (!this.model) {
      return;
    }
    this.model.emulate(EmulationModel.DeviceModeModel.Type.Device, device,
                       this.#lastMode.get(device) || device.modes[0]);
  }

  #switchToResponsive(): void {
    this.model?.emulate(EmulationModel.DeviceModeModel.Type.Responsive, null, null);
  }

  #stepDevice(delta: -1|1): void {
    if (!this.model) {
      return;
    }
    const nextOption = getAdjacentDeviceOption(getSelectableDeviceOptions(this.#getDeviceModeOptions()), delta);
    if (!nextOption) {
      return;
    }
    if (nextOption.device === null) {
      this.#switchToResponsive();
    } else {
      this.#emulateDevice(nextOption.device);
    }
  }

  #filterDevices(devices: EmulationModel.EmulatedDevices.EmulatedDevice[]):
      EmulationModel.EmulatedDevices.EmulatedDevice[] {
    devices = devices.filter(function(d) {
      return d.show();
    });
    devices.sort(EmulationModel.EmulatedDevices.EmulatedDevice.deviceComparator);
    return devices;
  }

  #standardDevices(): EmulationModel.EmulatedDevices.EmulatedDevice[] {
    return this.#filterDevices(this.#emulatedDevicesList.standard());
  }

  #customDevices(): EmulationModel.EmulatedDevices.EmulatedDevice[] {
    return this.#filterDevices(this.#emulatedDevicesList.custom());
  }

  #allDevices(): EmulationModel.EmulatedDevices.EmulatedDevice[] {
    return this.#standardDevices().concat(this.#customDevices());
  }

  #getDeviceModeOptions(): DeviceModeOptions {
    const responsive: DeviceModeOption = {
      device: null,
      title: i18nString(UIStrings.responsive),
      selected: this.model?.type() === EmulationModel.DeviceModeModel.Type.Responsive,
      jslogContext: 'responsive',
    };
    const edit = {
      title: i18nString(UIStrings.edit),
      jslogContext: 'edit',
    };
    if (!this.model) {
      return {responsive, groups: [], edit};
    }
    const currentDevice = this.model.type() === EmulationModel.DeviceModeModel.Type.Device ? this.model.device() : null;
    const toOption = (device: EmulationModel.EmulatedDevices.EmulatedDevice): DeviceModeOption => ({
      device,
      title: device.title,
      selected: currentDevice === device,
      jslogContext: Platform.StringUtilities.toKebabCase(device.title),
    });

    const optionsByCategory = new Map<EmulationModel.EmulatedDevices.Category, DeviceModeOption[]>();
    for (const device of this.#standardDevices()) {
      const cat = EmulationModel.EmulatedDevices.deviceCategory(device);
      let list = optionsByCategory.get(cat);
      if (!list) {
        list = [];
        optionsByCategory.set(cat, list);
      }
      list.push(toOption(device));
    }

    const groups: DeviceGroup[] = [];
    for (const category of EmulationModel.EmulatedDevices.CATEGORY_ORDER) {
      const options = optionsByCategory.get(category);
      if (options && options.length > 0) {
        groups.push({label: EmulationModel.EmulatedDevices.getCategoryTitle(category), options});
      }
    }

    const customOptions = this.#customDevices().map(toOption);
    if (customOptions.length > 0) {
      groups.push({label: i18nString(UIStrings.custom), options: customOptions});
    }

    return {responsive, groups, edit};
  }

  #onDeviceChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (value === 'Edit') {
      this.#emulatedDevicesList.revealCustomSetting();
      this.requestUpdate();
    } else if (value === 'Responsive') {
      this.#switchToResponsive();
    } else {
      for (const device of this.#allDevices()) {
        if (device.title === value) {
          this.#emulateDevice(device);
          break;
        }
      }
    }
  }

  #deviceListChanged(): void {
    this.requestUpdate();
    if (!this.model) {
      return;
    }
    const device = this.model.device();
    if (!device) {
      return;
    }

    const devices = this.#allDevices();
    if (devices.indexOf(device) === -1) {
      if (devices.length) {
        this.#emulateDevice(devices[0]);
      } else {
        this.model.emulate(EmulationModel.DeviceModeModel.Type.Responsive, null, null);
      }
    } else {
      this.#emulateDevice(device);
    }
  }

  #spanClicked(): void {
    if (!this.model) {
      return;
    }
    const device = this.model.device();

    if (!device || (!device.isDualScreen && !device.isFoldableScreen)) {
      return;
    }

    const scale = this.#autoAdjustScaleSetting.get() ? undefined : this.model.scaleSetting().get();
    const mode = this.model.mode();
    if (!mode) {
      return;
    }

    const newMode = device.getSpanPartner(mode);
    if (!newMode) {
      return;
    }
    this.model.emulate(this.model.type(), device, newMode, scale);
    return;
  }

  #modeMenuClicked(event: Event): void {
    if (!this.model) {
      return;
    }
    if (this.model.isScreenOrientationLocked()) {
      return;
    }
    const device = this.model.device();
    const model = this.model;
    const autoAdjustScaleSetting = this.#autoAdjustScaleSetting;

    if (model.type() === EmulationModel.DeviceModeModel.Type.Responsive) {
      const appliedSize = model.appliedDeviceSize();
      if (autoAdjustScaleSetting.get()) {
        model.setSizeAndScaleToFit(appliedSize.height, appliedSize.width);
      } else {
        model.setWidth(appliedSize.height);
        model.setHeight(appliedSize.width);
      }
      return;
    }

    if (!device) {
      return;
    }

    if ((device.isDualScreen || device.isFoldableScreen || device.modes.length === 2) &&
        device.modes[0].orientation !== device.modes[1].orientation) {
      const scale = autoAdjustScaleSetting.get() ? undefined : model.scaleSetting().get();
      const mode = model.mode();
      if (!mode) {
        return;
      }
      const rotationPartner = device.getRotationPartner(mode);
      if (!rotationPartner) {
        return;
      }

      model.emulate(model.type(), model.device(), rotationPartner, scale);
      return;
    }

    const modeButton = event.target as HTMLElement;
    const contextMenu = new UI.ContextMenu.ContextMenu(event, {
      x: modeButton.getBoundingClientRect().left,
      y: modeButton.getBoundingClientRect().top + modeButton.offsetHeight,
    });
    addOrientation(EmulationModel.EmulatedDevices.Vertical, i18nString(UIStrings.portrait));
    addOrientation(EmulationModel.EmulatedDevices.Horizontal, i18nString(UIStrings.landscape));
    void contextMenu.show();

    function addOrientation(orientation: string, title: string): void {
      if (!device) {
        return;
      }

      const modes = device.modesForOrientation(orientation);
      if (!modes.length) {
        return;
      }
      if (modes.length === 1) {
        addMode(modes[0], title);
      } else {
        for (let index = 0; index < modes.length; index++) {
          addMode(modes[index], title + ' \u2013 ' + modes[index].title);
        }
      }
    }

    function addMode(mode: EmulationModel.EmulatedDevices.Mode, title: string): void {
      contextMenu.defaultSection().appendCheckboxItem(title, applyMode.bind(null, mode),
                                                      {checked: model.mode() === mode, jslogContext: 'device-mode'});
    }

    function applyMode(mode: EmulationModel.EmulatedDevices.Mode): void {
      const scale = autoAdjustScaleSetting.get() ? undefined : model.scaleSetting().get();
      model.emulate(model.type(), model.device(), mode, scale);
    }
  }

  #restore(): void {
    if (!this.model) {
      return;
    }
    for (const device of this.#allDevices()) {
      if (device.title === this.#persistenceSetting.get().device) {
        for (const mode of device.modes) {
          if (mode.orientation === this.#persistenceSetting.get().orientation &&
              mode.title === this.#persistenceSetting.get().mode) {
            this.#lastMode.set(device, mode);
            this.#emulateDevice(device);
            return;
          }
        }
      }
    }

    this.model.emulate(EmulationModel.DeviceModeModel.Type.Responsive, null, null);
  }
}
