// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../../core/common/common.js';
import * as SDK from '../../../core/sdk/sdk.js';
import { StateKind, } from '../State.js';
const TRACKED_SETTINGS = new Map([
    [StateKind.CACHE_DISABLED, SDK.SDKSettings.cacheDisabledSettingDescriptor],
    [StateKind.JAVASCRIPT_DISABLED, SDK.SDKSettings.javaScriptDisabledSettingDescriptor],
    [StateKind.AUTO_DARK_MODE, SDK.SDKSettings.emulateAutoDarkModeSettingDescriptor],
    [StateKind.PREFERS_COLOR_SCHEME, SDK.SDKSettings.emulatedCSSMediaFeaturePrefersColorSchemeSettingDescriptor],
    [StateKind.FORCED_COLORS, SDK.SDKSettings.emulatedCSSMediaFeatureForcedColorsSettingDescriptor],
    [StateKind.PREFERS_CONTRAST, SDK.SDKSettings.emulatedCSSMediaFeaturePrefersContrastSettingDescriptor],
    [StateKind.PREFERS_REDUCED_MOTION, SDK.SDKSettings.emulatedCSSMediaFeaturePrefersReducedMotionSettingDescriptor],
]);
const SETTING_NAME_TO_KIND = new Map([...TRACKED_SETTINGS].map(([kind, descriptor]) => [descriptor.name, kind]));
/**
 * Owns access to `Common.Settings` for `StateManager`: lists tracked settings, reveals them, resets them, and reports
 * changes.
 */
export class SettingsStateProvider extends Common.ObjectWrapper.ObjectWrapper {
    #settings;
    #eventListeners;
    constructor(settings) {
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
                this.dispatchEventToListeners("StateChanged" /* Events.STATE_CHANGED */, this.#toState(kind, descriptor));
            }),
        ];
    }
    allStates() {
        return [...TRACKED_SETTINGS].map(([kind, descriptor]) => this.#toState(kind, descriptor));
    }
    async reveal(kind) {
        const descriptor = TRACKED_SETTINGS.get(kind);
        if (descriptor) {
            await Common.Revealer.reveal(this.#settings.resolve(descriptor));
        }
    }
    reset(kind) {
        const descriptor = TRACKED_SETTINGS.get(kind);
        if (!descriptor) {
            return;
        }
        const setting = this.#settings.resolve(descriptor);
        if (setting.get() !== setting.defaultValue) {
            setting.set(setting.defaultValue);
        }
    }
    #toState(kind, descriptor) {
        const setting = this.#settings.resolve(descriptor);
        const value = setting.get();
        return {
            kind,
            value,
            isDefault: value === setting.defaultValue,
        };
    }
    dispose() {
        Common.EventTarget.removeEventListeners(this.#eventListeners);
    }
}
//# sourceMappingURL=SettingsStateProvider.js.map