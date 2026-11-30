// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import '../../ui/kit/kit.js';
import '../../ui/legacy/legacy.js';

import type * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import type * as LHModel from '../../models/lighthouse/lighthouse.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directives, html, type LitTemplate, nothing, render} from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import {getPresets, getRuntimeSettings, type LighthouseController} from './LighthouseController.js';
import type {LighthousePanel} from './LighthousePanel.js';
import lighthouseStartViewStyles from './lighthouseStartView.css.js';
import {type RadioOption, RadioSetting} from './RadioSetting.js';

const {classMap, ifDefined} = Directives;
const {bindToSetting} = UI.UIUtils;
const {widget} = UI.Widget;

const UIStrings = {
  /**
   * @description Text displayed as the title of a panel that can be used to audit a web page with Lighthouse.
   */
  generateLighthouseReport: 'Generate a Lighthouse report',
  /**
   * @description Section header for the Lighthouse mode options.
   */
  mode: 'Mode',
  /**
   * @description Section header for the list of categories to run during an audit.
   */
  categories: 'Categories',
  /**
   * @description Label for a button to start analyzing a page navigation with Lighthouse.
   */
  analyzeNavigation: 'Analyze page load',
  /**
   * @description Label for a button to start analyzing the current page state with Lighthouse.
   */
  analyzeSnapshot: 'Analyze page state',
  /**
   * @description Label for a button that starts a Lighthouse mode that analyzes user interactions over a period of time.
   */
  startTimespan: 'Start timespan',
  /**
   * @description Text that is usually a hyperlink to more documentation.
   */
  learnMore: 'Learn more',
  /**
   * @description Section header for selecting the device type for auditing.
   */
  device: 'Device',
} as const;

const str_ = i18n.i18n.registerUIStrings('panels/lighthouse/LighthouseStartView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

export const enum Layout {
  NARROW = 'narrow',
  DEFAULT = 'default',
  WIDE = 'wide',
}

export interface Setting {
  label: Platform.UIString.LocalizedString;
  setting: Common.Settings.Setting<string>;
  description: Platform.UIString.LocalizedString;
  options: RadioOption[];
  learnMore?: Platform.DevToolsPath.UrlString;
}

export interface Category {
  configID: string;
  setting: Common.Settings.Setting<boolean>;
  title: Platform.UIString.LocalizedString;
  description: Platform.UIString.LocalizedString;
  supported: boolean;
}

export interface ViewInput {
  layout: Layout;
  modeSetting: Setting;
  deviceTypeSetting: Setting;
  categories: Category[];
  startButtonLabel: Platform.UIString.LocalizedString;
  startButtonEnabled: boolean;
  unauditableExplanation: string|null;
  warningText: string|null;
  onStart: () => void;
}

export type View = (input: ViewInput, output: undefined, target: HTMLElement|DocumentFragment) => void;

function renderLearnMoreLink(url: Platform.DevToolsPath.UrlString, style?: string): LitTemplate {
  // clang-format off
  return html`
    <devtools-link
      class="lighthouse-learn-more devtools-link"
      style=${ifDefined(style)}
      href=${url}
      jslogcontext="learn-more"
    >${i18nString(UIStrings.learnMore)}</devtools-link>`;
  // clang-format on
}

function renderRuntimeSettingAsRadio(input: Setting): LitTemplate {
  // clang-format off
  return html`
    <div class="lighthouse-form-section-label">
      ${input.label}
      ${input.learnMore ? renderLearnMoreLink(input.learnMore) : nothing}
    </div>
    ${widget(RadioSetting, {
      options: input.options,
      setting: input.setting,
      description: input.description,
      label: input.label,
    })}`;
  // clang-format on
}

function renderCategories(categories: Category[]): LitTemplate {
  // clang-format off
  return html`${categories.map(category => html`
    <div class="vbox lighthouse-launcher-row">
      <devtools-checkbox title=${category.description} data-lh-category=${category.configID}
          ?disabled=${!category.supported} ?indeterminate=${!category.supported}
          ${bindToSetting(category.setting)}>${category.title}</devtools-checkbox>
    </div>`)}`;
  // clang-format on
}

export const DEFAULT_VIEW: View = (input, _output, target) => {
  const narrow = input.layout === Layout.NARROW;
  // clang-format off
  render(
    html`
      <style>${lighthouseStartViewStyles}</style>
      <form class="lighthouse-start-view">
        <header class=${classMap({hbox: !narrow, vbox: narrow})}>
          <div class="lighthouse-logo"></div>
          <h1 class="lighthouse-title">
            ${i18nString(UIStrings.generateLighthouseReport)}
          </h1>
          <div class="lighthouse-start-button-container">
            <devtools-button
              ?autofocus=${input.startButtonEnabled}
              .variant=${Buttons.Button.Variant.PRIMARY}
              .jslogContext=${'lighthouse.start'}
              .disabled=${!input.startButtonEnabled}
              @click=${input.onStart}
            >${input.startButtonLabel}</devtools-button>
          </div>
        </header>
        <div class="lighthouse-help-text" ?hidden=${input.startButtonEnabled}>
          ${input.unauditableExplanation ?? nothing}
        </div>
        <div class=${classMap({
          'lighthouse-options': true,
          hbox: true,
          wide: input.layout === Layout.WIDE,
          narrow,
        })}>
          <div class="lighthouse-form-section">
            <div class="lighthouse-form-elements">
              ${renderRuntimeSettingAsRadio(input.modeSetting)}
            </div>
          </div>
          <div class="lighthouse-form-section">
            <div class="lighthouse-form-elements">
              ${renderRuntimeSettingAsRadio(input.deviceTypeSetting)}
            </div>
          </div>
          <div class="lighthouse-form-categories">
            <fieldset class="lighthouse-form-section lighthouse-form-categories-fieldset">
              <legend class="lighthouse-form-section-label">
                ${i18nString(UIStrings.categories)}
              </legend>
              <div class="lighthouse-form-elements">
                ${renderCategories(input.categories)}
              </div>
            </fieldset>
          </div>
        </div>
        <div class="lighthouse-warning-text" ?hidden=${!input.warningText}>
          ${input.warningText ?? nothing}
        </div>
      </form>
    `,
    target,
    {container: {classes: ['vbox', 'flex-auto']}},
  );
  // clang-format on
};

function getRuntimeSetting(settingName: string): LHModel.RunTypes.RuntimeSetting {
  const runtimeSetting = getRuntimeSettings().find(item => item.setting.name === settingName);
  if (!runtimeSetting) {
    throw new Error(`${settingName} is not a runtime setting`);
  }
  return runtimeSetting;
}

function getSetting(settingName: string, label: Platform.UIString.LocalizedString): Setting {
  const runtimeSetting = getRuntimeSetting(settingName);
  if (!runtimeSetting.options) {
    throw new Error(`${settingName} is not a setting with options`);
  }
  return {
    label,
    setting: runtimeSetting.setting as Common.Settings.Setting<string>,
    description: runtimeSetting.description(),
    options: runtimeSetting.options,
    learnMore: runtimeSetting.learnMore,
  };
}

function getCategory(preset: LHModel.RunTypes.Preset, mode: string): Category {
  return {
    configID: preset.configID,
    setting: preset.setting,
    title: preset.title(),
    description: preset.description(),
    supported: preset.supportedModes.includes(mode),
  };
}

export class StartView extends UI.Widget.Widget<ShadowRoot> {
  readonly #controller: LighthouseController;
  readonly #panel: LighthousePanel;
  readonly #view: View;
  readonly #settingsToolbar = document.createElement('devtools-toolbar');
  readonly #onDropdownSettingChanged = (): void => this.#renderSettingsToolbar();
  #layout = Layout.DEFAULT;
  #startButtonEnabled = true;
  #unauditableExplanation: string|null = null;
  #warningText: string|null = null;

  constructor(
      element: HTMLElement|undefined,
      controller: LighthouseController,
      panel: LighthousePanel,
      view?: View,
  );
  constructor(
      controller: LighthouseController,
      panel: LighthousePanel,
      view?: View,
      element?: HTMLElement,
  );
  constructor(
      elementOrController: HTMLElement|LighthouseController|undefined,
      controllerOrPanel: LighthouseController|LighthousePanel,
      panelOrView?: LighthousePanel|View,
      viewOrElement?: View|HTMLElement,
  ) {
    const isElementFirst = elementOrController === undefined || elementOrController instanceof HTMLElement;
    const element = isElementFirst ? elementOrController : (viewOrElement as HTMLElement | undefined);
    const controller = (isElementFirst ? controllerOrPanel : elementOrController) as LighthouseController;
    const panel = (isElementFirst ? panelOrView : controllerOrPanel) as LighthousePanel;
    const view = ((isElementFirst ? viewOrElement : panelOrView) as View | undefined) ?? DEFAULT_VIEW;
    super(element, {useShadowDom: 'pure'});
    this.#controller = controller;
    this.#panel = panel;
    this.#view = view;
    this.#renderSettingsToolbar();
  }

  override performUpdate(): void {
    const {mode} = this.#controller.getFlags();

    let startButtonLabel: Platform.UIString.LocalizedString;
    let onStart: () => void;
    if (mode === 'timespan') {
      startButtonLabel = i18nString(UIStrings.startTimespan);
      onStart = () => {
        void this.#panel.handleTimespanStart();
      };
    } else if (mode === 'snapshot') {
      startButtonLabel = i18nString(UIStrings.analyzeSnapshot);
      onStart = () => {
        void this.#panel.handleCompleteRun();
      };
    } else {
      startButtonLabel = i18nString(UIStrings.analyzeNavigation);
      onStart = () => {
        void this.#panel.handleCompleteRun();
      };
    }

    const input: ViewInput = {
      layout: this.#layout,
      modeSetting: getSetting('lighthouse.mode', i18nString(UIStrings.mode)),
      deviceTypeSetting: getSetting('lighthouse.device-type', i18nString(UIStrings.device)),
      categories: getPresets().map(preset => getCategory(preset, mode)),
      startButtonLabel,
      startButtonEnabled: this.#startButtonEnabled,
      unauditableExplanation: this.#unauditableExplanation,
      warningText: this.#warningText,
      onStart,
    };
    this.#view(input, undefined, this.contentElement);
  }

  refresh(): void {
    this.requestUpdate();
  }

  override onResize(): void {
    const width = this.element.offsetWidth;
    const layout = width < 500 ? Layout.NARROW : width > 800 ? Layout.WIDE : Layout.DEFAULT;
    if (this.#layout === layout) {
      return;
    }
    this.#layout = layout;
    this.requestUpdate();
  }

  setStartButtonEnabled(isEnabled: boolean): void {
    if (this.#startButtonEnabled === isEnabled) {
      return;
    }
    this.#startButtonEnabled = isEnabled;
    this.requestUpdate();
  }

  setUnauditableExplanation(text: string|null): void {
    if (this.#unauditableExplanation === text) {
      return;
    }
    this.#unauditableExplanation = text;
    this.requestUpdate();
  }

  setWarningText(text: string|null): void {
    if (this.#warningText === text) {
      return;
    }
    this.#warningText = text;
    this.requestUpdate();
  }

  override wasShown(): void {
    super.wasShown();
    for (const settingName of TOOLBAR_DROPDOWN_SETTINGS) {
      getRuntimeSetting(settingName).setting.addChangeListener(this.#onDropdownSettingChanged);
    }
    this.#renderSettingsToolbar();
    this.requestUpdate();
    this.#controller.recomputePageAuditability();
  }

  override willHide(): void {
    for (const settingName of TOOLBAR_DROPDOWN_SETTINGS) {
      getRuntimeSetting(settingName).setting.removeChangeListener(this.#onDropdownSettingChanged);
    }
    super.willHide();
  }

  #renderSettingsToolbar(): void {
    renderSettingsToolbarInto(
        {
          checkboxes: TOOLBAR_CHECKBOX_SETTINGS.map(getToolbarCheckboxInput),
          dropdowns: TOOLBAR_DROPDOWN_SETTINGS.map(getToolbarDropdownInput),
        },
        undefined,
        this.#settingsToolbar,
    );
  }

  settingsToolbar(): HTMLElement {
    return this.#settingsToolbar;
  }
}

export interface ToolbarCheckboxInput {
  setting: Common.Settings.Setting<boolean>;
  title: Platform.UIString.LocalizedString;
  description: Platform.UIString.LocalizedString;
  learnMore?: Platform.DevToolsPath.UrlString;
}

/**
 * A string runtime setting that is rendered as a toolbar dropdown.
 */
export interface ToolbarDropdownInput {
  name: string;
  title: Platform.UIString.LocalizedString;
  description: Platform.UIString.LocalizedString;
  options: Array<{label: Platform.UIString.LocalizedString, value: string}>;
  value: string;
  learnMore?: Platform.DevToolsPath.UrlString;
  onChange: (value: string) => void;
}

function renderToolbarCheckbox(input: ToolbarCheckboxInput): LitTemplate {
  // clang-format off
  return html`
    <devtools-checkbox title=${input.description} ${bindToSetting(input.setting)}>
      ${input.title}
    </devtools-checkbox>
    ${input.learnMore ? renderLearnMoreLink(input.learnMore, 'margin: 5px') : nothing}`;
  // clang-format on
}

function renderToolbarDropdown(input: ToolbarDropdownInput): LitTemplate {
  // clang-format off
  return html`
    <select
      title=${input.description}
      aria-label=${input.title}
      jslog=${VisualLogging.dropDown().track({change: true}).context(input.name)}
      @change=${(event: Event) => input.onChange((event.target as HTMLSelectElement).value)}
    >
      ${input.options.map(option => html`
        <option
          value=${option.value}
          .selected=${option.value === input.value}
          jslog=${VisualLogging.item(Platform.StringUtilities.toKebabCase(option.value)).track({click: true})}
        >${option.label}</option>`)}
    </select>
    ${input.learnMore ?
        renderLearnMoreLink(input.learnMore, 'margin-left: 5px; display: inline-flex; height: revert') : nothing}`;
  // clang-format on
}

export function renderSettingsToolbarInto(
    input: {checkboxes: readonly ToolbarCheckboxInput[], dropdowns: readonly ToolbarDropdownInput[]},
    _output: undefined,
    target: HTMLElement,
    ): void {
  render(
      html`${input.checkboxes.map(renderToolbarCheckbox)}${input.dropdowns.map(renderToolbarDropdown)}`,
      target,
      {container: {classes: ['lighthouse-settings-toolbar']}},
  );
}

export const TOOLBAR_CHECKBOX_SETTINGS: readonly string[] = ['lighthouse.clear-storage', 'lighthouse.enable-sampling'];
export const TOOLBAR_DROPDOWN_SETTINGS: readonly string[] = ['lighthouse.throttling'];

export function getToolbarCheckboxInput(settingName: string): ToolbarCheckboxInput {
  const runtimeSetting = getRuntimeSetting(settingName);
  if (!runtimeSetting.title) {
    throw new Error(`${settingName} is not a setting with a title`);
  }
  return {
    setting: runtimeSetting.setting as Common.Settings.Setting<boolean>,
    title: runtimeSetting.title(),
    description: runtimeSetting.description(),
    learnMore: runtimeSetting.learnMore,
  };
}

export function getToolbarDropdownInput(settingName: string): ToolbarDropdownInput {
  const runtimeSetting = getRuntimeSetting(settingName);
  if (!runtimeSetting.title) {
    throw new Error(`${settingName} is not a setting with a title`);
  }
  const setting = runtimeSetting.setting as Common.Settings.Setting<string>;
  return {
    name: setting.name,
    title: runtimeSetting.title(),
    description: runtimeSetting.description(),
    options: runtimeSetting.options?.map(option => ({label: option.label(), value: option.value})) ?? [],
    value: setting.get(),
    learnMore: runtimeSetting.learnMore,
    onChange: (value: string) => setting.set(value),
  };
}

export {getRuntimeSetting};
