// Copyright 2014 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/* eslint-disable @devtools/no-imperative-dom-api */

import '../../../components/settings/settings.js';

import * as Common from '../../../../core/common/common.js';
import * as i18n from '../../../../core/i18n/i18n.js';
import * as Platform from '../../../../core/platform/platform.js';
import {Directives, html, nothing, type TemplateResult} from '../../../../ui/lit/lit.js';
import type * as Settings from '../../../components/settings/settings.js';
import * as SettingUIRegistration from '../../../settings/settings.js';
import * as VisualLogging from '../../../visual_logging/visual_logging.js';
import * as UI from '../../legacy.js';

const {createRef, ref} = Directives;

const UIStrings = {
  /**
   * @description Warning note displayed below a setting dropdown when changing the setting requires reloading DevTools.
   */
  srequiresReload: '*Requires reload',
  /**
   * @description Message displayed in a warning bar when a setting change requires reloading DevTools.
   */
  settingsChangedReloadDevTools: 'Settings changed. To apply, reload DevTools.',
} as const;
const str_ = i18n.i18n.registerUIStrings('ui/legacy/components/settings_ui/SettingsUI.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

export function createSettingCheckbox(
    name: Common.UIString.LocalizedString, setting: Common.Settings.Setting<boolean>,
    tooltip?: string): UI.UIUtils.CheckboxLabel {
  const label = UI.UIUtils.CheckboxLabel.create(name, undefined, undefined, setting.name);
  label.name = name;
  UI.UIUtils.bindCheckbox(label, setting);
  if (tooltip) {
    UI.Tooltip.Tooltip.install(label, tooltip);
  }
  return label;
}

export interface SettingControlOptions {
  /** Applies only to enum settings. */
  subtitle?: string;
  disabled?: boolean;
  /**
   * Maps option values to the text shown instead of the registered option text.
   * Applies only to enum settings.
   */
  optionTextOverrides?: ReadonlyMap<string, string>;
  /** Lit ref attached to the rendered interactive control. */
  controlRef?: Directives.RefOrCallback;
}

export function renderSettingSelect(setting: Common.Settings.Setting<unknown>,
                                    options: SettingControlOptions = {}): TemplateResult {
  const {subtitle, disabled, controlRef, optionTextOverrides} = options;
  const uiDescriptor = SettingUIRegistration.SettingUIRegistration.resolve(setting.descriptor());
  const name = uiDescriptor.title;
  const descriptorOptions = uiDescriptor.options;
  const requiresReload = uiDescriptor.reloadRequired;
  const controlId = UI.ARIAUtils.nextId('labelledControl');
  const reloadWarningRef = createRef<HTMLParagraphElement>();

  const onSelectChange = (e: Event): void => {
    const select = e.target as HTMLSelectElement;
    setting.set(descriptorOptions[select.selectedIndex].value);
    if (requiresReload) {
      UI.InspectorView.InspectorView.instance().displayReloadRequiredWarning(
          i18nString(UIStrings.settingsChangedReloadDevTools));
      if (reloadWarningRef.value) {
        reloadWarningRef.value.classList.remove('hidden');
      }
    }
  };

  // clang-format off
  return html`
    <div class=${Directives.classMap({'chrome-select-label': Boolean(subtitle)})}>
      <p class="settings-select">
        <label for=${controlId}>
          ${name}
          ${subtitle ? html`<p>${subtitle}</p>` : nothing}
        </label>
        <select
          id=${controlId}
          aria-label=${name}
          .disabled=${Boolean(disabled)}
          @change=${onSelectChange}
          jslog=${VisualLogging.dropDown().track({change: true}).context(setting.name)}
          ${controlRef ? ref(controlRef) : nothing}
        >
          ${descriptorOptions.map(option => {
            if (option.text && typeof option.value === 'string') {
              return html`
                <option
                  value=${option.value}
                  .selected=${setting.get() === option.value}
                  jslog=${VisualLogging.item(Platform.StringUtilities.toKebabCase(option.value)).track({click: true})}
                >
                  ${optionTextOverrides?.get(option.value) ?? option.text}
                </option>
              `;
            }
            return nothing;
          })}
        </select>
      </p>
      ${requiresReload ? html`
        <p ${ref(reloadWarningRef)} class="reload-warning hidden" role="alert" aria-live="polite">
          ${i18nString(UIStrings.srequiresReload)}
        </p>` : nothing}
    </div>
  `;
  // clang-format on
}

export const renderControlForSetting = function(setting: Common.Settings.Setting<unknown>,
                                                options: SettingControlOptions = {}): TemplateResult|typeof nothing {
  switch (setting.type()) {
    case Common.Settings.SettingType.BOOLEAN: {
      const onchange = (): void => {
        const uiDescriptor = SettingUIRegistration.SettingUIRegistration.maybeResolve(setting.descriptor());
        if (uiDescriptor?.reloadRequired) {
          UI.InspectorView.InspectorView.instance().displayReloadRequiredWarning(
              i18nString(UIStrings.settingsChangedReloadDevTools));
        }
      };
      return html`<setting-checkbox ${options.controlRef ? ref(options.controlRef) : nothing} .data=${{
        setting: setting as Common.Settings.Setting<boolean>,
        disabled: options.disabled,
      } as Settings.SettingCheckbox.SettingCheckboxData} @change=${onchange}></setting-checkbox>`;
    }
    case Common.Settings.SettingType.ENUM: {
      return renderSettingSelect(setting, options);
    }
    default:
      console.error('Invalid setting type: ' + setting.type());
      return nothing;
  }
};
