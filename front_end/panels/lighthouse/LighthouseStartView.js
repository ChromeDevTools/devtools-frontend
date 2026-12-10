// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import '../../ui/kit/kit.js';
import '../../ui/legacy/legacy.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';
import { Directives, html, nothing, render } from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import { getPresets, getRuntimeSettings } from './LighthouseController.js';
import lighthouseStartViewStyles from './lighthouseStartView.css.js';
import { RadioSetting } from './RadioSetting.js';
const { classMap, ifDefined } = Directives;
const { bindToSetting } = UI.UIUtils;
const { widget } = UI.Widget;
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
};
const str_ = i18n.i18n.registerUIStrings('panels/lighthouse/LighthouseStartView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
export var Layout;
(function (Layout) {
    Layout["NARROW"] = "narrow";
    Layout["DEFAULT"] = "default";
    Layout["WIDE"] = "wide";
})(Layout || (Layout = {}));
function renderLearnMoreLink(url, style) {
    // clang-format off
    return html `
    <devtools-link
      class="lighthouse-learn-more devtools-link"
      style=${ifDefined(style)}
      href=${url}
      jslogcontext="learn-more"
    >${i18nString(UIStrings.learnMore)}</devtools-link>`;
    // clang-format on
}
function renderRuntimeSettingAsRadio(input) {
    // clang-format off
    return html `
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
function renderCategories(categories) {
    // clang-format off
    return html `${categories.map(category => html `
    <div class="vbox lighthouse-launcher-row">
      <devtools-checkbox title=${category.description} data-lh-category=${category.configID}
          ?disabled=${!category.supported} ?indeterminate=${!category.supported}
          ${bindToSetting(category.setting)}>${category.title}</devtools-checkbox>
    </div>`)}`;
    // clang-format on
}
export const DEFAULT_VIEW = (input, _output, target) => {
    const narrow = input.layout === "narrow" /* Layout.NARROW */;
    // clang-format off
    render(html `
      <style>${lighthouseStartViewStyles}</style>
      <form class="lighthouse-start-view">
        <header class=${classMap({ hbox: !narrow, vbox: narrow })}>
          <div class="lighthouse-logo"></div>
          <h1 class="lighthouse-title">
            ${i18nString(UIStrings.generateLighthouseReport)}
          </h1>
          <div class="lighthouse-start-button-container">
            <devtools-button
              ?autofocus=${input.startButtonEnabled}
              .variant=${"primary" /* Buttons.Button.Variant.PRIMARY */}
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
        wide: input.layout === "wide" /* Layout.WIDE */,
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
    `, target, { container: { classes: ['vbox', 'flex-auto'] } });
    // clang-format on
};
function getRuntimeSetting(settingName) {
    const runtimeSetting = getRuntimeSettings().find(item => item.setting.name === settingName);
    if (!runtimeSetting) {
        throw new Error(`${settingName} is not a runtime setting`);
    }
    return runtimeSetting;
}
function getSetting(settingName, label) {
    const runtimeSetting = getRuntimeSetting(settingName);
    if (!runtimeSetting.options) {
        throw new Error(`${settingName} is not a setting with options`);
    }
    return {
        label,
        setting: runtimeSetting.setting,
        description: runtimeSetting.description(),
        options: runtimeSetting.options,
        learnMore: runtimeSetting.learnMore,
    };
}
function getCategory(preset, mode) {
    return {
        configID: preset.configID,
        setting: preset.setting,
        title: preset.title(),
        description: preset.description(),
        supported: preset.supportedModes.includes(mode),
    };
}
/**
 * The Lighthouse start view. The Lighthouse panel creates it declaratively
 * and passes the current mode, the start button state, the unauditable
 * explanation, the warning text and the `onStart` callback as widget params.
 */
export class StartView extends UI.Widget.Widget {
    #view;
    #layout = "default" /* Layout.DEFAULT */;
    #mode = 'navigation';
    #startButtonEnabled = true;
    #unauditableExplanation = null;
    #warningText = null;
    /**
     * Called when the user clicks the start button.
     */
    onStart = () => { };
    constructor(element, view = DEFAULT_VIEW) {
        super(element, { useShadowDom: 'pure' });
        this.#view = view;
    }
    /**
     * The Lighthouse mode (`navigation`, `timespan` or `snapshot`). It selects
     * the start button label and the categories that are supported.
     */
    set mode(mode) {
        if (this.#mode === mode) {
            return;
        }
        this.#mode = mode;
        this.requestUpdate();
    }
    set startButtonEnabled(isEnabled) {
        if (this.#startButtonEnabled === isEnabled) {
            return;
        }
        this.#startButtonEnabled = isEnabled;
        this.requestUpdate();
    }
    set unauditableExplanation(text) {
        if (this.#unauditableExplanation === text) {
            return;
        }
        this.#unauditableExplanation = text;
        this.requestUpdate();
    }
    set warningText(text) {
        if (this.#warningText === text) {
            return;
        }
        this.#warningText = text;
        this.requestUpdate();
    }
    performUpdate() {
        const mode = this.#mode;
        let startButtonLabel;
        if (mode === 'timespan') {
            startButtonLabel = i18nString(UIStrings.startTimespan);
        }
        else if (mode === 'snapshot') {
            startButtonLabel = i18nString(UIStrings.analyzeSnapshot);
        }
        else {
            startButtonLabel = i18nString(UIStrings.analyzeNavigation);
        }
        const input = {
            layout: this.#layout,
            modeSetting: getSetting('lighthouse.mode', i18nString(UIStrings.mode)),
            deviceTypeSetting: getSetting('lighthouse.device-type', i18nString(UIStrings.device)),
            categories: getPresets().map(preset => getCategory(preset, mode)),
            startButtonLabel,
            startButtonEnabled: this.#startButtonEnabled,
            unauditableExplanation: this.#unauditableExplanation,
            warningText: this.#warningText,
            onStart: () => this.onStart(),
        };
        this.#view(input, undefined, this.contentElement);
    }
    onResize() {
        const width = this.element.offsetWidth;
        const layout = width < 500 ? "narrow" /* Layout.NARROW */ : width > 800 ? "wide" /* Layout.WIDE */ : "default" /* Layout.DEFAULT */;
        if (this.#layout === layout) {
            return;
        }
        this.#layout = layout;
        this.requestUpdate();
    }
    wasShown() {
        super.wasShown();
        this.requestUpdate();
    }
}
function renderToolbarCheckbox(input) {
    // clang-format off
    return html `
    <devtools-checkbox title=${input.description} ${bindToSetting(input.setting)}>
      ${input.title}
    </devtools-checkbox>
    ${input.learnMore ? renderLearnMoreLink(input.learnMore, 'margin: 5px') : nothing}`;
    // clang-format on
}
function renderToolbarDropdown(input) {
    // clang-format off
    return html `
    <select
      title=${input.description}
      aria-label=${input.title}
      jslog=${VisualLogging.dropDown().track({ change: true }).context(input.name)}
      @change=${(event) => input.onChange(event.target.value)}
    >
      ${input.options.map(option => html `
        <option
          value=${option.value}
          .selected=${option.value === input.value}
          jslog=${VisualLogging.item(Platform.StringUtilities.toKebabCase(option.value)).track({ click: true })}
        >${option.label}</option>`)}
    </select>
    ${input.learnMore ?
        renderLearnMoreLink(input.learnMore, 'margin-left: 5px; display: inline-flex; height: revert') : nothing}`;
    // clang-format on
}
export function renderSettingsToolbar(checkboxes, dropdowns) {
    // clang-format off
    return html `
    <devtools-toolbar class="lighthouse-settings-toolbar">
      ${checkboxes.map(renderToolbarCheckbox)}
      ${dropdowns.map(renderToolbarDropdown)}
    </devtools-toolbar>`;
    // clang-format on
}
export const TOOLBAR_CHECKBOX_SETTINGS = ['lighthouse.clear-storage', 'lighthouse.enable-sampling'];
export const TOOLBAR_DROPDOWN_SETTINGS = ['lighthouse.throttling'];
export function getToolbarCheckboxInput(settingName) {
    const runtimeSetting = getRuntimeSetting(settingName);
    if (!runtimeSetting.title) {
        throw new Error(`${settingName} is not a setting with a title`);
    }
    return {
        setting: runtimeSetting.setting,
        title: runtimeSetting.title(),
        description: runtimeSetting.description(),
        learnMore: runtimeSetting.learnMore,
    };
}
export function getToolbarDropdownInput(settingName) {
    const runtimeSetting = getRuntimeSetting(settingName);
    if (!runtimeSetting.title) {
        throw new Error(`${settingName} is not a setting with a title`);
    }
    const setting = runtimeSetting.setting;
    return {
        name: setting.name,
        title: runtimeSetting.title(),
        description: runtimeSetting.description(),
        options: runtimeSetting.options?.map(option => ({ label: option.label(), value: option.value })) ?? [],
        value: setting.get(),
        learnMore: runtimeSetting.learnMore,
        onChange: (value) => setting.set(value),
    };
}
export { getRuntimeSetting };
//# sourceMappingURL=LighthouseStartView.js.map