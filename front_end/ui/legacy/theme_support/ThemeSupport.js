// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api */
/*
 * Copyright (C) 2011 Google Inc.  All rights reserved.
 * Copyright (C) 2006, 2007, 2008 Apple Inc.  All rights reserved.
 * Copyright (C) 2007 Matt Lilek (pewtermoose@gmail.com).
 * Copyright (C) 2009 Joseph Pecoraro
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 *
 * 1.  Redistributions of source code must retain the above copyright
 *     notice, this list of conditions and the following disclaimer.
 * 2.  Redistributions in binary form must reproduce the above copyright
 *     notice, this list of conditions and the following disclaimer in the
 *     documentation and/or other materials provided with the distribution.
 * 3.  Neither the name of Apple Computer, Inc. ("Apple") nor the names of
 *     its contributors may be used to endorse or promote products derived
 *     from this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY APPLE AND ITS CONTRIBUTORS "AS IS" AND ANY
 * EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL APPLE OR ITS CONTRIBUTORS BE LIABLE FOR ANY
 * DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
 * (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
 * LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
 * ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF
 * THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
import * as Common from '../../../core/common/common.js';
import * as Host from '../../../core/host/host.js';
import * as Root from '../../../core/root/root.js';
import * as SettingsUI from '../../settings/settings.js';
let themeSupportInstance;
let themeValueByTargetByName = new WeakMap();
export class ThemeSupport extends EventTarget {
    setting;
    #themeName = 'default';
    computedStyleOfHTML = Common.Lazy.lazy(() => window.getComputedStyle(document.documentElement));
    #documentsToTheme = new Set([document]);
    #pendingUserColorSource;
    #caretBlinkInterval;
    #disposed = false;
    #documentColorSource = new WeakMap();
    #latestColorsCssLink = new WeakMap();
    #darkThemeMediaQuery;
    #highContrastMediaQuery;
    #onThemeChangeListener = () => this.#applyTheme();
    #onHostThemeChangeListener = (event) => {
        this.fetchColorsAndApplyHostTheme(typeof event.data === 'string' ? event.data : undefined);
    };
    #onCaretBlinkIntervalChangeListener = (event) => {
        this.#setCaretBlinkInterval(event.data);
    };
    constructor(setting) {
        super();
        this.setting = setting;
        // When the theme changes we instantiate a new theme support and reapply.
        // Equally if the user has set to match the system and the OS preference changes
        // we perform the same change.
        this.#darkThemeMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        this.#highContrastMediaQuery = window.matchMedia('(forced-colors: active)');
        this.#darkThemeMediaQuery.addEventListener('change', this.#onThemeChangeListener);
        this.#highContrastMediaQuery.addEventListener('change', this.#onThemeChangeListener);
        setting.addChangeListener(this.#onThemeChangeListener);
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.addEventListener(Host.InspectorFrontendHostAPI.Events.ColorThemeChanged, this.#onHostThemeChangeListener);
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.addEventListener(Host.InspectorFrontendHostAPI.Events.CaretBlinkIntervalChanged, this.#onCaretBlinkIntervalChangeListener);
        this.#applyTheme();
        // `Root.Runtime.hostConfig` is fetched during startup before this listener
        // is registered, so a Chrome theme change in between would be missed.
        // Re-query the host's current color source now that the listener is in
        // place, and apply it if it has changed.
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.getHostConfig(config => {
            if (this.#disposed) {
                return;
            }
            const colorSource = config.userColorSource;
            if (colorSource && colorSource !== (this.#pendingUserColorSource ?? Root.Runtime.hostConfig.userColorSource)) {
                this.fetchColorsAndApplyHostTheme(colorSource);
            }
            if (this.#caretBlinkInterval === undefined) {
                this.#setCaretBlinkInterval(config.caretBlinkInterval);
            }
        });
    }
    #dispose() {
        this.#disposed = true;
        this.#darkThemeMediaQuery.removeEventListener('change', this.#onThemeChangeListener);
        this.#highContrastMediaQuery.removeEventListener('change', this.#onThemeChangeListener);
        this.setting.removeChangeListener(this.#onThemeChangeListener);
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.removeEventListener(Host.InspectorFrontendHostAPI.Events.ColorThemeChanged, this.#onHostThemeChangeListener);
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.removeEventListener(Host.InspectorFrontendHostAPI.Events.CaretBlinkIntervalChanged, this.#onCaretBlinkIntervalChangeListener);
    }
    static hasInstance() {
        return typeof themeSupportInstance !== 'undefined';
    }
    static instance(opts = { forceNew: null, setting: null }) {
        const { forceNew, setting } = opts;
        if (!themeSupportInstance || forceNew) {
            if (!setting) {
                throw new Error(`Unable to create theme support: setting must be provided: ${new Error().stack}`);
            }
            if (themeSupportInstance) {
                themeSupportInstance.#dispose();
            }
            themeSupportInstance = new ThemeSupport(setting);
        }
        return themeSupportInstance;
    }
    /**
     * Adds additional `Document` instances that should be themed besides the default
     * `window.document` in which this ThemeSupport instance was created.
     */
    addDocumentToTheme(document) {
        this.#documentsToTheme.add(document);
        if (!Host.InspectorFrontendHost.InspectorFrontendHostInstance.isHostedMode() && this.#useChromeTheme()) {
            if (this.#pendingUserColorSource !== undefined) {
                this.#documentColorSource.set(document, this.#pendingUserColorSource);
            }
            this.#applyThemeToDocument(document);
        }
        this.#fetchColorsAndApplyHostTheme(document, this.#pendingUserColorSource);
    }
    getComputedValue(propertyName, target = null) {
        // Since we might query the same property name from various targets we need to support
        // per-target caching of computed values. Here we attempt to locate the particular computed
        // value cache for the target element. If no target was specified we use the default computed root,
        // which belongs to the documentElement.
        const targetElement = target ?? document.documentElement;
        let themeValueByName = themeValueByTargetByName.get(targetElement);
        if (!themeValueByName) {
            themeValueByName = new Map();
            themeValueByTargetByName.set(targetElement, themeValueByName);
        }
        // Since theme changes trigger a reload, we can avoid repeatedly looking up color values
        // dynamically. Instead we can look up the first time and cache them for future use,
        // knowing that the cache will be invalidated by virtue of a reload when the theme changes.
        let themeValue = themeValueByName.get(propertyName);
        if (!themeValue) {
            const styleDeclaration = target ? window.getComputedStyle(target) : this.computedStyleOfHTML();
            if (typeof styleDeclaration === 'symbol') {
                throw new Error(`Computed value for property (${propertyName}) could not be found on documentElement.`);
            }
            themeValue = styleDeclaration.getPropertyValue(propertyName).trim();
            // If we receive back an empty value (nothing has been set) we don't store it for the future.
            // This means that subsequent requests will continue to query the styles in case the value
            // has been set.
            if (themeValue) {
                themeValueByName.set(propertyName, themeValue);
            }
        }
        return themeValue;
    }
    themeName() {
        return this.#themeName;
    }
    caretBlinkInterval() {
        return this.#caretBlinkInterval ?? normalizeCaretBlinkInterval(Root.Runtime.hostConfig.caretBlinkInterval);
    }
    #setCaretBlinkInterval(value) {
        const normalized = normalizeCaretBlinkInterval(value);
        if (normalized === undefined) {
            return;
        }
        const previous = this.caretBlinkInterval();
        this.#caretBlinkInterval = normalized;
        if (normalized !== previous) {
            this.dispatchEvent(new CaretBlinkIntervalChangeEvent());
        }
    }
    #useChromeTheme() {
        return Common.Settings.Settings.hasInstance() ?
            Common.Settings.Settings.instance().resolve(SettingsUI.MainSettings.chromeThemeColorsSettingDescriptor).get() :
            true;
    }
    #applyTheme() {
        for (const document of this.#documentsToTheme) {
            this.#applyThemeToDocument(document);
        }
    }
    #applyThemeToDocument(document) {
        const isForcedColorsMode = window.matchMedia('(forced-colors: active)').matches;
        const systemPreferredTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'default';
        const useSystemPreferred = this.setting.get() === 'systemPreferred' || isForcedColorsMode;
        this.#themeName = useSystemPreferred ? systemPreferredTheme : this.setting.get();
        document.documentElement.classList.toggle('theme-with-dark-background', this.#themeName === 'dark');
        const useChromeTheme = this.#useChromeTheme();
        const isIncognito = Root.Runtime.hostConfig.isOffTheRecord === true;
        // Baseline is the name of Chrome's default color theme and there are two of these: default and grayscale.
        // The collective name for the rest of the color themes is dynamic.
        // In the baseline themes Chrome uses custom values for surface colors, whereas for dynamic themes these are color-mixed.
        // To match Chrome we need to know if any of the baseline themes is currently active and assign specific values to surface colors.
        if (isIncognito) {
            document.documentElement.classList.toggle('baseline-default', false);
            document.documentElement.classList.toggle('baseline-grayscale', true);
        }
        else if (useChromeTheme) {
            const selectedTheme = this.#documentColorSource.get(document) ?? Root.Runtime.hostConfig.userColorSource ??
                getComputedStyle(document.body).getPropertyValue('--user-color-source');
            document.documentElement.classList.toggle('baseline-default', selectedTheme === 'baseline-default');
            document.documentElement.classList.toggle('baseline-grayscale', selectedTheme === 'baseline-grayscale');
        }
        else {
            document.documentElement.classList.toggle('baseline-default', false);
            document.documentElement.classList.toggle('baseline-grayscale', true);
        }
        // In the event the theme changes we need to clear caches and notify subscribers.
        themeValueByTargetByName = new WeakMap();
        this.dispatchEvent(new ThemeChangeEvent());
    }
    static clearThemeCache() {
        themeValueByTargetByName = new WeakMap();
    }
    fetchColorsAndApplyHostTheme(colorSource) {
        if (colorSource !== undefined) {
            this.#pendingUserColorSource = colorSource;
        }
        for (const document of this.#documentsToTheme) {
            this.#fetchColorsAndApplyHostTheme(document, this.#pendingUserColorSource);
        }
    }
    #fetchColorsAndApplyHostTheme(document, pendingColorSource) {
        const useChromeTheme = this.#useChromeTheme();
        if (Host.InspectorFrontendHost.InspectorFrontendHostInstance.isHostedMode() || !useChromeTheme) {
            if (pendingColorSource !== undefined) {
                this.#documentColorSource.set(document, pendingColorSource);
            }
            this.#applyThemeToDocument(document);
            return;
        }
        const newColorsCssLink = document.createElement('link');
        newColorsCssLink.setAttribute('href', `devtools://theme/colors.css?sets=ui,chrome&version=${(new Date()).getTime().toString()}`);
        newColorsCssLink.setAttribute('rel', 'stylesheet');
        newColorsCssLink.setAttribute('type', 'text/css');
        this.#latestColorsCssLink.set(document, newColorsCssLink);
        newColorsCssLink.onload = () => {
            if (this.#latestColorsCssLink.get(document) !== newColorsCssLink) {
                newColorsCssLink.remove();
                return;
            }
            for (const existingLink of document.querySelectorAll('link[href*=\'//theme/colors.css\']')) {
                if (existingLink !== newColorsCssLink) {
                    existingLink.remove();
                }
            }
            if (pendingColorSource !== undefined) {
                this.#documentColorSource.set(document, pendingColorSource);
            }
            this.#applyThemeToDocument(document);
        };
        document.body.appendChild(newColorsCssLink);
    }
}
export function normalizeCaretBlinkInterval(value) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        return undefined;
    }
    return value === 0 ? 0 : value;
}
export class ThemeChangeEvent extends Event {
    static eventName = 'themechange';
    constructor() {
        super(ThemeChangeEvent.eventName, { bubbles: true, composed: true });
    }
}
export class CaretBlinkIntervalChangeEvent extends Event {
    static eventName = 'caretblinkintervalchange';
    constructor() {
        super(CaretBlinkIntervalChangeEvent.eventName, { bubbles: true, composed: true });
    }
}
//# sourceMappingURL=ThemeSupport.js.map