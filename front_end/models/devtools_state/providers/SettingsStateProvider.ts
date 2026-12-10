// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../../core/common/common.js';
import * as SDK from '../../../core/sdk/sdk.js';
import {
  Events,
  type EventTypes,
  type State,
  StateKind,
  type StateProvider,
} from '../State.js';

const TRACKED_SETTINGS = new Map<StateKind, Common.Settings.SettingDescriptor<unknown>>([
  [StateKind.CACHE_DISABLED, SDK.SDKSettings.cacheDisabledSettingDescriptor],
  [StateKind.JAVASCRIPT_DISABLED, SDK.SDKSettings.javaScriptDisabledSettingDescriptor],
  [StateKind.AUTO_DARK_MODE, SDK.SDKSettings.emulateAutoDarkModeSettingDescriptor],
  [StateKind.PREFERS_COLOR_SCHEME, SDK.SDKSettings.emulatedCSSMediaFeaturePrefersColorSchemeSettingDescriptor],
  [StateKind.FORCED_COLORS, SDK.SDKSettings.emulatedCSSMediaFeatureForcedColorsSettingDescriptor],
  [StateKind.PREFERS_CONTRAST, SDK.SDKSettings.emulatedCSSMediaFeaturePrefersContrastSettingDescriptor],
  [StateKind.PREFERS_REDUCED_MOTION, SDK.SDKSettings.emulatedCSSMediaFeaturePrefersReducedMotionSettingDescriptor],
]);

const SETTING_NAME_TO_KIND = new Map<string, StateKind>(
    [...TRACKED_SETTINGS].map(([kind, descriptor]) => [descriptor.name, kind]),
);

/**
 * Owns access to `Common.Settings` for `StateManager`: lists tracked settings, reveals them, resets them, and reports
 * changes.
 */
export class SettingsStateProvider extends Common.ObjectWrapper.ObjectWrapper<EventTypes> implements StateProvider {
  readonly #settings: Common.Settings.Settings;
  readonly #eventListeners: Common.EventTarget.EventDescriptor[];

  constructor(settings: Common.Settings.Settings) {
    super();
    this.#settings = settings;
    this.#eventListeners = [
      this.#settings.addChangeListener(event => {
        const kind = SETTING_NAME_TO_KIND.get(event.data.name);
        if (!kind) {
          return;
        }
        const descriptor = TRACKED_SETTINGS.get(kind);
        if (!descriptor) {
          return;
        }
        this.dispatchEventToListeners(Events.STATE_CHANGED, this.#toState(kind, descriptor));
      }),
    ];
  }

  allStates(): State[] {
    return [...TRACKED_SETTINGS].map(([kind, descriptor]) => this.#toState(kind, descriptor));
  }

  async reveal(kind: StateKind): Promise<void> {
    const descriptor = TRACKED_SETTINGS.get(kind);
    if (descriptor) {
      await Common.Revealer.reveal(this.#settings.resolve(descriptor));
    }
  }

  reset(kind: StateKind): void {
    const descriptor = TRACKED_SETTINGS.get(kind);
    if (!descriptor) {
      return;
    }
    const setting = this.#settings.resolve(descriptor);
    if (setting.get() !== setting.defaultValue) {
      setting.set(setting.defaultValue);
    }
  }

  #toState(kind: StateKind, descriptor: Common.Settings.SettingDescriptor<unknown>): State {
    const setting = this.#settings.resolve(descriptor);
    const value = setting.get();
    return {
      kind,
      value,
      isDefault: value === setting.defaultValue,
    };
  }

  dispose(): void {
    Common.EventTarget.removeEventListeners(this.#eventListeners);
  }
}
