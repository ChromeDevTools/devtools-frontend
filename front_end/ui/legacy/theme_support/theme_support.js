// ../../front_end/ui/legacy/theme_support/ThemeSupport.ts
import * as Common from "../../../core/common/common.js";
import * as Host from "../../../core/host/host.js";
import * as Root from "../../../core/root/root.js";
import * as SettingsUI from "../../settings/settings.js";
var themeSupportInstance;
var themeValueByTargetByName = /* @__PURE__ */ new WeakMap();
var ThemeSupport = class _ThemeSupport extends EventTarget {
  constructor(setting) {
    super();
    this.setting = setting;
    this.#darkThemeMediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    this.#highContrastMediaQuery = window.matchMedia("(forced-colors: active)");
    this.#darkThemeMediaQuery.addEventListener("change", this.#onThemeChangeListener);
    this.#highContrastMediaQuery.addEventListener("change", this.#onThemeChangeListener);
    setting.addChangeListener(this.#onThemeChangeListener);
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.addEventListener(
      Host.InspectorFrontendHostAPI.Events.ColorThemeChanged,
      this.#onHostThemeChangeListener
    );
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.addEventListener(
      Host.InspectorFrontendHostAPI.Events.CaretBlinkIntervalChanged,
      this.#onCaretBlinkIntervalChangeListener
    );
    this.#applyTheme();
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.getHostConfig((config) => {
      if (this.#disposed) {
        return;
      }
      const colorSource = config.userColorSource;
      if (colorSource && colorSource !== (this.#pendingUserColorSource ?? Root.Runtime.hostConfig.userColorSource)) {
        this.fetchColorsAndApplyHostTheme(colorSource);
      }
      if (this.#caretBlinkInterval === void 0) {
        this.#setCaretBlinkInterval(config.caretBlinkInterval);
      }
    });
  }
  setting;
  #themeName = "default";
  computedStyleOfHTML = Common.Lazy.lazy(() => window.getComputedStyle(document.documentElement));
  #documentsToTheme = /* @__PURE__ */ new Set([document]);
  #pendingUserColorSource;
  #caretBlinkInterval;
  #disposed = false;
  #documentColorSource = /* @__PURE__ */ new WeakMap();
  #latestColorsCssLink = /* @__PURE__ */ new WeakMap();
  #darkThemeMediaQuery;
  #highContrastMediaQuery;
  #onThemeChangeListener = () => this.#applyTheme();
  #onHostThemeChangeListener = (event) => {
    this.fetchColorsAndApplyHostTheme(typeof event.data === "string" ? event.data : void 0);
  };
  #onCaretBlinkIntervalChangeListener = (event) => {
    this.#setCaretBlinkInterval(event.data);
  };
  #dispose() {
    this.#disposed = true;
    this.#darkThemeMediaQuery.removeEventListener("change", this.#onThemeChangeListener);
    this.#highContrastMediaQuery.removeEventListener("change", this.#onThemeChangeListener);
    this.setting.removeChangeListener(this.#onThemeChangeListener);
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.removeEventListener(
      Host.InspectorFrontendHostAPI.Events.ColorThemeChanged,
      this.#onHostThemeChangeListener
    );
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.removeEventListener(
      Host.InspectorFrontendHostAPI.Events.CaretBlinkIntervalChanged,
      this.#onCaretBlinkIntervalChangeListener
    );
  }
  static hasInstance() {
    return typeof themeSupportInstance !== "undefined";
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
      themeSupportInstance = new _ThemeSupport(setting);
    }
    return themeSupportInstance;
  }
  /**
   * Adds additional `Document` instances that should be themed besides the default
   * `window.document` in which this ThemeSupport instance was created.
   */
  addDocumentToTheme(document2) {
    this.#documentsToTheme.add(document2);
    if (!Host.InspectorFrontendHost.InspectorFrontendHostInstance.isHostedMode() && this.#useChromeTheme()) {
      if (this.#pendingUserColorSource !== void 0) {
        this.#documentColorSource.set(document2, this.#pendingUserColorSource);
      }
      this.#applyThemeToDocument(document2);
    }
    this.#fetchColorsAndApplyHostTheme(document2, this.#pendingUserColorSource);
  }
  getComputedValue(propertyName, target = null) {
    const targetElement = target ?? document.documentElement;
    let themeValueByName = themeValueByTargetByName.get(targetElement);
    if (!themeValueByName) {
      themeValueByName = /* @__PURE__ */ new Map();
      themeValueByTargetByName.set(targetElement, themeValueByName);
    }
    let themeValue = themeValueByName.get(propertyName);
    if (!themeValue) {
      const styleDeclaration = target ? window.getComputedStyle(target) : this.computedStyleOfHTML();
      if (typeof styleDeclaration === "symbol") {
        throw new Error(`Computed value for property (${propertyName}) could not be found on documentElement.`);
      }
      themeValue = styleDeclaration.getPropertyValue(propertyName).trim();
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
    if (normalized === void 0) {
      return;
    }
    const previous = this.caretBlinkInterval();
    this.#caretBlinkInterval = normalized;
    if (normalized !== previous) {
      this.dispatchEvent(new CaretBlinkIntervalChangeEvent());
    }
  }
  #useChromeTheme() {
    return Common.Settings.Settings.hasInstance() ? Common.Settings.Settings.instance().resolve(SettingsUI.MainSettings.chromeThemeColorsSettingDescriptor).get() : true;
  }
  #applyTheme() {
    for (const document2 of this.#documentsToTheme) {
      this.#applyThemeToDocument(document2);
    }
  }
  #applyThemeToDocument(document2) {
    const isForcedColorsMode = window.matchMedia("(forced-colors: active)").matches;
    const systemPreferredTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "default";
    const useSystemPreferred = this.setting.get() === "systemPreferred" || isForcedColorsMode;
    this.#themeName = useSystemPreferred ? systemPreferredTheme : this.setting.get();
    document2.documentElement.classList.toggle("theme-with-dark-background", this.#themeName === "dark");
    const useChromeTheme = this.#useChromeTheme();
    const isIncognito = Root.Runtime.hostConfig.isOffTheRecord === true;
    if (isIncognito) {
      document2.documentElement.classList.toggle("baseline-default", false);
      document2.documentElement.classList.toggle("baseline-grayscale", true);
    } else if (useChromeTheme) {
      const selectedTheme = this.#documentColorSource.get(document2) ?? Root.Runtime.hostConfig.userColorSource ?? getComputedStyle(document2.body).getPropertyValue("--user-color-source");
      document2.documentElement.classList.toggle("baseline-default", selectedTheme === "baseline-default");
      document2.documentElement.classList.toggle("baseline-grayscale", selectedTheme === "baseline-grayscale");
    } else {
      document2.documentElement.classList.toggle("baseline-default", false);
      document2.documentElement.classList.toggle("baseline-grayscale", true);
    }
    themeValueByTargetByName = /* @__PURE__ */ new WeakMap();
    this.dispatchEvent(new ThemeChangeEvent());
  }
  static clearThemeCache() {
    themeValueByTargetByName = /* @__PURE__ */ new WeakMap();
  }
  fetchColorsAndApplyHostTheme(colorSource) {
    if (colorSource !== void 0) {
      this.#pendingUserColorSource = colorSource;
    }
    for (const document2 of this.#documentsToTheme) {
      this.#fetchColorsAndApplyHostTheme(document2, this.#pendingUserColorSource);
    }
  }
  #fetchColorsAndApplyHostTheme(document2, pendingColorSource) {
    const useChromeTheme = this.#useChromeTheme();
    if (Host.InspectorFrontendHost.InspectorFrontendHostInstance.isHostedMode() || !useChromeTheme) {
      if (pendingColorSource !== void 0) {
        this.#documentColorSource.set(document2, pendingColorSource);
      }
      this.#applyThemeToDocument(document2);
      return;
    }
    const newColorsCssLink = document2.createElement("link");
    newColorsCssLink.setAttribute(
      "href",
      `devtools://theme/colors.css?sets=ui,chrome&version=${(/* @__PURE__ */ new Date()).getTime().toString()}`
    );
    newColorsCssLink.setAttribute("rel", "stylesheet");
    newColorsCssLink.setAttribute("type", "text/css");
    this.#latestColorsCssLink.set(document2, newColorsCssLink);
    newColorsCssLink.onload = () => {
      if (this.#latestColorsCssLink.get(document2) !== newColorsCssLink) {
        newColorsCssLink.remove();
        return;
      }
      for (const existingLink of document2.querySelectorAll("link[href*='//theme/colors.css']")) {
        if (existingLink !== newColorsCssLink) {
          existingLink.remove();
        }
      }
      if (pendingColorSource !== void 0) {
        this.#documentColorSource.set(document2, pendingColorSource);
      }
      this.#applyThemeToDocument(document2);
    };
    document2.body.appendChild(newColorsCssLink);
  }
};
function normalizeCaretBlinkInterval(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return void 0;
  }
  return value === 0 ? 0 : value;
}
var ThemeChangeEvent = class _ThemeChangeEvent extends Event {
  static eventName = "themechange";
  constructor() {
    super(_ThemeChangeEvent.eventName, { bubbles: true, composed: true });
  }
};
var CaretBlinkIntervalChangeEvent = class _CaretBlinkIntervalChangeEvent extends Event {
  static eventName = "caretblinkintervalchange";
  constructor() {
    super(_CaretBlinkIntervalChangeEvent.eventName, { bubbles: true, composed: true });
  }
};
export {
  CaretBlinkIntervalChangeEvent,
  ThemeChangeEvent,
  ThemeSupport,
  normalizeCaretBlinkInterval
};
//# sourceMappingURL=theme_support.js.map
