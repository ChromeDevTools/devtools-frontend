var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/models/devtools_state/providers/CPUThrottlingStateProvider.ts
var CPUThrottlingStateProvider_exports = {};
__export(CPUThrottlingStateProvider_exports, {
  CPUThrottlingStateProvider: () => CPUThrottlingStateProvider
});
import * as Common from "../../core/common/common.js";
import * as SDK from "../../core/sdk/sdk.js";

// ../../front_end/models/devtools_state/State.ts
var State_exports = {};
__export(State_exports, {
  Events: () => Events,
  RenderingStateKind: () => RenderingStateKind,
  StandaloneStateKind: () => StandaloneStateKind,
  StateKind: () => StateKind,
  isInStateKindGroup: () => isInStateKindGroup
});
var StandaloneStateKind = {
  CPU_THROTTLING: "cpu-throttling",
  NETWORK_THROTTLING: "network-throttling",
  USER_AGENT: "user-agent",
  LOCAL_OVERRIDES: "local-overrides",
  CACHE_DISABLED: "cache-disabled",
  JAVASCRIPT_DISABLED: "java-script-disabled"
};
Object.freeze(StandaloneStateKind);
var RenderingStateKind = {
  AUTO_DARK_MODE: "emulate-auto-dark-mode",
  PREFERS_COLOR_SCHEME: "emulated-css-media-feature-prefers-color-scheme",
  FORCED_COLORS: "emulated-css-media-feature-forced-colors",
  PREFERS_CONTRAST: "emulated-css-media-feature-prefers-contrast",
  PREFERS_REDUCED_MOTION: "emulated-css-media-feature-prefers-reduced-motion"
};
Object.freeze(RenderingStateKind);
var STATE_KIND_GROUPS = [StandaloneStateKind, RenderingStateKind];
var StateKind = Object.freeze(Object.assign({}, ...STATE_KIND_GROUPS));
var GROUP_SETS = new Map(
  STATE_KIND_GROUPS.map((group) => [group, new Set(Object.values(group))])
);
function isInStateKindGroup(kind, group) {
  return GROUP_SETS.get(group)?.has(kind) ?? false;
}
var Events = /* @__PURE__ */ ((Events2) => {
  Events2["STATE_CHANGED"] = "StateChanged";
  return Events2;
})(Events || {});

// ../../front_end/models/devtools_state/providers/CPUThrottlingStateProvider.ts
var NO_CPU_THROTTLING_RATE = 1;
var CPUThrottlingStateProvider = class extends Common.ObjectWrapper.ObjectWrapper {
  #cpuThrottlingManager;
  #eventListeners;
  constructor(cpuThrottlingManager) {
    super();
    this.#cpuThrottlingManager = cpuThrottlingManager;
    this.#eventListeners = [
      this.#cpuThrottlingManager.addEventListener(
        SDK.CPUThrottlingManager.Events.RATE_CHANGED,
        () => {
          this.dispatchEventToListeners(
            "StateChanged" /* STATE_CHANGED */,
            this.#toState()
          );
        }
      )
    ];
  }
  allStates() {
    return [this.#toState()];
  }
  async reveal(kind) {
    if (kind === StateKind.CPU_THROTTLING) {
      await Common.Revealer.reveal(this.#cpuThrottlingManager);
    }
  }
  reset(kind) {
    if (kind === StateKind.CPU_THROTTLING && this.#cpuThrottlingManager.cpuThrottlingRate() !== NO_CPU_THROTTLING_RATE) {
      this.#cpuThrottlingManager.setCPUThrottlingRate(NO_CPU_THROTTLING_RATE);
    }
  }
  #toState() {
    const rate = this.#cpuThrottlingManager.cpuThrottlingRate();
    return {
      kind: StateKind.CPU_THROTTLING,
      value: rate,
      isDefault: rate === NO_CPU_THROTTLING_RATE
    };
  }
  dispose() {
    Common.EventTarget.removeEventListeners(this.#eventListeners);
  }
};

// ../../front_end/models/devtools_state/providers/LocalOverridesStateProvider.ts
var LocalOverridesStateProvider_exports = {};
__export(LocalOverridesStateProvider_exports, {
  LocalOverridesStateProvider: () => LocalOverridesStateProvider
});
import * as Common2 from "../../core/common/common.js";
import * as SDK2 from "../../core/sdk/sdk.js";
import * as Persistence from "../persistence/persistence.js";
import * as Workspace from "../workspace/workspace.js";
var LocalOverridesStateProvider = class extends Common2.ObjectWrapper.ObjectWrapper {
  #networkPersistenceManager;
  #targetManager;
  #overridesEnabledSetting;
  #eventListeners;
  constructor(networkPersistenceManager, workspace, targetManager, settings) {
    super();
    this.#networkPersistenceManager = networkPersistenceManager;
    this.#targetManager = targetManager;
    this.#overridesEnabledSetting = settings.resolve(Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor);
    this.#targetManager.observeTargets(this);
    this.#eventListeners = [
      this.#networkPersistenceManager.addEventListener(
        Persistence.NetworkPersistenceManager.Events.PROJECT_CHANGED,
        this.#dispatchChanged,
        this
      ),
      this.#networkPersistenceManager.addEventListener(
        Persistence.NetworkPersistenceManager.Events.LOCAL_OVERRIDES_PROJECT_UPDATED,
        this.#dispatchChanged,
        this
      ),
      this.#targetManager.addEventListener(
        SDK2.TargetManager.Events.INSPECTED_URL_CHANGED,
        (event) => {
          if (event.data === this.#targetManager.primaryPageTarget()) {
            this.#dispatchChanged();
          }
        }
      ),
      workspace.addEventListener(
        Workspace.Workspace.Events.UISourceCodeAdded,
        (event) => this.#onProjectFileChanged(event.data)
      ),
      workspace.addEventListener(
        Workspace.Workspace.Events.UISourceCodeRemoved,
        (event) => this.#onProjectFileChanged(event.data)
      ),
      workspace.addEventListener(
        Workspace.Workspace.Events.UISourceCodeRenamed,
        (event) => this.#onProjectFileChanged(event.data.uiSourceCode)
      )
    ];
  }
  targetAdded(target) {
    if (target === this.#targetManager.primaryPageTarget()) {
      this.#dispatchChanged();
    }
  }
  targetRemoved() {
    this.#dispatchChanged();
  }
  #onProjectFileChanged(uiSourceCode) {
    if (uiSourceCode.project() === this.#networkPersistenceManager.project()) {
      this.#dispatchChanged();
    }
  }
  #dispatchChanged() {
    this.dispatchEventToListeners("StateChanged" /* STATE_CHANGED */, this.#toState());
  }
  allStates() {
    return [this.#toState()];
  }
  async reveal(kind, item) {
    if (kind !== StateKind.LOCAL_OVERRIDES) {
      return;
    }
    if (item === void 0) {
      return await Common2.Revealer.reveal(this.#networkPersistenceManager);
    }
    for (const uiSourceCode of this.#networkPersistenceManager.project()?.uiSourceCodes() ?? []) {
      if (uiSourceCode.fullDisplayName() === item) {
        return await Common2.Revealer.reveal(uiSourceCode);
      }
    }
  }
  reset(kind) {
    if (kind === StateKind.LOCAL_OVERRIDES && this.#overridesEnabledSetting.get()) {
      this.#overridesEnabledSetting.set(false);
    }
  }
  #toState() {
    const result = {
      kind: StateKind.LOCAL_OVERRIDES,
      value: [],
      isDefault: true
    };
    if (!this.#networkPersistenceManager.active()) {
      return result;
    }
    const inspectedURL = this.#targetManager.primaryPageTarget()?.inspectedURL();
    if (!inspectedURL || Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(inspectedURL)) {
      return result;
    }
    const currentDomain = Common2.ParsedURL.ParsedURL.fromString(inspectedURL)?.domain();
    if (!currentDomain) {
      return result;
    }
    for (const uiSourceCode of this.#networkPersistenceManager.project()?.uiSourceCodes() ?? []) {
      const sameDomain = this.#networkPersistenceManager.hostForOverrideFile(uiSourceCode) === currentDomain;
      const relativePath = Persistence.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.relativePath(uiSourceCode);
      const globalHeaders = relativePath.length === 1 && relativePath[0] === Persistence.NetworkPersistenceManager.HEADERS_FILENAME;
      if (sameDomain || globalHeaders) {
        result.value.push(uiSourceCode.fullDisplayName());
      }
    }
    return { ...result, isDefault: result.value.length === 0 };
  }
  dispose() {
    this.#targetManager.unobserveTargets(this);
    Common2.EventTarget.removeEventListeners(this.#eventListeners);
  }
};

// ../../front_end/models/devtools_state/providers/NetworkStateProvider.ts
var NetworkStateProvider_exports = {};
__export(NetworkStateProvider_exports, {
  NetworkStateProvider: () => NetworkStateProvider
});
import * as Common3 from "../../core/common/common.js";
import * as SDK3 from "../../core/sdk/sdk.js";
function networkThrottlingState(networkManager) {
  const isDefault = !networkManager.isThrottling();
  const { title } = networkManager.networkConditions();
  return {
    kind: StateKind.NETWORK_THROTTLING,
    value: isDefault ? "" : typeof title === "function" ? title() : title,
    isDefault
  };
}
function resetNetworkThrottling(networkManager) {
  if (networkManager.networkConditions() !== SDK3.NetworkManager.NoThrottlingConditions) {
    networkManager.setNetworkConditions(SDK3.NetworkManager.NoThrottlingConditions);
  }
}
function userAgentState(networkManager) {
  const userAgent = networkManager.customUserAgent();
  return {
    kind: StateKind.USER_AGENT,
    value: userAgent,
    isDefault: userAgent === ""
  };
}
function resetUserAgent(networkManager) {
  if (networkManager.customUserAgentEnabled()) {
    networkManager.setCustomUserAgentEnabled(false);
  }
}
var NETWORK_STATES = /* @__PURE__ */ new Map([
  [
    StateKind.NETWORK_THROTTLING,
    {
      event: SDK3.NetworkManager.MultitargetNetworkManager.Events.CONDITIONS_CHANGED,
      state: networkThrottlingState,
      reveal: () => Common3.Revealer.reveal(new SDK3.NetworkManager.RevealableNetworkThrottling()),
      reset: resetNetworkThrottling
    }
  ],
  [
    StateKind.USER_AGENT,
    {
      event: SDK3.NetworkManager.MultitargetNetworkManager.Events.CUSTOM_USER_AGENT_CHANGED,
      state: userAgentState,
      reveal: () => Common3.Revealer.reveal(new SDK3.NetworkManager.RevealableCustomUserAgent()),
      reset: resetUserAgent
    }
  ]
]);
var NetworkStateProvider = class extends Common3.ObjectWrapper.ObjectWrapper {
  #networkManager;
  #eventListeners;
  constructor(networkManager) {
    super();
    this.#networkManager = networkManager;
    this.#eventListeners = [...NETWORK_STATES.values()].map((entry) => {
      let lastState = entry.state(this.#networkManager);
      return this.#networkManager.addEventListener(entry.event, () => {
        const state = entry.state(this.#networkManager);
        if (state.value === lastState.value && state.isDefault === lastState.isDefault) {
          return;
        }
        lastState = state;
        this.dispatchEventToListeners("StateChanged" /* STATE_CHANGED */, state);
      });
    });
  }
  allStates() {
    return [...NETWORK_STATES.values()].map((entry) => entry.state(this.#networkManager));
  }
  async reveal(kind) {
    await NETWORK_STATES.get(kind)?.reveal();
  }
  reset(kind) {
    NETWORK_STATES.get(kind)?.reset(this.#networkManager);
  }
  dispose() {
    Common3.EventTarget.removeEventListeners(this.#eventListeners);
  }
};

// ../../front_end/models/devtools_state/providers/SettingsStateProvider.ts
var SettingsStateProvider_exports = {};
__export(SettingsStateProvider_exports, {
  SettingsStateProvider: () => SettingsStateProvider
});
import * as Common4 from "../../core/common/common.js";
import * as SDK4 from "../../core/sdk/sdk.js";
var TRACKED_SETTINGS = /* @__PURE__ */ new Map([
  [StateKind.CACHE_DISABLED, SDK4.SDKSettings.cacheDisabledSettingDescriptor],
  [StateKind.JAVASCRIPT_DISABLED, SDK4.SDKSettings.javaScriptDisabledSettingDescriptor],
  [StateKind.AUTO_DARK_MODE, SDK4.SDKSettings.emulateAutoDarkModeSettingDescriptor],
  [StateKind.PREFERS_COLOR_SCHEME, SDK4.SDKSettings.emulatedCSSMediaFeaturePrefersColorSchemeSettingDescriptor],
  [StateKind.FORCED_COLORS, SDK4.SDKSettings.emulatedCSSMediaFeatureForcedColorsSettingDescriptor],
  [StateKind.PREFERS_CONTRAST, SDK4.SDKSettings.emulatedCSSMediaFeaturePrefersContrastSettingDescriptor],
  [StateKind.PREFERS_REDUCED_MOTION, SDK4.SDKSettings.emulatedCSSMediaFeaturePrefersReducedMotionSettingDescriptor]
]);
var SETTING_NAME_TO_KIND = new Map(
  [...TRACKED_SETTINGS].map(([kind, descriptor]) => [descriptor.name, kind])
);
var SettingsStateProvider = class extends Common4.ObjectWrapper.ObjectWrapper {
  #settings;
  #eventListeners;
  constructor(settings) {
    super();
    this.#settings = settings;
    this.#eventListeners = [
      this.#settings.addChangeListener((event) => {
        const kind = SETTING_NAME_TO_KIND.get(event.data.name);
        if (!kind) {
          return;
        }
        const descriptor = TRACKED_SETTINGS.get(kind);
        if (!descriptor) {
          return;
        }
        this.dispatchEventToListeners("StateChanged" /* STATE_CHANGED */, this.#toState(kind, descriptor));
      })
    ];
  }
  allStates() {
    return [...TRACKED_SETTINGS].map(([kind, descriptor]) => this.#toState(kind, descriptor));
  }
  async reveal(kind) {
    const descriptor = TRACKED_SETTINGS.get(kind);
    if (descriptor) {
      await Common4.Revealer.reveal(this.#settings.resolve(descriptor));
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
      isDefault: value === setting.defaultValue
    };
  }
  dispose() {
    Common4.EventTarget.removeEventListeners(this.#eventListeners);
  }
};

// ../../front_end/models/devtools_state/StateManager.ts
var StateManager_exports = {};
__export(StateManager_exports, {
  StateManager: () => StateManager
});
import * as Common5 from "../../core/common/common.js";
var StateManager = class extends Common5.ObjectWrapper.ObjectWrapper {
  #providers;
  #eventListeners;
  constructor(providers) {
    super();
    this.#providers = providers;
    this.#eventListeners = providers.map(
      (provider) => provider.addEventListener(
        "StateChanged" /* STATE_CHANGED */,
        (event) => this.dispatchEventToListeners("StateChanged" /* STATE_CHANGED */, event.data)
      )
    );
  }
  state(kind) {
    return this.allStates().find((state) => state.kind === kind) ?? null;
  }
  allStates() {
    return this.#providers.flatMap((provider) => provider.allStates());
  }
  nonDefaultStates() {
    return this.allStates().filter((state) => !state.isDefault);
  }
  async reveal(kind, item) {
    for (const provider of this.#providers) {
      await provider.reveal(kind, item);
    }
  }
  reset(kind) {
    for (const provider of this.#providers) {
      provider.reset(kind);
    }
  }
  [Symbol.dispose]() {
    Common5.EventTarget.removeEventListeners(this.#eventListeners);
    for (const provider of this.#providers) {
      provider.dispose();
    }
  }
};
export {
  CPUThrottlingStateProvider_exports as CPUThrottlingStateProvider,
  LocalOverridesStateProvider_exports as LocalOverridesStateProvider,
  NetworkStateProvider_exports as NetworkStateProvider,
  SettingsStateProvider_exports as SettingsStateProvider,
  State_exports as State,
  StateManager_exports as StateManager
};
//# sourceMappingURL=devtools_state.js.map
