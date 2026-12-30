var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/ui/legacy/ActionRegistration.ts
var ActionRegistration_exports = {};
__export(ActionRegistration_exports, {
  Action: () => Action,
  ActionCategory: () => ActionCategory,
  Events: () => Events,
  IconClass: () => IconClass,
  KeybindSet: () => KeybindSet,
  Platforms: () => Platforms,
  getLocalizedActionCategory: () => getLocalizedActionCategory,
  getRegisteredActionExtensions: () => getRegisteredActionExtensions,
  maybeRemoveActionExtension: () => maybeRemoveActionExtension,
  registerActionExtension: () => registerActionExtension,
  reset: () => reset
});
import * as Common2 from "../../core/common/common.js";
import * as i18n from "../../core/i18n/i18n.js";
import * as Platform from "../../core/platform/platform.js";
import * as Root from "../../core/root/root.js";

// ../../front_end/ui/legacy/Context.ts
var Context_exports = {};
__export(Context_exports, {
  Context: () => Context,
  registerListener: () => registerListener
});
import * as Common from "../../core/common/common.js";
var contextInstance;
var Context = class _Context {
  #flavors = /* @__PURE__ */ new Map();
  #eventDispatchers = /* @__PURE__ */ new Map();
  constructor() {
  }
  static instance(opts = { forceNew: null }) {
    const { forceNew } = opts;
    if (!contextInstance || forceNew) {
      contextInstance = new _Context();
    }
    return contextInstance;
  }
  static removeInstance() {
    contextInstance = void 0;
  }
  setFlavor(flavorType, flavorValue) {
    const value = this.#flavors.get(flavorType) || null;
    if (value === flavorValue) {
      return;
    }
    if (flavorValue) {
      this.#flavors.set(flavorType, flavorValue);
    } else {
      this.#flavors.delete(flavorType);
    }
    this.#dispatchFlavorChange(flavorType, flavorValue);
  }
  #dispatchFlavorChange(flavorType, flavorValue) {
    for (const extension of getRegisteredListeners()) {
      if (extension.contextTypes().includes(flavorType)) {
        void extension.loadListener().then((instance) => instance.flavorChanged(flavorValue));
      }
    }
    const dispatcher = this.#eventDispatchers.get(flavorType);
    if (!dispatcher) {
      return;
    }
    dispatcher.dispatchEventToListeners("FlavorChanged" /* FLAVOR_CHANGED */, flavorValue);
  }
  addFlavorChangeListener(flavorType, listener, thisObject) {
    let dispatcher = this.#eventDispatchers.get(flavorType);
    if (!dispatcher) {
      dispatcher = new Common.ObjectWrapper.ObjectWrapper();
      this.#eventDispatchers.set(flavorType, dispatcher);
    }
    dispatcher.addEventListener(
      "FlavorChanged" /* FLAVOR_CHANGED */,
      listener,
      thisObject
    );
  }
  removeFlavorChangeListener(flavorType, listener, thisObject) {
    const dispatcher = this.#eventDispatchers.get(flavorType);
    if (!dispatcher) {
      return;
    }
    dispatcher.removeEventListener(
      "FlavorChanged" /* FLAVOR_CHANGED */,
      listener,
      thisObject
    );
    if (!dispatcher.hasEventListeners("FlavorChanged" /* FLAVOR_CHANGED */)) {
      this.#eventDispatchers.delete(flavorType);
    }
  }
  flavor(flavorType) {
    return this.#flavors.get(flavorType) || null;
  }
  flavors() {
    return new Set(this.#flavors.keys());
  }
};
var registeredListeners = [];
function registerListener(registration) {
  registeredListeners.push(registration);
}
function getRegisteredListeners() {
  return registeredListeners;
}

// ../../front_end/ui/legacy/ActionRegistration.ts
var UIStrings = {
  /**
   * @description Title of the Elements shortcut category in the shortcuts tab in the Settings panel.
   */
  elements: "Elements",
  /**
   * @description Title of the Screenshot shortcut category in the shortcuts tab in the Settings panel.
   */
  screenshot: "Screenshot",
  /**
   * @description Title of the Network shortcut category in the shortcuts tab in the Settings panel.
   */
  network: "Network",
  /**
   * @description Title of the Memory shortcut category in the shortcuts tab in the Settings panel.
   */
  memory: "Memory",
  /**
   * @description Title of the JavaScript profiler shortcut category in the shortcuts tab in the Settings panel.
   */
  javascript_profiler: "JavaScript profiler",
  /**
   * @description Title of the Console shortcut category in the shortcuts tab in the Settings panel.
   */
  console: "Console",
  /**
   * @description Title of the Performance shortcut category in the shortcuts tab in the Settings panel.
   */
  performance: "Performance",
  /**
   * @description Title of the Mobile shortcut category in the shortcuts tab in the Settings panel.
   */
  mobile: "Mobile",
  /**
   * @description Title of the Help shortcut category in the shortcuts tab in the Settings panel.
   */
  help: "Help",
  /**
   * @description Title of the Layers shortcut category in the shortcuts tab in the Settings panel.
   */
  layers: "Layers",
  /**
   * @description Title of the Navigation shortcut category in the shortcuts tab in the Settings panel.
   */
  navigation: "Navigation",
  /**
   * @description Title of the Drawer shortcut category in the shortcuts tab in the Settings panel.
   */
  drawer: "Drawer",
  /**
   * @description Title of the Global shortcut category in the shortcuts tab in the Settings panel.
   */
  global: "Global",
  /**
   * @description Title of the Resources shortcut category in the shortcuts tab in the Settings panel.
   */
  resources: "Resources",
  /**
   * @description Title of the Background services shortcut category in the shortcuts tab in the Settings panel.
   */
  background_services: "Background services",
  /**
   * @description Title of the Settings shortcut category in the shortcuts tab in the Settings panel.
   */
  settings: "Settings",
  /**
   * @description Title of the Debugger shortcut category in the shortcuts tab in the Settings panel.
   */
  debugger: "Debugger",
  /**
   * @description Title of the Sources shortcut category in the shortcuts tab in the Settings panel.
   */
  sources: "Sources",
  /**
   * @description Title of the Rendering shortcut category in the shortcuts tab in the Settings panel.
   */
  rendering: "Rendering",
  /**
   * @description Title of the Recorder shortcut category in the shortcuts tab in the Settings panel.
   */
  recorder: "Recorder",
  /**
   * @description Title of the Changes shortcut category in the shortcuts tab in the Settings panel.
   */
  changes: "Changes"
};
var str_ = i18n.i18n.registerUIStrings("ui/legacy/ActionRegistration.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
var Action = class extends Common2.ObjectWrapper.ObjectWrapper {
  #enabled = true;
  #toggled = false;
  actionRegistration;
  constructor(actionRegistration) {
    super();
    this.actionRegistration = actionRegistration;
  }
  id() {
    return this.actionRegistration.actionId;
  }
  async execute(opts) {
    if (!this.actionRegistration.loadActionDelegate) {
      return false;
    }
    const delegate = await this.actionRegistration.loadActionDelegate();
    const actionId = this.id();
    return delegate.handleAction(Context.instance(), actionId, opts);
  }
  icon() {
    return this.actionRegistration.iconClass;
  }
  toggledIcon() {
    return this.actionRegistration.toggledIconClass;
  }
  toggleWithRedColor() {
    return Boolean(this.actionRegistration.toggleWithRedColor);
  }
  setEnabled(enabled) {
    if (this.#enabled === enabled) {
      return;
    }
    this.#enabled = enabled;
    this.dispatchEventToListeners("Enabled" /* ENABLED */, enabled);
  }
  enabled() {
    return this.#enabled;
  }
  category() {
    return this.actionRegistration.category;
  }
  tags() {
    if (this.actionRegistration.tags) {
      return this.actionRegistration.tags.map((tag) => tag()).join("\0");
    }
  }
  toggleable() {
    return Boolean(this.actionRegistration.toggleable);
  }
  title() {
    let title = this.actionRegistration.title ? this.actionRegistration.title() : i18n.i18n.lockedString("");
    const options = this.actionRegistration.options;
    if (options) {
      for (const pair of options) {
        if (pair.value !== this.#toggled) {
          title = pair.title();
        }
      }
    }
    return title;
  }
  toggled() {
    return this.#toggled;
  }
  setToggled(toggled) {
    console.assert(this.toggleable(), "Shouldn't be toggling an untoggleable action", this.id());
    if (this.#toggled === toggled) {
      return;
    }
    this.#toggled = toggled;
    this.dispatchEventToListeners("Toggled" /* TOGGLED */, toggled);
  }
  options() {
    return this.actionRegistration.options;
  }
  contextTypes() {
    if (this.actionRegistration.contextTypes) {
      return this.actionRegistration.contextTypes();
    }
    return void 0;
  }
  canInstantiate() {
    return Boolean(this.actionRegistration.loadActionDelegate);
  }
  bindings() {
    return this.actionRegistration.bindings;
  }
  configurableBindings() {
    return this.actionRegistration.configurableBindings ?? true;
  }
  experiment() {
    return this.actionRegistration.experiment;
  }
  featurePromotionId() {
    return this.actionRegistration.featurePromotionId;
  }
  condition() {
    return this.actionRegistration.condition;
  }
  order() {
    return this.actionRegistration.order;
  }
};
var registeredActions = /* @__PURE__ */ new Map();
function registerActionExtension(registration) {
  const actionId = registration.actionId;
  if (registeredActions.has(actionId)) {
    throw new Error(`Duplicate action ID '${actionId}'`);
  }
  if (!Platform.StringUtilities.isExtendedKebabCase(actionId)) {
    throw new Error(`Invalid action ID '${actionId}'`);
  }
  registeredActions.set(actionId, new Action(registration));
}
function reset() {
  registeredActions.clear();
}
function getRegisteredActionExtensions() {
  return Array.from(registeredActions.values()).filter((action6) => {
    return Root.Runtime.Runtime.isDescriptorEnabled({
      experiment: action6.experiment(),
      condition: action6.condition()
    });
  }).sort((firstAction, secondAction) => {
    const order1 = firstAction.order() || 0;
    const order2 = secondAction.order() || 0;
    return order1 - order2;
  });
}
function maybeRemoveActionExtension(actionId) {
  return registeredActions.delete(actionId);
}
var Platforms = /* @__PURE__ */ ((Platforms2) => {
  Platforms2["ALL"] = "All platforms";
  Platforms2["MAC"] = "mac";
  Platforms2["WINDOWS_LINUX"] = "windows,linux";
  Platforms2["ANDROID"] = "Android";
  Platforms2["WINDOWS"] = "windows";
  return Platforms2;
})(Platforms || {});
var Events = /* @__PURE__ */ ((Events12) => {
  Events12["ENABLED"] = "Enabled";
  Events12["TOGGLED"] = "Toggled";
  return Events12;
})(Events || {});
var ActionCategory = /* @__PURE__ */ ((ActionCategory2) => {
  ActionCategory2["NONE"] = "";
  ActionCategory2["ELEMENTS"] = "ELEMENTS";
  ActionCategory2["SCREENSHOT"] = "SCREENSHOT";
  ActionCategory2["NETWORK"] = "NETWORK";
  ActionCategory2["MEMORY"] = "MEMORY";
  ActionCategory2["JAVASCRIPT_PROFILER"] = "JAVASCRIPT_PROFILER";
  ActionCategory2["CONSOLE"] = "CONSOLE";
  ActionCategory2["PERFORMANCE"] = "PERFORMANCE";
  ActionCategory2["MOBILE"] = "MOBILE";
  ActionCategory2["HELP"] = "HELP";
  ActionCategory2["LAYERS"] = "LAYERS";
  ActionCategory2["NAVIGATION"] = "NAVIGATION";
  ActionCategory2["DRAWER"] = "DRAWER";
  ActionCategory2["GLOBAL"] = "GLOBAL";
  ActionCategory2["RESOURCES"] = "RESOURCES";
  ActionCategory2["BACKGROUND_SERVICES"] = "BACKGROUND_SERVICES";
  ActionCategory2["SETTINGS"] = "SETTINGS";
  ActionCategory2["DEBUGGER"] = "DEBUGGER";
  ActionCategory2["SOURCES"] = "SOURCES";
  ActionCategory2["RENDERING"] = "RENDERING";
  ActionCategory2["RECORDER"] = "RECORDER";
  ActionCategory2["CHANGES"] = "CHANGES";
  return ActionCategory2;
})(ActionCategory || {});
function getLocalizedActionCategory(category) {
  switch (category) {
    case "ELEMENTS" /* ELEMENTS */:
      return i18nString(UIStrings.elements);
    case "SCREENSHOT" /* SCREENSHOT */:
      return i18nString(UIStrings.screenshot);
    case "NETWORK" /* NETWORK */:
      return i18nString(UIStrings.network);
    case "MEMORY" /* MEMORY */:
      return i18nString(UIStrings.memory);
    case "JAVASCRIPT_PROFILER" /* JAVASCRIPT_PROFILER */:
      return i18nString(UIStrings.javascript_profiler);
    case "CONSOLE" /* CONSOLE */:
      return i18nString(UIStrings.console);
    case "PERFORMANCE" /* PERFORMANCE */:
      return i18nString(UIStrings.performance);
    case "MOBILE" /* MOBILE */:
      return i18nString(UIStrings.mobile);
    case "HELP" /* HELP */:
      return i18nString(UIStrings.help);
    case "LAYERS" /* LAYERS */:
      return i18nString(UIStrings.layers);
    case "NAVIGATION" /* NAVIGATION */:
      return i18nString(UIStrings.navigation);
    case "DRAWER" /* DRAWER */:
      return i18nString(UIStrings.drawer);
    case "GLOBAL" /* GLOBAL */:
      return i18nString(UIStrings.global);
    case "RESOURCES" /* RESOURCES */:
      return i18nString(UIStrings.resources);
    case "BACKGROUND_SERVICES" /* BACKGROUND_SERVICES */:
      return i18nString(UIStrings.background_services);
    case "SETTINGS" /* SETTINGS */:
      return i18nString(UIStrings.settings);
    case "DEBUGGER" /* DEBUGGER */:
      return i18nString(UIStrings.debugger);
    case "SOURCES" /* SOURCES */:
      return i18nString(UIStrings.sources);
    case "RENDERING" /* RENDERING */:
      return i18nString(UIStrings.rendering);
    case "RECORDER" /* RECORDER */:
      return i18nString(UIStrings.recorder);
    case "CHANGES" /* CHANGES */:
      return i18nString(UIStrings.changes);
    case "" /* NONE */:
      return i18n.i18n.lockedString("");
  }
  return i18n.i18n.lockedString(category);
}
var IconClass = /* @__PURE__ */ ((IconClass2) => {
  IconClass2["LARGEICON_NODE_SEARCH"] = "select-element";
  IconClass2["START_RECORDING"] = "record-start";
  IconClass2["STOP_RECORDING"] = "record-stop";
  IconClass2["REFRESH"] = "refresh";
  IconClass2["CLEAR"] = "clear";
  IconClass2["EYE"] = "eye";
  IconClass2["LARGEICON_PHONE"] = "devices";
  IconClass2["PLAY"] = "play";
  IconClass2["DOWNLOAD"] = "download";
  IconClass2["LARGEICON_PAUSE"] = "pause";
  IconClass2["LARGEICON_RESUME"] = "resume";
  IconClass2["MOP"] = "mop";
  IconClass2["BIN"] = "bin";
  IconClass2["LARGEICON_SETTINGS_GEAR"] = "gear";
  IconClass2["LARGEICON_STEP_OVER"] = "step-over";
  IconClass2["LARGE_ICON_STEP_INTO"] = "step-into";
  IconClass2["LARGE_ICON_STEP"] = "step";
  IconClass2["LARGE_ICON_STEP_OUT"] = "step-out";
  IconClass2["BREAKPOINT_CROSSED_FILLED"] = "breakpoint-crossed-filled";
  IconClass2["BREAKPOINT_CROSSED"] = "breakpoint-crossed";
  IconClass2["PLUS"] = "plus";
  IconClass2["UNDO"] = "undo";
  IconClass2["COPY"] = "copy";
  IconClass2["IMPORT"] = "import";
  IconClass2["COMMENT_MODE"] = "comment-mode";
  return IconClass2;
})(IconClass || {});
var KeybindSet = /* @__PURE__ */ ((KeybindSet2) => {
  KeybindSet2["DEVTOOLS_DEFAULT"] = "devToolsDefault";
  KeybindSet2["VS_CODE"] = "vsCode";
  return KeybindSet2;
})(KeybindSet || {});

// ../../front_end/ui/legacy/ActionRegistry.ts
var ActionRegistry_exports = {};
__export(ActionRegistry_exports, {
  ActionRegistry: () => ActionRegistry
});
var actionRegistryInstance;
var ActionRegistry = class _ActionRegistry {
  actionsById;
  constructor() {
    this.actionsById = /* @__PURE__ */ new Map();
    this.registerActions();
  }
  static instance(opts = { forceNew: null }) {
    const { forceNew } = opts;
    if (!actionRegistryInstance || forceNew) {
      actionRegistryInstance = new _ActionRegistry();
    }
    return actionRegistryInstance;
  }
  static removeInstance() {
    actionRegistryInstance = void 0;
  }
  static reset() {
    _ActionRegistry.removeInstance();
    reset();
  }
  registerActions() {
    for (const action6 of getRegisteredActionExtensions()) {
      this.actionsById.set(action6.id(), action6);
      if (!action6.canInstantiate()) {
        action6.setEnabled(false);
      }
    }
  }
  availableActions() {
    return this.applicableActions([...this.actionsById.keys()], Context.instance());
  }
  actions() {
    return [...this.actionsById.values()];
  }
  applicableActions(actionIds, context) {
    const applicableActions = [];
    for (const actionId of actionIds) {
      const action6 = this.actionsById.get(actionId);
      if (action6?.enabled()) {
        if (isActionApplicableToContextTypes(action6, context.flavors())) {
          applicableActions.push(action6);
        }
      }
    }
    return applicableActions;
    function isActionApplicableToContextTypes(action6, currentContextTypes) {
      const contextTypes = action6.contextTypes();
      if (!contextTypes) {
        return true;
      }
      for (let i = 0; i < contextTypes.length; ++i) {
        const contextType = contextTypes[i];
        const isMatching = Boolean(contextType) && currentContextTypes.has(contextType);
        if (isMatching) {
          return true;
        }
      }
      return false;
    }
  }
  hasAction(actionId) {
    return this.actionsById.has(actionId);
  }
  getAction(actionId) {
    const action6 = this.actionsById.get(actionId);
    if (action6) {
      return action6;
    }
    throw new Error(`Cannot find registered action with ID '${actionId}'`);
  }
};

// ../../front_end/ui/legacy/App.ts
var App_exports = {};

// ../../front_end/ui/legacy/AppProvider.ts
var AppProvider_exports = {};
__export(AppProvider_exports, {
  getRegisteredAppProviders: () => getRegisteredAppProviders,
  registerAppProvider: () => registerAppProvider
});
import * as Root2 from "../../core/root/root.js";
var registeredAppProvider = [];
function registerAppProvider(registration) {
  registeredAppProvider.push(registration);
}
function getRegisteredAppProviders() {
  return registeredAppProvider.filter((provider) => Root2.Runtime.Runtime.isDescriptorEnabled({ condition: provider.condition })).sort((firstProvider, secondProvider) => {
    const order1 = firstProvider.order || 0;
    const order2 = secondProvider.order || 0;
    return order1 - order2;
  });
}

// ../../front_end/ui/legacy/ARIAUtils.ts
var ARIAUtils_exports = {};
__export(ARIAUtils_exports, {
  AnnouncerRole: () => AnnouncerRole,
  AutocompleteInteractionModel: () => AutocompleteInteractionModel,
  LiveAnnouncer: () => LiveAnnouncer,
  PopupRole: () => PopupRole,
  bindLabelToControl: () => bindLabelToControl,
  clearAutocomplete: () => clearAutocomplete,
  clearSelected: () => clearSelected,
  ensureId: () => ensureId,
  hasRole: () => hasRole,
  markAsAlert: () => markAsAlert,
  markAsApplication: () => markAsApplication,
  markAsButton: () => markAsButton,
  markAsCheckbox: () => markAsCheckbox,
  markAsCombobox: () => markAsCombobox,
  markAsComplementary: () => markAsComplementary,
  markAsGroup: () => markAsGroup,
  markAsHeading: () => markAsHeading,
  markAsLink: () => markAsLink,
  markAsList: () => markAsList,
  markAsListBox: () => markAsListBox,
  markAsListitem: () => markAsListitem,
  markAsMain: () => markAsMain,
  markAsMenu: () => markAsMenu,
  markAsMenuButton: () => markAsMenuButton,
  markAsMenuItem: () => markAsMenuItem,
  markAsMenuItemCheckBox: () => markAsMenuItemCheckBox,
  markAsMenuItemSubMenu: () => markAsMenuItemSubMenu,
  markAsModalDialog: () => markAsModalDialog,
  markAsMultiSelectable: () => markAsMultiSelectable,
  markAsNavigation: () => markAsNavigation,
  markAsOption: () => markAsOption,
  markAsPoliteLiveRegion: () => markAsPoliteLiveRegion,
  markAsPresentation: () => markAsPresentation,
  markAsProgressBar: () => markAsProgressBar,
  markAsRadioGroup: () => markAsRadioGroup,
  markAsSlider: () => markAsSlider,
  markAsStatus: () => markAsStatus,
  markAsTab: () => markAsTab,
  markAsTablist: () => markAsTablist,
  markAsTabpanel: () => markAsTabpanel,
  markAsTextBox: () => markAsTextBox,
  markAsTree: () => markAsTree,
  markAsTreeitem: () => markAsTreeitem,
  nextId: () => nextId,
  removeRole: () => removeRole,
  setActiveDescendant: () => setActiveDescendant,
  setAriaValueMinMax: () => setAriaValueMinMax,
  setAriaValueNow: () => setAriaValueNow,
  setAriaValueText: () => setAriaValueText,
  setAutocomplete: () => setAutocomplete,
  setCheckboxAsIndeterminate: () => setCheckboxAsIndeterminate,
  setChecked: () => setChecked,
  setControls: () => setControls,
  setDescription: () => setDescription,
  setDisabled: () => setDisabled,
  setExpanded: () => setExpanded,
  setHasPopup: () => setHasPopup,
  setHidden: () => setHidden,
  setInvalid: () => setInvalid,
  setLabel: () => setLabel,
  setLevel: () => setLevel,
  setPlaceholder: () => setPlaceholder,
  setPositionInSet: () => setPositionInSet,
  setPressed: () => setPressed,
  setProgressBarValue: () => setProgressBarValue,
  setSelected: () => setSelected,
  setSetSize: () => setSetSize,
  setValueNow: () => setValueNow,
  setValueText: () => setValueText,
  unsetExpandable: () => unsetExpandable
});
import * as Platform18 from "../../core/platform/platform.js";

// ../../front_end/ui/legacy/Dialog.ts
var Dialog_exports = {};
__export(Dialog_exports, {
  Dialog: () => Dialog,
  DialogWidget: () => DialogWidget,
  Events: () => Events10,
  OutsideTabIndexBehavior: () => OutsideTabIndexBehavior
});
import * as Common16 from "../../core/common/common.js";
import * as i18n27 from "../../core/i18n/i18n.js";
import { nothing as nothing10, render as render14 } from "../lit/lit.js";
import * as Buttons8 from "../components/buttons/buttons.js";
import * as VisualLogging16 from "../visual_logging/visual_logging.js";

// gen/front_end/ui/legacy/dialog.css.js
var dialog_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.widget {
  border-radius: var(--sys-shape-corner-small);
  box-shadow: var(--sys-elevation-level3);
  background: var(--sys-color-cdt-base-container);
  justify-content: flex-start;
  align-items: stretch;
  display: flex;
  min-width: min(100vw, var(--sys-size-30));
}

.dialog-close-button {
  /* Center the 24px (--sys-size-11) icon button vertically with 20px
   * (--sys-typescale-body2-line-height) modal dialog titles inset by 12px
   * (--sys-size-6), keeping equal distance from the top and right edges. */
  --dialog-close-button-offset: calc(var(--sys-size-6) - (var(--sys-size-11) - var(--sys-typescale-body2-line-height)) / 2);

  position: absolute;
  right: var(--dialog-close-button-offset);
  top: var(--dialog-close-button-offset);
  z-index: 1;
}

/*# sourceURL=${import.meta.resolve("./dialog.css")} */`;

// ../../front_end/ui/legacy/GlassPane.ts
var GlassPane_exports = {};
__export(GlassPane_exports, {
  AnchorBehavior: () => AnchorBehavior,
  GlassPane: () => GlassPane,
  GlassPanePanes: () => GlassPanePanes,
  MarginBehavior: () => MarginBehavior,
  PointerEventsBehavior: () => PointerEventsBehavior,
  SizeBehavior: () => SizeBehavior
});

// gen/front_end/ui/legacy/glassPane.css.js
var glassPane_css_default = `/*
 * Copyright 2017 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  position: absolute !important; /* stylelint-disable-line declaration-no-important */
  inset: 0;
  overflow: hidden;
  contain: strict;
  background-color: transparent;
}

:host-context(.dimmed-pane) {
  background-color: var(--sys-color-state-scrim);
}

:host-context(.no-pointer-events) {
  pointer-events: none;
}

.widget {
  display: flex;
  background-color: transparent;
  pointer-events: auto;
  flex: none;
}

.no-pointer-events {
  pointer-events: none;
}

/*# sourceURL=${import.meta.resolve("./glassPane.css")} */`;

// ../../front_end/ui/legacy/UIUtils.ts
var UIUtils_exports = {};
__export(UIUtils_exports, {
  CheckboxLabel: () => CheckboxLabel,
  ConfirmDialog: () => ConfirmDialog,
  DevToolsCloseButton: () => DevToolsCloseButton,
  DevToolsIconLabel: () => DevToolsIconLabel,
  DevToolsSmallBubble: () => DevToolsSmallBubble,
  ElementFocusRestorer: () => ElementFocusRestorer,
  HTMLElementWithLightDOMTemplate: () => HTMLElementWithLightDOMTemplate,
  LongClickController: () => LongClickController,
  MaxLengthForDisplayedURLs: () => MaxLengthForDisplayedURLs,
  MaxLengthForDisplayedURLsInConsole: () => MaxLengthForDisplayedURLsInConsole,
  MessageDialog: () => MessageDialog,
  PromotionManager: () => PromotionManager,
  StyleValueDelimiters: () => StyleValueDelimiters,
  addPlatformClass: () => addPlatformClass,
  animateOn: () => animateOn,
  anotherProfilerActiveLabel: () => anotherProfilerActiveLabel,
  asyncFragmentLabel: () => asyncFragmentLabel,
  beautifyFunctionName: () => beautifyFunctionName,
  bindCheckbox: () => bindCheckbox,
  bindCheckboxImpl: () => bindCheckboxImpl,
  bindInput: () => bindInput,
  bindToAction: () => bindToAction,
  bindToSetting: () => bindToSetting,
  cloneCustomElement: () => cloneCustomElement,
  clonedRef: () => clonedRef,
  copyFileNameLabel: () => copyFileNameLabel,
  copyLinkAddressLabel: () => copyLinkAddressLabel,
  copyTextToClipboard: () => copyTextToClipboard,
  createFileSelectorElement: () => createFileSelectorElement,
  createIconLabel: () => createIconLabel,
  createInput: () => createInput,
  createLabel: () => createLabel,
  createOption: () => createOption,
  createRadioButton: () => createRadioButton,
  createReplacementString: () => createReplacementString,
  createSVGChild: () => createSVGChild,
  createSelect: () => createSelect,
  createShadowRootWithCoreStyles: () => createShadowRootWithCoreStyles,
  createSlider: () => createSlider,
  createTextButton: () => createTextButton,
  createTextChild: () => createTextChild,
  createTextChildren: () => createTextChildren,
  deepElementFromEvent: () => deepElementFromEvent,
  deepElementFromPoint: () => deepElementFromPoint,
  elementDragStart: () => elementDragStart,
  enclosingNodeOrSelfWithNodeName: () => enclosingNodeOrSelfWithNodeName,
  enclosingNodeOrSelfWithNodeNameInArray: () => enclosingNodeOrSelfWithNodeNameInArray,
  endBatchUpdate: () => endBatchUpdate,
  formatTimestamp: () => formatTimestamp,
  getDevToolsBoundingElement: () => getDevToolsBoundingElement,
  getValueModificationDirection: () => getValueModificationDirection,
  handleElementValueModifications: () => handleElementValueModifications,
  initializeUIUtils: () => initializeUIUtils,
  installComponentRootStyles: () => installComponentRootStyles,
  installDragHandle: () => installDragHandle,
  isBeingEdited: () => isBeingEdited,
  isEditing: () => isEditing,
  isElementValueModification: () => isElementValueModification,
  isScrolledToBottom: () => isScrolledToBottom,
  loadImage: () => loadImage,
  markBeingEdited: () => markBeingEdited,
  maybeCreateNewBadge: () => maybeCreateNewBadge,
  measurePreferredSize: () => measurePreferredSize,
  measureTextWidth: () => measureTextWidth,
  measuredScrollbarWidth: () => measuredScrollbarWidth,
  modifiedFloatNumber: () => modifiedFloatNumber,
  openLinkExternallyLabel: () => openLinkExternallyLabel,
  resetElementsBeingEditedForTest: () => resetElementsBeingEditedForTest,
  resetMeasuredScrollbarWidthForTest: () => resetMeasuredScrollbarWidthForTest,
  runCSSAnimationOnce: () => runCSSAnimationOnce,
  setTitle: () => setTitle,
  startBatchUpdate: () => startBatchUpdate,
  trimText: () => trimText,
  trimTextEnd: () => trimTextEnd,
  trimTextMiddle: () => trimTextMiddle
});

// ../../front_end/ui/legacy/Toolbar.ts
var Toolbar_exports = {};
__export(Toolbar_exports, {
  Toolbar: () => Toolbar,
  ToolbarButton: () => ToolbarButton,
  ToolbarCheckbox: () => ToolbarCheckbox,
  ToolbarComboBox: () => ToolbarComboBox,
  ToolbarFilter: () => ToolbarFilter,
  ToolbarInput: () => ToolbarInput,
  ToolbarInputElement: () => ToolbarInputElement,
  ToolbarItem: () => ToolbarItem,
  ToolbarItemLocation: () => ToolbarItemLocation,
  ToolbarMenuButton: () => ToolbarMenuButton,
  ToolbarSeparator: () => ToolbarSeparator,
  ToolbarSettingCheckbox: () => ToolbarSettingCheckbox,
  ToolbarSettingComboBox: () => ToolbarSettingComboBox,
  ToolbarSettingToggle: () => ToolbarSettingToggle,
  ToolbarText: () => ToolbarText,
  ToolbarToggle: () => ToolbarToggle,
  registerToolbarItem: () => registerToolbarItem
});
import * as Common14 from "../../core/common/common.js";
import * as i18n23 from "../../core/i18n/i18n.js";
import * as Platform15 from "../../core/platform/platform.js";
import * as Root8 from "../../core/root/root.js";
import * as Buttons6 from "../components/buttons/buttons.js";
import * as VisualLogging14 from "../visual_logging/visual_logging.js";
import { createIcon as createIcon5 } from "../kit/kit.js";
import { nothing as nothing8, render as render11 } from "../lit/lit.js";
import * as SettingUIRegistration from "../settings/settings.js";

// ../../front_end/ui/legacy/ContextMenu.ts
var ContextMenu_exports = {};
__export(ContextMenu_exports, {
  ContextMenu: () => ContextMenu,
  Item: () => Item,
  ItemLocation: () => ItemLocation,
  MenuButton: () => MenuButton,
  Section: () => Section,
  SubMenu: () => SubMenu,
  maybeRemoveItem: () => maybeRemoveItem,
  registerItem: () => registerItem,
  registerProvider: () => registerProvider
});
import * as Host8 from "../../core/host/host.js";
import * as Root7 from "../../core/root/root.js";
import * as Buttons5 from "../components/buttons/buttons.js";
import { html as html7, render as render9 } from "../lit/lit.js";
import * as VisualLogging10 from "../visual_logging/visual_logging.js";

// ../../front_end/ui/legacy/ShortcutRegistry.ts
var ShortcutRegistry_exports = {};
__export(ShortcutRegistry_exports, {
  DefaultShortcutSetting: () => DefaultShortcutSetting,
  ForwardedActions: () => ForwardedActions,
  ForwardedShortcut: () => ForwardedShortcut,
  KeyTimeout: () => KeyTimeout,
  ShortcutRegistry: () => ShortcutRegistry,
  ShortcutTreeNode: () => ShortcutTreeNode
});
import * as Common3 from "../../core/common/common.js";
import * as Host2 from "../../core/host/host.js";
import * as Platform4 from "../../core/platform/platform.js";
import * as VisualLogging from "../visual_logging/visual_logging.js";
import * as Settings2 from "../settings/settings.js";

// ../../front_end/ui/legacy/KeyboardShortcut.ts
var KeyboardShortcut_exports = {};
__export(KeyboardShortcut_exports, {
  KeyBindings: () => KeyBindings,
  KeyboardShortcut: () => KeyboardShortcut,
  Keys: () => Keys,
  Modifiers: () => Modifiers,
  Type: () => Type
});
import * as Host from "../../core/host/host.js";
var KeyboardShortcut = class _KeyboardShortcut {
  descriptors;
  action;
  type;
  keybindSets;
  constructor(descriptors, action6, type, keybindSets) {
    this.descriptors = descriptors;
    this.action = action6;
    this.type = type;
    this.keybindSets = keybindSets || /* @__PURE__ */ new Set();
  }
  title() {
    return this.descriptors.map((descriptor) => descriptor.name).join(" ");
  }
  isDefault() {
    return this.type === "DefaultShortcut" /* DEFAULT_SHORTCUT */ || this.type === "DisabledDefault" /* DISABLED_DEFAULT */ || this.type === "KeybindSetShortcut" /* KEYBIND_SET_SHORTCUT */ && this.keybindSets.has(DefaultShortcutSetting);
  }
  changeType(type) {
    return new _KeyboardShortcut(this.descriptors, this.action, type);
  }
  changeKeys(descriptors) {
    this.descriptors = descriptors;
    return this;
  }
  descriptorsMatch(descriptors) {
    if (descriptors.length !== this.descriptors.length) {
      return false;
    }
    return descriptors.every((descriptor, index) => descriptor.key === this.descriptors[index].key);
  }
  hasKeybindSet(keybindSet) {
    return !this.keybindSets || this.keybindSets.has(keybindSet);
  }
  equals(shortcut) {
    return this.descriptorsMatch(shortcut.descriptors) && this.type === shortcut.type && this.action === shortcut.action;
  }
  static createShortcutFromSettingObject(settingObject) {
    return new _KeyboardShortcut(settingObject.descriptors, settingObject.action, settingObject.type);
  }
  /**
   * Creates a number encoding keyCode in the lower 8 bits and modifiers mask in the higher 8 bits.
   * It is useful for matching pressed keys.
   */
  static makeKey(keyCode, modifiers) {
    if (typeof keyCode === "string") {
      keyCode = keyCode.charCodeAt(0) - (/^[a-z]/.test(keyCode) ? 32 : 0);
    }
    modifiers = modifiers || Modifiers.None.value;
    return _KeyboardShortcut.#makeKeyFromCodeAndModifiers(keyCode, modifiers);
  }
  static makeKeyFromEvent(keyboardEvent) {
    let modifiers = Modifiers.None.value;
    if (keyboardEvent.shiftKey) {
      modifiers |= Modifiers.Shift.value;
    }
    if (keyboardEvent.ctrlKey) {
      modifiers |= Modifiers.Ctrl.value;
    }
    if (keyboardEvent.altKey) {
      modifiers |= Modifiers.Alt.value;
    }
    if (keyboardEvent.metaKey) {
      modifiers |= Modifiers.Meta.value;
    }
    const keyCode = keyboardEvent.keyCode || keyboardEvent["__keyCode"];
    return _KeyboardShortcut.#makeKeyFromCodeAndModifiers(keyCode, modifiers);
  }
  // This checks if a "control equivalent" key is pressed. For non-mac platforms this means checking
  // if control is pressed but not meta. On mac, we instead check if meta is pressed but not control.
  static eventHasCtrlEquivalentKey(event) {
    return Host.Platform.isMac() ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
  }
  static eventHasEitherCtrlOrMeta(event) {
    return event.metaKey || event.ctrlKey;
  }
  static hasNoModifiers(event) {
    const keyboardEvent = event;
    return !keyboardEvent.ctrlKey && !keyboardEvent.shiftKey && !keyboardEvent.altKey && !keyboardEvent.metaKey;
  }
  static hasAtLeastOneModifier(event) {
    return _KeyboardShortcut.hasNoModifiers(event) === false;
  }
  static makeDescriptor(key, modifiers) {
    return {
      key: _KeyboardShortcut.makeKey(typeof key === "string" ? key : key.code, modifiers),
      name: _KeyboardShortcut.shortcutToString(key, modifiers)
    };
  }
  static makeDescriptorFromBindingShortcut(shortcut) {
    const [keyString, ...modifierStrings] = shortcut.split(/\+(?!$)/).reverse();
    let modifiers = 0;
    for (const modifierString of modifierStrings) {
      const modifier = Modifiers[modifierString].value;
      console.assert(
        typeof modifier !== "undefined",
        `Only one key other than modifier is allowed in shortcut <${shortcut}>`
      );
      modifiers |= modifier;
    }
    console.assert(keyString.length > 0, `Modifiers-only shortcuts are not allowed (encountered <${shortcut}>)`);
    const key = Keys[keyString] || KeyBindings[keyString];
    if (key && "shiftKey" in key && key.shiftKey) {
      modifiers |= Modifiers.Shift.value;
    }
    return _KeyboardShortcut.makeDescriptor(key ? key : keyString, modifiers);
  }
  static shortcutToString(key, modifiers) {
    if (typeof key !== "string" && _KeyboardShortcut.isModifier(key.code)) {
      return _KeyboardShortcut.#modifiersToString(modifiers);
    }
    return _KeyboardShortcut.#modifiersToString(modifiers) + _KeyboardShortcut.#keyName(key);
  }
  static #keyName(key) {
    if (typeof key === "string") {
      return key.toUpperCase();
    }
    if (typeof key.name === "string") {
      return key.name;
    }
    return key.name[Host.Platform.platform()] || key.name.other || "";
  }
  static #makeKeyFromCodeAndModifiers(keyCode, modifiers) {
    return keyCode & 255 | (modifiers || 0) << 8;
  }
  static keyCodeAndModifiersFromKey(key) {
    return { keyCode: key & 255, modifiers: key >> 8 };
  }
  static isModifier(key) {
    const { keyCode } = _KeyboardShortcut.keyCodeAndModifiersFromKey(key);
    return keyCode === Keys.Shift.code || keyCode === Keys.Ctrl.code || keyCode === Keys.Alt.code || keyCode === Keys.Meta.code;
  }
  static #modifiersToString(modifiers) {
    const isMac = Host.Platform.isMac();
    const m = Modifiers;
    const modifierNames = /* @__PURE__ */ new Map([
      [m.Ctrl, isMac ? "Ctrl\u2004" : "Ctrl\u200A+\u200A"],
      [m.Alt, isMac ? "\u2325\u2004" : "Alt\u200A+\u200A"],
      [m.Shift, isMac ? "\u21E7\u2004" : "Shift\u200A+\u200A"],
      [m.Meta, isMac ? "\u2318\u2004" : "Win\u200A+\u200A"]
    ]);
    return [m.Meta, m.Ctrl, m.Alt, m.Shift].map(mapModifiers).join("");
    function mapModifiers(m2) {
      return (modifiers || 0) & m2.value ? (
        /** @type {string} */
        modifierNames.get(m2)
      ) : "";
    }
  }
  static keyCodeToKey(keyCode) {
    return Object.values(Keys).find((key) => key.code === keyCode);
  }
  static modifierValueToModifier(modifierValue) {
    return Object.values(Modifiers).find((modifier) => modifier.value === modifierValue);
  }
};
var Modifiers = {
  None: { value: 0, name: "None" },
  Shift: { value: 1, name: "Shift" },
  Ctrl: { value: 2, name: "Ctrl" },
  Alt: { value: 4, name: "Alt" },
  Meta: { value: 8, name: "Meta" },
  CtrlOrMeta: {
    value: Host.Platform.isMac() ? 8 : 2,
    name: Host.Platform.isMac() ? "Meta" : "Ctrl"
  },
  ShiftOrOption: {
    value: Host.Platform.isMac() ? 4 : 1,
    name: Host.Platform.isMac() ? "Alt" : "Shift"
  }
};
var leftKey = {
  code: 37,
  name: "\u2190"
};
var upKey = {
  code: 38,
  name: "\u2191"
};
var rightKey = {
  code: 39,
  name: "\u2192"
};
var downKey = {
  code: 40,
  name: "\u2193"
};
var ctrlKey = {
  code: 17,
  name: "Ctrl"
};
var escKey = {
  code: 27,
  name: "Esc"
};
var spaceKey = {
  code: 32,
  name: "Space"
};
var plusKey = {
  code: 187,
  name: "+"
};
var backquoteKey = {
  code: 192,
  name: "`"
};
var quoteKey = {
  code: 222,
  name: "'"
};
var metaKey = {
  code: 91,
  name: "Meta"
};
var Keys = {
  Backspace: { code: 8, name: "\u21A4" },
  Tab: { code: 9, name: { mac: "\u21E5", other: "Tab" } },
  Enter: { code: 13, name: { mac: "\u21A9", other: "Enter" } },
  Shift: { code: 16, name: { mac: "\u21E7", other: "Shift" } },
  Ctrl: ctrlKey,
  Control: ctrlKey,
  Alt: { code: 18, name: "Alt" },
  Esc: escKey,
  Escape: escKey,
  Space: spaceKey,
  " ": spaceKey,
  PageUp: { code: 33, name: { mac: "\u21DE", other: "PageUp" } },
  // also NUM_NORTH_EAST
  PageDown: { code: 34, name: { mac: "\u21DF", other: "PageDown" } },
  // also NUM_SOUTH_EAST
  End: { code: 35, name: { mac: "\u2197", other: "End" } },
  // also NUM_SOUTH_WEST
  Home: { code: 36, name: { mac: "\u2196", other: "Home" } },
  // also NUM_NORTH_WEST
  Left: leftKey,
  // also NUM_WEST
  Up: upKey,
  // also NUM_NORTH
  Right: rightKey,
  // also NUM_EAST
  Down: downKey,
  // also NUM_SOUTH
  ArrowLeft: leftKey,
  ArrowUp: upKey,
  ArrowRight: rightKey,
  ArrowDown: downKey,
  Delete: { code: 46, name: "Del" },
  Zero: { code: 48, name: "0" },
  C: { code: 67, name: "C" },
  H: { code: 72, name: "H" },
  N: { code: 78, name: "N" },
  O: { code: 79, name: "O" },
  P: { code: 80, name: "P" },
  R: { code: 82, name: "R" },
  S: { code: 83, name: "S" },
  U: { code: 85, name: "U" },
  V: { code: 86, name: "V" },
  X: { code: 88, name: "X" },
  Meta: metaKey,
  F1: { code: 112, name: "F1" },
  F2: { code: 113, name: "F2" },
  F3: { code: 114, name: "F3" },
  F4: { code: 115, name: "F4" },
  F5: { code: 116, name: "F5" },
  F6: { code: 117, name: "F6" },
  F7: { code: 118, name: "F7" },
  F8: { code: 119, name: "F8" },
  F9: { code: 120, name: "F9" },
  F10: { code: 121, name: "F10" },
  F11: { code: 122, name: "F11" },
  F12: { code: 123, name: "F12" },
  Semicolon: { code: 186, name: ";" },
  NumpadPlus: { code: 107, name: "Numpad +" },
  NumpadMinus: { code: 109, name: "Numpad -" },
  Numpad0: { code: 96, name: "Numpad 0" },
  Plus: plusKey,
  Equal: plusKey,
  Comma: { code: 188, name: "," },
  Minus: { code: 189, name: "-" },
  Period: { code: 190, name: "." },
  Slash: { code: 191, name: "/" },
  QuestionMark: { code: 191, name: "?" },
  Apostrophe: backquoteKey,
  Tilde: { code: 192, name: "Tilde" },
  Backquote: backquoteKey,
  IntlBackslash: backquoteKey,
  LeftSquareBracket: { code: 219, name: "[" },
  RightSquareBracket: { code: 221, name: "]" },
  Backslash: { code: 220, name: "\\" },
  SingleQuote: quoteKey,
  Quote: quoteKey,
  // "default" command/ctrl key for platform, Command on Mac, Ctrl on other platforms
  CtrlOrMeta: Host.Platform.isMac() ? metaKey : ctrlKey
};
var Type = /* @__PURE__ */ ((Type4) => {
  Type4["USER_SHORTCUT"] = "UserShortcut";
  Type4["DEFAULT_SHORTCUT"] = "DefaultShortcut";
  Type4["DISABLED_DEFAULT"] = "DisabledDefault";
  Type4["UNSET_SHORTCUT"] = "UnsetShortcut";
  Type4["KEYBIND_SET_SHORTCUT"] = "KeybindSetShortcut";
  return Type4;
})(Type || {});
var KeyBindings = {};
(function() {
  for (const key in Keys) {
    const descriptor = Keys[key];
    if (typeof descriptor === "object" && descriptor["code"]) {
      const name = typeof descriptor["name"] === "string" ? descriptor["name"] : key;
      KeyBindings[name] = descriptor;
    }
  }
})();

// ../../front_end/ui/legacy/ShortcutRegistry.ts
var shortcutRegistryInstance;
var ShortcutRegistry = class _ShortcutRegistry {
  actionRegistry;
  actionToShortcut;
  keyMap;
  activePrefixKey;
  activePrefixTimeout;
  consumePrefix;
  devToolsDefaultShortcutActions;
  disabledDefaultShortcutsForAction;
  keybindSetSetting;
  userShortcutsSetting;
  constructor(actionRegistry) {
    this.actionRegistry = actionRegistry;
    this.actionToShortcut = new Platform4.MapUtilities.Multimap();
    this.keyMap = new ShortcutTreeNode(0, 0);
    this.activePrefixKey = null;
    this.activePrefixTimeout = null;
    this.consumePrefix = null;
    this.devToolsDefaultShortcutActions = /* @__PURE__ */ new Set();
    this.disabledDefaultShortcutsForAction = new Platform4.MapUtilities.Multimap();
    this.keybindSetSetting = Common3.Settings.Settings.instance().resolve(Settings2.MainSettings.activeKeybindSetSettingDescriptor);
    this.keybindSetSetting.addChangeListener((event) => {
      Host2.userMetrics.keybindSetSettingChanged(event.data);
      this.registerBindings();
    });
    this.userShortcutsSetting = Common3.Settings.Settings.instance().resolve(Settings2.MainSettings.userShortcutsSettingDescriptor);
    this.userShortcutsSetting.addChangeListener(this.registerBindings, this);
    this.registerBindings();
  }
  static instance(opts = { forceNew: null, actionRegistry: null }) {
    const { forceNew, actionRegistry } = opts;
    if (!shortcutRegistryInstance || forceNew) {
      if (!actionRegistry) {
        throw new Error("Missing actionRegistry for shortcutRegistry");
      }
      shortcutRegistryInstance = new _ShortcutRegistry(actionRegistry);
    }
    return shortcutRegistryInstance;
  }
  static removeInstance() {
    shortcutRegistryInstance = void 0;
  }
  applicableActions(key, handlers = {}) {
    let actions = [];
    const keyMap = this.activePrefixKey || this.keyMap;
    const keyNode = keyMap.getNode(key);
    if (keyNode) {
      actions = keyNode.actions();
    }
    const applicableActions = this.actionRegistry.applicableActions(actions, Context.instance());
    if (keyNode) {
      for (const actionId of Object.keys(handlers)) {
        if (keyNode.actions().indexOf(actionId) >= 0) {
          if (this.actionRegistry.hasAction(actionId)) {
            const action6 = this.actionRegistry.getAction(actionId);
            applicableActions.push(action6);
          }
        }
      }
    }
    return applicableActions;
  }
  shortcutsForAction(action6) {
    return [...this.actionToShortcut.get(action6)];
  }
  actionsForDescriptors(descriptors) {
    let keyMapNode = this.keyMap;
    for (const { key } of descriptors) {
      if (!keyMapNode) {
        return [];
      }
      keyMapNode = keyMapNode.getNode(key);
    }
    return keyMapNode ? keyMapNode.actions() : [];
  }
  globalShortcutKeys() {
    const keys = [];
    for (const node of this.keyMap.chords().values()) {
      const actions = node.actions();
      const applicableActions = this.actionRegistry.applicableActions(actions, Context.instance());
      if (applicableActions.length || node.hasChords()) {
        keys.push(node.key());
      }
    }
    return keys;
  }
  keysForAction(actionId) {
    const keys = [...this.actionToShortcut.get(actionId)].flatMap(
      (shortcut) => shortcut.descriptors.map((descriptor) => descriptor.key)
    );
    return keys;
  }
  shortcutTitleForAction(actionId) {
    for (const shortcut of this.actionToShortcut.get(actionId)) {
      return shortcut.title();
    }
    return void 0;
  }
  keyAndModifiersForAction(actionId) {
    for (const keys of this.keysForAction(actionId)) {
      const { keyCode, modifiers } = KeyboardShortcut.keyCodeAndModifiersFromKey(keys);
      const key = KeyboardShortcut.keyCodeToKey(keyCode);
      if (key) {
        return { key, modifier: KeyboardShortcut.modifierValueToModifier(modifiers) || Modifiers.None };
      }
    }
    return void 0;
  }
  // DevTools and Chrome modifier values do not match, see latter here: crsrc.org/c/ui/events/event_constants.h;l=24
  devToolsToChromeModifier(devToolsModifier) {
    return devToolsModifier.value * 2;
  }
  handleShortcut(event, handlers) {
    void this.handleKey(KeyboardShortcut.makeKeyFromEvent(event), event.key, event, handlers);
  }
  actionHasDefaultShortcut(actionId) {
    return this.devToolsDefaultShortcutActions.has(actionId);
  }
  getShortcutListener(handlers) {
    const shortcuts = Object.keys(handlers).flatMap((action6) => [...this.actionToShortcut.get(action6)]);
    const allowlistKeyMap = new ShortcutTreeNode(0, 0);
    shortcuts.forEach((shortcut) => {
      allowlistKeyMap.addKeyMapping(shortcut.descriptors.map((descriptor) => descriptor.key), shortcut.action);
    });
    return (event) => {
      const key = KeyboardShortcut.makeKeyFromEvent(event);
      const keyMap = this.activePrefixKey ? allowlistKeyMap.getNode(this.activePrefixKey.key()) : allowlistKeyMap;
      if (!keyMap) {
        return;
      }
      if (keyMap.getNode(key)) {
        this.handleShortcut(event, handlers);
      }
    };
  }
  addShortcutListener(element, handlers) {
    const listener = this.getShortcutListener(handlers);
    element.addEventListener("keydown", listener);
    return listener;
  }
  async handleKey(key, domKey, event, handlers) {
    const keyModifiers = key >> 8;
    const hasHandlersOrPrefixKey = Boolean(handlers) || Boolean(this.activePrefixKey);
    const keyMapNode = this.keyMap.getNode(key);
    const actions = this.applicableActions(key, handlers);
    const maybeHasActions = actions.length > 0 || keyMapNode?.hasChords();
    if (!hasHandlersOrPrefixKey && isPossiblyInputKey() || !maybeHasActions || KeyboardShortcut.isModifier(KeyboardShortcut.keyCodeAndModifiersFromKey(key).keyCode)) {
      return;
    }
    if (event) {
      event.consume(true);
    }
    const DIALOG_ALLOWED_ACTION_IDS = ["main.zoom-in", "main.zoom-out", "main.zoom-reset"];
    if (!hasHandlersOrPrefixKey && Dialog.hasInstance() && (actions.length !== 1 || !DIALOG_ALLOWED_ACTION_IDS.includes(actions[0].id()))) {
      return;
    }
    if (this.activePrefixTimeout) {
      clearTimeout(this.activePrefixTimeout);
      const handled = await maybeExecuteActionForKey.call(this, event);
      this.activePrefixKey = null;
      this.activePrefixTimeout = null;
      if (handled) {
        return;
      }
      if (this.consumePrefix) {
        await this.consumePrefix();
      }
    }
    if (keyMapNode?.hasChords()) {
      this.activePrefixKey = keyMapNode;
      this.consumePrefix = async () => {
        this.activePrefixKey = null;
        this.activePrefixTimeout = null;
        await maybeExecuteActionForKey.call(this, event);
      };
      this.activePrefixTimeout = window.setTimeout(this.consumePrefix, KeyTimeout);
    } else {
      await maybeExecuteActionForKey.call(this, event);
    }
    function isPossiblyInputKey() {
      if (!event || !isEditing() || /^F\d+|Control|Shift|Alt|Meta|Escape|Win|U\+001B$/.test(domKey)) {
        return false;
      }
      if (!keyModifiers) {
        return true;
      }
      const modifiers = Modifiers;
      if (Host2.Platform.isMac()) {
        if (KeyboardShortcut.makeKey("z", modifiers.Meta.value) === key) {
          return true;
        }
        if (KeyboardShortcut.makeKey("z", modifiers.Meta.value | modifiers.Shift.value) === key) {
          return true;
        }
      } else {
        if (KeyboardShortcut.makeKey("z", modifiers.Ctrl.value) === key) {
          return true;
        }
        if (KeyboardShortcut.makeKey("y", modifiers.Ctrl.value) === key) {
          return true;
        }
        if (!Host2.Platform.isWin() && KeyboardShortcut.makeKey("z", modifiers.Ctrl.value | modifiers.Shift.value) === key) {
          return true;
        }
      }
      if ((keyModifiers & (modifiers.Ctrl.value | modifiers.Alt.value)) === (modifiers.Ctrl.value | modifiers.Alt.value)) {
        return Host2.Platform.isWin();
      }
      return !hasModifier(modifiers.Ctrl.value) && !hasModifier(modifiers.Alt.value) && !hasModifier(modifiers.Meta.value);
    }
    function hasModifier(mod) {
      return Boolean(keyModifiers & mod);
    }
    async function maybeExecuteActionForKey(event2) {
      const actions2 = this.applicableActions(key, handlers);
      if (!actions2.length) {
        return false;
      }
      for (const action6 of actions2) {
        let handled;
        if (event2) {
          void VisualLogging.logKeyDown(null, event2, action6.id());
        }
        if (handlers?.[action6.id()]) {
          handled = await handlers[action6.id()]();
        }
        if (!handlers) {
          handled = await action6.execute(event2 ? { keyboardEvent: event2 } : void 0);
        }
        if (handled) {
          Host2.userMetrics.keyboardShortcutFired(action6.id());
          return true;
        }
      }
      return false;
    }
  }
  registerUserShortcut(shortcut) {
    for (const otherShortcut of this.disabledDefaultShortcutsForAction.get(shortcut.action)) {
      if (otherShortcut.descriptorsMatch(shortcut.descriptors) && otherShortcut.hasKeybindSet(this.keybindSetSetting.get())) {
        this.removeShortcut(otherShortcut);
        return;
      }
    }
    for (const otherShortcut of this.actionToShortcut.get(shortcut.action)) {
      if (otherShortcut.descriptorsMatch(shortcut.descriptors)) {
        return;
      }
    }
    this.addShortcutToSetting(shortcut);
  }
  removeShortcut(shortcut) {
    if (shortcut.type === "DefaultShortcut" /* DEFAULT_SHORTCUT */ || shortcut.type === "KeybindSetShortcut" /* KEYBIND_SET_SHORTCUT */) {
      this.addShortcutToSetting(shortcut.changeType("DisabledDefault" /* DISABLED_DEFAULT */));
    } else {
      this.removeShortcutFromSetting(shortcut);
    }
  }
  disabledDefaultsForAction(actionId) {
    return this.disabledDefaultShortcutsForAction.get(actionId);
  }
  addShortcutToSetting(shortcut) {
    const userShortcuts = this.userShortcutsSetting.get();
    userShortcuts.push(shortcut);
    this.userShortcutsSetting.set(userShortcuts);
  }
  removeShortcutFromSetting(shortcut) {
    const userShortcuts = this.userShortcutsSetting.get();
    const index = userShortcuts.findIndex(shortcut.equals, shortcut);
    if (index !== -1) {
      userShortcuts.splice(index, 1);
      this.userShortcutsSetting.set(userShortcuts);
    }
  }
  registerShortcut(shortcut) {
    this.actionToShortcut.set(shortcut.action, shortcut);
    this.keyMap.addKeyMapping(shortcut.descriptors.map((descriptor) => descriptor.key), shortcut.action);
  }
  registerBindings() {
    this.actionToShortcut.clear();
    this.keyMap.clear();
    const keybindSet = this.keybindSetSetting.get();
    this.disabledDefaultShortcutsForAction.clear();
    this.devToolsDefaultShortcutActions.clear();
    const forwardedKeys = [];
    const userShortcuts = this.userShortcutsSetting.get();
    for (const userShortcut of userShortcuts) {
      const shortcut = KeyboardShortcut.createShortcutFromSettingObject(userShortcut);
      if (shortcut.type === "DisabledDefault" /* DISABLED_DEFAULT */) {
        this.disabledDefaultShortcutsForAction.set(shortcut.action, shortcut);
      } else {
        if (ForwardedActions.has(shortcut.action)) {
          forwardedKeys.push(
            ...shortcut.descriptors.map((descriptor) => KeyboardShortcut.keyCodeAndModifiersFromKey(descriptor.key))
          );
        }
        this.registerShortcut(shortcut);
      }
    }
    for (const actionExtension of getRegisteredActionExtensions()) {
      const actionId = actionExtension.id();
      const bindings = actionExtension.bindings();
      for (let i = 0; bindings && i < bindings.length; ++i) {
        const keybindSets = bindings[i].keybindSets;
        if (!platformMatches(bindings[i].platform) || !keybindSetsMatch(keybindSets)) {
          continue;
        }
        const keys = bindings[i].shortcut.split(/\s+/);
        const shortcutDescriptors = keys.map(KeyboardShortcut.makeDescriptorFromBindingShortcut);
        if (shortcutDescriptors.length > 0) {
          if (this.isDisabledDefault(shortcutDescriptors, actionId)) {
            this.devToolsDefaultShortcutActions.add(actionId);
            continue;
          }
          if (ForwardedActions.has(actionId)) {
            forwardedKeys.push(
              ...shortcutDescriptors.map((shortcut) => KeyboardShortcut.keyCodeAndModifiersFromKey(shortcut.key))
            );
          }
          if (!keybindSets) {
            this.devToolsDefaultShortcutActions.add(actionId);
            this.registerShortcut(new KeyboardShortcut(shortcutDescriptors, actionId, "DefaultShortcut" /* DEFAULT_SHORTCUT */));
          } else {
            if (keybindSets.includes("devToolsDefault" /* DEVTOOLS_DEFAULT */)) {
              this.devToolsDefaultShortcutActions.add(actionId);
            }
            this.registerShortcut(
              new KeyboardShortcut(shortcutDescriptors, actionId, "KeybindSetShortcut" /* KEYBIND_SET_SHORTCUT */, new Set(keybindSets))
            );
          }
        }
      }
    }
    Host2.InspectorFrontendHost.InspectorFrontendHostInstance.setWhitelistedShortcuts(JSON.stringify(forwardedKeys));
    function platformMatches(platformsString) {
      if (!platformsString) {
        return true;
      }
      const platforms = platformsString.split(",");
      let isMatch = false;
      const currentPlatform = Host2.Platform.platform();
      for (let i = 0; !isMatch && i < platforms.length; ++i) {
        isMatch = platforms[i] === currentPlatform;
      }
      return isMatch;
    }
    function keybindSetsMatch(keybindSets) {
      if (!keybindSets) {
        return true;
      }
      return keybindSets.includes(keybindSet);
    }
  }
  isDisabledDefault(shortcutDescriptors, action6) {
    const disabledDefaults = this.disabledDefaultShortcutsForAction.get(action6);
    for (const disabledDefault of disabledDefaults) {
      if (disabledDefault.descriptorsMatch(shortcutDescriptors)) {
        return true;
      }
    }
    return false;
  }
};
var ShortcutTreeNode = class _ShortcutTreeNode {
  #key;
  #actions;
  #chords;
  depth;
  constructor(key, depth = 0) {
    this.#key = key;
    this.#actions = [];
    this.#chords = /* @__PURE__ */ new Map();
    this.depth = depth;
  }
  addAction(action6) {
    this.#actions.push(action6);
  }
  key() {
    return this.#key;
  }
  chords() {
    return this.#chords;
  }
  hasChords() {
    return this.#chords.size > 0;
  }
  addKeyMapping(keys, action6) {
    if (keys.length < this.depth) {
      return;
    }
    if (keys.length === this.depth) {
      this.addAction(action6);
    } else {
      const key = keys[this.depth];
      if (!this.#chords.has(key)) {
        this.#chords.set(key, new _ShortcutTreeNode(key, this.depth + 1));
      }
      this.#chords.get(key).addKeyMapping(keys, action6);
    }
  }
  getNode(key) {
    return this.#chords.get(key) || null;
  }
  actions() {
    return this.#actions;
  }
  clear() {
    this.#actions = [];
    this.#chords = /* @__PURE__ */ new Map();
  }
};
var ForwardedShortcut = class _ForwardedShortcut {
  static instance = new _ForwardedShortcut();
};
var ForwardedActions = /* @__PURE__ */ new Set([
  "main.toggle-dock",
  "debugger.toggle-breakpoints-active",
  "debugger.toggle-pause",
  "quick-open.show-command-menu",
  "console.toggle"
]);
var KeyTimeout = 1e3;
var DefaultShortcutSetting = "devToolsDefault";

// ../../front_end/ui/legacy/SoftContextMenu.ts
var SoftContextMenu_exports = {};
__export(SoftContextMenu_exports, {
  SoftContextMenu: () => SoftContextMenu
});
import * as i18n19 from "../../core/i18n/i18n.js";
import { createIcon as createIcon4 } from "../kit/kit.js";
import * as VisualLogging9 from "../visual_logging/visual_logging.js";
import { render as render8 } from "../lit/lit.js";

// ../../front_end/ui/legacy/InspectorView.ts
var InspectorView_exports = {};
__export(InspectorView_exports, {
  ActionDelegate: () => ActionDelegate,
  DEFAULT_VIEW: () => DEFAULT_VIEW3,
  DockMode: () => DockMode,
  DrawerOrientation: () => DrawerOrientation,
  ESCAPE_DRAWER_SUPPRESSION_WINDOW_MS: () => ESCAPE_DRAWER_SUPPRESSION_WINDOW_MS,
  InspectorView: () => InspectorView,
  InspectorViewTabDelegate: () => InspectorViewTabDelegate
});
import * as Common11 from "../../core/common/common.js";
import * as Host7 from "../../core/host/host.js";
import * as i18n17 from "../../core/i18n/i18n.js";
import * as Platform10 from "../../core/platform/platform.js";
import * as Root6 from "../../core/root/root.js";
import * as SDK from "../../core/sdk/sdk.js";
import * as Buttons4 from "../components/buttons/buttons.js";
import { createIcon as createIcon3 } from "../kit/kit.js";
import * as Lit3 from "../lit/lit.js";
import * as SettingsUI2 from "../settings/settings.js";
import * as VisualLogging8 from "../visual_logging/visual_logging.js";

// ../../front_end/ui/legacy/DockController.ts
var DockController_exports = {};
__export(DockController_exports, {
  CloseButtonProvider: () => CloseButtonProvider,
  DockController: () => DockController,
  DockState: () => DockState,
  Events: () => Events2,
  ToggleDockActionDelegate: () => ToggleDockActionDelegate
});
import * as Common4 from "../../core/common/common.js";
import * as Host3 from "../../core/host/host.js";
import * as i18n3 from "../../core/i18n/i18n.js";
import * as VisualLogging2 from "../visual_logging/visual_logging.js";
import * as SettingsUI from "../settings/settings.js";
var UIStrings2 = {
  /**
   * @description Tooltip text for the close DevTools button in the main toolbar.
   */
  close: "Close",
  /**
   * @description Announcement text for screen readers when DevTools is undocked.
   */
  devtoolsUndocked: "DevTools is undocked",
  /**
   * @description Announcement text for screen readers when DevTools is docked to a side of the browser window.
   * @example {bottom} PH1
   */
  devToolsDockedTo: "DevTools is docked to {PH1}"
};
var str_2 = i18n3.i18n.registerUIStrings("ui/legacy/DockController.ts", UIStrings2);
var i18nString2 = i18n3.i18n.getLocalizedString.bind(void 0, str_2);
var dockControllerInstance;
var DockController = class _DockController extends Common4.ObjectWrapper.ObjectWrapper {
  #canDock;
  closeButton;
  currentDockStateSetting;
  lastDockStateSetting;
  #dockSide = void 0;
  /**
   * Incremented for every dock side change, so that responses from the embedder
   * for superseded changes can be told apart from the response to the latest one.
   */
  #dockSideChangeId = 0;
  constructor(canDock) {
    super();
    this.#canDock = canDock;
    this.closeButton = new ToolbarButton(i18nString2(UIStrings2.close), "cross");
    this.closeButton.element.setAttribute("jslog", `${VisualLogging2.close().track({ click: true })}`);
    this.closeButton.element.classList.add("close-devtools");
    this.closeButton.addEventListener(
      ToolbarButton.Events.CLICK,
      Host3.InspectorFrontendHost.InspectorFrontendHostInstance.closeWindow.bind(
        Host3.InspectorFrontendHost.InspectorFrontendHostInstance
      )
    );
    this.currentDockStateSetting = Common4.Settings.Settings.instance().resolve(SettingsUI.MainSettings.currentDockStateSettingDescriptor);
    this.lastDockStateSetting = Common4.Settings.Settings.instance().createSetting("last-dock-state", "bottom" /* BOTTOM */);
    if (!canDock) {
      this.#dockSide = "undocked" /* UNDOCKED */;
      this.closeButton.setVisible(false);
      return;
    }
    if (states.indexOf(this.currentDockStateSetting.get()) === -1) {
      this.currentDockStateSetting.set("right" /* RIGHT */);
    }
    if (states.indexOf(this.lastDockStateSetting.get()) === -1) {
      this.lastDockStateSetting.set("bottom" /* BOTTOM */);
    }
    this.currentDockStateSetting.addChangeListener(this.dockSideChanged, this);
  }
  static instance(opts = { forceNew: null, canDock: false }) {
    const { forceNew, canDock } = opts;
    if (!dockControllerInstance || forceNew) {
      _DockController.removeInstance();
      dockControllerInstance = new _DockController(canDock);
    }
    return dockControllerInstance;
  }
  static removeInstance() {
    if (dockControllerInstance) {
      dockControllerInstance.#dispose();
    }
    dockControllerInstance = void 0;
  }
  /**
   * Removes the dock side class that this controller added to the body, and
   * stops this controller from reacting to setting changes.
   */
  #dispose() {
    if (this.#dockSide !== void 0) {
      document.body.classList.remove(this.#dockSide);
    }
    this.currentDockStateSetting.removeChangeListener(this.dockSideChanged, this);
  }
  initialize() {
    if (!this.#canDock) {
      return;
    }
    this.dockSideChanged();
  }
  dockSideChanged() {
    this.setDockSide(this.currentDockStateSetting.get());
  }
  dockSide() {
    return this.#dockSide;
  }
  /**
   * Whether the DevTools can be docked, used to determine if we show docking UI.
   * Set via `Root.Runtime.Runtime.queryParam('can_dock')`. See https://cs.chromium.org/can_dock+f:window
   *
   * Shouldn't be used as a heuristic for target connection state.
   */
  canDock() {
    return this.#canDock;
  }
  isVertical() {
    return this.#dockSide === "right" /* RIGHT */ || this.#dockSide === "left" /* LEFT */;
  }
  setDockSide(dockSide) {
    if (states.indexOf(dockSide) === -1) {
      dockSide = states[0];
    }
    if (this.#dockSide === dockSide) {
      return;
    }
    if (this.#dockSide !== void 0) {
      document.body.classList.remove(this.#dockSide);
    }
    document.body.classList.add(dockSide);
    if (this.#dockSide) {
      this.lastDockStateSetting.set(this.#dockSide);
    }
    const eventData = { from: this.#dockSide, to: dockSide };
    this.dispatchEventToListeners("BeforeDockSideChanged" /* BEFORE_DOCK_SIDE_CHANGED */, eventData);
    console.timeStamp("DockController.setIsDocked");
    this.#dockSide = dockSide;
    this.currentDockStateSetting.set(dockSide);
    const dockSideChangeId = ++this.#dockSideChangeId;
    Host3.InspectorFrontendHost.InspectorFrontendHostInstance.setIsDocked(
      dockSide !== "undocked" /* UNDOCKED */,
      this.setIsDockedResponse.bind(this, eventData, dockSideChangeId)
    );
    this.closeButton.setVisible(this.#dockSide !== "undocked" /* UNDOCKED */);
    this.dispatchEventToListeners("DockSideChanged" /* DOCK_SIDE_CHANGED */, eventData);
  }
  setIsDockedResponse(eventData, dockSideChangeId) {
    if (dockSideChangeId !== this.#dockSideChangeId) {
      return;
    }
    this.dispatchEventToListeners("AfterDockSideChanged" /* AFTER_DOCK_SIDE_CHANGED */, eventData);
    this.announceDockLocation();
  }
  toggleDockSide() {
    if (this.lastDockStateSetting.get() === this.currentDockStateSetting.get()) {
      const index = states.indexOf(this.currentDockStateSetting.get()) || 0;
      this.lastDockStateSetting.set(states[(index + 1) % states.length]);
    }
    this.setDockSide(this.lastDockStateSetting.get());
  }
  announceDockLocation() {
    if (this.#dockSide === "undocked" /* UNDOCKED */) {
      LiveAnnouncer.alert(i18nString2(UIStrings2.devtoolsUndocked));
    } else {
      LiveAnnouncer.alert(i18nString2(UIStrings2.devToolsDockedTo, { PH1: this.#dockSide || "" }));
    }
  }
};
var DockState = /* @__PURE__ */ ((DockState2) => {
  DockState2["BOTTOM"] = "bottom";
  DockState2["RIGHT"] = "right";
  DockState2["LEFT"] = "left";
  DockState2["UNDOCKED"] = "undocked";
  return DockState2;
})(DockState || {});
var states = ["right" /* RIGHT */, "bottom" /* BOTTOM */, "left" /* LEFT */, "undocked" /* UNDOCKED */];
var Events2 = /* @__PURE__ */ ((Events12) => {
  Events12["BEFORE_DOCK_SIDE_CHANGED"] = "BeforeDockSideChanged";
  Events12["DOCK_SIDE_CHANGED"] = "DockSideChanged";
  Events12["AFTER_DOCK_SIDE_CHANGED"] = "AfterDockSideChanged";
  return Events12;
})(Events2 || {});
var ToggleDockActionDelegate = class {
  handleAction(_context, _actionId) {
    DockController.instance().toggleDockSide();
    return true;
  }
};
var closeButtonProviderInstance;
var CloseButtonProvider = class _CloseButtonProvider {
  static instance(opts = { forceNew: null }) {
    const { forceNew } = opts;
    if (!closeButtonProviderInstance || forceNew) {
      closeButtonProviderInstance = new _CloseButtonProvider();
    }
    return closeButtonProviderInstance;
  }
  item() {
    return DockController.instance().closeButton;
  }
};

// ../../front_end/ui/legacy/Infobar.ts
var Infobar_exports = {};
__export(Infobar_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW,
  Infobar: () => Infobar,
  Type: () => Type2
});
import "../kit/kit.js";
import * as i18n5 from "../../core/i18n/i18n.js";
import * as Platform6 from "../../core/platform/platform.js";
import * as Buttons from "../components/buttons/buttons.js";
import { Directives as Directives2, html as html2, nothing as nothing2, render } from "../lit/lit.js";
import * as VisualLogging3 from "../visual_logging/visual_logging.js";

// gen/front_end/ui/legacy/infobar.css.js
var infobar_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */
@media (prefers-reduced-motion: no-preference) {
  :host {
    transition: all var(--sys-motion-duration-long2);
    transition-timing-function: var(--sys-motion-curve-spatial);
  }
}

@starting-style {
  :host {
    height: 0;
    opacity: 0%;
  }
}

.infobar {
  --summary-header-height: var(--sys-size-11);

  color: var(--sys-color-on-surface);
  background-color: var(--sys-color-cdt-base-container);
  display: flex;
  flex: auto;
  flex-direction: row;
  position: relative;
  padding: var(--sys-size-5) var(--sys-size-8);
  min-width: fit-content;
  min-height: calc(var(--summary-header-height) + var(--sys-size-5) * 2);

  .icon-container {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    height: var(--summary-header-height);
  }

  dt-close-button {
    margin-left: var(--sys-size-3);
  }
}

.infobar:focus {
  outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
  outline-offset: calc(-1 * var(--sys-size-2));
}

.infobar-warning {
  background-color: var(--sys-color-surface-yellow);
  color: var(--sys-color-on-surface-yellow);
}

.infobar-error {
  --override-infobar-error-background: var(--sys-color-surface-error);
  --override-infobar-error-text: var(--sys-color-on-surface-error);

  background-color: var(--override-infobar-error-background);
  color: var(--override-infobar-error-text);
}

.infobar-main-row {
  display: inline-flex;
  flex-direction: row;
  margin-right: auto;
}

.infobar-info-container {
  display: flex;
  row-gap: var(--sys-size-4);
  align-items: center;
  flex-grow: 1;
  flex-wrap: wrap;
}

.infobar-info-text {
  font: var(--sys-typescale-body3-regular);
  margin-right: var(--sys-size-8);
}

.infobar-details-row {
  display: flex;
  flex-direction: column;
  line-height: var(--sys-typescale-body3-5-line-height);

  + .infobar-details-row {
    padding-top: var(--sys-size-3);
  }
}

.infobar-selectable {
  user-select: text;
}

.infobar-button {
  color: var(--sys-color-token-subtle);
}

.info-icon {
  color: var(--sys-color-primary);
}

.warning-icon {
  color: var(--icon-warning);
}

.error-icon {
  color: var(--icon-error);
}

.issue-icon {
  color: var(--sys-color-primary);
}

.info-icon,
.warning-icon,
.error-icon,
.issue-icon {
  margin-right: var(--sys-size-8);
  width: var(--sys-size-8);
  height: var(--sys-size-8);
  flex-shrink: 0;
}

.infobar-info-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sys-size-5);
}

.devtools-link.text-button:hover,
.devtools-link.text-button:focus,
.devtools-link.text-button:active {
  background-color: transparent;
  box-shadow: none;
}

details {
  margin-right: auto;

  summary {
    display: flex;
    min-height: var(--summary-header-height);

    &:focus-visible {
      outline: var(--sys-color-state-focus-ring) auto var(--sys-size-1);
      outline-offset: var(--sys-size-3);
    }

    &::marker {
      content: '';
    }
  }

  devtools-icon[name="arrow-drop-down"] {
    align-self: center;
    transform: rotate(270deg);
  }

  &[open] {
    devtools-icon[name="arrow-drop-down"] {
      transform: rotate(0deg);
    }

    &::details-content {
      padding: var(--sys-size-4) 0 0 var(--sys-size-9);
    }

  }
}

/*# sourceURL=${import.meta.resolve("./infobar.css")} */`;

// ../../front_end/ui/legacy/Widget.ts
var Widget_exports = {};
__export(Widget_exports, {
  HBox: () => HBox,
  VBox: () => VBox,
  VBoxWithResizeCallback: () => VBoxWithResizeCallback,
  Widget: () => Widget,
  WidgetConfig: () => WidgetConfig,
  WidgetDirective: () => WidgetDirective,
  WidgetElement: () => WidgetElement,
  WidgetFocusRestorer: () => WidgetFocusRestorer,
  WrapperWidget: () => WrapperWidget,
  instantiateWidget: () => instantiateWidget,
  lookupUniverseForElement: () => lookupUniverseForElement,
  registerWidgetConfig: () => registerWidgetConfig,
  widget: () => widget,
  widgetConfig: () => widgetConfig,
  widgetConfigs: () => widgetConfigs,
  widgetRef: () => widgetRef
});
import "../dom_extension/dom_extension.js";
import * as Platform5 from "../../core/platform/platform.js";
import * as Lit from "../lit/lit.js";
import * as Geometry from "../geometry/geometry.js";

// ../../front_end/ui/legacy/DOMUtilities.ts
var DOMUtilities_exports = {};
__export(DOMUtilities_exports, {
  appendStyle: () => appendStyle,
  deepActiveElement: () => deepActiveElement,
  getEnclosingShadowRootForNode: () => getEnclosingShadowRootForNode,
  rangeOfWord: () => rangeOfWord
});
function deepActiveElement(doc) {
  let activeElement = doc.activeElement;
  while (activeElement?.shadowRoot?.activeElement) {
    activeElement = activeElement.shadowRoot.activeElement;
  }
  return activeElement;
}
function getEnclosingShadowRootForNode(node) {
  let parentNode = node.parentNodeOrShadowHost();
  while (parentNode) {
    if (parentNode instanceof ShadowRoot) {
      return parentNode;
    }
    parentNode = parentNode.parentNodeOrShadowHost();
  }
  return null;
}
function rangeOfWord(rootNode, offset, stopCharacters, stayWithinNode, direction) {
  let startNode;
  let startOffset = 0;
  let endNode;
  let endOffset = 0;
  if (!stayWithinNode) {
    stayWithinNode = rootNode;
  }
  if (!direction || direction === "backward" || direction === "both") {
    let node = rootNode;
    while (node) {
      if (node === stayWithinNode) {
        if (!startNode) {
          startNode = stayWithinNode;
        }
        break;
      }
      if (node.nodeType === Node.TEXT_NODE && node.nodeValue !== null) {
        const start = node === rootNode ? offset - 1 : node.nodeValue.length - 1;
        for (let i = start; i >= 0; --i) {
          if (stopCharacters.indexOf(node.nodeValue[i]) !== -1) {
            startNode = node;
            startOffset = i + 1;
            break;
          }
        }
      }
      if (startNode) {
        break;
      }
      node = node.traversePreviousNode(stayWithinNode);
    }
    if (!startNode) {
      startNode = stayWithinNode;
      startOffset = 0;
    }
  } else {
    startNode = rootNode;
    startOffset = offset;
  }
  if (!direction || direction === "forward" || direction === "both") {
    let node = rootNode;
    while (node) {
      if (node === stayWithinNode) {
        if (!endNode) {
          endNode = stayWithinNode;
        }
        break;
      }
      if (node.nodeType === Node.TEXT_NODE && node.nodeValue !== null) {
        const start = node === rootNode ? offset : 0;
        for (let i = start; i < node.nodeValue.length; ++i) {
          if (stopCharacters.indexOf(node.nodeValue[i]) !== -1) {
            endNode = node;
            endOffset = i;
            break;
          }
        }
      }
      if (endNode) {
        break;
      }
      node = node.traverseNextNode(stayWithinNode);
    }
    if (!endNode) {
      endNode = stayWithinNode;
      endOffset = stayWithinNode.nodeType === Node.TEXT_NODE ? stayWithinNode.nodeValue?.length || 0 : stayWithinNode.childNodes.length;
    }
  } else {
    endNode = rootNode;
    endOffset = offset;
  }
  if (!rootNode.ownerDocument) {
    throw new Error("No `ownerDocument` found for rootNode");
  }
  const result = rootNode.ownerDocument.createRange();
  result.setStart(startNode, startOffset);
  result.setEnd(endNode, endOffset);
  return result;
}
function appendStyle(node, ...styles) {
  for (const cssText of styles) {
    const style = (node.ownerDocument ?? document).createElement("style");
    style.textContent = cssText;
    node.appendChild(style);
  }
}

// ../../front_end/ui/legacy/UniverseRequestEvent.ts
var UniverseRequestEvent_exports = {};
__export(UniverseRequestEvent_exports, {
  UniverseRequestEvent: () => UniverseRequestEvent
});
var UniverseRequestEvent = class _UniverseRequestEvent extends Event {
  static eventName = "universerequest";
  /**
   * The `Universe` will be filled in by the `RootView` in the event handler.
   * Widget.ts dispatches a new UniverseRequestEvent, and retrieves the Universe from the event right after.
   */
  universe;
  constructor() {
    super(_UniverseRequestEvent.eventName, { bubbles: true, composed: true });
  }
};

// ../../front_end/ui/legacy/Widget.ts
var { html } = Lit;
function lookupUniverseForElement(element) {
  const event = new UniverseRequestEvent();
  element.dispatchEvent(event);
  return event.universe;
}
var originalAppendChild = Node.prototype.appendChild;
var originalInsertBefore = Node.prototype.insertBefore;
var originalRemoveChild = Node.prototype.removeChild;
var originalRemoveChildren = Node.prototype.removeChildren;
function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}
var WidgetConfig = class {
  constructor(widgetClass, widgetParams) {
    this.widgetClass = widgetClass;
    this.widgetParams = widgetParams;
  }
  widgetClass;
  widgetParams;
};
function widgetConfig(widgetClass, widgetParams) {
  return new WidgetConfig(widgetClass, widgetParams);
}
var currentUpdateQueue = null;
var currentlyProcessed = /* @__PURE__ */ new Set();
var inFlightUpdates = /* @__PURE__ */ new Set();
var nextUpdateQueue = /* @__PURE__ */ new Map();
var pendingAnimationFrames = /* @__PURE__ */ new WeakMap();
var pendingMainWindowFrame;
var overallUpdatePromise = null;
function resolveAnimationFrameWindow(widget2) {
  const widgetWindow = widget2.contentElement.window();
  if (!widgetWindow || widgetWindow === window || widgetWindow.closed || widgetWindow.document.visibilityState === "hidden") {
    return window;
  }
  return widgetWindow;
}
function fallbackToMainWindow(widgetWindow) {
  if (!pendingAnimationFrames.has(widgetWindow)) {
    return;
  }
  cancelAnimationFrameForWindow(widgetWindow);
  let movedUpdate = false;
  for (const update of nextUpdateQueue.values()) {
    if (update.frameWindow === widgetWindow) {
      update.frameWindow = window;
      movedUpdate = true;
    }
  }
  if (movedUpdate) {
    scheduleAnimationFrame(window);
  }
}
function scheduleAnimationFrame(widgetWindow) {
  if (widgetWindow === window) {
    if (!pendingMainWindowFrame) {
      let didRun = false;
      const cancel = window.cancelAnimationFrame.bind(window);
      const frameId = window.requestAnimationFrame(() => {
        didRun = true;
        pendingMainWindowFrame = void 0;
        runNextUpdate();
      });
      if (!didRun) {
        pendingMainWindowFrame = { frameId, cancel };
      }
    }
    return;
  }
  if (!pendingAnimationFrames.has(widgetWindow)) {
    let didRun = false;
    const onVisibilityChange = () => {
      if (widgetWindow.closed || widgetWindow.document.visibilityState === "hidden") {
        fallbackToMainWindow(widgetWindow);
      }
    };
    const onPageHide = () => {
      fallbackToMainWindow(widgetWindow);
    };
    const cleanup = () => {
      widgetWindow.document?.removeEventListener("visibilitychange", onVisibilityChange);
      widgetWindow.removeEventListener("pagehide", onPageHide);
    };
    const frameId = widgetWindow.requestAnimationFrame(() => {
      didRun = true;
      pendingAnimationFrames.delete(widgetWindow);
      cleanup();
      runNextUpdate();
    });
    if (!didRun) {
      widgetWindow.document.addEventListener("visibilitychange", onVisibilityChange);
      widgetWindow.addEventListener("pagehide", onPageHide);
      pendingAnimationFrames.set(widgetWindow, { frameId, cleanup });
    }
  }
}
function cancelAnimationFrameForWindow(widgetWindow) {
  if (widgetWindow === window) {
    if (pendingMainWindowFrame) {
      const { frameId, cancel } = pendingMainWindowFrame;
      pendingMainWindowFrame = void 0;
      cancel(frameId);
    }
    return;
  }
  const pendingFrame = pendingAnimationFrames.get(widgetWindow);
  if (pendingFrame !== void 0) {
    pendingAnimationFrames.delete(widgetWindow);
    pendingFrame.cleanup();
    if (!widgetWindow.closed) {
      widgetWindow.cancelAnimationFrame(pendingFrame.frameId);
    }
  }
}
function cancelUnusedAnimationFrame(widgetWindow) {
  if (![...nextUpdateQueue.values()].some((update) => update.frameWindow === widgetWindow)) {
    cancelAnimationFrameForWindow(widgetWindow);
  }
}
function scheduleWidgetUpdate(widget2, update) {
  const frameWindow = resolveAnimationFrameWindow(widget2);
  const previousFrameWindow = update.frameWindow;
  update.frameWindow = frameWindow;
  if (previousFrameWindow && previousFrameWindow !== frameWindow) {
    cancelUnusedAnimationFrame(previousFrameWindow);
  }
  scheduleAnimationFrame(frameWindow);
}
function enqueueIntoNextUpdateQueue(widget2) {
  const scheduledUpdate = nextUpdateQueue.get(widget2) ?? Promise.withResolvers();
  nextUpdateQueue.delete(widget2);
  nextUpdateQueue.set(widget2, scheduledUpdate);
  scheduleWidgetUpdate(widget2, scheduledUpdate);
  return scheduledUpdate.promise;
}
function enqueueWidgetUpdate(widget2) {
  if (currentUpdateQueue) {
    if (currentlyProcessed.has(widget2)) {
      return enqueueIntoNextUpdateQueue(widget2);
    }
    const scheduledUpdate = currentUpdateQueue.get(widget2) ?? Promise.withResolvers();
    currentUpdateQueue.delete(widget2);
    currentUpdateQueue.set(widget2, scheduledUpdate);
    return scheduledUpdate.promise;
  }
  return enqueueIntoNextUpdateQueue(widget2);
}
function cancelUpdate(widget2) {
  widget2.cancelUpdateController();
  if (currentUpdateQueue) {
    const scheduledUpdate2 = currentUpdateQueue.get(widget2);
    if (scheduledUpdate2) {
      scheduledUpdate2.resolve();
      currentUpdateQueue.delete(widget2);
    }
  }
  const scheduledUpdate = nextUpdateQueue.get(widget2);
  if (scheduledUpdate) {
    scheduledUpdate.resolve();
    nextUpdateQueue.delete(widget2);
    if (scheduledUpdate.frameWindow) {
      cancelUnusedAnimationFrame(scheduledUpdate.frameWindow);
    }
  }
  resolveOverallUpdatePromise();
}
function resolveOverallUpdatePromise() {
  if (currentlyProcessed.size === 0 && (!currentUpdateQueue || currentUpdateQueue.size === 0) && nextUpdateQueue.size === 0 && overallUpdatePromise) {
    overallUpdatePromise.resolve();
    overallUpdatePromise = null;
  }
}
async function runWidgetUpdate(widget2, resolve) {
  try {
    const controller = new AbortController();
    widget2.addUpdateController(controller);
    await widget2.performUpdate(controller.signal);
  } catch (e) {
    if (e.name !== "AbortError") {
      console.error(`${widget2.constructor.name}.performUpdate failed: `, e);
    }
  } finally {
    currentlyProcessed.delete(widget2);
    const nextUpdate = nextUpdateQueue.get(widget2);
    if (nextUpdate) {
      void nextUpdate.promise.then(resolve);
      scheduleWidgetUpdate(widget2, nextUpdate);
    } else {
      resolve();
    }
    resolveOverallUpdatePromise();
  }
}
function runNextUpdate() {
  if (!currentUpdateQueue) {
    currentUpdateQueue = nextUpdateQueue;
    nextUpdateQueue = /* @__PURE__ */ new Map();
    for (const update of currentUpdateQueue.values()) {
      if (update.frameWindow) {
        cancelAnimationFrameForWindow(update.frameWindow);
      }
    }
  }
  for (const [widget2, update] of currentUpdateQueue) {
    if (currentlyProcessed.has(widget2)) {
      const scheduledUpdate = nextUpdateQueue.get(widget2);
      if (!scheduledUpdate) {
        update.frameWindow = void 0;
        nextUpdateQueue.set(widget2, update);
      } else {
        void scheduledUpdate.promise.then(update.resolve);
      }
      continue;
    }
    const { resolve } = update;
    currentlyProcessed.add(widget2);
    const updateTask = runWidgetUpdate(widget2, resolve).finally(() => {
      inFlightUpdates.delete(updateTask);
    });
    inFlightUpdates.add(updateTask);
  }
  currentUpdateQueue.clear();
  queueMicrotask(() => {
    if (currentUpdateQueue && currentUpdateQueue.size > 0) {
      runNextUpdate();
    } else {
      currentUpdateQueue = null;
      resolveOverallUpdatePromise();
    }
  });
}
var widgetConfigs = /* @__PURE__ */ new WeakMap();
function registerWidgetConfig(element, config) {
  if (!widgetConfigs.has(element)) {
    setUpLifecycleTracking(element);
  }
  widgetConfigs.set(element, config);
  const widget2 = Widget.get(element);
  if (element.isConnected && widget2 && !widget2.parentWidget()) {
    connectWidget(element);
  }
}
function instantiateWidget(element, widgetConfig2) {
  if (!widgetConfig2.widgetClass) {
    throw new Error("No widgetClass defined");
  }
  let newWidget;
  if (Widget.isPrototypeOf(widgetConfig2.widgetClass)) {
    const ctor = widgetConfig2.widgetClass;
    const depsCtors = ctor.INJECT;
    if (depsCtors && depsCtors.length > 0) {
      const universe = lookupUniverseForElement(element);
      if (!universe) {
        throw new Error(`No Universe found for widget ${ctor.name} requesting dependencies via INJECT.`);
      }
      const deps = depsCtors.map((depCtor) => universe.get(depCtor));
      newWidget = new ctor(element, deps);
    } else {
      newWidget = new ctor(element);
    }
  } else {
    const factory = widgetConfig2.widgetClass;
    const universe = lookupUniverseForElement(element);
    newWidget = factory(element, universe);
  }
  if (widgetConfig2.widgetParams) {
    Object.assign(newWidget, widgetConfig2.widgetParams);
  }
  newWidget.requestUpdate();
  return newWidget;
}
var trackerDetachingWidgets = /* @__PURE__ */ new WeakSet();
function detachWidgetWithoutRemovingElementFromDOM(widget2) {
  trackerDetachingWidgets.add(widget2);
  try {
    widget2.detach();
  } finally {
    trackerDetachingWidgets.delete(widget2);
  }
}
function connectWidget(element) {
  let widget2 = Widget.get(element);
  if (!widget2) {
    const config = widgetConfigs.get(element);
    if (!config) {
      throw new Error("No widgetConfig defined");
    }
    widget2 = instantiateWidget(element, config);
  }
  const parent = element.parentNode instanceof DocumentFragment ? element.parentNode : element.parentElementOrShadowHost();
  if (!parent) {
    widget2.markAsRoot();
  } else if (!(parent instanceof WidgetElement && parent.controlsChildWidget(element))) {
    widget2.show(
      parent,
      void 0,
      /* suppressOrphanWidgetError= */
      true
    );
  }
}
function setUpLifecycleTracking(element) {
  let tracker;
  if (element instanceof WidgetElement) {
    tracker = element;
  } else {
    tracker = document.createElement("devtools-widget");
    tracker.style.display = "none";
    element.prepend(tracker);
  }
  tracker.onDisconnect = () => {
    if (element.parentElement instanceof WidgetElement && element.parentElement.controlsChildWidget(element)) {
      return;
    }
    const widget2 = Widget.get(element);
    if (widget2) {
      detachWidgetWithoutRemovingElementFromDOM(widget2);
    }
  };
  tracker.onConnect = () => {
    connectWidget(element);
  };
}
var WidgetElement = class extends HTMLElement {
  onDisconnect;
  onConnect;
  #disconnectTimeout;
  getWidget() {
    return Widget.get(this);
  }
  controlsChildWidget(_child) {
    return false;
  }
  resizerElement() {
    return this;
  }
  connectedCallback() {
    if (this.#disconnectTimeout) {
      clearTimeout(this.#disconnectTimeout);
      this.#disconnectTimeout = void 0;
    }
    if (this.onConnect) {
      this.onConnect();
      return;
    }
  }
  disconnectedCallback() {
    if (this.onDisconnect) {
      this.#disconnectTimeout = setTimeout(() => {
        this.onDisconnect?.();
      }, 0);
      return;
    }
  }
  appendChild(child) {
    if (child instanceof HTMLElement) {
      const widget2 = Widget.get(child);
      if (widget2) {
        if (this.controlsChildWidget(child)) {
          return originalAppendChild.call(this, child);
        }
        widget2.show(
          this,
          void 0,
          /* suppressOrphanWidgetError= */
          true
        );
        return child;
      }
    }
    return super.appendChild(child);
  }
  insertBefore(child, referenceChild) {
    if (child instanceof HTMLElement) {
      const widget2 = Widget.get(child);
      if (widget2) {
        if (this.controlsChildWidget(child)) {
          return originalInsertBefore.call(this, child, referenceChild);
        }
        widget2.show(
          this,
          referenceChild,
          /* suppressOrphanWidgetError= */
          true
        );
        return child;
      }
    }
    return super.insertBefore(child, referenceChild);
  }
  removeChild(child) {
    const childWidget = Widget.get(child);
    if (childWidget) {
      childWidget.detach(
        /* overrideHideOnDetach= */
        true
      );
      return child;
    }
    return super.removeChild(child);
  }
  removeChildren() {
    for (const child of this.children) {
      const childWidget = Widget.get(child);
      if (childWidget) {
        childWidget.detach(
          /* overrideHideOnDetach= */
          true
        );
      }
    }
    super.removeChildren();
  }
  cloneNode(deep) {
    const clone = cloneCustomElement(this, deep);
    const config = widgetConfigs.get(this);
    if (config) {
      registerWidgetConfig(clone, config);
    }
    return clone;
  }
  focus() {
    const widget2 = Widget.get(this);
    if (widget2) {
      widget2.focus();
    }
  }
};
customElements.define("devtools-widget", WidgetElement);
var WidgetDirective = class extends Lit.Directive.Directive {
  #partType;
  #lastWidgetClass;
  #lastKey;
  constructor(partInfo) {
    super(partInfo);
    this.#partType = partInfo.type;
    if (this.#partType !== Lit.Directive.PartType.CHILD && this.#partType !== Lit.Directive.PartType.ELEMENT) {
      throw new Error("Widget directive must be used as a child or element directive.");
    }
  }
  update(part, [widgetClass, widgetParams]) {
    if (this.#partType === Lit.Directive.PartType.ELEMENT) {
      const element = part.element;
      const config = widgetConfig(widgetClass, widgetParams);
      const oldConfig = widgetConfigs.get(element);
      const widget2 = Widget.get(element);
      if (widget2 && config.widgetParams) {
        let needsUpdate = false;
        for (const key in config.widgetParams) {
          if (Object.prototype.hasOwnProperty.call(config.widgetParams, key) && config.widgetParams[key] !== oldConfig?.widgetParams?.[key]) {
            widget2[key] = config.widgetParams[key];
            needsUpdate = true;
          }
        }
        if (needsUpdate) {
          widget2.requestUpdate();
        }
      }
      registerWidgetConfig(element, config);
      return Lit.nothing;
    }
    return this.render(widgetClass, widgetParams);
  }
  render(widgetClass, widgetParams) {
    if (this.#partType === Lit.Directive.PartType.ELEMENT) {
      return Lit.nothing;
    }
    if (this.#lastWidgetClass !== widgetClass) {
      this.#lastWidgetClass = widgetClass;
      this.#lastKey = Widget.isPrototypeOf(widgetClass) ? widgetClass : widgetClass.toString();
    }
    return Lit.Directives.repeat(
      [widgetClass],
      () => this.#lastKey,
      () => html`<devtools-widget ${widget(widgetClass, widgetParams)}></devtools-widget>`
    );
  }
};
var widget = Lit.Directive.directive(WidgetDirective);
function widgetRef(type, callback) {
  return Lit.Directives.ref((e) => {
    if (!(e instanceof HTMLElement)) {
      return;
    }
    const widget2 = Widget.getOrCreateWidget(e);
    if (!(widget2 instanceof type)) {
      throw new Error(`Expected an element with a widget of type ${type.name} but got ${e?.constructor?.name}`);
    }
    callback(widget2);
  });
}
var widgetCounterMap = /* @__PURE__ */ new WeakMap();
var widgetMap = /* @__PURE__ */ new WeakMap();
function incrementWidgetCounter(parentElement, childElement) {
  const count = (widgetCounterMap.get(childElement) || 0) + (Widget.get(childElement) ? 1 : 0);
  for (let el = parentElement; el; el = el.parentElementOrShadowHost()) {
    widgetCounterMap.set(el, (widgetCounterMap.get(el) || 0) + count);
  }
}
function decrementWidgetCounter(parentElement, childElement) {
  const count = (widgetCounterMap.get(childElement) || 0) + (Widget.get(childElement) ? 1 : 0);
  for (let el = parentElement; el; el = el.parentElementOrShadowHost()) {
    const elCounter = widgetCounterMap.get(el);
    if (elCounter) {
      widgetCounterMap.set(el, elCounter - count);
    }
  }
}
var UPDATE_COMPLETE = Promise.resolve();
var Widget = class _Widget {
  element;
  #contentElement;
  #shadowRoot;
  #visible = false;
  #isRoot = false;
  #isShowing = false;
  #children = [];
  #hideOnDetach = false;
  #notificationDepth = 0;
  #invalidationsSuspended = 0;
  #parentWidget = null;
  #cachedConstraints;
  #constraints;
  #invalidationsRequested;
  #externallyManaged;
  #updateComplete = UPDATE_COMPLETE;
  #updateController;
  #updateState = "NORMAL" /* NORMAL */;
  #mountDisposables;
  constructor(elementOrOptions, options) {
    if (elementOrOptions instanceof HTMLElement) {
      this.element = elementOrOptions;
    } else {
      this.element = document.createElement("div");
      if (elementOrOptions !== void 0) {
        options = elementOrOptions;
      }
    }
    this.#shadowRoot = this.element.shadowRoot;
    if (options?.useShadowDom && !this.#shadowRoot) {
      this.#shadowRoot = createShadowRootWithCoreStyles(this.element, {
        delegatesFocus: options?.delegatesFocus
      });
      if (options.useShadowDom === "pure") {
        this.#contentElement = this.#shadowRoot;
      } else {
        this.element.classList.add("vbox");
        this.element.classList.add("flex-auto");
        const div = document.createElement("div");
        this.#shadowRoot.appendChild(div);
        this.#contentElement = div;
      }
    } else {
      this.#contentElement = this.element;
    }
    const legacyOptions = options;
    if (legacyOptions?.classes) {
      this.element.classList.add(...legacyOptions.classes);
    }
    if (legacyOptions?.jslog) {
      this.element.setAttribute("jslog", legacyOptions.jslog);
    }
    if (this.contentElement instanceof HTMLElement) {
      this.contentElement.classList.add("widget");
    } else if (options?.useShadowDom === "pure") {
      this.element.classList.add("widget");
    }
    widgetMap.set(this.element, this);
  }
  /**
   * An array of dependency constructors that this widget class expects to receive as an array
   * in the second positional argument to its constructor during `instantiateWidget`:
   * `constructor(element: HTMLElement, deps: WidgetDependencies<typeof MyWidget>)`
   *
   * Override this static field in sub-classes to specify dependency constructors to be retrieved from `Universe`.
   */
  static INJECT = [];
  /**
   * Returns the {@link Widget} whose element is the given `node`, or `undefined`
   * if the `node` is not an element for a widget.
   *
   * @param node a DOM node.
   * @returns the {@link Widget} that is attached to the `node` or `undefined`.
   */
  static get(node) {
    return widgetMap.get(node);
  }
  static get allUpdatesComplete() {
    if (nextUpdateQueue.size === 0 && !currentUpdateQueue && currentlyProcessed.size === 0) {
      return Promise.resolve();
    }
    if (!overallUpdatePromise) {
      overallUpdatePromise = Promise.withResolvers();
    }
    return overallUpdatePromise.promise;
  }
  static async flushPendingUpdatesForTesting() {
    for (let i = 0; i < 20; i++) {
      while (inFlightUpdates.size > 0) {
        await Promise.all([...inFlightUpdates]);
      }
      if (currentUpdateQueue) {
        await new Promise((resolve) => queueMicrotask(resolve));
      }
      if (nextUpdateQueue.size === 0 && !currentUpdateQueue && currentlyProcessed.size === 0) {
        return;
      }
      if (nextUpdateQueue.size > 0 && !currentUpdateQueue) {
        cancelAnimationFrameForWindow(window);
        runNextUpdate();
      }
    }
  }
  static getOrCreateWidget(element) {
    const widget2 = _Widget.get(element);
    if (widget2) {
      return widget2;
    }
    let config = widgetConfigs.get(element);
    if (!config) {
      config = widgetConfig((element2) => new _Widget(element2));
    }
    return instantiateWidget(element, config);
  }
  get contentElement() {
    return this.#contentElement;
  }
  set contentElement(contentElement) {
    this.#contentElement = contentElement;
  }
  dispatchDOMEvent(event) {
    this.element.dispatchEvent(event);
  }
  markAsRoot() {
    assert(!this.element.parentElement, "Attempt to mark as root attached node");
    this.#isRoot = true;
  }
  parentWidget() {
    return this.#parentWidget;
  }
  children() {
    return this.#children;
  }
  childWasDetached(_widget) {
  }
  /**
   * Returns whether this widget is currently showing (attached and visible).
   */
  isShowing() {
    return this.#isShowing;
  }
  /**
   * Returns whether this widget is currently hidden (not showing).
   */
  isHidden() {
    return !this.#isShowing;
  }
  shouldHideOnDetach() {
    if (!this.element.parentElement) {
      return false;
    }
    if (this.#hideOnDetach || trackerDetachingWidgets.has(this)) {
      return true;
    }
    for (const child of this.#children) {
      if (child.shouldHideOnDetach()) {
        return true;
      }
    }
    return false;
  }
  setHideOnDetach() {
    this.#hideOnDetach = true;
  }
  inNotification() {
    return Boolean(this.#notificationDepth) || Boolean(this.#parentWidget?.inNotification());
  }
  parentIsShowing() {
    if (this.#isRoot) {
      return true;
    }
    return this.#parentWidget?.isShowing() ?? false;
  }
  callOnVisibleChildren(method) {
    const copy = this.#children.slice();
    for (let i = 0; i < copy.length; ++i) {
      if (copy[i].#parentWidget === this && copy[i].#visible) {
        method.call(copy[i]);
      }
    }
  }
  processWillShow() {
    this.callOnVisibleChildren(this.processWillShow);
    this.#isShowing = true;
  }
  processWasShown() {
    if (this.inNotification()) {
      return;
    }
    this.restoreScrollPositions();
    this.notify(this.wasShown);
    this.callOnVisibleChildren(this.processWasShown);
  }
  processWillHide() {
    if (this.inNotification()) {
      return;
    }
    this.storeScrollPositions();
    this.callOnVisibleChildren(this.processWillHide);
    this.notify(this.willHide);
    this.#isShowing = false;
  }
  #deferOnVisibleChildren(stack, method) {
    const copy = this.#children.slice();
    for (let i = copy.length - 1; i >= 0; --i) {
      const child = copy[i];
      stack.defer(() => {
        if (child.#parentWidget === this && child.#visible) {
          method.call(child);
        }
      });
    }
  }
  processWasHidden() {
    if (this.#children.length === 0 && !this.#mountDisposables) {
      this.notify(this.wasHidden);
      return;
    }
    using stack = new DisposableStack();
    stack.defer(() => this.#disposeMountDisposables());
    stack.defer(() => this.notify(this.wasHidden));
    this.#deferOnVisibleChildren(stack, this.processWasHidden);
  }
  /**
   * Registers a mount/visibility-scoped disposable that is automatically disposed
   * when `wasHidden()` or `detach()` runs.
   *
   * Must only be called while the widget is showing (e.g. inside `wasShown()`).
   */
  registerMountDisposable(disposable) {
    if (!this.isShowing()) {
      throw new Error(
        "registerMountDisposable() must only be called while the widget is showing (e.g. in wasShown())."
      );
    }
    this.#mountDisposables ??= new DisposableStack();
    return this.#mountDisposables.use(disposable);
  }
  /**
   * Registers a mount/visibility-scoped cleanup callback that is automatically
   * invoked when `wasHidden()` or `detach()` runs.
   *
   * Must only be called while the widget is showing (e.g. inside `wasShown()`).
   */
  registerMountDeferred(onDispose) {
    if (!this.isShowing()) {
      throw new Error("registerMountDeferred() must only be called while the widget is showing (e.g. in wasShown()).");
    }
    this.#mountDisposables ??= new DisposableStack();
    this.#mountDisposables.defer(onDispose);
  }
  #disposeMountDisposables() {
    const stack = this.#mountDisposables;
    if (!stack) {
      return;
    }
    this.#mountDisposables = void 0;
    stack.dispose();
  }
  #disposeMountDisposablesTree() {
    if (this.#children.length === 0) {
      this.#disposeMountDisposables();
      return;
    }
    using stack = new DisposableStack();
    stack.defer(() => this.#disposeMountDisposables());
    this.#deferOnVisibleChildren(stack, this.#disposeMountDisposablesTree);
  }
  processOnResize() {
    if (this.inNotification()) {
      return;
    }
    if (this.isHidden()) {
      return;
    }
    this.notify(this.onResize);
    this.callOnVisibleChildren(this.processOnResize);
  }
  notify(notification) {
    ++this.#notificationDepth;
    try {
      notification.call(this);
    } finally {
      --this.#notificationDepth;
    }
  }
  wasShown() {
  }
  willHide() {
  }
  wasHidden() {
  }
  onResize() {
  }
  onLayout() {
  }
  onDetach() {
  }
  async ownerViewDisposed() {
  }
  show(parentElement, insertBefore, suppressOrphanWidgetError = false) {
    assert(parentElement, "Attempt to attach widget with no parent element");
    if (!this.#isRoot) {
      let currentParent = parentElement;
      let currentWidget = void 0;
      while (!currentWidget) {
        if (!currentParent) {
          if (suppressOrphanWidgetError) {
            this.#isRoot = true;
            this.show(parentElement, insertBefore);
            return;
          }
          throw new Error("Attempt to attach widget to orphan node");
        }
        currentWidget = widgetMap.get(currentParent);
        currentParent = currentParent.parentElementOrShadowHost();
      }
      this.attach(currentWidget);
    }
    this.#showWidget(parentElement, insertBefore);
  }
  attach(parentWidget) {
    if (parentWidget === this.#parentWidget) {
      return;
    }
    if (this.#parentWidget) {
      this.detach();
    }
    this.#parentWidget = parentWidget;
    this.#parentWidget.#children.push(this);
    this.#isRoot = false;
  }
  showWidget() {
    if (this.#visible) {
      return;
    }
    if (!this.element.parentElement) {
      throw new Error("Attempt to show widget that is not hidden using hideWidget().");
    }
    this.#showWidget(this.element.parentElement, this.element.nextSibling);
  }
  #showWidget(parentElement, insertBefore) {
    let currentParent = parentElement;
    while (currentParent && !_Widget.get(currentParent)) {
      currentParent = currentParent.parentElementOrShadowHost();
    }
    if (this.#isRoot) {
      assert(!currentParent, "Attempt to show root widget under another widget");
    } else {
      assert(
        currentParent && widgetMap.get(currentParent) === this.#parentWidget,
        "Attempt to show under node belonging to alien widget"
      );
    }
    const wasVisible = this.#visible;
    if (wasVisible && this.element.parentNode === parentElement) {
      return;
    }
    this.#visible = true;
    this.element.classList.remove("hidden");
    if (this.element.parentNode !== parentElement) {
      if (!this.#externallyManaged) {
        incrementWidgetCounter(parentElement, this.element);
      }
      if (insertBefore) {
        originalInsertBefore.call(parentElement, this.element, insertBefore);
      } else {
        originalAppendChild.call(parentElement, this.element);
      }
    }
    const focusedElementsCount = this.#parentWidget?.getDefaultFocusedElements?.()?.length ?? 0;
    if (this.element.hasAttribute("autofocus") && focusedElementsCount > 1) {
      this.element.removeAttribute("autofocus");
    }
    if (!wasVisible && this.parentIsShowing()) {
      this.processWillShow();
      this.processWasShown();
    }
    if (this.#parentWidget && this.hasNonZeroConstraints()) {
      this.#parentWidget.invalidateConstraints();
    } else {
      this.processOnResize();
    }
  }
  hideWidget() {
    if (!this.#visible) {
      return;
    }
    this.#hideWidget(false);
  }
  #hideWidget(removeFromDOM) {
    this.#visible = false;
    const { parentElement } = this.element;
    const wasParentShowing = this.parentIsShowing();
    let didProcessWasHidden = false;
    {
      using stack = wasParentShowing ? new DisposableStack() : null;
      stack?.defer(() => {
        if (!didProcessWasHidden) {
          this.#disposeMountDisposablesTree();
        }
      });
      if (wasParentShowing) {
        this.processWillHide();
      }
      if (removeFromDOM) {
        if (parentElement) {
          decrementWidgetCounter(parentElement, this.element);
          originalRemoveChild.call(parentElement, this.element);
        }
        this.onDetach();
      } else {
        this.element.classList.add("hidden");
      }
      if (this.parentIsShowing()) {
        didProcessWasHidden = true;
        this.processWasHidden();
      }
    }
    if (this.#parentWidget && this.hasNonZeroConstraints()) {
      this.#parentWidget.invalidateConstraints();
    }
  }
  detach(overrideHideOnDetach) {
    if (!this.#parentWidget && !this.#isRoot) {
      if (overrideHideOnDetach && this.element.parentElement) {
        decrementWidgetCounter(this.element.parentElement, this.element);
        originalRemoveChild.call(this.element.parentElement, this.element);
      }
      return;
    }
    cancelUpdate(this);
    const keepInDOM = Boolean(this.element.parentElement) && trackerDetachingWidgets.has(this);
    const removeFromDOM = Boolean(overrideHideOnDetach) || !keepInDOM && !this.shouldHideOnDetach();
    if (this.#visible) {
      this.#hideWidget(removeFromDOM);
    } else if (removeFromDOM) {
      const { parentElement } = this.element;
      if (parentElement) {
        decrementWidgetCounter(parentElement, this.element);
        originalRemoveChild.call(parentElement, this.element);
      }
    }
    if (this.#parentWidget) {
      const childIndex = this.#parentWidget.#children.indexOf(this);
      assert(childIndex >= 0, "Attempt to remove non-child widget");
      this.#parentWidget.#children.splice(childIndex, 1);
      this.#parentWidget.childWasDetached(this);
      this.#parentWidget = null;
    } else {
      assert(this.#isRoot, "Removing non-root widget from DOM");
    }
  }
  detachChildWidgets() {
    const children = this.#children.slice();
    for (let i = 0; i < children.length; ++i) {
      if (widgetConfigs.has(children[i].element)) {
        detachWidgetWithoutRemovingElementFromDOM(children[i]);
      } else {
        children[i].detach();
      }
    }
  }
  elementsToRestoreScrollPositionsFor() {
    return [this.element];
  }
  storeScrollPositions() {
    const elements = this.elementsToRestoreScrollPositionsFor();
    for (const container of elements) {
      storedScrollPositions.set(container, { scrollLeft: container.scrollLeft, scrollTop: container.scrollTop });
    }
  }
  restoreScrollPositions() {
    const elements = this.elementsToRestoreScrollPositionsFor();
    for (const container of elements) {
      const storedPositions = storedScrollPositions.get(container);
      if (storedPositions) {
        container.scrollLeft = storedPositions.scrollLeft;
        container.scrollTop = storedPositions.scrollTop;
      }
    }
  }
  doResize() {
    if (this.isHidden()) {
      return;
    }
    if (!this.inNotification()) {
      this.callOnVisibleChildren(this.processOnResize);
    }
  }
  doLayout() {
    if (this.isHidden()) {
      return;
    }
    this.notify(this.onLayout);
    this.doResize();
  }
  registerRequiredCSS(...cssFiles) {
    for (const cssFile of cssFiles) {
      appendStyle(this.#shadowRoot ?? this.element, cssFile);
    }
  }
  // Unused, but useful for debugging.
  printWidgetHierarchy() {
    const lines = [];
    this.collectWidgetHierarchy("", lines);
    console.log(lines.join("\n"));
  }
  collectWidgetHierarchy(prefix, lines) {
    lines.push(prefix + "[" + this.element.className + "]" + (this.#children.length ? " {" : ""));
    for (let i = 0; i < this.#children.length; ++i) {
      this.#children[i].collectWidgetHierarchy(prefix + "    ", lines);
    }
    if (this.#children.length) {
      lines.push(prefix + "}");
    }
  }
  setDefaultFocusedElement(element) {
    const defaultFocusedElement = this.getDefaultFocusedElement();
    if (defaultFocusedElement) {
      defaultFocusedElement.removeAttribute("autofocus");
    }
    if (element) {
      element.setAttribute("autofocus", "");
    }
  }
  setDefaultFocusedChild(child) {
    assert(child.#parentWidget === this, "Attempt to set non-child widget as default focused.");
    const defaultFocusedElement = this.getDefaultFocusedElement();
    if (defaultFocusedElement) {
      defaultFocusedElement.removeAttribute("autofocus");
    }
    child.element.setAttribute("autofocus", "");
  }
  getDefaultFocusedElements() {
    const autofocusElements = [...this.contentElement.querySelectorAll("[autofocus]")];
    const contentElement = this.contentElement;
    if (contentElement !== this.element) {
      if (contentElement instanceof HTMLElement && contentElement.hasAttribute("autofocus")) {
        autofocusElements.push(contentElement);
      }
      if (autofocusElements.length === 0) {
        autofocusElements.push(...this.element.querySelectorAll("[autofocus]"));
      }
    }
    return autofocusElements.filter((autofocusElement) => {
      let widgetElement = autofocusElement;
      while (widgetElement) {
        const widget2 = _Widget.get(widgetElement);
        if (widget2) {
          if (widgetElement === autofocusElement && widget2.#parentWidget === this && widget2.#visible) {
            return true;
          }
          return widget2 === this;
        }
        widgetElement = widgetElement.parentElementOrShadowHost();
      }
      return false;
    });
  }
  getDefaultFocusedElement() {
    const elements = this.getDefaultFocusedElements();
    if (elements.length > 1) {
      console.error(
        "Multiple autofocus elements found",
        this.constructor.name,
        ...elements.map((e) => Platform5.StringUtilities.trimMiddle(e.outerHTML, 250))
      );
    }
    return elements[0] || null;
  }
  focus() {
    if (this.isHidden()) {
      return;
    }
    const autofocusElement = this.getDefaultFocusedElement();
    if (autofocusElement) {
      const widget2 = _Widget.get(autofocusElement);
      if (widget2 && widget2 !== this) {
        widget2.focus();
      } else if (autofocusElement === this.element && autofocusElement instanceof WidgetElement) {
        HTMLElement.prototype.focus.call(autofocusElement);
      } else {
        autofocusElement.focus();
      }
      return;
    }
    for (const child of this.#children) {
      if (child.#visible) {
        child.focus();
        return;
      }
    }
    if (this.element === this.contentElement && this.element.hasAttribute("autofocus")) {
      if (this.element instanceof WidgetElement) {
        HTMLElement.prototype.focus.call(this.element);
      } else {
        this.element.focus();
      }
    }
  }
  hasFocus() {
    return this.element.hasFocus();
  }
  calculateConstraints() {
    return new Geometry.Constraints();
  }
  constraints() {
    if (typeof this.#constraints !== "undefined") {
      return this.#constraints;
    }
    if (typeof this.#cachedConstraints === "undefined") {
      this.#cachedConstraints = this.calculateConstraints();
    }
    return this.#cachedConstraints;
  }
  setMinimumAndPreferredSizes(width, height, preferredWidth, preferredHeight) {
    const newConstraints = new Geometry.Constraints(new Geometry.Size(width, height), new Geometry.Size(preferredWidth, preferredHeight));
    if (this.#constraints?.isEqual(newConstraints)) {
      return;
    }
    this.#constraints = newConstraints;
    this.invalidateConstraints();
  }
  setMinimumSize(width, height) {
    this.minimumSize = new Geometry.Size(width, height);
  }
  set minimumSize(size) {
    const newConstraints = new Geometry.Constraints(size);
    if (this.#constraints?.isEqual(newConstraints)) {
      return;
    }
    this.#constraints = newConstraints;
    this.invalidateConstraints();
  }
  hasNonZeroConstraints() {
    const constraints = this.constraints();
    return Boolean(constraints.minimum.width || constraints.minimum.height || constraints.preferred.width || constraints.preferred.height);
  }
  suspendInvalidations() {
    ++this.#invalidationsSuspended;
  }
  resumeInvalidations() {
    --this.#invalidationsSuspended;
    if (!this.#invalidationsSuspended && this.#invalidationsRequested) {
      this.invalidateConstraints();
    }
  }
  invalidateConstraints() {
    if (this.#invalidationsSuspended) {
      this.#invalidationsRequested = true;
      return;
    }
    this.#invalidationsRequested = false;
    const cached = this.#cachedConstraints;
    this.#cachedConstraints = void 0;
    const actual = this.constraints();
    if (!actual.isEqual(cached || null) && this.#parentWidget) {
      this.#parentWidget.invalidateConstraints();
    } else {
      this.doLayout();
    }
  }
  // Excludes the widget from being tracked by its parents/ancestors via
  // widgetCounter because the widget is being handled by external code.
  // Widgets marked as being externally managed are responsible for
  // finishing out their own lifecycle (i.e. calling detach() before being
  // removed from the DOM). This is e.g. used for CodeMirror.
  //
  // Also note that this must be called before the widget is shown so that
  // so that its ancestor's widgetCounter is not incremented.
  markAsExternallyManaged() {
    assert(!this.#parentWidget, "Attempt to mark widget as externally managed after insertion to the DOM");
    this.#externallyManaged = true;
  }
  performUpdate(_signal) {
  }
  addUpdateController(controller) {
    const wasInterrupted = this.#updateState === "INTERRUPTED" /* INTERRUPTED */;
    this.#updateController?.abort();
    this.#updateController = controller;
    this.#updateState = wasInterrupted ? "SHIELDED" /* SHIELDED */ : "NORMAL" /* NORMAL */;
  }
  cancelUpdateController() {
    this.#updateController?.abort();
    this.#updateController = void 0;
    this.#updateState = "NORMAL" /* NORMAL */;
  }
  /**
   * Schedules an asynchronous update for this widget.
   *
   * The update will be deduplicated and executed with the next animation
   * frame.
   */
  requestUpdate() {
    if (this.#updateState !== "SHIELDED" /* SHIELDED */) {
      if (currentlyProcessed.has(this)) {
        this.#updateState = "INTERRUPTED" /* INTERRUPTED */;
      }
      this.#updateController?.abort();
    }
    this.#updateComplete = enqueueWidgetUpdate(this);
  }
  /**
   * The `updateComplete` promise resolves when the widget has finished updating.
   *
   * Use `updateComplete` to wait for an update:
   * ```js
   * await widget.updateComplete;
   * // do stuff
   * ```
   *
   * This method is primarily useful for unit tests, to wait for widgets to build
   * their DOM. For example:
   * ```js
   * // Set up the test widget, and wait for the initial update cycle to complete.
   * const widget = new SomeWidget(someData);
   * widget.requestUpdate();
   * await widget.updateComplete;
   *
   * // Assert state of the widget.
   * assert.isTrue(widget.someDataLoaded);
   * ```
   *
   * @returns a promise that resolves when the widget has finished updating.
   */
  get updateComplete() {
    return this.#updateComplete;
  }
};
var storedScrollPositions = /* @__PURE__ */ new WeakMap();
var VBox = class extends Widget {
  constructor(elementOrOptions, options) {
    super(elementOrOptions, options);
    if (this.contentElement instanceof HTMLElement) {
      this.contentElement.classList.add("vbox");
    } else {
      this.element.classList.add("vbox");
    }
  }
  calculateConstraints() {
    let constraints = new Geometry.Constraints();
    function updateForChild() {
      const child = this.constraints();
      constraints = constraints.widthToMax(child);
      constraints = constraints.addHeight(child);
    }
    this.callOnVisibleChildren(updateForChild);
    return constraints;
  }
};
var HBox = class extends Widget {
  constructor(elementOrOptions, options) {
    super(elementOrOptions, options);
    if (this.contentElement instanceof HTMLElement) {
      this.contentElement.classList.add("hbox");
    } else {
      this.element.classList.add("hbox");
    }
  }
  calculateConstraints() {
    let constraints = new Geometry.Constraints();
    function updateForChild() {
      const child = this.constraints();
      constraints = constraints.addWidth(child);
      constraints = constraints.heightToMax(child);
    }
    this.callOnVisibleChildren(updateForChild);
    return constraints;
  }
};
var VBoxWithResizeCallback = class extends VBox {
  resizeCallback;
  constructor(resizeCallback) {
    super();
    this.resizeCallback = resizeCallback;
  }
  onResize() {
    this.resizeCallback();
  }
};
var WidgetFocusRestorer = class {
  widget;
  previous;
  constructor(widget2) {
    this.widget = widget2;
    this.previous = deepActiveElement(widget2.element.ownerDocument);
    widget2.focus();
  }
  restore() {
    if (!this.widget) {
      return;
    }
    if (this.widget.hasFocus() && this.previous) {
      this.previous.focus();
    }
    this.previous = null;
    this.widget = null;
  }
};
function domOperationError(funcName) {
  return new Error(`Attempt to modify widget with native DOM method \`${funcName}\``);
}
Node.prototype.appendChild = function(node) {
  if (widgetMap.get(node) && node.parentNode !== this) {
    throw domOperationError("appendChild");
  }
  return originalAppendChild.call(this, node);
};
Node.prototype.insertBefore = function(node, child) {
  if (widgetMap.get(node) && node.parentNode !== this) {
    throw domOperationError("insertBefore");
  }
  return originalInsertBefore.call(this, node, child);
};
Node.prototype.removeChild = function(child) {
  if (widgetCounterMap.get(child) || widgetMap.get(child)) {
    throw domOperationError("removeChild");
  }
  return originalRemoveChild.call(this, child);
};
Node.prototype.removeChildren = function() {
  if (widgetCounterMap.get(this)) {
    throw domOperationError("removeChildren");
  }
  return originalRemoveChildren.call(this);
};
var WrapperWidget = class extends Widget {
  #widget = null;
  constructor(element, _deps, params) {
    super(element);
    this.element.style.setProperty("display", "contents");
    if (params?.widget) {
      this.widget = params.widget;
    }
  }
  set widget(widget2) {
    if (this.#widget === widget2) {
      return;
    }
    if (this.#widget) {
      this.#widget.detach();
    }
    this.#widget = widget2;
    if (this.#widget) {
      this.#widget.show(
        this.element,
        void 0,
        /* suppressOrphanWidgetError */
        true
      );
    }
  }
  calculateConstraints() {
    return this.#widget ? this.#widget.constraints() : super.calculateConstraints();
  }
  focus() {
    if (this.#widget) {
      this.#widget.focus();
    }
  }
};

// ../../front_end/ui/legacy/Infobar.ts
var { ifDefined } = Directives2;
var UIStrings3 = {
  /**
   * @description Button text to permanently dismiss an infobar and prevent it from appearing again.
   */
  dontShowAgain: "Don\u2019t show again",
  /**
   * @description Accessible label for the close button in an infobar.
   */
  close: "Close"
};
var str_3 = i18n5.i18n.registerUIStrings("ui/legacy/Infobar.ts", UIStrings3);
var i18nString3 = i18n5.i18n.getLocalizedString.bind(void 0, str_3);
var DEFAULT_VIEW = (input, _output, target) => {
  const defaultActionButtonVariant = input.hasDisableSetting ? Buttons.Button.Variant.TONAL : Buttons.Button.Variant.OUTLINED;
  const mainRow = html2`
    <div class="infobar-main-row">
      <div class="infobar-info-container">
        <div class="infobar-info-message">
          <div class="infobar-info-text" role="alert" aria-live="polite">${input.text}</div>
        </div>
        <div class="infobar-info-actions">
          ${input.hasDisableSetting ? html2`
            <devtools-button
                class="infobar-button"
                .variant=${Buttons.Button.Variant.OUTLINED}
                .jslogContext=${"dont-show-again"}
                @click=${input.onDisable}>${i18nString3(UIStrings3.dontShowAgain)}</devtools-button>` : nothing2}
          ${input.actions ? input.actions.map((action6) => html2`
            <devtools-button
                class="infobar-button"
                .variant=${action6.buttonVariant ?? defaultActionButtonVariant}
                .jslogContext=${action6.jslogContext}
                @click=${() => input.onAction(action6)}>${action6.text}</devtools-button>`) : nothing2}
        </div>
      </div>
    </div>`;
  const onKeyDown = (event) => {
    if (Platform6.KeyboardUtilities.isEscKey(event)) {
      input.onDismiss();
      event.consume();
    }
  };
  const jslog = input.jslogContext ? `${VisualLogging3.dialog(input.jslogContext).track({ resize: true, keydown: "Enter|Escape" })}` : void 0;
  render(
    html2`
    <style>${infobar_css_default}</style>
    <div
        class=${`infobar infobar-${input.type}`}
        role=${ifDefined(input.actions ? "group" : void 0)}
        tabindex=${ifDefined(input.type !== "issue" /* ISSUE */ ? 0 : void 0)}
        aria-label=${input.text}
        @keydown=${onKeyDown}>
      <div class="icon-container">
        <devtools-icon class=${`${input.type}-icon`} name=${TYPE_TO_ICON[input.type]}></devtools-icon>
      </div>
      ${input.detailsRows.length > 0 ? html2`
        <details>
          <summary>
            <div class="icon-container">
              <devtools-icon name="arrow-drop-down"></devtools-icon>
            </div>
            ${mainRow}
          </summary>
          <div class="infobar-details-rows">
            ${input.detailsRows.map((message) => html2`
              <div class="infobar-details-row"><span class="infobar-row-message">${message}</span></div>`)}
          </div>
        </details>` : mainRow}
      <dt-close-button
          class="icon-container"
          aria-description=${i18nString3(UIStrings3.close)}
          .tabbable=${true}
          .size=${Buttons.Button.Size.SMALL}
          @click=${input.onDismiss}></dt-close-button>
    </div>`,
    target,
    {
      container: {
        classes: ["flex-none"],
        ...jslog ? { attributes: { jslog } } : {}
      }
    }
  );
};
var Infobar = class _Infobar extends Widget {
  #type;
  #text;
  #actions;
  #disableSetting;
  #jslogContext;
  #view;
  #detailsRows = [];
  #closeCallback = null;
  #needsUpdate = true;
  constructor(typeOrElement, textOrView, actions, disableSetting, jslogContext, view = DEFAULT_VIEW) {
    if (typeof typeOrElement === "string") {
      super(void 0, { useShadowDom: "pure" });
      this.#type = typeOrElement;
      this.#text = typeof textOrView === "string" ? textOrView : "";
      this.#actions = actions;
      this.#disableSetting = disableSetting || null;
      this.#jslogContext = jslogContext;
      this.#view = view;
      this.performUpdate();
    } else {
      super(typeOrElement, { useShadowDom: "pure" });
      this.#type = "info" /* INFO */;
      this.#text = "";
      this.#disableSetting = null;
      this.#view = typeof textOrView === "function" ? textOrView : DEFAULT_VIEW;
    }
  }
  static create(type, text, actions, disableSetting, jslogContext, view = DEFAULT_VIEW) {
    if (disableSetting?.get()) {
      return null;
    }
    return new _Infobar(type, text, actions, disableSetting, jslogContext, view);
  }
  get type() {
    return this.#type;
  }
  set type(type) {
    if (this.#type === type) {
      return;
    }
    this.#type = type;
    this.#needsUpdate = true;
    this.requestUpdate();
  }
  get text() {
    return this.#text;
  }
  set text(text) {
    if (this.#text === text) {
      return;
    }
    this.#text = text;
    this.#needsUpdate = true;
    this.requestUpdate();
    void this.updateComplete.then(() => this.#onResize());
  }
  get actions() {
    return this.#actions;
  }
  set actions(actions) {
    if (this.#actions === actions) {
      return;
    }
    this.#actions = actions;
    this.#needsUpdate = true;
    this.requestUpdate();
  }
  get disableSetting() {
    return this.#disableSetting;
  }
  set disableSetting(disableSetting) {
    if (this.#disableSetting === disableSetting) {
      return;
    }
    this.#disableSetting = disableSetting;
    this.#needsUpdate = true;
    this.requestUpdate();
  }
  get jslogContext() {
    return this.#jslogContext;
  }
  set jslogContext(jslogContext) {
    if (this.#jslogContext === jslogContext) {
      return;
    }
    this.#jslogContext = jslogContext;
    this.#needsUpdate = true;
    this.requestUpdate();
  }
  get detailsRows() {
    return this.#detailsRows;
  }
  set detailsRows(detailsRows) {
    if (this.#detailsRows === detailsRows) {
      return;
    }
    this.#detailsRows = detailsRows;
    this.#needsUpdate = true;
    this.requestUpdate();
  }
  get onClose() {
    return this.#closeCallback;
  }
  set onClose(callback) {
    this.#closeCallback = callback;
  }
  dispose() {
    if (!(this.element instanceof WidgetElement)) {
      this.detach();
    }
    if (this.#closeCallback) {
      this.#closeCallback.call(null);
    }
  }
  setText(text) {
    if (this.#text === text) {
      return;
    }
    this.#text = text;
    this.performUpdate();
    this.#onResize();
  }
  setCloseCallback(callback) {
    this.#closeCallback = callback;
  }
  wasShown() {
    super.wasShown();
    if (this.#needsUpdate) {
      this.requestUpdate();
    }
  }
  wasHidden() {
    super.wasHidden();
    this.#onResize();
  }
  performUpdate() {
    this.#needsUpdate = false;
    this.#view(
      {
        type: this.#type,
        text: this.#text,
        actions: this.#actions,
        hasDisableSetting: Boolean(this.#disableSetting),
        jslogContext: this.#jslogContext,
        detailsRows: this.#detailsRows,
        onDisable: this.#onDisable.bind(this),
        onAction: this.#onAction.bind(this),
        onDismiss: this.dispose.bind(this)
      },
      void 0,
      this.contentElement
    );
  }
  #onAction(action6) {
    if (action6.delegate) {
      action6.delegate();
    }
    if (action6.dismiss) {
      this.dispose();
    }
  }
  #onResize() {
    this.parentWidget()?.doResize();
  }
  #onDisable() {
    if (this.#disableSetting) {
      this.#disableSetting.set(true);
    }
    this.dispose();
  }
  createDetailsRowMessage(message) {
    this.#detailsRows = [...this.#detailsRows, message];
    this.performUpdate();
  }
};
var Type2 = /* @__PURE__ */ ((Type4) => {
  Type4["WARNING"] = "warning";
  Type4["INFO"] = "info";
  Type4["ISSUE"] = "issue";
  Type4["ERROR"] = "error";
  return Type4;
})(Type2 || {});
var TYPE_TO_ICON = {
  ["warning" /* WARNING */]: "warning",
  ["info" /* INFO */]: "info",
  ["issue" /* ISSUE */]: "issue-text-filled",
  ["error" /* ERROR */]: "cross-circle"
};

// ../../front_end/ui/legacy/InspectorDrawerView.ts
var InspectorDrawerView_exports = {};
__export(InspectorDrawerView_exports, {
  DEFAULT_DRAWER_TABBED_PANE_VIEW: () => DEFAULT_DRAWER_TABBED_PANE_VIEW,
  DEFAULT_TOOLBAR_VIEW: () => DEFAULT_TOOLBAR_VIEW,
  InspectorDrawerView: () => InspectorDrawerView
});
import * as Common10 from "../../core/common/common.js";
import * as i18n15 from "../../core/i18n/i18n.js";
import * as Root5 from "../../core/root/root.js";
import * as Buttons3 from "../components/buttons/buttons.js";
import { html as html4, nothing as nothing5, render as render5 } from "../lit/lit.js";
import * as VisualLogging7 from "../visual_logging/visual_logging.js";

// gen/front_end/ui/legacy/inspectorDrawerTabbedPane.css.js
var inspectorDrawerTabbedPane_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host(.drawer-minimized-vertical) {
  /* 28px toolbar width minus 1px SplitWidget splitter border. */
  min-width: calc(var(--sys-size-12) - var(--sys-size-1));
  width: calc(var(--sys-size-12) - var(--sys-size-1));
}

:host(.drawer-minimized-vertical) .tabbed-pane-shadow {
  height: 100%;
  display: flex;
  flex-direction: column;
}

:host(.drawer-minimized-vertical) :is(.tabbed-pane-content, .tabbed-pane-header-contents, .tabbed-pane-left-toolbar) {
  display: none;
}

:host(.drawer-minimized-vertical) .tabbed-pane-header {
  flex-direction: column;
  flex-basis: 100% !important; /* stylelint-disable-line declaration-no-important */
  border-bottom: none;
}

:host(.drawer-minimized-vertical) devtools-toolbar.tabbed-pane-right-toolbar {
  margin-left: 0 !important; /* stylelint-disable-line declaration-no-important */
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: auto !important; /* stylelint-disable-line declaration-no-important */
  width: 100%;
  padding: 0 !important; /* stylelint-disable-line declaration-no-important */
  gap: 0;
}

:host(.drawer-minimized-vertical) .tabbed-pane-right-toolbar .toolbar-button {
  margin: 0 auto;
  padding: 0;
  padding-right: var(--sys-size-1);
  width: 100%;
  height: var(--toolbar-height);
  display: flex;
  align-items: center;
  justify-content: center;
}

/*# sourceURL=${import.meta.resolve("./inspectorDrawerTabbedPane.css")} */`;

// ../../front_end/ui/legacy/SplitWidget.ts
var SplitWidget_exports = {};
__export(SplitWidget_exports, {
  Events: () => Events5,
  ShowMode: () => ShowMode,
  SplitWidget: () => SplitWidget,
  SplitWidgetElement: () => SplitWidgetElement
});
import * as Common7 from "../../core/common/common.js";
import * as Platform7 from "../../core/platform/platform.js";
import * as Geometry2 from "../geometry/geometry.js";
import * as VisualLogging4 from "../visual_logging/visual_logging.js";

// ../../front_end/ui/legacy/ResizerWidget.ts
var ResizerWidget_exports = {};
__export(ResizerWidget_exports, {
  Events: () => Events3,
  ResizerWidget: () => ResizerWidget,
  SimpleResizerWidget: () => SimpleResizerWidget
});
import * as Common5 from "../../core/common/common.js";
var ResizerWidget = class extends Common5.ObjectWrapper.ObjectWrapper {
  #isEnabled = true;
  #elements = /* @__PURE__ */ new Set();
  #installDragOnMouseDownBound;
  #cursor = "nwse-resize";
  #startX;
  #startY;
  constructor() {
    super();
    this.#installDragOnMouseDownBound = this.#installDragOnMouseDown.bind(this);
  }
  isEnabled() {
    return this.#isEnabled;
  }
  setEnabled(enabled) {
    this.#isEnabled = enabled;
    this.updateElementCursors();
  }
  elements() {
    return [...this.#elements];
  }
  addElement(element) {
    if (!this.#elements.has(element)) {
      this.#elements.add(element);
      element.addEventListener("pointerdown", this.#installDragOnMouseDownBound, false);
      this.#updateElementCursor(element);
    }
  }
  removeElement(element) {
    if (this.#elements.has(element)) {
      this.#elements.delete(element);
      element.removeEventListener("pointerdown", this.#installDragOnMouseDownBound, false);
      element.style.removeProperty("cursor");
    }
  }
  updateElementCursors() {
    this.#elements.forEach(this.#updateElementCursor.bind(this));
  }
  #updateElementCursor(element) {
    if (this.#isEnabled) {
      element.style.setProperty("cursor", this.cursor());
      element.style.setProperty("touch-action", "none");
    } else {
      element.style.removeProperty("cursor");
      element.style.removeProperty("touch-action");
    }
  }
  cursor() {
    return this.#cursor;
  }
  setCursor(cursor) {
    this.#cursor = cursor;
    this.updateElementCursors();
  }
  #installDragOnMouseDown(event) {
    const element = event.target;
    if (!this.#elements.has(element)) {
      return false;
    }
    elementDragStart(element, this.#dragStart.bind(this), (event2) => {
      this.#drag(event2);
    }, this.#dragEnd.bind(this), this.cursor(), event);
    return void 0;
  }
  #dragStart(event) {
    if (!this.#isEnabled) {
      return false;
    }
    this.#startX = event.pageX;
    this.#startY = event.pageY;
    this.sendDragStart(this.#startX, this.#startY);
    return true;
  }
  sendDragStart(x, y) {
    this.dispatchEventToListeners("ResizeStart" /* RESIZE_START */, { startX: x, currentX: x, startY: y, currentY: y });
  }
  #drag(event) {
    if (!this.#isEnabled) {
      this.#dragEnd(event);
      return true;
    }
    this.sendDragMove(this.#startX, event.pageX, this.#startY, event.pageY, event.shiftKey);
    event.preventDefault();
    return false;
  }
  sendDragMove(startX, currentX, startY, currentY, shiftKey) {
    this.dispatchEventToListeners("ResizeUpdateXY" /* RESIZE_UPDATE_XY */, { startX, currentX, startY, currentY, shiftKey });
  }
  #dragEnd(_event) {
    this.dispatchEventToListeners("ResizeEnd" /* RESIZE_END */);
    this.#startX = void 0;
    this.#startY = void 0;
  }
};
var Events3 = /* @__PURE__ */ ((Events12) => {
  Events12["RESIZE_START"] = "ResizeStart";
  Events12["RESIZE_UPDATE_XY"] = "ResizeUpdateXY";
  Events12["RESIZE_UPDATE_POSITION"] = "ResizeUpdatePosition";
  Events12["RESIZE_END"] = "ResizeEnd";
  return Events12;
})(Events3 || {});
var SimpleResizerWidget = class extends ResizerWidget {
  #isVertical = true;
  isVertical() {
    return this.#isVertical;
  }
  /**
   * Vertical widget resizes height (along y-axis).
   */
  setVertical(vertical) {
    this.#isVertical = vertical;
    this.updateElementCursors();
  }
  cursor() {
    return this.#isVertical ? "ns-resize" : "ew-resize";
  }
  sendDragStart(x, y) {
    const position = this.#isVertical ? y : x;
    this.dispatchEventToListeners("ResizeStart" /* RESIZE_START */, { startPosition: position, currentPosition: position });
  }
  sendDragMove(startX, currentX, startY, currentY, shiftKey) {
    if (this.#isVertical) {
      this.dispatchEventToListeners(
        "ResizeUpdatePosition" /* RESIZE_UPDATE_POSITION */,
        { startPosition: startY, currentPosition: currentY, shiftKey }
      );
    } else {
      this.dispatchEventToListeners(
        "ResizeUpdatePosition" /* RESIZE_UPDATE_POSITION */,
        { startPosition: startX, currentPosition: currentX, shiftKey }
      );
    }
  }
};

// gen/front_end/ui/legacy/splitWidget.css.js
var splitWidget_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.shadow-split-widget {
  display: flex;
  overflow: hidden;
}

.shadow-split-widget-contents {
  display: flex;
  position: relative;
  flex-direction: column;
  contain: layout size style;
}

.shadow-split-widget-sidebar {
  flex: none;
}

.shadow-split-widget-main,
.shadow-split-widget-sidebar.maximized {
  flex: auto;
}

.shadow-split-widget.hbox > .shadow-split-widget-resizer {
  position: absolute;
  top: 0;
  bottom: 0;
  width: var(--sys-size-4);
  z-index: 4000;
}

.shadow-split-widget.vbox > .shadow-split-widget-resizer {
  position: absolute;
  left: 0;
  right: 0;
  height: var(--sys-size-4);
  z-index: 4000;
}

.shadow-split-widget.vbox > .shadow-split-widget-sidebar.no-default-splitter {
  border: 0 !important; /* stylelint-disable-line declaration-no-important */
}

.shadow-split-widget.vbox > .shadow-split-widget-sidebar:not(.maximized) {
  border: 0;
  border-top: var(--sys-size-1) solid var(--sys-color-divider);
}

.shadow-split-widget.hbox > .shadow-split-widget-sidebar:not(.maximized) {
  border: 0;
  border-left: var(--sys-size-1) solid var(--sys-color-divider);
}

.shadow-split-widget.vbox > .shadow-split-widget-sidebar:first-child:not(.maximized) {
  border: 0;
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
}

.shadow-split-widget.hbox > .shadow-split-widget-sidebar:first-child:not(.maximized) {
  border: 0;
  border-right: var(--sys-size-1) solid var(--sys-color-divider);
}

:host-context(.disable-resizer-for-elements-hack) .shadow-split-widget-resizer {
  pointer-events: none;
}

:host {
  display: flex;
}

/*# sourceURL=${import.meta.resolve("./splitWidget.css")} */`;

// ../../front_end/ui/legacy/ZoomManager.ts
var ZoomManager_exports = {};
__export(ZoomManager_exports, {
  Events: () => Events4,
  ZoomManager: () => ZoomManager
});
import * as Common6 from "../../core/common/common.js";
var zoomManagerInstance;
var ZoomManager = class _ZoomManager extends Common6.ObjectWrapper.ObjectWrapper {
  frontendHost;
  #zoomFactor;
  constructor(window2, frontendHost) {
    super();
    this.frontendHost = frontendHost;
    this.#zoomFactor = this.frontendHost.zoomFactor();
    window2.addEventListener("resize", this.onWindowResize.bind(this), true);
  }
  static instance(opts = { forceNew: null, win: null, frontendHost: null }) {
    const { forceNew, win, frontendHost } = opts;
    if (!zoomManagerInstance || forceNew) {
      if (!win || !frontendHost) {
        throw new Error(
          `Unable to create zoom manager: window and frontendHost must be provided: ${new Error().stack}`
        );
      }
      zoomManagerInstance = new _ZoomManager(win, frontendHost);
    }
    return zoomManagerInstance;
  }
  static removeInstance() {
    zoomManagerInstance = void 0;
  }
  zoomFactor() {
    return this.#zoomFactor;
  }
  cssToDIP(value) {
    return value * this.#zoomFactor;
  }
  dipToCSS(valueDIP) {
    return valueDIP / this.#zoomFactor;
  }
  onWindowResize() {
    const oldZoomFactor = this.#zoomFactor;
    this.#zoomFactor = this.frontendHost.zoomFactor();
    if (oldZoomFactor !== this.#zoomFactor) {
      this.dispatchEventToListeners("ZoomChanged" /* ZOOM_CHANGED */, { from: oldZoomFactor, to: this.#zoomFactor });
    }
  }
};
var Events4 = /* @__PURE__ */ ((Events12) => {
  Events12["ZOOM_CHANGED"] = "ZoomChanged";
  return Events12;
})(Events4 || {});

// ../../front_end/ui/legacy/SplitWidget.ts
var SplitWidgetBase = Common7.ObjectWrapper.eventMixin(
  Widget
);
var SplitWidget = class extends SplitWidgetBase {
  #sidebarElement;
  #mainElement;
  #resizerElement;
  #resizerElementSize = null;
  #resizerWidget;
  #defaultSidebarWidth;
  #defaultSidebarHeight;
  #constraintsInDip;
  #resizeStartSizeDIP = 0;
  // TODO: Used in WebTests
  setting;
  #totalSizeCSS = 0;
  #totalSizeOtherDimensionCSS = 0;
  #mainWidget = null;
  #sidebarWidget = null;
  #animationFrameHandle = 0;
  #animationCallback = null;
  #showSidebarButtonTitle = Common7.UIString.LocalizedEmptyString;
  #hideSidebarButtonTitle = Common7.UIString.LocalizedEmptyString;
  #shownSidebarString = Common7.UIString.LocalizedEmptyString;
  #hiddenSidebarString = Common7.UIString.LocalizedEmptyString;
  #showHideSidebarButton = null;
  #isVertical = false;
  #sidebarMinimized = false;
  #detaching = false;
  #sidebarSizeDIP = -1;
  #savedSidebarSizeDIP;
  #secondIsSidebar = false;
  #shouldSaveShowMode = false;
  #savedVerticalMainSize = null;
  #savedHorizontalMainSize = null;
  #showMode = "Both" /* BOTH */;
  #savedShowMode;
  #autoAdjustOrientation = false;
  #noDefaultSplitter = false;
  #zoomManager = ZoomManager.instance();
  constructor(isVertical, secondIsSidebar, settingName, defaultSidebarWidth, defaultSidebarHeight, constraintsInDip, element) {
    super(element, { useShadowDom: true });
    this.element.classList.add("split-widget");
    this.registerRequiredCSS(splitWidget_css_default);
    this.contentElement.classList.add("shadow-split-widget");
    this.#sidebarElement = this.contentElement.createChild("div", "shadow-split-widget-contents shadow-split-widget-sidebar vbox");
    this.#mainElement = this.contentElement.createChild("div", "shadow-split-widget-contents shadow-split-widget-main vbox");
    const mainSlot = this.#mainElement.createChild("slot");
    mainSlot.name = "main";
    mainSlot.addEventListener("slotchange", (_) => {
      const assignedNode = mainSlot.assignedNodes().find((node) => {
        const widget3 = node instanceof HTMLElement ? Widget.get(node) : null;
        if (widget3) {
          return widget3 === this.#mainWidget || widget3.isShowing();
        }
        return node instanceof HTMLElement && !node.classList.contains("hidden");
      }) ?? mainSlot.assignedNodes()[0];
      const widget2 = assignedNode instanceof HTMLElement ? Widget.getOrCreateWidget(assignedNode) : null;
      if (widget2 && widget2 !== this.#mainWidget) {
        this.setMainWidget(widget2);
      }
    });
    const sidebarSlot = this.#sidebarElement.createChild("slot");
    sidebarSlot.name = "sidebar";
    sidebarSlot.addEventListener("slotchange", (_) => {
      const assignedNode = sidebarSlot.assignedNodes().find((node) => {
        const widget3 = node instanceof HTMLElement ? Widget.get(node) : null;
        if (widget3) {
          return widget3 === this.#sidebarWidget || widget3.isShowing();
        }
        return node instanceof HTMLElement && !node.classList.contains("hidden");
      }) ?? sidebarSlot.assignedNodes()[0];
      const widget2 = assignedNode instanceof HTMLElement ? Widget.getOrCreateWidget(assignedNode) : null;
      if (widget2 && widget2 !== this.#sidebarWidget) {
        this.setSidebarWidget(widget2);
      }
    });
    this.#resizerElement = this.contentElement.createChild("div", "shadow-split-widget-resizer");
    this.#resizerElement.setAttribute("jslog", `${VisualLogging4.resizer().track({ drag: true })}`);
    this.#resizerElement.setAttribute("part", "resizer");
    this.#resizerWidget = new SimpleResizerWidget();
    this.#resizerWidget.setEnabled(true);
    this.#resizerWidget.addEventListener("ResizeStart" /* RESIZE_START */, this.#onResizeStart, this);
    this.#resizerWidget.addEventListener("ResizeUpdatePosition" /* RESIZE_UPDATE_POSITION */, this.#onResizeUpdate, this);
    this.#resizerWidget.addEventListener("ResizeEnd" /* RESIZE_END */, this.#onResizeEnd, this);
    this.#defaultSidebarWidth = defaultSidebarWidth || 200;
    this.#defaultSidebarHeight = defaultSidebarHeight || this.#defaultSidebarWidth;
    this.#constraintsInDip = Boolean(constraintsInDip);
    this.setting = settingName ? Common7.Settings.Settings.instance().createSetting(settingName, {}) : null;
    this.#savedSidebarSizeDIP = this.#sidebarSizeDIP;
    this.setSecondIsSidebar(secondIsSidebar);
    this.#setVertical(isVertical);
    this.#savedShowMode = this.#showMode;
    this.installResizer(this.#resizerElement);
  }
  isVertical() {
    return this.#isVertical;
  }
  setVertical(isVertical) {
    if (this.#isVertical === isVertical) {
      return;
    }
    this.#setVertical(isVertical);
    if (this.isShowing()) {
      this.#updateLayout();
    }
  }
  setAutoAdjustOrientation(autoAdjustOrientation) {
    this.#autoAdjustOrientation = autoAdjustOrientation;
    this.#maybeAutoAdjustOrientation();
  }
  #setVertical(isVertical) {
    this.contentElement.classList.toggle("vbox", !isVertical);
    this.contentElement.classList.toggle("hbox", isVertical);
    this.#isVertical = isVertical;
    this.#resizerElementSize = null;
    this.#sidebarSizeDIP = -1;
    this.#restoreSidebarSizeFromSettings();
    if (this.#shouldSaveShowMode) {
      this.#restoreAndApplyShowModeFromSettings();
    }
    this.#updateShowHideSidebarButton();
    this.#resizerWidget.setVertical(!isVertical);
    this.invalidateConstraints();
  }
  #updateLayout(animate) {
    this.#totalSizeCSS = 0;
    this.#totalSizeOtherDimensionCSS = 0;
    this.#mainElement.style.removeProperty("width");
    this.#mainElement.style.removeProperty("height");
    this.#sidebarElement.style.removeProperty("width");
    this.#sidebarElement.style.removeProperty("height");
    this.#setSidebarSizeDIP(this.#preferredSidebarSizeDIP(), Boolean(animate));
  }
  setMainWidget(widget2) {
    if (this.#mainWidget === widget2) {
      return;
    }
    this.suspendInvalidations();
    if (this.#mainWidget) {
      this.#mainWidget.detach();
    }
    this.#mainWidget = widget2;
    if (widget2) {
      widget2.element.slot = "main";
      if (this.#showMode === "OnlyMain" /* ONLY_MAIN */ || this.#showMode === "Both" /* BOTH */) {
        widget2.show(this.element);
      } else if (this.element instanceof SplitWidgetElement) {
        widget2.hideWidget();
      }
    }
    this.resumeInvalidations();
  }
  setSidebarWidget(widget2) {
    if (this.#sidebarWidget === widget2) {
      return;
    }
    this.suspendInvalidations();
    if (this.#sidebarWidget) {
      this.#sidebarWidget.detach();
    }
    this.#sidebarWidget = widget2;
    if (widget2) {
      widget2.element.slot = "sidebar";
      if (this.#showMode === "OnlySidebar" /* ONLY_SIDEBAR */ || this.#showMode === "Both" /* BOTH */) {
        widget2.show(this.element);
      } else if (this.element instanceof SplitWidgetElement) {
        widget2.hideWidget();
      }
    }
    this.resumeInvalidations();
  }
  mainWidget() {
    return this.#mainWidget;
  }
  sidebarWidget() {
    return this.#sidebarWidget;
  }
  childWasDetached(widget2) {
    if (this.#detaching) {
      return;
    }
    if (this.#mainWidget === widget2) {
      this.#mainWidget = null;
    }
    if (this.#sidebarWidget === widget2) {
      this.#sidebarWidget = null;
    }
    this.invalidateConstraints();
  }
  isSidebarSecond() {
    return this.#secondIsSidebar;
  }
  enableShowModeSaving() {
    this.#shouldSaveShowMode = true;
    this.#restoreAndApplyShowModeFromSettings();
  }
  showMode() {
    return this.#showMode;
  }
  sidebarIsShowing() {
    return this.#showMode !== "OnlyMain" /* ONLY_MAIN */;
  }
  setSecondIsSidebar(secondIsSidebar) {
    if (secondIsSidebar === this.#secondIsSidebar) {
      return;
    }
    this.#secondIsSidebar = secondIsSidebar;
    if (!this.#mainWidget?.shouldHideOnDetach()) {
      if (secondIsSidebar) {
        this.contentElement.insertBefore(this.#mainElement, this.#sidebarElement);
      } else {
        this.contentElement.insertBefore(this.#mainElement, this.#resizerElement);
      }
    } else if (!this.#sidebarWidget?.shouldHideOnDetach()) {
      if (secondIsSidebar) {
        this.contentElement.insertBefore(this.#sidebarElement, this.#resizerElement);
      } else {
        this.contentElement.insertBefore(this.#sidebarElement, this.#mainElement);
      }
    } else {
      console.error("Could not swap split widget side. Both children widgets contain iframes.");
      this.#secondIsSidebar = !secondIsSidebar;
      return;
    }
    if (this.isShowing()) {
      this.#forceUpdateLayout();
    }
  }
  resizerElement() {
    return this.#resizerElement;
  }
  hideMain(animate) {
    this.#showOnly(this.#sidebarWidget, this.#mainWidget, this.#sidebarElement, this.#mainElement, animate);
    this.#updateShowMode("OnlySidebar" /* ONLY_SIDEBAR */);
  }
  hideSidebar(animate) {
    this.#showOnly(this.#mainWidget, this.#sidebarWidget, this.#mainElement, this.#sidebarElement, animate);
    this.#updateShowMode("OnlyMain" /* ONLY_MAIN */);
  }
  setSidebarMinimized(minimized) {
    this.#sidebarMinimized = minimized;
    this.invalidateConstraints();
  }
  isSidebarMinimized() {
    return this.#sidebarMinimized;
  }
  #showOnly(sideToShow, sideToHide, shadowToShow, shadowToHide, animate) {
    this.#cancelAnimation();
    function callback() {
      if (sideToShow) {
        if (sideToShow === this.#mainWidget) {
          this.#mainWidget.show(this.element, this.#sidebarWidget ? this.#sidebarWidget.element : null);
        } else if (this.#sidebarWidget) {
          this.#sidebarWidget.show(this.element);
        }
      }
      if (sideToHide) {
        if (this.element instanceof SplitWidgetElement) {
          sideToHide.hideWidget();
        } else {
          this.#detaching = true;
          sideToHide.detach();
          this.#detaching = false;
        }
      }
      this.#resizerElement.classList.add("hidden");
      shadowToShow.classList.remove("hidden");
      shadowToShow.classList.add("maximized");
      shadowToHide.classList.add("hidden");
      shadowToHide.classList.remove("maximized");
      this.#removeAllLayoutProperties();
      this.doResize();
      this.showFinishedForTest();
    }
    if (animate) {
      this.#animate(true, callback.bind(this));
    } else {
      callback.call(this);
    }
    this.#sidebarSizeDIP = -1;
    this.setResizable(false);
  }
  showFinishedForTest() {
  }
  #removeAllLayoutProperties() {
    this.#sidebarElement.style.removeProperty("flexBasis");
    this.#mainElement.style.removeProperty("width");
    this.#mainElement.style.removeProperty("height");
    this.#sidebarElement.style.removeProperty("width");
    this.#sidebarElement.style.removeProperty("height");
    this.#resizerElement.style.removeProperty("left");
    this.#resizerElement.style.removeProperty("right");
    this.#resizerElement.style.removeProperty("top");
    this.#resizerElement.style.removeProperty("bottom");
    this.#resizerElement.style.removeProperty("margin-left");
    this.#resizerElement.style.removeProperty("margin-right");
    this.#resizerElement.style.removeProperty("margin-top");
    this.#resizerElement.style.removeProperty("margin-bottom");
  }
  showBoth(animate) {
    if (this.#showMode === "Both" /* BOTH */) {
      animate = false;
    }
    this.#cancelAnimation();
    this.#mainElement.classList.remove("maximized", "hidden");
    this.#sidebarElement.classList.remove("maximized", "hidden");
    this.#resizerElement.classList.toggle("hidden", this.#noDefaultSplitter);
    this.setResizable(true);
    this.suspendInvalidations();
    if (this.#sidebarWidget) {
      this.#sidebarWidget.show(this.element);
    }
    if (this.#mainWidget) {
      this.#mainWidget.show(this.element, this.#sidebarWidget ? this.#sidebarWidget.element : null);
    }
    this.resumeInvalidations();
    this.setSecondIsSidebar(this.#secondIsSidebar);
    this.#sidebarSizeDIP = -1;
    this.#updateShowMode("Both" /* BOTH */);
    this.#updateLayout(animate);
  }
  setResizable(resizable) {
    this.#resizerWidget.setEnabled(resizable);
  }
  // Currently unused
  forceSetSidebarWidth(width) {
    this.#defaultSidebarWidth = width;
    this.#savedSidebarSizeDIP = width;
    this.#updateLayout();
  }
  isResizable() {
    return this.#resizerWidget.isEnabled();
  }
  setSidebarSize(size) {
    const sizeDIP = this.#zoomManager.cssToDIP(size);
    this.#savedSidebarSizeDIP = sizeDIP;
    this.#saveSetting();
    this.#setSidebarSizeDIP(sizeDIP, false, true);
  }
  sidebarSize() {
    const sizeDIP = Math.max(0, this.#sidebarSizeDIP);
    return this.#zoomManager.dipToCSS(sizeDIP);
  }
  totalSize() {
    const sizeDIP = Math.max(0, this.#totalSizeDIP());
    return this.#zoomManager.dipToCSS(sizeDIP);
  }
  /**
   * Returns total size in DIP.
   */
  #totalSizeDIP() {
    if (!this.#totalSizeCSS) {
      const { width, height } = this.contentElement.getBoundingClientRect();
      this.#totalSizeCSS = this.#isVertical ? width : height;
      this.#totalSizeOtherDimensionCSS = this.#isVertical ? height : width;
    }
    return this.#zoomManager.cssToDIP(this.#totalSizeCSS);
  }
  #updateShowMode(showMode) {
    this.#showMode = showMode;
    this.#saveShowModeToSettings();
    this.#updateShowHideSidebarButton();
    this.dispatchEventToListeners("ShowModeChanged" /* SHOW_MODE_CHANGED */, showMode);
    this.invalidateConstraints();
  }
  #setSidebarSizeDIP(sizeDIP, animate, userAction) {
    if (this.#showMode !== "Both" /* BOTH */ || this.isHidden()) {
      return;
    }
    sizeDIP = this.#applyConstraints(sizeDIP, userAction);
    if (this.#sidebarSizeDIP === sizeDIP) {
      return;
    }
    if (!this.#resizerElementSize) {
      this.#resizerElementSize = this.#isVertical ? this.#resizerElement.offsetWidth : this.#resizerElement.offsetHeight;
    }
    this.#removeAllLayoutProperties();
    const sizeCSS = this.#zoomManager.dipToCSS(sizeDIP);
    const sidebarSizeValue = sizeCSS + "px";
    const mainSizeValue = this.#totalSizeCSS - sizeCSS + "px";
    this.#sidebarElement.style.flexBasis = sidebarSizeValue;
    if (this.#isVertical) {
      this.#sidebarElement.style.width = sidebarSizeValue;
      this.#mainElement.style.width = mainSizeValue;
      this.#sidebarElement.style.height = this.#totalSizeOtherDimensionCSS + "px";
      this.#mainElement.style.height = this.#totalSizeOtherDimensionCSS + "px";
    } else {
      this.#sidebarElement.style.height = sidebarSizeValue;
      this.#mainElement.style.height = mainSizeValue;
      this.#sidebarElement.style.width = this.#totalSizeOtherDimensionCSS + "px";
      this.#mainElement.style.width = this.#totalSizeOtherDimensionCSS + "px";
    }
    if (this.#isVertical) {
      if (this.#secondIsSidebar) {
        this.#resizerElement.style.right = sidebarSizeValue;
        this.#resizerElement.style.marginRight = -this.#resizerElementSize / 2 + "px";
      } else {
        this.#resizerElement.style.left = sidebarSizeValue;
        this.#resizerElement.style.marginLeft = -this.#resizerElementSize / 2 + "px";
      }
    } else if (this.#secondIsSidebar) {
      this.#resizerElement.style.bottom = sidebarSizeValue;
      this.#resizerElement.style.marginBottom = -this.#resizerElementSize / 2 + "px";
    } else {
      this.#resizerElement.style.top = sidebarSizeValue;
      this.#resizerElement.style.marginTop = -this.#resizerElementSize / 2 + "px";
    }
    this.#sidebarSizeDIP = sizeDIP;
    if (animate) {
      this.#animate(false);
    } else {
      this.doResize();
      this.dispatchEventToListeners("SidebarSizeChanged" /* SIDEBAR_SIZE_CHANGED */, this.sidebarSize());
    }
  }
  #animate(reverse, callback) {
    const animationTime = 50;
    this.#animationCallback = callback || null;
    let animatedMarginPropertyName;
    if (this.#isVertical) {
      animatedMarginPropertyName = this.#secondIsSidebar ? "margin-right" : "margin-left";
    } else {
      animatedMarginPropertyName = this.#secondIsSidebar ? "margin-bottom" : "margin-top";
    }
    const marginFrom = reverse ? "0" : "-" + this.#zoomManager.dipToCSS(this.#sidebarSizeDIP) + "px";
    const marginTo = reverse ? "-" + this.#zoomManager.dipToCSS(this.#sidebarSizeDIP) + "px" : "0";
    this.contentElement.style.setProperty(animatedMarginPropertyName, marginFrom);
    this.contentElement.style.setProperty("overflow", "hidden");
    if (!reverse) {
      suppressUnused(this.#mainElement.offsetWidth);
      suppressUnused(this.#sidebarElement.offsetWidth);
    }
    if (!reverse && this.#sidebarWidget) {
      this.#sidebarWidget.doResize();
    }
    this.contentElement.style.setProperty("transition", animatedMarginPropertyName + " " + animationTime + "ms linear");
    const boundAnimationFrame = animationFrame.bind(this);
    let startTime = null;
    function animationFrame() {
      this.#animationFrameHandle = 0;
      if (!startTime) {
        this.contentElement.style.setProperty(animatedMarginPropertyName, marginTo);
        startTime = window.performance.now();
      } else if (window.performance.now() < startTime + animationTime) {
        if (this.#mainWidget) {
          this.#mainWidget.doResize();
        }
      } else {
        this.#cancelAnimation();
        if (this.#mainWidget) {
          this.#mainWidget.doResize();
        }
        this.dispatchEventToListeners("SidebarSizeChanged" /* SIDEBAR_SIZE_CHANGED */, this.sidebarSize());
        return;
      }
      this.#animationFrameHandle = this.contentElement.window().requestAnimationFrame(boundAnimationFrame);
    }
    this.#animationFrameHandle = this.contentElement.window().requestAnimationFrame(boundAnimationFrame);
  }
  #cancelAnimation() {
    this.contentElement.style.removeProperty("margin-top");
    this.contentElement.style.removeProperty("margin-right");
    this.contentElement.style.removeProperty("margin-bottom");
    this.contentElement.style.removeProperty("margin-left");
    this.contentElement.style.removeProperty("transition");
    this.contentElement.style.removeProperty("overflow");
    if (this.#animationFrameHandle) {
      this.contentElement.window().cancelAnimationFrame(this.#animationFrameHandle);
      this.#animationFrameHandle = 0;
    }
    if (this.#animationCallback) {
      this.#animationCallback();
      this.#animationCallback = null;
    }
  }
  #applyConstraints(sidebarSize, userAction) {
    const totalSize = this.#totalSizeDIP();
    const zoomFactor = this.#constraintsInDip ? 1 : this.#zoomManager.zoomFactor();
    let constraints = this.#sidebarWidget ? this.#sidebarWidget.constraints() : new Geometry2.Constraints();
    let minSidebarSize = this.isVertical() ? constraints.minimum.width : constraints.minimum.height;
    if (!minSidebarSize) {
      minSidebarSize = MinPadding;
    }
    minSidebarSize *= zoomFactor;
    if (this.#sidebarMinimized) {
      sidebarSize = minSidebarSize;
    }
    let preferredSidebarSize = this.isVertical() ? constraints.preferred.width : constraints.preferred.height;
    if (!preferredSidebarSize) {
      preferredSidebarSize = MinPadding;
    }
    preferredSidebarSize *= zoomFactor;
    if (sidebarSize < preferredSidebarSize) {
      preferredSidebarSize = Math.max(sidebarSize, minSidebarSize);
    }
    preferredSidebarSize += zoomFactor;
    constraints = this.#mainWidget ? this.#mainWidget.constraints() : new Geometry2.Constraints();
    let minMainSize = this.isVertical() ? constraints.minimum.width : constraints.minimum.height;
    if (!minMainSize) {
      minMainSize = MinPadding;
    }
    minMainSize *= zoomFactor;
    let preferredMainSize = this.isVertical() ? constraints.preferred.width : constraints.preferred.height;
    if (!preferredMainSize) {
      preferredMainSize = MinPadding;
    }
    preferredMainSize *= zoomFactor;
    const savedMainSize = this.isVertical() ? this.#savedVerticalMainSize : this.#savedHorizontalMainSize;
    if (savedMainSize !== null) {
      preferredMainSize = Math.min(preferredMainSize, savedMainSize * zoomFactor);
    }
    if (userAction) {
      preferredMainSize = minMainSize;
    }
    const totalPreferred = preferredMainSize + preferredSidebarSize;
    if (totalPreferred <= totalSize) {
      return Platform7.NumberUtilities.clamp(sidebarSize, preferredSidebarSize, totalSize - preferredMainSize);
    }
    if (minMainSize + minSidebarSize <= totalSize) {
      const delta = totalPreferred - totalSize;
      const sidebarDelta = delta * preferredSidebarSize / totalPreferred;
      sidebarSize = preferredSidebarSize - sidebarDelta;
      return Platform7.NumberUtilities.clamp(sidebarSize, minSidebarSize, totalSize - minMainSize);
    }
    return Math.max(0, totalSize - minMainSize);
  }
  wasShown() {
    super.wasShown();
    this.#forceUpdateLayout();
    this.#zoomManager.addEventListener("ZoomChanged" /* ZOOM_CHANGED */, this.onZoomChanged, this);
  }
  willHide() {
    super.willHide();
    this.#zoomManager.removeEventListener("ZoomChanged" /* ZOOM_CHANGED */, this.onZoomChanged, this);
  }
  onResize() {
    this.#maybeAutoAdjustOrientation();
    this.#updateLayout();
  }
  onLayout() {
    this.#updateLayout();
  }
  calculateConstraints() {
    if (this.#showMode === "OnlyMain" /* ONLY_MAIN */) {
      return this.#mainWidget ? this.#mainWidget.constraints() : new Geometry2.Constraints();
    }
    if (this.#showMode === "OnlySidebar" /* ONLY_SIDEBAR */) {
      return this.#sidebarWidget ? this.#sidebarWidget.constraints() : new Geometry2.Constraints();
    }
    let mainConstraints = this.#mainWidget ? this.#mainWidget.constraints() : new Geometry2.Constraints();
    let sidebarConstraints = this.#sidebarWidget ? this.#sidebarWidget.constraints() : new Geometry2.Constraints();
    const min = MinPadding;
    if (this.#isVertical) {
      mainConstraints = mainConstraints.widthToMax(min).addWidth(1);
      sidebarConstraints = sidebarConstraints.widthToMax(min);
      return mainConstraints.addWidth(sidebarConstraints).heightToMax(sidebarConstraints);
    }
    mainConstraints = mainConstraints.heightToMax(min).addHeight(1);
    sidebarConstraints = sidebarConstraints.heightToMax(min);
    return mainConstraints.widthToMax(sidebarConstraints).addHeight(sidebarConstraints);
  }
  #maybeAutoAdjustOrientation() {
    if (!this.#autoAdjustOrientation) {
      return;
    }
    const { width, height } = this.contentElement.getBoundingClientRect();
    if (!width || !height) {
      return;
    }
    this.setVertical(width > 600 || height < width);
  }
  #onResizeStart() {
    this.#resizeStartSizeDIP = this.#sidebarSizeDIP;
  }
  #onResizeUpdate(event) {
    const offset = event.data.currentPosition - event.data.startPosition;
    const offsetDIP = this.#zoomManager.cssToDIP(offset);
    const newSizeDIP = this.#secondIsSidebar ? this.#resizeStartSizeDIP - offsetDIP : this.#resizeStartSizeDIP + offsetDIP;
    const constrainedSizeDIP = this.#applyConstraints(newSizeDIP, true);
    this.#savedSidebarSizeDIP = constrainedSizeDIP;
    this.#saveSetting();
    this.#setSidebarSizeDIP(constrainedSizeDIP, false, true);
    if (this.isVertical()) {
      this.#savedVerticalMainSize = this.#totalSizeDIP() - this.#sidebarSizeDIP;
    } else {
      this.#savedHorizontalMainSize = this.#totalSizeDIP() - this.#sidebarSizeDIP;
    }
  }
  #onResizeEnd() {
    this.#resizeStartSizeDIP = 0;
  }
  hideDefaultResizer(noSplitter) {
    this.#noDefaultSplitter = Boolean(noSplitter);
    this.#resizerElement.classList.toggle("hidden", this.#showMode !== "Both" /* BOTH */ || this.#noDefaultSplitter);
    this.uninstallResizer(this.#resizerElement);
    this.#sidebarElement.classList.toggle("no-default-splitter", this.#noDefaultSplitter);
  }
  installResizer(resizerElement) {
    this.#resizerWidget.addElement(resizerElement);
  }
  uninstallResizer(resizerElement) {
    this.#resizerWidget.removeElement(resizerElement);
  }
  toggleResizer(resizer2, on) {
    if (on) {
      this.installResizer(resizer2);
    } else {
      this.uninstallResizer(resizer2);
    }
  }
  setCustomResizers(elements, noSplitter = false) {
    if (elements === null) {
      for (const el of this.#resizerWidget.elements()) {
        if (el !== this.#resizerElement) {
          this.uninstallResizer(el);
        }
      }
      this.#noDefaultSplitter = false;
      this.#resizerElement.classList.toggle("hidden", this.#showMode !== "Both" /* BOTH */);
      this.#sidebarElement.classList.remove("no-default-splitter");
      this.installResizer(this.#resizerElement);
      return;
    }
    this.hideDefaultResizer(noSplitter);
    for (const el of this.#resizerWidget.elements()) {
      if (!elements.includes(el)) {
        this.uninstallResizer(el);
      }
    }
    for (const el of elements) {
      this.installResizer(el);
    }
  }
  #settingForOrientation() {
    const state = this.setting ? this.setting.get() : {};
    const orientationState = this.#isVertical ? state.vertical : state.horizontal;
    return orientationState ?? null;
  }
  #preferredSidebarSizeDIP() {
    let size = this.#savedSidebarSizeDIP;
    if (!size) {
      size = this.#isVertical ? this.#defaultSidebarWidth : this.#defaultSidebarHeight;
      if (0 < size && size < 1) {
        size *= this.#totalSizeDIP();
      }
    }
    return size;
  }
  #restoreSidebarSizeFromSettings() {
    const settingForOrientation = this.#settingForOrientation();
    this.#savedSidebarSizeDIP = settingForOrientation ? settingForOrientation.size : 0;
  }
  #restoreAndApplyShowModeFromSettings() {
    const orientationState = this.#settingForOrientation();
    this.#savedShowMode = orientationState?.showMode ? orientationState.showMode : this.#showMode;
    this.#showMode = this.#savedShowMode;
    switch (this.#savedShowMode) {
      case "Both" /* BOTH */:
        this.showBoth();
        break;
      case "OnlyMain" /* ONLY_MAIN */:
        this.hideSidebar();
        break;
      case "OnlySidebar" /* ONLY_SIDEBAR */:
        this.hideMain();
        break;
    }
  }
  #saveShowModeToSettings() {
    this.#savedShowMode = this.#showMode;
    this.#saveSetting();
  }
  #saveSetting() {
    if (!this.setting) {
      return;
    }
    const state = this.setting.get();
    const orientationState = (this.#isVertical ? state.vertical : state.horizontal) || {};
    orientationState.size = this.#savedSidebarSizeDIP;
    if (this.#shouldSaveShowMode) {
      orientationState.showMode = this.#savedShowMode;
    }
    if (this.#isVertical) {
      state.vertical = orientationState;
    } else {
      state.horizontal = orientationState;
    }
    this.setting.set(state);
  }
  #forceUpdateLayout() {
    this.#sidebarSizeDIP = -1;
    this.#updateLayout();
  }
  onZoomChanged() {
    this.#forceUpdateLayout();
  }
  createShowHideSidebarButton(showTitle, hideTitle, shownString, hiddenString, jslogContext) {
    this.#showSidebarButtonTitle = showTitle;
    this.#hideSidebarButtonTitle = hideTitle;
    this.#shownSidebarString = shownString;
    this.#hiddenSidebarString = hiddenString;
    this.#showHideSidebarButton = new ToolbarButton("", "right-panel-open");
    this.#showHideSidebarButton.addEventListener(ToolbarButton.Events.CLICK, buttonClicked, this);
    if (jslogContext) {
      this.#showHideSidebarButton.element.setAttribute(
        "jslog",
        `${VisualLogging4.toggleSubpane().track({ click: true }).context(jslogContext)}`
      );
    }
    this.#updateShowHideSidebarButton();
    function buttonClicked() {
      this.toggleSidebar();
    }
    return this.#showHideSidebarButton;
  }
  /**
   * @returns true if this call makes the sidebar visible, and false otherwise.
   */
  toggleSidebar() {
    if (this.#showMode !== "Both" /* BOTH */) {
      this.showBoth(true);
      if (this.#shownSidebarString) {
        LiveAnnouncer.alert(this.#shownSidebarString);
      }
      return true;
    }
    this.hideSidebar(true);
    if (this.#hiddenSidebarString) {
      LiveAnnouncer.alert(this.#hiddenSidebarString);
    }
    return false;
  }
  #updateShowHideSidebarButton() {
    if (!this.#showHideSidebarButton) {
      return;
    }
    const sidebarHidden = this.#showMode === "OnlyMain" /* ONLY_MAIN */;
    let glyph = "";
    if (sidebarHidden) {
      glyph = this.isVertical() ? this.isSidebarSecond() ? "right-panel-open" : "left-panel-open" : this.isSidebarSecond() ? "bottom-panel-open" : "top-panel-open";
    } else {
      glyph = this.isVertical() ? this.isSidebarSecond() ? "right-panel-close" : "left-panel-close" : this.isSidebarSecond() ? "bottom-panel-close" : "top-panel-close";
    }
    this.#showHideSidebarButton.setGlyph(glyph);
    this.#showHideSidebarButton.setTitle(sidebarHidden ? this.#showSidebarButtonTitle : this.#hideSidebarButtonTitle);
  }
};
var SplitWidgetElement = class extends WidgetElement {
  static observedAttributes = ["direction", "sidebar-position", "sidebar-initial-size", "show", "resizer", "no-splitter"];
  #resizerObserver = new MutationObserver((records) => {
    if (this.#hasRelevantResizerMutation(records)) {
      this.#syncResizers();
    }
  });
  #observedResizerTarget = null;
  #resolvedResizerElements = /* @__PURE__ */ new Set();
  #hasCustomResizers = false;
  constructor() {
    super();
    registerWidgetConfig(this, widgetConfig((element) => {
      const splitElement = element;
      const vertical = element.getAttribute("direction") === "column";
      const autoAdjustOrientation = element.getAttribute("direction") === "auto";
      const secondIsSidebar = element.getAttribute("sidebar-position") === "second";
      const settingName = element.getAttribute("name") ?? void 0;
      const sidebarSize = parseFloat(element.getAttribute("sidebar-initial-size") || "");
      const sidebarWidth = parseFloat(element.getAttribute("sidebar-initial-width") || "");
      const sidebarHeight = parseFloat(element.getAttribute("sidebar-initial-height") || "");
      const fallbackSize = !isNaN(sidebarSize) ? sidebarSize : 200;
      const defaultSidebarWidth = !isNaN(sidebarWidth) ? sidebarWidth : fallbackSize;
      const defaultSidebarHeight = !isNaN(sidebarHeight) ? sidebarHeight : fallbackSize;
      const widget2 = new SplitWidget(
        vertical,
        secondIsSidebar,
        settingName,
        defaultSidebarWidth,
        defaultSidebarHeight,
        element.hasAttribute("constraints-in-dip"),
        splitElement
      );
      if (element.getAttribute("sidebar-initial-size") === "minimized") {
        widget2.setSidebarMinimized(true);
      }
      if (autoAdjustOrientation) {
        widget2.setAutoAdjustOrientation(true);
      }
      const show = element.getAttribute("show");
      if (show === "main") {
        widget2.hideSidebar();
      } else if (show === "sidebar") {
        widget2.hideMain();
      }
      splitElement.#syncResizers(widget2);
      widget2.addEventListener("ShowModeChanged" /* SHOW_MODE_CHANGED */, () => {
        element.dispatchEvent(new CustomEvent("change", { detail: widget2.showMode() }));
      });
      return widget2;
    }));
  }
  controlsChildWidget(child) {
    const splitWidget = this.getWidget();
    const childWidget = Widget.get(child);
    return Boolean(splitWidget && childWidget && (splitWidget.mainWidget() === childWidget || splitWidget.sidebarWidget() === childWidget));
  }
  connectedCallback() {
    super.connectedCallback();
    this.#syncResizers();
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.#disconnectResizerObserver();
    this.#syncResizers();
  }
  #disconnectResizerObserver() {
    this.#resizerObserver.disconnect();
    this.#observedResizerTarget = null;
  }
  #updateResizerObserver(needsExternalScope) {
    if (!this.isConnected || !this.hasAttribute("resizer")) {
      this.#disconnectResizerObserver();
      return;
    }
    const target = needsExternalScope ? this.parentElement?.closest("devtools-split-view") ?? this.getRootNode() : this;
    if (this.#observedResizerTarget === target) {
      return;
    }
    this.#resizerObserver.disconnect();
    this.#observedResizerTarget = target;
    this.#resizerObserver.observe(target, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: ["id"]
    });
  }
  #hasRelevantResizerMutation(records) {
    const resizerAttr = this.getAttribute("resizer");
    if (!resizerAttr) {
      return false;
    }
    const ids = new Set(resizerAttr.split(/\s+/).filter(Boolean));
    if (ids.size === 0) {
      return false;
    }
    const selector = [...ids].map((id2) => `#${CSS.escape(id2)}`).join(",");
    const nodeTouchesResizer = (node) => {
      if (!(node instanceof Element)) {
        return false;
      }
      if (node.id && ids.has(node.id) || this.#resolvedResizerElements.has(node)) {
        return true;
      }
      for (const tracked of this.#resolvedResizerElements) {
        if (node.contains(tracked)) {
          return true;
        }
      }
      return Boolean(node.querySelector(selector));
    };
    for (const record of records) {
      if (record.type === "attributes") {
        const target = record.target;
        if (record.oldValue && ids.has(record.oldValue) || target instanceof Element && (target.id && ids.has(target.id) || this.#resolvedResizerElements.has(target))) {
          return true;
        }
        continue;
      }
      for (const node of record.addedNodes) {
        if (nodeTouchesResizer(node)) {
          return true;
        }
      }
      for (const node of record.removedNodes) {
        if (nodeTouchesResizer(node)) {
          return true;
        }
      }
    }
    return false;
  }
  #syncResizers(widget2 = Widget.get(this)) {
    if (!widget2) {
      this.#updateResizerObserver(this.hasAttribute("resizer"));
      return;
    }
    const resizerAttr = this.isConnected ? this.getAttribute("resizer") : null;
    if (resizerAttr === null) {
      this.#resolvedResizerElements.clear();
      this.#disconnectResizerObserver();
      if (this.#hasCustomResizers) {
        this.#hasCustomResizers = false;
        widget2.setCustomResizers(null);
      }
      return;
    }
    this.#hasCustomResizers = true;
    const ids = resizerAttr.split(/\s+/).filter(Boolean);
    const root = this.getRootNode();
    const parentSplit = this.parentElement?.closest("devtools-split-view") ?? null;
    const resolvedMatches = /* @__PURE__ */ new Set();
    const elements = [];
    let needsExternalScope = false;
    for (const id2 of ids) {
      const selector = `#${CSS.escape(id2)}`;
      let match = this.querySelector(selector);
      if (match && match.closest("devtools-split-view") !== this) {
        match = null;
      }
      if (!match) {
        needsExternalScope = true;
        if (root instanceof Document || root instanceof ShadowRoot || root instanceof Element) {
          const candidate = root.querySelector(selector);
          if (candidate && candidate.closest("devtools-split-view") === parentSplit) {
            match = candidate;
          }
        }
      }
      if (match) {
        resolvedMatches.add(match);
        elements.push(match instanceof WidgetElement ? match.resizerElement() : match);
      }
    }
    this.#resolvedResizerElements = resolvedMatches;
    this.#updateResizerObserver(needsExternalScope);
    widget2.setCustomResizers(elements, this.hasAttribute("no-splitter"));
  }
  attributeChangedCallback(name, _oldValue, newValue) {
    if (name === "resizer" || name === "no-splitter") {
      this.#syncResizers();
      return;
    }
    const widget2 = Widget.get(this);
    if (!widget2) {
      return;
    }
    if (name === "direction") {
      widget2.setVertical(newValue === "column");
      widget2.setAutoAdjustOrientation(newValue === "auto");
    } else if (name === "sidebar-position") {
      widget2.setSecondIsSidebar(newValue === "second");
    } else if (name === "show") {
      if (newValue === "main") {
        if (widget2.showMode() !== "OnlyMain" /* ONLY_MAIN */) {
          widget2.hideSidebar();
        }
      } else if (newValue === "sidebar") {
        if (widget2.showMode() !== "OnlySidebar" /* ONLY_SIDEBAR */) {
          widget2.hideMain();
        }
      } else if (newValue === "both" || newValue === null) {
        if (widget2.showMode() !== "Both" /* BOTH */) {
          widget2.showBoth();
        }
      }
    }
  }
};
customElements.define("devtools-split-view", SplitWidgetElement);
var ShowMode = /* @__PURE__ */ ((ShowMode2) => {
  ShowMode2["BOTH"] = "Both";
  ShowMode2["ONLY_MAIN"] = "OnlyMain";
  ShowMode2["ONLY_SIDEBAR"] = "OnlySidebar";
  return ShowMode2;
})(ShowMode || {});
var Events5 = /* @__PURE__ */ ((Events12) => {
  Events12["SIDEBAR_SIZE_CHANGED"] = "SidebarSizeChanged";
  Events12["SHOW_MODE_CHANGED"] = "ShowModeChanged";
  return Events12;
})(Events5 || {});
var MinPadding = 20;
var suppressUnused = function(_value) {
};

// ../../front_end/ui/legacy/TabbedPane.ts
var TabbedPane_exports = {};
__export(TabbedPane_exports, {
  Events: () => Events6,
  TabbedPane: () => TabbedPane,
  TabbedPaneElement: () => TabbedPaneElement,
  TabbedPaneTab: () => TabbedPaneTab
});
import * as Common8 from "../../core/common/common.js";
import * as i18n7 from "../../core/i18n/i18n.js";
import * as Platform8 from "../../core/platform/platform.js";
import * as Buttons2 from "../components/buttons/buttons.js";
import { nothing as nothing3, render as render2 } from "../lit/lit.js";
import * as VisualLogging5 from "../visual_logging/visual_logging.js";
import * as Geometry3 from "../geometry/geometry.js";
import { createIcon, Icon } from "../kit/kit.js";

// gen/front_end/ui/legacy/tabbedPane.css.js
var tabbedPane_css_default = `/*
 * Copyright (C) 2006, 2007, 2008 Apple Inc.  All rights reserved.
 * Copyright (C) 2009 Anthony Ricaud <rik@webkit.org>
 * Copyright (C) 2011 Google Inc. All rights reserved.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are
 * met:
 *
 * 1. Redistributions of source code must retain the above copyright
 * notice, this list of conditions and the following disclaimer.
 *
 * 2. Redistributions in binary form must reproduce the above
 * copyright notice, this list of conditions and the following disclaimer
 * in the documentation and/or other materials provided with the
 * distribution.
 *
 * THIS SOFTWARE IS PROVIDED BY GOOGLE INC. AND ITS CONTRIBUTORS
 * "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
 * LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
 * A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL GOOGLE INC.
 * OR ITS CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
 * SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
 * LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
 * DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
 * THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

:host {
  background-color: var(--override-tabbed-pane-background-color);
}

.tabbed-pane {
  flex: auto;
  overflow: hidden;
}

.tabbed-pane-content {
  position: relative;
  overflow: auto;
  flex: auto;
  display: flex;
  flex-direction: column;
}

.tabbed-pane-content.has-no-tabs {
  background-color: var(--sys-color-cdt-base-container);
}

.tabbed-pane-placeholder {
  text-align: center;
  align-content: center;
}

.tabbed-pane-header {
  display: flex;
  /* 28px standard toolbar height (--sys-size-12) minus 1px bottom border (--sys-size-1). */
  flex: 0 0 calc(var(--sys-size-12) - var(--sys-size-1));
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  overflow: visible;
  width: 100%;
  background-color: var(--app-color-toolbar-background);

  & > * {
    cursor: initial;
  }
}

.tabbed-pane-header-contents {
  flex: auto;
  pointer-events: none;
  margin-left: 0;
  position: relative;
  cursor: default;
  anchor-scope: --tabbed-pane-selected-tab;
}

.tabbed-pane-header-contents > * {
  pointer-events: initial;
}

.tabbed-pane-header-tab-icon {
  min-width: var(--sys-size-7);
  display: flex;
  align-items: center;
  margin-right: var(--sys-size-2);
}

.tabbed-pane-header-tab-slot-container {
  /* Always take the size of the slotted content, which is what gets measured. */
  flex: none;
}

.tabbed-pane-header-tab-suffix-element {
  height: var(--sys-size-8);
  width: var(--sys-size-8);
  padding-left: var(--sys-size-2);
  align-content: center;

  &:has(.badge) {
    width: fit-content;
    margin-left: var(--sys-size-2);
  }

  &:has(.status-dot) {
    /* 6px (.status-dot width) + 2px (padding-left) + 1px (.status-dot margin-left) */
    width: calc(var(--sys-size-4) + var(--sys-size-2) + var(--sys-size-1));
  }
}

.badge {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  height: var(--sys-size-7);
  min-width: var(--sys-size-7);
  width: fit-content;
  padding: 0 var(--sys-size-3);
  line-height: var(--sys-size-7);
  border-radius: var(--sys-shape-corner-full);
  margin-left: var(--sys-size-2);
  background-color: var(--sys-color-primary);
  color: var(--sys-color-on-primary);
  font-size: var(--sys-typescale-body5-size);
  font-weight: var(--ref-typeface-weight-bold);

  &.primary {
    background: var(--sys-color-cdt-base-container);
    color: var(--sys-color-primary);
    border: var(--sys-size-1) solid var(--sys-color-primary);
    font-weight: normal;
  }
}

.status-dot {
  height: var(--sys-size-4);
  width: var(--sys-size-4);
  border-radius: var(--sys-shape-corner-full);
  background-color: var(--sys-color-purple-bright);
  margin-left: var(--sys-size-1);
  justify-self: center;
  position: relative;
  /* Nudge the dot 1px down to optically align it with the tab title. */
  top: var(--sys-size-1);
}

.tabbed-pane-header-tab {
  /* For the outline of dot icons. Custom properties are inherited by slotted icons as well. */
  --icon-gap-default: var(--icon-gap-toolbar);

  font: var(--sys-typescale-body4-medium);
  color: var(--sys-color-on-surface-subtle);
  height: var(--sys-size-12);
  float: left;
  padding: 0 var(--sys-size-5);
  white-space: nowrap;
  cursor: default;
  display: flex;
  align-items: center;

  &:hover {
    --icon-gap-default: var(--icon-gap-toolbar-hover);
  }
}

.tabbed-pane-header-tab.closeable {
  padding-right: var(--sys-size-3);
}

.tabbed-pane-header-tab:not(.vertical-tab-layout):hover,
.tabbed-pane-shadow .tabbed-pane-header-tab:focus-visible {
  color: var(--sys-color-on-surface);
  background-color: var(--sys-color-state-hover-on-subtle);
}

.tabbed-pane-header-tab-title {
  text-overflow: ellipsis;
  overflow: hidden;
}

.tabbed-pane-header-tab.measuring {
  visibility: hidden;
}

.tabbed-pane-header-tab.selected {
  border-bottom: none;
  color: var(--sys-color-primary);
  anchor-name: --tabbed-pane-selected-tab;
}

.tabbed-pane-header-tab.selected.dragging {
  --override-dragging-box-shadow-color: rgb(0 0 0 / 37%);

  position: relative;
  box-shadow: 0 var(--sys-size-1) var(--sys-size-3) 0 var(--override-dragging-box-shadow-color);
  background-color: var(--app-color-toolbar-background);
}

.theme-with-dark-background .tabbed-pane-header-tab.dragging,
:host-context(.theme-with-dark-background) .tabbed-pane-header-tab.dragging {
  --override-dragging-box-shadow-color: rgb(230 230 230 / 37%);
}

.tabbed-pane-header-tab .tabbed-pane-close-button {
  visibility: hidden;
}

.tabbed-pane-header-tab:hover .tabbed-pane-close-button,
.tabbed-pane-header-tab.selected .tabbed-pane-close-button {
  visibility: visible;
}

.tabbed-pane-header-tabs-drop-down-container {
  float: left;
  opacity: 80%;
  display: flex;
  align-items: center;
  height: 100%;
}

.tabbed-pane-header-tabs-drop-down-container > .chevron-icon:hover,
.tabbed-pane-header-tabs-drop-down-container > .chevron-icon:focus-visible {
  color: var(--icon-default-hover);
}

.tabbed-pane-header-tabs-drop-down-container:hover,
.tabbed-pane-header-tabs-drop-down-container:focus-visible {
  background-color: var(--sys-color-state-hover-on-subtle);
}

.tabbed-pane-header-tabs-drop-down-container.measuring {
  visibility: hidden;
}

.tabbed-pane-header-tabs-drop-down-container:active {
  opacity: 80%;
}
/* Web page style */

.tabbed-pane-shadow.vertical-tab-layout {
  flex-direction: row !important; /* stylelint-disable-line declaration-no-important */
}

.tabbed-pane-shadow.vertical-tab-layout .tabbed-pane-header {
  background-color: transparent;
  border: none transparent !important; /* stylelint-disable-line declaration-no-important */
  width: auto;
  flex: 0 0 auto;
  flex-direction: column;
  padding-top: var(--sys-size-3);
  overflow: hidden;
}

.tabbed-pane-shadow.vertical-tab-layout .tabbed-pane-content {
  padding-top: var(--sys-size-10);
  overflow-x: hidden;

  slot::slotted(.widget) {
    /* '!important' in order to overwrite the slotted widget's 'overflow-auto' class.
    This prevents the focus-ring of selectable elements from being cut off. */
    overflow: visible !important; /* stylelint-disable-line declaration-no-important */
  }
}

.tabbed-pane-shadow.vertical-tab-layout .tabbed-pane-header-contents {
  margin: 0;
  overflow: hidden auto;
  /* Override base \\'pointer-events: none\\' so wheel and scrollbar scrolling work. */
  pointer-events: auto;
}

.tabbed-pane-shadow.vertical-tab-layout .tabbed-pane-header-tabs {
  display: flex;
  flex-direction: column;
  width: var(--sys-size-24);
  margin-right: var(--sys-size-5);
  /* Leave room for the focus ring so the scroll container does not clip it. */
  padding: var(--sys-size-2) 0 var(--sys-size-5);
}

.tabbed-pane-shadow.vertical-tab-layout .tabbed-pane-header-tab {
  height: var(--sys-size-12);
  padding: 0 var(--sys-size-8) 0 var(--sys-size-7);
  border-radius: 0 var(--sys-shape-corner-full) var(--sys-shape-corner-full) 0;
  color: var(--sys-color-on-surface);
  position: relative;

  & > .tabbed-pane-header-tab-icon {
    margin: 0;
    margin-right: var(--sys-size-6);
  }

  &.selected {
    color: var(--app-color-navigation-drawer-label-selected);
    background-color: var(--app-color-navigation-drawer-background-selected);

    & > .tabbed-pane-header-tab-icon devtools-icon {
      color: var(--app-color-navigation-drawer-label-selected);
    }

    & > .tabbed-pane-header-tab-icon slot::slotted(devtools-icon) {
      color: var(--app-color-navigation-drawer-label-selected);
    }
  }

  &:focus-visible {
    outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
  }

  &:active::before {
    background-color: var(--sys-color-state-ripple-neutral-on-subtle);
    content: "";
    height: 100%;
    width: 100%;
    border-radius: inherit;
    position: absolute;
    top: 0;
    left: 0;
  }
}

.tabbed-pane-header-contents.has-selected-tab:not(:has(.tabbed-pane-header-tab.selected))
  > .tabbed-pane-header-tabs-drop-down-container {
  anchor-name: --tabbed-pane-selected-tab;
}

.tabbed-pane-tab-slider {
  /* 2px indicator above header + 1px border-bottom overlap (3px total). */
  height: calc(var(--sys-size-2) + var(--sys-size-1));
  position: absolute;
  position-anchor: --tabbed-pane-selected-tab;
  bottom: calc(-1 * var(--sys-size-1));
  left: anchor(left, 0);
  width: anchor-size(width, 0);
  background-color: var(--sys-color-primary);
  border-radius: var(--sys-shape-corner-full) var(--sys-shape-corner-full) 0 0;
  transform-origin: 0 100%;
  transition: left 150ms cubic-bezier(0, 0, 0.2, 1);
  pointer-events: none;
}

@media (resolution >= 1.5dppx) {
  .tabbed-pane-tab-slider {
    transform: scaleY(0.75);
  }
}

.tabbed-pane-shadow.vertical-tab-layout .tabbed-pane-tab-slider,
.tabbed-pane-header-contents:not(.has-selected-tab) > .tabbed-pane-tab-slider,
.tabbed-pane-header-contents:has(.tabbed-pane-header-tab.dragging) > .tabbed-pane-tab-slider {
  display: none;
}

.tabbed-pane-header-tab.disabled {
  opacity: 50%;
  pointer-events: none;
}

.tabbed-pane-left-toolbar {
  margin-right: calc(-1 * var(--sys-size-3));
  flex: none;

  &::slotted(*) {
    flex: none;
  }
}

.tabbed-pane-right-toolbar {
  margin-left: calc(-1 * var(--sys-size-3));
  flex: none;
  container-name: tabbed-pane-right-toolbar;

  &::slotted(*) {
    flex: none;
  }
}

.preview-icon {
  --override-tabbed-pane-preview-icon-color: var(--icon-default);

  width: var(--sys-size-8);
  height: var(--sys-size-8);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-left: var(--sys-size-2);
  flex-shrink: 0;

  devtools-icon {
    color: var(--override-tabbed-pane-preview-icon-color);
  }
}

@media (forced-colors: active) {
  .tabbed-pane-tab-slider {
    forced-color-adjust: none;
    background-color: Highlight;
  }

  .tabbed-pane-header {
    forced-color-adjust: none;
    border-bottom: var(--sys-size-1) solid transparent;
    background-color: ButtonFace;
  }

  .tabbed-pane-header-contents .tabbed-pane-header-tabs .tabbed-pane-header-tab {
    background: ButtonFace;
    color: ButtonText;
  }

  .tabbed-pane-header-tabs .tabbed-pane-header-tab:hover,
  .tabbed-pane-header-tabs .tabbed-pane-shadow .tabbed-pane-header-tab:focus-visible {
    background-color: Highlight;
    color: HighlightText;
  }

  .tabbed-pane-header-tab .tabbed-pane-header-tab-title {
    color: inherit;
  }

  .tabbed-pane-header-contents .tabbed-pane-header-tabs .tabbed-pane-header-tab.selected,
  .tabbed-pane-header-contents .tabbed-pane-header-tabs .tabbed-pane-header-tab.selected:focus-visible {
    background-color: Highlight;
    color: HighlightText;
  }

  .tabbed-pane-header-tab:hover .tabbed-pane-close-button,
  .tabbed-pane-shadow .tabbed-pane-header-tab:focus-visible .tabbed-pane-close-button {
    color: HighlightText;
  }

  .tabbed-pane-header-tabs-drop-down-container {
    opacity: 100%;
  }

  .tabbed-pane-header-tabs-drop-down-container:hover,
  .tabbed-pane-header-tabs-drop-down-container:focus-visible {
    background-color: Highlight;
  }

  .tabbed-pane-header-tabs-drop-down-container > .chevron-icon {
    color: ButtonText;
  }

  .tabbed-pane-header-tabs-drop-down-container:hover > .chevron-icon,
  .tabbed-pane-header-tabs-drop-down-container:focus-visible > .chevron-icon {
    color: HighlightText;
  }

  .tabbed-pane-header-tabs .tabbed-pane-header-tab .preview-icon {
    --override-tabbed-pane-preview-icon-color: ButtonText;
  }

  .tabbed-pane-header-tab.selected .preview-icon,
  .tabbed-pane-header-tab:hover .preview-icon {
    --override-tabbed-pane-preview-icon-color: HighlightText;
  }

  .close-button {
    forced-color-adjust: none;
  }

  .close-button:hover,
  .close-button:active {
    background-color: Highlight;
  }
}

/*# sourceURL=${import.meta.resolve("./tabbedPane.css")} */`;

// ../../front_end/ui/legacy/Tooltip.ts
var Tooltip_exports = {};
__export(Tooltip_exports, {
  Tooltip: () => Tooltip
});
var Tooltip = class {
  static install(element, tooltipContent) {
    element.title = tooltipContent || "";
  }
  static installWithActionBinding(element, tooltipContent, actionId) {
    let description = tooltipContent;
    const shortcuts = ShortcutRegistry.instance().shortcutsForAction(actionId);
    for (const shortcut of shortcuts) {
      description += ` - ${shortcut.title()}`;
    }
    element.title = description;
  }
};

// ../../front_end/ui/legacy/TabbedPane.ts
var UIStrings4 = {
  /**
   * @description Tooltip and accessible label for the more tabs dropdown button in a tab strip.
   */
  moreTabs: "More tabs",
  /**
   * @description Tooltip text and accessible label for the close button on a tab in a tab strip.
   * @example {Console} PH1
   */
  closeS: "Close {PH1}",
  /**
   * @description Context menu item to close the selected tab in a tab strip.
   */
  close: "Close",
  /**
   * @description Context menu item to close other tabs in a tab strip.
   */
  closeOthers: "Close others",
  /**
   * @description Context menu item to close all tabs to the right of the selected tab in a tab strip.
   */
  closeTabsToTheRight: "Close tabs to the right",
  /**
   * @description Context menu item to close all tabs in a tab strip.
   */
  closeAll: "Close all",
  /**
   * @description Tooltip text and accessible label indicating that a tab contains a preview feature.
   */
  previewFeature: "Preview feature",
  /**
   * @description Context menu item to move a tab to the right in a tab strip.
   */
  moveTabRight: "Move right",
  /**
   * @description Context menu item to move a tab to the left in a tab strip.
   */
  moveTabLeft: "Move left"
};
var str_4 = i18n7.i18n.registerUIStrings("ui/legacy/TabbedPane.ts", UIStrings4);
var i18nString4 = i18n7.i18n.getLocalizedString.bind(void 0, str_4);
var TabbedPaneBase = Common8.ObjectWrapper.eventMixin(
  VBox
);
var TabbedPane = class extends TabbedPaneBase {
  #headerElement;
  headerContentsElement;
  tabsElement;
  #contentElement;
  #tabs;
  tabsHistory;
  tabsById;
  currentTabLocked;
  autoSelectFirstItemOnShow;
  triggerDropDownTimeout;
  dropDownButton;
  currentDevicePixelRatio;
  shrinkableTabs;
  verticalTabLayout;
  closeableTabs;
  delegate;
  currentTab;
  placeholderElement;
  focusedPlaceholderElement;
  placeholderContainerElement;
  lastSelectedOverflowTab;
  measuredDropDownButtonWidth;
  #leftToolbar;
  #rightToolbar;
  #trailingSlot;
  #compactToolbar = false;
  #appliedCompactToolbar = false;
  #lastHeaderContentsWidth;
  #headerResizeObserver = new ResizeObserver((entries) => {
    const entry = entries[entries.length - 1];
    const width = entry?.borderBoxSize?.[0]?.inlineSize ?? entry?.contentRect.width;
    const height = entry?.borderBoxSize?.[0]?.blockSize ?? entry?.contentRect.height;
    if (width !== void 0 && (width > 0 || height !== void 0 && height > 0) && !this.verticalTabLayout) {
      const compactThreshold = (this.measuredDropDownButtonWidth || 26) + 10;
      if (!this.#compactToolbar && width < compactThreshold) {
        this.#compactToolbar = true;
      } else if (this.#compactToolbar && width > compactThreshold + 200) {
        this.#compactToolbar = false;
      }
    }
    if (width !== void 0 && width === this.#lastHeaderContentsWidth && this.#compactToolbar === this.#appliedCompactToolbar) {
      return;
    }
    this.requestUpdate();
  });
  #lastDispatchedHiddenTabIds = "";
  #overflowPriorityTabIds = [];
  #scrollSelectedTabIntoView = false;
  #zoomManager = ZoomManager.instance();
  allowTabReorder;
  automaticReorder;
  constructor(element) {
    super(element, { useShadowDom: true });
    this.registerRequiredCSS(tabbedPane_css_default);
    this.element.classList.add("tabbed-pane");
    this.contentElement.classList.add("tabbed-pane-shadow");
    this.element.classList.add("flex-auto", "vbox");
    this.contentElement.classList.add("flex-auto", "vbox");
    this.contentElement.tabIndex = -1;
    this.setDefaultFocusedElement(this.contentElement);
    this.#headerElement = this.contentElement.createChild("div", "tabbed-pane-header");
    const leftSlot = document.createElement("slot");
    leftSlot.name = "left";
    leftSlot.classList.add("tabbed-pane-left-toolbar");
    this.#headerElement.appendChild(leftSlot);
    this.headerContentsElement = this.#headerElement.createChild("div", "tabbed-pane-header-contents");
    const rightSlot = document.createElement("slot");
    rightSlot.name = "right";
    rightSlot.classList.add("tabbed-pane-right-toolbar");
    this.#headerElement.appendChild(rightSlot);
    this.tabsElement = this.headerContentsElement.createChild("div", "tabbed-pane-header-tabs");
    this.headerContentsElement.createChild("div", "tabbed-pane-tab-slider");
    this.#trailingSlot = document.createElement("slot");
    this.#trailingSlot.name = "trailing-button";
    this.#trailingSlot.classList.add("tabbed-pane-trailing-button");
    this.headerContentsElement.appendChild(this.#trailingSlot);
    this.#trailingSlot.addEventListener("slotchange", () => this.requestUpdate());
    this.tabsElement.setAttribute("role", "tablist");
    this.tabsElement.addEventListener("keydown", this.keyDown.bind(this), false);
    this.#contentElement = this.contentElement.createChild("div", "tabbed-pane-content");
    this.#contentElement.createChild("slot");
    this.#tabs = [];
    this.tabsHistory = [];
    this.tabsById = /* @__PURE__ */ new Map();
    this.currentTabLocked = false;
    this.autoSelectFirstItemOnShow = true;
    this.triggerDropDownTimeout = null;
    this.dropDownButton = this.createDropDownButton();
    this.currentDevicePixelRatio = window.devicePixelRatio;
  }
  setAccessibleName(name) {
    setLabel(this.tabsElement, name);
  }
  setCurrentTabLocked(locked) {
    this.currentTabLocked = locked;
    this.#headerElement.classList.toggle("locked", this.currentTabLocked);
  }
  setAutoSelectFirstItemOnShow(autoSelect) {
    this.autoSelectFirstItemOnShow = autoSelect;
  }
  get visibleView() {
    return this.currentTab ? this.currentTab.view : null;
  }
  tabIds() {
    return this.#tabs.map((tab) => tab.id);
  }
  tabIndex(tabId) {
    return this.#tabs.findIndex((tab) => tab.id === tabId);
  }
  tabViews() {
    return this.#tabs.map((tab) => tab.view);
  }
  tabView(tabId) {
    const tab = this.tabsById.get(tabId);
    return tab ? tab.view : null;
  }
  get selectedTabId() {
    return this.currentTab ? this.currentTab.id : null;
  }
  setShrinkableTabs(shrinkableTabs) {
    this.shrinkableTabs = shrinkableTabs;
  }
  makeVerticalTabLayout() {
    this.verticalTabLayout = true;
    this.contentElement.classList.add("vertical-tab-layout");
    this.invalidateConstraints();
  }
  setCloseableTabs(closeableTabs) {
    this.closeableTabs = closeableTabs;
  }
  #focusHeader = false;
  get focusHeader() {
    return this.#focusHeader;
  }
  set focusHeader(focusHeader) {
    this.#focusHeader = focusHeader;
  }
  focus() {
    if (this.#focusHeader) {
      this.performUpdate();
      this.focusSelectedTabHeader();
      return;
    }
    if (this.visibleView) {
      this.visibleView.focus();
    } else {
      this.contentElement.focus();
    }
  }
  focusSelectedTabHeader() {
    const selectedTab = this.currentTab;
    if (selectedTab) {
      selectedTab.tabElement.focus();
    }
  }
  headerElement() {
    return this.#headerElement;
  }
  tabbedPaneContentElement() {
    return this.#contentElement;
  }
  setTabDelegate(delegate) {
    const tabs = this.#tabs.slice();
    for (let i = 0; i < tabs.length; ++i) {
      tabs[i].setDelegate(delegate);
    }
    this.delegate = delegate;
  }
  appendTab(id2, tabTitle, view, tabTooltip, userGesture, isCloseable, isPreviewFeature, index, jslogContext) {
    const closeable = typeof isCloseable === "boolean" ? isCloseable : Boolean(this.closeableTabs);
    const tab = new TabbedPaneTab(this, id2, tabTitle, closeable, Boolean(isPreviewFeature), view, tabTooltip, jslogContext);
    tab.setDelegate(this.delegate);
    console.assert(!this.tabsById.has(id2), `Tabbed pane already contains a tab with id '${id2}'`);
    this.tabsById.set(id2, tab);
    tab.tabElement.tabIndex = -1;
    tab.tabElement.setAttribute(
      "jslog",
      `${VisualLogging5.panelTabHeader().track({ click: true, drag: true }).context(tab.jslogContext)}`
    );
    if (index !== void 0) {
      this.#tabs.splice(index, 0, tab);
    } else {
      this.#tabs.push(tab);
    }
    this.tabsHistory.push(tab);
    if (this.tabsHistory[0] === tab && this.isShowing() && this.autoSelectFirstItemOnShow) {
      this.selectTab(tab.id, userGesture);
    }
    this.requestUpdate();
  }
  closeTab(id2, userGesture) {
    this.closeTabs([id2], userGesture);
  }
  closeTabs(ids, userGesture) {
    if (ids.length === 0) {
      return;
    }
    const focused = this.hasFocus();
    for (let i = 0; i < ids.length; ++i) {
      this.#closeTab(ids[i], userGesture);
    }
    this.requestUpdate();
    if (this.tabsHistory.length) {
      this.selectTab(this.tabsHistory[0].id, false);
    }
    if (focused) {
      this.focus();
    }
  }
  #closeTab(id2, userGesture) {
    const tab = this.tabsById.get(id2);
    if (!tab) {
      return;
    }
    if (userGesture && !tab.closeable) {
      return;
    }
    if (this.currentTab?.id === id2) {
      this.hideCurrentTab();
    }
    this.tabsById.delete(id2);
    this.tabsHistory.splice(this.tabsHistory.indexOf(tab), 1);
    this.#tabs.splice(this.#tabs.indexOf(tab), 1);
    if (this.lastSelectedOverflowTab === tab) {
      delete this.lastSelectedOverflowTab;
    }
    if (tab.shown) {
      this.hideTabElement(tab);
    }
    tab.clearSlots();
    const eventData = { tabId: id2, view: tab.view, isUserGesture: userGesture };
    this.dispatchEventToListeners("TabClosed" /* TabClosed */, eventData);
    return true;
  }
  hasTab(tabId) {
    return this.tabsById.has(tabId);
  }
  otherTabs(id2) {
    const result = [];
    for (let i = 0; i < this.#tabs.length; ++i) {
      if (this.#tabs[i].id !== id2) {
        result.push(this.#tabs[i].id);
      }
    }
    return result;
  }
  tabsToTheRight(id2) {
    let index = -1;
    for (let i = 0; i < this.#tabs.length; ++i) {
      if (this.tabs[i].id === id2) {
        index = i;
        break;
      }
    }
    if (index === -1) {
      return [];
    }
    return this.#tabs.slice(index + 1).map(function(tab) {
      return tab.id;
    });
  }
  viewHasFocus() {
    if (this.visibleView?.hasFocus()) {
      return true;
    }
    const root = this.contentElement.getComponentRoot();
    return root instanceof Document && this.contentElement === root.activeElement;
  }
  selectTab(id2, userGesture, forceFocus) {
    if (this.currentTabLocked) {
      return false;
    }
    const focused = this.viewHasFocus();
    const tab = this.tabsById.get(id2);
    if (!tab) {
      return false;
    }
    this.lastSelectedOverflowTab = tab;
    const eventData = {
      prevTabId: this.currentTab ? this.currentTab.id : void 0,
      tabId: id2,
      view: tab.view,
      isUserGesture: userGesture
    };
    this.dispatchEventToListeners("TabInvoked" /* TabInvoked */, eventData);
    if (this.currentTab?.id === id2) {
      return true;
    }
    this.suspendInvalidations();
    this.hideCurrentTab();
    this.showTab(tab);
    this.resumeInvalidations();
    this.currentTab = tab;
    this.#scrollSelectedTabIntoView = true;
    this.tabsHistory.splice(this.tabsHistory.indexOf(tab), 1);
    this.tabsHistory.splice(0, 0, tab);
    this.requestUpdate();
    if (focused || forceFocus) {
      this.focus();
    }
    this.dispatchEventToListeners("TabSelected" /* TabSelected */, eventData);
    return true;
  }
  selectNextTab() {
    const index = this.#tabs.indexOf(this.currentTab);
    const nextIndex = Platform8.NumberUtilities.mod(index + 1, this.#tabs.length);
    this.selectTab(this.#tabs[nextIndex].id, true);
  }
  selectPrevTab() {
    const index = this.#tabs.indexOf(this.currentTab);
    const nextIndex = Platform8.NumberUtilities.mod(index - 1, this.#tabs.length);
    this.selectTab(this.#tabs[nextIndex].id, true);
  }
  getTabIndex(id2) {
    const index = this.#tabs.indexOf(this.tabsById.get(id2));
    return index;
  }
  moveTabBackward(id2, index) {
    const tab = this.tabsById.get(id2);
    if (!tab) {
      return;
    }
    this.insertBefore(tab, index - 1);
  }
  moveTabForward(id2, index) {
    const tab = this.tabsById.get(id2);
    if (!tab) {
      return;
    }
    this.insertBefore(tab, index + 2);
  }
  lastOpenedTabIds(tabsCount) {
    function tabToTabId(tab) {
      return tab.id;
    }
    return this.tabsHistory.slice(0, tabsCount).map(tabToTabId);
  }
  setTabIcon(id2, icon) {
    const tab = this.tabsById.get(id2);
    if (!tab) {
      return;
    }
    tab.setIcon(icon);
    this.requestUpdate();
  }
  setTrailingTabIcon(id2, icon) {
    const tab = this.tabsById.get(id2);
    if (!tab) {
      return;
    }
    tab.setSuffixElement(icon);
  }
  setSuffixElement(id2, suffixElement) {
    const tab = this.tabsById.get(id2);
    if (!tab) {
      return;
    }
    tab.setSuffixElement(suffixElement);
    this.requestUpdate();
  }
  setBadge(id2, content) {
    const badge2 = document.createElement("span");
    badge2.textContent = content;
    badge2.classList.add("badge");
    this.setSuffixElement(id2, content ? badge2 : null);
  }
  setTabEnabled(id2, enabled) {
    const tab = this.tabsById.get(id2);
    if (tab) {
      tab.tabElement.classList.toggle("disabled", !enabled);
    }
  }
  tabIsDisabled(id2) {
    return !this.tabIsEnabled(id2);
  }
  tabIsEnabled(id2) {
    const tab = this.tabsById.get(id2);
    const disabled = tab?.tabElement.classList.contains("disabled") ?? false;
    return !disabled;
  }
  zoomChanged() {
    this.clearMeasuredWidths();
    if (this.isShowing()) {
      this.requestUpdate();
    }
  }
  clearMeasuredWidths() {
    delete this.measuredDropDownButtonWidth;
    for (let i = 0; i < this.#tabs.length; ++i) {
      delete this.#tabs[i].measuredWidth;
    }
  }
  changeTabTitle(id2, tabTitle, tabTooltip) {
    const tab = this.tabsById.get(id2);
    if (tab && tabTooltip !== void 0) {
      tab.tooltip = tabTooltip;
    }
    if (tab && tab.title !== tabTitle) {
      tab.title = tabTitle;
      setLabel(tab.tabElement, tabTitle);
      this.requestUpdate();
    }
  }
  changeTabView(id2, view) {
    const tab = this.tabsById.get(id2);
    if (!tab || tab.view === view) {
      return;
    }
    this.suspendInvalidations();
    const isSelected = this.currentTab?.id === id2;
    const shouldFocus = tab.view.hasFocus();
    if (isSelected) {
      this.hideTab(tab);
    }
    tab.view = view;
    if (isSelected) {
      this.showTab(tab);
    }
    if (shouldFocus) {
      tab.view.focus();
    }
    this.resumeInvalidations();
  }
  get tabs() {
    return this.#tabs.map((tab) => ({
      id: tab.id,
      title: tab.title,
      view: tab.view,
      tabTooltip: tab.tooltip,
      isCloseable: tab.closeable,
      previewFeature: tab.previewFeature,
      index: this.#tabs.indexOf(tab),
      jslogContext: tab.jslogContext,
      enabled: this.tabIsEnabled(tab.id),
      selected: this.currentTab?.id === tab.id
    }));
  }
  onResize() {
    if (this.currentDevicePixelRatio !== window.devicePixelRatio) {
      this.clearMeasuredWidths();
      this.currentDevicePixelRatio = window.devicePixelRatio;
    }
    this.requestUpdate();
  }
  headerResized() {
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.#headerResizeObserver.observe(this.headerContentsElement);
    this.#zoomManager.addEventListener("ZoomChanged" /* ZOOM_CHANGED */, this.zoomChanged, this);
    this.clearMeasuredWidths();
    const effectiveTab = this.currentTab || this.tabsHistory[0];
    if (effectiveTab && this.autoSelectFirstItemOnShow) {
      this.selectTab(effectiveTab.id);
    }
    this.#scrollSelectedTabIntoView = Boolean(this.currentTab);
    this.requestUpdate();
    this.dispatchEventToListeners("PaneVisibilityChanged" /* PaneVisibilityChanged */, { isVisible: true });
  }
  willHide() {
    super.willHide();
    this.#headerResizeObserver.disconnect();
    this.#compactToolbar = false;
    if (this.#appliedCompactToolbar) {
      this.#appliedCompactToolbar = false;
      this.#headerElement.style.removeProperty("--tabbed-pane-compact-toolbar");
    }
    this.#lastHeaderContentsWidth = void 0;
    this.#zoomManager.removeEventListener("ZoomChanged" /* ZOOM_CHANGED */, this.zoomChanged, this);
  }
  wasHidden() {
    this.dispatchEventToListeners("PaneVisibilityChanged" /* PaneVisibilityChanged */, { isVisible: false });
  }
  calculateConstraints() {
    let constraints = super.calculateConstraints();
    const minContentConstraints = new Geometry3.Constraints(new Geometry3.Size(0, 0), new Geometry3.Size(50, 50));
    constraints = constraints.widthToMax(minContentConstraints).heightToMax(minContentConstraints);
    if (this.verticalTabLayout) {
      constraints = constraints.addWidth(new Geometry3.Constraints(new Geometry3.Size(120, 0)));
    } else {
      constraints = constraints.addHeight(new Geometry3.Constraints(new Geometry3.Size(0, 30)));
    }
    return constraints;
  }
  setPlaceholderElement(element, focusedElement) {
    this.placeholderElement = element;
    if (focusedElement) {
      this.focusedPlaceholderElement = focusedElement;
    }
    if (this.placeholderContainerElement) {
      if (element instanceof Element) {
        render2(nothing3, this.placeholderContainerElement);
        this.placeholderContainerElement.removeChildren();
        this.placeholderContainerElement.appendChild(element);
      } else {
        render2(element, this.placeholderContainerElement);
      }
    }
  }
  async waitForTabElementUpdate() {
    this.performUpdate();
  }
  performUpdate() {
    if (this.isHidden()) {
      return;
    }
    if (this.#compactToolbar !== this.#appliedCompactToolbar) {
      this.#appliedCompactToolbar = this.#compactToolbar;
      if (this.#compactToolbar) {
        this.#headerElement.style.setProperty("--tabbed-pane-compact-toolbar", "1");
      } else {
        this.#headerElement.style.removeProperty("--tabbed-pane-compact-toolbar");
      }
    }
    if (!this.#tabs.length) {
      this.#contentElement.classList.add("has-no-tabs");
      if (this.placeholderElement && !this.placeholderContainerElement) {
        this.placeholderContainerElement = this.#contentElement.createChild("div", "tabbed-pane-placeholder fill");
        if (this.placeholderElement instanceof Element) {
          this.placeholderContainerElement.appendChild(this.placeholderElement);
        } else {
          render2(this.placeholderElement, this.placeholderContainerElement);
        }
        if (this.focusedPlaceholderElement) {
          this.setDefaultFocusedElement(this.focusedPlaceholderElement);
        }
      }
    } else {
      this.#contentElement.classList.remove("has-no-tabs");
      if (this.placeholderContainerElement) {
        this.placeholderContainerElement.remove();
        this.setDefaultFocusedElement(this.contentElement);
        delete this.placeholderContainerElement;
      }
    }
    const totalWidth = this.totalWidth();
    const slottedTrailing = this.#trailingSlot.assignedElements()[0];
    const slottedTrailingWidth = slottedTrailing ? slottedTrailing.getBoundingClientRect().width : void 0;
    const measuredWidths = this.measureDropDownAndTabWidths();
    this.#lastHeaderContentsWidth = totalWidth;
    this.updateWidths(measuredWidths, totalWidth);
    const reservedWidth = slottedTrailingWidth ?? (this.measuredDropDownButtonWidth || 0);
    this.updateTabsDropDown(totalWidth, reservedWidth);
    this.#scrollSelectedTabIntoViewIfNeeded();
  }
  #scrollSelectedTabIntoViewIfNeeded() {
    if (!this.#scrollSelectedTabIntoView) {
      return;
    }
    this.#scrollSelectedTabIntoView = false;
    if (!this.verticalTabLayout || !this.currentTab?.shown) {
      return;
    }
    const container = this.headerContentsElement;
    if (container.scrollHeight <= container.clientHeight) {
      return;
    }
    const tabsStyle = getComputedStyle(this.tabsElement);
    const paddingTop = parseFloat(tabsStyle.paddingTop) || 0;
    const paddingBottom = parseFloat(tabsStyle.paddingBottom) || 0;
    const containerRect = container.getBoundingClientRect();
    const tabRect = this.currentTab.tabElement.getBoundingClientRect();
    if (tabRect.top - paddingTop < containerRect.top) {
      container.scrollTop -= containerRect.top - (tabRect.top - paddingTop);
    } else if (tabRect.bottom + paddingBottom > containerRect.bottom) {
      container.scrollTop += tabRect.bottom + paddingBottom - containerRect.bottom;
    }
  }
  hideTabElement(tab) {
    this.tabsElement.removeChild(tab.tabElement);
    tab.shown = false;
  }
  createDropDownButton() {
    const dropDownContainer = document.createElement("div");
    dropDownContainer.classList.add("tabbed-pane-header-tabs-drop-down-container");
    dropDownContainer.setAttribute("jslog", `${VisualLogging5.dropDown("more-tabs").track({ click: true })}`);
    const chevronIcon = createIcon("chevron-double-right", "chevron-icon");
    const moreTabsString = i18nString4(UIStrings4.moreTabs);
    dropDownContainer.title = moreTabsString;
    markAsMenuButton(dropDownContainer);
    setLabel(dropDownContainer, moreTabsString);
    setExpanded(dropDownContainer, false);
    dropDownContainer.tabIndex = 0;
    dropDownContainer.appendChild(chevronIcon);
    dropDownContainer.addEventListener("click", this.dropDownClicked.bind(this));
    dropDownContainer.addEventListener("keydown", this.dropDownKeydown.bind(this));
    dropDownContainer.addEventListener("mousedown", (event) => {
      if (event.button !== 0 || this.triggerDropDownTimeout) {
        return;
      }
      this.triggerDropDownTimeout = window.setTimeout(this.dropDownClicked.bind(this, event), 200);
    });
    return dropDownContainer;
  }
  dropDownClicked(event) {
    if (event.button !== 0) {
      return;
    }
    if (this.triggerDropDownTimeout) {
      clearTimeout(this.triggerDropDownTimeout);
      this.triggerDropDownTimeout = null;
    }
    const rect = this.dropDownButton.getBoundingClientRect();
    const menu5 = new ContextMenu(event, {
      x: rect.left,
      y: rect.bottom,
      onSoftMenuClosed: () => {
        setExpanded(this.dropDownButton, false);
      }
    });
    for (const tab of this.#tabs) {
      if (tab.shown) {
        continue;
      }
      if (this.numberOfTabsShown() === 0 && this.tabsHistory[0] === tab) {
        menu5.defaultSection().appendCheckboxItem(
          tab.title,
          this.dropDownMenuItemSelected.bind(this, tab),
          { checked: true, jslogContext: tab.jslogContext }
        );
      } else {
        menu5.defaultSection().appendItem(
          tab.title,
          this.dropDownMenuItemSelected.bind(this, tab),
          { jslogContext: tab.jslogContext }
        );
      }
    }
    void menu5.show().then(() => setExpanded(this.dropDownButton, menu5.isHostedMenuOpen()));
  }
  dropDownKeydown(event) {
    if (Platform8.KeyboardUtilities.isEnterOrSpaceKey(event)) {
      this.dropDownButton.click();
      event.consume(true);
    }
  }
  dropDownMenuItemSelected(tab) {
    this.selectTab(tab.id, true, true);
  }
  totalWidth() {
    return this.headerContentsElement.getBoundingClientRect().width;
  }
  numberOfTabsShown() {
    let numTabsShown = 0;
    for (const tab of this.#tabs) {
      if (tab.shown) {
        numTabsShown++;
      }
    }
    return numTabsShown;
  }
  updateTabsDropDown(totalWidth, reservedWidth) {
    const tabsToShowIndexes = this.tabsToShowIndexes(this.#tabs, this.tabsHistory, totalWidth, reservedWidth);
    if (this.lastSelectedOverflowTab && this.numberOfTabsShown() !== tabsToShowIndexes.length) {
      delete this.lastSelectedOverflowTab;
      this.updateTabsDropDown(totalWidth, reservedWidth);
      return;
    }
    for (let i = 0; i < this.#tabs.length; ++i) {
      if (this.#tabs[i].shown && tabsToShowIndexes.indexOf(i) === -1) {
        this.hideTabElement(this.#tabs[i]);
      }
    }
    for (let i = 0; i < tabsToShowIndexes.length; ++i) {
      const tab = this.#tabs[tabsToShowIndexes[i]];
      if (this.tabsElement.children[i] !== tab.tabElement) {
        this.tabsElement.insertBefore(tab.tabElement, this.tabsElement.children[i] ?? null);
      }
      if (!tab.shown) {
        tab.shown = true;
        tab.slotsAttached();
      }
    }
    this.maybeShowDropDown(tabsToShowIndexes.length !== this.#tabs.length, totalWidth);
    this.#dispatchOverflowTabsChangedIfNeeded();
  }
  maybeShowDropDown(hasMoreTabs, totalWidth) {
    const shouldShow = this.#trailingSlot.assignedElements().length === 0 && hasMoreTabs && totalWidth >= (this.measuredDropDownButtonWidth || 0);
    if (shouldShow && !this.dropDownButton.parentElement) {
      this.headerContentsElement.appendChild(this.dropDownButton);
    } else if (!shouldShow && this.dropDownButton.parentElement) {
      this.headerContentsElement.removeChild(this.dropDownButton);
    }
  }
  /**
   * Dispatches an `overflow-tabs-changed` DOM event whenever the set of
   * hidden (overflowed) tabs changes. The event bubbles and is composed
   * so consumers slotted into `trailing-button` can listen via the
   * standard `addEventListener` / lit-html `@overflow-tabs-changed=`
   * syntax. Payload (`event.detail.hiddenTabs`) lists hidden tabs in
   * tab order.
   *
   * `updateTabsDropDown()` runs on every layout/resize tick (including
   * ResizeObserver callbacks on the toolbars), but in the steady state
   * the overflow set rarely changes. Dedup against the last dispatched
   * tab-id list so consumers (e.g. a plus button rendering the hidden
   * tabs in its menu) are not re-notified on every paint.
   */
  #dispatchOverflowTabsChangedIfNeeded() {
    const hidden = this.hiddenTabs();
    const key = hidden.map((t) => t.id).join("\0");
    if (key === this.#lastDispatchedHiddenTabIds) {
      return;
    }
    this.#lastDispatchedHiddenTabIds = key;
    this.dispatchDOMEvent(new CustomEvent("overflow-tabs-changed", {
      bubbles: true,
      composed: true,
      detail: { hiddenTabs: hidden }
    }));
  }
  /**
   * Returns the tabs that are currently hidden because of overflow, in
   * tab order. Mirrors the payload of the `overflow-tabs-changed` event.
   */
  hiddenTabs() {
    return this.#tabs.filter((tab) => !tab.shown).map((tab) => ({
      id: tab.id,
      title: tab.title,
      jslogContext: tab.jslogContext
    }));
  }
  /**
   * Returns the index in tab order of the last currently-shown (visible) tab,
   * or -1 if no tab is currently shown.
   */
  lastShownTabIndex() {
    for (let i = this.#tabs.length - 1; i >= 0; --i) {
      if (this.#tabs[i].shown) {
        return i;
      }
    }
    return -1;
  }
  /**
   * Reorders `tabId` to position `newIndex` in the tab list. Unlike
   * {@link insertBefore}, this does not require the tab to currently be in
   * the DOM (overflowed tabs are detached). The change is persisted via the
   * {@link Events.TabOrderChanged} event so the new order survives across
   * DevTools reloads.
   */
  moveTab(tabId, newIndex) {
    const tab = this.tabsById.get(tabId);
    if (!tab) {
      return;
    }
    const oldIndex = this.#tabs.indexOf(tab);
    if (oldIndex === -1) {
      return;
    }
    const targetIndex = Math.max(0, Math.min(newIndex, this.#tabs.length - 1));
    if (oldIndex === targetIndex && (this.#overflowPriorityTabIds.length === 0 || tab.shown)) {
      return;
    }
    if (oldIndex !== targetIndex) {
      this.#tabs.splice(oldIndex, 1);
      this.#tabs.splice(targetIndex, 0, tab);
    }
    this.#clearOverflowPriorityOnReorder(tab);
    const eventData = { tabId: tab.id, view: tab.view };
    this.dispatchEventToListeners("TabOrderChanged" /* TabOrderChanged */, eventData);
    this.requestUpdate();
  }
  measureDropDownAndTabWidths() {
    const needsDropDownMeasure = !this.measuredDropDownButtonWidth;
    const tabsToMeasure = this.#tabs.filter((tab) => typeof tab.measuredWidth !== "number");
    if (needsDropDownMeasure || tabsToMeasure.length) {
      if (needsDropDownMeasure) {
        this.dropDownButton.classList.add("measuring");
        this.headerContentsElement.appendChild(this.dropDownButton);
      }
      const measuringTabElements = /* @__PURE__ */ new Map();
      if (tabsToMeasure.length) {
        this.tabsElement.style.setProperty("width", "2000px");
        for (const tab of tabsToMeasure) {
          const measuringTabElement = tab.createTabElement(
            /* measure */
            true
          );
          measuringTabElements.set(measuringTabElement, tab);
          this.tabsElement.appendChild(measuringTabElement);
        }
      }
      if (needsDropDownMeasure) {
        const width = this.dropDownButton.getBoundingClientRect().width;
        if (width > 0) {
          this.measuredDropDownButtonWidth = width;
        }
      }
      for (const [measuringTabElement, tab] of measuringTabElements) {
        const width = measuringTabElement.getBoundingClientRect().width;
        tab.measuredWidth = Math.ceil(width) || void 0;
      }
      if (needsDropDownMeasure) {
        this.headerContentsElement.removeChild(this.dropDownButton);
        this.dropDownButton.classList.remove("measuring");
      }
      if (measuringTabElements.size) {
        for (const measuringTabElement of measuringTabElements.keys()) {
          measuringTabElement.remove();
        }
        this.tabsElement.style.removeProperty("width");
      }
    }
    return this.#tabs.map((tab) => tab.measuredWidth || 0);
  }
  updateWidths(measuredWidths, totalWidth) {
    const maxWidth = this.shrinkableTabs ? this.calculateMaxWidth(measuredWidths.slice(), totalWidth) : Number.MAX_VALUE;
    let i = 0;
    for (const tab of this.#tabs) {
      tab.setWidth(this.verticalTabLayout ? -1 : Math.min(maxWidth, measuredWidths[i++]));
    }
  }
  calculateMaxWidth(measuredWidths, totalWidth) {
    if (!measuredWidths.length) {
      return 0;
    }
    measuredWidths.sort(function(x, y) {
      return x - y;
    });
    let totalMeasuredWidth = 0;
    for (let i = 0; i < measuredWidths.length; ++i) {
      totalMeasuredWidth += measuredWidths[i];
    }
    if (totalWidth >= totalMeasuredWidth) {
      return measuredWidths[measuredWidths.length - 1];
    }
    let totalExtraWidth = 0;
    for (let i = measuredWidths.length - 1; i > 0; --i) {
      const extraWidth = measuredWidths[i] - measuredWidths[i - 1];
      totalExtraWidth += (measuredWidths.length - i) * extraWidth;
      if (totalWidth + totalExtraWidth >= totalMeasuredWidth) {
        return measuredWidths[i - 1] + (totalWidth + totalExtraWidth - totalMeasuredWidth) / (measuredWidths.length - i);
      }
    }
    return totalWidth / measuredWidths.length;
  }
  #tabsInOverflowPriorityOrder(tabsOrdered) {
    const tabsToLookAt = tabsOrdered.slice(0);
    if (this.#overflowPriorityTabIds.length > 0) {
      const priorityRank = /* @__PURE__ */ new Map();
      this.#overflowPriorityTabIds.forEach((id2, index) => priorityRank.set(id2, index));
      tabsToLookAt.sort((a, b) => {
        const rankA = priorityRank.get(a.id);
        const rankB = priorityRank.get(b.id);
        if (rankA !== void 0 && rankB !== void 0) {
          return rankA - rankB;
        }
        if (rankA !== void 0) {
          return -1;
        }
        if (rankB !== void 0) {
          return 1;
        }
        return 0;
      });
    }
    if (this.currentTab !== void 0) {
      const index = tabsToLookAt.indexOf(this.currentTab);
      if (index !== -1) {
        tabsToLookAt.unshift(tabsToLookAt.splice(index, 1)[0]);
      }
    }
    if (this.lastSelectedOverflowTab !== void 0) {
      const index = tabsToLookAt.indexOf(this.lastSelectedOverflowTab);
      if (index !== -1) {
        tabsToLookAt.unshift(tabsToLookAt.splice(index, 1)[0]);
      }
    }
    return tabsToLookAt;
  }
  tabsToShowIndexes(tabsOrdered, tabsHistory, totalWidth, measuredDropDownButtonWidth) {
    const tabsToShowIndexes = [];
    let totalTabsWidth = 0;
    const tabCount = tabsOrdered.length;
    const tabsToLookAt = this.automaticReorder ? tabsHistory : this.#tabsInOverflowPriorityOrder(tabsOrdered);
    const reserveOnLastTab = this.#trailingSlot.assignedElements().length > 0;
    for (let i = 0; i < tabCount; ++i) {
      const tab = tabsToLookAt[i];
      totalTabsWidth += tab.width();
      let minimalRequiredWidth = totalTabsWidth;
      if (i !== tabCount - 1 || reserveOnLastTab) {
        minimalRequiredWidth += measuredDropDownButtonWidth;
      }
      if (!this.verticalTabLayout && minimalRequiredWidth > totalWidth) {
        break;
      }
      tabsToShowIndexes.push(tabsOrdered.indexOf(tab));
    }
    tabsToShowIndexes.sort(function(x, y) {
      return x - y;
    });
    return tabsToShowIndexes;
  }
  hideCurrentTab() {
    if (!this.currentTab) {
      return;
    }
    this.hideTab(this.currentTab);
    delete this.currentTab;
    this.headerContentsElement.classList.remove("has-selected-tab");
  }
  showTab(tab) {
    tab.tabElement.tabIndex = 0;
    tab.tabElement.classList.add("selected");
    setSelected(tab.tabElement, true);
    this.headerContentsElement.classList.add("has-selected-tab");
    tab.view.show(this.element);
  }
  hideTab(tab) {
    tab.tabElement.removeAttribute("tabIndex");
    tab.tabElement.classList.remove("selected");
    tab.tabElement.tabIndex = -1;
    tab.tabElement.setAttribute("aria-selected", "false");
    tab.view.detach();
  }
  elementsToRestoreScrollPositionsFor() {
    return [this.#contentElement];
  }
  /**
   * Clears overflow priority once tabs are manually reordered so user-arranged
   * tabs follow left-to-right visibility. When hidden tabs were interleaved
   * among currently visible tabs, promotes the visible tabs (and `movedTab`)
   * ahead of hidden tabs before persisting so no visible tab jumps into
   * overflow on the next layout pass.
   */
  #clearOverflowPriorityOnReorder(movedTab) {
    if (this.#overflowPriorityTabIds.length === 0) {
      return;
    }
    this.#overflowPriorityTabIds = [];
    if (this.#tabs.some((tab) => tab.shown)) {
      const promoted = [];
      const hidden = [];
      for (const tab of this.#tabs) {
        if (tab.shown || tab === movedTab) {
          promoted.push(tab);
        } else {
          hidden.push(tab);
        }
      }
      this.#tabs = [...promoted, ...hidden];
    }
  }
  insertBefore(tab, index) {
    const oldDomIndex = Array.prototype.indexOf.call(this.tabsElement.children, tab.tabElement);
    if (oldDomIndex !== -1) {
      const clampedIndex = Math.max(0, Math.min(index, this.tabsElement.children.length));
      if (clampedIndex === oldDomIndex || clampedIndex === oldDomIndex + 1) {
        return;
      }
      const movingRight = clampedIndex > oldDomIndex;
      const referenceNode = this.tabsElement.children[clampedIndex] ?? null;
      const anchorNode = this.tabsElement.children[movingRight ? clampedIndex - 1 : clampedIndex] ?? null;
      this.tabsElement.insertBefore(tab.tabElement, referenceNode);
      const oldModelIndex = this.#tabs.indexOf(tab);
      if (oldModelIndex !== -1) {
        this.#tabs.splice(oldModelIndex, 1);
        const anchorTab = anchorNode ? this.#tabs.find((t) => t.tabElement === anchorNode) : void 0;
        const anchorModelIndex = anchorTab ? this.#tabs.indexOf(anchorTab) : -1;
        if (anchorModelIndex !== -1) {
          this.#tabs.splice(movingRight ? anchorModelIndex + 1 : anchorModelIndex, 0, tab);
        } else {
          this.#tabs.splice(movingRight ? this.#tabs.length : 0, 0, tab);
        }
      }
    } else {
      this.tabsElement.insertBefore(tab.tabElement, this.tabsElement.children[index] ?? null);
      const oldIndex = this.#tabs.indexOf(tab);
      this.#tabs.splice(oldIndex, 1);
      if (oldIndex < index) {
        --index;
      }
      this.#tabs.splice(index, 0, tab);
    }
    this.#clearOverflowPriorityOnReorder(tab);
    const eventData = { tabId: tab.id, view: tab.view };
    this.dispatchEventToListeners("TabOrderChanged" /* TabOrderChanged */, eventData);
  }
  leftToolbar() {
    if (!this.#leftToolbar) {
      const leftSlot = this.#headerElement.querySelector('slot[name="left"]');
      this.#leftToolbar = leftSlot?.assignedElements()[0];
    }
    if (!this.#leftToolbar) {
      this.#leftToolbar = document.createElement("devtools-toolbar");
      this.#leftToolbar.classList.add("tabbed-pane-left-toolbar");
      this.#headerElement.insertBefore(this.#leftToolbar, this.#headerElement.firstChild);
    }
    return this.#leftToolbar;
  }
  rightToolbar() {
    if (!this.#rightToolbar) {
      const rightSlot = this.#headerElement.querySelector('slot[name="right"]');
      this.#rightToolbar = rightSlot?.assignedElements()[0];
    }
    if (!this.#rightToolbar) {
      this.#rightToolbar = document.createElement("devtools-toolbar");
      this.#rightToolbar.classList.add("tabbed-pane-right-toolbar");
      this.#headerElement.appendChild(this.#rightToolbar);
    }
    return this.#rightToolbar;
  }
  setAllowTabReorder(allow, automatic) {
    this.allowTabReorder = allow;
    this.automaticReorder = automatic;
  }
  /**
   * Sets tab IDs that stay visible ahead of other tabs when the header
   * overflows. Visible tabs are still rendered in their tab-strip order.
   * Reordering tabs clears this priority so manual tab order controls
   * left-to-right overflow visibility.
   */
  setOverflowPriorityTabIds(tabIds) {
    if (this.#overflowPriorityTabIds === tabIds || this.#overflowPriorityTabIds.length === tabIds.length && this.#overflowPriorityTabIds.every((id2, index) => id2 === tabIds[index])) {
      return;
    }
    this.#overflowPriorityTabIds = tabIds;
    this.requestUpdate();
  }
  keyDown(event) {
    if (!this.currentTab) {
      return;
    }
    let nextTabElement = null;
    switch (event.key) {
      case "ArrowUp":
      case "ArrowLeft":
        nextTabElement = this.currentTab.tabElement.previousElementSibling;
        if (!nextTabElement && !this.dropDownButton.parentElement) {
          nextTabElement = this.currentTab.tabElement.parentElement ? this.currentTab.tabElement.parentElement.lastElementChild : null;
        }
        break;
      case "ArrowDown":
      case "ArrowRight":
        nextTabElement = this.currentTab.tabElement.nextElementSibling;
        if (!nextTabElement && !this.dropDownButton.parentElement) {
          nextTabElement = this.currentTab.tabElement.parentElement ? this.currentTab.tabElement.parentElement.firstElementChild : null;
        }
        break;
      case "Enter":
      case " ":
        this.currentTab.view.focus();
        return;
      default:
        return;
    }
    if (!nextTabElement) {
      this.dropDownButton.click();
      return;
    }
    const tab = this.#tabs.find((tab2) => tab2.tabElement === nextTabElement);
    if (tab) {
      this.selectTab(tab.id, true);
    }
    nextTabElement.focus();
  }
};
var Events6 = /* @__PURE__ */ ((Events12) => {
  Events12["TabInvoked"] = "TabInvoked";
  Events12["TabSelected"] = "TabSelected";
  Events12["TabClosed"] = "TabClosed";
  Events12["TabOrderChanged"] = "TabOrderChanged";
  Events12["PaneVisibilityChanged"] = "PaneVisibilityChanged";
  return Events12;
})(Events6 || {});
var TabbedPaneTab = class {
  #closeable;
  previewFeature = false;
  tabbedPane;
  #id;
  #title;
  #tooltip;
  #view;
  shown;
  measuredWidth;
  #tabElement;
  icon = null;
  suffixElement = null;
  // The containers of the `icon-<id>` and `suffix-<id>` slots of the tab header.
  #slotContainers = {};
  // Whether elements are assigned to these slots.
  #hasSlottedContent = { icon: false, suffix: false };
  // Last known width of these containers.
  #slotContainerWidths = { icon: 0, suffix: 0 };
  #width;
  delegate;
  titleElement;
  dragStartX;
  #jslogContext;
  constructor(tabbedPane, id2, title, closeable, previewFeature, view, tooltip, jslogContext) {
    this.#closeable = closeable;
    this.previewFeature = previewFeature;
    this.tabbedPane = tabbedPane;
    this.#id = id2;
    this.#title = title;
    this.#tooltip = tooltip;
    this.#view = view;
    this.shown = false;
    this.#jslogContext = jslogContext;
  }
  get closeable() {
    return this.#closeable;
  }
  set closeable(closeable) {
    if (this.#closeable === closeable) {
      return;
    }
    this.#closeable = closeable;
    if (this.#tabElement) {
      this.#tabElement.classList.toggle("closeable", closeable);
      const existingCloseButton = this.#tabElement.querySelector(".close-button");
      if (closeable && !existingCloseButton) {
        this.#tabElement.appendChild(this.createCloseIconButton());
      } else if (!closeable && existingCloseButton) {
        existingCloseButton.remove();
      }
    }
    delete this.measuredWidth;
    this.tabbedPane.requestUpdate();
  }
  get id() {
    return this.#id;
  }
  get title() {
    return this.#title;
  }
  set title(title) {
    if (title === this.#title) {
      return;
    }
    this.#title = title;
    if (this.titleElement) {
      this.titleElement.textContent = title;
      const closeIconContainer = this.#tabElement?.querySelector(".close-button");
      closeIconContainer?.setAttribute("title", i18nString4(UIStrings4.closeS, { PH1: title }));
      closeIconContainer?.setAttribute("aria-label", i18nString4(UIStrings4.closeS, { PH1: title }));
    }
    delete this.measuredWidth;
  }
  get jslogContext() {
    return this.#jslogContext ?? (this.#id === "console-view" ? "console" : this.#id);
  }
  set jslogContext(jslogContext) {
    this.#jslogContext = jslogContext;
  }
  isCloseable() {
    return this.closeable;
  }
  setIcon(icon) {
    this.icon = icon;
    if (this.#tabElement && this.titleElement) {
      this.createIconElement(this.#tabElement, this.titleElement, false);
    }
    delete this.measuredWidth;
  }
  setSuffixElement(suffixElement) {
    this.suffixElement = suffixElement;
    if (this.#tabElement && this.titleElement) {
      this.createSuffixElement(this.#tabElement, this.titleElement, false);
    }
    delete this.measuredWidth;
  }
  toggleClass(className, force) {
    const element = this.tabElement;
    const hasClass = element.classList.contains(className);
    if (hasClass === force) {
      return false;
    }
    element.classList.toggle(className, force);
    delete this.measuredWidth;
    return true;
  }
  get view() {
    return this.#view;
  }
  set view(view) {
    this.#view = view;
  }
  get tooltip() {
    return this.#tooltip;
  }
  set tooltip(tooltip) {
    this.#tooltip = tooltip;
    if (this.titleElement) {
      Tooltip.install(this.titleElement, tooltip || "");
    }
  }
  get tabElement() {
    if (!this.#tabElement) {
      this.#tabElement = this.createTabElement(false);
    }
    return this.#tabElement;
  }
  width() {
    return this.#width || 0;
  }
  setWidth(width) {
    this.tabElement.style.width = width === -1 ? "" : width + "px";
    this.#width = width;
  }
  setDelegate(delegate) {
    this.delegate = delegate;
  }
  createIconElement(tabElement, titleElement, measuring) {
    const iconElement = tabIcons.get(tabElement);
    if (iconElement) {
      iconElement.remove();
      tabIcons.delete(tabElement);
    }
    if (!this.icon) {
      return;
    }
    const iconContainer = document.createElement("span");
    iconContainer.classList.add("tabbed-pane-header-tab-icon");
    const iconNode = measuring ? this.createMeasureClone(this.icon) : this.icon;
    iconContainer.appendChild(iconNode);
    titleElement.insertAdjacentElement("beforebegin", iconContainer);
    tabIcons.set(tabElement, iconContainer);
  }
  createSuffixElement(tabElement, titleElement, measuring) {
    const tabSuffixElement = tabSuffixElements.get(tabElement);
    if (tabSuffixElement) {
      tabSuffixElement.remove();
      tabSuffixElements.delete(tabElement);
    }
    if (!this.suffixElement) {
      return;
    }
    const suffixElementContainer = document.createElement("span");
    suffixElementContainer.classList.add("tabbed-pane-header-tab-suffix-element");
    if (this.suffixElement instanceof HTMLElement) {
      const suffixElement = measuring ? this.suffixElement.cloneNode(true) : this.suffixElement;
      suffixElementContainer.appendChild(suffixElement);
    } else {
      render2(this.suffixElement, suffixElementContainer);
    }
    titleElement.insertAdjacentElement("afterend", suffixElementContainer);
    tabSuffixElements.set(tabElement, suffixElementContainer);
  }
  /**
   * Adds a slot for the `slot="icon-<id>"` or `slot="suffix-<id>"` children
   * of the TabbedPaneElement to the tab header. The container is hidden
   * while nothing is assigned to the slot.
   */
  #createSlotContainer(titleElement, kind, measuring) {
    if (measuring && !this.#hasSlottedContent[kind]) {
      return;
    }
    const container = document.createElement("span");
    container.classList.add(
      kind === "icon" ? "tabbed-pane-header-tab-icon" : "tabbed-pane-header-tab-suffix-element",
      "tabbed-pane-header-tab-slot-container"
    );
    titleElement.insertAdjacentElement(kind === "icon" ? "beforebegin" : "afterend", container);
    if (measuring) {
      const width = this.#measureSlotContainer(kind);
      if (width > 0) {
        container.style.boxSizing = "border-box";
        container.style.width = `${width}px`;
      }
      return;
    }
    const slot = container.createChild("slot");
    slot.name = `${kind}-${this.#id}`;
    this.#slotContainers[kind] = container;
    container.style.display = "none";
    container.addEventListener("slotchange", () => {
      if (!slot.isConnected) {
        return;
      }
      this.#updateSlottedContent(kind, container, slot);
      delete this.measuredWidth;
      this.tabbedPane.requestUpdate();
    });
  }
  #updateSlottedContent(kind, container, slot) {
    const hasSlottedContent = slot.assignedElements().length > 0;
    if (hasSlottedContent === this.#hasSlottedContent[kind]) {
      return false;
    }
    this.#hasSlottedContent[kind] = hasSlottedContent;
    container.style.display = hasSlottedContent ? "" : "none";
    return true;
  }
  /**
   * Called when the tab header is (re-)attached to the DOM. If the slotted
   * content changed while the header was detached, no `slotchange` fires
   * on re-attachment when the slot is still empty afterwards (its assigned
   * nodes were already cleared on detach), so sync the state explicitly.
   */
  slotsAttached() {
    let changed = false;
    for (const kind of ["icon", "suffix"]) {
      const container = this.#slotContainers[kind];
      const slot = container?.querySelector("slot");
      if (container && slot?.isConnected) {
        const updated = this.#updateSlottedContent(kind, container, slot);
        changed = updated || changed;
      }
    }
    if (changed) {
      delete this.measuredWidth;
      this.tabbedPane.requestUpdate();
    }
  }
  clearSlots() {
    this.#slotContainers.icon?.removeChildren();
    this.#slotContainers.suffix?.removeChildren();
  }
  #measureSlotContainer(kind) {
    const width = this.#slotContainers[kind]?.getBoundingClientRect().width ?? 0;
    if (width > 0) {
      this.#slotContainerWidths[kind] = width;
    }
    return this.#slotContainerWidths[kind];
  }
  createMeasureClone(original) {
    const fakeClone = document.createElement("div");
    fakeClone.style.width = original.style.width;
    fakeClone.style.height = original.style.height;
    return fakeClone;
  }
  createTabElement(measuring) {
    const tabElement = document.createElement("div");
    tabElement.classList.add("tabbed-pane-header-tab");
    tabElement.id = "tab-" + this.#id;
    markAsTab(tabElement);
    setSelected(tabElement, false);
    setLabel(tabElement, this.title);
    const titleElement = tabElement.createChild("span", "tabbed-pane-header-tab-title");
    titleElement.textContent = this.title;
    Tooltip.install(titleElement, this.tooltip || "");
    this.createIconElement(tabElement, titleElement, measuring);
    this.createSuffixElement(tabElement, titleElement, measuring);
    this.#createSlotContainer(titleElement, "icon", measuring);
    this.#createSlotContainer(titleElement, "suffix", measuring);
    if (!measuring) {
      this.titleElement = titleElement;
    }
    if (this.previewFeature) {
      const previewIcon = this.createPreviewIcon();
      tabElement.appendChild(previewIcon);
      tabElement.classList.add("preview");
    }
    if (this.closeable) {
      const closeIcon = this.createCloseIconButton();
      tabElement.appendChild(closeIcon);
      tabElement.classList.add("closeable");
    }
    if (measuring) {
      tabElement.classList.add("measuring");
    } else {
      tabElement.addEventListener("click", this.tabClicked.bind(this), false);
      tabElement.addEventListener("keydown", this.tabKeyDown.bind(this), false);
      tabElement.addEventListener("auxclick", this.tabClicked.bind(this), false);
      tabElement.addEventListener("mousedown", this.tabMouseDown.bind(this), false);
      tabElement.addEventListener("mouseup", this.tabMouseUp.bind(this), false);
      tabElement.addEventListener("contextmenu", this.tabContextMenu.bind(this), false);
      if (this.tabbedPane.allowTabReorder) {
        installDragHandle(
          tabElement,
          this.startTabDragging.bind(this),
          this.tabDragging.bind(this),
          this.endTabDragging.bind(this),
          null,
          null,
          200
        );
      }
    }
    return tabElement;
  }
  createCloseIconButton() {
    const closeButton = new Buttons2.Button.Button();
    closeButton.data = {
      variant: Buttons2.Button.Variant.ICON,
      size: Buttons2.Button.Size.MICRO,
      iconName: "cross",
      title: i18nString4(UIStrings4.closeS, { PH1: this.title })
    };
    closeButton.classList.add("close-button", "tabbed-pane-close-button");
    closeButton.setAttribute("jslog", `${VisualLogging5.close().track({ click: true })}`);
    closeButton.setAttribute("aria-label", i18nString4(UIStrings4.closeS, { PH1: this.title }));
    return closeButton;
  }
  createPreviewIcon() {
    const iconContainer = document.createElement("div");
    iconContainer.classList.add("preview-icon");
    const previewIcon = new Icon();
    previewIcon.name = "experiment";
    previewIcon.classList.add("small");
    iconContainer.appendChild(previewIcon);
    iconContainer.setAttribute("title", i18nString4(UIStrings4.previewFeature));
    iconContainer.setAttribute("aria-label", i18nString4(UIStrings4.previewFeature));
    return iconContainer;
  }
  isCloseIconClicked(element) {
    return element?.classList.contains("tabbed-pane-close-button") || element?.parentElement?.classList.contains("tabbed-pane-close-button") || false;
  }
  tabKeyDown(ev) {
    const event = ev;
    switch (event.key) {
      case "Enter":
      case " ":
        if (this.isCloseIconClicked(event.target)) {
          this.closeTabs([this.id]);
          ev.consume(true);
          return;
        }
    }
  }
  tabClicked(event) {
    const middleButton = event.button === 1;
    const shouldClose = this.closeable && (middleButton || this.isCloseIconClicked(event.target));
    if (!shouldClose) {
      this.tabbedPane.focus();
      return;
    }
    this.closeTabs([this.id]);
    event.consume(true);
  }
  tabMouseDown(event) {
    if (this.isCloseIconClicked(event.target) || event.button !== 0) {
      return;
    }
    this.tabbedPane.selectTab(this.id, true);
  }
  tabMouseUp(event) {
    if (event.button === 1) {
      event.consume(true);
    }
  }
  closeTabs(ids) {
    if (this.delegate) {
      this.delegate.closeTabs(this.tabbedPane, ids);
      return;
    }
    this.tabbedPane.closeTabs(ids, true);
  }
  tabContextMenu(event) {
    function close5() {
      this.closeTabs([this.id]);
    }
    function closeOthers() {
      this.closeTabs(this.tabbedPane.otherTabs(this.id));
    }
    function closeAll() {
      this.closeTabs(this.tabbedPane.tabIds());
    }
    function closeToTheRight() {
      this.closeTabs(this.tabbedPane.tabsToTheRight(this.id));
    }
    function moveTabForward(tabIndex) {
      this.tabbedPane.moveTabForward(this.id, tabIndex);
    }
    function moveTabBackward(tabIndex) {
      this.tabbedPane.moveTabBackward(this.id, tabIndex);
    }
    const contextMenu = new ContextMenu(event);
    if (this.closeable) {
      contextMenu.defaultSection().appendItem(i18nString4(UIStrings4.close), close5.bind(this), { jslogContext: "close" });
      contextMenu.defaultSection().appendItem(
        i18nString4(UIStrings4.closeOthers),
        closeOthers.bind(this),
        { jslogContext: "close-others" }
      );
      contextMenu.defaultSection().appendItem(
        i18nString4(UIStrings4.closeTabsToTheRight),
        closeToTheRight.bind(this),
        { jslogContext: "close-tabs-to-the-right" }
      );
      contextMenu.defaultSection().appendItem(
        i18nString4(UIStrings4.closeAll),
        closeAll.bind(this),
        { jslogContext: "close-all" }
      );
    }
    if (this.delegate) {
      this.delegate.onContextMenu(this.id, contextMenu);
    }
    const visibleIndex = Array.prototype.indexOf.call(this.tabbedPane.tabsElement.children, this.tabElement);
    if (visibleIndex > 0) {
      contextMenu.defaultSection().appendItem(
        i18nString4(UIStrings4.moveTabLeft),
        moveTabBackward.bind(this, visibleIndex),
        { jslogContext: "move-tab-backward" }
      );
    }
    if (visibleIndex !== -1 && visibleIndex < this.tabbedPane.tabsElement.children.length - 1) {
      contextMenu.defaultSection().appendItem(
        i18nString4(UIStrings4.moveTabRight),
        moveTabForward.bind(this, visibleIndex),
        { jslogContext: "move-tab-forward" }
      );
    }
    void contextMenu.show();
  }
  startTabDragging(event) {
    if (this.isCloseIconClicked(event.target)) {
      return false;
    }
    this.dragStartX = event.pageX;
    if (this.#tabElement) {
      this.#tabElement.classList.add("dragging");
    }
    return true;
  }
  tabDragging(event) {
    const tabElements = this.tabbedPane.tabsElement.childNodes;
    for (let i = 0; i < tabElements.length; ++i) {
      let tabElement2 = tabElements[i];
      if (!this.#tabElement || tabElement2 === this.#tabElement) {
        continue;
      }
      const intersects = tabElement2.offsetLeft + tabElement2.clientWidth > this.#tabElement.offsetLeft && this.#tabElement.offsetLeft + this.#tabElement.clientWidth > tabElement2.offsetLeft;
      if (!intersects) {
        continue;
      }
      const dragStartX2 = this.dragStartX;
      if (Math.abs(event.pageX - dragStartX2) < tabElement2.clientWidth / 2 + 5) {
        break;
      }
      if (event.pageX - dragStartX2 > 0) {
        tabElement2 = tabElement2.nextSibling;
        ++i;
      }
      const oldOffsetLeft = this.#tabElement.offsetLeft;
      this.tabbedPane.insertBefore(this, i);
      this.dragStartX = dragStartX2 + this.#tabElement.offsetLeft - oldOffsetLeft;
      break;
    }
    const dragStartX = this.dragStartX;
    const tabElement = this.#tabElement;
    if (!tabElement.previousSibling && event.pageX - dragStartX < 0) {
      tabElement.style.setProperty("left", "0px");
      return;
    }
    if (!tabElement.nextSibling && event.pageX - dragStartX > 0) {
      tabElement.style.setProperty("left", "0px");
      return;
    }
    tabElement.style.setProperty("left", event.pageX - dragStartX + "px");
  }
  endTabDragging(_event) {
    const tabElement = this.#tabElement;
    tabElement.classList.remove("dragging");
    tabElement.style.removeProperty("left");
    delete this.dragStartX;
  }
};
var tabIcons = /* @__PURE__ */ new WeakMap();
var tabSuffixElements = /* @__PURE__ */ new WeakMap();
var TabbedPaneElement = class extends WidgetElement {
  static observedAttributes = ["vertical", "focus-header", "selected-tab"];
  #closeableTabs = false;
  #allowTabReorder = false;
  #automaticReorder = false;
  #vertical = false;
  #focusHeader = false;
  #selectedTab;
  get vertical() {
    return this.#vertical;
  }
  set vertical(vertical) {
    if (this.#vertical === vertical) {
      return;
    }
    this.#vertical = vertical;
    if (vertical) {
      this.getWidget()?.makeVerticalTabLayout();
    }
  }
  get focusHeader() {
    return this.#focusHeader;
  }
  set focusHeader(focusHeader) {
    this.#focusHeader = focusHeader;
    const widget2 = this.getWidget();
    if (widget2) {
      widget2.focusHeader = focusHeader;
    }
  }
  get selectedTab() {
    return this.getWidget()?.selectedTabId ?? this.#selectedTab ?? null;
  }
  set selectedTab(tabId) {
    this.#selectedTab = tabId ?? void 0;
    const widget2 = this.getWidget();
    if (widget2 && tabId) {
      this.#updateTabs(widget2);
      if (widget2.selectedTabId !== tabId) {
        widget2.selectTab(tabId);
      }
    }
  }
  controlsChildWidget(child) {
    return child.id !== "" && !child.hasAttribute("slot") && !child.classList.contains("tabbed-pane-header") && !child.classList.contains("tabbed-pane-content");
  }
  focus() {
    this.#updateTabs();
    super.focus();
  }
  set closeableTabs(closeable) {
    this.#closeableTabs = closeable;
    this.getWidget()?.setCloseableTabs(closeable);
  }
  set allowTabReorder(allow) {
    this.#allowTabReorder = allow;
    this.getWidget()?.setAllowTabReorder(this.#allowTabReorder, this.#automaticReorder);
  }
  set automaticReorder(automatic) {
    this.#automaticReorder = automatic;
    this.getWidget()?.setAllowTabReorder(this.#allowTabReorder, this.#automaticReorder);
  }
  get tabs() {
    const widget2 = Widget.getOrCreateWidget(this);
    if (widget2) {
      this.#updateTabs(widget2);
      return widget2.tabs;
    }
    return [];
  }
  #delegate;
  set tabDelegate(delegate) {
    this.#delegate = delegate;
    this.getWidget()?.setTabDelegate(delegate);
  }
  #placeholderElement;
  #headerJslog;
  #managedTabIds = /* @__PURE__ */ new Set();
  #tabBadges = /* @__PURE__ */ new Map();
  #updatingTabs = false;
  set placeholder(element) {
    this.#placeholderElement = element;
    this.getWidget()?.setPlaceholderElement(element);
  }
  set headerJslog(jslog) {
    this.#headerJslog = jslog;
    this.getWidget()?.headerElement().setAttribute("jslog", jslog);
  }
  #tabObserver = new MutationObserver(() => this.#updateTabs());
  constructor() {
    super();
    registerWidgetConfig(
      this,
      widgetConfig((element) => {
        const widget2 = new TabbedPane(element);
        if (this.#vertical) {
          widget2.makeVerticalTabLayout();
        }
        widget2.focusHeader = this.#focusHeader;
        widget2.setCloseableTabs(this.#closeableTabs);
        widget2.setAllowTabReorder(this.#allowTabReorder, this.#automaticReorder);
        if (this.#delegate) {
          widget2.setTabDelegate(this.#delegate);
        }
        if (this.#headerJslog) {
          widget2.headerElement().setAttribute("jslog", this.#headerJslog);
        }
        const slot = widget2.contentElement.querySelector("slot:not([name])");
        if (slot) {
          slot.addEventListener("slotchange", () => this.#syncTabs());
        }
        widget2.addEventListener("TabInvoked" /* TabInvoked */, (event) => {
          this.dispatchEvent(new CustomEvent("tabinvoked", {
            detail: {
              tabId: event.data.tabId,
              prevTabId: event.data.prevTabId,
              isUserGesture: event.data.isUserGesture
            }
          }));
        });
        widget2.addEventListener("TabSelected" /* TabSelected */, (event) => {
          if (!this.#updatingTabs && this.#selectedTab !== void 0 && widget2.selectedTabId !== null) {
            this.#selectedTab = widget2.selectedTabId;
          }
          const nodes = this.#getTabNodes(widget2);
          for (const child of nodes) {
            const isSelected = child.id === widget2.selectedTabId;
            if (isSelected !== child.hasAttribute("selected")) {
              child.toggleAttribute("selected", isSelected);
            }
          }
          this.dispatchEvent(new CustomEvent("select", {
            detail: {
              tabId: widget2.selectedTabId,
              prevTabId: event.data?.prevTabId,
              isUserGesture: event.data?.isUserGesture
            }
          }));
        });
        widget2.addEventListener("TabClosed" /* TabClosed */, (event) => {
          this.dispatchEvent(
            new CustomEvent("close", { detail: { tabId: event.data.tabId, isUserGesture: event.data.isUserGesture } })
          );
        });
        widget2.addEventListener("TabOrderChanged" /* TabOrderChanged */, (event) => {
          this.dispatchEvent(
            new CustomEvent("taborderchanged", { detail: { tabId: event.data.tabId, tabIds: widget2.tabIds() } })
          );
        });
        if (this.#placeholderElement) {
          widget2.setPlaceholderElement(this.#placeholderElement);
        }
        this.#syncTabs(widget2);
        return widget2;
      })
    );
  }
  attributeChangedCallback(name, _oldValue, newValue) {
    if (name === "vertical") {
      this.vertical = newValue !== null;
    } else if (name === "focus-header") {
      this.focusHeader = newValue !== null;
    } else if (name === "selected-tab") {
      this.selectedTab = newValue;
    }
  }
  resizerElement() {
    const widget2 = Widget.getOrCreateWidget(this);
    return widget2.headerElement();
  }
  connectedCallback() {
    super.connectedCallback();
    this.#syncTabs();
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.#tabObserver.disconnect();
  }
  #syncTabs(widget2 = this.getWidget()) {
    if (!widget2) {
      return;
    }
    this.#updateObserver(widget2);
    this.#updateTabs(widget2);
  }
  #updateObserver(widget2) {
    this.#tabObserver.disconnect();
    const nodes = this.#getTabNodes(widget2);
    for (const child of nodes) {
      this.#tabObserver.observe(child, {
        attributes: true,
        attributeFilter: [
          "label",
          "title",
          "tab-tooltip",
          "badge",
          "jslogcontext",
          "selected",
          "disabled",
          "closeable",
          "uncloseable"
        ]
      });
    }
  }
  #getTabNodes(widget2) {
    return Array.from(widget2.element.children).filter((c) => c.id !== "" && !c.hasAttribute("slot") && !c.classList.contains("tabbed-pane-header") && !c.classList.contains("tabbed-pane-content"));
  }
  #updateTabs(widget2 = this.getWidget()) {
    if (!widget2 || this.#updatingTabs) {
      return;
    }
    this.#updatingTabs = true;
    try {
      const tabs = [];
      const nodes = this.#getTabNodes(widget2);
      for (const child of nodes) {
        const id2 = child.id;
        const title = child.getAttribute("label") || child.getAttribute("title") || "";
        const tabTooltip = child.getAttribute("tab-tooltip") ?? void 0;
        const badge2 = child.getAttribute("badge");
        const jslogContext = child.getAttribute("jslogcontext") || void 0;
        const selected = this.#selectedTab !== void 0 ? id2 === this.#selectedTab : child.hasAttribute("selected");
        const enabled = !child.hasAttribute("disabled");
        const isCloseable = child.hasAttribute("closeable") ? true : child.hasAttribute("uncloseable") ? false : void 0;
        const view = Widget.getOrCreateWidget(child);
        view.setHideOnDetach();
        if (widget2.selectedTabId !== id2) {
          child.classList.add("hidden");
        }
        tabs.push({
          id: id2,
          title,
          view,
          tabTooltip,
          badge: badge2,
          jslogContext,
          selected,
          enabled,
          isCloseable
        });
      }
      const newIds = new Set(tabs.map((tab) => tab.id));
      for (const id2 of this.#managedTabIds) {
        if (!newIds.has(id2)) {
          widget2.closeTab(id2);
          this.#tabBadges.delete(id2);
        }
      }
      this.#managedTabIds = newIds;
      const selectedTabId = widget2.selectedTabId;
      const autoSelect = widget2.autoSelectFirstItemOnShow;
      if (tabs.some((tab) => tab.selected)) {
        widget2.setAutoSelectFirstItemOnShow(false);
      }
      let index = 0;
      for (const tab of tabs) {
        const existingTab = widget2.tabsById.get(tab.id);
        if (existingTab) {
          widget2.changeTabView(tab.id, tab.view);
          widget2.changeTabTitle(tab.id, tab.title, tab.tabTooltip);
          if (tab.jslogContext !== void 0) {
            existingTab.jslogContext = tab.jslogContext;
          }
          existingTab.closeable = tab.isCloseable ?? this.#closeableTabs;
          if (tab.previewFeature !== void 0) {
            existingTab.previewFeature = tab.previewFeature;
          }
          const currentIndex = widget2.tabIndex(tab.id);
          if (currentIndex !== index) {
            widget2.moveTab(tab.id, index);
          }
        } else {
          widget2.appendTab(
            tab.id,
            tab.title,
            tab.view,
            tab.tabTooltip,
            /* userGesture=*/
            false,
            tab.isCloseable,
            tab.previewFeature,
            index,
            tab.jslogContext
          );
        }
        const badge2 = tab.badge ?? null;
        if (this.#tabBadges.get(tab.id) !== badge2 && (badge2 !== null || this.#tabBadges.has(tab.id))) {
          this.#tabBadges.set(tab.id, badge2);
          widget2.setBadge(tab.id, badge2);
        }
        if (tab.enabled !== void 0) {
          widget2.setTabEnabled(tab.id, tab.enabled);
        }
        if (tab.selected && tab.id !== selectedTabId && widget2.selectedTabId !== tab.id) {
          widget2.selectTab(tab.id);
        }
        ++index;
      }
      widget2.setAutoSelectFirstItemOnShow(autoSelect);
    } finally {
      this.#updatingTabs = false;
    }
  }
};
customElements.define("devtools-tabbed-pane", TabbedPaneElement);

// ../../front_end/ui/legacy/ViewManager.ts
var ViewManager_exports = {};
__export(ViewManager_exports, {
  ContainerWidget: () => ContainerWidget,
  Events: () => Events7,
  PreRegisteredView: () => PreRegisteredView,
  StackLocation: () => StackLocation,
  ViewLocationCategory: () => ViewLocationCategory,
  ViewLocationValues: () => ViewLocationValues,
  ViewManager: () => ViewManager,
  ViewPersistence: () => ViewPersistence,
  defaultOptionsForTabs: () => defaultOptionsForTabs,
  getLocalizedViewLocationCategory: () => getLocalizedViewLocationCategory,
  getRegisteredLocationResolvers: () => getRegisteredLocationResolvers,
  maybeRemoveViewExtension: () => maybeRemoveViewExtension,
  registerLocationResolver: () => registerLocationResolver,
  registerViewExtension: () => registerViewExtension,
  resetViewRegistration: () => resetViewRegistration
});
import * as Common9 from "../../core/common/common.js";
import * as Host5 from "../../core/host/host.js";
import * as i18n13 from "../../core/i18n/i18n.js";
import * as Platform9 from "../../core/platform/platform.js";
import * as Root4 from "../../core/root/root.js";
import { createIcon as createIcon2 } from "../kit/kit.js";
import { nothing as nothing4, render as render4 } from "../lit/lit.js";
import * as VisualLogging6 from "../visual_logging/visual_logging.js";

// ../../front_end/ui/legacy/PlusButton.ts
var PlusButton_exports = {};
__export(PlusButton_exports, {
  PLUS_BUTTON_VIEW: () => PLUS_BUTTON_VIEW,
  PlusButtonPresenter: () => PlusButtonPresenter,
  installPlusButton: () => installPlusButton,
  populatePlusButtonMenu: () => populatePlusButtonMenu,
  revealOverflowTab: () => revealOverflowTab
});
import * as Host4 from "../../core/host/host.js";
import * as i18n11 from "../../core/i18n/i18n.js";
import { Directives as Directives3, html as html3, render as render3 } from "../lit/lit.js";

// ../../front_end/ui/legacy/ViewRegistration.ts
import * as i18n9 from "../../core/i18n/i18n.js";
import * as Root3 from "../../core/root/root.js";
var UIStrings5 = {
  /**
   * @description Badge label for an entry in the command menu that opens the Elements panel.
   */
  elements: "Elements",
  /**
   * @description Badge label for an entry in the command menu that opens the drawer.
   */
  drawer: "Drawer",
  /**
   * @description Badge label for an entry in the command menu that opens the drawer sidebar.
   */
  drawer_sidebar: "Drawer sidebar",
  /**
   * @description Badge label for an entry in the command menu that opens a panel.
   */
  panel: "Panel",
  /**
   * @description Badge label for an entry in the command menu that opens the Network panel.
   */
  network: "Network",
  /**
   * @description Badge label for an entry in the command menu that opens the Settings panel.
   */
  settings: "Settings",
  /**
   * @description Badge label for an entry in the command menu that opens the Sources panel.
   */
  sources: "Sources"
};
var str_5 = i18n9.i18n.registerUIStrings("ui/legacy/ViewRegistration.ts", UIStrings5);
var i18nString5 = i18n9.i18n.getLocalizedString.bind(void 0, str_5);
var ViewPersistence = /* @__PURE__ */ ((ViewPersistence2) => {
  ViewPersistence2["CLOSEABLE"] = "closeable";
  ViewPersistence2["PERMANENT"] = "permanent";
  ViewPersistence2["TRANSIENT"] = "transient";
  return ViewPersistence2;
})(ViewPersistence || {});
var ViewLocationValues = /* @__PURE__ */ ((ViewLocationValues2) => {
  ViewLocationValues2["PANEL"] = "panel";
  ViewLocationValues2["SETTINGS_VIEW"] = "settings-view";
  ViewLocationValues2["ELEMENTS_SIDEBAR"] = "elements-sidebar";
  ViewLocationValues2["SOURCES_SIDEBAR_BOTTOM"] = "sources.sidebar-bottom";
  ViewLocationValues2["NAVIGATOR_VIEW"] = "navigator-view";
  ViewLocationValues2["DRAWER_VIEW"] = "drawer-view";
  ViewLocationValues2["DRAWER_SIDEBAR"] = "drawer-sidebar";
  ViewLocationValues2["NETWORK_SIDEBAR"] = "network-sidebar";
  ViewLocationValues2["SOURCES_SIDEBAR_TOP"] = "sources.sidebar-top";
  ViewLocationValues2["SOURCES_SIDEBAR_TABS"] = "sources.sidebar-tabs";
  ViewLocationValues2["STATUS_BAR"] = "status-bar";
  return ViewLocationValues2;
})(ViewLocationValues || {});
var registeredViewExtensions = /* @__PURE__ */ new Map();
function registerViewExtension(registration) {
  const viewId = registration.id;
  if (registeredViewExtensions.has(viewId)) {
    throw new Error(`Duplicate view id '${viewId}'`);
  }
  registeredViewExtensions.set(viewId, registration);
}
function getRegisteredViewExtensions() {
  return registeredViewExtensions.values().filter(
    (view) => Root3.Runtime.Runtime.isDescriptorEnabled({ experiment: view.experiment, condition: view.condition })
  ).toArray();
}
function maybeRemoveViewExtension(viewId) {
  return registeredViewExtensions.delete(viewId);
}
var registeredLocationResolvers = [];
var viewLocationNameSet = /* @__PURE__ */ new Set();
function registerLocationResolver(registration) {
  const locationName = registration.name;
  if (viewLocationNameSet.has(locationName)) {
    throw new Error(`Duplicate view location name registration '${locationName}'`);
  }
  viewLocationNameSet.add(locationName);
  registeredLocationResolvers.push(registration);
}
function getRegisteredLocationResolvers() {
  return registeredLocationResolvers;
}
function resetViewRegistration() {
  registeredViewExtensions.clear();
  registeredLocationResolvers.length = 0;
  viewLocationNameSet.clear();
}
var ViewLocationCategory = /* @__PURE__ */ ((ViewLocationCategory2) => {
  ViewLocationCategory2["NONE"] = "";
  ViewLocationCategory2["ELEMENTS"] = "ELEMENTS";
  ViewLocationCategory2["DRAWER"] = "DRAWER";
  ViewLocationCategory2["DRAWER_SIDEBAR"] = "DRAWER_SIDEBAR";
  ViewLocationCategory2["PANEL"] = "PANEL";
  ViewLocationCategory2["NETWORK"] = "NETWORK";
  ViewLocationCategory2["SETTINGS"] = "SETTINGS";
  ViewLocationCategory2["SOURCES"] = "SOURCES";
  return ViewLocationCategory2;
})(ViewLocationCategory || {});
function getLocalizedViewLocationCategory(category) {
  switch (category) {
    case "ELEMENTS" /* ELEMENTS */:
      return i18nString5(UIStrings5.elements);
    case "DRAWER" /* DRAWER */:
      return i18nString5(UIStrings5.drawer);
    case "DRAWER_SIDEBAR" /* DRAWER_SIDEBAR */:
      return i18nString5(UIStrings5.drawer_sidebar);
    case "PANEL" /* PANEL */:
      return i18nString5(UIStrings5.panel);
    case "NETWORK" /* NETWORK */:
      return i18nString5(UIStrings5.network);
    case "SETTINGS" /* SETTINGS */:
      return i18nString5(UIStrings5.settings);
    case "SOURCES" /* SOURCES */:
      return i18nString5(UIStrings5.sources);
    case "" /* NONE */:
      return i18n9.i18n.lockedString("");
  }
}

// ../../front_end/ui/legacy/PlusButton.ts
var UIStrings6 = {
  /**
   * @description Default tooltip and accessible name for the plus button shown in a tab strip.
   */
  moreTools: "More tools"
};
var str_6 = i18n11.i18n.registerUIStrings("ui/legacy/PlusButton.ts", UIStrings6);
var i18nString6 = i18n11.i18n.getLocalizedString.bind(void 0, str_6);
var PlusButtonPresenter = class {
  #context;
  constructor(context) {
    this.#context = context;
  }
  buildModel() {
    const { tabbedPane, location, views, manager } = this.#context;
    const overflowTabs = tabbedPane.hiddenTabs().map((tab) => ({ id: tab.id, title: tab.title, jslogContext: tab.jslogContext }));
    const addToolEntries = [];
    const seenIds = new Set(overflowTabs.map((tab) => tab.id));
    const seenTitles = new Set(overflowTabs.map((tab) => tab.title));
    for (const view of views()) {
      if (tabbedPane.hasTab(view.viewId())) {
        seenIds.add(view.viewId());
        seenTitles.add(view.title());
        continue;
      }
      if (view.isTransient()) {
        continue;
      }
      if (seenIds.has(view.viewId()) || seenTitles.has(view.title())) {
        continue;
      }
      seenIds.add(view.viewId());
      seenTitles.add(view.title());
      const isIssuesPane = view.viewId() === "issues-pane";
      addToolEntries.push({
        title: view.title(),
        jslogContext: view.viewId(),
        isPreviewFeature: view.isPreviewFeature(),
        action: () => {
          if (isIssuesPane) {
            Host4.userMetrics.issuesPanelOpenedFrom(Host4.UserMetrics.IssueOpener.MORE_TOOLS_MENU);
          }
          this.#context.showView(view);
        }
      });
    }
    const otherLocation = location === "panel" /* PANEL */ ? "drawer-view" /* DRAWER_VIEW */ : location === "drawer-view" /* DRAWER_VIEW */ ? "panel" /* PANEL */ : null;
    if (otherLocation) {
      for (const view of manager.viewsForLocation(otherLocation)) {
        if (view.isTransient() || !view.isCloseable() || seenIds.has(view.viewId()) || seenTitles.has(view.title())) {
          continue;
        }
        seenIds.add(view.viewId());
        seenTitles.add(view.title());
        const viewId = view.viewId();
        addToolEntries.push({
          title: view.title(),
          jslogContext: viewId,
          isPreviewFeature: view.isPreviewFeature(),
          action: () => manager.moveView(viewId, location)
        });
      }
    }
    addToolEntries.sort((a, b) => a.title.localeCompare(b.title));
    return { overflowTabs, addToolEntries };
  }
};
function populatePlusButtonMenu(contextMenu, context) {
  const model = new PlusButtonPresenter(context).buildModel();
  const hasOverflow = model.overflowTabs.length > 0;
  for (const tab of model.overflowTabs) {
    contextMenu.defaultSection().appendItem(
      tab.title,
      () => revealOverflowTab(context.tabbedPane, tab.id),
      { jslogContext: tab.jslogContext ?? tab.id }
    );
  }
  const addToolSection = hasOverflow ? contextMenu.footerSection() : contextMenu.defaultSection();
  for (const entry of model.addToolEntries) {
    addToolSection.appendItem(
      entry.title,
      entry.action,
      { isPreviewFeature: entry.isPreviewFeature, jslogContext: entry.jslogContext }
    );
  }
}
function revealOverflowTab(tabbedPane, tabId) {
  if (tabbedPane.hiddenTabs().some((tab) => tab.id === tabId)) {
    const lastShown = tabbedPane.lastShownTabIndex();
    if (lastShown >= 0) {
      const currentIndex = tabbedPane.tabIndex(tabId);
      const targetIndex = currentIndex !== -1 && currentIndex < lastShown ? lastShown - 1 : lastShown;
      tabbedPane.moveTab(tabId, targetIndex);
    }
  }
  tabbedPane.selectTab(
    tabId,
    /* userGesture */
    true,
    /* forceFocus */
    true
  );
}
var PLUS_BUTTON_VIEW = (input, output, target) => {
  render3(
    html3`
        <devtools-menu-button
            ${Directives3.ref((el) => {
      output.button = el;
    })}
            slot="trailing-button"
            .iconName=${"plus"}
            .accessibleLabel=${input.title}
            .jslogContext=${input.jslogContext}
            .populateMenuCall=${input.populateMenuCall}>
        </devtools-menu-button>`,
    target
  );
};
function installPlusButton(context, options = {}) {
  const output = {};
  PLUS_BUTTON_VIEW(
    {
      title: options.title ?? i18nString6(UIStrings6.moreTools),
      jslogContext: options.jslogContext ?? "",
      populateMenuCall: (menu5) => populatePlusButtonMenu(menu5, context)
    },
    output,
    context.tabbedPane.element
  );
  if (!output.button) {
    throw new Error("installPlusButton: ref directive did not capture <devtools-menu-button>");
  }
  return output.button;
}

// ../../front_end/ui/legacy/StackedPane.ts
var StackedPane_exports = {};
__export(StackedPane_exports, {
  StackedPane: () => StackedPane
});
import { ExpandableSection } from "../kit/kit.js";
var StackedPane = class extends VBox {
  // Blink test(s) rely on this
  expandableContainers = /* @__PURE__ */ new Map();
  #viewStates = /* @__PURE__ */ new WeakMap();
  #createToolbar;
  #setWidgetForView;
  #onViewVisibilityChanged;
  constructor(createToolbar, setWidgetForView, onViewVisibilityChanged) {
    super();
    this.#createToolbar = createToolbar;
    this.#setWidgetForView = setWidgetForView;
    this.#onViewVisibilityChanged = onViewVisibilityChanged;
    markAsTree(this.element);
  }
  appendView(view, insertBefore) {
    if (this.expandableContainers.has(view.viewId())) {
      return;
    }
    const section4 = new ExpandableSection();
    section4.heading = view.title();
    section4.jslogContext = view.viewId();
    section4.addEventListener("toggle", () => this.#onOpenChanged(section4));
    section4.addEventListener("focuscontent", () => this.#viewStates.get(section4)?.widget?.focus());
    this.#viewStates.set(section4, { view });
    const beforeElement = insertBefore ? this.expandableContainers.get(insertBefore.viewId()) ?? null : null;
    this.contentElement.insertBefore(section4, beforeElement);
    this.expandableContainers.set(view.viewId(), section4);
  }
  wasShown() {
    super.wasShown();
    for (const [viewId, section4] of this.expandableContainers) {
      if (section4.open) {
        this.#onViewVisibilityChanged?.(viewId, true);
      }
    }
  }
  willHide() {
    super.willHide();
    for (const [viewId, section4] of this.expandableContainers) {
      if (section4.open) {
        this.#onViewVisibilityChanged?.(viewId, false);
      }
    }
  }
  removeView(view) {
    const section4 = this.expandableContainers.get(view.viewId());
    if (section4) {
      this.#viewStates.get(section4)?.widget?.detach();
      section4.remove();
      this.expandableContainers.delete(view.viewId());
    }
  }
  async expandView(view) {
    const section4 = this.expandableContainers.get(view.viewId());
    if (!section4) {
      return;
    }
    if (section4.open) {
      await this.#materialize(section4);
      return;
    }
    section4.open = true;
    await this.#onOpenChanged(section4);
  }
  isViewExpanded(viewId) {
    return this.expandableContainers.get(viewId)?.open ?? false;
  }
  getContainerForView(view) {
    return this.expandableContainers.get(view.viewId());
  }
  #materialize(section4) {
    const state = this.#viewStates.get(section4);
    if (!state) {
      return Promise.resolve();
    }
    if (!state.materializePromise) {
      const toolbarPromise = state.view.toolbarItems().then((toolbarItems) => {
        const toolbarElement = this.#createToolbar(toolbarItems);
        if (toolbarElement) {
          toolbarElement.slot = "actions";
          section4.appendChild(toolbarElement);
        }
      });
      const widgetPromise = state.view.widget().then((widget2) => {
        state.widget = widget2;
        this.#setWidgetForView(state.view, widget2);
      });
      state.materializePromise = Promise.all([toolbarPromise, widgetPromise]).then(() => {
      });
    }
    return state.materializePromise;
  }
  /** Shows or detaches the widget of the view after `section.open` changed. */
  async #onOpenChanged(section4) {
    const state = this.#viewStates.get(section4);
    if (!state) {
      return;
    }
    const open = section4.open;
    this.#onViewVisibilityChanged?.(state.view.viewId(), open);
    await this.#materialize(section4);
    if (!state.widget || this.expandableContainers.get(state.view.viewId()) !== section4) {
      return;
    }
    if (!open) {
      state.widget.detach();
    } else if (section4.open) {
      state.widget.show(section4);
    }
  }
};

// ../../front_end/ui/legacy/ViewManager.ts
var UIStrings7 = {
  /**
   * @description Accessible label for a panel view container.
   * @example {Sensors} PH1
   */
  sPanel: "{PH1} panel"
};
var str_7 = i18n13.i18n.registerUIStrings("ui/legacy/ViewManager.ts", UIStrings7);
var i18nString7 = i18n13.i18n.getLocalizedString.bind(void 0, str_7);
var defaultOptionsForTabs = {
  security: true,
  freestyler: true
};
var PreRegisteredView = class {
  viewRegistration;
  universe;
  widgetPromise;
  constructor(viewRegistration, universe) {
    this.viewRegistration = viewRegistration;
    this.universe = universe;
    this.widgetPromise = null;
  }
  title() {
    return this.viewRegistration.title();
  }
  commandPrompt() {
    return this.viewRegistration.commandPrompt();
  }
  isCloseable() {
    return this.viewRegistration.persistence === "closeable" /* CLOSEABLE */;
  }
  isPreviewFeature() {
    return Boolean(this.viewRegistration.isPreviewFeature);
  }
  featurePromotionId() {
    return this.viewRegistration.featurePromotionId;
  }
  iconName() {
    return this.viewRegistration.iconName;
  }
  isTransient() {
    return this.viewRegistration.persistence === "transient" /* TRANSIENT */;
  }
  viewId() {
    return this.viewRegistration.id;
  }
  location() {
    return this.viewRegistration.location;
  }
  order() {
    return this.viewRegistration.order;
  }
  settings() {
    return this.viewRegistration.settings;
  }
  tags() {
    if (this.viewRegistration.tags) {
      return this.viewRegistration.tags.map((tag) => tag()).join("\0");
    }
    return void 0;
  }
  persistence() {
    return this.viewRegistration.persistence;
  }
  async toolbarItems() {
    if (!this.viewRegistration.hasToolbar) {
      return nothing4;
    }
    const provider = await this.widget();
    return provider.toolbarItems();
  }
  widget() {
    if (this.widgetPromise === null) {
      if (!this.universe) {
        throw new Error(
          `Creating views via ViewManager requires a Foundation.Universe (view: ${this.viewRegistration.id})`
        );
      }
      this.widgetPromise = this.viewRegistration.loadView(this.universe);
    }
    return this.widgetPromise;
  }
  async disposeView() {
    if (this.widgetPromise === null) {
      return;
    }
    const widget2 = await this.widgetPromise;
    await widget2.ownerViewDisposed();
  }
  experiment() {
    return this.viewRegistration.experiment;
  }
  condition() {
    return this.viewRegistration.condition;
  }
};
var viewManagerInstance;
var Events7 = /* @__PURE__ */ ((Events12) => {
  Events12["VIEW_VISIBILITY_CHANGED"] = "ViewVisibilityChanged";
  return Events12;
})(Events7 || {});
var ViewManager = class _ViewManager extends Common9.ObjectWrapper.ObjectWrapper {
  views = /* @__PURE__ */ new Map();
  locationNameByViewId = /* @__PURE__ */ new Map();
  locationOverrideSetting;
  preRegisteredViews = [];
  // TODO(crbug.com/458180550): Pass the universe unconditionally once tests no longer rely
  //   on `instance()` to create ViewManagers lazily in after/afterEach blocks.
  constructor(universe) {
    super();
    this.locationOverrideSetting = Common9.Settings.Settings.instance().createSetting("views-location-override", {});
    const preferredExtensionLocations = this.locationOverrideSetting.get();
    const viewsByLocation = /* @__PURE__ */ new Map();
    for (const view of getRegisteredViewExtensions()) {
      const location = view.location || "none";
      const views = viewsByLocation.get(location) || [];
      views.push(new PreRegisteredView(view, universe));
      viewsByLocation.set(location, views);
    }
    let sortedViewExtensions = [];
    for (const views of viewsByLocation.values()) {
      views.sort((firstView, secondView) => {
        const firstViewOrder = firstView.order();
        const secondViewOrder = secondView.order();
        if (firstViewOrder !== void 0 && secondViewOrder !== void 0) {
          return firstViewOrder - secondViewOrder;
        }
        return 0;
      });
      sortedViewExtensions = sortedViewExtensions.concat(views);
    }
    for (const view of sortedViewExtensions) {
      const viewId = view.viewId();
      const location = view.location();
      if (this.views.has(viewId)) {
        throw new Error(`Duplicate view id '${viewId}'`);
      }
      if (!Platform9.StringUtilities.isExtendedKebabCase(viewId)) {
        throw new Error(`Invalid view ID '${viewId}'`);
      }
      this.views.set(viewId, view);
      this.preRegisteredViews.push(view);
      const locationName = preferredExtensionLocations[viewId] || location;
      this.locationNameByViewId.set(viewId, locationName);
    }
  }
  static instance(opts = { forceNew: null }) {
    const { forceNew, universe } = opts;
    if (!viewManagerInstance || forceNew) {
      viewManagerInstance = new _ViewManager(universe);
    }
    return viewManagerInstance;
  }
  static removeInstance() {
    viewManagerInstance = void 0;
  }
  static createToolbar(toolbarItems) {
    if (toolbarItems === nothing4) {
      return null;
    }
    const toolbar5 = document.createElement("devtools-toolbar");
    render4(toolbarItems, toolbar5);
    return toolbar5;
  }
  static setWidgetForView(view, widget2) {
    widgetForView.set(view, widget2);
  }
  getRegisteredViewExtensions() {
    return this.preRegisteredViews;
  }
  locationNameForViewId(viewId) {
    const locationName = this.locationNameByViewId.get(viewId);
    if (!locationName) {
      throw new Error(`No location name for view with id ${viewId}`);
    }
    return locationName;
  }
  /**
   * Moves a view to a new location
   */
  moveView(viewId, locationName, options) {
    const defaultOptions = { shouldSelectTab: true, overrideSaving: false };
    const { shouldSelectTab, overrideSaving } = options || defaultOptions;
    if (!viewId || !locationName) {
      return;
    }
    const view = this.view(viewId);
    if (!view) {
      return;
    }
    if (!overrideSaving) {
      this.locationNameByViewId.set(viewId, locationName);
      const locations = this.locationOverrideSetting.get();
      locations[viewId] = locationName;
      this.locationOverrideSetting.set(locations);
    }
    void this.resolveLocation(locationName).then((location) => {
      if (!location) {
        throw new Error("Move view: Could not resolve location for view: " + viewId);
      }
      location.reveal();
      return location.showView(
        view,
        void 0,
        /* userGesture*/
        true,
        /* omitFocus*/
        false,
        shouldSelectTab
      );
    });
  }
  revealView(view) {
    const location = locationForView.get(view);
    if (!location) {
      return Promise.resolve();
    }
    location.reveal();
    return location.showView(view);
  }
  /**
   * Show view in location
   */
  showViewInLocation(viewId, locationName, shouldSelectTab = true) {
    this.moveView(viewId, locationName, {
      shouldSelectTab,
      overrideSaving: true
    });
  }
  view(viewId) {
    const view = this.views.get(viewId);
    if (!view) {
      throw new Error(`No view with id ${viewId} found!`);
    }
    return view;
  }
  materializedWidget(viewId) {
    const view = this.views.get(viewId);
    if (!view) {
      return null;
    }
    return widgetForView.get(view) || null;
  }
  hasView(viewId) {
    return this.views.has(viewId);
  }
  async showView(viewId, userGesture, omitFocus) {
    const view = this.views.get(viewId);
    if (!view) {
      console.error("Could not find view for id: '" + viewId + "' " + new Error().stack);
      return;
    }
    const location = locationForView.get(view) ?? await this.resolveLocation(this.locationNameByViewId.get(viewId));
    if (!location) {
      throw new Error("Could not resolve location for view: " + viewId);
    }
    location.reveal();
    await location.showView(view, void 0, userGesture, omitFocus);
  }
  isViewVisible(viewId) {
    const view = this.views.get(viewId);
    if (!view) {
      return false;
    }
    const location = locationForView.get(view);
    if (!location) {
      return false;
    }
    return location.isViewVisible(view);
  }
  async resolveLocation(location) {
    if (!location) {
      return null;
    }
    const registeredResolvers = getRegisteredLocationResolvers().filter((resolver) => resolver.name === location);
    if (registeredResolvers.length > 1) {
      throw new Error("Duplicate resolver for location: " + location);
    }
    if (registeredResolvers.length) {
      const resolver = await registeredResolvers[0].loadResolver();
      return resolver.resolveLocation(location);
    }
    throw new Error("Unresolved location: " + location);
  }
  createTabbedLocation(revealCallback, location, restoreSelection, allowReorder, options) {
    return new TabbedLocation(this, revealCallback, location, restoreSelection, allowReorder, options);
  }
  createStackLocation(revealCallback, location, jslogContext) {
    return new StackLocation(this, revealCallback, location, jslogContext);
  }
  hasViewsForLocation(location) {
    return Boolean(this.viewsForLocation(location).length);
  }
  viewsForLocation(location) {
    const result = [];
    for (const [id2, view] of this.views.entries()) {
      if (this.locationNameByViewId.get(id2) === location) {
        result.push(view);
      }
    }
    return result;
  }
};
var widgetForView = /* @__PURE__ */ new WeakMap();
var ContainerWidget = class extends VBox {
  #view;
  materializePromise;
  constructor(element, view) {
    super(element instanceof HTMLElement ? element : void 0);
    this.element.classList.add("flex-auto", "view-container", "overflow-auto");
    this.element.tabIndex = -1;
    markAsTabpanel(this.element);
    this.setDefaultFocusedElement(this.element);
    if (element && !(element instanceof HTMLElement)) {
      this.view = element;
    } else if (view) {
      this.view = view;
    }
  }
  get view() {
    if (!this.#view) {
      throw new Error("ContainerWidget is missing a view");
    }
    return this.#view;
  }
  set view(view) {
    if (this.#view === view) {
      return;
    }
    this.#view = view;
    setLabel(this.element, i18nString7(UIStrings7.sPanel, { PH1: view.title() }));
  }
  materialize() {
    if (this.materializePromise) {
      return this.materializePromise;
    }
    const promises = [];
    promises.push(this.view.toolbarItems().then((toolbarItems) => {
      const toolbarElement = ViewManager.createToolbar(toolbarItems);
      if (toolbarElement) {
        this.element.insertBefore(toolbarElement, this.element.firstChild);
      }
    }));
    promises.push(this.view.widget().then((widget2) => {
      const shouldFocus = this.element.hasFocus();
      this.setDefaultFocusedElement(null);
      ViewManager.setWidgetForView(this.view, widget2);
      widget2.show(this.element);
      if (shouldFocus) {
        widget2.focus();
      }
    }));
    this.materializePromise = Promise.all(promises).then(() => {
    });
    return this.materializePromise;
  }
  wasShown() {
    super.wasShown();
    void this.materialize().then(() => {
      const widget2 = widgetForView.get(this.view);
      if (widget2) {
        widget2.show(this.element);
        this.wasShownForTest();
      }
    });
  }
  wasShownForTest() {
  }
};
var Location = class {
  manager;
  revealCallback;
  #widget;
  constructor(manager, widget2, revealCallback) {
    this.manager = manager;
    this.revealCallback = revealCallback;
    this.#widget = widget2;
  }
  widget() {
    return this.#widget;
  }
  reveal() {
    if (this.revealCallback) {
      this.revealCallback();
    }
  }
  showView(_view, _insertBefore, _userGesture, _omitFocus, _shouldSelectTab) {
    throw new Error("not implemented");
  }
  removeView(_view) {
    throw new Error("not implemented");
  }
  isViewVisible(_view) {
    throw new Error("not implemented");
  }
};
var locationForView = /* @__PURE__ */ new WeakMap();
var TabbedLocation = class _TabbedLocation extends Location {
  #tabbedPane;
  location;
  allowReorder;
  closeableTabSetting;
  tabOrderSetting;
  lastSelectedTabSetting;
  defaultTab;
  isLocationVisible;
  views = /* @__PURE__ */ new Map();
  constructor(manager, revealCallback, location, restoreSelection, allowReorder, options) {
    const tabbedPane = options?.tabbedPaneFactory ? options.tabbedPaneFactory() : new TabbedPane();
    if (allowReorder) {
      tabbedPane.setAllowTabReorder(true);
    }
    super(manager, tabbedPane, revealCallback);
    this.location = location;
    this.#tabbedPane = tabbedPane;
    this.allowReorder = allowReorder;
    this.#tabbedPane.addEventListener("TabSelected" /* TabSelected */, this.tabSelected, this);
    this.#tabbedPane.addEventListener("TabClosed" /* TabClosed */, this.tabClosed, this);
    this.#tabbedPane.addEventListener("PaneVisibilityChanged" /* PaneVisibilityChanged */, this.tabbedPaneVisibilityChanged, this);
    this.closeableTabSetting = Common9.Settings.Settings.instance().createSetting("closeable-tabs", {});
    this.setOrUpdateCloseableTabsSetting();
    this.tabOrderSetting = Common9.Settings.Settings.instance().createSetting(location + "-tab-order", {});
    this.#tabbedPane.addEventListener("TabOrderChanged" /* TabOrderChanged */, this.persistTabOrder, this);
    if (restoreSelection) {
      this.lastSelectedTabSetting = Common9.Settings.Settings.instance().createSetting(location + "-selected-tab", "");
    }
    this.defaultTab = options?.defaultTab;
    this.isLocationVisible = options?.isLocationVisible;
    if (options?.plusButton && Root4.Runtime.hostConfig.devToolsPlusButton?.enabled) {
      installPlusButton(
        {
          tabbedPane: this.#tabbedPane,
          location: this.location,
          // Use the local `views` map (not `manager.viewsForLocation`) so
          // cross-location moves added via `appendView` are reflected.
          views: () => this.views.values(),
          manager: this.manager,
          showView: (view) => {
            this.showView(
              view,
              void 0,
              /* userGesture */
              true
            ).catch((err) => console.error(err));
          }
        },
        options.plusButton
      );
    }
    if (location) {
      this.appendApplicableItems(location);
    }
  }
  setOrUpdateCloseableTabsSetting() {
    const newClosable = {
      ...defaultOptionsForTabs,
      ...this.closeableTabSetting.get()
    };
    this.closeableTabSetting.set(newClosable);
  }
  widget() {
    return this.#tabbedPane;
  }
  tabbedPane() {
    return this.#tabbedPane;
  }
  enableMoreTabsButton() {
    const moreTabsButton = new ToolbarMenuButton(
      this.appendTabsToMenu.bind(this),
      /* isIconDropdown */
      true,
      void 0,
      "more-tabs",
      "dots-vertical"
    );
    this.#tabbedPane.leftToolbar().appendToolbarItem(moreTabsButton);
    return moreTabsButton;
  }
  appendApplicableItems(locationName) {
    const views = this.manager.viewsForLocation(locationName);
    if (this.allowReorder) {
      let i = 0;
      const persistedOrders = this.tabOrderSetting.get();
      const orders = /* @__PURE__ */ new Map();
      for (const view of views) {
        orders.set(view.viewId(), persistedOrders[view.viewId()] || ++i * _TabbedLocation.orderStep);
      }
      views.sort((a, b) => orders.get(a.viewId()) - orders.get(b.viewId()));
    }
    for (const view of views) {
      const id2 = view.viewId();
      this.views.set(id2, view);
      locationForView.set(view, this);
      if (view.isTransient()) {
        continue;
      }
      if (!view.isCloseable()) {
        this.appendTab(view);
      } else if (this.closeableTabSetting.get()[id2]) {
        this.appendTab(view);
      }
    }
    if (this.defaultTab) {
      if (this.#tabbedPane.hasTab(this.defaultTab)) {
        this.#tabbedPane.selectTab(this.defaultTab);
      } else {
        const view = Array.from(this.views.values()).find((view2) => view2.viewId() === this.defaultTab);
        if (view) {
          void this.showView(view);
        }
      }
    } else if (this.lastSelectedTabSetting && this.#tabbedPane.hasTab(this.lastSelectedTabSetting.get())) {
      this.#tabbedPane.selectTab(this.lastSelectedTabSetting.get());
    }
  }
  appendTabsToMenu(contextMenu) {
    const views = Array.from(this.views.values());
    views.sort((viewa, viewb) => viewa.title().localeCompare(viewb.title()));
    for (const view of views) {
      const title = view.title();
      if (view.viewId() === "issues-pane") {
        contextMenu.defaultSection().appendItem(title, () => {
          Host5.userMetrics.issuesPanelOpenedFrom(Host5.UserMetrics.IssueOpener.HAMBURGER_MENU);
          void this.showView(view, void 0, true);
        }, { jslogContext: "issues-pane" });
        continue;
      }
      const isPreviewFeature = view.isPreviewFeature();
      contextMenu.defaultSection().appendItem(
        title,
        this.showView.bind(this, view, void 0, true),
        { isPreviewFeature, jslogContext: view.viewId() }
      );
    }
  }
  appendTab(view, index) {
    this.#tabbedPane.appendTab(
      view.viewId(),
      view.title(),
      new ContainerWidget(view),
      void 0,
      false,
      view.isCloseable() || view.isTransient(),
      view.isPreviewFeature(),
      index
    );
    const iconName = view.iconName();
    if (iconName) {
      const icon = createIcon2(iconName);
      this.#tabbedPane.setTabIcon(view.viewId(), icon);
    }
  }
  appendView(view, insertBefore) {
    if (this.#tabbedPane.hasTab(view.viewId())) {
      return;
    }
    const oldLocation = locationForView.get(view);
    if (oldLocation && oldLocation !== this) {
      oldLocation.removeView(view);
    }
    locationForView.set(view, this);
    this.manager.views.set(view.viewId(), view);
    this.views.set(view.viewId(), view);
    let index = void 0;
    const tabIds = this.#tabbedPane.tabIds();
    if (this.allowReorder) {
      const orderSetting = this.tabOrderSetting.get();
      const order = orderSetting[view.viewId()];
      for (let i = 0; order && i < tabIds.length; ++i) {
        if (orderSetting[tabIds[i]] && orderSetting[tabIds[i]] > order) {
          index = i;
          break;
        }
      }
    } else if (insertBefore) {
      for (let i = 0; i < tabIds.length; ++i) {
        if (tabIds[i] === insertBefore.viewId()) {
          index = i;
          break;
        }
      }
    }
    this.appendTab(view, index);
    if (view.isCloseable()) {
      const tabs = this.closeableTabSetting.get();
      const tabId = view.viewId();
      if (!tabs[tabId]) {
        tabs[tabId] = true;
        this.closeableTabSetting.set(tabs);
      }
    }
    this.persistTabOrder();
  }
  async showView(view, insertBefore, userGesture, omitFocus, shouldSelectTab = true) {
    this.appendView(view, insertBefore);
    if (shouldSelectTab) {
      this.#tabbedPane.selectTab(view.viewId(), userGesture);
    }
    if (!omitFocus) {
      this.#tabbedPane.focus();
    }
    const widget2 = this.#tabbedPane.tabView(view.viewId());
    await widget2.materialize();
  }
  removeView(view) {
    if (!this.#tabbedPane.hasTab(view.viewId())) {
      return;
    }
    locationForView.delete(view);
    this.manager.views.delete(view.viewId());
    this.#tabbedPane.closeTab(view.viewId());
    this.views.delete(view.viewId());
  }
  isViewVisible(view) {
    const locationVisible = this.isLocationVisible ? this.isLocationVisible() : this.#tabbedPane.isShowing();
    return locationVisible && this.#tabbedPane.selectedTabId === view.viewId();
  }
  tabbedPaneVisibilityChanged(event) {
    if (!this.#tabbedPane.selectedTabId) {
      return;
    }
    this.manager.dispatchEventToListeners("ViewVisibilityChanged" /* VIEW_VISIBILITY_CHANGED */, {
      location: this.location,
      revealedViewId: event.data.isVisible ? this.#tabbedPane.selectedTabId : void 0,
      hiddenViewId: event.data.isVisible ? void 0 : this.#tabbedPane.selectedTabId
    });
  }
  tabSelected(event) {
    const { tabId, prevTabId, isUserGesture } = event.data;
    if (this.lastSelectedTabSetting && isUserGesture) {
      this.lastSelectedTabSetting.set(tabId);
    }
    this.manager.dispatchEventToListeners("ViewVisibilityChanged" /* VIEW_VISIBILITY_CHANGED */, {
      location: this.location,
      revealedViewId: tabId,
      hiddenViewId: prevTabId
    });
  }
  tabClosed(event) {
    const { tabId } = event.data;
    const tabs = this.closeableTabSetting.get();
    if (tabs[tabId]) {
      tabs[tabId] = false;
      this.closeableTabSetting.set(tabs);
    }
    const view = this.views.get(tabId);
    if (view) {
      void view.disposeView();
    }
  }
  persistTabOrder() {
    const tabIds = this.#tabbedPane.tabIds();
    const tabOrders = {};
    for (let i = 0; i < tabIds.length; i++) {
      tabOrders[tabIds[i]] = (i + 1) * _TabbedLocation.orderStep;
    }
    const oldTabOrder = this.tabOrderSetting.get();
    const oldTabArray = Object.keys(oldTabOrder);
    oldTabArray.sort((a, b) => oldTabOrder[a] - oldTabOrder[b]);
    let lastOrder = 0;
    for (const key of oldTabArray) {
      if (key in tabOrders) {
        lastOrder = tabOrders[key];
        continue;
      }
      tabOrders[key] = ++lastOrder;
    }
    this.tabOrderSetting.set(tabOrders);
  }
  static orderStep = 10;
  // Keep in sync with descriptors.
};
var StackLocation = class extends Location {
  stackedPane;
  location;
  #isVisible;
  constructor(manager, revealCallback, location, jslogContext, initialVisibility = true) {
    const stackedPane = new StackedPane(ViewManager.createToolbar, ViewManager.setWidgetForView, (viewId, isExpanded) => {
      if (this.#isVisible) {
        manager.dispatchEventToListeners("ViewVisibilityChanged" /* VIEW_VISIBILITY_CHANGED */, {
          location: this.location,
          revealedViewId: isExpanded ? viewId : void 0,
          hiddenViewId: isExpanded ? void 0 : viewId
        });
      }
    });
    stackedPane.element.setAttribute("jslog", `${VisualLogging6.pane(jslogContext || "sidebar").track({ resize: true })}`);
    super(manager, stackedPane, revealCallback);
    this.location = location || "";
    this.stackedPane = stackedPane;
    this.#isVisible = initialVisibility;
    if (location) {
      this.appendApplicableItems(location);
    }
  }
  /**
   * Blink web tests read this map. It keeps the API of the former container
   * widgets. Do not use it in DevTools code.
   */
  get expandableContainers() {
    const containers2 = /* @__PURE__ */ new Map();
    for (const [viewId, section4] of this.stackedPane.expandableContainers) {
      containers2.set(viewId, {
        element: section4,
        contentElement: section4.shadowRoot?.getElementById("container") ?? section4,
        expand: async () => {
          const view = this.manager.views.get(viewId);
          if (view) {
            await this.stackedPane.expandView(view);
          }
        }
      });
    }
    return containers2;
  }
  notifyVisibilityChanged(isVisible) {
    if (this.#isVisible === isVisible) {
      return;
    }
    this.#isVisible = isVisible;
    for (const [viewId, container] of this.stackedPane.expandableContainers) {
      if (container.open) {
        this.manager.dispatchEventToListeners("ViewVisibilityChanged" /* VIEW_VISIBILITY_CHANGED */, {
          location: this.location,
          revealedViewId: isVisible ? viewId : void 0,
          hiddenViewId: isVisible ? void 0 : viewId
        });
      }
    }
  }
  appendView(view, insertBefore) {
    const oldLocation = locationForView.get(view);
    if (oldLocation && oldLocation !== this) {
      oldLocation.removeView(view);
    }
    locationForView.set(view, this);
    this.manager.views.set(view.viewId(), view);
    this.stackedPane.appendView(view, insertBefore);
  }
  async showView(view, insertBefore) {
    this.appendView(view, insertBefore);
    await this.stackedPane.expandView(view);
  }
  removeView(view) {
    this.stackedPane.removeView(view);
    locationForView.delete(view);
    this.manager.views.delete(view.viewId());
  }
  isViewVisible(view) {
    return this.#isVisible && this.stackedPane.isViewExpanded(view.viewId());
  }
  appendApplicableItems(locationName) {
    for (const view of this.manager.viewsForLocation(locationName)) {
      this.appendView(view);
    }
  }
};

// ../../front_end/ui/legacy/InspectorDrawerView.ts
var VERTICAL_MINIMIZED_DRAWER_SIZE = 27;
var DEFAULT_DRAWER_TABBED_PANE_VIEW = (input, _output, target) => {
  render5(
    html4`<style>${inspectorDrawerTabbedPane_css_default}</style>`,
    target,
    {
      container: {
        classes: [
          "drawer-tabbed-pane",
          ...input.isVerticalMinimized ? ["drawer-minimized-vertical"] : []
        ],
        attributes: {
          role: "complementary",
          "aria-label": input.label,
          jslog: `${VisualLogging7.drawer().track({ resize: true })}`
        }
      }
    }
  );
};
var DrawerTabbedPane = class extends TabbedPane {
  #label;
  #view;
  #isVerticalMinimized = false;
  #renderedVerticalMinimized = false;
  constructor(label, view = DEFAULT_DRAWER_TABBED_PANE_VIEW) {
    super();
    this.#label = label;
    this.#view = view;
    this.performUpdate();
  }
  setVerticalMinimized(isMinimized) {
    if (this.#isVerticalMinimized === isMinimized) {
      return;
    }
    this.#isVerticalMinimized = isMinimized;
    this.performUpdate();
  }
  performUpdate() {
    if (#view in this && this.element.shadowRoot) {
      this.#view(
        {
          isVerticalMinimized: this.#isVerticalMinimized,
          label: this.#label
        },
        void 0,
        this.element.shadowRoot
      );
      const wasVerticalMinimized = this.#renderedVerticalMinimized;
      this.#renderedVerticalMinimized = this.#isVerticalMinimized;
      if (wasVerticalMinimized && !this.#isVerticalMinimized) {
        this.clearMeasuredWidths();
      }
    }
    super.performUpdate();
  }
};
var UIStrings8 = {
  /**
   * @description Title and tooltip text for the more tools menu button in the drawer.
   */
  moreTools: "More tools",
  /**
   * @description Tooltip text for the minimize button in the drawer.
   */
  minimizeDrawer: "Minimize drawer",
  /**
   * @description Tooltip text for the expand button in the drawer.
   */
  expandDrawer: "Expand drawer",
  /**
   * @description Tooltip text for the close button in the drawer.
   */
  closeDrawer: "Close drawer",
  /**
   * @description Tooltip text for the toggle orientation button in the drawer.
   */
  toggleDrawerOrientation: "Toggle drawer orientation"
};
var str_8 = i18n15.i18n.registerUIStrings("ui/legacy/InspectorDrawerView.ts", UIStrings8);
var i18nString8 = i18n15.i18n.getLocalizedString.bind(void 0, str_8);
var DEFAULT_TOOLBAR_VIEW = (input, _output, target) => {
  const minimizeExpandIcon = input.isMinimized ? input.isVertical ? "right-panel-open" : "bottom-panel-open" : input.isVertical ? "right-panel-close" : "bottom-panel-close";
  const minimizeExpandLabel = input.isMinimized ? i18nString8(UIStrings8.expandDrawer) : i18nString8(UIStrings8.minimizeDrawer);
  const orientationIcon = input.isVertical ? "dock-bottom" : "dock-right";
  const orientationLabel = i18nString8(UIStrings8.toggleDrawerOrientation);
  const closeLabel = i18nString8(UIStrings8.closeDrawer);
  render5(html4`
    ${input.showOrientationToggle ? html4`
      <devtools-button
          class="toolbar-button"
          .iconName=${orientationIcon}
          .variant=${Buttons3.Button.Variant.ICON}
          .accessibleLabel=${orientationLabel}
          .title=${orientationLabel}
          jslog=${VisualLogging7.toggle("toggle-drawer-orientation").track({ click: true })}
          @click=${() => input.onToggleOrientation()}></devtools-button>` : nothing5}
    <devtools-button
        class="toolbar-button"
        .iconName=${minimizeExpandIcon}
        .variant=${Buttons3.Button.Variant.ICON}
        .accessibleLabel=${minimizeExpandLabel}
        .title=${minimizeExpandLabel}
        jslog=${VisualLogging7.toggle("minimize-drawer").track({ click: true })}
        @click=${() => input.onToggleMinimized()}></devtools-button>
    <devtools-button
        class="toolbar-button"
        .iconName=${"cross"}
        .variant=${Buttons3.Button.Variant.ICON}
        .accessibleLabel=${closeLabel}
        .title=${closeLabel}
        jslog=${VisualLogging7.close("close-drawer").track({ click: true })}
        @click=${() => input.onClose()}></devtools-button>
  `, target);
};
var InspectorDrawerView = class {
  tabbedLocation;
  tabbedPane;
  #splitWidget = null;
  #drawerMinimizedSetting;
  #verticalExpandedMinimumWidth;
  #minimumSizes;
  #setInspectorMinimumSize;
  #isVertical;
  #isMinimized = false;
  #showMode = "OnlyMain" /* ONLY_MAIN */;
  #hasExplicitShowMode = false;
  #pendingDrawerSize = null;
  #pendingInitialTabId = null;
  #drawerSizeBeforeMinimize = 0;
  #toolbarView;
  #enableOrientationToggle;
  #onToggleMinimized;
  #onHide;
  #onToggleOrientation;
  #moreTabsButton;
  #onExpandFromMinimized;
  #onMinimizeFromTabInteraction;
  #onTabSelected;
  #isConsoleOpenInMainAndDrawer;
  constructor(options) {
    this.#isVertical = options.isVertical;
    this.#verticalExpandedMinimumWidth = options.verticalExpandedMinimumWidth;
    this.#minimumSizes = options.minimumSizes;
    this.#setInspectorMinimumSize = options.setInspectorMinimumSize;
    this.#toolbarView = options.toolbarView ?? DEFAULT_TOOLBAR_VIEW;
    this.#enableOrientationToggle = options.enableOrientationToggle;
    this.#onToggleMinimized = options.onToggleMinimized;
    this.#onHide = options.onHide;
    this.#onToggleOrientation = options.onToggleOrientation;
    this.#onExpandFromMinimized = options.onExpandFromMinimized;
    this.#onMinimizeFromTabInteraction = options.onMinimizeFromTabInteraction;
    this.#onTabSelected = options.onTabSelected;
    this.#isConsoleOpenInMainAndDrawer = options.isConsoleOpenInMainAndDrawer;
    this.#drawerMinimizedSetting = Common10.Settings.Settings.instance().createLocalSetting("inspector.drawer-minimized", false);
    this.tabbedLocation = ViewManager.instance().createTabbedLocation(options.revealDrawer, "drawer-view", true, true, {
      isLocationVisible: options.isVisible,
      tabbedPaneFactory: () => new DrawerTabbedPane(options.drawerLabel, options.drawerTabbedPaneView),
      plusButton: { title: i18nString8(UIStrings8.moreTools), jslogContext: "plus-button-drawer" }
    });
    if (Root5.Runtime.hostConfig.devToolsPlusButton?.enabled) {
      this.#moreTabsButton = null;
    } else {
      this.#moreTabsButton = this.tabbedLocation.enableMoreTabsButton();
      this.#moreTabsButton.setTitle(i18nString8(UIStrings8.moreTools));
    }
    this.tabbedPane = this.tabbedLocation.tabbedPane();
    this.#pendingInitialTabId = this.tabbedPane.selectedTabId;
    this.tabbedPane.addEventListener("TabInvoked" /* TabInvoked */, this.#drawerTabInvoked, this);
    this.tabbedPane.addEventListener("TabSelected" /* TabSelected */, this.#drawerTabSelected, this);
    this.tabbedPane.setTabDelegate(options.tabDelegate);
    this.tabbedPane.headerElement().setAttribute("jslog", `${VisualLogging7.toolbar("drawer").track({
      drag: true,
      keydown: "ArrowUp|ArrowLeft|ArrowDown|ArrowRight|Enter|Space"
    })}`);
    if (options.splitWidget) {
      this.attachSplitWidget(options.splitWidget);
    } else {
      this.#updatePresentation(false);
    }
  }
  attachSplitWidget(splitWidget) {
    if (this.#splitWidget === splitWidget) {
      return;
    }
    const previousSplitWidget = this.#splitWidget;
    if (previousSplitWidget) {
      previousSplitWidget.uninstallResizer(this.tabbedPane.headerElement());
      this.#isVertical = previousSplitWidget.isVertical();
      this.#showMode = previousSplitWidget.showMode();
      this.#isMinimized = previousSplitWidget.isSidebarMinimized();
      this.#hasExplicitShowMode = true;
      if (this.#pendingDrawerSize === null) {
        if (!this.#isMinimized && previousSplitWidget.sidebarSize() > 0) {
          this.#pendingDrawerSize = previousSplitWidget.sidebarSize();
        } else if (this.#isMinimized && this.#drawerSizeBeforeMinimize > 0) {
          this.#pendingDrawerSize = this.#drawerSizeBeforeMinimize;
        }
      }
      if (this.#showMode === "OnlyMain" /* ONLY_MAIN */) {
        previousSplitWidget.hideSidebar(false);
      } else if (this.#showMode === "OnlySidebar" /* ONLY_SIDEBAR */) {
        previousSplitWidget.hideMain(false);
      }
      this.tabbedPane.detach();
    }
    this.#splitWidget = splitWidget;
    if (splitWidget.isVertical() !== this.#isVertical) {
      splitWidget.setVertical(this.#isVertical);
    }
    splitWidget.installResizer(this.tabbedPane.headerElement());
    splitWidget.setSidebarWidget(this.tabbedPane);
    const pendingDrawerSize = this.#pendingDrawerSize;
    this.#pendingDrawerSize = null;
    if (this.#hasExplicitShowMode) {
      this.applyState(this.#showMode, this.#isMinimized);
    } else {
      this.#showMode = splitWidget.showMode();
      if (this.#isMinimized && splitWidget.showMode() === "Both" /* BOTH */) {
        this.setMinimized(true);
      } else {
        this.#isMinimized = false;
        this.#updatePresentation(false);
      }
    }
    if (pendingDrawerSize !== null) {
      if (this.isMinimized()) {
        this.#drawerSizeBeforeMinimize = pendingDrawerSize;
      } else {
        splitWidget.setSidebarSize(pendingDrawerSize);
      }
    }
    this.#reportPendingInitialTabIfVisible();
  }
  #reportPendingInitialTabIfVisible() {
    if (this.#pendingInitialTabId && this.showMode() !== "OnlyMain" /* ONLY_MAIN */) {
      const tabId = this.#pendingInitialTabId;
      this.#pendingInitialTabId = null;
      this.#onTabSelected(tabId);
    }
  }
  showMode() {
    return this.#splitWidget ? this.#splitWidget.showMode() : this.#showMode;
  }
  sidebarIsShowing() {
    return this.#splitWidget ? this.#splitWidget.sidebarIsShowing() : this.#showMode !== "OnlyMain" /* ONLY_MAIN */;
  }
  restoreMinimizedStateFromSettings() {
    if (!this.#drawerMinimizedSetting.get()) {
      return;
    }
    this.#showMode = "Both" /* BOTH */;
    if (this.#splitWidget) {
      this.#splitWidget.showBoth();
    } else {
      this.#hasExplicitShowMode = true;
    }
    this.setMinimized(true);
    this.#reportPendingInitialTabIfVisible();
  }
  setVertical(shouldBeVertical) {
    if (shouldBeVertical === this.isVertical()) {
      return;
    }
    const previousShowMode = this.showMode();
    const wasDrawerMinimized = this.isMinimized();
    this.#isVertical = shouldBeVertical;
    this.#splitWidget?.setVertical(shouldBeVertical);
    this.#updatePresentation(wasDrawerMinimized);
    if (this.#splitWidget || this.#hasExplicitShowMode) {
      this.applyState(previousShowMode, wasDrawerMinimized);
    }
  }
  applyState(showMode, minimized) {
    const wasDrawerVisible = this.#showMode !== "OnlyMain" /* ONLY_MAIN */ && !this.#isMinimized;
    this.#showMode = showMode;
    if (!this.#splitWidget) {
      this.#hasExplicitShowMode = true;
      const shouldBeMinimized2 = showMode === "Both" /* BOTH */ && minimized;
      if (showMode === "Both" /* BOTH */) {
        this.setMinimized(shouldBeMinimized2);
      } else {
        this.#isMinimized = false;
        this.#updatePresentation(false);
        this.#drawerMinimizedSetting.set(false);
      }
      this.#reportPendingInitialTabIfVisible();
      return;
    }
    if (this.#splitWidget.showMode() !== showMode) {
      switch (showMode) {
        case "Both" /* BOTH */:
          this.#splitWidget.showBoth();
          break;
        case "OnlyMain" /* ONLY_MAIN */:
          this.#splitWidget.hideSidebar();
          break;
        case "OnlySidebar" /* ONLY_SIDEBAR */:
          this.#splitWidget.hideMain();
          break;
      }
    }
    const shouldBeMinimized = showMode === "Both" /* BOTH */ && minimized;
    if (showMode === "Both" /* BOTH */) {
      this.#setMinimizedInternal(shouldBeMinimized, wasDrawerVisible);
      this.#reportPendingInitialTabIfVisible();
      return;
    }
    this.#isMinimized = false;
    this.#splitWidget.setSidebarMinimized(false);
    this.#splitWidget.setResizable(false);
    this.#updatePresentation(false);
    this.#drawerMinimizedSetting.set(false);
    this.#dispatchPaneVisibilityChangedIfNeeded(wasDrawerVisible);
    this.#reportPendingInitialTabIfVisible();
  }
  show(hasTargetDrawer) {
    const wasDrawerVisible = this.isVisibleForEvents();
    this.tabbedPane.setAutoSelectFirstItemOnShow(!hasTargetDrawer);
    this.#showMode = "Both" /* BOTH */;
    if (this.#splitWidget) {
      this.#splitWidget.showBoth();
    } else {
      this.#hasExplicitShowMode = true;
    }
    this.#updatePresentation(this.isMinimized());
    this.#dispatchPaneVisibilityChangedIfNeeded(wasDrawerVisible);
    this.#reportPendingInitialTabIfVisible();
  }
  hide() {
    const wasDrawerVisible = this.isVisibleForEvents();
    const wasMinimized = this.isMinimized();
    this.#showMode = "OnlyMain" /* ONLY_MAIN */;
    if (this.#splitWidget) {
      this.#splitWidget.hideSidebar(!wasMinimized);
    } else {
      this.#hasExplicitShowMode = true;
    }
    this.#isMinimized = false;
    this.#updatePresentation(false);
    if (wasMinimized) {
      this.#splitWidget?.setSidebarMinimized(false);
      this.#splitWidget?.setResizable(true);
    }
    this.#drawerMinimizedSetting.set(false);
    this.#dispatchPaneVisibilityChangedIfNeeded(wasDrawerVisible);
  }
  setMinimized(minimized) {
    this.#setMinimizedInternal(minimized, this.isVisibleForEvents());
  }
  #setMinimizedInternal(minimized, wasDrawerVisible) {
    if (minimized && !this.isMinimized() && this.#splitWidget) {
      this.#drawerSizeBeforeMinimize = this.#splitWidget.sidebarSize();
    }
    this.#isMinimized = minimized;
    this.#updatePresentation(minimized);
    this.#splitWidget?.setSidebarMinimized(minimized);
    this.#dispatchPaneVisibilityChangedIfNeeded(wasDrawerVisible);
    this.#splitWidget?.setResizable(!minimized);
    this.#drawerMinimizedSetting.set(minimized);
    if (!minimized && this.#drawerSizeBeforeMinimize > 0 && this.#splitWidget) {
      this.#splitWidget.setSidebarSize(this.#drawerSizeBeforeMinimize);
    }
  }
  drawerVisible() {
    return this.#splitWidget?.isShowing() ? this.tabbedPane.isShowing() : this.sidebarIsShowing();
  }
  isVisibleForEvents() {
    return this.sidebarIsShowing() && !this.isMinimized();
  }
  drawerSize() {
    return this.#splitWidget ? this.#splitWidget.sidebarSize() : this.#pendingDrawerSize ?? 0;
  }
  setDrawerSize(size) {
    if (!this.#splitWidget) {
      this.#pendingDrawerSize = size;
      return;
    }
    this.#splitWidget.setSidebarSize(size);
  }
  totalSize() {
    return this.#splitWidget ? this.#splitWidget.totalSize() : 0;
  }
  isMinimized() {
    return this.#splitWidget ? this.#splitWidget.isSidebarMinimized() : this.#isMinimized;
  }
  isVertical() {
    return this.#splitWidget ? this.#splitWidget.isVertical() : this.#isVertical;
  }
  updatePresentation({ isVertical, isMinimized, verticalExpandedMinimumWidth }) {
    this.#toolbarView(
      {
        isVertical,
        isMinimized,
        showOrientationToggle: this.#enableOrientationToggle,
        onToggleOrientation: this.#onToggleOrientation,
        onToggleMinimized: this.#onToggleMinimized,
        onClose: this.#onHide
      },
      void 0,
      this.tabbedPane.rightToolbar()
    );
    const isVerticalAndMinimized = isVertical && isMinimized;
    if (isVerticalAndMinimized) {
      this.tabbedPane.setMinimumSize(VERTICAL_MINIMIZED_DRAWER_SIZE, VERTICAL_MINIMIZED_DRAWER_SIZE);
    } else if (isVertical) {
      this.tabbedPane.setMinimumSize(verticalExpandedMinimumWidth, VERTICAL_MINIMIZED_DRAWER_SIZE);
    } else {
      this.tabbedPane.setMinimumSize(0, VERTICAL_MINIMIZED_DRAWER_SIZE);
    }
    this.tabbedPane.setVerticalMinimized(isVerticalAndMinimized);
    if (this.#moreTabsButton) {
      this.#moreTabsButton.setVisible(!isVerticalAndMinimized);
    }
  }
  #updatePresentation(minimized) {
    const requireVerticalMinimumWidth = this.isVertical() && this.sidebarIsShowing() && !minimized;
    this.#setInspectorMinimumSize(
      requireVerticalMinimumWidth ? this.#minimumSizes.inspectorWidthWhenVertical : this.#minimumSizes.inspectorWidthWhenHorizontal,
      this.#minimumSizes.inspectorHeight
    );
    const drawerIsVertical = this.isVertical();
    this.updatePresentation({
      isVertical: drawerIsVertical,
      isMinimized: minimized,
      verticalExpandedMinimumWidth: this.#verticalExpandedMinimumWidth
    });
  }
  #dispatchPaneVisibilityChangedIfNeeded(wasDrawerVisible) {
    const isDrawerVisible = this.isVisibleForEvents();
    if (wasDrawerVisible === isDrawerVisible) {
      return;
    }
    this.tabbedPane.dispatchEventToListeners("PaneVisibilityChanged" /* PaneVisibilityChanged */, { isVisible: isDrawerVisible });
  }
  #drawerTabSelected(event) {
    const { tabId, prevTabId, isUserGesture } = event.data;
    this.#pendingInitialTabId = null;
    this.#onTabSelected(tabId);
    if (this.#isConsoleOpenInMainAndDrawer(tabId)) {
      return;
    }
    if (isUserGesture && prevTabId && prevTabId !== tabId && this.isMinimized()) {
      this.#onExpandFromMinimized();
    }
  }
  #drawerTabInvoked(event) {
    const { tabId, isUserGesture } = event.data;
    if (isUserGesture && this.#isConsoleOpenInMainAndDrawer(tabId)) {
      if (!this.isMinimized()) {
        this.#onMinimizeFromTabInteraction();
      }
      return;
    }
    if (isUserGesture && this.isMinimized()) {
      this.#onExpandFromMinimized();
    }
  }
};

// ../../front_end/ui/legacy/StatusBar.ts
var StatusBar_exports = {};
__export(StatusBar_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW2,
  StatusBarWidget: () => StatusBarWidget
});
import * as Lit2 from "../lit/lit.js";

// gen/front_end/ui/legacy/statusBar.css.js
var statusBar_css_default = `/* Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file. */

@scope to (devtools-widget > *) {
  :scope {
    flex: none;
  }

  .status-bar {
    display: flex;
    padding-inline: var(--sys-size-5);
    border-top: var(--sys-size-1) solid var(--sys-color-divider);
    background: var(--sys-color-cdt-base-container);
  }

  /* Hide the bar when no visible item renders anything besides its style tag.
   * Status bar items are expected to be light DOM widgets (see
   * docs/ui_engineering.md "Styling"); content in a shadow root is not detected. */
  .status-bar:not(:has(> :not(.hidden) > :not(style))) {
    display: none;
  }

  /* The items have the vertical padding of the bar, so that a separator has the full height of the bar.
   * The content of the items stretches, so that the pills of all items have the same height. */
  .status-bar > * {
    display: flex;
    flex: none;
    padding-block: var(--sys-size-4);
  }

  /* Separate the visible items that render something. */
  .status-bar > :not(.hidden):has(> :not(style)) {
    & ~ & {
      margin-inline-start: var(--sys-size-5);
      padding-inline-start: var(--sys-size-5);
      border-inline-start: var(--sys-size-1) solid var(--sys-color-divider);
    }
  }
}

/*# sourceURL=${import.meta.resolve("./statusBar.css")} */`;

// ../../front_end/ui/legacy/StatusBar.ts
var { html: html5, render: render6 } = Lit2;
var DEFAULT_VIEW2 = (_input, _output, target) => {
  render6(html5`
    <style>${statusBar_css_default}</style>
    <div class="status-bar"></div>
  `, target);
};
var StatusBarWidget = class extends Widget {
  #view;
  #containerElement;
  #widgets = [];
  #viewsLoadedPromise;
  constructor(element, view = DEFAULT_VIEW2) {
    super(element);
    this.#view = view;
  }
  viewsLoadedForTest() {
    return this.#viewsLoadedPromise ?? Promise.resolve();
  }
  #attachWidgets() {
    if (!this.#containerElement) {
      return;
    }
    for (const widget2 of this.#widgets) {
      if (widget2.isHidden()) {
        widget2.show(this.#containerElement);
      }
    }
  }
  async #loadViews() {
    const views = ViewManager.instance().viewsForLocation(
      "status-bar" /* STATUS_BAR */
    );
    for (const view of views) {
      const widget2 = await view.widget();
      if (widget2 instanceof Widget && !this.#widgets.includes(widget2)) {
        this.#widgets.push(widget2);
      }
    }
    this.#attachWidgets();
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
    this.#viewsLoadedPromise = this.#loadViews();
  }
  performUpdate() {
    this.#view(void 0, void 0, this.contentElement);
    this.#containerElement = this.contentElement.querySelector(".status-bar") ?? void 0;
    this.#attachWidgets();
  }
};

// ../../front_end/ui/legacy/UIUserMetrics.ts
var UIUserMetrics_exports = {};
__export(UIUserMetrics_exports, {
  UIUserMetrics: () => UIUserMetrics
});
import * as Host6 from "../../core/host/host.js";
var UIUserMetrics = class _UIUserMetrics {
  #panelChangedSinceLaunch = false;
  #firedLaunchHistogram = false;
  #launchPanelName = "";
  static #instance = null;
  static instance() {
    if (!this.#instance) {
      this.#instance = new _UIUserMetrics();
    }
    return this.#instance;
  }
  panelLoaded(panelName, histogramName) {
    if (this.#firedLaunchHistogram || panelName !== this.#launchPanelName) {
      return;
    }
    this.#firedLaunchHistogram = true;
    requestAnimationFrame(() => {
      setTimeout(() => {
        performance.mark(histogramName);
        if (this.#panelChangedSinceLaunch) {
          return;
        }
        Host6.InspectorFrontendHost.InspectorFrontendHostInstance.recordPerformanceHistogram(
          histogramName,
          performance.now()
        );
      }, 0);
    });
  }
  setLaunchPanel(panelName) {
    this.#launchPanelName = panelName;
  }
  performanceTraceLoad(measure) {
    Host6.InspectorFrontendHost.InspectorFrontendHostInstance.recordPerformanceHistogram(
      "DevTools.TraceLoad",
      measure.duration
    );
  }
  panelShown(panelName, isLaunching) {
    const code = Host6.UserMetrics.PanelCodes[panelName] || 0;
    Host6.InspectorFrontendHost.InspectorFrontendHostInstance.recordEnumeratedHistogram(
      Host6.InspectorFrontendHostAPI.EnumeratedHistogram.PanelShown,
      code,
      Host6.UserMetrics.PanelCodes.MAX_VALUE
    );
    Host6.InspectorFrontendHost.InspectorFrontendHostInstance.recordUserMetricsAction(
      "DevTools_PanelShown_" + panelName
    );
    if (!isLaunching) {
      this.#panelChangedSinceLaunch = true;
    }
  }
  settingsPanelShown(settingsViewId) {
    this.panelShown("settings-" + settingsViewId);
  }
};

// ../../front_end/ui/legacy/InspectorView.ts
var { Directives: Directives4, html: html6, nothing: nothing6, render: render7 } = Lit3;
var { repeat } = Directives4;
var UIStrings9 = {
  /**
   * @description Announcement text for screen readers when the drawer is minimized.
   */
  drawerMinimized: "Drawer minimized",
  /**
   * @description Announcement text for screen readers when the drawer is expanded.
   */
  drawerExpanded: "Drawer expanded",
  /**
   * @description Accessible label for the main tab bar that contains panels.
   */
  panels: "Panels",
  /**
   * @description Button text in an infobar to reload the inspected page.
   */
  reloadDebuggedTab: "Reload page",
  /**
   * @description Button text in an infobar to reload DevTools.
   */
  reloadDevtools: "Reload DevTools",
  /**
   * @description Button text in an infobar to restart Chrome.
   */
  restartChrome: "Restart Chrome",
  /**
   * @description Confirmation prompt text when restarting Chrome.
   */
  areYouSureYouWantToRestartChrome: "Are you sure you want to restart Chrome?",
  /**
   * @description Context menu item to move a tab to the main tab bar.
   */
  moveToMainTabBar: "Move to main tab bar",
  /**
   * @description Context menu item to move a tab to the drawer.
   */
  moveToDrawer: "Move to drawer",
  /**
   * @description Infobar message shown when the DevTools language does not match the browser language.
   * @example {German} PH1
   */
  devToolsLanguageMissmatch: "DevTools is now available in {PH1}",
  /**
   * @description Button text in an infobar to configure DevTools to match the browser language.
   */
  setToBrowserLanguage: "Always match Chrome\u2019s language",
  /**
   * @description Button text in an infobar to switch DevTools to a specific language.
   * @example {German} PH1
   */
  setToSpecificLanguage: "Switch DevTools to {PH1}",
  /**
   * @description Accessible label for the main toolbar.
   */
  mainToolbar: "Main toolbar",
  /**
   * @description Accessible label for the drawer.
   */
  drawer: "Drawer",
  /**
   * @description Announcement text for screen readers when the drawer is shown.
   */
  drawerShown: "Drawer shown",
  /**
   * @description Announcement text for screen readers when the drawer is hidden.
   */
  drawerHidden: "Drawer hidden",
  /**
   * @description Infobar message prompting the user to select a folder for local overrides.
   */
  selectOverrideFolder: "Select a folder to store override files in",
  /**
   * @description Button text in an infobar to open a folder picker for local overrides.
   */
  selectFolder: "Select folder"
};
var str_9 = i18n17.i18n.registerUIStrings("ui/legacy/InspectorView.ts", UIStrings9);
var i18nString9 = i18n17.i18n.getLocalizedString.bind(void 0, str_9);
var inspectorViewInstance = null;
var MIN_MAIN_PANEL_WIDTH = 240;
var MIN_VERTICAL_DRAWER_WIDTH = 280;
var MIN_INSPECTOR_WIDTH_HORIZONTAL_DRAWER = 250;
var MIN_INSPECTOR_WIDTH_VERTICAL_DRAWER = 530;
var MIN_INSPECTOR_HEIGHT = 72;
var ESCAPE_DRAWER_SUPPRESSION_WINDOW_MS = 500;
var CORE_MAIN_PANEL_OVERFLOW_PRIORITY = [
  "elements",
  "console",
  "network",
  "sources",
  "resources"
];
var DrawerOrientation = /* @__PURE__ */ ((DrawerOrientation2) => {
  DrawerOrientation2["VERTICAL"] = "vertical";
  DrawerOrientation2["HORIZONTAL"] = "horizontal";
  DrawerOrientation2["UNSET"] = "unset";
  return DrawerOrientation2;
})(DrawerOrientation || {});
var DockMode = /* @__PURE__ */ ((DockMode2) => {
  DockMode2["BOTTOM"] = "bottom";
  DockMode2["SIDE"] = "side";
  DockMode2["UNDOCKED"] = "undocked";
  return DockMode2;
})(DockMode || {});
var DEFAULT_VIEW3 = (input, output, target) => {
  let drawerSplitWidget;
  render7(html6`
    ${input.infobars.length > 0 ? html6`
      <div class="flex-none">
        ${repeat(input.infobars, (bar) => bar.key, (bar) => widget(Infobar, {
    type: bar.type,
    text: bar.text,
    actions: bar.actions,
    disableSetting: bar.disableSetting,
    jslogContext: bar.jslogContext,
    onClose: bar.onClose
  }))}
      </div>
    ` : nothing6}
    <devtools-split-view
        autofocus
        direction=${input.isVerticalSplit ? "column" : "row"}
        sidebar-position="second"
        name="inspector.drawer-split-view-state"
        sidebar-initial-size="200"
        show=${input.isDrawerOpen ? "both" : "main"}
        @change=${(e) => {
    if (e.target === e.currentTarget && e instanceof CustomEvent) {
      input.onDrawerOpenChanged(e.detail !== "OnlyMain" /* ONLY_MAIN */);
    }
  }}
        ${widgetRef(SplitWidget, (splitWidget) => {
    drawerSplitWidget = splitWidget;
  })}>
    </devtools-split-view>
    ${input.statusBarVisible ? html6`
      <devtools-widget class="flex-none" ${widget(StatusBarWidget)}></devtools-widget>
    ` : nothing6}
  `, target);
  output.attachSplitPanels = (mainWidget, attachDrawer) => {
    if (!drawerSplitWidget) {
      return;
    }
    if (drawerSplitWidget.mainWidget() !== mainWidget) {
      drawerSplitWidget.setMainWidget(mainWidget);
      drawerSplitWidget.setDefaultFocusedChild(mainWidget);
    }
    attachDrawer(drawerSplitWidget);
  };
};
var InspectorView = class _InspectorView extends VBox {
  #view;
  #drawerOrientationByDockSetting;
  #drawerSplitViewStateSetting;
  #drawerView;
  #tabDelegate;
  #tabbedLocation;
  tabbedPane;
  #keyDownBound;
  #isVerticalSplit;
  #drawerShowMode;
  #infobars = [];
  #statusBarVisible = false;
  #needsUpdate = true;
  #updatingDrawerState = false;
  #currentPanelLocked;
  #focusRestorer;
  #mainPanelAtDrawerFocus = null;
  #resizeObserver;
  #drawerShowModeBeforeDockSideChange = null;
  #drawerMinimizedBeforeDockSideChange = null;
  #lastEscapeDismissTime = null;
  constructor(element, view = DEFAULT_VIEW3) {
    super(element);
    this.#view = view;
    GlassPane.setContainer(this.element);
    this.setMinimumSize(MIN_INSPECTOR_WIDTH_HORIZONTAL_DRAWER, MIN_INSPECTOR_HEIGHT);
    this.#drawerOrientationByDockSetting = Common11.Settings.Settings.instance().createSetting("inspector.drawer-orientation-by-dock-mode", {
      ["bottom" /* BOTTOM */]: "unset" /* UNSET */,
      ["side" /* SIDE */]: "unset" /* UNSET */,
      ["undocked" /* UNDOCKED */]: "unset" /* UNSET */
    });
    this.#drawerSplitViewStateSetting = Common11.Settings.Settings.instance().createSetting(
      "inspector.drawer-split-view-state",
      {}
    );
    const initialOrientation = this.#getOrientationForDockMode();
    this.#isVerticalSplit = initialOrientation === "vertical" /* VERTICAL */;
    this.#drawerShowMode = this.#readSavedDrawerShowMode(this.#isVerticalSplit) ?? "OnlyMain" /* ONLY_MAIN */;
    this.#tabDelegate = new InspectorViewTabDelegate();
    this.#drawerView = new InspectorDrawerView({
      revealDrawer: this.showDrawer.bind(this, {
        focus: false,
        hasTargetDrawer: true
      }),
      isVisible: () => Boolean(this.#drawerView?.isVisibleForEvents()),
      drawerLabel: i18nString9(UIStrings9.drawer),
      onToggleMinimized: this.toggleDrawerMinimized.bind(this),
      onHide: this.closeDrawer.bind(this),
      onToggleOrientation: this.toggleDrawerOrientation.bind(this),
      onExpandFromMinimized: this.#expandDrawerFromInteraction.bind(this),
      onMinimizeFromTabInteraction: this.minimizeDrawer.bind(this),
      onTabSelected: this.#tabSelected.bind(this),
      isConsoleOpenInMainAndDrawer: (tabId) => tabId === "console-view" && this.tabbedPane.selectedTabId === "console",
      tabDelegate: this.#tabDelegate,
      enableOrientationToggle: Boolean(Root6.Runtime.hostConfig.devToolsFlexibleLayout?.verticalDrawerEnabled),
      isVertical: this.#isVerticalSplit,
      verticalExpandedMinimumWidth: MIN_VERTICAL_DRAWER_WIDTH,
      minimumSizes: {
        inspectorWidthWhenVertical: MIN_INSPECTOR_WIDTH_VERTICAL_DRAWER,
        inspectorWidthWhenHorizontal: MIN_INSPECTOR_WIDTH_HORIZONTAL_DRAWER,
        inspectorHeight: MIN_INSPECTOR_HEIGHT
      },
      setInspectorMinimumSize: this.setMinimumSize.bind(this)
    });
    this.#tabbedLocation = this.#createMainTabbedLocation();
    this.tabbedPane = this.#tabbedLocation.tabbedPane();
    this.#keyDownBound = this.#keyDown.bind(this);
    Host7.InspectorFrontendHost.InspectorFrontendHostInstance.events.addEventListener(
      Host7.InspectorFrontendHostAPI.Events.ShowPanel,
      showPanel.bind(this)
    );
    function showPanel({ data: panelName }) {
      void this.showPanel(panelName);
    }
    if (shouldShowLocaleInfobar()) {
      this.#infobars.push(createLocaleInfobarSpec(() => this.#removeInfobar("locale-mismatch")));
    }
    this.#resizeObserver = new ResizeObserver(this.#observedResize.bind(this));
    DockController.instance().addEventListener(
      "BeforeDockSideChanged" /* BEFORE_DOCK_SIDE_CHANGED */,
      this.#rememberDrawerStateBeforeDockSideChange,
      this
    );
    DockController.instance().addEventListener(
      "DockSideChanged" /* DOCK_SIDE_CHANGED */,
      this.#applyDrawerOrientationForDockSide,
      this
    );
    DockController.instance().addEventListener(
      "AfterDockSideChanged" /* AFTER_DOCK_SIDE_CHANGED */,
      this.#restoreDrawerStateAfterDockSideChange,
      this
    );
    this.#runWithDrawerStateUpdate(() => {
      this.#drawerView.restoreMinimizedStateFromSettings();
      if (this.#drawerView.isMinimized()) {
        this.#drawerShowMode = this.#drawerView.showMode();
        this.#saveDrawerShowMode(this.#drawerShowMode);
      } else if (this.#drawerShowMode !== "OnlyMain" /* ONLY_MAIN */) {
        this.#drawerView.applyState(this.#drawerShowMode, false);
      }
    });
    this.performUpdate();
  }
  #runWithDrawerStateUpdate(fn) {
    const wasUpdating = this.#updatingDrawerState;
    this.#updatingDrawerState = true;
    try {
      fn();
    } finally {
      this.#updatingDrawerState = wasUpdating;
    }
  }
  requestUpdate() {
    this.#needsUpdate = true;
    super.requestUpdate();
  }
  performUpdate() {
    this.#needsUpdate = false;
    const input = {
      infobars: this.#infobars,
      isVerticalSplit: this.#isVerticalSplit,
      isDrawerOpen: this.#drawerShowMode !== "OnlyMain" /* ONLY_MAIN */,
      statusBarVisible: this.#statusBarVisible,
      onDrawerOpenChanged: this.#onDrawerOpenChanged
    };
    const output = {};
    this.#view(input, output, this.contentElement);
    this.#runWithDrawerStateUpdate(() => {
      output.attachSplitPanels?.(this.tabbedPane, (splitWidget) => this.#drawerView.attachSplitWidget(splitWidget));
    });
  }
  #createMainTabbedLocation() {
    const tabbedLocation = ViewManager.instance().createTabbedLocation(
      Host7.InspectorFrontendHost.InspectorFrontendHostInstance.bringToFront.bind(
        Host7.InspectorFrontendHost.InspectorFrontendHostInstance
      ),
      "panel",
      true,
      true,
      {
        defaultTab: Root6.Runtime.Runtime.queryParam("panel"),
        plusButton: { jslogContext: "plus-button-panel" }
      }
    );
    const tabbedPane = tabbedLocation.tabbedPane();
    tabbedPane.setMinimumSize(MIN_MAIN_PANEL_WIDTH, 0);
    if (!this.#hasCustomMainPanelOrder(tabbedPane.tabIds())) {
      tabbedPane.setOverflowPriorityTabIds(CORE_MAIN_PANEL_OVERFLOW_PRIORITY);
    }
    tabbedPane.element.classList.add("main-tabbed-pane");
    const allocatedSpace = Root6.Runtime.conditions.canDock() ? "69px" : "41px";
    tabbedPane.leftToolbar().style.minWidth = allocatedSpace;
    tabbedPane.addEventListener(
      "TabSelected" /* TabSelected */,
      (event) => this.#tabSelected(event.data.tabId),
      this
    );
    const selectedTab = tabbedPane.selectedTabId;
    if (selectedTab) {
      UIUserMetrics.instance().panelShown(selectedTab, true);
    }
    tabbedPane.setAccessibleName(i18nString9(UIStrings9.panels));
    tabbedPane.setTabDelegate(this.#tabDelegate);
    const mainHeaderElement = tabbedPane.headerElement();
    markAsNavigation(mainHeaderElement);
    setLabel(mainHeaderElement, i18nString9(UIStrings9.mainToolbar));
    mainHeaderElement.setAttribute("jslog", `${VisualLogging8.toolbar("main").track({
      drag: true,
      keydown: "ArrowUp|ArrowLeft|ArrowDown|ArrowRight|Enter|Space"
    })}`);
    UIUserMetrics.instance().setLaunchPanel(tabbedPane.selectedTabId);
    if (Host7.InspectorFrontendHost.isUnderTest()) {
      tabbedPane.setAutoSelectFirstItemOnShow(false);
    }
    return tabbedLocation;
  }
  #hasCustomMainPanelOrder(tabIds) {
    const persistedOrder = Common11.Settings.Settings.instance().createSetting("panel-tab-order", {}).get();
    const views = ViewManager.instance().viewsForLocation("panel");
    const defaultIndexById = /* @__PURE__ */ new Map();
    const closeableIds = /* @__PURE__ */ new Set();
    views.forEach((view, index) => {
      const id2 = view.viewId();
      defaultIndexById.set(id2, index);
      if (view.isCloseable()) {
        closeableIds.add(id2);
      }
    });
    let maxSeenDefaultIndex = -1;
    for (const id2 of tabIds) {
      if (!Object.hasOwn(persistedOrder, id2)) {
        continue;
      }
      const defaultIndex = defaultIndexById.get(id2);
      if (defaultIndex === void 0) {
        continue;
      }
      if (closeableIds.has(id2)) {
        maxSeenDefaultIndex = Math.max(maxSeenDefaultIndex, defaultIndex);
      } else {
        if (defaultIndex < maxSeenDefaultIndex) {
          return true;
        }
        maxSeenDefaultIndex = defaultIndex;
      }
    }
    return false;
  }
  static instance(opts = { forceNew: null }) {
    const { forceNew, element, view } = opts;
    if (!inspectorViewInstance || forceNew) {
      inspectorViewInstance = new _InspectorView(element, view);
    }
    return inspectorViewInstance;
  }
  static maybeGetInspectorViewInstance() {
    return inspectorViewInstance;
  }
  static removeInstance() {
    inspectorViewInstance = null;
  }
  applyDrawerOrientationForDockSideForTest() {
  }
  #applyDrawerOrientationForDockSide() {
    const newOrientation = this.#getOrientationForDockMode();
    this.#applyDrawerOrientation(newOrientation);
    this.applyDrawerOrientationForDockSideForTest();
  }
  #getDockMode() {
    const dockSide = DockController.instance().dockSide();
    if (dockSide === "bottom" /* BOTTOM */) {
      return "bottom" /* BOTTOM */;
    }
    if (dockSide === "undocked" /* UNDOCKED */) {
      return "undocked" /* UNDOCKED */;
    }
    return "side" /* SIDE */;
  }
  #getOrientationForDockMode() {
    const dockMode = this.#getDockMode();
    const orientationSetting = this.#drawerOrientationByDockSetting.get();
    let orientation = orientationSetting[dockMode];
    if (orientation === "unset" /* UNSET */) {
      orientation = dockMode === "bottom" /* BOTTOM */ ? "vertical" /* VERTICAL */ : "horizontal" /* HORIZONTAL */;
    }
    return orientation;
  }
  #drawerOrientationKey(isVertical = this.#isVerticalSplit) {
    return isVertical ? "vertical" : "horizontal";
  }
  #readSavedDrawerShowMode(isVertical) {
    return this.#drawerSplitViewStateSetting.get()[this.#drawerOrientationKey(isVertical)]?.showMode;
  }
  #saveDrawerShowMode(showMode) {
    const key = this.#drawerOrientationKey();
    const state = this.#drawerSplitViewStateSetting.get();
    this.#drawerSplitViewStateSetting.set({
      ...state,
      [key]: {
        ...state[key],
        showMode
      }
    });
  }
  #setDrawerShowMode(showMode) {
    if (this.#drawerShowMode === showMode) {
      return;
    }
    this.#drawerShowMode = showMode;
    this.#saveDrawerShowMode(showMode);
    this.requestUpdate();
  }
  #onDrawerOpenChanged = (isOpen) => {
    if (this.#updatingDrawerState) {
      return;
    }
    this.#applyDrawerState(isOpen ? "Both" /* BOTH */ : "OnlyMain" /* ONLY_MAIN */, this.isDrawerMinimized());
  };
  #applyDrawerOrientation(orientation) {
    const shouldBeVertical = orientation === "vertical" /* VERTICAL */;
    if (shouldBeVertical === this.#isVerticalSplit && shouldBeVertical === this.#drawerView.isVertical()) {
      return;
    }
    this.#isVerticalSplit = shouldBeVertical;
    this.#runWithDrawerStateUpdate(() => {
      this.#drawerView.setVertical(shouldBeVertical);
    });
    this.#drawerShowMode = this.#drawerView.showMode();
    this.#saveDrawerShowMode(this.#drawerShowMode);
    this.requestUpdate();
  }
  #applyDrawerState(showMode, minimized) {
    this.#runWithDrawerStateUpdate(() => {
      this.#drawerView.applyState(showMode, minimized);
    });
    this.#setDrawerShowMode(this.#drawerView.showMode());
  }
  #observedResize() {
    const rect = this.element.getBoundingClientRect();
    const root = this.element.ownerDocument.documentElement;
    root.style.setProperty("--devtools-window-left", `${rect.left}px`);
    root.style.setProperty("--devtools-window-right", `${window.innerWidth - rect.right}px`);
    root.style.setProperty("--devtools-window-width", `${rect.width}px`);
    root.style.setProperty("--devtools-window-top", `${rect.top}px`);
    root.style.setProperty("--devtools-window-bottom", `${window.innerHeight - rect.bottom}px`);
    root.style.setProperty("--devtools-window-height", `${rect.height}px`);
  }
  #clearWindowLayoutProperties() {
    const root = this.element.ownerDocument.documentElement;
    root.style.removeProperty("--devtools-window-left");
    root.style.removeProperty("--devtools-window-right");
    root.style.removeProperty("--devtools-window-width");
    root.style.removeProperty("--devtools-window-top");
    root.style.removeProperty("--devtools-window-bottom");
    root.style.removeProperty("--devtools-window-height");
  }
  wasShown() {
    super.wasShown();
    if (this.#needsUpdate) {
      this.requestUpdate();
    }
    this.#resizeObserver.observe(this.element);
    this.#observedResize();
    this.element.ownerDocument.addEventListener("keydown", this.#keyDownBound, false);
    this.#applyDrawerOrientationForDockSide();
  }
  willHide() {
    super.willHide();
    this.#resizeObserver.unobserve(this.element);
    this.#clearWindowLayoutProperties();
    this.element.ownerDocument.removeEventListener("keydown", this.#keyDownBound, false);
  }
  #rememberDrawerStateBeforeDockSideChange() {
    this.#drawerShowModeBeforeDockSideChange = this.#drawerView.showMode();
    this.#drawerMinimizedBeforeDockSideChange = this.isDrawerMinimized();
  }
  #restoreDrawerStateAfterDockSideChange() {
    const showMode = this.#drawerShowModeBeforeDockSideChange;
    const minimized = this.#drawerMinimizedBeforeDockSideChange;
    this.#drawerShowModeBeforeDockSideChange = null;
    this.#drawerMinimizedBeforeDockSideChange = null;
    if (showMode === null || minimized === null) {
      return;
    }
    this.#applyDrawerState(showMode, minimized);
  }
  resolveLocation(locationName) {
    if (locationName === "drawer-view") {
      return this.#drawerView.tabbedLocation;
    }
    if (locationName === "panel") {
      return this.#tabbedLocation;
    }
    return null;
  }
  async createToolbars() {
    await Promise.all([
      this.tabbedPane.leftToolbar().appendItemsAtLocation("main-toolbar-left"),
      this.tabbedPane.rightToolbar().appendItemsAtLocation("main-toolbar-right")
    ]);
  }
  addPanel(view) {
    this.#tabbedLocation.appendView(view);
  }
  hasPanel(panelName) {
    return this.tabbedPane.hasTab(panelName);
  }
  async panel(panelName) {
    const view = ViewManager.instance().view(panelName);
    if (!view) {
      throw new Error(`Expected view for panel '${panelName}'`);
    }
    return await view.widget();
  }
  onSuspendStateChanged(allTargetsSuspended) {
    this.#currentPanelLocked = allTargetsSuspended;
    this.tabbedPane.setCurrentTabLocked(this.#currentPanelLocked);
    this.tabbedPane.leftToolbar().setEnabled(!this.#currentPanelLocked);
    this.tabbedPane.rightToolbar().setEnabled(!this.#currentPanelLocked);
  }
  canSelectPanel(panelName) {
    return !this.#currentPanelLocked || this.tabbedPane.selectedTabId === panelName;
  }
  async showPanel(panelName) {
    await ViewManager.instance().showView(panelName);
  }
  setPanelWarnings(tabId, warnings) {
    const tabbedPane = this.#getTabbedPaneForTabId(tabId);
    if (tabbedPane) {
      let icon = null;
      if (warnings.length !== 0) {
        const warning = warnings.length === 1 ? warnings[0] : "\xB7 " + warnings.join("\n\xB7 ");
        icon = createIcon3("warning-filled", "small");
        icon.classList.add("warning");
        Tooltip.install(icon, warning);
      }
      tabbedPane.setTrailingTabIcon(tabId, icon);
    }
  }
  #getTabbedPaneForTabId(tabId) {
    if (this.tabbedPane.hasTab(tabId)) {
      return this.tabbedPane;
    }
    if (this.#drawerView.tabbedPane.hasTab(tabId)) {
      return this.#drawerView.tabbedPane;
    }
    return null;
  }
  currentPanelDeprecated() {
    return ViewManager.instance().materializedWidget(this.tabbedPane.selectedTabId || "");
  }
  showDrawer({ focus, hasTargetDrawer }) {
    if (this.#drawerView.drawerVisible() && this.#drawerView.sidebarIsShowing()) {
      if (focus && this.isDrawerMinimized()) {
        this.setDrawerMinimized(false);
        LiveAnnouncer.alert(i18nString9(UIStrings9.drawerExpanded));
      }
      return;
    }
    this.#applyDrawerOrientationForDockSide();
    this.#runWithDrawerStateUpdate(() => {
      this.#drawerView.show(hasTargetDrawer);
    });
    this.#setDrawerShowMode(this.#drawerView.showMode());
    if (focus) {
      this.#focusRestorer = new WidgetFocusRestorer(this.#drawerView.tabbedPane);
      this.#mainPanelAtDrawerFocus = this.tabbedPane.selectedTabId;
    } else {
      this.#focusRestorer = null;
      this.#mainPanelAtDrawerFocus = null;
    }
    LiveAnnouncer.alert(i18nString9(UIStrings9.drawerShown));
  }
  drawerVisible() {
    return this.#drawerView.drawerVisible();
  }
  minimizeDrawer() {
    if (!this.#drawerView.drawerVisible()) {
      return;
    }
    this.#focusRestorer = null;
    this.#mainPanelAtDrawerFocus = null;
    this.setDrawerMinimized(true);
    LiveAnnouncer.alert(i18nString9(UIStrings9.drawerMinimized));
  }
  closeDrawer() {
    if (!this.#drawerView.drawerVisible()) {
      return;
    }
    const scrollState = this.#captureMainPanelScrollState();
    if (this.#focusRestorer && this.#mainPanelAtDrawerFocus === this.tabbedPane.selectedTabId) {
      this.#focusRestorer.restore();
    }
    this.#focusRestorer = null;
    this.#mainPanelAtDrawerFocus = null;
    this.#runWithDrawerStateUpdate(() => {
      this.#drawerView.hide();
    });
    this.#setDrawerShowMode(this.#drawerView.showMode());
    this.#restoreMainPanelScrollState(scrollState);
    LiveAnnouncer.alert(i18nString9(UIStrings9.drawerHidden));
  }
  toggleDrawerOrientation({ force } = {}) {
    if (!this.#drawerView.drawerVisible()) {
      return;
    }
    const dockMode = this.#getDockMode();
    const currentSettings = this.#drawerOrientationByDockSetting.get();
    let newOrientation;
    if (force) {
      newOrientation = force;
    } else {
      const currentOrientation = this.#getOrientationForDockMode();
      newOrientation = currentOrientation === "vertical" /* VERTICAL */ ? "horizontal" /* HORIZONTAL */ : "vertical" /* VERTICAL */;
    }
    currentSettings[dockMode] = newOrientation;
    this.#drawerOrientationByDockSetting.set(currentSettings);
    this.#applyDrawerOrientation(newOrientation);
  }
  isUserExplicitlyUpdatedDrawerOrientation() {
    const orientationSetting = this.#drawerOrientationByDockSetting.get();
    const dockMode = this.#getDockMode();
    return orientationSetting[dockMode] !== "unset" /* UNSET */;
  }
  setDrawerMinimized(minimized) {
    const scrollState = this.#captureMainPanelScrollState();
    this.#runWithDrawerStateUpdate(() => {
      this.#drawerView.setMinimized(minimized);
    });
    this.#restoreMainPanelScrollState(scrollState);
  }
  // Showing, hiding, or minimizing the drawer causes SplitWidget to
  // manipulate CSS classes and remove inline layout properties, triggering a
  // flexbox reflow that resets scroll positions in the main panel. We capture
  // them before the operation and restore them afterwards to preserve the
  // user's scroll position.
  #captureMainPanelScrollState() {
    const selectedTabId = this.tabbedPane.selectedTabId;
    if (!selectedTabId) {
      return [];
    }
    let panel2 = null;
    try {
      panel2 = ViewManager.instance().materializedWidget(selectedTabId);
    } catch {
      return [];
    }
    if (!panel2) {
      return [];
    }
    const rootElement = panel2.element;
    const scrollableElements = [
      rootElement,
      ...rootElement.querySelectorAll("*")
    ];
    return scrollableElements.filter((element) => element.scrollTop !== 0 || element.scrollLeft !== 0).map((element) => ({
      element,
      scrollTop: element.scrollTop,
      scrollLeft: element.scrollLeft
    }));
  }
  #restoreMainPanelScrollState(scrollState) {
    if (!scrollState.length) {
      return;
    }
    this.element.window().requestAnimationFrame(() => {
      for (const { element, scrollTop, scrollLeft } of scrollState) {
        if (!element.isConnected) {
          continue;
        }
        element.scrollTop = scrollTop;
        element.scrollLeft = scrollLeft;
      }
    });
  }
  drawerSize() {
    return this.#drawerView.drawerSize();
  }
  setDrawerSize(size) {
    this.#drawerView.setDrawerSize(size);
  }
  totalSize() {
    return this.#drawerView.totalSize();
  }
  isDrawerMinimized() {
    return this.#drawerView.isMinimized();
  }
  toggleDrawerMinimized() {
    if (!this.#drawerView.drawerVisible()) {
      this.showDrawer({ focus: true, hasTargetDrawer: false });
      return;
    }
    const minimized = this.isDrawerMinimized();
    if (minimized && this.#drawerView.tabbedPane.selectedTabId === "console-view" && this.tabbedPane.selectedTabId === "console") {
      return;
    }
    this.setDrawerMinimized(!minimized);
    if (!minimized) {
      LiveAnnouncer.alert(i18nString9(UIStrings9.drawerMinimized));
    } else {
      LiveAnnouncer.alert(i18nString9(UIStrings9.drawerExpanded));
    }
  }
  isDrawerOrientationVertical() {
    return this.#drawerView.isVertical();
  }
  #expandDrawerFromInteraction() {
    this.setDrawerMinimized(false);
    LiveAnnouncer.alert(i18nString9(UIStrings9.drawerExpanded));
  }
  #keyDown(event) {
    if (!KeyboardShortcut.eventHasCtrlEquivalentKey(event) || event.altKey || event.shiftKey) {
      return;
    }
    const panelShortcutEnabled = Common11.Settings.Settings.instance().resolve(SettingsUI2.MainSettings.shortcutPanelSwitchSettingDescriptor).get();
    if (panelShortcutEnabled) {
      let panelIndex = -1;
      if (event.keyCode > 48 && event.keyCode < 58) {
        panelIndex = event.keyCode - 49;
      } else if (event.keyCode > 96 && event.keyCode < 106 && event.location === KeyboardEvent.DOM_KEY_LOCATION_NUMPAD) {
        panelIndex = event.keyCode - 97;
      }
      if (panelIndex !== -1) {
        const panelName = this.tabbedPane.tabIds()[panelIndex];
        if (panelName) {
          if (!Dialog.hasInstance() && !this.#currentPanelLocked) {
            void this.showPanel(panelName);
            void VisualLogging8.logKeyDown(null, event, `panel-by-index-${panelName}`);
          }
          event.consume(true);
        }
      }
    }
  }
  onResize() {
    GlassPane.containerMoved(this.element);
  }
  topResizerElement() {
    return this.tabbedPane.headerElement();
  }
  #tabSelected(tabId) {
    UIUserMetrics.instance().panelShown(tabId, false);
  }
  ownerSplit() {
    const parent = this.parentWidget();
    return parent instanceof SplitWidget ? parent : null;
  }
  minimize() {
    this.ownerSplit()?.setSidebarMinimized(true);
  }
  restore() {
    this.ownerSplit()?.setSidebarMinimized(false);
  }
  #hasInfobar(key) {
    return this.#infobars.some((bar) => bar.key === key);
  }
  #addInfobar(spec) {
    this.#infobars = [...this.#infobars, spec];
    this.requestUpdate();
  }
  #removeInfobar(key) {
    if (!this.#hasInfobar(key)) {
      return;
    }
    this.#infobars = this.#infobars.filter((bar) => bar.key !== key);
    if (key === "debugged-tab-reload-required") {
      SDK.TargetManager.TargetManager.instance().removeModelListener(
        SDK.ResourceTreeModel.ResourceTreeModel,
        SDK.ResourceTreeModel.Events.PrimaryPageChanged,
        this.removeDebuggedTabReloadRequiredWarning,
        this
      );
    }
    this.requestUpdate();
  }
  displayDebuggedTabReloadRequiredWarning(message) {
    if (!this.#hasInfobar("debugged-tab-reload-required")) {
      this.#addInfobar({
        key: "debugged-tab-reload-required",
        type: "info" /* INFO */,
        text: message,
        actions: [
          {
            text: i18nString9(UIStrings9.reloadDebuggedTab),
            delegate: () => {
              reloadDebuggedTab();
              this.removeDebuggedTabReloadRequiredWarning();
            },
            dismiss: false,
            buttonVariant: Buttons4.Button.Variant.PRIMARY,
            jslogContext: "main.debug-reload"
          }
        ],
        disableSetting: null,
        jslogContext: "reload-required",
        onClose: () => this.#removeInfobar("debugged-tab-reload-required")
      });
      SDK.TargetManager.TargetManager.instance().addModelListener(
        SDK.ResourceTreeModel.ResourceTreeModel,
        SDK.ResourceTreeModel.Events.PrimaryPageChanged,
        this.removeDebuggedTabReloadRequiredWarning,
        this
      );
    }
  }
  removeDebuggedTabReloadRequiredWarning() {
    this.#removeInfobar("debugged-tab-reload-required");
  }
  displayReloadRequiredWarning(message) {
    if (!this.#hasInfobar("reload-required") && !this.#hasInfobar("chrome-restart-required")) {
      this.#addInfobar({
        key: "reload-required",
        type: "info" /* INFO */,
        text: message,
        actions: [
          {
            text: i18nString9(UIStrings9.reloadDevtools),
            delegate: () => reloadDevTools(),
            dismiss: false,
            buttonVariant: Buttons4.Button.Variant.PRIMARY,
            jslogContext: "main.debug-reload"
          }
        ],
        disableSetting: null,
        jslogContext: "reload-required",
        onClose: () => this.#removeInfobar("reload-required")
      });
    }
  }
  displayChromeRestartRequiredWarning(message) {
    this.#removeInfobar("reload-required");
    if (!this.#hasInfobar("chrome-restart-required")) {
      this.#addInfobar({
        key: "chrome-restart-required",
        type: "info" /* INFO */,
        text: message,
        actions: [
          {
            text: i18nString9(UIStrings9.restartChrome),
            delegate: () => {
              if (confirm(i18nString9(UIStrings9.areYouSureYouWantToRestartChrome))) {
                Host7.InspectorFrontendHost.InspectorFrontendHostInstance.requestRestart();
              }
            },
            dismiss: false,
            buttonVariant: Buttons4.Button.Variant.PRIMARY,
            jslogContext: "main.chrome-restart-chrome"
          }
        ],
        disableSetting: null,
        jslogContext: "reload-required",
        onClose: () => this.#removeInfobar("chrome-restart-required")
      });
    }
  }
  displaySelectOverrideFolderInfobar(callback) {
    if (!this.#hasInfobar("select-override-folder")) {
      this.#addInfobar({
        key: "select-override-folder",
        type: "info" /* INFO */,
        text: i18nString9(UIStrings9.selectOverrideFolder),
        actions: [
          {
            text: i18nString9(UIStrings9.selectFolder),
            delegate: () => callback(),
            dismiss: true,
            buttonVariant: Buttons4.Button.Variant.TONAL,
            jslogContext: "select-folder"
          }
        ],
        disableSetting: null,
        jslogContext: "select-override-folder",
        onClose: () => this.#removeInfobar("select-override-folder")
      });
    }
  }
  renderStatusBar(visible = true) {
    if (this.#statusBarVisible === visible) {
      return;
    }
    this.#statusBarVisible = visible;
    this.requestUpdate();
    void this.updateComplete.then(() => this.doResize());
  }
  suppressEscapeDrawerToggle() {
    this.#lastEscapeDismissTime = performance.now();
  }
  isEscapeDrawerToggleSuppressed() {
    if (this.#lastEscapeDismissTime === null) {
      return false;
    }
    const elapsed = performance.now() - this.#lastEscapeDismissTime;
    return elapsed >= 0 && elapsed < ESCAPE_DRAWER_SUPPRESSION_WINDOW_MS;
  }
};
function getDisableLocaleInfoBarSetting() {
  return Common11.Settings.Settings.instance().createSetting("disable-locale-info-bar", false);
}
function shouldShowLocaleInfobar() {
  if (getDisableLocaleInfoBarSetting().get()) {
    return false;
  }
  const languageSettingValue = Common11.Settings.Settings.instance().resolve(SettingsUI2.MainSettings.languageSettingDescriptor).get();
  if (languageSettingValue !== "en-US") {
    return false;
  }
  return !i18n17.DevToolsLocale.localeLanguagesMatch(navigator.language, languageSettingValue) && i18n17.DevToolsLocale.DevToolsLocale.instance().languageIsSupportedByDevTools(navigator.language);
}
function createLocaleInfobarSpec(onDismiss) {
  const devtoolsLocale = i18n17.DevToolsLocale.DevToolsLocale.instance();
  const closestSupportedLocale = devtoolsLocale.lookupClosestDevToolsLocale(navigator.language);
  const locale = new Intl.Locale(closestSupportedLocale);
  const closestSupportedLanguageInCurrentLocale = new Intl.DisplayNames([devtoolsLocale.locale], { type: "language" }).of(locale.language || "en") || "English";
  const languageSetting = Common11.Settings.Settings.instance().resolve(SettingsUI2.MainSettings.languageSettingDescriptor);
  return {
    key: "locale-mismatch",
    type: "info" /* INFO */,
    text: i18nString9(UIStrings9.devToolsLanguageMissmatch, { PH1: closestSupportedLanguageInCurrentLocale }),
    actions: [
      {
        text: i18nString9(UIStrings9.setToBrowserLanguage),
        delegate: () => {
          languageSetting.set("browserLanguage");
          getDisableLocaleInfoBarSetting().set(true);
          reloadDevTools();
        },
        dismiss: true,
        jslogContext: "set-to-browser-language"
      },
      {
        text: i18nString9(UIStrings9.setToSpecificLanguage, { PH1: closestSupportedLanguageInCurrentLocale }),
        delegate: () => {
          languageSetting.set(closestSupportedLocale);
          getDisableLocaleInfoBarSetting().set(true);
          reloadDevTools();
        },
        dismiss: true,
        jslogContext: "set-to-specific-language"
      }
    ],
    disableSetting: getDisableLocaleInfoBarSetting(),
    jslogContext: "language-mismatch",
    // Closing the infobar with the close button or Esc also answers it, so that
    // we notify users only once.
    onClose: () => {
      getDisableLocaleInfoBarSetting().set(true);
      onDismiss();
    }
  };
}
function reloadDevTools() {
  if (DockController.instance().canDock() && DockController.instance().dockSide() === "undocked" /* UNDOCKED */) {
    Host7.InspectorFrontendHost.InspectorFrontendHostInstance.setIsDocked(true, function() {
    });
  }
  Host7.InspectorFrontendHost.InspectorFrontendHostInstance.reattach(() => window.location.reload());
}
function reloadDebuggedTab() {
  void ActionRegistry.instance().getAction("inspector-main.reload").execute();
}
var ActionDelegate = class {
  handleAction(_context, actionId, opts) {
    switch (actionId) {
      case "main.toggle-drawer": {
        const keyboardEvent = opts?.["keyboardEvent"];
        if (keyboardEvent instanceof KeyboardEvent && Platform10.KeyboardUtilities.isEscKey(keyboardEvent) && InspectorView.instance().isEscapeDrawerToggleSuppressed()) {
          return false;
        }
        if (InspectorView.instance().drawerVisible()) {
          InspectorView.instance().closeDrawer();
        } else {
          InspectorView.instance().showDrawer({
            focus: true,
            hasTargetDrawer: false
          });
        }
        return true;
      }
      case "main.toggle-drawer-orientation":
        InspectorView.instance().toggleDrawerOrientation();
        return true;
      case "main.next-tab":
        InspectorView.instance().tabbedPane.selectNextTab();
        InspectorView.instance().tabbedPane.focus();
        return true;
      case "main.previous-tab":
        InspectorView.instance().tabbedPane.selectPrevTab();
        InspectorView.instance().tabbedPane.focus();
        return true;
    }
    return false;
  }
};
var InspectorViewTabDelegate = class {
  closeTabs(tabbedPane, ids) {
    tabbedPane.closeTabs(ids, true);
  }
  moveToDrawer(tabId) {
    Host7.userMetrics.actionTaken(Host7.UserMetrics.Action.TabMovedToDrawer);
    ViewManager.instance().moveView(tabId, "drawer-view");
  }
  moveToMainTabBar(tabId) {
    Host7.userMetrics.actionTaken(Host7.UserMetrics.Action.TabMovedToMainPanel);
    ViewManager.instance().moveView(tabId, "panel");
  }
  onContextMenu(tabId, contextMenu) {
    if (tabId === "console" || tabId === "console-view") {
      return;
    }
    const locationName = ViewManager.instance().locationNameForViewId(tabId);
    if (locationName === "drawer-view") {
      contextMenu.defaultSection().appendItem(
        i18nString9(UIStrings9.moveToMainTabBar),
        this.moveToMainTabBar.bind(this, tabId),
        { jslogContext: "move-to-top" }
      );
    } else {
      contextMenu.defaultSection().appendItem(
        i18nString9(UIStrings9.moveToDrawer),
        this.moveToDrawer.bind(this, tabId),
        { jslogContext: "move-to-bottom" }
      );
    }
  }
};

// gen/front_end/ui/legacy/softContextMenu.css.js
var softContextMenu_css_default = `/*
 * Copyright 2014 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.soft-context-menu {
  overflow-y: auto;
  min-width: var(--sys-size-23) !important; /* stylelint-disable-line declaration-no-important */
  /* NOTE: Keep padding in sync with padding adjustment in SoftContextMenu.ts */
  padding: var(--sys-size-5) 0;
  border: var(--sys-size-1) solid var(--sys-color-neutral-outline);
  border-radius: var(--sys-shape-corner-small);
  background-color: var(--app-color-menu-background);
  box-shadow: var(--sys-elevation-level3);
}

:host-context(.theme-with-dark-background) .soft-context-menu {
  border: none;
}

.dockside-title {
  padding-right: var(--sys-size-14);
}

.dockside-title + devtools-toolbar {
  /* Keep the title aligned with the other menu items when the menu is wider than the dock side row. */
  margin-left: auto;
  margin-right: calc(-1 * var(--sys-size-5));
}

.soft-context-menu-item {
  display: flex;
  width: 100%;
  font-size: var(--sys-typescale-body4-size);
  height: var(--sys-size-11);
  padding: 0 var(--sys-size-8);
  white-space: nowrap;
  align-items: center;

  &.soft-context-menu-item-mouse-over {
    background-color: var(--sys-color-state-hover-on-subtle);
  }

  & .new-badge {
    margin-left: var(--sys-size-4);
  }

  & devtools-icon {
    width: var(--sys-size-8);
    height: var(--sys-size-8);
    pointer-events: none;

    &.checkmark {
      margin-right: var(--sys-size-3);
      opacity: 0%;

      .soft-context-menu-item[checked] & {
        opacity: 100%;
      }
    }

    &[name="experiment"] {
      width: var(--sys-size-11);
      height: var(--sys-size-11);
      padding: 0 var(--sys-size-3);
    }
  }
}

.soft-context-menu-disabled {
  color: var(--sys-color-state-disabled);
  pointer-events: none;
}

.soft-context-menu-separator {
  padding: var(--sys-size-4) 0;

  & > .separator-line {
    height: var(--sys-size-1);
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
    pointer-events: none;
  }
}

.soft-context-menu-item-submenu-arrow {
  pointer-events: none;
  text-align: right;
  align-self: center;
  margin-left: auto;

  & > devtools-icon {
    width: var(--sys-size-8);
    height: var(--sys-size-8);
    color: var(--sys-color-on-surface-subtle);
  }
}

.soft-context-menu-custom-item {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  flex: auto;
}

.soft-context-menu-shortcut {
  color: var(--sys-color-on-surface-subtle);
  pointer-events: none;
  flex: 1 1 auto;
  text-align: right;
  padding-left: var(--sys-size-6);

  .soft-context-menu-disabled &,
  .soft-context-menu-item-mouse-over & {
    color: inherit;
  }
}

@media (forced-colors: active) {
  .soft-context-menu-item {
    color: canvastext;
  }

  .soft-context-menu-item.soft-context-menu-item-mouse-over,
  .theme-with-dark-background .soft-context-menu-item.soft-context-menu-item-mouse-over,
  :host-context(.theme-with-dark-background) .soft-context-menu-item.soft-context-menu-item-mouse-over {
    background-color: Highlight;
    color: HighlightText;
    forced-color-adjust: none;

    --icon-default: HighlightText;
  }

  .soft-context-menu .soft-context-menu-item devtools-icon,
  .soft-context-menu .soft-context-menu-item .soft-context-menu-shortcut {
    color: ButtonText;
  }

  .soft-context-menu .soft-context-menu-item.soft-context-menu-item-mouse-over devtools-icon,
  .soft-context-menu .soft-context-menu-item.soft-context-menu-item-mouse-over .soft-context-menu-shortcut {
    color: HighlightText;
  }

  .soft-context-menu:focus-visible {
    forced-color-adjust: none;
    background: canvas;
    border-color: Highlight;
  }

  .soft-context-menu-separator > .separator-line {
    border-bottom-color: ButtonText;
  }
}

/*# sourceURL=${import.meta.resolve("./softContextMenu.css")} */`;

// ../../front_end/ui/legacy/SoftContextMenu.ts
var UIStrings10 = {
  /**
   * @description Accessible state text for checked items in a context menu.
   */
  checked: "checked",
  /**
   * @description Accessible state text for unchecked items in a context menu.
   */
  unchecked: "unchecked",
  /**
   * @description Accessible label pattern combining label, shortcut, and state in a context menu item.
   * @example {Open file} PH1
   * @example {Ctrl + P} PH2
   * @example {checked} PH3
   */
  sSS: "{PH1}, {PH2}, {PH3}",
  /**
   * @description Accessible label pattern combining two strings separated by a comma.
   * @example {Console} PH1
   * @example {Ctrl + R} PH2
   */
  sS: "{PH1}, {PH2}",
  /**
   * @description Accessible text appended to menu items with a new feature badge.
   */
  newFeature: "This is a new feature"
};
var str_10 = i18n19.i18n.registerUIStrings("ui/legacy/SoftContextMenu.ts", UIStrings10);
var i18nString10 = i18n19.i18n.getLocalizedString.bind(void 0, str_10);
var SoftContextMenu = class _SoftContextMenu {
  items;
  itemSelectedCallback;
  parentMenu;
  highlightedMenuItemElement;
  detailsForElementMap;
  document;
  glassPane;
  contextMenuElement;
  focusRestorer;
  hideOnUserMouseDownUnlessInMenu;
  activeSubMenuElement;
  subMenu;
  onMenuClosed;
  focusOnTheFirstItem = true;
  keepOpen;
  loggableParent;
  constructor(items, itemSelectedCallback, keepOpen, parentMenu, onMenuClosed, loggableParent) {
    this.items = items;
    this.itemSelectedCallback = itemSelectedCallback;
    this.parentMenu = parentMenu;
    this.highlightedMenuItemElement = null;
    this.detailsForElementMap = /* @__PURE__ */ new WeakMap();
    this.onMenuClosed = onMenuClosed;
    this.keepOpen = keepOpen;
    this.loggableParent = loggableParent || null;
  }
  getItems() {
    return this.items;
  }
  show(document2, anchorBox) {
    if (!this.items.length) {
      return;
    }
    this.document = document2;
    this.glassPane = new GlassPane();
    this.glassPane.setOnHideCallback(() => {
      if (this.glassPane) {
        this.discard();
      }
    });
    this.glassPane.setPointerEventsBehavior(
      this.parentMenu ? "PierceGlassPane" /* PIERCE_GLASS_PANE */ : "BlockedByGlassPane" /* BLOCKED_BY_GLASS_PANE */
    );
    this.glassPane.registerRequiredCSS(softContextMenu_css_default);
    this.glassPane.setContentAnchorBox(anchorBox);
    this.glassPane.setSizeBehavior("MeasureContent" /* MEASURE_CONTENT */);
    this.glassPane.setMarginBehavior("NoMargin" /* NO_MARGIN */);
    this.glassPane.setAnchorBehavior(this.parentMenu ? "PreferRight" /* PREFER_RIGHT */ : "PreferBottom" /* PREFER_BOTTOM */);
    this.contextMenuElement = this.glassPane.contentElement.createChild("div", "soft-context-menu");
    this.contextMenuElement.setAttribute("jslog", `${VisualLogging9.menu().track({ resize: true }).parent("mapped").track({
      keydown: "ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Enter|Space|Escape"
    })}`);
    if (this.loggableParent) {
      VisualLogging9.setMappedParent(this.contextMenuElement, this.loggableParent);
    }
    this.contextMenuElement.tabIndex = -1;
    markAsMenu(this.contextMenuElement);
    this.contextMenuElement.addEventListener("mouseup", (e) => e.consume(), false);
    this.contextMenuElement.addEventListener("keydown", this.menuKeyDown.bind(this), false);
    const menuContainsCheckbox = this.items.find((item8) => item8.type === "checkbox") ? true : false;
    for (let i = 0; i < this.items.length; ++i) {
      this.contextMenuElement.appendChild(this.createMenuItem(this.items[i], menuContainsCheckbox));
    }
    this.glassPane.show(document2);
    this.focusRestorer = new ElementFocusRestorer(this.contextMenuElement);
    if (!this.parentMenu) {
      this.hideOnUserMouseDownUnlessInMenu = (event) => {
        let subMenu = this.subMenu;
        while (subMenu) {
          if (subMenu.contextMenuElement === event.composedPath()[0]) {
            return;
          }
          subMenu = subMenu.subMenu;
        }
        this.discard();
        event.consume(true);
      };
      this.document.body.addEventListener("mousedown", this.hideOnUserMouseDownUnlessInMenu, false);
      const devToolsElem = InspectorView.maybeGetInspectorViewInstance()?.element;
      if (devToolsElem) {
        let firedOnce = false;
        const observer = new ResizeObserver(() => {
          if (firedOnce) {
            observer.disconnect();
            this.discard();
            return;
          }
          firedOnce = true;
        });
        observer.observe(devToolsElem);
      }
      if (this.contextMenuElement.children && this.focusOnTheFirstItem) {
        const focusElement = this.contextMenuElement.children[0];
        this.highlightMenuItem(
          focusElement,
          /* scheduleSubMenu */
          false
        );
      }
    }
  }
  setContextMenuElementLabel(label) {
    if (this.contextMenuElement) {
      setLabel(this.contextMenuElement, label);
    }
  }
  discard() {
    if (this.subMenu) {
      this.subMenu.discard();
    }
    this.highlightMenuItem(null, false);
    if (this.focusRestorer) {
      this.focusRestorer.restore();
    }
    if (this.glassPane) {
      const glassPane = this.glassPane;
      delete this.glassPane;
      glassPane.hide();
      if (this.hideOnUserMouseDownUnlessInMenu) {
        if (this.document) {
          this.document.body.removeEventListener("mousedown", this.hideOnUserMouseDownUnlessInMenu, false);
        }
        delete this.hideOnUserMouseDownUnlessInMenu;
      }
    }
    if (this.parentMenu) {
      delete this.parentMenu.subMenu;
      if (this.parentMenu.activeSubMenuElement) {
        setExpanded(this.parentMenu.activeSubMenuElement, false);
        delete this.parentMenu.activeSubMenuElement;
      }
    }
    this.onMenuClosed?.();
  }
  createMenuItem(item8, menuContainsCheckbox) {
    if (item8.type === "separator") {
      return this.createSeparator();
    }
    if (item8.type === "subMenu") {
      return this.createSubMenu(item8, menuContainsCheckbox);
    }
    const menuItemElement = document.createElement("div");
    menuItemElement.classList.add("soft-context-menu-item");
    menuItemElement.tabIndex = -1;
    markAsMenuItem(menuItemElement);
    if (item8.checked) {
      menuItemElement.setAttribute("checked", "");
    }
    if (item8.id !== void 0) {
      menuItemElement.setAttribute("data-action-id", item8.id.toString());
    }
    if (menuContainsCheckbox) {
      const checkMarkElement = createIcon4("checkmark", "checkmark");
      menuItemElement.appendChild(checkMarkElement);
    }
    if (item8.tooltip) {
      Tooltip.install(menuItemElement, item8.tooltip);
    }
    const detailsForElement = {};
    if (item8.jslogContext && item8.label) {
      if (item8.type === "checkbox") {
        menuItemElement.setAttribute(
          "jslog",
          `${VisualLogging9.toggle().track({ click: true }).context(item8.jslogContext)}`
        );
      } else {
        menuItemElement.setAttribute(
          "jslog",
          `${VisualLogging9.action().track({ click: true }).context(item8.jslogContext)}`
        );
      }
    }
    if (item8.element && !item8.label) {
      const wrapper = menuItemElement.createChild("div", "soft-context-menu-custom-item");
      if (item8.element instanceof Element) {
        wrapper.appendChild(item8.element);
      } else {
        render8(item8.element, wrapper);
      }
      const customElement = item8.element instanceof Element ? item8.element : wrapper.firstElementChild;
      if (customElement instanceof HTMLElement && customElement.classList.contains("location-menu")) {
        const label = customElement.ariaLabel || "";
        customElement.ariaLabel = "";
        setLabel(menuItemElement, label);
      }
      if (customElement instanceof HTMLElement) {
        detailsForElement.customElement = customElement;
      }
      this.detailsForElementMap.set(menuItemElement, detailsForElement);
      return menuItemElement;
    }
    if (!item8.enabled) {
      menuItemElement.classList.add("soft-context-menu-disabled");
    }
    createTextChild(menuItemElement, item8.label || "");
    if (item8.element) {
      if (item8.element instanceof Element) {
        menuItemElement.appendChild(item8.element);
      } else {
        const fragment = document.createDocumentFragment();
        render8(item8.element, fragment);
        menuItemElement.appendChild(fragment);
      }
    }
    menuItemElement.createChild("span", "soft-context-menu-shortcut").textContent = item8.shortcut || "";
    menuItemElement.addEventListener("mousedown", this.menuItemMouseDown.bind(this), false);
    menuItemElement.addEventListener("mouseup", this.menuItemMouseUp.bind(this), false);
    menuItemElement.addEventListener("mouseover", this.menuItemMouseOver.bind(this), false);
    menuItemElement.addEventListener("mouseleave", this.menuItemMouseLeave.bind(this), false);
    detailsForElement.actionId = item8.id;
    detailsForElement.onHover = item8.onHover;
    let accessibleName = item8.label || "";
    if (item8.type === "checkbox") {
      const checkedState = item8.checked ? i18nString10(UIStrings10.checked) : i18nString10(UIStrings10.unchecked);
      if (item8.shortcut) {
        accessibleName = i18nString10(UIStrings10.sSS, { PH1: String(item8.label), PH2: item8.shortcut, PH3: checkedState });
      } else {
        accessibleName = i18nString10(UIStrings10.sS, { PH1: String(item8.label), PH2: checkedState });
      }
    } else if (item8.shortcut) {
      accessibleName = i18nString10(UIStrings10.sS, { PH1: String(item8.label), PH2: item8.shortcut });
    }
    if (menuItemElement.querySelector(".new-badge")) {
      accessibleName = i18nString10(UIStrings10.sS, { PH1: String(item8.label), PH2: i18nString10(UIStrings10.newFeature) });
    }
    setLabel(menuItemElement, accessibleName);
    if (item8.isExperimentalFeature) {
      const experimentIcon = createIcon4("experiment");
      menuItemElement.appendChild(experimentIcon);
    }
    this.detailsForElementMap.set(menuItemElement, detailsForElement);
    return menuItemElement;
  }
  createSubMenu(item8, menuContainsCheckbox) {
    const menuItemElement = document.createElement("div");
    menuItemElement.classList.add("soft-context-menu-item");
    menuItemElement.tabIndex = -1;
    markAsMenuItemSubMenu(menuItemElement);
    this.detailsForElementMap.set(menuItemElement, {
      subItems: item8.subItems
    });
    if (menuContainsCheckbox) {
      const checkMarkElement = createIcon4("checkmark", "checkmark soft-context-menu-item-checkmark");
      menuItemElement.appendChild(checkMarkElement);
    }
    createTextChild(menuItemElement, item8.label || "");
    setExpanded(menuItemElement, false);
    const subMenuArrowElement = createIcon4("keyboard-arrow-right", "soft-context-menu-item-submenu-arrow");
    menuItemElement.appendChild(subMenuArrowElement);
    menuItemElement.addEventListener("mousedown", this.menuItemMouseDown.bind(this), false);
    menuItemElement.addEventListener("mouseup", this.menuItemMouseUp.bind(this), false);
    menuItemElement.addEventListener("mouseover", this.menuItemMouseOver.bind(this), false);
    menuItemElement.addEventListener("mouseleave", this.menuItemMouseLeave.bind(this), false);
    if (item8.jslogContext) {
      menuItemElement.setAttribute(
        "jslog",
        `${VisualLogging9.item(item8.jslogContext).track({ click: true, resize: true })}`
      );
    }
    return menuItemElement;
  }
  createSeparator() {
    const separatorElement = document.createElement("div");
    separatorElement.classList.add("soft-context-menu-separator");
    this.detailsForElementMap.set(separatorElement, {
      isSeparator: true
    });
    separatorElement.createChild("div", "separator-line");
    return separatorElement;
  }
  menuItemMouseDown(event) {
    event.consume(true);
  }
  menuItemMouseUp(event) {
    this.triggerAction(event.target, event);
    void VisualLogging9.logClick(event.target, event);
    event.consume();
  }
  root() {
    let root = this;
    while (root.parentMenu) {
      root = root.parentMenu;
    }
    return root;
  }
  setChecked(item8, checked) {
    item8.checked = checked;
    const element = this.contextMenuElement?.querySelector(`[data-action-id="${item8.id}"]`);
    if (!element) {
      return;
    }
    if (checked) {
      element.setAttribute("checked", "");
    } else {
      element.removeAttribute("checked");
    }
    const checkedState = item8.checked ? i18nString10(UIStrings10.checked) : i18nString10(UIStrings10.unchecked);
    const accessibleName = item8.shortcut ? i18nString10(UIStrings10.sSS, { PH1: String(item8.label), PH2: item8.shortcut, PH3: checkedState }) : i18nString10(UIStrings10.sS, { PH1: String(item8.label), PH2: checkedState });
    setLabel(element, accessibleName);
  }
  triggerAction(menuItemElement, event) {
    const detailsForElement = this.detailsForElementMap.get(menuItemElement);
    if (!detailsForElement || detailsForElement.subItems) {
      this.showSubMenu(menuItemElement);
      event.consume();
      return;
    }
    if (this.keepOpen) {
      event.consume(true);
      const item8 = this.items.find((item9) => item9.id === detailsForElement.actionId);
      if (item8?.id !== void 0) {
        this.setChecked(item8, !item8.checked);
        this.itemSelectedCallback(item8.id);
      }
      return;
    }
    this.root().discard();
    event.consume(true);
    if (typeof detailsForElement.actionId !== "undefined") {
      this.itemSelectedCallback(detailsForElement.actionId);
      delete detailsForElement.actionId;
    }
    return;
  }
  showSubMenu(menuItemElement) {
    const detailsForElement = this.detailsForElementMap.get(menuItemElement);
    if (!detailsForElement) {
      return;
    }
    if (detailsForElement.subMenuTimer) {
      window.clearTimeout(detailsForElement.subMenuTimer);
      delete detailsForElement.subMenuTimer;
    }
    if (this.subMenu || !this.document) {
      return;
    }
    this.activeSubMenuElement = menuItemElement;
    setExpanded(menuItemElement, true);
    if (!detailsForElement.subItems) {
      return;
    }
    this.subMenu = new _SoftContextMenu(detailsForElement.subItems, this.itemSelectedCallback, false, this);
    const anchorBox = menuItemElement.boxInWindow();
    anchorBox.y -= 9;
    anchorBox.x += 3;
    anchorBox.width -= 6;
    anchorBox.height += 18;
    this.subMenu.show(this.document, anchorBox);
  }
  menuItemMouseOver(event) {
    this.highlightMenuItem(event.target, true);
  }
  menuItemMouseLeave(event) {
    if (!this.subMenu || !event.relatedTarget) {
      this.highlightMenuItem(null, true);
      return;
    }
    const relatedTarget = event.relatedTarget;
    if (relatedTarget === this.contextMenuElement) {
      this.highlightMenuItem(null, true);
    }
  }
  highlightMenuItem(menuItemElement, scheduleSubMenu) {
    if (this.highlightedMenuItemElement === menuItemElement) {
      return;
    }
    if (this.subMenu) {
      this.subMenu.discard();
    }
    if (this.highlightedMenuItemElement) {
      const detailsForElement = this.detailsForElementMap.get(this.highlightedMenuItemElement);
      this.highlightedMenuItemElement.classList.remove("force-white-icons");
      this.highlightedMenuItemElement.classList.remove("soft-context-menu-item-mouse-over");
      if (detailsForElement?.subItems && detailsForElement.subMenuTimer) {
        window.clearTimeout(detailsForElement.subMenuTimer);
        delete detailsForElement.subMenuTimer;
      }
      detailsForElement?.onHover?.(false);
    }
    this.highlightedMenuItemElement = menuItemElement;
    if (this.highlightedMenuItemElement) {
      this.highlightedMenuItemElement.classList.add("force-white-icons");
      this.highlightedMenuItemElement.classList.add("soft-context-menu-item-mouse-over");
      const detailsForElement = this.detailsForElementMap.get(this.highlightedMenuItemElement);
      if (detailsForElement?.customElement && !detailsForElement.customElement.classList.contains("location-menu")) {
        detailsForElement.customElement.focus();
      } else {
        this.highlightedMenuItemElement.focus();
      }
      if (scheduleSubMenu && detailsForElement?.subItems && !detailsForElement.subMenuTimer) {
        detailsForElement.subMenuTimer = window.setTimeout(this.showSubMenu.bind(this, this.highlightedMenuItemElement), 150);
      }
      detailsForElement?.onHover?.(true);
    }
    if (this.contextMenuElement) {
      setActiveDescendant(this.contextMenuElement, menuItemElement);
    }
  }
  highlightPrevious() {
    let menuItemElement = this.highlightedMenuItemElement ? this.highlightedMenuItemElement.previousSibling : this.contextMenuElement ? this.contextMenuElement.lastChild : null;
    let menuItemDetails = menuItemElement ? this.detailsForElementMap.get(menuItemElement) : void 0;
    while (menuItemElement && menuItemDetails && (menuItemDetails.isSeparator || menuItemElement.classList.contains("soft-context-menu-disabled"))) {
      menuItemElement = menuItemElement.previousSibling;
      menuItemDetails = menuItemElement ? this.detailsForElementMap.get(menuItemElement) : void 0;
    }
    if (menuItemElement) {
      this.highlightMenuItem(menuItemElement, false);
    }
  }
  highlightNext() {
    let menuItemElement = this.highlightedMenuItemElement ? this.highlightedMenuItemElement.nextSibling : this.contextMenuElement ? this.contextMenuElement.firstChild : null;
    let menuItemDetails = menuItemElement ? this.detailsForElementMap.get(menuItemElement) : void 0;
    while (menuItemElement && (menuItemDetails?.isSeparator || menuItemElement.classList.contains("soft-context-menu-disabled"))) {
      menuItemElement = menuItemElement.nextSibling;
      menuItemDetails = menuItemElement ? this.detailsForElementMap.get(menuItemElement) : void 0;
    }
    if (menuItemElement) {
      this.highlightMenuItem(menuItemElement, false);
    }
  }
  menuKeyDown(keyboardEvent) {
    function onEnterOrSpace() {
      if (!this.highlightedMenuItemElement) {
        return;
      }
      const detailsForElement = this.detailsForElementMap.get(this.highlightedMenuItemElement);
      if (!detailsForElement || detailsForElement.customElement) {
        return;
      }
      VisualLogging9.logClick(this.highlightedMenuItemElement, keyboardEvent);
      this.triggerAction(this.highlightedMenuItemElement, keyboardEvent);
      if (detailsForElement.subItems && this.subMenu) {
        this.subMenu.highlightNext();
      }
      keyboardEvent.consume(true);
    }
    switch (keyboardEvent.key) {
      case "ArrowUp":
        this.highlightPrevious();
        keyboardEvent.consume(true);
        break;
      case "ArrowDown":
        this.highlightNext();
        keyboardEvent.consume(true);
        break;
      case "ArrowLeft":
        if (this.parentMenu) {
          this.highlightMenuItem(null, false);
          this.discard();
        }
        keyboardEvent.consume(true);
        break;
      case "ArrowRight": {
        if (!this.highlightedMenuItemElement) {
          break;
        }
        const detailsForElement = this.detailsForElementMap.get(this.highlightedMenuItemElement);
        if (detailsForElement?.subItems) {
          this.showSubMenu(this.highlightedMenuItemElement);
          if (this.subMenu) {
            this.subMenu.highlightNext();
          }
        }
        if (detailsForElement?.customElement?.classList.contains("location-menu")) {
          detailsForElement.customElement.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
          this.highlightMenuItem(null, true);
        }
        keyboardEvent.consume(true);
        break;
      }
      case "Escape":
        this.discard();
        keyboardEvent.consume(true);
        break;
      /**
       * Important: we don't consume the event by default for `Enter` or `Space`
       * key events, as if there's a custom sub menu we pass the event onto
       * that.
       */
      case "Enter":
        if (!(keyboardEvent.key === "Enter")) {
          return;
        }
        onEnterOrSpace.call(this);
        break;
      case " ":
        onEnterOrSpace.call(this);
        break;
      default:
        keyboardEvent.consume(true);
    }
  }
  markAsMenuItemCheckBox() {
    if (!this.contextMenuElement) {
      return;
    }
    for (const child of this.contextMenuElement.children) {
      if (child.className !== "soft-context-menu-separator") {
        markAsMenuItemCheckBox(child);
      }
    }
  }
  setFocusOnTheFirstItem(focusOnTheFirstItem) {
    this.focusOnTheFirstItem = focusOnTheFirstItem;
  }
};

// ../../front_end/ui/legacy/ContextMenu.ts
var Item = class {
  typeInternal;
  label;
  accelerator;
  featureName;
  previewFeature;
  disabled;
  checked;
  isDevToolsPerformanceMenuItem;
  contextMenu;
  idInternal;
  customElement;
  shortcut;
  #tooltip;
  jslogContext;
  #hoverHandler;
  constructor(contextMenu, type, label, isPreviewFeature, disabled, checked, accelerator, tooltip, jslogContext, featureName) {
    this.typeInternal = type;
    this.label = label;
    this.previewFeature = Boolean(isPreviewFeature);
    this.accelerator = accelerator;
    this.disabled = disabled;
    this.checked = checked;
    this.isDevToolsPerformanceMenuItem = false;
    this.contextMenu = contextMenu;
    this.idInternal = void 0;
    this.#tooltip = tooltip;
    if (type === "item" || type === "checkbox") {
      this.idInternal = contextMenu ? contextMenu.nextId() : 0;
    }
    this.jslogContext = jslogContext;
    this.featureName = featureName;
  }
  /**
   * Returns the unique ID of this item.
   * @throws If the item ID was not set (e.g. for a separator).
   */
  id() {
    if (this.idInternal === void 0) {
      throw new Error("Tried to access a ContextMenu Item ID but none was set.");
    }
    return this.idInternal;
  }
  /**
   * Returns the type of this item (e.g. 'item', 'checkbox').
   */
  type() {
    return this.typeInternal;
  }
  /**
   * Returns whether this item is marked as a preview feature (experimental).
   */
  isPreviewFeature() {
    return this.previewFeature;
  }
  /**
   * Returns whether this item is enabled.
   */
  isEnabled() {
    return !this.disabled;
  }
  /**
   * Sets the enabled state of this item.
   * @param enabled True to enable the item, false to disable it.
   */
  setEnabled(enabled) {
    this.disabled = !enabled;
  }
  /**
   * Builds a descriptor object for this item.
   * This descriptor is used to create the actual menu item in either
   * a soft-rendered menu or a native menu.
   * @returns The descriptor for the item.
   * @throws If the item type is invalid.
   */
  buildDescriptor() {
    switch (this.typeInternal) {
      case "item": {
        const result = {
          type: "item",
          id: this.idInternal,
          label: this.label,
          isExperimentalFeature: this.previewFeature,
          enabled: !this.disabled,
          tooltip: this.#tooltip,
          jslogContext: this.jslogContext,
          featureName: this.featureName
        };
        if (this.customElement) {
          result.element = this.customElement;
        }
        if (this.shortcut) {
          result.shortcut = this.shortcut;
        }
        if (this.accelerator) {
          result.accelerator = this.accelerator;
          if (this.isDevToolsPerformanceMenuItem) {
            result.isDevToolsPerformanceMenuItem = true;
          }
        }
        if (this.#hoverHandler) {
          result.onHover = this.#hoverHandler;
        }
        return result;
      }
      case "separator": {
        return {
          type: "separator"
        };
      }
      case "checkbox": {
        const result = {
          type: "checkbox",
          id: this.idInternal,
          label: this.label,
          checked: Boolean(this.checked),
          isExperimentalFeature: this.previewFeature,
          enabled: !this.disabled,
          tooltip: this.#tooltip,
          jslogContext: this.jslogContext
        };
        if (this.customElement) {
          result.element = this.customElement;
        }
        if (this.#hoverHandler) {
          result.onHover = this.#hoverHandler;
        }
        return result;
      }
    }
    throw new Error("Invalid item type:" + this.typeInternal);
  }
  setHoverHandler(handler) {
    this.#hoverHandler = handler;
  }
  /**
   * Sets a keyboard accelerator for this item.
   * @param key The key code for the accelerator.
   * @param modifiers An array of modifiers (e.g. Ctrl, Shift).
   */
  setAccelerator(key, modifiers) {
    const modifierSum = modifiers.reduce(
      (result, modifier) => result + ShortcutRegistry.instance().devToolsToChromeModifier(modifier),
      0
    );
    this.accelerator = { keyCode: key.code, modifiers: modifierSum };
  }
  /**
   * This influences whether accelerators will be shown for native menus on Mac.
   * Use this ONLY for performance menus and ONLY where accelerators are critical
   * for a smooth user journey and heavily context dependent.
   * @param isDevToolsPerformanceMenuItem True if this is a DevTools performance menu item.
   */
  setIsDevToolsPerformanceMenuItem(isDevToolsPerformanceMenuItem) {
    this.isDevToolsPerformanceMenuItem = isDevToolsPerformanceMenuItem;
  }
  /**
   * Sets a display string for the shortcut associated with this item.
   * This is typically used when the shortcut is managed by `ActionRegistry`.
   * @param shortcut The shortcut string to display.
   */
  setShortcut(shortcut) {
    this.shortcut = shortcut;
  }
};
var Section = class {
  contextMenu;
  items;
  constructor(contextMenu) {
    this.contextMenu = contextMenu;
    this.items = [];
  }
  /**
   * Appends a standard clickable item to this section.
   * @param labelOrItem The text to display for the item, or a premade Item. In the latter case, `option` is ignored.
   * @param handler The function to execute when the item is clicked.
   * @param options Optional settings for the item.
   * @returns The newly created `Item`.
   */
  appendItem(labelOrItem, handler, options) {
    let item8;
    if (labelOrItem instanceof Item) {
      item8 = labelOrItem;
    } else {
      item8 = new Item(
        this.contextMenu,
        "item",
        labelOrItem,
        options?.isPreviewFeature,
        options?.disabled,
        void 0,
        options?.accelerator,
        options?.tooltip,
        options?.jslogContext,
        options?.featureName
      );
      if (options?.additionalElement) {
        item8.customElement = options?.additionalElement;
      }
      if (options?.onHover) {
        item8.setHoverHandler(options.onHover);
      }
    }
    this.items.push(item8);
    if (this.contextMenu) {
      this.contextMenu.setHandler(item8.id(), handler);
    }
    return item8;
  }
  /**
   * Appends an item that contains a custom HTML element (for non-native menus only).
   * @param element The custom `Element` to display in the menu item.
   * @param jslogContext An optional string identifying the element for visual logging.
   * @returns The newly created `Item`.
   */
  appendCustomItem(element, jslogContext) {
    const item8 = new Item(
      this.contextMenu,
      "item",
      void 0,
      void 0,
      void 0,
      void 0,
      void 0,
      void 0,
      jslogContext
    );
    item8.customElement = element;
    this.items.push(item8);
    return item8;
  }
  /**
   * Appends a visual separator to this section.
   * @returns The newly created separator `Item`.
   */
  appendSeparator() {
    const item8 = new Item(this.contextMenu, "separator");
    this.items.push(item8);
    return item8;
  }
  /**
   * Appends an item that triggers a registered `Action`.
   * The item's label, handler, enabled state, and shortcut are derived from the action.
   * @param actionId The ID of the action to append.
   * @param label Optional label to override the action's title.
   * @param optional If true and the action is not registered, this method does nothing.
   */
  appendAction(actionId, label, optional, jslogContext, feature) {
    if (optional && !ActionRegistry.instance().hasAction(actionId)) {
      return;
    }
    const action6 = ActionRegistry.instance().getAction(actionId);
    if (!label) {
      label = action6.title();
    }
    const promotionId = action6.featurePromotionId();
    let additionalElement = void 0;
    if (promotionId) {
      additionalElement = maybeCreateNewBadge(promotionId);
    }
    const result = this.appendItem(
      label,
      action6.execute.bind(action6),
      { disabled: !action6.enabled(), jslogContext: jslogContext ?? actionId, featureName: feature, additionalElement }
    );
    const shortcut = ShortcutRegistry.instance().shortcutTitleForAction(actionId);
    const keyAndModifier = ShortcutRegistry.instance().keyAndModifiersForAction(actionId);
    if (keyAndModifier) {
      result.setAccelerator(keyAndModifier.key, [keyAndModifier.modifier]);
    }
    if (shortcut) {
      result.setShortcut(shortcut);
    }
  }
  /**
   * Appends an item that, when clicked, opens a sub-menu.
   * @param label The text to display for the sub-menu item.
   * @param disabled Whether the sub-menu item should be disabled.
   * @param jslogContext An optional string identifying the element for visual logging.
   * @returns The newly created `SubMenu` instance.
   */
  appendSubMenuItem(label, disabled, jslogContext, featureName) {
    const item8 = new SubMenu(this.contextMenu, label, disabled, jslogContext, featureName);
    item8.init();
    this.items.push(item8);
    return item8;
  }
  /**
   * Appends a checkbox item to this section.
   * @param label The text to display for the checkbox item.
   * @param handler The function to execute when the checkbox state changes.
   * @param options Optional settings for the checkbox item.
   * @returns The newly created checkbox `Item`.
   */
  appendCheckboxItem(label, handler, options) {
    const item8 = new Item(
      this.contextMenu,
      "checkbox",
      label,
      options?.experimental,
      options?.disabled,
      options?.checked,
      void 0,
      options?.tooltip,
      options?.jslogContext,
      options?.featureName
    );
    this.items.push(item8);
    if (this.contextMenu) {
      this.contextMenu.setHandler(item8.id(), handler);
    }
    if (options?.additionalElement) {
      item8.customElement = options.additionalElement;
    }
    if (options?.onHover) {
      item8.setHoverHandler(options.onHover);
    }
    return item8;
  }
};
var SubMenu = class extends Item {
  sections;
  sectionList;
  constructor(contextMenu, label, disabled, jslogContext, featureName) {
    super(
      contextMenu,
      "subMenu",
      label,
      void 0,
      disabled,
      void 0,
      void 0,
      void 0,
      jslogContext,
      featureName
    );
    this.sections = /* @__PURE__ */ new Map();
    this.sectionList = [];
  }
  /**
   * Initializes the standard sections for this sub-menu based on `ContextMenu.groupWeights`.
   */
  init() {
    ContextMenu.groupWeights.forEach((name) => this.section(name));
  }
  /**
   * Retrieves an existing section by its name or creates a new one if it doesn't exist.
   *
   * If a section with the given `name` (or 'default' if `name` is unspecified) is not found,
   * a new `Section` instance is created, stored internally for future lookups by that name,
   * and added to the ordered list of sections for this submenu.
   *
   * @param name The optional name of the section. Defaults to 'default' if not provided.
   * @returns The `Section` object, either pre-existing or newly created.
   */
  section(name) {
    if (!name) {
      name = "default";
    }
    let section4 = name ? this.sections.get(name) : null;
    if (!section4) {
      section4 = new Section(this.contextMenu);
      if (name) {
        this.sections.set(name, section4);
        this.sectionList.push(section4);
      } else {
        this.sectionList.splice(ContextMenu.groupWeights.indexOf("default"), 0, section4);
      }
    }
    return section4;
  }
  /**
   * Retrieves or creates the 'header' section.
   * @returns The 'header' `Section` object.
   */
  headerSection() {
    return this.section("header");
  }
  /**
   * Retrieves or creates the 'new' section.
   * @returns The 'new' `Section` object.
   */
  newSection() {
    return this.section("new");
  }
  /**
   * Retrieves or creates the 'reveal' section.
   * @returns The 'reveal' `Section` object.
   */
  revealSection() {
    return this.section("reveal");
  }
  /**
   * Retrieves or creates the 'clipboard' section.
   * @returns The 'clipboard' `Section` object.
   */
  clipboardSection() {
    return this.section("clipboard");
  }
  /**
   * Retrieves or creates the 'edit' section.
   * @returns The 'edit' `Section` object.
   */
  editSection() {
    return this.section("edit");
  }
  /**
   * Retrieves or creates the 'debug' section.
   * @returns The 'debug' `Section` object.
   */
  debugSection() {
    return this.section("debug");
  }
  /**
   * Retrieves or creates the 'view' section.
   * @returns The 'view' `Section` object.
   */
  viewSection() {
    return this.section("view");
  }
  /**
   * Retrieves or creates the 'default' section.
   * This is often used for general-purpose menu items.
   * @returns The 'default' `Section` object.
   */
  defaultSection() {
    return this.section("default");
  }
  /**
   * Retrieves or creates the 'override' section.
   * @returns The 'override' `Section` object.
   */
  overrideSection() {
    return this.section("override");
  }
  /**
   * Retrieves or creates the 'save' section.
   * @returns The 'save' `Section` object.
   */
  saveSection() {
    return this.section("save");
  }
  /**
   * Retrieves or creates the 'annotation' section.
   * @returns The 'annotation' `Section` object.
   */
  annotationSection() {
    return this.section("annotation");
  }
  /**
   * Retrieves or creates the 'footer' section.
   * @returns The 'footer' `Section` object.
   */
  footerSection() {
    return this.section("footer");
  }
  buildDescriptor() {
    const result = {
      type: "subMenu",
      label: this.label,
      accelerator: this.accelerator,
      isDevToolsPerformanceMenuItem: this.accelerator ? this.isDevToolsPerformanceMenuItem : void 0,
      isExperimentalFeature: this.previewFeature,
      enabled: !this.disabled,
      subItems: [],
      jslogContext: this.jslogContext,
      featureName: this.featureName
    };
    const nonEmptySections = this.sectionList.filter((section4) => Boolean(section4.items.length));
    for (const section4 of nonEmptySections) {
      for (const item8 of section4.items) {
        if (!result.subItems) {
          result.subItems = [];
        }
        result.subItems.push(item8.buildDescriptor());
      }
      if (section4 !== nonEmptySections[nonEmptySections.length - 1]) {
        if (!result.subItems) {
          result.subItems = [];
        }
        result.subItems.push({
          type: "separator"
        });
      }
    }
    return result;
  }
  /**
   * Appends registered context menu items that are configured to appear under a specific `location` path.
   * Items are sorted by their `order` property.
   * Experimental items are only added if their corresponding experiment is enabled.
   * @param location The base location path (e.g. 'mainMenu'). Items with locations like 'mainMenu/default' will be appended.
   */
  appendItemsAtLocation(location) {
    const items = getRegisteredItems();
    items.sort((firstItem, secondItem) => {
      const order1 = firstItem.order || 0;
      const order2 = secondItem.order || 0;
      return order1 - order2;
    });
    for (const item8 of items) {
      if (item8.experiment && !Root7.Runtime.experiments.isEnabled(item8.experiment)) {
        continue;
      }
      const itemLocation = item8.location;
      const actionId = item8.actionId;
      if (!itemLocation?.startsWith(location + "/")) {
        continue;
      }
      const section4 = itemLocation.substr(location.length + 1);
      if (!section4 || section4.includes("/")) {
        continue;
      }
      if (actionId) {
        this.section(section4).appendAction(actionId);
      }
    }
  }
};
var MENU_ITEM_HEIGHT_FOR_LOGGING = 20;
var MENU_ITEM_WIDTH_FOR_LOGGING = 200;
var ContextMenu = class _ContextMenu extends SubMenu {
  contextMenu;
  pendingTargets;
  event;
  useSoftMenu;
  keepOpen;
  x;
  y;
  onSoftMenuClosed;
  handlers;
  idInternal;
  softMenu;
  contextMenuLabel;
  openHostedMenu;
  eventTarget;
  loggableParent = null;
  /**
   * Creates an instance of `ContextMenu`.
   * @param event The mouse event that triggered the menu.
   * @param options Optional configuration for the context menu.
   */
  constructor(event, options = {}) {
    super(null);
    const mouseEvent = event;
    this.contextMenu = this;
    super.init();
    this.pendingTargets = [];
    this.event = mouseEvent;
    this.eventTarget = this.event.target;
    this.useSoftMenu = Boolean(options.useSoftMenu);
    this.keepOpen = Boolean(options.keepOpen);
    this.x = options.x === void 0 ? mouseEvent.x : options.x;
    this.y = options.y === void 0 ? mouseEvent.y : options.y;
    this.onSoftMenuClosed = options.onSoftMenuClosed;
    this.handlers = /* @__PURE__ */ new Map();
    this.idInternal = 0;
    this.openHostedMenu = null;
    let target = deepElementFromEvent(event) || event.target;
    if (target) {
      this.appendApplicableItems(target);
      while (target instanceof Element && !target.hasAttribute("jslog")) {
        target = target.parentElementOrShadowHost() ?? null;
      }
      if (target instanceof Element) {
        this.loggableParent = target;
      }
    }
  }
  /**
   * Initializes global settings for context menus, such as listening for
   * commands from the host to toggle soft menu usage.
   */
  static initialize() {
    Host8.InspectorFrontendHost.InspectorFrontendHostInstance.events.addEventListener(
      Host8.InspectorFrontendHostAPI.Events.SetUseSoftMenu,
      setUseSoftMenu
    );
    function setUseSoftMenu(event) {
      _ContextMenu.useSoftMenu = event.data;
    }
  }
  /**
   * Installs a global context menu handler on the provided document's body.
   * This handler will create and show a `ContextMenu` when a contextmenu event is detected.
   * @param doc The `Document` to install the handler on.
   */
  static installHandler(doc) {
    doc.body.addEventListener("contextmenu", handler, false);
    function handler(event) {
      const contextMenu = new _ContextMenu(event);
      void contextMenu.show();
    }
  }
  /**
   * Generates the next unique ID for a menu item within this `ContextMenu`.
   * @returns A unique number for the item ID.
   */
  nextId() {
    return this.idInternal++;
  }
  /**
   * Checks if a native (hosted) context menu is currently open.
   * @returns `true` if a native menu is open, `false` otherwise.
   */
  isHostedMenuOpen() {
    return Boolean(this.openHostedMenu);
  }
  /**
   * Retrieves the item descriptors if a soft menu is currently active.
   * @returns An array of `SoftContextMenuDescriptor`s or an empty array if no soft menu is active.
   */
  getItems() {
    return this.softMenu?.getItems() || [];
  }
  /**
   * Sets the checked state of an item in an active soft menu.
   * @param item The descriptor of the item to update.
   * @param checked `true` to check the item, `false` to uncheck it.
   */
  setChecked(item8, checked) {
    this.softMenu?.setChecked(item8, checked);
  }
  /**
   * Shows the context menu. This involves loading items from registered providers
   * and then displaying either a soft or native menu.
   */
  async show() {
    _ContextMenu.pendingMenu = this;
    this.event.consume(true);
    const loadedProviders = await Promise.all(this.pendingTargets.map(async (target) => {
      const providers = await loadApplicableRegisteredProviders(target);
      return { target, providers };
    }));
    if (_ContextMenu.pendingMenu !== this) {
      return;
    }
    _ContextMenu.pendingMenu = null;
    for (const { target, providers } of loadedProviders) {
      for (const provider of providers) {
        provider.appendApplicableItems(this.event, this, target);
      }
    }
    this.pendingTargets = [];
    this.#show();
  }
  /**
   * Discards (closes) the soft context menu if it's currently shown.
   */
  discard() {
    if (_ContextMenu.pendingMenu === this) {
      _ContextMenu.pendingMenu = null;
    }
    if (this.softMenu) {
      this.softMenu.discard();
    }
  }
  registerLoggablesWithin(descriptors, parent) {
    for (const descriptor of descriptors) {
      if (descriptor.jslogContext) {
        if (descriptor.type === "checkbox") {
          VisualLogging10.registerLoggable(
            descriptor,
            `${VisualLogging10.toggle().track({ click: true }).context(descriptor.jslogContext)}`,
            parent || descriptors,
            new DOMRect(0, 0, MENU_ITEM_WIDTH_FOR_LOGGING, MENU_ITEM_HEIGHT_FOR_LOGGING)
          );
        } else if (descriptor.type === "item") {
          VisualLogging10.registerLoggable(
            descriptor,
            `${VisualLogging10.action().track({ click: true }).context(descriptor.jslogContext)}`,
            parent || descriptors,
            new DOMRect(0, 0, MENU_ITEM_WIDTH_FOR_LOGGING, MENU_ITEM_HEIGHT_FOR_LOGGING)
          );
        } else if (descriptor.type === "subMenu") {
          VisualLogging10.registerLoggable(
            descriptor,
            `${VisualLogging10.item().context(descriptor.jslogContext)}`,
            parent || descriptors,
            new DOMRect(0, 0, MENU_ITEM_WIDTH_FOR_LOGGING, MENU_ITEM_HEIGHT_FOR_LOGGING)
          );
        }
        if (descriptor.subItems) {
          this.registerLoggablesWithin(descriptor.subItems, descriptor);
        }
      }
    }
  }
  #show() {
    if (!this.eventTarget) {
      return;
    }
    const menuObject = this.buildMenuDescriptors();
    const ownerDocument = this.eventTarget.ownerDocument;
    let useSoftMenu = this.useSoftMenu || _ContextMenu.useSoftMenu || Host8.InspectorFrontendHost.InspectorFrontendHostInstance.isHostedMode();
    if (!this.useSoftMenu && _ContextMenu.useSoftMenu && this.event.altKey) {
      useSoftMenu = false;
    }
    if (useSoftMenu) {
      this.softMenu = new SoftContextMenu(
        menuObject,
        this.itemSelected.bind(this),
        this.keepOpen,
        void 0,
        this.onSoftMenuClosed,
        this.loggableParent
      );
      const isMouseEvent = this.event.pointerType === "mouse" && this.event.button >= 0;
      this.softMenu.setFocusOnTheFirstItem(!isMouseEvent);
      this.softMenu.show(ownerDocument, new AnchorBox(this.x, this.y, 0, 0));
      if (this.contextMenuLabel) {
        this.softMenu.setContextMenuElementLabel(this.contextMenuLabel);
      }
    } else {
      let listenToEvents2 = function() {
        Host8.InspectorFrontendHost.InspectorFrontendHostInstance.events.addEventListener(
          Host8.InspectorFrontendHostAPI.Events.ContextMenuCleared,
          this.menuCleared,
          this
        );
        Host8.InspectorFrontendHost.InspectorFrontendHostInstance.events.addEventListener(
          Host8.InspectorFrontendHostAPI.Events.ContextMenuItemSelected,
          this.onItemSelected,
          this
        );
      };
      var listenToEvents = listenToEvents2;
      Host8.InspectorFrontendHost.InspectorFrontendHostInstance.showContextMenuAtPoint(
        this.x,
        this.y,
        menuObject,
        ownerDocument
      );
      if (menuObject.length > 0) {
        VisualLogging10.registerLoggable(
          menuObject,
          `${VisualLogging10.menu()}`,
          this.loggableParent,
          new DOMRect(0, 0, MENU_ITEM_WIDTH_FOR_LOGGING, MENU_ITEM_HEIGHT_FOR_LOGGING * menuObject.length)
        );
        this.registerLoggablesWithin(menuObject);
      }
      this.openHostedMenu = menuObject;
      queueMicrotask(listenToEvents2.bind(this));
    }
  }
  /**
   * Sets the x-coordinate for the menu's position.
   * @param x The new x-coordinate.
   */
  setX(x) {
    this.x = x;
  }
  /**
   * Sets the y-coordinate for the menu's position.
   * @param y The new y-coordinate.
   */
  setY(y) {
    this.y = y;
  }
  /**
   * Associates a handler function with a menu item ID.
   * @param id The ID of the menu item.
   * @param handler The function to execute when the item is selected.
   */
  setHandler(id2, handler) {
    if (handler) {
      this.handlers.set(id2, handler);
    }
  }
  /**
   * Invokes the handler associated with the given menu item ID.
   * @param id The ID of the selected menu item.
   */
  invokeHandler(id2) {
    const handler = this.handlers.get(id2);
    if (handler) {
      handler.call(this);
    }
  }
  buildMenuDescriptors() {
    return super.buildDescriptor().subItems;
  }
  onItemSelected(event) {
    this.itemSelected(event.data);
  }
  itemSelected(id2) {
    this.invokeHandler(id2);
    const featuresUsed = [];
    if (this.openHostedMenu) {
      const itemWithId = (items, id3) => {
        for (const item9 of items) {
          if (item9.id === id3) {
            if (item9.featureName) {
              featuresUsed.push(item9.featureName);
            }
            return item9;
          }
          const subitem = item9.subItems && itemWithId(item9.subItems, id3);
          if (subitem) {
            if (item9.featureName) {
              featuresUsed.push(item9.featureName);
            }
            return subitem;
          }
        }
        return null;
      };
      const item8 = itemWithId(this.openHostedMenu, id2);
      if (item8?.jslogContext) {
        void VisualLogging10.logClick(item8, new MouseEvent("click"));
      }
      if (item8 && featuresUsed.length > 0) {
        featuresUsed.map(
          (feature) => Host8.InspectorFrontendHost.InspectorFrontendHostInstance.recordNewBadgeUsage(feature)
        );
      }
    }
    this.menuCleared();
  }
  menuCleared() {
    Host8.InspectorFrontendHost.InspectorFrontendHostInstance.events.removeEventListener(
      Host8.InspectorFrontendHostAPI.Events.ContextMenuCleared,
      this.menuCleared,
      this
    );
    Host8.InspectorFrontendHost.InspectorFrontendHostInstance.events.removeEventListener(
      Host8.InspectorFrontendHostAPI.Events.ContextMenuItemSelected,
      this.onItemSelected,
      this
    );
    if (this.openHostedMenu && this.openHostedMenu.length > 0) {
      void VisualLogging10.logResize(this.openHostedMenu, new DOMRect(0, 0, 0, 0));
    }
    this.openHostedMenu = null;
    if (!this.keepOpen) {
      this.onSoftMenuClosed?.();
    }
  }
  /**
   * Appends the `target` to the list of pending targets for which context menu providers
   * will be loaded when showing the context menu.
   *
   * @param target an object for which we can have registered menu item providers.
   */
  appendApplicableItems(target) {
    if (this.pendingTargets.includes(target)) {
      return;
    }
    this.pendingTargets.push(target);
  }
  /**
   * Marks the soft context menu (if one exists) to visually indicate that its items behave like checkboxes.
   */
  markAsMenuItemCheckBox() {
    if (this.softMenu) {
      this.softMenu.markAsMenuItemCheckBox();
    }
  }
  static pendingMenu = null;
  static useSoftMenu = false;
  static groupWeights = [
    "header",
    "new",
    "reveal",
    "edit",
    "clipboard",
    "debug",
    "view",
    "default",
    "override",
    "save",
    "annotation",
    "footer"
  ];
};
var MenuButton = class extends HTMLElement {
  static observedAttributes = ["icon-name", "disabled"];
  #shadow = this.attachShadow({ mode: "open" });
  #triggerTimeoutId;
  #populateMenuCall;
  #accessibleLabel;
  /**
   * Sets the callback function used to populate the context menu when the button is clicked.
   * @param populateCall A function that takes a `ContextMenu` instance and adds items to it.
   */
  set populateMenuCall(populateCall) {
    this.#populateMenuCall = populateCall;
  }
  set accessibleLabel(accessibleLabel) {
    this.#accessibleLabel = accessibleLabel;
    if (this.iconName) {
      this.#render();
    }
  }
  get accessibleLabel() {
    return this.#accessibleLabel;
  }
  /**
   * Reflects the `soft-menu` attribute. If true, uses the `SoftContextMenu` implementation.
   * @default false
   */
  get softMenu() {
    return Boolean(this.getAttribute("soft-menu"));
  }
  set softMenu(softMenu) {
    this.toggleAttribute("soft-menu", softMenu);
  }
  /**
   * Reflects the `keep-open` attribute. If true, the menu stays open after an item click.
   * @default false
   */
  get keepOpen() {
    return Boolean(this.getAttribute("keep-open"));
  }
  set keepOpen(keepOpen) {
    this.toggleAttribute("keep-open", keepOpen);
  }
  /**
   * Reflects the `icon-name` attribute. Sets the icon to display on the button.
   */
  set iconName(iconName) {
    this.setAttribute("icon-name", iconName);
  }
  get iconName() {
    return this.getAttribute("icon-name");
  }
  /**
   * Reflects the `jslogContext` attribute. Sets the visual logging context for the button.
   */
  set jslogContext(jslogContext) {
    this.setAttribute("jslog", VisualLogging10.dropDown(jslogContext).track({ click: true }).toString());
  }
  get jslogContext() {
    return this.getAttribute("jslogContext");
  }
  /**
   * Reflects the `disabled` attribute. If true, the button cannot be clicked.
   * @default false
   */
  get disabled() {
    return this.hasAttribute("disabled");
  }
  set disabled(disabled) {
    this.toggleAttribute("disabled", disabled);
  }
  /**
   * Creates and shows the `ContextMenu`. It calls the `populateMenuCall`
   * callback to fill the menu with items before displaying it relative to the button.
   * Manages the `aria-expanded` state.
   * @param event The event that triggered the menu
   */
  #openMenu(event) {
    this.#triggerTimeoutId = void 0;
    if (!this.#populateMenuCall) {
      return;
    }
    const button = this.#shadow.querySelector("devtools-button");
    const contextMenu = new ContextMenu(event, {
      useSoftMenu: this.softMenu,
      keepOpen: this.keepOpen,
      x: this.getBoundingClientRect().right,
      y: this.getBoundingClientRect().top + this.offsetHeight,
      // Without adding a delay, pointer events will be un-ignored too early, and a single click causes
      // the context menu to be closed and immediately re-opened on Windows (https://crbug.com/339560549).
      onSoftMenuClosed: () => setTimeout(() => button?.removeAttribute("aria-expanded"), 50)
    });
    this.#populateMenuCall(contextMenu);
    button?.setAttribute("aria-expanded", "true");
    void contextMenu.show();
  }
  /**
   * Handles the click event on the button. It clears any pending trigger timeout
   * and immediately calls the `openMenu` method to show the context menu.
   * @param event The click event.
   */
  #triggerContextMenu(event) {
    const triggerTimeout = 50;
    if (!this.#triggerTimeoutId) {
      this.#triggerTimeoutId = window.setTimeout(this.#openMenu.bind(this, event), triggerTimeout);
    }
  }
  attributeChangedCallback(_, oldValue, newValue) {
    if (oldValue !== newValue) {
      this.#render();
    }
  }
  connectedCallback() {
    this.#render();
  }
  #render() {
    if (!this.iconName) {
      throw new Error("<devtools-menu-button> expects an icon.");
    }
    const accessibleLabel = this.accessibleLabel ?? this.title;
    render9(
      html7`
        <devtools-button .disabled=${this.disabled}
                         .iconName=${this.iconName}
                         .variant=${Buttons5.Button.Variant.ICON}
                         .accessibleLabel=${accessibleLabel}
                         .buttonTitle=${accessibleLabel}
                         aria-haspopup='menu'
                         @click=${this.#triggerContextMenu}>
        </devtools-button>`,
      this.#shadow,
      { host: this }
    );
  }
};
customElements.define("devtools-menu-button", MenuButton);
var registeredProviders = [];
function registerProvider(registration) {
  registeredProviders.push(registration);
}
async function loadApplicableRegisteredProviders(target) {
  const providers = [];
  for (const providerRegistration of registeredProviders) {
    if (!Root7.Runtime.Runtime.isDescriptorEnabled({ experiment: providerRegistration.experiment })) {
      continue;
    }
    if (providerRegistration.contextTypes) {
      for (const contextType of providerRegistration.contextTypes()) {
        if (target instanceof contextType) {
          providers.push(await providerRegistration.loadProvider());
        }
      }
    }
  }
  return providers;
}
var registeredItemsProviders = [];
function registerItem(registration) {
  registeredItemsProviders.push(registration);
}
function maybeRemoveItem(registration) {
  const itemIndex = registeredItemsProviders.findIndex(
    (item8) => item8.actionId === registration.actionId && item8.location === registration.location
  );
  if (itemIndex < 0) {
    return false;
  }
  registeredItemsProviders.splice(itemIndex, 1);
  return true;
}
function getRegisteredItems() {
  return registeredItemsProviders;
}
var ItemLocation = /* @__PURE__ */ ((ItemLocation2) => {
  ItemLocation2["DEVICE_MODE_MENU_SAVE"] = "deviceModeMenu/save";
  ItemLocation2["MAIN_MENU"] = "mainMenu";
  ItemLocation2["MAIN_MENU_DEFAULT"] = "mainMenu/default";
  ItemLocation2["MAIN_MENU_FOOTER"] = "mainMenu/footer";
  ItemLocation2["MAIN_MENU_HELP_DEFAULT"] = "mainMenuHelp/default";
  ItemLocation2["NAVIGATOR_MENU_DEFAULT"] = "navigatorMenu/default";
  ItemLocation2["PROFILER_MENU_DEFAULT"] = "profilerMenu/default";
  ItemLocation2["TIMELINE_MENU_OPEN"] = "timelineMenu/open";
  return ItemLocation2;
})(ItemLocation || {});

// ../../front_end/ui/legacy/TextPrompt.ts
var TextPrompt_exports = {};
__export(TextPrompt_exports, {
  Events: () => Events9,
  TextPrompt: () => TextPrompt,
  TextPromptElement: () => TextPromptElement
});
import * as Common13 from "../../core/common/common.js";
import * as Platform14 from "../../core/platform/platform.js";
import * as TextUtils from "../../core/text_utils/text_utils.js";
import * as VisualLogging13 from "../visual_logging/visual_logging.js";

// ../../front_end/ui/legacy/SuggestBox.ts
var SuggestBox_exports = {};
__export(SuggestBox_exports, {
  SuggestBox: () => SuggestBox
});
import * as i18n21 from "../../core/i18n/i18n.js";
import * as Platform13 from "../../core/platform/platform.js";
import * as Geometry4 from "../geometry/geometry.js";
import { html as html8, nothing as nothing7, render as render10 } from "../lit/lit.js";
import * as VisualLogging12 from "../visual_logging/visual_logging.js";

// ../../front_end/ui/legacy/ListControl.ts
var ListControl_exports = {};
__export(ListControl_exports, {
  ListControl: () => ListControl,
  ListMode: () => ListMode
});
import * as Platform12 from "../../core/platform/platform.js";
import * as VisualLogging11 from "../visual_logging/visual_logging.js";

// ../../front_end/ui/legacy/ListModel.ts
var ListModel_exports = {};
__export(ListModel_exports, {
  Events: () => Events8,
  ListModel: () => ListModel
});
import * as Common12 from "../../core/common/common.js";
import * as Platform11 from "../../core/platform/platform.js";
var ListModel = class extends Common12.ObjectWrapper.ObjectWrapper {
  items;
  constructor(items) {
    super();
    this.items = items || [];
  }
  [Symbol.iterator]() {
    return this.items[Symbol.iterator]();
  }
  get length() {
    return this.items.length;
  }
  at(index) {
    return this.items[index];
  }
  every(callback) {
    return this.items.every(callback);
  }
  filter(callback) {
    return this.items.filter(callback);
  }
  find(callback) {
    return this.items.find(callback);
  }
  findIndex(callback) {
    return this.items.findIndex(callback);
  }
  indexOf(value, fromIndex) {
    return this.items.indexOf(value, fromIndex);
  }
  insert(index, value) {
    this.items.splice(index, 0, value);
    this.replaced(index, [], 1);
  }
  insertWithComparator(value, comparator) {
    this.insert(Platform11.ArrayUtilities.lowerBound(this.items, value, comparator), value);
  }
  join(separator) {
    return this.items.join(separator);
  }
  remove(index) {
    const result = this.items[index];
    this.items.splice(index, 1);
    this.replaced(index, [result], 0);
    return result;
  }
  replace(index, value, keepSelectedIndex) {
    const oldValue = this.items[index];
    this.items[index] = value;
    this.replaced(index, [oldValue], 1, keepSelectedIndex);
    return oldValue;
  }
  replaceRange(from, to, items) {
    let removed;
    if (items.length < 1e4) {
      removed = this.items.splice(from, to - from, ...items);
    } else {
      removed = this.items.slice(from, to);
      const before = this.items.slice(0, from);
      const after = this.items.slice(to);
      this.items = [...before, ...items, ...after];
    }
    this.replaced(from, removed, items.length);
    return removed;
  }
  replaceAll(items) {
    const oldItems = this.items.slice();
    this.items = items;
    this.replaced(0, oldItems, items.length);
    return oldItems;
  }
  slice(from, to) {
    return this.items.slice(from, to);
  }
  some(callback) {
    return this.items.some(callback);
  }
  replaced(index, removed, inserted, keepSelectedIndex) {
    this.dispatchEventToListeners("ItemsReplaced" /* ITEMS_REPLACED */, { index, removed, inserted, keepSelectedIndex });
  }
};
var Events8 = /* @__PURE__ */ ((Events12) => {
  Events12["ITEMS_REPLACED"] = "ItemsReplaced";
  return Events12;
})(Events8 || {});

// ../../front_end/ui/legacy/ListControl.ts
var ListMode = /* @__PURE__ */ ((ListMode2) => {
  ListMode2["NonViewport"] = "UI.ListMode.NonViewport";
  ListMode2["EqualHeightItems"] = "UI.ListMode.EqualHeightItems";
  ListMode2["VariousHeightItems"] = "UI.ListMode.VariousHeightItems";
  return ListMode2;
})(ListMode || {});
var ListControl = class {
  element;
  topElement;
  bottomElement;
  firstIndex;
  lastIndex;
  renderedHeight;
  topHeight;
  bottomHeight;
  model;
  itemToElement;
  #selectedIndex;
  #selectedItem;
  delegate;
  mode;
  fixedHeight;
  variableOffsets;
  constructor(model, delegate, mode) {
    this.element = document.createElement("div");
    this.element.style.overflowY = "auto";
    this.topElement = this.element.createChild("div");
    this.bottomElement = this.element.createChild("div");
    this.firstIndex = 0;
    this.lastIndex = 0;
    this.renderedHeight = 0;
    this.topHeight = 0;
    this.bottomHeight = 0;
    this.model = model;
    this.model.addEventListener("ItemsReplaced" /* ITEMS_REPLACED */, this.replacedItemsInRange, this);
    this.itemToElement = /* @__PURE__ */ new Map();
    this.#selectedIndex = -1;
    this.#selectedItem = null;
    this.element.tabIndex = -1;
    this.element.addEventListener("click", this.onClick.bind(this), false);
    this.element.addEventListener("keydown", this.onKeyDown.bind(this), false);
    markAsListBox(this.element);
    this.delegate = delegate;
    this.mode = mode || "UI.ListMode.EqualHeightItems" /* EqualHeightItems */;
    this.fixedHeight = 0;
    this.variableOffsets = new Int32Array(0);
    this.clearContents();
    if (this.mode !== "UI.ListMode.NonViewport" /* NonViewport */) {
      this.element.addEventListener("scroll", () => {
        this.updateViewport(this.element.scrollTop, this.element.offsetHeight);
      }, false);
    }
  }
  setModel(model) {
    this.itemToElement.clear();
    const length = this.model.length;
    this.model.removeEventListener("ItemsReplaced" /* ITEMS_REPLACED */, this.replacedItemsInRange, this);
    this.model = model;
    this.model.addEventListener("ItemsReplaced" /* ITEMS_REPLACED */, this.replacedItemsInRange, this);
    this.invalidateRange(0, length);
  }
  replacedItemsInRange(event) {
    const data = event.data;
    const from = data.index;
    const to = from + data.removed.length;
    const keepSelectedIndex = data.keepSelectedIndex;
    const oldSelectedItem = this.#selectedItem;
    const oldSelectedElement = oldSelectedItem !== null ? this.itemToElement.get(oldSelectedItem) || null : null;
    for (let i = 0; i < data.removed.length; i++) {
      this.itemToElement.delete(data.removed[i]);
    }
    this.invalidate(from, to, data.inserted);
    if (this.#selectedIndex >= to) {
      this.#selectedIndex += data.inserted - (to - from);
      this.#selectedItem = this.model.at(this.#selectedIndex);
    } else if (this.#selectedIndex >= from) {
      const selectableIndex = keepSelectedIndex ? from : from + data.inserted;
      let index = this.findFirstSelectable(selectableIndex, 1, false);
      if (index === -1) {
        const alternativeSelectableIndex = keepSelectedIndex ? from : from - 1;
        index = this.findFirstSelectable(alternativeSelectableIndex, -1, false);
      }
      this.select(index, oldSelectedItem, oldSelectedElement);
    }
  }
  refreshItem(item8) {
    const index = this.model.indexOf(item8);
    if (index === -1) {
      console.error("Item to refresh is not present");
      return;
    }
    this.refreshItemByIndex(index);
  }
  refreshItemByIndex(index) {
    const item8 = this.model.at(index);
    this.itemToElement.delete(item8);
    this.invalidateRange(index, index + 1);
    if (this.#selectedIndex !== -1) {
      this.select(this.#selectedIndex, null, null);
    }
  }
  refreshAllItems() {
    this.itemToElement.clear();
    this.invalidateRange(0, this.model.length);
    if (this.#selectedIndex !== -1) {
      this.select(this.#selectedIndex, null, null);
    }
  }
  invalidateRange(from, to) {
    this.invalidate(from, to, to - from);
  }
  viewportResized() {
    if (this.mode === "UI.ListMode.NonViewport" /* NonViewport */) {
      return;
    }
    const scrollTop = this.element.scrollTop;
    const viewportHeight = this.element.offsetHeight;
    this.clearViewport();
    this.updateViewport(
      Platform12.NumberUtilities.clamp(scrollTop, 0, this.totalHeight() - viewportHeight),
      viewportHeight
    );
  }
  invalidateItemHeight() {
    if (this.mode !== "UI.ListMode.EqualHeightItems" /* EqualHeightItems */) {
      console.error("Only supported in equal height items mode");
      return;
    }
    this.fixedHeight = 0;
    if (this.model.length) {
      this.itemToElement.clear();
      this.invalidate(0, this.model.length, this.model.length);
    }
  }
  itemForNode(node) {
    while (node && node.parentNodeOrShadowHost() !== this.element) {
      node = node.parentNodeOrShadowHost();
    }
    if (!node) {
      return null;
    }
    const element = node;
    const index = this.model.findIndex((item8) => this.itemToElement.get(item8) === element);
    return index !== -1 ? this.model.at(index) : null;
  }
  scrollItemIntoView(item8, center) {
    const index = this.model.indexOf(item8);
    if (index === -1) {
      console.error("Attempt to scroll onto missing item");
      return;
    }
    this.scrollIntoView(index, center);
  }
  selectedItem() {
    return this.#selectedItem;
  }
  selectedIndex() {
    return this.#selectedIndex;
  }
  selectItem(item8, center, dontScroll) {
    let index = -1;
    if (item8 !== null) {
      index = this.model.indexOf(item8);
      if (index === -1) {
        console.error("Attempt to select missing item");
        return;
      }
      if (!this.delegate.isItemSelectable(item8)) {
        console.error("Attempt to select non-selectable item");
        return;
      }
    }
    if (index !== -1 && !dontScroll) {
      this.scrollIntoView(index, center);
    }
    if (this.#selectedIndex !== index) {
      this.select(index);
    }
  }
  selectPreviousItem(canWrap, center) {
    if (this.#selectedIndex === -1 && !canWrap) {
      return false;
    }
    let index = this.#selectedIndex === -1 ? this.model.length - 1 : this.#selectedIndex - 1;
    index = this.findFirstSelectable(index, -1, Boolean(canWrap));
    if (index !== -1) {
      this.scrollIntoView(index, center);
      this.select(index);
      return true;
    }
    return false;
  }
  selectNextItem(canWrap, center) {
    if (this.#selectedIndex === -1 && !canWrap) {
      return false;
    }
    let index = this.#selectedIndex === -1 ? 0 : this.#selectedIndex + 1;
    index = this.findFirstSelectable(index, 1, Boolean(canWrap));
    if (index !== -1) {
      this.scrollIntoView(index, center);
      this.select(index);
      return true;
    }
    return false;
  }
  selectItemPreviousPage(center) {
    if (this.mode === "UI.ListMode.NonViewport" /* NonViewport */) {
      return false;
    }
    let index = this.#selectedIndex === -1 ? this.model.length - 1 : this.#selectedIndex;
    index = this.findPageSelectable(index, -1);
    if (index !== -1) {
      this.scrollIntoView(index, center);
      this.select(index);
      return true;
    }
    return false;
  }
  selectItemNextPage(center) {
    if (this.mode === "UI.ListMode.NonViewport" /* NonViewport */) {
      return false;
    }
    let index = this.#selectedIndex === -1 ? 0 : this.#selectedIndex;
    index = this.findPageSelectable(index, 1);
    if (index !== -1) {
      this.scrollIntoView(index, center);
      this.select(index);
      return true;
    }
    return false;
  }
  selectFirstItem(center) {
    const index = this.findFirstSelectable(0, 1, false);
    if (index !== -1) {
      this.scrollIntoView(index, center);
      this.select(index);
      return true;
    }
    return false;
  }
  selectLastItem(center) {
    const index = this.findFirstSelectable(this.model.length - 1, -1, false);
    if (index !== -1) {
      this.scrollIntoView(index, center);
      this.select(index);
      return true;
    }
    return false;
  }
  scrollIntoView(index, center) {
    if (this.mode === "UI.ListMode.NonViewport" /* NonViewport */) {
      this.elementAtIndex(index).scrollIntoViewIfNeeded(Boolean(center));
      return;
    }
    const top = this.offsetAtIndex(index);
    const bottom = this.offsetAtIndex(index + 1);
    const viewportHeight = this.element.offsetHeight;
    if (center) {
      const scrollTo = (top + bottom) / 2 - viewportHeight / 2;
      this.updateViewport(
        Platform12.NumberUtilities.clamp(scrollTo, 0, this.totalHeight() - viewportHeight),
        viewportHeight
      );
      return;
    }
    const scrollTop = this.element.scrollTop;
    if (top < scrollTop) {
      this.updateViewport(top, viewportHeight);
    } else if (bottom > scrollTop + viewportHeight) {
      this.updateViewport(bottom - viewportHeight, viewportHeight);
    }
  }
  onClick(event) {
    const item8 = this.itemForNode(event.target);
    if (item8 !== null && this.delegate.isItemSelectable(item8)) {
      this.selectItem(item8);
    }
  }
  onKeyDown(event) {
    let selected = false;
    switch (event.key) {
      case "ArrowUp":
        selected = this.selectPreviousItem(true, false);
        break;
      case "ArrowDown":
        selected = this.selectNextItem(true, false);
        break;
      case "PageUp":
        selected = this.selectItemPreviousPage(false);
        break;
      case "PageDown":
        selected = this.selectItemNextPage(false);
        break;
      case "Home":
        selected = this.selectFirstItem();
        break;
      case "End":
        selected = this.selectLastItem();
        break;
    }
    if (selected) {
      event.consume(true);
    }
  }
  totalHeight() {
    return this.offsetAtIndex(this.model.length);
  }
  indexAtOffset(offset) {
    if (this.mode === "UI.ListMode.NonViewport" /* NonViewport */) {
      throw new Error("There should be no offset conversions in non-viewport mode");
    }
    if (!this.model.length || offset < 0) {
      return 0;
    }
    if (this.mode === "UI.ListMode.VariousHeightItems" /* VariousHeightItems */) {
      return Math.min(
        this.model.length - 1,
        Platform12.ArrayUtilities.lowerBound(
          this.variableOffsets,
          offset,
          Platform12.ArrayUtilities.DEFAULT_COMPARATOR,
          0,
          this.model.length
        )
      );
    }
    if (!this.fixedHeight) {
      this.measureHeight();
    }
    return Math.min(this.model.length - 1, Math.floor(offset / this.fixedHeight));
  }
  elementAtIndex(index) {
    const item8 = this.model.at(index);
    let element = this.itemToElement.get(item8);
    if (!element) {
      element = this.delegate.createElementForItem(item8);
      if (!element.hasAttribute("jslog")) {
        element.setAttribute("jslog", `${VisualLogging11.item().track({
          click: true,
          resize: true,
          keydown: "ArrowUp|ArrowDown|PageUp|PageDown|Home|End"
        })}`);
      }
      this.itemToElement.set(item8, element);
      this.updateElementARIA(element, index);
    }
    return element;
  }
  refreshARIA() {
    for (let index = this.firstIndex; index <= this.lastIndex; index++) {
      const item8 = this.model.at(index);
      const element = this.itemToElement.get(item8);
      if (element) {
        this.updateElementARIA(element, index);
      }
    }
  }
  updateElementARIA(element, index) {
    if (!hasRole(element)) {
      markAsOption(element);
    }
    setSetSize(element, this.model.length);
    setPositionInSet(element, index + 1);
  }
  offsetAtIndex(index) {
    if (this.mode === "UI.ListMode.NonViewport" /* NonViewport */) {
      throw new Error("There should be no offset conversions in non-viewport mode");
    }
    if (!this.model.length) {
      return 0;
    }
    if (this.mode === "UI.ListMode.VariousHeightItems" /* VariousHeightItems */) {
      return this.variableOffsets[index];
    }
    if (!this.fixedHeight) {
      this.measureHeight();
    }
    return index * this.fixedHeight;
  }
  measureHeight() {
    this.fixedHeight = this.delegate.heightForItem(this.model.at(0));
    if (!this.fixedHeight) {
      this.fixedHeight = measurePreferredSize(this.elementAtIndex(0), this.element).height;
    }
  }
  select(index, oldItem, oldElement) {
    if (oldItem === void 0) {
      oldItem = this.#selectedItem;
    }
    if (oldElement === void 0) {
      oldElement = this.itemToElement.get(oldItem) || null;
    }
    this.#selectedIndex = index;
    this.#selectedItem = index === -1 ? null : this.model.at(index);
    const newItem = this.#selectedItem;
    const newElement = this.#selectedIndex !== -1 ? this.elementAtIndex(index) : null;
    this.delegate.selectedItemChanged(
      oldItem,
      newItem,
      oldElement,
      newElement
    );
    if (!this.delegate.updateSelectedItemARIA(oldElement, newElement)) {
      if (oldElement) {
        setSelected(oldElement, false);
      }
      if (newElement) {
        setSelected(newElement, true);
      }
      setActiveDescendant(this.element, newElement);
    }
  }
  findFirstSelectable(index, direction, canWrap) {
    const length = this.model.length;
    if (!length) {
      return -1;
    }
    for (let step = 0; step <= length; step++) {
      if (index < 0 || index >= length) {
        if (!canWrap) {
          return -1;
        }
        index = (index + length) % length;
      }
      if (this.delegate.isItemSelectable(this.model.at(index))) {
        return index;
      }
      index += direction;
    }
    return -1;
  }
  findPageSelectable(index, direction) {
    let lastSelectable = -1;
    const startOffset = this.offsetAtIndex(index);
    const viewportHeight = this.element.offsetHeight - 1;
    while (index >= 0 && index < this.model.length) {
      if (this.delegate.isItemSelectable(this.model.at(index))) {
        if (Math.abs(this.offsetAtIndex(index) - startOffset) >= viewportHeight) {
          return index;
        }
        lastSelectable = index;
      }
      index += direction;
    }
    return lastSelectable;
  }
  reallocateVariableOffsets(length, copyTo) {
    if (this.variableOffsets.length < length) {
      const variableOffsets = new Int32Array(Math.max(length, this.variableOffsets.length * 2));
      variableOffsets.set(this.variableOffsets.slice(0, copyTo), 0);
      this.variableOffsets = variableOffsets;
    } else if (this.variableOffsets.length >= 2 * length) {
      const variableOffsets = new Int32Array(length);
      variableOffsets.set(this.variableOffsets.slice(0, copyTo), 0);
      this.variableOffsets = variableOffsets;
    }
  }
  invalidate(from, to, inserted) {
    if (this.mode === "UI.ListMode.NonViewport" /* NonViewport */) {
      this.invalidateNonViewportMode(from, to - from, inserted);
      return;
    }
    if (this.mode === "UI.ListMode.VariousHeightItems" /* VariousHeightItems */) {
      this.reallocateVariableOffsets(this.model.length + 1, from + 1);
      for (let i = from + 1; i <= this.model.length; i++) {
        this.variableOffsets[i] = this.variableOffsets[i - 1] + this.delegate.heightForItem(this.model.at(i - 1));
      }
    }
    const viewportHeight = this.element.offsetHeight;
    const totalHeight = this.totalHeight();
    const scrollTop = this.element.scrollTop;
    if (this.renderedHeight < viewportHeight || totalHeight < viewportHeight) {
      this.clearViewport();
      this.updateViewport(Platform12.NumberUtilities.clamp(scrollTop, 0, totalHeight - viewportHeight), viewportHeight);
      return;
    }
    const heightDelta = totalHeight - this.renderedHeight;
    if (to <= this.firstIndex) {
      const topHeight = this.topHeight + heightDelta;
      this.topElement.style.height = topHeight + "px";
      this.element.scrollTop = scrollTop + heightDelta;
      this.topHeight = topHeight;
      this.renderedHeight = totalHeight;
      const indexDelta = inserted - (to - from);
      this.firstIndex += indexDelta;
      this.lastIndex += indexDelta;
      return;
    }
    if (from >= this.lastIndex) {
      const bottomHeight = this.bottomHeight + heightDelta;
      this.bottomElement.style.height = bottomHeight + "px";
      this.bottomHeight = bottomHeight;
      this.renderedHeight = totalHeight;
      return;
    }
    this.clearViewport();
    this.updateViewport(Platform12.NumberUtilities.clamp(scrollTop, 0, totalHeight - viewportHeight), viewportHeight);
    this.refreshARIA();
  }
  invalidateNonViewportMode(start, remove, add) {
    let startElement = this.topElement;
    for (let index = 0; index < start; index++) {
      startElement = startElement.nextElementSibling;
    }
    while (remove--) {
      startElement.nextElementSibling.remove();
    }
    while (add--) {
      this.element.insertBefore(this.elementAtIndex(start + add), startElement.nextElementSibling);
    }
  }
  clearViewport() {
    if (this.mode === "UI.ListMode.NonViewport" /* NonViewport */) {
      console.error("There should be no viewport updates in non-viewport mode");
      return;
    }
    this.firstIndex = 0;
    this.lastIndex = 0;
    this.renderedHeight = 0;
    this.topHeight = 0;
    this.bottomHeight = 0;
    this.clearContents();
  }
  clearContents() {
    this.topElement.style.height = "0";
    this.bottomElement.style.height = "0";
    this.element.removeChildren();
    this.element.appendChild(this.topElement);
    this.element.appendChild(this.bottomElement);
  }
  updateViewport(scrollTop, viewportHeight) {
    if (this.mode === "UI.ListMode.NonViewport" /* NonViewport */) {
      console.error("There should be no viewport updates in non-viewport mode");
      return;
    }
    const totalHeight = this.totalHeight();
    if (!totalHeight) {
      this.firstIndex = 0;
      this.lastIndex = 0;
      this.topHeight = 0;
      this.bottomHeight = 0;
      this.renderedHeight = 0;
      this.topElement.style.height = "0";
      this.bottomElement.style.height = "0";
      return;
    }
    const firstIndex = this.indexAtOffset(scrollTop - viewportHeight);
    const lastIndex = this.indexAtOffset(scrollTop + 2 * viewportHeight) + 1;
    while (this.firstIndex < Math.min(firstIndex, this.lastIndex)) {
      this.elementAtIndex(this.firstIndex).remove();
      this.firstIndex++;
    }
    while (this.lastIndex > Math.max(lastIndex, this.firstIndex)) {
      this.elementAtIndex(this.lastIndex - 1).remove();
      this.lastIndex--;
    }
    this.firstIndex = Math.min(this.firstIndex, lastIndex);
    this.lastIndex = Math.max(this.lastIndex, firstIndex);
    for (let index = this.firstIndex - 1; index >= firstIndex; index--) {
      const element = this.elementAtIndex(index);
      this.element.insertBefore(element, this.topElement.nextSibling);
    }
    for (let index = this.lastIndex; index < lastIndex; index++) {
      const element = this.elementAtIndex(index);
      this.element.insertBefore(element, this.bottomElement);
    }
    this.firstIndex = firstIndex;
    this.lastIndex = lastIndex;
    this.topHeight = this.offsetAtIndex(firstIndex);
    this.topElement.style.height = this.topHeight + "px";
    this.bottomHeight = totalHeight - this.offsetAtIndex(lastIndex);
    this.bottomElement.style.height = this.bottomHeight + "px";
    this.renderedHeight = totalHeight;
    this.element.scrollTop = scrollTop;
  }
};

// gen/front_end/ui/legacy/suggestBox.css.js
var suggestBox_css_default = `/*
 * Copyright 2011 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  display: flex;
  flex: auto;
}

.suggest-box {
  flex: auto;
  background-color: var(--sys-color-cdt-base-container);
  pointer-events: auto;
  /* Compensate for .suggest-box-content-item border and left padding so suggestion text aligns with the anchor word. */
  margin-left: calc(-2 * var(--sys-size-1));
  box-shadow: var(--drop-shadow);
  overflow-x: hidden;
}

.suggest-box-content-item {
  padding: var(--sys-size-1) 0 var(--sys-size-1) var(--sys-size-1);
  margin: 0;
  border: var(--sys-size-1) solid transparent;
  white-space: nowrap;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.suggest-box-content-item.secondary {
  background-color: var(--sys-color-neutral-container);
  justify-content: normal;
}

.suggestion-title {
  overflow: hidden;
  text-overflow: ellipsis;
}

.suggestion-title span {
  white-space: pre;
}

.suggestion-subtitle {
  flex: auto;
  text-align: right;
  color: var(--sys-color-token-subtle);
  /* 4px total right inset (--sys-size-3) minus 1px transparent item border (--sys-size-1). */
  margin-right: calc(var(--sys-size-3) - var(--sys-size-1));
  overflow: hidden;
  text-overflow: ellipsis;
}

.suggest-box-content-item devtools-icon {
  color: var(--sys-color-on-surface-subtle);
  margin-right: var(--sys-size-1);
}

.suggest-box-content-item .query {
  font-weight: bold;
}

.suggest-box-content-item .spacer {
  display: inline-block;
  width: var(--sys-size-9);
}

.suggest-box-content-item.selected {
  background-color: var(--sys-color-tonal-container);
}

.suggest-box-content-item.selected .suggestion-subtitle,
.suggest-box-content-item.selected > span {
  color: var(--sys-color-on-tonal-container);
}

.suggest-box-content-item:hover:not(.selected) {
  background-color: var(--sys-color-state-hover-on-subtle);
}

@media (forced-colors: active) {
  .suggest-box-content-item.selected {
    forced-color-adjust: none;
    background-color: Highlight;
  }

  .suggest-box-content-item.selected > span {
    color: HighlightText;
  }
}

/*# sourceURL=${import.meta.resolve("./suggestBox.css")} */`;

// ../../front_end/ui/legacy/SuggestBox.ts
var UIStrings11 = {
  /**
   * @description Announcement text for screen readers when navigating suggestions in a suggestion box.
   * @example {name} PH1
   * @example {2} PH2
   * @example {5} PH3
   */
  sSuggestionSOfS: "{PH1}, suggestion {PH2} of {PH3}",
  /**
   * @description Announcement text for screen readers when a suggestion is selected in a suggestion box.
   * @example {name} PH1
   */
  sSuggestionSSelected: "{PH1}, suggestion selected"
};
var str_11 = i18n21.i18n.registerUIStrings("ui/legacy/SuggestBox.ts", UIStrings11);
var i18nString11 = i18n21.i18n.getLocalizedString.bind(void 0, str_11);
var SuggestBox = class {
  suggestBoxDelegate;
  maxItemsHeight;
  rowHeight;
  userEnteredText;
  onlyCompletion;
  items;
  list;
  element;
  glassPane;
  constructor(suggestBoxDelegate, maxItemsHeight) {
    this.suggestBoxDelegate = suggestBoxDelegate;
    this.maxItemsHeight = maxItemsHeight;
    this.rowHeight = 17;
    this.userEnteredText = "";
    this.onlyCompletion = null;
    this.items = new ListModel();
    this.list = new ListControl(this.items, this, "UI.ListMode.EqualHeightItems" /* EqualHeightItems */);
    this.element = this.list.element;
    this.element.classList.add("suggest-box");
    this.element.addEventListener("mousedown", (event) => event.preventDefault(), true);
    this.element.addEventListener("click", this.onClick.bind(this), false);
    this.element.setAttribute(
      "jslog",
      `${VisualLogging12.menu().parent("mapped").track({ resize: true, keydown: "ArrowUp|ArrowDown|PageUp|PageDown" })}`
    );
    this.glassPane = new GlassPane();
    this.glassPane.setAnchorBehavior("PreferBottom" /* PREFER_BOTTOM */);
    this.glassPane.setOutsideClickCallback(this.hide.bind(this));
    const shadowRoot = createShadowRootWithCoreStyles(this.glassPane.contentElement, { cssFile: suggestBox_css_default });
    shadowRoot.appendChild(this.element);
  }
  visible() {
    return this.glassPane.isShowing();
  }
  completion() {
    return this.list.selectedItem();
  }
  setPosition(anchorBox) {
    this.glassPane.setContentAnchorBox(anchorBox);
  }
  setAnchorBehavior(behavior) {
    this.glassPane.setAnchorBehavior(behavior);
  }
  updateMaxSize(items) {
    const maxWidth = this.maxWidth(items);
    const length = this.maxItemsHeight ? Math.min(this.maxItemsHeight, items.length) : items.length;
    const maxHeight = length * this.rowHeight;
    this.glassPane.setMaxContentSize(new Geometry4.Size(maxWidth, maxHeight));
  }
  maxWidth(items) {
    const kMaxWidth = 300;
    if (!items.length) {
      return kMaxWidth;
    }
    let maxItem;
    let maxLength = -Infinity;
    for (let i = 0; i < items.length; i++) {
      const length = (items[i].title || items[i].text).length + (items[i].subtitle || "").length;
      if (length > maxLength) {
        maxLength = length;
        maxItem = items[i];
      }
    }
    const element = this.createElementForItem(maxItem);
    const preferredWidth = measurePreferredSize(element, this.element).width + measuredScrollbarWidth(this.element.ownerDocument);
    return Math.min(kMaxWidth, preferredWidth);
  }
  show() {
    if (this.visible()) {
      return;
    }
    VisualLogging12.setMappedParent(this.element, this.suggestBoxDelegate.ownerElement());
    this.glassPane.show(document);
    const suggestion = { text: "1", subtitle: "12" };
    this.rowHeight = measurePreferredSize(this.createElementForItem(suggestion), this.element).height;
    setControls(this.suggestBoxDelegate.ownerElement(), this.element);
    setExpanded(this.suggestBoxDelegate.ownerElement(), true);
  }
  hide() {
    if (!this.visible()) {
      return;
    }
    this.glassPane.hide();
    setControls(this.suggestBoxDelegate.ownerElement(), null);
    setExpanded(this.suggestBoxDelegate.ownerElement(), false);
  }
  applySuggestion(isIntermediateSuggestion) {
    if (this.onlyCompletion) {
      isIntermediateSuggestion ? LiveAnnouncer.alert(i18nString11(
        UIStrings11.sSuggestionSOfS,
        { PH1: this.onlyCompletion.text, PH2: this.list.selectedIndex() + 1, PH3: this.items.length }
      )) : LiveAnnouncer.alert(i18nString11(UIStrings11.sSuggestionSSelected, { PH1: this.onlyCompletion.text }));
      this.suggestBoxDelegate.applySuggestion(this.onlyCompletion, isIntermediateSuggestion);
      return true;
    }
    const suggestion = this.list.selectedItem();
    if (suggestion?.text) {
      isIntermediateSuggestion ? LiveAnnouncer.alert(i18nString11(UIStrings11.sSuggestionSOfS, {
        PH1: suggestion.title || suggestion.text,
        PH2: this.list.selectedIndex() + 1,
        PH3: this.items.length
      })) : LiveAnnouncer.alert(i18nString11(
        UIStrings11.sSuggestionSSelected,
        { PH1: suggestion.title || suggestion.text }
      ));
    }
    this.suggestBoxDelegate.applySuggestion(suggestion, isIntermediateSuggestion);
    return this.visible() && Boolean(suggestion);
  }
  acceptSuggestion() {
    const result = this.applySuggestion();
    this.hide();
    if (!result) {
      return false;
    }
    this.suggestBoxDelegate.acceptSuggestion();
    return true;
  }
  createElementForItem(item8) {
    const query = this.userEnteredText;
    const element = document.createElement("div");
    element.classList.add("suggest-box-content-item");
    element.classList.add("source-code");
    if (item8.isSecondary) {
      element.classList.add("secondary");
    }
    element.tabIndex = -1;
    const maxTextLength = 50 + query.length;
    const displayText = Platform13.StringUtilities.trimEndWithMaxLength((item8.title || item8.text).trim(), maxTextLength).replace(/\n/g, "\u21B5");
    const titleElement = element.createChild("span", "suggestion-title");
    const index = displayText.toLowerCase().indexOf(query.toLowerCase());
    if (index > 0) {
      titleElement.createChild("span").textContent = displayText.substring(0, index);
    }
    if (index > -1) {
      titleElement.createChild("span", "query").textContent = displayText.substring(index, index + query.length);
    }
    titleElement.createChild("span").textContent = displayText.substring(index > -1 ? index + query.length : 0);
    titleElement.createChild("span", "spacer");
    if (!item8.subtitleTemplate && item8.subtitle) {
      const subtitleElement = element.createChild("span", "suggestion-subtitle");
      subtitleElement.textContent = Platform13.StringUtilities.trimEndWithMaxLength(item8.subtitle, maxTextLength - displayText.length);
    }
    if (item8.subtitleTemplate || item8.iconTemplate) {
      render10(html8`${item8.subtitleTemplate ?? nothing7}${item8.iconTemplate ?? nothing7}`, element);
    }
    return element;
  }
  heightForItem(_item) {
    return this.rowHeight;
  }
  isItemSelectable(_item) {
    return true;
  }
  selectedItemChanged(_from, _to, fromElement, toElement) {
    if (fromElement) {
      fromElement.classList.remove("selected", "force-white-icons");
    }
    if (toElement) {
      toElement.classList.add("selected");
      toElement.classList.add("force-white-icons");
    }
    this.applySuggestion(true);
  }
  updateSelectedItemARIA(_fromElement, _toElement) {
    return false;
  }
  onClick(event) {
    const item8 = this.list.itemForNode(event.target);
    if (!item8) {
      return;
    }
    this.list.selectItem(item8);
    this.acceptSuggestion();
    event.consume(true);
  }
  canShowBox(completions, highestPriorityItem, canShowForSingleItem, userEnteredText) {
    if (!completions?.length) {
      return false;
    }
    if (completions.length > 1) {
      return true;
    }
    if (!highestPriorityItem || highestPriorityItem.isSecondary || !highestPriorityItem.text.startsWith(userEnteredText)) {
      return true;
    }
    return canShowForSingleItem && highestPriorityItem.text !== userEnteredText;
  }
  updateSuggestions(anchorBox, completions, selectHighestPriority, canShowForSingleItem, userEnteredText) {
    this.onlyCompletion = null;
    const highestPriorityItem = selectHighestPriority ? completions.reduce((a, b) => (a.priority || 0) >= (b.priority || 0) ? a : b) : null;
    if (this.canShowBox(completions, highestPriorityItem, canShowForSingleItem, userEnteredText)) {
      this.userEnteredText = userEnteredText;
      this.show();
      this.updateMaxSize(completions);
      this.glassPane.setContentAnchorBox(anchorBox);
      this.list.invalidateItemHeight();
      this.items.replaceAll(completions);
      if (highestPriorityItem && !highestPriorityItem.isSecondary) {
        this.list.selectItem(highestPriorityItem, true);
      } else {
        this.list.selectItem(null);
      }
    } else {
      if (completions.length === 1) {
        this.onlyCompletion = completions[0];
        this.applySuggestion(true);
      }
      this.hide();
    }
  }
  keyPressed(event) {
    switch (event.key) {
      case "Enter":
        return this.enterKeyPressed();
      case "ArrowUp":
        return this.list.selectPreviousItem(true, false);
      case "ArrowDown":
        return this.list.selectNextItem(true, false);
      case "PageUp":
        return this.list.selectItemPreviousPage(false);
      case "PageDown":
        return this.list.selectItemNextPage(false);
    }
    return false;
  }
  enterKeyPressed() {
    const hasSelectedItem = Boolean(this.list.selectedItem()) || Boolean(this.onlyCompletion);
    this.acceptSuggestion();
    return hasSelectedItem;
  }
};

// gen/front_end/ui/legacy/textPrompt.css.js
var textPrompt_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.text-prompt-root {
  display: flex;
  align-items: center;
}

.text-prompt-editing {
  box-shadow: var(--drop-shadow);
  background-color: var(--sys-color-cdt-base-container);
  text-overflow: clip !important; /* stylelint-disable-line declaration-no-important */
  margin: 0 calc(-1 * var(--sys-size-2)) calc(-1 * var(--sys-size-1));
  padding: 0 var(--sys-size-2) var(--sys-size-1);
  opacity: 100% !important; /* stylelint-disable-line declaration-no-important */
}

.text-prompt {
  cursor: text;
  overflow-x: visible;
  min-width: var(--devtools-text-prompt-min-width, auto);
}

:host([render-as-block]) .text-prompt-root,
:host([render-as-block]) .text-prompt {
  flex: auto;
  width: 100%;
}

:host([render-as-block]) .text-prompt:focus {
  outline: none;
}

.text-prompt::-webkit-scrollbar {
  display: none;
}

.text-prompt-editing > .text-prompt {
  color: var(--sys-color-on-surface) !important; /* stylelint-disable-line declaration-no-important */
  text-decoration: none !important; /* stylelint-disable-line declaration-no-important */
  white-space: pre;
}

.text-prompt > .auto-complete-text {
  color: var(--sys-color-token-subtle) !important; /* stylelint-disable-line declaration-no-important */
}

:host(:invalid) .text-prompt {
  outline: var(--sys-color-error) auto var(--sys-size-1);
}

.text-prompt[data-placeholder] {
  &:empty::before {
    content: attr(data-placeholder);
    color: var(--sys-color-on-surface-subtle);
  }

  &.disabled:empty::before {
    color: var(--sys-color-state-disabled);
  }
}

.text-prompt:not([data-placeholder]):empty::after {
  content: "\\00A0";
  width: 0;
  display: block;
}

.text-prompt.disabled {
  color: var(--sys-color-state-disabled);
  cursor: default;
}

.text-prompt-editing br {
  display: none;
}

.text-prompt-root:not(:focus-within) ::selection {
  background: transparent;
  color: currentcolor;
}

@media (forced-colors: active) {
  .text-prompt[data-placeholder]:empty::before {
    color: GrayText !important; /* stylelint-disable-line declaration-no-important */
  }

  .text-prompt.disabled {
    opacity: 100%;
  }
}

/*# sourceURL=${import.meta.resolve("./textPrompt.css")} */`;

// ../../front_end/ui/legacy/TextPrompt.ts
var TextPromptElement = class _TextPromptElement extends HTMLElement {
  static observedAttributes = ["editing", "completions", "placeholder", "cancel-on-blur", "render-as-block"];
  static formAssociated = true;
  #shadow = this.attachShadow({ mode: "open" });
  #internals = this.attachInternals();
  #entrypoint = this.#shadow.createChild("span");
  #slot = this.#entrypoint.createChild("slot");
  #textPrompt = new TextPrompt();
  #completionTimeout = null;
  #completionObserver = new MutationObserver(this.#onMutate.bind(this));
  #validator;
  #cancelOnBlur = false;
  #isEditing = false;
  constructor() {
    super();
    this.#textPrompt.initialize(this.#willAutoComplete.bind(this));
    this.addEventListener("click", () => {
      if (this.#isEditing && !this.#textPrompt.element().hasFocus()) {
        this.#textPrompt.focus();
      }
    });
  }
  focus(options) {
    if (this.#isEditing) {
      this.#textPrompt.focus();
      return;
    }
    super.focus(options);
  }
  set validator(v) {
    this.#validator = v;
  }
  get validator() {
    return this.#validator;
  }
  set cancelOnBlur(cancelOnBlur) {
    this.setAttribute("cancel-on-blur", `${cancelOnBlur}`);
  }
  get cancelOnBlur() {
    return this.#cancelOnBlur;
  }
  set renderAsBlock(renderAsBlock) {
    if (renderAsBlock) {
      this.setAttribute("render-as-block", "");
    } else {
      this.removeAttribute("render-as-block");
    }
  }
  get renderAsBlock() {
    return this.hasAttribute("render-as-block");
  }
  #onMutate(changes) {
    const listId = this.getAttribute("completions");
    if (!listId) {
      return;
    }
    const checkIfNodeIsInCompletionList = (node) => {
      if (node instanceof HTMLDataListElement) {
        return node.id === listId;
      }
      if (node instanceof HTMLOptionElement) {
        return Boolean(node.parentElement && checkIfNodeIsInCompletionList(node.parentElement));
      }
      return false;
    };
    const affectsCompletionList = (change) => change.addedNodes.values().some(checkIfNodeIsInCompletionList) || change.removedNodes.values().some(checkIfNodeIsInCompletionList) || checkIfNodeIsInCompletionList(change.target);
    if (changes.some(affectsCompletionList)) {
      this.#updateCompletions();
    }
  }
  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) {
      return;
    }
    const isTruthy = (value) => value !== null && value !== "false";
    switch (name) {
      case "cancel-on-blur":
        if (isTruthy(newValue)) {
          this.#cancelOnBlur = true;
        } else {
          this.#cancelOnBlur = false;
        }
        break;
      case "editing":
        if (this.isConnected) {
          if (isTruthy(newValue)) {
            if (!isTruthy(oldValue)) {
              this.#startEditing();
            }
          } else {
            this.#stopEditing();
          }
        }
        break;
      case "completions":
        if (this.getAttribute("completions")) {
          this.#completionObserver.observe(this, { childList: true, subtree: true });
          this.#updateCompletions();
        } else {
          this.#textPrompt.clearAutocomplete();
          this.#completionObserver.disconnect();
        }
        break;
      case "render-as-block":
        if (this.#isEditing) {
          if (isTruthy(newValue)) {
            this.#textPrompt.renderAsBlock();
            this.#entrypoint.style.display = "block";
          } else {
            this.#textPrompt.renderAsInlineBlock();
            this.#entrypoint.style.display = "inline";
          }
        }
        break;
    }
  }
  #updateCompletions() {
    if (this.isConnected && this.#isEditing) {
      void this.#textPrompt.complete(
        /* force=*/
        true
      );
    }
  }
  async #willAutoComplete(expression, filter, force) {
    this.dispatchEvent(new _TextPromptElement.BeforeAutoCompleteEvent({ expression, filter, force }));
    const listId = this.getAttribute("completions");
    if (!listId) {
      return [];
    }
    const datalist = this.getComponentRoot()?.querySelectorAll(`datalist#${listId} > option`);
    if (!datalist?.length) {
      return [];
    }
    return datalist.values().filter((option) => option.textContent.startsWith(filter.toLowerCase())).map((option) => ({ text: option.textContent })).toArray();
  }
  #startEditing() {
    this.#isEditing = true;
    const truncatedTextPlaceholder = this.getAttribute("placeholder");
    const placeholder = this.#entrypoint.createChild("span");
    const initialText = this.getAttribute("value") ?? this.#slot.deepInnerText();
    if (truncatedTextPlaceholder === null) {
      placeholder.textContent = initialText;
    } else {
      placeholder.setTextContentTruncatedIfNeeded(initialText, truncatedTextPlaceholder);
    }
    this.#slot.remove();
    if (this.renderAsBlock) {
      this.#textPrompt.renderAsBlock();
      this.#entrypoint.style.display = "block";
    } else {
      this.#textPrompt.renderAsInlineBlock();
      this.#entrypoint.style.display = "inline";
    }
    const proxy = this.#textPrompt.attachAndStartEditing(placeholder, (e) => this.#done(
      e,
      /* commit=*/
      !this.#cancelOnBlur
    ));
    proxy.addEventListener("keydown", this.#editingValueKeyDown.bind(this));
    this.#textPrompt.selectAll();
    this.#textPrompt.focus();
    if (!this.#textPrompt.element().hasFocus()) {
      queueMicrotask(() => {
        if (this.isConnected && this.#isEditing && !this.#textPrompt.element().hasFocus()) {
          this.#textPrompt.selectAll();
          this.#textPrompt.focus();
        }
      });
    }
  }
  #stopEditing() {
    this.#isEditing = false;
    this.#internals.setValidity({});
    this.#entrypoint.removeChildren();
    this.#entrypoint.appendChild(this.#slot);
    this.#textPrompt.detach();
  }
  connectedCallback() {
    if (this.hasAttribute("editing")) {
      this.attributeChangedCallback("editing", null, "");
    }
  }
  disconnectedCallback() {
    if (this.hasAttribute("editing")) {
      this.#stopEditing();
    }
  }
  #done(e, commit) {
    if (!this.#isEditing) {
      return;
    }
    const target = e.target;
    const text = target.textContent || "";
    if (commit) {
      const validationMessage = this.#validator?.(text) ?? "";
      if (validationMessage) {
        this.#internals.setValidity({ customError: true }, validationMessage, this.#entrypoint);
      } else {
        this.#internals.setValidity({});
      }
      if (!this.#internals.reportValidity()) {
        return;
      }
      this.#isEditing = false;
      this.dispatchEvent(new _TextPromptElement.CommitEvent(text));
    } else {
      this.#internals.setValidity({});
      this.#isEditing = false;
      this.dispatchEvent(new _TextPromptElement.CancelEvent());
    }
    e.consume();
  }
  #editingValueKeyDown(event) {
    if (event.handled || !(event instanceof KeyboardEvent)) {
      return;
    }
    if (event.key === "Enter") {
      this.#done(
        event,
        /* commit=*/
        true
      );
    } else if (Platform14.KeyboardUtilities.isEscKey(event)) {
      this.#done(
        event,
        /* commit=*/
        false
      );
    } else {
      this.#internals.setValidity({});
    }
  }
  set completionTimeout(timeout) {
    this.#completionTimeout = timeout;
    this.#textPrompt.setAutocompletionTimeout(timeout);
  }
  cloneNode() {
    const clone = cloneCustomElement(this);
    if (this.#completionTimeout !== null) {
      clone.completionTimeout = this.#completionTimeout;
    }
    return clone;
  }
};
((TextPromptElement2) => {
  class CommitEvent extends CustomEvent {
    constructor(detail) {
      super("commit", { detail });
    }
  }
  TextPromptElement2.CommitEvent = CommitEvent;
  class CancelEvent extends CustomEvent {
    constructor() {
      super("cancel");
    }
  }
  TextPromptElement2.CancelEvent = CancelEvent;
  class BeforeAutoCompleteEvent extends CustomEvent {
    constructor(detail) {
      super("beforeautocomplete", { detail });
    }
  }
  TextPromptElement2.BeforeAutoCompleteEvent = BeforeAutoCompleteEvent;
})(TextPromptElement || (TextPromptElement = {}));
customElements.define("devtools-prompt", TextPromptElement);
var TextPrompt = class extends Common13.ObjectWrapper.ObjectWrapper {
  proxyElement;
  proxyElementDisplay;
  autocompletionTimeout;
  #title;
  queryRange;
  previousText;
  #currentSuggestion;
  completionRequestId;
  ghostTextElement;
  leftParenthesesIndices;
  loadCompletions;
  completionStopCharacters;
  usesSuggestionBuilder;
  #element;
  #ariaPlaceholder = null;
  #ariaLabelFromPlaceholder = false;
  boundOnKeyDown;
  #boundSaveSelection;
  #boundOnFocusIn;
  boundOnInput;
  boundOnMouseWheel;
  boundClearAutocomplete;
  boundOnBlur;
  contentElement;
  suggestBox;
  isEditing;
  focusRestorer;
  blurListener;
  oldTabIndex;
  completeTimeout;
  #disableDefaultSuggestionForEmptyInput;
  #savedSelection = null;
  jslogContext = void 0;
  constructor() {
    super();
    this.proxyElementDisplay = "inline-block";
    this.autocompletionTimeout = DefaultAutocompletionTimeout;
    this.#title = "";
    this.queryRange = null;
    this.previousText = "";
    this.#currentSuggestion = null;
    this.completionRequestId = 0;
    this.ghostTextElement = document.createElement("span");
    this.ghostTextElement.classList.add("auto-complete-text");
    this.ghostTextElement.setAttribute("contenteditable", "false");
    this.leftParenthesesIndices = [];
    setHidden(this.ghostTextElement, true);
  }
  initialize(completions, stopCharacters, usesSuggestionBuilder) {
    this.loadCompletions = completions;
    this.completionStopCharacters = stopCharacters || " =:[({;,!+-*/&|^<>.";
    this.usesSuggestionBuilder = usesSuggestionBuilder || false;
    this.#updateAriaRole();
  }
  #updateAriaRole() {
    if (!this.#element) {
      return;
    }
    if (this.loadCompletions) {
      markAsCombobox(this.#element);
      setAutocomplete(this.#element, "both" /* BOTH */);
      setHasPopup(this.#element, "listbox" /* LIST_BOX */);
      setExpanded(this.#element, this.isSuggestBoxVisible());
      setPlaceholder(this.#element, null);
      if (this.#ariaPlaceholder && (!this.#element.hasAttribute("aria-label") || this.#ariaLabelFromPlaceholder)) {
        setLabel(this.#element, this.#ariaPlaceholder);
        this.#ariaLabelFromPlaceholder = true;
      }
    } else {
      markAsTextBox(this.#element);
      clearAutocomplete(this.#element);
      setHasPopup(this.#element, "false" /* FALSE */);
      unsetExpandable(this.#element);
      setPlaceholder(this.#element, this.#ariaPlaceholder);
    }
  }
  setAutocompletionTimeout(timeout) {
    this.autocompletionTimeout = timeout;
  }
  renderAsBlock() {
    this.proxyElementDisplay = "block";
    if (this.proxyElement) {
      this.proxyElement.style.display = "block";
    }
  }
  renderAsInlineBlock() {
    this.proxyElementDisplay = "inline-block";
    if (this.proxyElement) {
      this.proxyElement.style.display = "inline-block";
    }
  }
  /**
   * Clients should never attach any event listeners to the |element|. Instead,
   * they should use the result of this method to attach listeners for bubbling events.
   */
  attach(element) {
    return this.#attach(element);
  }
  /**
   * Clients should never attach any event listeners to the |element|. Instead,
   * they should use the result of this method to attach listeners for bubbling events
   * or the |blurListener| parameter to register a "blur" event listener on the |element|
   * (since the "blur" event does not bubble.)
   */
  attachAndStartEditing(element, blurListener) {
    const proxyElement = this.#attach(element);
    this.startEditing(blurListener);
    return proxyElement;
  }
  #attach(element) {
    if (this.proxyElement) {
      throw new Error("Cannot attach an attached TextPrompt");
    }
    this.#element = element;
    this.boundOnKeyDown = this.onKeyDown.bind(this);
    this.#boundSaveSelection = this.#saveSelection.bind(this);
    this.#boundOnFocusIn = this.#onFocusIn.bind(this);
    this.boundOnInput = this.onInput.bind(this);
    this.boundOnMouseWheel = this.onMouseWheel.bind(this);
    this.boundClearAutocomplete = this.clearAutocomplete.bind(this);
    this.boundOnBlur = this.onBlur.bind(this);
    this.proxyElement = element.ownerDocument.createElement("span");
    appendStyle(this.proxyElement, textPrompt_css_default);
    this.contentElement = this.proxyElement.createChild("div", "text-prompt-root");
    this.proxyElement.style.display = this.proxyElementDisplay;
    if (element.parentElement) {
      element.parentElement.insertBefore(this.proxyElement, element);
    }
    this.contentElement.appendChild(element);
    let jslog = VisualLogging13.textField().track({
      keydown: "ArrowLeft|ArrowUp|PageUp|Home|PageDown|ArrowRight|ArrowDown|End|Space|Tab|Enter|Escape",
      change: true
    });
    if (this.jslogContext) {
      jslog = jslog.context(this.jslogContext);
    }
    if (!this.#element.hasAttribute("jslog")) {
      this.#element.setAttribute("jslog", `${jslog}`);
    }
    this.#element.classList.add("text-prompt");
    this.#updateAriaRole();
    this.#element.setAttribute("contenteditable", "plaintext-only");
    this.element().addEventListener("keydown", this.boundOnKeyDown, false);
    this.#element.addEventListener("focusin", this.#boundOnFocusIn, false);
    if (this.element().hasFocus()) {
      this.#onFocusIn();
    }
    this.#element.addEventListener("input", this.boundOnInput, false);
    this.#element.addEventListener("wheel", this.boundOnMouseWheel, false);
    this.#element.addEventListener("selectstart", this.boundClearAutocomplete, false);
    this.#element.addEventListener("blur", this.boundOnBlur, false);
    this.suggestBox = new SuggestBox(this, 20);
    if (this.#title) {
      Tooltip.install(this.proxyElement, this.#title);
    }
    return this.proxyElement;
  }
  element() {
    if (!this.#element) {
      throw new Error("Expected an already attached element!");
    }
    return this.#element;
  }
  detach() {
    this.removeFromElement();
    if (this.focusRestorer) {
      this.focusRestorer.restore();
    }
    if (this.proxyElement?.parentElement) {
      this.proxyElement.parentElement.insertBefore(this.element(), this.proxyElement);
      this.proxyElement.remove();
    }
    delete this.proxyElement;
    this.element().classList.remove("text-prompt");
    this.element().removeAttribute("contenteditable");
    this.element().removeAttribute("role");
    clearAutocomplete(this.element());
    setHasPopup(this.element(), "false" /* FALSE */);
    unsetExpandable(this.element());
  }
  textWithCurrentSuggestion() {
    const text = this.text();
    if (!this.queryRange || !this.#currentSuggestion) {
      return text;
    }
    const suggestion = this.#currentSuggestion.text;
    return text.substring(0, this.queryRange.startColumn) + suggestion + text.substring(this.queryRange.endColumn);
  }
  text() {
    let text = this.element().textContent || "";
    if (this.ghostTextElement.parentNode) {
      const addition = this.ghostTextElement.textContent || "";
      text = text.substring(0, text.length - addition.length);
    }
    return text;
  }
  setText(text) {
    this.clearAutocomplete();
    this.element().textContent = text;
    this.previousText = this.text();
    this.#savedSelection = { anchorColumn: text.length, focusColumn: text.length };
    if (this.element().hasFocus()) {
      this.moveCaretToEndOfPrompt();
      this.element().scrollIntoView();
    }
  }
  setSelectedRange(startIndex, endIndex) {
    if (startIndex < 0) {
      throw new RangeError("Selected range start must be a nonnegative integer");
    }
    const textContent = this.element().textContent;
    const textContentLength = textContent ? textContent.length : 0;
    if (endIndex > textContentLength) {
      endIndex = textContentLength;
    }
    if (endIndex < startIndex) {
      endIndex = startIndex;
    }
    this.setDOMSelection(startIndex, endIndex);
  }
  selectAll() {
    this.setSelectedRange(0, this.text().length);
  }
  focus() {
    if (!this.element().hasFocus()) {
      if (this.#savedSelection) {
        const textLength = this.text().length;
        const anchorColumn = Platform14.NumberUtilities.clamp(this.#savedSelection.anchorColumn, 0, textLength);
        const focusColumn = Platform14.NumberUtilities.clamp(this.#savedSelection.focusColumn, 0, textLength);
        this.setDOMSelection(anchorColumn, focusColumn);
      } else {
        this.moveCaretToEndOfPrompt();
      }
    }
    this.element().focus();
  }
  title() {
    return this.#title;
  }
  setTitle(title) {
    this.#title = title;
    if (this.proxyElement) {
      Tooltip.install(this.proxyElement, title);
    }
  }
  setPlaceholder(placeholder, ariaPlaceholder) {
    if (placeholder) {
      this.element().setAttribute("data-placeholder", placeholder);
      this.#ariaPlaceholder = ariaPlaceholder || placeholder;
    } else {
      this.element().removeAttribute("data-placeholder");
      this.#ariaPlaceholder = null;
      if (this.#ariaLabelFromPlaceholder) {
        this.element().removeAttribute("aria-label");
        this.#ariaLabelFromPlaceholder = false;
      }
    }
    this.#updateAriaRole();
  }
  setEnabled(enabled) {
    if (enabled) {
      this.element().setAttribute("contenteditable", "plaintext-only");
    } else {
      this.element().removeAttribute("contenteditable");
    }
    this.element().classList.toggle("disabled", !enabled);
  }
  removeFromElement() {
    this.clearAutocomplete();
    this.#savedSelection = null;
    this.element().removeEventListener(
      "keydown",
      this.boundOnKeyDown,
      false
    );
    this.element().removeEventListener(
      "focusin",
      this.#boundOnFocusIn,
      false
    );
    if (this.#boundSaveSelection) {
      this.element().ownerDocument.removeEventListener("selectionchange", this.#boundSaveSelection, false);
    }
    this.element().removeEventListener("input", this.boundOnInput, false);
    this.element().removeEventListener(
      "selectstart",
      this.boundClearAutocomplete,
      false
    );
    this.element().removeEventListener("blur", this.boundOnBlur, false);
    if (this.isEditing) {
      this.stopEditing();
    }
    if (this.suggestBox) {
      this.suggestBox.hide();
    }
  }
  startEditing(blurListener) {
    this.isEditing = true;
    if (this.contentElement) {
      this.contentElement.classList.add("text-prompt-editing");
    }
    this.focusRestorer = new ElementFocusRestorer(this.element());
    if (blurListener) {
      this.blurListener = blurListener;
      this.element().addEventListener("blur", this.blurListener, false);
    }
    this.oldTabIndex = this.element().tabIndex;
    if (this.element().tabIndex < 0) {
      this.element().tabIndex = 0;
    }
    if (!this.text()) {
      this.autoCompleteSoon();
    }
  }
  stopEditing() {
    this.element().tabIndex = this.oldTabIndex;
    if (this.blurListener) {
      this.element().removeEventListener("blur", this.blurListener, false);
    }
    if (this.contentElement) {
      this.contentElement.classList.remove("text-prompt-editing");
    }
    delete this.isEditing;
  }
  onMouseWheel(_event) {
  }
  onKeyDown(event) {
    let handled = false;
    if (this.isSuggestBoxVisible() && this.suggestBox?.keyPressed(event)) {
      void VisualLogging13.logKeyDown(this.suggestBox.element, event);
      event.consume(true);
      return;
    }
    switch (event.key) {
      case "Tab":
        handled = this.tabKeyPressed(event);
        break;
      case "ArrowLeft":
      case "ArrowUp":
      case "PageUp":
      case "Home":
        this.clearAutocomplete();
        break;
      case "PageDown":
      case "ArrowRight":
      case "ArrowDown":
      case "End":
        if (this.isCaretAtEndOfPrompt()) {
          handled = this.acceptAutoComplete();
        } else {
          this.clearAutocomplete();
        }
        break;
      case "Escape":
        if (this.isSuggestBoxVisible() || this.#currentSuggestion) {
          this.clearAutocomplete();
          handled = true;
        }
        break;
      case " ":
        if (event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
          this.autoCompleteSoon(true);
          handled = true;
        }
        break;
    }
    if (event.key === "Enter") {
      event.preventDefault();
    }
    if (handled) {
      event.consume(true);
    }
  }
  acceptSuggestionOnStopCharacters(key) {
    if (!this.#currentSuggestion || !this.queryRange || key.length !== 1 || !this.completionStopCharacters?.includes(key) || this.#currentSuggestion.disableAcceptSuggestionOnStopCharacters) {
      return false;
    }
    const query = this.text().substring(this.queryRange.startColumn, this.queryRange.endColumn);
    if (query && this.#currentSuggestion.text.startsWith(query + key)) {
      this.queryRange.endColumn += 1;
      return this.acceptAutoComplete();
    }
    return false;
  }
  onInput(ev) {
    const event = ev;
    let text = this.text();
    const currentEntry = event.data;
    if (event.inputType === "insertFromPaste" && text.includes("\n")) {
      text = Platform14.StringUtilities.stripLineBreaks(text);
      this.setText(text);
    }
    const caretPosition = this.getCaretPosition();
    if (currentEntry === ")" && caretPosition >= 0 && this.leftParenthesesIndices.length > 0) {
      const nextCharAtCaret = text[caretPosition];
      if (nextCharAtCaret === ")" && this.tryMatchingLeftParenthesis(caretPosition)) {
        text = text.substring(0, caretPosition) + text.substring(caretPosition + 1);
        this.setText(text);
        return;
      }
    }
    if (currentEntry && !this.acceptSuggestionOnStopCharacters(currentEntry)) {
      const hasCommonPrefix = text.startsWith(this.previousText) || this.previousText.startsWith(text);
      if (this.queryRange && hasCommonPrefix) {
        this.queryRange.endColumn += text.length - this.previousText.length;
      }
    }
    this.refreshGhostText();
    this.previousText = text;
    this.dispatchEventToListeners("TextChanged" /* TEXT_CHANGED */);
    this.autoCompleteSoon();
  }
  #getOffsetInElement(container, offset) {
    const textLength = this.text().length;
    const beforeRange = document.createRange();
    beforeRange.setStart(this.element(), 0);
    beforeRange.setEnd(container, offset);
    return Platform14.NumberUtilities.clamp(beforeRange.toString().length, 0, textLength);
  }
  #saveSelection() {
    if (!this.#element || !this.element().isConnected || !this.element().hasFocus()) {
      return;
    }
    const selection = this.element().getComponentSelection();
    if (!selection || selection.rangeCount === 0 || !selection.anchorNode || !selection.focusNode) {
      return;
    }
    if (!selection.anchorNode.isSelfOrDescendant(this.element()) || !selection.focusNode.isSelfOrDescendant(this.element())) {
      return;
    }
    const anchorColumn = this.#getOffsetInElement(selection.anchorNode, selection.anchorOffset);
    const focusColumn = this.#getOffsetInElement(selection.focusNode, selection.focusOffset);
    this.#savedSelection = {
      anchorColumn,
      focusColumn
    };
  }
  acceptAutoComplete() {
    let result = false;
    if (this.isSuggestBoxVisible() && this.suggestBox) {
      result = this.suggestBox.acceptSuggestion();
    }
    if (!result) {
      result = this.#acceptSuggestion();
    }
    if (this.usesSuggestionBuilder && result) {
      this.autoCompleteSoon();
    }
    return result;
  }
  clearAutocomplete() {
    const beforeText = this.textWithCurrentSuggestion();
    if (this.isSuggestBoxVisible() && this.suggestBox) {
      this.suggestBox.hide();
    }
    this.clearAutocompleteTimeout();
    this.queryRange = null;
    this.refreshGhostText();
    if (beforeText !== this.textWithCurrentSuggestion()) {
      this.dispatchEventToListeners("TextChanged" /* TEXT_CHANGED */);
    }
    this.#currentSuggestion = null;
  }
  #onFocusIn() {
    if (this.#boundSaveSelection) {
      this.element().ownerDocument.addEventListener("selectionchange", this.#boundSaveSelection, false);
    }
  }
  onBlur() {
    if (this.#boundSaveSelection) {
      this.element().ownerDocument.removeEventListener("selectionchange", this.#boundSaveSelection, false);
    }
    this.clearAutocomplete();
  }
  refreshGhostText() {
    if (this.#currentSuggestion?.hideGhostText) {
      this.ghostTextElement.remove();
      return;
    }
    if (this.queryRange && this.#currentSuggestion && this.isCaretAtEndOfPrompt() && this.#currentSuggestion.text.startsWith(this.text().substring(this.queryRange.startColumn))) {
      this.ghostTextElement.textContent = this.#currentSuggestion.text.substring(this.queryRange.endColumn - this.queryRange.startColumn);
      this.element().appendChild(this.ghostTextElement);
    } else {
      this.ghostTextElement.remove();
    }
  }
  clearAutocompleteTimeout() {
    if (this.completeTimeout) {
      clearTimeout(this.completeTimeout);
      delete this.completeTimeout;
    }
    this.completionRequestId++;
  }
  autoCompleteSoon(force) {
    const immediately = this.isSuggestBoxVisible() || force;
    if (!this.completeTimeout) {
      this.completeTimeout = window.setTimeout(this.complete.bind(this, force), immediately ? 0 : this.autocompletionTimeout);
    }
  }
  async complete(force) {
    this.clearAutocompleteTimeout();
    if (!this.loadCompletions || !this.element().isConnected) {
      return;
    }
    const selection = this.element().getComponentSelection();
    if (!selection || selection.rangeCount === 0) {
      return;
    }
    const selectionRange = selection.getRangeAt(0);
    let shouldExit;
    if (!force && !this.isCaretAtEndOfPrompt() && !this.isSuggestBoxVisible()) {
      shouldExit = true;
    } else if (!selection.isCollapsed) {
      shouldExit = true;
    }
    if (shouldExit) {
      this.clearAutocomplete();
      return;
    }
    const wordQueryRange = rangeOfWord(
      selectionRange.startContainer,
      selectionRange.startOffset,
      this.completionStopCharacters,
      this.element(),
      "backward"
    );
    const expressionRange = wordQueryRange.cloneRange();
    expressionRange.collapse(true);
    expressionRange.setStartBefore(this.element());
    const completionRequestId = ++this.completionRequestId;
    const completions = await this.loadCompletions.call(null, expressionRange.toString(), wordQueryRange.toString(), Boolean(force));
    this.completionsReady(completionRequestId, selection, wordQueryRange, Boolean(force), completions);
  }
  disableDefaultSuggestionForEmptyInput() {
    this.#disableDefaultSuggestionForEmptyInput = true;
  }
  boxForAnchorAtStart(selection, textRange) {
    const rangeCopy = selection.getRangeAt(0).cloneRange();
    const anchorElement = document.createElement("span");
    anchorElement.textContent = "\u200B";
    textRange.insertNode(anchorElement);
    const box = anchorElement.boxInWindow(window);
    anchorElement.remove();
    selection.removeAllRanges();
    selection.addRange(rangeCopy);
    return box;
  }
  additionalCompletions(_query) {
    return [];
  }
  completionsReady(completionRequestId, selection, originalWordQueryRange, force, completions) {
    if (this.completionRequestId !== completionRequestId) {
      return;
    }
    const query = originalWordQueryRange.toString();
    const store = /* @__PURE__ */ new Set();
    completions = completions.filter((item8) => !store.has(item8.text) && Boolean(store.add(item8.text)));
    if (query || force) {
      if (query) {
        completions = completions.concat(this.additionalCompletions(query));
      } else {
        completions = this.additionalCompletions(query).concat(completions);
      }
    }
    if (!completions.length) {
      this.clearAutocomplete();
      return;
    }
    const selectionRange = selection.getRangeAt(0);
    const fullWordRange = document.createRange();
    fullWordRange.setStart(originalWordQueryRange.startContainer, originalWordQueryRange.startOffset);
    fullWordRange.setEnd(selectionRange.endContainer, selectionRange.endOffset);
    if (query + selectionRange.toString() !== fullWordRange.toString()) {
      return;
    }
    const beforeRange = document.createRange();
    beforeRange.setStart(this.element(), 0);
    beforeRange.setEnd(fullWordRange.startContainer, fullWordRange.startOffset);
    this.queryRange = new TextUtils.TextRange.TextRange(
      0,
      beforeRange.toString().length,
      0,
      beforeRange.toString().length + fullWordRange.toString().length
    );
    const shouldSelect = !this.#disableDefaultSuggestionForEmptyInput || Boolean(this.text());
    if (this.suggestBox) {
      this.suggestBox.updateSuggestions(
        this.boxForAnchorAtStart(selection, fullWordRange),
        completions,
        shouldSelect,
        !this.isCaretAtEndOfPrompt(),
        this.text()
      );
    }
  }
  applySuggestion(suggestion, isIntermediateSuggestion) {
    this.#currentSuggestion = suggestion;
    this.refreshGhostText();
    if (isIntermediateSuggestion) {
      this.dispatchEventToListeners("TextChanged" /* TEXT_CHANGED */);
    }
  }
  acceptSuggestion() {
    this.#acceptSuggestion();
  }
  #acceptSuggestion() {
    if (!this.queryRange) {
      return false;
    }
    const suggestionLength = this.#currentSuggestion ? this.#currentSuggestion.text.length : 0;
    const selectionRange = this.#currentSuggestion ? this.#currentSuggestion.selectionRange : null;
    const endColumn = selectionRange ? selectionRange.endColumn : suggestionLength;
    const startColumn = selectionRange ? selectionRange.startColumn : suggestionLength;
    this.element().textContent = this.textWithCurrentSuggestion();
    this.setDOMSelection(this.queryRange.startColumn + startColumn, this.queryRange.startColumn + endColumn);
    this.updateLeftParenthesesIndices();
    this.clearAutocomplete();
    this.dispatchEventToListeners("TextChanged" /* TEXT_CHANGED */);
    return true;
  }
  ownerElement() {
    return this.element();
  }
  setDOMSelection(startColumn, endColumn) {
    this.element().normalize();
    const node = this.element().childNodes[0];
    if (!node || node === this.ghostTextElement || node.nodeType !== Node.TEXT_NODE) {
      this.#savedSelection = { anchorColumn: 0, focusColumn: 0 };
      this.element().getComponentSelection()?.setBaseAndExtent(this.element(), 0, this.element(), 0);
      return;
    }
    const length = node.length;
    const anchorOffset = Platform14.NumberUtilities.clamp(startColumn, 0, length);
    const focusOffset = Platform14.NumberUtilities.clamp(endColumn, 0, length);
    this.#savedSelection = { anchorColumn: anchorOffset, focusColumn: focusOffset };
    this.element().getComponentSelection()?.setBaseAndExtent(node, anchorOffset, node, focusOffset);
  }
  isSuggestBoxVisible() {
    return this.suggestBox?.visible() ?? false;
  }
  isCaretAtEndOfPrompt() {
    const selection = this.element().getComponentSelection();
    if (!selection || selection.rangeCount === 0 || !selection.isCollapsed) {
      return false;
    }
    const selectionRange = selection.getRangeAt(0);
    let node = selectionRange.startContainer;
    if (!node.isSelfOrDescendant(this.element())) {
      return false;
    }
    if (this.ghostTextElement.isAncestor(node)) {
      return true;
    }
    if (node.nodeType === Node.TEXT_NODE && selectionRange.startOffset < (node.nodeValue || "").length) {
      return false;
    }
    let foundNextText = false;
    while (node) {
      if (node.nodeType === Node.TEXT_NODE && node.nodeValue?.length) {
        if (foundNextText && !this.ghostTextElement.isAncestor(node)) {
          return false;
        }
        foundNextText = true;
      }
      node = node.traverseNextNode(this.#element);
    }
    return true;
  }
  moveCaretToEndOfPrompt() {
    const selection = this.element().getComponentSelection();
    const selectionRange = document.createRange();
    let container = this.element();
    while (container.lastChild) {
      container = container.lastChild;
    }
    let offset = 0;
    if (container.nodeType === Node.TEXT_NODE) {
      const textNode = container;
      offset = (textNode.textContent || "").length;
    }
    const textLength = this.text().length;
    this.#savedSelection = { anchorColumn: textLength, focusColumn: textLength };
    selectionRange.setStart(container, offset);
    selectionRange.setEnd(container, offset);
    if (selection) {
      selection.removeAllRanges();
      selection.addRange(selectionRange);
    }
  }
  /**
   * -1 if no caret can be found in text prompt
   */
  getCaretPosition() {
    if (!this.element().hasFocus()) {
      return -1;
    }
    const selection = this.element().getComponentSelection();
    if (!selection || selection.rangeCount === 0 || !selection.isCollapsed) {
      return -1;
    }
    const selectionRange = selection.getRangeAt(0);
    if (selectionRange.startOffset !== selectionRange.endOffset) {
      return -1;
    }
    return selectionRange.startOffset;
  }
  tabKeyPressed(_event) {
    return this.acceptAutoComplete();
  }
  /**
   * Try matching the most recent open parenthesis with the given right
   * parenthesis, and closes the matched left parenthesis if found.
   * Return the result of the matching.
   */
  tryMatchingLeftParenthesis(rightParenthesisIndex) {
    const leftParenthesesIndices = this.leftParenthesesIndices;
    if (leftParenthesesIndices.length === 0 || rightParenthesisIndex < 0) {
      return false;
    }
    for (let i = leftParenthesesIndices.length - 1; i >= 0; --i) {
      if (leftParenthesesIndices[i] < rightParenthesisIndex) {
        leftParenthesesIndices.splice(i, 1);
        return true;
      }
    }
    return false;
  }
  updateLeftParenthesesIndices() {
    const text = this.text();
    const leftParenthesesIndices = this.leftParenthesesIndices = [];
    for (let i = 0; i < text.length; ++i) {
      if (text[i] === "(") {
        leftParenthesesIndices.push(i);
      }
    }
  }
  suggestBoxForTest() {
    return this.suggestBox;
  }
  currentSuggestion() {
    return this.#currentSuggestion;
  }
};
var DefaultAutocompletionTimeout = 250;
var Events9 = /* @__PURE__ */ ((Events12) => {
  Events12["TEXT_CHANGED"] = "TextChanged";
  return Events12;
})(Events9 || {});

// gen/front_end/ui/legacy/toolbar.css.js
var toolbar_css_default = `/*
 * Copyright 2025 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  padding: 0 var(--sys-size-2);
  position: relative;
  white-space: nowrap;
  overflow: hidden;
  display: flex;
  flex: none;
  align-items: center;
  z-index: 0;

  /* 28px outer toolbar track (--sys-size-12) minus 2px vertical border/inset allowance (--sys-size-2). */
  --toolbar-height: calc(var(--sys-size-12) - var(--sys-size-2));
}

:host([floating]) {
  flex-direction: column;
  inset: 0;
  background-color: var(--sys-color-cdt-base-container);
  border: var(--sys-size-1) solid var(--sys-color-divider);
  margin-top: calc(-1 * var(--sys-size-1));
  width: var(--sys-size-12);
}

:host([hidden]) {
  display: none;
}

:host([wrappable]) {
  flex-wrap: wrap;
  overflow: visible;
}

slot {
  height: var(--toolbar-height);
}

devtools-toolbar-input {
  display: flex;
}

/*# sourceURL=${import.meta.resolve("./toolbar.css")} */`;

// ../../front_end/ui/legacy/Toolbar.ts
var UIStrings12 = {
  /**
   * @description Announcement text for screen readers when a toolbar toggle button is pressed.
   */
  pressed: "pressed",
  /**
   * @description Announcement text for screen readers when a toolbar toggle button is not pressed.
   */
  notPressed: "not pressed",
  /**
   * @description Tooltip text and accessible label for the clear input button in a toolbar input.
   */
  clearInput: "Clear",
  /**
   * @description Placeholder text for a filter input in a toolbar.
   */
  filter: "Filter",
  /**
   * @description Tooltip text and accessible label for the regular expression toggle button in a filter toolbar.
   */
  useRegularExpression: "Use regular expression"
};
var str_12 = i18n23.i18n.registerUIStrings("ui/legacy/Toolbar.ts", UIStrings12);
var i18nString12 = i18n23.i18n.getLocalizedString.bind(void 0, str_12);
var Toolbar = class _Toolbar extends HTMLElement {
  #shadowRoot = this.attachShadow({ mode: "open" });
  items = [];
  enabled = true;
  constructor() {
    super();
    this.#shadowRoot.createChild("style").textContent = toolbar_css_default;
    this.#shadowRoot.createChild("slot");
  }
  onItemsChange(mutationList) {
    for (const mutation of mutationList) {
      for (const element of mutation.removedNodes) {
        if (!(element instanceof HTMLElement)) {
          continue;
        }
        for (const item8 of this.items) {
          if (item8.element === element) {
            this.items.splice(this.items.indexOf(item8), 1);
            break;
          }
        }
      }
      for (const element of mutation.addedNodes) {
        if (!(element instanceof HTMLElement)) {
          continue;
        }
        if (this.items.some((item9) => item9.element === element)) {
          continue;
        }
        let item8;
        if (element instanceof Buttons6.Button.Button) {
          item8 = new ToolbarButton("", void 0, void 0, void 0, element);
        } else if (element instanceof ToolbarInputElement) {
          item8 = element.item;
        } else if (element instanceof HTMLSelectElement) {
          item8 = new ToolbarComboBox(null, element.title, void 0, void 0, element);
        } else {
          item8 = new ToolbarItem(element);
        }
        if (item8) {
          this.appendToolbarItem(item8);
        }
      }
    }
  }
  connectedCallback() {
    if (!this.hasAttribute("role")) {
      this.setAttribute("role", "toolbar");
    }
  }
  /**
   * Returns whether this toolbar is floating.
   *
   * @returns `true` if the `"floating"` attribute is present on this toolbar,
   *         otherwise `false`.
   */
  get floating() {
    return this.hasAttribute("floating");
  }
  /**
   * Changes the value of the `"floating"` attribute on this toolbar.
   *
   * @param floating `true` to make the toolbar floating.
   */
  set floating(floating) {
    this.toggleAttribute("floating", floating);
  }
  /**
   * Returns whether this toolbar is wrappable.
   *
   * @returns `true` if the `"wrappable"` attribute is present on this toolbar,
   *         otherwise `false`.
   */
  get wrappable() {
    return this.hasAttribute("wrappable");
  }
  /**
   * Changes the value of the `"wrappable"` attribute on this toolbar.
   *
   * @param wrappable `true` to make the toolbar items wrap to a new row and
   *                  have the toolbar height adjust.
   */
  set wrappable(wrappable) {
    this.toggleAttribute("wrappable", wrappable);
  }
  static createActionButton(actionOrActionId, options) {
    const action6 = typeof actionOrActionId === "string" ? ActionRegistry.instance().getAction(actionOrActionId) : actionOrActionId;
    const button = action6.toggleable() ? makeToggle() : makeButton();
    if (options?.label) {
      button.setText(options.label() || action6.title());
    }
    const handler = () => {
      void action6.execute();
    };
    button.addEventListener(ToolbarButton.Events.CLICK, handler, action6);
    action6.addEventListener("Enabled" /* ENABLED */, enabledChanged);
    button.setEnabled(action6.enabled());
    return button;
    function makeButton() {
      const button2 = new ToolbarButton(action6.title(), action6.icon(), void 0, action6.id());
      const tooltip = options?.tooltip ? options.tooltip() : action6.title();
      if (tooltip) {
        Tooltip.installWithActionBinding(button2.element, tooltip, action6.id());
      }
      return button2;
    }
    function makeToggle() {
      const toggleButton = new ToolbarToggle(action6.title(), action6.icon(), action6.toggledIcon(), action6.id());
      if (action6.toggleWithRedColor()) {
        toggleButton.enableToggleWithRedColor();
      }
      action6.addEventListener("Toggled" /* TOGGLED */, toggled);
      toggled();
      return toggleButton;
      function toggled() {
        toggleButton.setToggled(action6.toggled());
        if (action6.title()) {
          toggleButton.setTitle(action6.title());
        }
        const tooltip = options?.tooltip ? options.tooltip() : action6.title();
        if (tooltip) {
          Tooltip.installWithActionBinding(toggleButton.element, tooltip, action6.id());
        }
      }
    }
    function enabledChanged(event) {
      button.setEnabled(event.data);
    }
  }
  empty() {
    return !this.items.length;
  }
  setEnabled(enabled) {
    this.enabled = enabled;
    for (const item8 of this.items) {
      item8.applyEnabledState(this.enabled && item8.enabled);
    }
  }
  appendToolbarItem(item8) {
    this.items.push(item8);
    item8.toolbar = this;
    if (!this.enabled) {
      item8.applyEnabledState(false);
    }
    if (item8.element.parentElement !== this) {
      const widget2 = Widget.get(item8.element);
      if (widget2) {
        widget2.show(this);
      } else {
        this.appendChild(item8.element);
      }
    }
    this.hideSeparatorDupes();
  }
  hasItem(item8) {
    return this.items.includes(item8);
  }
  prependToolbarItem(item8) {
    this.items.unshift(item8);
    item8.toolbar = this;
    if (!this.enabled) {
      item8.applyEnabledState(false);
    }
    if (item8.element.parentElement !== this) {
      const widget2 = Widget.get(item8.element);
      if (widget2) {
        widget2.show(this, this.firstChild);
      } else {
        this.prepend(item8.element);
      }
    }
    this.hideSeparatorDupes();
  }
  appendSeparator() {
    this.appendToolbarItem(new ToolbarSeparator());
  }
  appendSpacer() {
    this.appendToolbarItem(new ToolbarSeparator(true));
  }
  appendText(text) {
    this.appendToolbarItem(new ToolbarText(text));
  }
  removeToolbarItem(itemToRemove) {
    const updatedItems = [];
    for (const item8 of this.items) {
      if (item8 === itemToRemove) {
        const widget2 = Widget.get(item8.element);
        if (widget2) {
          widget2.detach();
        } else {
          item8.element.remove();
        }
      } else {
        updatedItems.push(item8);
      }
    }
    this.items = updatedItems;
  }
  removeToolbarItems() {
    for (const item8 of this.items) {
      item8.toolbar = null;
      const widget2 = Widget.get(item8.element);
      if (widget2) {
        widget2.detach();
      } else {
        item8.element.remove();
      }
    }
    this.items = [];
    render11(nothing8, this);
  }
  hideSeparatorDupes() {
    if (!this.items.length) {
      return;
    }
    let previousIsSeparator = false;
    let lastSeparator;
    let nonSeparatorVisible = false;
    for (let i = 0; i < this.items.length; ++i) {
      if (this.items[i] instanceof ToolbarSeparator) {
        this.items[i].setVisible(!previousIsSeparator);
        previousIsSeparator = true;
        lastSeparator = this.items[i];
        continue;
      }
      if (this.items[i].visible()) {
        previousIsSeparator = false;
        lastSeparator = null;
        nonSeparatorVisible = true;
      }
    }
    if (lastSeparator && lastSeparator !== this.items[this.items.length - 1]) {
      lastSeparator.setVisible(false);
    }
    this.classList.toggle(
      "hidden",
      lastSeparator !== null && lastSeparator !== void 0 && lastSeparator.visible() && !nonSeparatorVisible
    );
  }
  async appendItemsAtLocation(location) {
    const extensions = getRegisteredToolbarItems();
    extensions.sort((extension1, extension2) => {
      const order1 = extension1.order || 0;
      const order2 = extension2.order || 0;
      return order1 - order2;
    });
    const filtered = extensions.filter((e) => e.location === location);
    const items = await Promise.all(filtered.map((extension) => {
      const { separator, actionId, label, tooltip, loadItem } = extension;
      if (separator) {
        return new ToolbarSeparator();
      }
      if (actionId) {
        return _Toolbar.createActionButton(actionId, { label, tooltip });
      }
      if (!loadItem) {
        throw new Error("Could not load a toolbar item registration with no loadItem function");
      }
      return loadItem().then((p) => p.item());
    }));
    for (const item8 of items) {
      if (item8) {
        this.appendToolbarItem(item8);
      }
    }
  }
};
customElements.define("devtools-toolbar", Toolbar);
var ToolbarItem = class extends Common14.ObjectWrapper.ObjectWrapper {
  element;
  #visible;
  enabled;
  toolbar;
  title;
  constructor(element) {
    super();
    this.element = element;
    this.#visible = true;
    this.enabled = true;
    this.toolbar = null;
  }
  setTitle(title, actionId = void 0) {
    if (this.title === title) {
      return;
    }
    this.title = title;
    setLabel(this.element, title);
    if (actionId === void 0) {
      Tooltip.install(this.element, title);
    } else {
      Tooltip.installWithActionBinding(this.element, title, actionId);
    }
  }
  setEnabled(value) {
    if (this.enabled === value) {
      return;
    }
    this.enabled = value;
    this.applyEnabledState(this.enabled && (!this.toolbar || this.toolbar.enabled));
  }
  applyEnabledState(enabled) {
    this.element.disabled = !enabled;
  }
  visible() {
    return this.#visible;
  }
  setVisible(x) {
    this.element.classList.toggle("hidden", !x);
    if (this.#visible === x) {
      return;
    }
    this.#visible = x;
    if (this.toolbar && !(this instanceof ToolbarSeparator)) {
      this.toolbar.hideSeparatorDupes();
    }
  }
  setMaxWidth(width) {
    this.element.style.maxWidth = width + "px";
  }
  setMinWidth(width) {
    this.element.style.minWidth = width + "px";
  }
};
var ToolbarText = class extends ToolbarItem {
  constructor(text = "") {
    const element = document.createElement("div");
    element.classList.add("toolbar-text");
    super(element);
    this.setText(text);
  }
  text() {
    return this.element.textContent;
  }
  setText(text) {
    this.element.textContent = text;
  }
};
var ToolbarButton = class _ToolbarButton extends ToolbarItem {
  button;
  text;
  adorner;
  constructor(title, glyph, text, jslogContext, button) {
    if (!button) {
      button = new Buttons6.Button.Button();
      if (glyph && !text) {
        button.data = { variant: Buttons6.Button.Variant.ICON, iconName: glyph };
      } else {
        button.variant = Buttons6.Button.Variant.TEXT;
        button.reducedFocusRing = true;
        if (glyph) {
          button.iconName = glyph;
        }
      }
    }
    super(button);
    this.button = button;
    button.classList.add("toolbar-button");
    this.element.addEventListener("click", this.clicked.bind(this), false);
    button.textContent = text || "";
    this.setTitle(title);
    if (jslogContext) {
      button.jslogContext = jslogContext;
    }
  }
  focus() {
    this.element.focus();
  }
  checked(checked) {
    this.button.checked = checked;
  }
  toggleOnClick(toggleOnClick) {
    this.button.toggleOnClick = toggleOnClick;
  }
  isToggled() {
    return this.button.toggled;
  }
  toggled(toggled) {
    this.button.toggled = toggled;
  }
  setToggleType(type) {
    this.button.toggleType = type;
  }
  setLongClickable(longClickable) {
    this.button.longClickable = longClickable;
  }
  setSize(size) {
    this.button.size = size;
  }
  setReducedFocusRing() {
    this.button.reducedFocusRing = true;
  }
  setText(text) {
    if (this.text === text) {
      return;
    }
    this.button.textContent = text;
    this.button.variant = Buttons6.Button.Variant.TEXT;
    this.button.reducedFocusRing = true;
    this.text = text;
  }
  setAdorner(adorner) {
    if (this.adorner) {
      this.adorner.replaceWith(adorner);
    } else {
      this.element.prepend(adorner);
    }
    this.adorner = adorner;
  }
  setGlyph(iconName) {
    this.button.iconName = iconName;
  }
  setToggledIcon(toggledIconName) {
    this.button.variant = Buttons6.Button.Variant.ICON_TOGGLE;
    this.button.toggledIconName = toggledIconName;
  }
  setBackgroundImage(iconURL) {
    this.element.style.backgroundImage = "url(" + iconURL + ")";
  }
  setSecondary() {
    this.element.classList.add("toolbar-button-secondary");
  }
  setDarkText() {
    this.element.classList.add("dark-text");
  }
  clicked(event) {
    if (!this.enabled) {
      return;
    }
    this.dispatchEventToListeners(_ToolbarButton.Events.CLICK, event);
    event.consume();
  }
};
((ToolbarButton2) => {
  let Events12;
  ((Events13) => {
    Events13["CLICK"] = "Click";
  })(Events12 = ToolbarButton2.Events || (ToolbarButton2.Events = {}));
})(ToolbarButton || (ToolbarButton = {}));
var ToolbarInput = class _ToolbarInput extends ToolbarItem {
  prompt;
  proxyElement;
  constructor(placeholder, accessiblePlaceholder, growFactor, shrinkFactor, tooltip, completions, dynamicCompletions, jslogContext, element) {
    if (!element) {
      element = document.createElement("div");
    }
    element.classList.add("toolbar-input");
    super(element);
    const internalPromptElement = this.element.createChild("div", "toolbar-input-prompt");
    setLabel(internalPromptElement, accessiblePlaceholder || placeholder);
    internalPromptElement.addEventListener("focus", () => this.element.classList.add("focused"));
    internalPromptElement.addEventListener("blur", () => this.element.classList.remove("focused"));
    this.prompt = new TextPrompt();
    this.prompt.jslogContext = jslogContext;
    this.proxyElement = this.prompt.attach(internalPromptElement);
    this.proxyElement.classList.add("toolbar-prompt-proxy");
    this.proxyElement.addEventListener("keydown", (event) => this.onKeydownCallback(event));
    if (completions) {
      this.prompt.initialize(
        completions,
        " ",
        dynamicCompletions
      );
    }
    if (tooltip) {
      this.prompt.setTitle(tooltip);
    }
    this.prompt.setPlaceholder(placeholder, accessiblePlaceholder);
    this.prompt.addEventListener("TextChanged" /* TEXT_CHANGED */, this.onChangeCallback.bind(this));
    if (growFactor) {
      this.element.style.flexGrow = String(growFactor);
    }
    if (shrinkFactor) {
      this.element.style.flexShrink = String(shrinkFactor);
    }
    const clearButtonText = i18nString12(UIStrings12.clearInput);
    const clearButton = new Buttons6.Button.Button();
    clearButton.data = {
      variant: Buttons6.Button.Variant.ICON,
      iconName: "cross-circle-filled",
      size: Buttons6.Button.Size.SMALL,
      title: clearButtonText
    };
    clearButton.className = "toolbar-input-clear-button";
    clearButton.setAttribute("jslog", `${VisualLogging14.action("clear").track({ click: true }).parent("mapped")}`);
    VisualLogging14.setMappedParent(clearButton, internalPromptElement);
    clearButton.variant = Buttons6.Button.Variant.ICON;
    clearButton.size = Buttons6.Button.Size.SMALL;
    clearButton.iconName = "cross-circle-filled";
    clearButton.title = clearButtonText;
    clearButton.ariaLabel = clearButtonText;
    clearButton.tabIndex = -1;
    clearButton.addEventListener("click", () => {
      this.setValue("", true);
      this.prompt.focus();
    });
    this.element.appendChild(clearButton);
    this.updateEmptyStyles();
  }
  insertTrailingElement(element) {
    this.element.appendChild(element);
  }
  applyEnabledState(enabled) {
    if (enabled) {
      this.element.classList.remove("disabled");
    } else {
      this.element.classList.add("disabled");
    }
    this.prompt.setEnabled(enabled);
  }
  setValue(value, notify) {
    this.prompt.setText(value);
    if (notify) {
      this.onChangeCallback();
    }
    this.updateEmptyStyles();
  }
  value() {
    return this.prompt.textWithCurrentSuggestion();
  }
  valueWithoutSuggestion() {
    return this.prompt.text();
  }
  clearAutocomplete() {
    this.prompt.clearAutocomplete();
  }
  focus() {
    this.prompt.focus();
  }
  onKeydownCallback(event) {
    if (event.key === "Enter" && this.prompt.text()) {
      this.dispatchEventToListeners(_ToolbarInput.Event.ENTER_PRESSED, this.prompt.text());
    }
    if (!Platform15.KeyboardUtilities.isEscKey(event) || !this.prompt.text()) {
      return;
    }
    this.setValue("", true);
    event.consume(true);
  }
  onChangeCallback() {
    this.updateEmptyStyles();
    this.dispatchEventToListeners(_ToolbarInput.Event.TEXT_CHANGED, this.prompt.text());
  }
  updateEmptyStyles() {
    this.element.classList.toggle("toolbar-input-empty", !this.prompt.text());
  }
};
var ToolbarFilter = class extends ToolbarInput {
  #regexButton;
  constructor(filterBy, growFactor, shrinkFactor, tooltip, completions, dynamicCompletions, jslogContext, element, showRegexToggle, onRegexToggle) {
    const filterPlaceholder = filterBy ? filterBy : i18nString12(UIStrings12.filter);
    super(
      filterPlaceholder,
      filterPlaceholder,
      growFactor,
      shrinkFactor,
      tooltip,
      completions,
      dynamicCompletions,
      jslogContext || "filter",
      element
    );
    const filterIcon = createIcon5("filter");
    this.element.prepend(filterIcon);
    this.element.classList.add("toolbar-filter");
    if (showRegexToggle) {
      const regexIconName = "regular-expression";
      const regexButton = new Buttons6.Button.Button();
      regexButton.data = {
        variant: Buttons6.Button.Variant.ICON_TOGGLE,
        size: Buttons6.Button.Size.SMALL,
        iconName: regexIconName,
        toggledIconName: regexIconName,
        toggleType: Buttons6.Button.ToggleType.PRIMARY,
        toggled: false,
        checked: false,
        title: i18nString12(UIStrings12.useRegularExpression),
        jslogContext: regexIconName
      };
      regexButton.style.setProperty("--dot-toggle-top", "calc(100% - var(--sys-size-3) - var(--sys-size-1))");
      regexButton.style.setProperty("--dot-toggle-left", "calc(100% - var(--sys-size-3) - var(--sys-size-1))");
      setLabel(regexButton, i18nString12(UIStrings12.useRegularExpression));
      regexButton.addEventListener("click", () => {
        regexButton.checked = regexButton.toggled;
        onRegexToggle?.(regexButton.toggled);
      });
      this.insertTrailingElement(regexButton);
      this.#regexButton = regexButton;
    }
  }
  setRegexToggled(toggled) {
    if (!this.#regexButton || this.#regexButton.toggled === toggled) {
      return;
    }
    this.#regexButton.toggled = toggled;
    this.#regexButton.checked = toggled;
  }
};
var ToolbarInputElement = class extends HTMLElement {
  static observedAttributes = ["value", "disabled", "regex", "regex-toggled"];
  item;
  datalist = null;
  #value = void 0;
  #disabled = false;
  #regexToggled = false;
  connectedCallback() {
    if (this.item) {
      return;
    }
    const list = this.getAttribute("list");
    if (list) {
      this.datalist = this.getRootNode().querySelector(`datalist[id="${list}"]`);
    }
    const placeholder = this.getAttribute("placeholder") || "";
    const accessiblePlaceholder = this.getAttribute("aria-placeholder") ?? void 0;
    const tooltip = this.getAttribute("title") ?? void 0;
    const jslogContext = this.id ?? void 0;
    const isFilter = this.getAttribute("type") === "filter";
    if (isFilter) {
      this.item = new ToolbarFilter(
        placeholder,
        /* growFactor=*/
        void 0,
        /* shrinkFactor=*/
        void 0,
        tooltip,
        this.datalist ? this.#onAutocomplete.bind(this) : void 0,
        /* dynamicCompletions=*/
        void 0,
        jslogContext || "filter",
        this,
        this.hasAttribute("regex"),
        this.#onRegexToggle.bind(this)
      );
    } else {
      this.item = new ToolbarInput(
        placeholder,
        accessiblePlaceholder,
        /* growFactor=*/
        void 0,
        /* shrinkFactor=*/
        void 0,
        tooltip,
        this.datalist ? this.#onAutocomplete.bind(this) : void 0,
        /* dynamicCompletions=*/
        void 0,
        jslogContext,
        this
      );
    }
    if (this.#value) {
      this.item.setValue(this.#value);
    }
    if (this.#disabled) {
      this.item.setEnabled(false);
    }
    if (this.#regexToggled && this.item instanceof ToolbarFilter) {
      this.item.setRegexToggled(true);
    }
    this.item.addEventListener(ToolbarInput.Event.TEXT_CHANGED, (event) => {
      this.dispatchEvent(new CustomEvent("change", { detail: event.data }));
    });
    this.item.addEventListener(ToolbarInput.Event.ENTER_PRESSED, (event) => {
      this.dispatchEvent(new CustomEvent("submit", { detail: event.data }));
    });
  }
  focus() {
    this.item?.focus();
  }
  #onRegexToggle(toggled) {
    this.#regexToggled = toggled;
    this.dispatchEvent(new CustomEvent("regextoggle", { detail: toggled }));
  }
  async #onAutocomplete(expression, prefix, force) {
    if (!prefix && !force && expression || !this.datalist) {
      return [];
    }
    const options = this.datalist.options;
    return [...options].map((({ value }) => value)).filter((value) => value.startsWith(prefix)).map((text) => ({ text }));
  }
  attributeChangedCallback(name, _oldValue, newValue) {
    if (name === "value") {
      if (this.item && this.item.value() !== newValue) {
        this.item.setValue(newValue, true);
      } else {
        this.#value = newValue;
      }
    } else if (name === "disabled") {
      this.#disabled = typeof newValue === "string";
      if (this.item) {
        this.item.setEnabled(!this.#disabled);
      }
    } else if (name === "regex-toggled") {
      this.#regexToggled = typeof newValue === "string";
      if (this.item instanceof ToolbarFilter) {
        this.item.setRegexToggled(this.#regexToggled);
      }
    }
  }
  get value() {
    return this.item ? this.item.value() : this.#value ?? "";
  }
  set value(value) {
    this.setAttribute("value", value);
  }
  set disabled(disabled) {
    if (disabled) {
      this.setAttribute("disabled", "");
    } else {
      this.removeAttribute("disabled");
    }
  }
  get disabled() {
    return this.hasAttribute("disabled");
  }
};
customElements.define("devtools-toolbar-input", ToolbarInputElement);
((ToolbarInput2) => {
  let Event2;
  ((Event3) => {
    Event3["TEXT_CHANGED"] = "TextChanged";
    Event3["ENTER_PRESSED"] = "EnterPressed";
  })(Event2 = ToolbarInput2.Event || (ToolbarInput2.Event = {}));
})(ToolbarInput || (ToolbarInput = {}));
var ToolbarToggle = class extends ToolbarButton {
  toggledGlyph;
  constructor(title, glyph, toggledGlyph, jslogContext, toggleOnClick) {
    super(title, glyph, "");
    this.toggledGlyph = toggledGlyph ? toggledGlyph : glyph;
    this.setToggledIcon(this.toggledGlyph || "");
    this.setToggleType(Buttons6.Button.ToggleType.PRIMARY);
    this.toggled(false);
    if (jslogContext) {
      this.element.setAttribute("jslog", `${VisualLogging14.toggle().track({ click: true }).context(jslogContext)}`);
    }
    if (toggleOnClick !== void 0) {
      this.setToggleOnClick(toggleOnClick);
    }
  }
  setToggleOnClick(toggleOnClick) {
    this.toggleOnClick(toggleOnClick);
  }
  setToggled(toggled) {
    this.toggled(toggled);
  }
  setChecked(checked) {
    this.checked(checked);
  }
  enableToggleWithRedColor() {
    this.setToggleType(Buttons6.Button.ToggleType.RED);
  }
};
var ToolbarMenuButton = class extends ToolbarItem {
  textElement;
  text;
  iconName;
  adorner;
  contextMenuHandler;
  useSoftMenu;
  keepOpen;
  isIconDropdown;
  triggerTimeoutId;
  #triggerDelay = 200;
  constructor(contextMenuHandler, isIconDropdown, useSoftMenu, jslogContext, iconName, keepOpen) {
    let element;
    if (iconName) {
      element = new Buttons6.Button.Button();
      element.data = { variant: Buttons6.Button.Variant.ICON, iconName };
    } else {
      element = document.createElement("button");
    }
    element.classList.add("toolbar-button");
    super(element);
    this.element.addEventListener("click", this.clicked.bind(this), false);
    this.iconName = iconName;
    this.setTitle("");
    this.title = "";
    if (!isIconDropdown) {
      this.element.classList.add("toolbar-has-dropdown");
      const dropdownArrowIcon = createIcon5("triangle-down", "toolbar-dropdown-arrow");
      this.element.appendChild(dropdownArrowIcon);
    }
    if (jslogContext) {
      this.element.setAttribute("jslog", `${VisualLogging14.dropDown().track({ click: true }).context(jslogContext)}`);
    }
    this.element.addEventListener("mousedown", this.mouseDown.bind(this), false);
    this.contextMenuHandler = contextMenuHandler;
    this.useSoftMenu = Boolean(useSoftMenu);
    this.keepOpen = Boolean(keepOpen);
    this.isIconDropdown = Boolean(isIconDropdown);
    markAsMenuButton(this.element);
  }
  setText(text) {
    if (this.text === text || this.iconName) {
      return;
    }
    if (!this.textElement) {
      this.textElement = document.createElement("div");
      this.textElement.classList.add("toolbar-text", "hidden");
      const dropDownArrow = this.element.querySelector(".toolbar-dropdown-arrow");
      this.element.insertBefore(this.textElement, dropDownArrow);
    }
    this.textElement.textContent = text;
    this.textElement.classList.toggle("hidden", !text);
    this.text = text;
  }
  setAdorner(adorner) {
    if (this.iconName) {
      return;
    }
    if (!this.adorner) {
      this.adorner = adorner;
    } else {
      adorner.replaceWith(adorner);
      if (this.element.firstChild) {
        this.element.removeChild(this.element.firstChild);
      }
    }
    this.element.prepend(adorner);
  }
  setDarkText() {
    this.element.classList.add("dark-text");
  }
  turnShrinkable() {
    this.element.classList.add("toolbar-has-dropdown-shrinkable");
  }
  setTriggerDelay(x) {
    this.#triggerDelay = x;
  }
  mouseDown(event) {
    if (!this.enabled) {
      return;
    }
    if (event.buttons !== 1) {
      return;
    }
    if (!this.triggerTimeoutId) {
      this.triggerTimeoutId = window.setTimeout(this.trigger.bind(this, event), this.#triggerDelay);
    }
  }
  trigger(event) {
    delete this.triggerTimeoutId;
    const horizontalPosition = this.isIconDropdown ? this.element.getBoundingClientRect().right : this.element.getBoundingClientRect().left;
    const contextMenu = new ContextMenu(event, {
      useSoftMenu: this.useSoftMenu,
      keepOpen: this.keepOpen,
      x: horizontalPosition,
      y: this.element.getBoundingClientRect().top + this.element.offsetHeight,
      // Without adding a delay, pointer events will be un-ignored too early, and a single click causes
      // the context menu to be closed and immediately re-opened on Windows (https://crbug.com/339560549).
      onSoftMenuClosed: () => setTimeout(() => this.element.removeAttribute("aria-expanded"), 50)
    });
    this.contextMenuHandler(contextMenu);
    this.element.setAttribute("aria-expanded", "true");
    void contextMenu.show();
  }
  clicked(event) {
    if (this.triggerTimeoutId) {
      clearTimeout(this.triggerTimeoutId);
    }
    this.trigger(event);
  }
};
var ToolbarSettingToggle = class extends ToolbarToggle {
  defaultTitle;
  setting;
  willAnnounceState;
  constructor(setting, glyph, title, toggledGlyph, jslogContext) {
    super(title, glyph, toggledGlyph, jslogContext);
    this.defaultTitle = title;
    this.setting = setting;
    this.settingChanged();
    this.setting.addChangeListener(this.settingChanged, this);
    this.willAnnounceState = false;
  }
  settingChanged() {
    const toggled = this.setting.get();
    this.setToggled(toggled);
    const toggleAnnouncement = toggled ? i18nString12(UIStrings12.pressed) : i18nString12(UIStrings12.notPressed);
    if (this.willAnnounceState) {
      LiveAnnouncer.alert(toggleAnnouncement);
    }
    this.willAnnounceState = false;
    this.setTitle(this.defaultTitle);
  }
  clicked(event) {
    this.willAnnounceState = true;
    this.setting.set(this.isToggled());
    super.clicked(event);
  }
};
var ToolbarSeparator = class extends ToolbarItem {
  constructor(spacer) {
    const element = document.createElement("div");
    element.classList.add(spacer ? "toolbar-spacer" : "toolbar-divider");
    super(element);
  }
};
var ToolbarComboBox = class extends ToolbarItem {
  constructor(changeHandler, title, className, jslogContext, element) {
    if (!element) {
      element = document.createElement("select");
    }
    super(element);
    if (changeHandler) {
      this.element.addEventListener("change", changeHandler, false);
    }
    setLabel(this.element, title);
    super.setTitle(title);
    if (className) {
      this.element.classList.add(className);
    }
    if (jslogContext) {
      this.element.setAttribute("jslog", `${VisualLogging14.dropDown().track({ change: true }).context(jslogContext)}`);
    }
  }
  turnShrinkable() {
    this.element.classList.add("toolbar-has-dropdown-shrinkable");
  }
  size() {
    return this.element.childElementCount;
  }
  options() {
    return Array.prototype.slice.call(this.element.children, 0);
  }
  addOption(option) {
    this.element.appendChild(option);
  }
  createOption(label, value, jslogContext) {
    const option = this.element.createChild("option");
    option.text = label;
    if (typeof value !== "undefined") {
      option.value = value;
    }
    if (!jslogContext) {
      jslogContext = value ? Platform15.StringUtilities.toKebabCase(value) : void 0;
    }
    option.setAttribute("jslog", `${VisualLogging14.item(jslogContext).track({ click: true })}`);
    return option;
  }
  applyEnabledState(enabled) {
    super.applyEnabledState(enabled);
    this.element.disabled = !enabled;
  }
  removeOption(option) {
    this.element.removeChild(option);
  }
  removeOptions() {
    this.element.removeChildren();
  }
  selectedOption() {
    if (this.element.selectedIndex >= 0) {
      return this.element[this.element.selectedIndex];
    }
    return null;
  }
  select(option) {
    this.element.selectedIndex = Array.prototype.indexOf.call(this.element, option);
  }
  setSelectedIndex(index) {
    this.element.selectedIndex = index;
  }
  selectedIndex() {
    return this.element.selectedIndex;
  }
};
var ToolbarSettingComboBox = class extends ToolbarComboBox {
  #options;
  setting;
  muteSettingListener;
  constructor(options, setting, accessibleName) {
    super(null, accessibleName, void 0, setting.name);
    this.#options = options;
    this.setting = setting;
    this.element.addEventListener("change", this.onSelectValueChange.bind(this), false);
    this.setOptions(options);
    setting.addChangeListener(this.onDevToolsSettingChanged, this);
  }
  setOptions(options) {
    this.#options = options;
    this.element.removeChildren();
    for (let i = 0; i < options.length; ++i) {
      const dataOption = options[i];
      const option = this.createOption(dataOption.label, dataOption.value);
      this.element.appendChild(option);
      if (this.setting.get() === dataOption.value) {
        this.setSelectedIndex(i);
      }
    }
  }
  value() {
    return this.#options[this.selectedIndex()].value;
  }
  select(option) {
    const index = Array.prototype.indexOf.call(this.element, option);
    this.setSelectedIndex(index);
  }
  setSelectedIndex(index) {
    super.setSelectedIndex(index);
    const option = this.#options.at(index);
    if (option) {
      this.setTitle(option.label);
    }
  }
  /**
   * Note: wondering why there are two event listeners and what the difference is?
   * It is because this combo box <select> is backed by a Devtools setting and
   * at any time there could be multiple instances of these elements that are
   * backed by the same setting. So they have to listen to two things:
   * 1. When the setting is changed via a different method.
   * 2. When the value of the select is changed, triggering a change to the setting.
   */
  /**
   * Runs when the DevTools setting is changed
   */
  onDevToolsSettingChanged() {
    if (this.muteSettingListener) {
      return;
    }
    const value = this.setting.get();
    for (let i = 0; i < this.#options.length; ++i) {
      if (value === this.#options[i].value) {
        this.setSelectedIndex(i);
        break;
      }
    }
  }
  /**
   * Run when the user interacts with the <select> element.
   */
  onSelectValueChange(_event) {
    const option = this.#options[this.selectedIndex()];
    this.muteSettingListener = true;
    this.setting.set(option.value);
    this.muteSettingListener = false;
    this.setTitle(option.label);
  }
};
var ToolbarCheckbox = class extends ToolbarItem {
  #checkboxLabel;
  constructor(text, tooltip, listener, jslogContext) {
    const checkboxLabel = CheckboxLabel.create(text, void 0, void 0, jslogContext, void 0, tooltip);
    super(checkboxLabel);
    if (listener) {
      this.element.addEventListener("click", listener, false);
    }
    this.#checkboxLabel = checkboxLabel;
  }
  checked() {
    return this.element.checked;
  }
  setChecked(value) {
    this.element.checked = value;
  }
  applyEnabledState(enabled) {
    super.applyEnabledState(enabled);
    this.element.disabled = !enabled;
  }
  setIndeterminate(indeterminate) {
    this.element.indeterminate = indeterminate;
  }
  /**
   * Sets the user visible text shown alongside the checkbox.
   * If you want to update the title/aria-label, use setTitle.
   */
  setLabelText(content) {
    this.#checkboxLabel.setLabelText(content);
  }
};
var ToolbarSettingCheckbox = class extends ToolbarCheckbox {
  constructor(setting, tooltip, alternateTitle) {
    const uiDescriptor = SettingUIRegistration.SettingUIRegistration.maybeResolve(setting.descriptor());
    const title = alternateTitle ?? uiDescriptor?.title ?? "";
    super(title, tooltip, void 0, setting.name);
    bindCheckbox(this.element, setting);
  }
};
var registeredToolbarItems = [];
function registerToolbarItem(registration) {
  registeredToolbarItems.push(registration);
}
function getRegisteredToolbarItems() {
  return registeredToolbarItems.filter(
    (item8) => Root8.Runtime.Runtime.isDescriptorEnabled({ experiment: item8.experiment, condition: item8.condition })
  );
}
var ToolbarItemLocation = /* @__PURE__ */ ((ToolbarItemLocation2) => {
  ToolbarItemLocation2["MAIN_TOOLBAR_RIGHT"] = "main-toolbar-right";
  ToolbarItemLocation2["MAIN_TOOLBAR_LEFT"] = "main-toolbar-left";
  ToolbarItemLocation2["STYLES_SIDEBARPANE_TOOLBAR"] = "styles-sidebarpane-toolbar";
  return ToolbarItemLocation2;
})(ToolbarItemLocation || {});

// ../../front_end/ui/legacy/UIUtils.ts
import * as Common15 from "../../core/common/common.js";
import * as Host9 from "../../core/host/host.js";
import * as i18n25 from "../../core/i18n/i18n.js";
import * as Platform17 from "../../core/platform/platform.js";
import * as Buttons7 from "../components/buttons/buttons.js";
import * as Geometry5 from "../geometry/geometry.js";
import { Icon as Icon2 } from "../kit/kit.js";
import * as Lit4 from "../lit/lit.js";
import * as VisualLogging15 from "../visual_logging/visual_logging.js";

// gen/front_end/ui/legacy/checkboxTextLabel.css.js
var checkboxTextLabel_css_default = `/*
 * Copyright 2014 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  padding: 0;
  margin: 0;
  display: inline-flex;
  flex-shrink: 0;
  align-items: center !important; /* stylelint-disable-line declaration-no-important */
  overflow: hidden;
  white-space: nowrap;
}

input {
  height: var(--sys-size-6);
  width: var(--sys-size-6);
  flex-shrink: 0;
  accent-color: var(--sys-color-primary-bright);
  color: var(--sys-color-on-primary);
}

:host(:not(.small, .inside-datagrid)) input:not(.small) {
  margin: var(--sys-size-4);
}

:host(.inside-datagrid) input {
  margin: 0 var(--sys-size-3);
}

.devtools-checkbox-text {
  overflow: hidden;
  text-overflow: ellipsis;

  input:disabled ~ & {
    opacity: 38%;
  }
}

.devtools-checkbox-subtitle,
::slotted(.devtools-checkbox-subtitle) {
  color: var(--sys-color-token-subtle);
  white-space: break-spaces;
}

/*# sourceURL=${import.meta.resolve("./checkboxTextLabel.css")} */`;

// gen/front_end/ui/legacy/confirmDialog.css.js
var confirmDialog_css_default = `/*
 * Copyright 2017 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.widget {
  box-sizing: border-box;
  max-width: 400px;
  overflow: hidden;
}

.header {
  display: flex;
  margin: var(--sys-size-5) var(--sys-size-5) var(--sys-size-5) var(--sys-size-8);
  padding-top: var(--sys-size-3);
  font: var(--sys-typescale-body2-medium);
}

.message {
  font: var(--sys-typescale-body4-regular);
  white-space: pre;
  margin: 0 var(--sys-size-8);
}

/* Center-align text and added margin to the button class */
.button {
  text-align: center;
  margin: var(--sys-size-6) var(--sys-size-8) var(--sys-size-8) var(--sys-size-8);
  display: flex;
  flex-direction: row-reverse;
  gap: var(--sys-size-5);
}

/* Ensure the button has a minimum width */
.button button {
  min-width: 100px; /* Increased minimum width for better appearance */
}

.reason {
  color: var(--sys-color-error);
  margin-top: 10px; /* Added top margin for better spacing */
}

/* Added white-space property to handle text overflow */
.message span {
  white-space: normal;
  overflow-wrap: break-word; /* Allow long words to break and wrap to the next line */
  max-width: 100%;
  display: inline-block;
  overflow: hidden;
  text-overflow: ellipsis;
}

/*# sourceURL=${import.meta.resolve("./confirmDialog.css")} */`;

// gen/front_end/ui/legacy/inspectorCommon.css.js
var inspectorCommon_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

* {
  box-sizing: border-box;
  /* This is required for correct sizing of flex items because we rely
     * on an old version of the flexbox spec. */

  min-width: 0;
  min-height: 0;
}

:root {
  height: 100%;
  overflow: hidden;
  interpolate-size: allow-keywords;
}

body {
  height: 100%;
  width: 100%;
  position: relative;
  overflow: hidden;
  margin: 0;
  cursor: default;
  font-family: var(--default-font-family);
  font-size: var(--sys-typescale-body4-size);
  tab-size: 4;
  user-select: none;
  color: var(--sys-color-on-surface);
  background: var(--sys-color-cdt-base-container);
}

:focus {
  outline-style: none;
}

/* Prevent UA stylesheet from overriding font-family for HTML elements. */
code, kbd, samp, pre {
  font-family: var(--monospace-font-family);
}

.monospace {
  font-family: var(--monospace-font-family);
  font-size: var(
    --monospace-font-size
  ) !important; /* stylelint-disable-line declaration-no-important */
}

.source-code {
  font-family: var(--source-code-font-family);
  font-size: var(
    --source-code-font-size
  ) !important; /* stylelint-disable-line declaration-no-important */

  white-space: pre-wrap;
}

.source-code.breakpoint {
  white-space: nowrap;
}

.source-code .devtools-link.text-button {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}

img {
  -webkit-user-drag: none;
}

iframe,
a img {
  border: none;
}

.fill {
  position: absolute;
  inset: 0;
}

iframe.fill {
  width: 100%;
  height: 100%;
}

.widget {
  position: relative;
  flex: auto;
  contain: style;
}

.hbox {
  display: flex;
  flex-direction: row !important; /* stylelint-disable-line declaration-no-important */
  position: relative;
}

.vbox {
  display: flex;
  flex-direction: column !important; /* stylelint-disable-line declaration-no-important */
  position: relative;
}

.view-container > devtools-toolbar {
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
}

.flex-auto {
  flex: auto;
}

.flex-none {
  flex: none;
}

.flex-centered {
  display: flex;
  align-items: center;
  justify-content: center;
}

.overflow-auto {
  overflow: auto;
  background-color: var(--sys-color-cdt-base-container);
}

.y-overflow-only {
  overflow: hidden auto;
  background-color: var(--sys-color-cdt-base-container);
}

iframe.widget {
  position: absolute;
  width: 100%;
  height: 100%;
  inset: 0;
}

[hidden],
.hidden { /* TODO(crbug.com/458299714): remove the class */
  display: none !important; /* stylelint-disable-line declaration-no-important */
}

.screen-reader-only {
  position: absolute;
  overflow: hidden;
  clip-path: rect(0 0 0 0);
  width: var(--sys-size-1);
  height: var(--sys-size-1);
  margin: calc(-1 * var(--sys-size-1));
  padding: 0;
  border: 0;
}

.highlighted-search-result,
:host::highlight(highlighted-search-result) {
  border-radius: var(--sys-size-1);
  background-color: var(--sys-color-yellow-container);
  color: var(--sys-color-on-yellow-container);
  outline: var(--sys-size-1) solid var(--sys-color-yellow-container);
}

.link {
  cursor: pointer;
  text-decoration: underline;
  color: var(--text-link);
  outline-offset: var(--sys-size-2);
}

button,
input,
select {
  /* Form elements do not automatically inherit font style from ancestors. */
  font-family: inherit;
  font-size: inherit;
}

input {
  color: inherit;

  &[type='checkbox'] {
    position: relative;
    outline: none;
    display: flex;
    align-items: center;
    justify-content: center;

    &:hover::after,
    &:active::before {
      content: '';
      height: var(--sys-size-11);
      width: var(--sys-size-11);
      border-radius: var(--sys-shape-corner-full);
      position: absolute;
    }

    &:not(.-theme-preserve) {
      accent-color: var(--sys-color-primary-bright);
      color: var(--sys-color-on-primary);
    }

    &:not(:disabled):hover::after {
      background-color: var(--sys-color-state-hover-on-subtle);
    }

    &:not(:disabled):active::before {
      background-color: var(--sys-color-state-ripple-neutral-on-subtle);
    }

    &:not(:disabled):focus-visible::before {
      content: '';
      height: var(--sys-size-7);
      width: var(--sys-size-7);
      border-radius: var(--sys-shape-corner-extra-small);
      position: absolute;
      border: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
    }

    &.small:hover::after,
    &.small:active::before {
      height: var(--sys-size-6);
      width: var(--sys-size-6);
      border-radius: var(--sys-size-2);
    }
  }
}

input::placeholder {
  --override-input-placeholder-color: rgb(0 0 0 / 54%);

  color: var(--override-input-placeholder-color);
}

.theme-with-dark-background input::placeholder,
:host-context(.theme-with-dark-background) input::placeholder {
  --override-input-placeholder-color: rgb(230 230 230 / 54%);
}

.harmony-input:not([type]),
.harmony-input[type='number'],
.harmony-input[type='text'] {
  padding: var(--sys-size-2) var(--sys-size-4);
  height: var(--sys-size-11);
  border: var(--sys-size-1) solid var(--sys-color-neutral-outline);
  border-radius: var(--sys-shape-corner-extra-small);

  &.error-input,
  &:invalid {
    border-color: var(--sys-color-error);
  }

  &:not(.error-input, :invalid):focus {
    border-color: var(--sys-color-state-focus-ring);
  }

  &:not(.error-input, :invalid):hover:not(:focus) {
    background: var(--sys-color-state-hover-on-subtle);
  }
}

/* Radio inputs */
input[type='radio'] {
  height: var(--sys-size-8);
  width: var(--sys-size-8);
  min-width: var(--sys-size-8);
  border-radius: var(--sys-shape-corner-small);
  vertical-align: sub;
  margin: 0 var(--sys-size-4) var(--sys-size-4) 0;
  accent-color: var(--sys-color-primary-bright);
  color: var(--sys-color-on-primary);

  &:focus-visible {
    outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
  }
}

/* Range inputs */
input[type='range'] {
  appearance: none;
  margin: 0;
  padding: 0;
  height: var(--sys-size-5);
  width: var(--sys-size-19);
  outline: none;
  background: none;
}

input[type='range']::-webkit-slider-thumb {
  appearance: none;
  margin: 0;
  padding: 0;
  border: 0;
  width: var(--sys-size-6);
  height: var(--sys-size-6);
  /* Center 12px (--sys-size-6) thumb over 2px (--sys-size-2) track: (2px - 12px) / 2 = -5px. */
  margin-top: calc((var(--sys-size-2) - var(--sys-size-6)) / 2);
  border-radius: var(--sys-shape-corner-full);
  background-color: var(--sys-color-primary);
}

input[type='range']::-webkit-slider-runnable-track {
  appearance: none;
  margin: 0;
  padding: 0;
  width: 100%;
  height: var(--sys-size-2);
  background-color: var(--sys-color-surface-variant);
}

input[type='range']:focus::-webkit-slider-thumb {
  box-shadow: 0 0 0 var(--sys-size-2) var(--sys-color-inverse-primary);
}

input[type='range']:disabled::-webkit-slider-thumb {
  background-color: var(--sys-color-state-disabled);
}

@media (forced-colors: active) {
  input[type='range'] {
    forced-color-adjust: none;
  }
}

.highlighted-search-result.current-search-result,
:host::highlight(current-search-result) {
  /* Note: this value is used in light & dark mode */
  --override-current-search-result-background-color: rgb(255 127 0 / 80%);

  outline: var(--sys-size-1) solid var(--sys-color-yellow-container);
  border-radius: var(--sys-size-1);
  padding: var(--sys-size-1);
  margin: calc(-1 * var(--sys-size-1));
  background-color: var(--override-current-search-result-background-color);
  color: var(--sys-color-on-surface);
}

.dimmed {
  opacity: 60%;
}

.editing {
  box-shadow: var(--drop-shadow);
  background-color: var(--sys-color-cdt-base-container);
  text-overflow: clip !important; /* stylelint-disable-line declaration-no-important */
  padding-left: var(--sys-size-2);
  margin-left: calc(-1 * var(--sys-size-2));
  padding-right: var(--sys-size-2);
  margin-right: calc(-1 * var(--sys-size-2));
  margin-bottom: calc(-1 * var(--sys-size-1));
  padding-bottom: var(--sys-size-1);
  opacity: 100% !important; /* stylelint-disable-line declaration-no-important */
}

.editing,
.editing * {
  color: var(
    --sys-color-on-surface
  ) !important; /* stylelint-disable-line declaration-no-important */

  text-decoration: none !important; /* stylelint-disable-line declaration-no-important */
}

/* Combo boxes */

select {
  appearance: none;
  user-select: none;
  height: var(--sys-size-11);
  border: var(--sys-size-1) solid var(--sys-color-neutral-outline);
  border-radius: var(--sys-shape-corner-extra-small);
  color: var(--sys-color-on-surface);
  font: inherit;
  margin: 0;
  outline: none;
  padding: 0 var(--sys-size-9) 0 var(--sys-size-5);
  background-image: var(--combobox-dropdown-arrow);
  background-color: transparent;
  background-position: right center;
  background-repeat: no-repeat;

  &:disabled {
    opacity: 100%;
    border-color: transparent;
    color: var(--sys-color-state-disabled);
    background-color: var(--sys-color-state-disabled-container);
    pointer-events: none;
  }

  &:enabled {
    &:hover {
      background-color: var(--sys-color-state-hover-on-subtle);
    }

    &:active {
      background-color: var(--sys-color-state-ripple-neutral-on-subtle);
    }

    &:hover:active {
      background: var(--combobox-dropdown-arrow),
        linear-gradient(
          var(--sys-color-state-hover-on-subtle),
          var(--sys-color-state-hover-on-subtle)
        ),
        linear-gradient(
          var(--sys-color-state-ripple-neutral-on-subtle),
          var(--sys-color-state-ripple-neutral-on-subtle)
        );
      background-position: right center;
      background-repeat: no-repeat;
    }

    &:focus {
      outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
      outline-offset: calc(-1 * var(--sys-size-1));
    }
  }
}

@media (forced-colors: active) and (prefers-color-scheme: light) {
  :root,
  .theme-with-dark-background,
  :host-context(.theme-with-dark-background) {
    --combobox-dropdown-arrow: var(--image-file-arrow-drop-down-light);
  }
}

@media (forced-colors: active) and (prefers-color-scheme: dark) {
  :root,
  .theme-with-dark-background,
  :host-context(.theme-with-dark-background) {
    --combobox-dropdown-arrow: var(--image-file-arrow-drop-down-dark);
  }
}

.chrome-select-label {
  margin: 0 var(--sys-size-10);
  flex: none;

  p p {
    margin-top: 0;
    color: var(--sys-color-token-subtle);
  }

  .reload-warning {
    margin-left: var(--sys-size-5);
  }
}

/* This class is used outside of the settings screen in the "Renderer" and
   "Sensors" panel. As such we need to override their style globally */
.settings-select {
  margin: 0;
}

select optgroup,
select option {
  background-color: var(--sys-color-cdt-base-container);
  color: var(--sys-color-on-surface);
}

.gray-info-message {
  text-align: center;
  font-style: italic;
  padding: var(--sys-size-4);
  color: var(--sys-color-token-subtle);
  white-space: nowrap;
}

/* General empty state styles */
.empty-state {
  margin: var(--sys-size-5);
  display: flex;
  flex-grow: 1;
  justify-content: center;
  align-items: center;
  flex-direction: column;
  text-align: center;
  min-height: fit-content;
  min-width: fit-content;

  > * {
    max-width: var(--sys-size-29);
  }

  .empty-state-header {
    font: var(--sys-typescale-headline5);
    margin-bottom: var(--sys-size-3);
  }

  .empty-state-description {
    font: var(--sys-typescale-body4-regular);
    color: var(--sys-color-on-surface-subtle);

    > devtools-link {
      white-space: nowrap;
      margin-left: var(--sys-size-3);
    }
  }

  > devtools-button {
    margin-top: var(--sys-size-7);
  }
}

dt-icon-label {
  flex: none;
}

.dot::before {
  content: var(--image-file-empty);
  width: var(--sys-size-4);
  height: var(--sys-size-4);
  border-radius: var(--sys-shape-corner-full);
  outline: var(--sys-size-1) solid var(--icon-gap-default);
  left: var(--sys-size-5);
  position: absolute;
  top: var(--sys-size-5);
  z-index: 1;
}

.green::before {
  background-color: var(--sys-color-green-bright);
}

.purple::before {
  background-color: var(--sys-color-purple-bright);
}

.new-badge {
  width: fit-content;
  height: var(--sys-size-8);
  line-height: var(--sys-size-8);
  border-radius: var(--sys-shape-corner-extra-small);
  padding: 0 var(--sys-size-3);
  background-color: var(--sys-color-tonal-container);
  color: var(--sys-color-on-tonal-container);
  font-weight: var(--ref-typeface-weight-bold);
  font-size: var(--sys-typescale-label-size);
  text-align: center;
}

:host-context(.platform-mac) .new-badge {
  background-color: var(--sys-color-primary);
  color: var(--sys-color-on-primary);
}

.expandable-inline-button {
  background-color: var(--sys-color-cdt-base-container);
  color: var(--sys-color-on-surface);
  cursor: pointer;
  border-radius: var(--sys-shape-corner-extra-small);
}

.undisplayable-text,
.expandable-inline-button {
  border: none;
  padding: var(--sys-size-1) var(--sys-size-3);
  margin: 0 var(--sys-size-2);
  font-size: var(--sys-typescale-body5-size);
  font-family: inherit;
  white-space: nowrap;
  display: inline-block;
}

.undisplayable-text::after,
.expandable-inline-button::after {
  content: attr(data-text);
}

.undisplayable-text {
  color: var(--sys-color-state-disabled);
  font-style: italic;
}

.expandable-inline-button:hover,
.expandable-inline-button:focus-visible {
  background-color: var(--sys-color-state-hover-on-subtle);
}

.expandable-inline-button:focus-visible {
  background-color: var(--sys-color-state-focus-highlight);
}

@media (forced-colors: active) {
  .expandable-inline-button {
    color: var(--override-forced-colors-text-color, var(--sys-color-on-surface));
  }

  .undisplayable-text {
    color: var(--override-forced-colors-text-color, var(--sys-color-state-disabled));
  }
}

::selection {
  background-color: var(--sys-color-state-text-highlight);
  color: var(--sys-color-state-on-text-highlight);
}

button.link {
  border: none;
  background: none;
  padding: var(--sys-size-2);
}

button.link:focus-visible {
  outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
  outline-offset: var(--sys-size-2);
  border-radius: var(--sys-shape-corner-full);
}

.data-grid-data-grid-node button.link:focus-visible {
  border-radius: var(--sys-shape-corner-extra-small);
  padding: 0;
  /* 4px focus ring clearance (--sys-size-3: 2px outline + 2px outline-offset)
     minus 1px data-grid cell top padding (--sys-size-1) = 3px. */
  margin-top: calc(var(--sys-size-3) - var(--sys-size-1));
}

@media (forced-colors: active) {
  .dimmed,
  select:disabled {
    opacity: 70%;
  }

  .harmony-input:not([type]),
  .harmony-input[type='number'],
  .harmony-input[type='text'] {
    border: var(--sys-size-1) solid ButtonText;
  }

  .harmony-input:not([type]):focus,
  .harmony-input[type='number']:focus,
  .harmony-input[type='text']:focus {
    border: var(--sys-size-1) solid Highlight;
  }
}
/* loading spinner */
.spinner::before {
  --spinner-border-width: var(--override-spinner-size, var(--sys-size-2));
  /* Clip to top-left quadrant (50% radius) plus border width so the arc extends cleanly past 90deg. */
  --spinner-clip-size: var(--clip-size, calc(50% + var(--spinner-border-width)));

  display: block;
  width: var(--dimension, var(--sys-size-11));
  height: var(--dimension, var(--sys-size-11));
  border: var(--spinner-border-width) solid
    var(--override-spinner-color, var(--sys-color-token-subtle));
  border-radius: var(--sys-shape-corner-medium-small);
  clip-path: rect(0 var(--spinner-clip-size) var(--spinner-clip-size) 0);
  content: '';
  position: absolute;
  animation: spinner-animation 1s linear infinite;
  box-sizing: border-box;
}

@keyframes spinner-animation {
  from {
    transform: rotate(0);
  }

  to {
    transform: rotate(360deg);
  }
}
/** Adorner */
.adorner-container {
  display: inline-flex;
  vertical-align: middle;
}

.adorner-container.hidden {
  display: none;
}

.adorner-container devtools-adorner {
  margin-left: var(--sys-size-2);
}

:host-context(.theme-with-dark-background) devtools-adorner {
  --override-adorner-border-color: var(--sys-color-tonal-outline);
  --override-adorner-active-background-color: var(
    --sys-color-state-ripple-neutral-on-subtle
  );
}

/* General panel styles */
.panel {
  display: flex;
  overflow: hidden;
  position: absolute;
  inset: 0;
  z-index: 0;
  background-color: var(--sys-color-cdt-base-container);
}

.panel-sidebar {
  overflow-x: hidden;
  background-color: var(--sys-color-cdt-base-container);
}

iframe.extension {
  flex: auto;
  width: 100%;
  height: 100%;
}

iframe.panel.extension {
  display: block;
  height: 100%;
}

@media (forced-colors: active) {
  :root {
    --legacy-focus-ring-inactive-shadow-color: ButtonText;
  }
}

/* Toolbar styles */
devtools-toolbar {
  & > * {
    position: relative;
    display: flex;
    background-color: transparent;
    flex: none;
    align-items: center;
    justify-content: center;
    height: var(--toolbar-height);
    border: none;
    white-space: pre;
    max-width: 100%;
    color: var(--icon-default);

    /* Some toolbars have a different cursor on hover (for example, resizeable
     * ones which can be clicked + dragged to move). But we want to make sure
     * by default each toolbar item shows the default cursor, because you
     * cannot click + drag on the item to resize the toolbar container, you
     * have to click + drag only on empty space. See crbug.com/371838044 for
     * an example. */
    cursor: default;

    & .devtools-link {
      color: var(--icon-default);
    }
  }

  & > devtools-link,
  & > .devtools-link {
    cursor: pointer;
  }

  .status-buttons {
    padding: 0 var(--sys-size-2);
    gap: var(--sys-size-2);
  }

  & > :not(select) {
    padding: 0;
  }

  & > devtools-issue-counter {
    margin-top: calc(-1 * var(--sys-size-3));
    padding: 0 var(--sys-size-1);
  }

  devtools-issue-counter.main-toolbar {
    margin-left: var(--sys-size-1);
    margin-right: var(--sys-size-1);
  }

  .toolbar-dropdown-arrow {
    pointer-events: none;
    flex: none;
    top: var(--sys-size-1);
  }

  .toolbar-button.dark-text .toolbar-dropdown-arrow {
    color: var(--sys-color-on-surface);
  }

  /* Toolbar item */

  .toolbar-button {
    white-space: nowrap;
    overflow: hidden;
    min-width: var(--sys-size-12);
    background: transparent;
    border-radius: 0;

    &[aria-haspopup='true'][aria-expanded='true'] {
      pointer-events: none;
    }
  }

  .toolbar-text {
    margin: 0 var(--sys-size-3);
    flex: none;
    color: var(--ui-text);
  }

  .toolbar-text:empty {
    margin: 0;
  }

  .toolbar-has-dropdown {
    justify-content: space-between;
    height: var(--sys-size-9);
    padding: 0 var(--sys-size-2) 0 var(--sys-size-4);
    margin: 0 var(--sys-size-2);
    gap: var(--sys-size-2);
    border-radius: var(--sys-shape-corner-extra-small);

    &:hover::after,
    &:active::before {
      content: '';
      height: 100%;
      width: 100%;
      border-radius: inherit;
      position: absolute;
      top: 0;
      left: 0;
    }

    &:hover::after {
      background-color: var(--sys-color-state-hover-on-subtle);
    }

    &:active::before {
      background-color: var(--sys-color-state-ripple-neutral-on-subtle);
    }

    &:focus-visible {
      outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
    }

    &[disabled] {
      pointer-events: none;
      background-color: var(--sys-color-state-disabled-container);
      color: var(--sys-color-state-disabled);
    }
  }

  .toolbar-has-dropdown-shrinkable {
    flex-shrink: 1;
  }

  .toolbar-has-dropdown .toolbar-text {
    margin: 0;
    text-overflow: ellipsis;
    flex: auto;
    overflow: hidden;
    text-align: right;
  }

  .toolbar-button:not(.toolbar-has-dropdown):focus-visible::before {
    position: absolute;
    inset: var(--sys-size-2);
    background-color: var(--sys-color-state-focus-highlight);
    border-radius: var(--sys-size-2);
    content: '';
    /* This ::before rule serves as a background for an element.
    Setting z-index to make sure it's always below the content. */
    z-index: -1;
  }

  /* Button */

  .toolbar-button:disabled {
    opacity: 50%;
  }

  .toolbar-button:not(
      .toolbar-has-dropdown,
      .toolbar-button-secondary
    ) {
    font-weight: bold;
  }

  .toolbar-button.dark-text .toolbar-text {
    color: var(
      --sys-color-on-surface
    ) !important; /* stylelint-disable-line declaration-no-important */
  }

  .toolbar-button.toolbar-state-on .toolbar-text {
    color: var(--sys-color-primary);
  }

  .toolbar-button.toolbar-state-on:enabled:active .toolbar-text {
    color: var(--sys-color-primary-bright);
  }

  .toolbar-button:enabled:hover:not(:active) .toolbar-text {
    color: var(--sys-color-on-surface);
  }

  .toolbar-button.toolbar-state-on:enabled:hover:not(:active) .toolbar-text {
    color: var(--sys-color-primary);
  }

  /* Checkbox */

  & > devtools-checkbox {
    padding: 0 var(--sys-size-3) 0 0;
    white-space: unset;
  }

  /* Select */

  & > select {
    height: var(--sys-size-9);
    min-width: var(--sys-size-14);
  }

  /* Input */

  .toolbar-input {
    box-shadow: inset 0 0 0 var(--sys-size-2) transparent;
    box-sizing: border-box;
    width: var(--sys-size-20);
    height: var(--sys-size-9);
    padding: 0 var(--sys-size-2) 0 var(--sys-size-5);
    margin: var(--sys-size-1) var(--sys-size-2);
    border-radius: var(--sys-shape-corner-full);
    min-width: var(--sys-size-14);
    position: relative;

    &.focused {
      box-shadow: inset 0 0 0 var(--sys-size-2) var(--sys-color-state-focus-ring);
    }

    &:not(:has(devtools-button:hover), .disabled):hover {
      background-color: var(--sys-color-state-hover-on-subtle);
    }

    &::before {
      content: '';
      box-sizing: inherit;
      height: 100%;
      width: 100%;
      position: absolute;
      left: 0;
      border-radius: inherit;
      background: var(--sys-color-cdt-base);
      z-index: -1;
    }

    & > devtools-icon {
      color: var(--sys-color-on-surface-subtle);
      width: var(--sys-size-8);
      height: var(--sys-size-8);
      margin-right: var(--sys-size-3);
    }

    &.disabled > devtools-icon {
      color: var(--sys-color-state-disabled);
    }
  }

  .toolbar-filter .toolbar-input-clear-button {
    margin-right: var(--sys-size-4);
  }

  .toolbar-input-empty .toolbar-input-clear-button {
    display: none;
  }

  .toolbar-prompt-proxy {
    flex: 1;
  }

  .toolbar-input-prompt {
    flex: 1;
    overflow: hidden;
    white-space: nowrap;
    cursor: text;
    color: var(--sys-color-on-surface);
  }
  /* Separator */

  .toolbar-divider {
    background-color: var(--sys-color-divider);
    width: var(--sys-size-1);
    margin: var(--sys-size-3);
    height: var(--sys-size-8);
  }

  .toolbar-spacer {
    flex: auto;
  }

  .toolbar-button.emulate-active {
    background-color: var(--sys-color-surface-variant);
  }

  &:not([floating]) > :last-child:not(:first-child, select) {
    flex-shrink: 1;
    justify-content: left;
  }

  &:not([floating]) > .toolbar-button:last-child:not(:first-child, select) {
    justify-content: left;
    margin-right: var(--sys-size-2);
  }

  & > .highlight::before {
    content: '';
    position: absolute;
    inset: var(--sys-size-2);
    border-radius: var(--sys-size-2);
    background: var(--sys-color-neutral-container);
    z-index: -1;
  }

  & > .highlight:focus-visible {
    background: var(--sys-color-tonal-container);

    & > .title {
      color: var(--sys-color-on-tonal-container);
    }
  }

  @media (forced-colors: active) {
    .toolbar-button:disabled {
      opacity: 100%;
      color: Graytext;
    }

    devtools-toolbar > *,
    .toolbar-text {
      color: ButtonText;
    }

    .toolbar-button:disabled .toolbar-text {
      color: Graytext;
    }

    devtools-toolbar > select:disabled {
      opacity: 100%;
      color: Graytext;
    }

    .toolbar-button.toolbar-state-on .toolbar-text {
      forced-color-adjust: none;
      color: Highlight;
    }

    .toolbar-button:enabled:hover:not(:active) .toolbar-text,
    .toolbar-button:enabled:focus:not(:active) .toolbar-text {
      color: HighlightText;
    }

    .toolbar-button:disabled devtools-icon {
      color: GrayText;
    }

    .toolbar-button:enabled:hover devtools-icon,
    .toolbar-button:enabled:focus devtools-icon {
      color: HighlightText;
    }

    .toolbar-input {
      forced-color-adjust: none;
      background: canvas;
      box-shadow: var(--legacy-focus-ring-inactive-shadow);
    }

    .toolbar-input.focused,
    .toolbar-input:not(.toolbar-input-empty) {
      forced-color-adjust: none;
      background: canvas;
      box-shadow: var(--legacy-focus-ring-active-shadow);
    }

    .toolbar-input:hover {
      box-shadow: var(--legacy-focus-ring-active-shadow);
    }

    devtools-toolbar .devtools-link {
      color: linktext;
    }

    .toolbar-has-dropdown {
      forced-color-adjust: none;
      background: ButtonFace;
      color: ButtonText;
    }
  }
}

/* Syntax highlighting */
.webkit-css-property {
  /* See: crbug.com/1152736 for color variable migration. */
  /* stylelint-disable-next-line plugin/use_theme_colors */
  color: var(
    --webkit-css-property-color,
    var(--sys-color-token-property-special)
  );
}

.webkit-html-comment {
  color: var(--sys-color-token-comment);
  word-break: break-all;
}

.webkit-html-processing-instruction,
.webkit-html-tag {
  color: var(--sys-color-token-tag);
}

.webkit-html-tag-name,
.webkit-html-close-tag-name {
  /* Keep this in sync with view-source.css (.webkit-html-tag) */
  color: var(--sys-color-token-tag);
}

.webkit-html-pseudo-element {
  /* This one is non-standard. */
  color: var(--sys-color-token-pseudo-element);
}

.webkit-html-js-node,
.webkit-html-css-node {
  color: var(--text-primary);
  white-space: pre-wrap;
}

.webkit-html-text-node {
  color: var(--text-primary);
  unicode-bidi: isolate;
}

.webkit-html-entity-value {
  /* This one is non-standard. */
  /* See: crbug.com/1152736 for color variable migration. */
  /* stylelint-disable-next-line plugin/use_theme_colors */
  background-color: rgb(0 0 0 / 15%);
  unicode-bidi: isolate;
}

.webkit-html-doctype {
  /* Keep this in sync with view-source.css (.webkit-html-doctype) */
  color: var(--text-secondary);
  /* See: crbug.com/1152736 for color variable migration. */
}

.webkit-html-processing-instruction-value,
.webkit-html-attribute-name {
  /* Keep this in sync with view-source.css (.webkit-html-attribute-name) */
  color: var(--sys-color-token-attribute);
  unicode-bidi: isolate;
}

.webkit-html-attribute-value {
  /* Keep this in sync with view-source.css (.webkit-html-attribute-value) */
  color: var(--sys-color-token-attribute-value);
  unicode-bidi: isolate;
  word-break: break-all;
}

.devtools-link {
  color: var(--text-link);
  text-decoration: underline;
  outline-offset: var(--sys-size-2);

  .elements-disclosure & {
    color: var(--text-link);
  }

  devtools-icon {
    vertical-align: baseline;
    color: var(--sys-color-primary);
  }

  :focus .selected & devtools-icon {
    color: var(--sys-color-tonal-container);
  }

  &:focus-visible {
    outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
    outline-offset: 0;
    border-radius: var(--sys-shape-corner-extra-small);
  }

  &.invalid-link {
    color: var(--text-disabled);
    text-decoration: none;
  }

  &:not(.devtools-link-prevent-click, .invalid-link) {
    cursor: pointer;
  }

  @media (forced-colors: active) {
    &:not(.devtools-link-prevent-click) {
      forced-color-adjust: none;
      color: linktext;
    }

    &:focus-visible {
      background: Highlight;
      color: HighlightText;
    }
  }
}

.devtools-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font: inherit;
  font-size: var(--sys-typescale-body4-size);
  white-space: nowrap;
  gap: var(--sys-size-3);
  padding: var(--sys-size-1) var(--sys-size-3) var(--sys-size-1) var(--sys-size-4);
  border-radius: var(--sys-shape-corner-extra-small);
  border: var(--sys-size-1) solid var(--sys-color-neutral-outline);
  box-sizing: border-box;
  background: transparent;
  color: inherit;
  cursor: default;
}

button.devtools-pill {
  cursor: pointer;

  &:hover:not(:disabled, [aria-disabled="true"]) {
    background-color: var(--sys-color-state-hover-on-subtle);
  }

  &:active:not(:disabled, [aria-disabled="true"]),
  &[aria-pressed="true"]:not(:disabled, [aria-disabled="true"]) {
    background-color: var(--sys-color-state-ripple-neutral-on-subtle);
  }

  &:focus:not(:focus-visible) {
    outline: none;
  }

  &:focus-visible:not(:disabled, [aria-disabled="true"]) {
    outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
    outline-offset: var(--sys-size-2);
  }

  &:disabled,
  &[aria-disabled="true"] {
    color: var(--sys-color-state-disabled);
    border-color: var(--sys-color-state-disabled);
    cursor: not-allowed;
  }
}

/*# sourceURL=${import.meta.resolve("./inspectorCommon.css")} */`;

// gen/front_end/ui/legacy/smallBubble.css.js
var smallBubble_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  display: inline-flex;
}

div {
  display: inline-flex;
  min-width: var(--sys-size-7);
  height: var(--sys-size-7);
  align-items: center;
  justify-content: center;
  vertical-align: middle;
  white-space: nowrap;
  padding: var(--sys-size-1) var(--sys-size-3);
  font-size: var(--sys-typescale-body5-size);
  line-height: 1;
  font-weight: bold;
  text-shadow: none;
  /*
   * We need an "inverted" color here - because the text is on a darker background the regular foreground text colors don't work. It's been logged to the dark mode tracking spreadsheet
   */
  color: var(--sys-color-inverse-on-surface);
  border-radius: var(--sys-shape-corner-full);
}

span {
  text-box: trim-both cap alphabetic;
}

div.verbose {
  background-color: var(--sys-color-token-attribute-value);
}

:host-context(.theme-with-dark-background) div.verbose {
  /* --sys-color-token-attribute-value isn't blue in dark mode, but the text that gets logged is,
  so we use a different syntax in dark mode that matches the text. Once the text
  colors have been updated we can remove this. */
  background-color: var(--sys-color-token-tag);
}

div.info {
  background-color: var(--sys-color-token-meta);
}

div.warning {
  background-color: var(--sys-color-token-attribute);
}

:host-context(.theme-with-dark-background) div.warning {
  /* Pick a color that's closer to the color shown on the background of the
  entire message */
  background-color: var(--sys-color-token-attribute-value);
}

div.error {
  background-color: var(--sys-color-error-bright);
}

/*# sourceURL=${import.meta.resolve("./smallBubble.css")} */`;

// ../../front_end/ui/legacy/UIUtils.ts
var Directives6 = Lit4.Directives;
var html10 = Lit4.html;
var render13 = Lit4.render;
var UIStrings13 = {
  /**
   * @description Context menu item to open a link in a new tab.
   */
  openInNewTab: "Open in new tab",
  /**
   * @description Context menu item to copy a link address.
   */
  copyLinkAddress: "Copy link address",
  /**
   * @description Context menu item to copy a file name.
   */
  copyFileName: "Copy file name",
  /**
   * @description Warning message shown when attempting to start a profiler while another is already active.
   */
  anotherProfilerIsAlreadyActive: "Another profiler is already active",
  /**
   * @description Label for a resolved promise in asynchronous call stacks.
   */
  promiseResolvedAsync: "Promise resolved (async)",
  /**
   * @description Label for a rejected promise in asynchronous call stacks.
   */
  promiseRejectedAsync: "Promise rejected (async)",
  /**
   * @description Title for a group of asynchronous function calls in the call stack.
   */
  asyncCall: "Async call",
  /**
   * @description Fallback name for anonymous functions in the call stack.
   */
  anonymous: "(anonymous)",
  /**
   * @description Tooltip text and accessible label for a close button.
   */
  close: "Close",
  /**
   * @description Button text for confirming an action in a dialog.
   */
  ok: "OK",
  /**
   * @description Button text for canceling an action in a dialog.
   */
  cancel: "Cancel",
  /**
   * @description Text for a badge highlighting a new feature next to menu items.
   */
  new: "NEW"
};
var str_13 = i18n25.i18n.registerUIStrings("ui/legacy/UIUtils.ts", UIStrings13);
var i18nString13 = i18n25.i18n.getLocalizedString.bind(void 0, str_13);
function installDragHandle(element, elementDragStart2, elementDrag, elementDragEnd, cursor, hoverCursor, startDelay, mouseDownPreventDefault = true) {
  function onMouseDown(event) {
    const dragHandler = new DragHandler();
    const dragStart = () => dragHandler.elementDragStart(
      element,
      elementDragStart2,
      elementDrag,
      elementDragEnd,
      cursor,
      event,
      mouseDownPreventDefault
    );
    if (startDelay) {
      startTimer = window.setTimeout(dragStart, startDelay);
    } else {
      dragStart();
    }
  }
  function onMouseUp() {
    if (startTimer) {
      window.clearTimeout(startTimer);
    }
    startTimer = null;
  }
  let startTimer;
  element.addEventListener("pointerdown", onMouseDown, false);
  if (startDelay) {
    element.addEventListener("pointerup", onMouseUp, false);
  }
  if (hoverCursor !== null) {
    element.style.cursor = hoverCursor || cursor || "";
  }
}
function elementDragStart(targetElement, elementDragStart2, elementDrag, elementDragEnd, cursor, event) {
  const dragHandler = new DragHandler();
  dragHandler.elementDragStart(targetElement, elementDragStart2, elementDrag, elementDragEnd, cursor, event);
}
var DragHandler = class _DragHandler {
  glassPaneInUse;
  elementDraggingEventListener;
  elementEndDraggingEventListener;
  dragEventsTargetDocument;
  dragEventsTargetDocumentTop;
  restoreCursorAfterDrag;
  constructor() {
    this.elementDragMove = this.elementDragMove.bind(this);
    this.elementDragEnd = this.elementDragEnd.bind(this);
    this.mouseOutWhileDragging = this.mouseOutWhileDragging.bind(this);
  }
  createGlassPane() {
    this.glassPaneInUse = true;
    if (!_DragHandler.glassPaneUsageCount++) {
      _DragHandler.glassPane = new GlassPane();
      _DragHandler.glassPane.setPointerEventsBehavior("BlockedByGlassPane" /* BLOCKED_BY_GLASS_PANE */);
      if (_DragHandler.documentForMouseOut) {
        _DragHandler.glassPane.show(_DragHandler.documentForMouseOut);
      }
    }
  }
  disposeGlassPane() {
    if (!this.glassPaneInUse) {
      return;
    }
    this.glassPaneInUse = false;
    if (--_DragHandler.glassPaneUsageCount) {
      return;
    }
    if (_DragHandler.glassPane) {
      _DragHandler.glassPane.hide();
      _DragHandler.glassPane = null;
    }
    _DragHandler.documentForMouseOut = null;
    _DragHandler.rootForMouseOut = null;
  }
  elementDragStart(targetElement, elementDragStart2, elementDrag, elementDragEnd, cursor, ev, preventDefault = true) {
    const event = ev;
    if (event.button || Host9.Platform.isMac() && event.ctrlKey) {
      return;
    }
    if (this.elementDraggingEventListener) {
      return;
    }
    if (elementDragStart2 && !elementDragStart2(event)) {
      return;
    }
    const targetDocument = event.target instanceof Node && event.target.ownerDocument;
    this.elementDraggingEventListener = elementDrag;
    this.elementEndDraggingEventListener = elementDragEnd;
    console.assert(
      (_DragHandler.documentForMouseOut || targetDocument) === targetDocument,
      "Dragging on multiple documents."
    );
    _DragHandler.documentForMouseOut = targetDocument;
    _DragHandler.rootForMouseOut = event.target instanceof Node && event.target.getRootNode() || null;
    this.dragEventsTargetDocument = targetDocument;
    try {
      if (targetDocument.defaultView && targetDocument.defaultView.top) {
        this.dragEventsTargetDocumentTop = targetDocument.defaultView.top.document;
      }
    } catch {
      this.dragEventsTargetDocumentTop = this.dragEventsTargetDocument;
    }
    targetDocument.addEventListener("pointermove", this.elementDragMove, true);
    targetDocument.addEventListener("pointerup", this.elementDragEnd, true);
    _DragHandler.rootForMouseOut?.addEventListener("pointerout", this.mouseOutWhileDragging, { capture: true });
    if (this.dragEventsTargetDocumentTop && targetDocument !== this.dragEventsTargetDocumentTop) {
      this.dragEventsTargetDocumentTop.addEventListener("pointerup", this.elementDragEnd, true);
    }
    const targetHtmlElement = targetElement;
    if (typeof cursor === "string") {
      this.restoreCursorAfterDrag = restoreCursor.bind(this, targetHtmlElement.style.cursor);
      targetHtmlElement.style.cursor = cursor;
      targetDocument.body.style.cursor = cursor;
    }
    function restoreCursor(oldCursor) {
      targetDocument.body.style.removeProperty("cursor");
      targetHtmlElement.style.cursor = oldCursor;
      this.restoreCursorAfterDrag = void 0;
    }
    if (preventDefault) {
      event.preventDefault();
    }
  }
  mouseOutWhileDragging() {
    this.unregisterMouseOutWhileDragging();
    this.createGlassPane();
  }
  unregisterMouseOutWhileDragging() {
    if (!_DragHandler.rootForMouseOut) {
      return;
    }
    _DragHandler.rootForMouseOut.removeEventListener("pointerout", this.mouseOutWhileDragging, { capture: true });
  }
  unregisterDragEvents() {
    if (!this.dragEventsTargetDocument) {
      return;
    }
    this.dragEventsTargetDocument.removeEventListener("pointermove", this.elementDragMove, true);
    this.dragEventsTargetDocument.removeEventListener("pointerup", this.elementDragEnd, true);
    if (this.dragEventsTargetDocumentTop && this.dragEventsTargetDocument !== this.dragEventsTargetDocumentTop) {
      this.dragEventsTargetDocumentTop.removeEventListener("pointerup", this.elementDragEnd, true);
    }
    delete this.dragEventsTargetDocument;
    delete this.dragEventsTargetDocumentTop;
  }
  elementDragMove(event) {
    if (event.buttons !== 1) {
      this.elementDragEnd(event);
      return;
    }
    if (this.elementDraggingEventListener?.(event)) {
      this.cancelDragEvents(event);
    }
  }
  cancelDragEvents(_event) {
    this.unregisterDragEvents();
    this.unregisterMouseOutWhileDragging();
    if (this.restoreCursorAfterDrag) {
      this.restoreCursorAfterDrag();
    }
    this.disposeGlassPane();
    delete this.elementDraggingEventListener;
    delete this.elementEndDraggingEventListener;
  }
  elementDragEnd(event) {
    const elementDragEnd = this.elementEndDraggingEventListener;
    this.cancelDragEvents(event);
    event.preventDefault();
    if (elementDragEnd) {
      elementDragEnd(event);
    }
  }
  static glassPaneUsageCount = 0;
  static glassPane = null;
  static documentForMouseOut = null;
  static rootForMouseOut = null;
};
function isBeingEdited(node) {
  if (!node || node.nodeType !== Node.ELEMENT_NODE) {
    return false;
  }
  const element = node;
  if (element.classList.contains("text-prompt") || element.nodeName === "INPUT" || element.nodeName === "TEXTAREA") {
    return true;
  }
  if (!elementsBeingEdited.size) {
    return false;
  }
  let currentElement = element;
  while (currentElement) {
    if (elementsBeingEdited.has(currentElement)) {
      return true;
    }
    currentElement = currentElement.parentElementOrShadowHost();
  }
  return false;
}
function isEditing() {
  if (elementsBeingEdited.size) {
    return true;
  }
  const focused = deepActiveElement(document);
  if (!focused) {
    return false;
  }
  return focused.classList.contains("text-prompt") || focused.nodeName === "INPUT" || focused.nodeName === "TEXTAREA" || (focused.contentEditable === "true" || focused.contentEditable === "plaintext-only");
}
function markBeingEdited(element, value) {
  if (value) {
    if (elementsBeingEdited.has(element)) {
      return false;
    }
    element.classList.add("being-edited");
    elementsBeingEdited.add(element);
  } else {
    if (!elementsBeingEdited.has(element)) {
      return false;
    }
    element.classList.remove("being-edited");
    elementsBeingEdited.delete(element);
  }
  return true;
}
function resetElementsBeingEditedForTest() {
  elementsBeingEdited.clear();
}
var elementsBeingEdited = /* @__PURE__ */ new Set();
var numberRegex = /^(-?(?:\d+(?:\.\d+)?|\.\d+))$/;
var StyleValueDelimiters = ` \xA0	
"':;,/()`;
function getValueModificationDirection(event) {
  let direction = null;
  if (event instanceof WheelEvent) {
    if (event.deltaY < 0 || event.deltaX < 0) {
      direction = "Up";
    } else if (event.deltaY > 0 || event.deltaX > 0) {
      direction = "Down";
    }
  } else if (event instanceof MouseEvent) {
    if (event.movementX < 0) {
      direction = "Down";
    } else if (event.movementX > 0) {
      direction = "Up";
    }
  } else if (event instanceof KeyboardEvent) {
    if (event.key === "ArrowUp" || event.key === "PageUp") {
      direction = "Up";
    } else if (event.key === "ArrowDown" || event.key === "PageDown") {
      direction = "Down";
    }
  }
  return direction;
}
function modifiedHexValue(hexString, event) {
  const direction = getValueModificationDirection(event);
  if (!direction) {
    return null;
  }
  const mouseEvent = event;
  const number = parseInt(hexString, 16);
  if (isNaN(number) || !isFinite(number)) {
    return null;
  }
  const hexStrLen = hexString.length;
  const channelLen = hexStrLen / 3;
  if (channelLen !== 1 && channelLen !== 2) {
    return null;
  }
  let delta = 0;
  if (KeyboardShortcut.eventHasCtrlEquivalentKey(mouseEvent)) {
    delta += Math.pow(16, channelLen * 2);
  }
  if (mouseEvent.shiftKey) {
    delta += Math.pow(16, channelLen);
  }
  if (mouseEvent.altKey) {
    delta += 1;
  }
  if (delta === 0) {
    delta = 1;
  }
  if (direction === "Down") {
    delta *= -1;
  }
  const maxValue = Math.pow(16, hexStrLen) - 1;
  const result = Platform17.NumberUtilities.clamp(number + delta, 0, maxValue);
  let resultString = result.toString(16).toUpperCase();
  for (let i = 0, lengthDelta = hexStrLen - resultString.length; i < lengthDelta; ++i) {
    resultString = "0" + resultString;
  }
  return resultString;
}
function modifiedFloatNumber(number, event, modifierMultiplier, range) {
  const direction = getValueModificationDirection(event);
  if (!direction) {
    return null;
  }
  const mouseEvent = event;
  let delta = mouseEvent.type === "mousemove" ? Math.abs(mouseEvent.movementX) : 1;
  if (KeyboardShortcut.eventHasCtrlEquivalentKey(mouseEvent)) {
    delta *= 100;
  } else if (mouseEvent.shiftKey) {
    delta *= 10;
  } else if (mouseEvent.altKey) {
    delta *= 0.1;
  }
  if (direction === "Down") {
    delta *= -1;
  }
  if (modifierMultiplier) {
    delta *= modifierMultiplier;
  }
  let result = Number((number + delta).toFixed(6));
  if (range?.min !== void 0) {
    result = Math.max(result, range.min);
  }
  if (range?.max !== void 0) {
    result = Math.min(result, range.max);
  }
  if (!String(result).match(numberRegex)) {
    return null;
  }
  return result;
}
function createReplacementString(wordString, event, customNumberHandler, stepping) {
  let prefix;
  let suffix;
  let number;
  let replacementString = null;
  let matches = /(.*#)([\da-fA-F]+)(.*)/.exec(wordString);
  if (matches?.length) {
    prefix = matches[1];
    suffix = matches[3];
    number = modifiedHexValue(matches[2], event);
    if (number !== null) {
      replacementString = prefix + number + suffix;
    }
  } else {
    matches = /(.*?)(-?(?:\d+(?:\.\d+)?|\.\d+))(.*)/.exec(wordString);
    if (matches?.length) {
      prefix = matches[1];
      suffix = matches[3];
      number = modifiedFloatNumber(parseFloat(matches[2]), event, stepping?.step, stepping?.range);
      if (number !== null) {
        replacementString = customNumberHandler ? customNumberHandler(prefix, number, suffix) : prefix + number + suffix;
      }
    }
  }
  return replacementString;
}
function isElementValueModification(event) {
  if (event instanceof MouseEvent) {
    const { type } = event;
    return type === "mousemove" || type === "wheel";
  }
  if (event instanceof KeyboardEvent) {
    const { key } = event;
    return key === "ArrowUp" || key === "ArrowDown" || key === "PageUp" || key === "PageDown";
  }
  return false;
}
function handleElementValueModifications(event, element, finishHandler, suggestionHandler, customNumberHandler) {
  if (!isElementValueModification(event)) {
    return false;
  }
  void VisualLogging15.logKeyDown(event.currentTarget, event, "element-value-modification");
  const selection = element.getComponentSelection();
  if (!selection?.rangeCount) {
    return false;
  }
  const selectionRange = selection.getRangeAt(0);
  if (!selectionRange.commonAncestorContainer.isSelfOrDescendant(element)) {
    return false;
  }
  const originalValue = element.textContent;
  const wordRange = rangeOfWord(selectionRange.startContainer, selectionRange.startOffset, StyleValueDelimiters, element);
  const wordString = wordRange.toString();
  if (suggestionHandler?.(wordString)) {
    return false;
  }
  const replacementString = createReplacementString(wordString, event, customNumberHandler);
  if (replacementString) {
    const replacementTextNode = document.createTextNode(replacementString);
    wordRange.deleteContents();
    wordRange.insertNode(replacementTextNode);
    const finalSelectionRange = document.createRange();
    finalSelectionRange.setStart(replacementTextNode, 0);
    finalSelectionRange.setEnd(replacementTextNode, replacementString.length);
    selection.removeAllRanges();
    selection.addRange(finalSelectionRange);
    event.handled = true;
    event.preventDefault();
    if (finishHandler) {
      finishHandler(originalValue || "", replacementString);
    }
    return true;
  }
  return false;
}
function openLinkExternallyLabel() {
  return i18nString13(UIStrings13.openInNewTab);
}
function copyLinkAddressLabel() {
  return i18nString13(UIStrings13.copyLinkAddress);
}
function copyFileNameLabel() {
  return i18nString13(UIStrings13.copyFileName);
}
function anotherProfilerActiveLabel() {
  return i18nString13(UIStrings13.anotherProfilerIsAlreadyActive);
}
function asyncFragmentLabel(stackTrace, asyncFragment) {
  const description = asyncFragment.description;
  if (!description) {
    return i18nString13(UIStrings13.asyncCall);
  }
  if (description === "Promise.resolve") {
    return i18nString13(UIStrings13.promiseResolvedAsync);
  }
  if (description === "Promise.reject") {
    return i18nString13(UIStrings13.promiseRejectedAsync);
  }
  if (description === "await") {
    const asyncFragments = stackTrace.asyncFragments;
    const index = asyncFragments.indexOf(asyncFragment);
    let previousFragment;
    if (index === 0) {
      previousFragment = stackTrace.syncFragment;
    } else if (index > 0) {
      previousFragment = asyncFragments[index - 1];
    }
    const lastPreviousFrame = previousFragment?.frames.at(-1);
    if (lastPreviousFrame) {
      const lastPreviousFrameName = beautifyFunctionName(lastPreviousFrame.name || "");
      return `await in ${lastPreviousFrameName}`;
    }
  }
  return description;
}
function addPlatformClass(element) {
  element.classList.add("platform-" + Host9.Platform.platform());
}
function installComponentRootStyles(element) {
  appendStyle(element, inspectorCommon_css_default);
  appendStyle(element, Buttons7.textButtonStyles);
  if (!Host9.Platform.isMac() && measuredScrollbarWidth(element.ownerDocument) === 0) {
    element.classList.add("overlay-scrollbar-enabled");
  }
}
function windowFocused(document2, event) {
  if (event.target instanceof Window && event.target.document.nodeType === Node.DOCUMENT_NODE) {
    document2.body.classList.remove("inactive");
  }
}
function windowBlurred(document2, event) {
  if (event.target instanceof Window && event.target.document.nodeType === Node.DOCUMENT_NODE) {
    document2.body.classList.add("inactive");
  }
}
var ElementFocusRestorer = class {
  element;
  previous;
  constructor(element) {
    this.element = element;
    this.previous = deepActiveElement(element.ownerDocument);
    element.focus();
  }
  restore() {
    if (!this.element) {
      return;
    }
    if (this.element.hasFocus() && this.previous) {
      this.previous.focus();
    }
    this.previous = null;
    this.element = null;
  }
};
function runCSSAnimationOnce(element, className) {
  function animationEndCallback() {
    element.classList.remove(className);
    element.removeEventListener("animationend", animationEndCallback, false);
    element.removeEventListener("animationcancel", animationEndCallback, false);
  }
  element.classList.toggle(
    className,
    /* force=*/
    false
  );
  element.addEventListener("animationend", animationEndCallback, false);
  element.addEventListener("animationcancel", animationEndCallback, false);
  element.classList.add(className);
}
var AnimateOnDirective = class extends Lit4.Directive.Directive {
  #previousValue = false;
  render(_condition, _className) {
    return void 0;
  }
  update(part, [condition, className]) {
    const el = part.element;
    if (condition && !this.#previousValue) {
      this.#animate(el, className);
    }
    this.#previousValue = condition;
  }
  #animate(el, className) {
    runCSSAnimationOnce(el, className);
  }
};
var animateOn = Lit4.Directive.directive(AnimateOnDirective);
function measurePreferredSize(element, containerElement) {
  const oldParent = element.parentElement;
  const oldNextSibling = element.nextSibling;
  containerElement = containerElement || element.ownerDocument.body;
  containerElement.appendChild(element);
  element.positionAt(0, 0);
  const result = element.getBoundingClientRect();
  element.positionAt(void 0, void 0);
  if (oldParent) {
    oldParent.insertBefore(element, oldNextSibling);
  } else {
    element.remove();
  }
  return new Geometry5.Size(result.width, result.height);
}
var InvokeOnceHandlers = class {
  handlers;
  autoInvoke;
  constructor(autoInvoke) {
    this.handlers = null;
    this.autoInvoke = autoInvoke;
  }
  add(object, method) {
    if (!this.handlers) {
      this.handlers = /* @__PURE__ */ new Map();
      if (this.autoInvoke) {
        this.scheduleInvoke();
      }
    }
    let methods = this.handlers.get(object);
    if (!methods) {
      methods = /* @__PURE__ */ new Set();
      this.handlers.set(object, methods);
    }
    methods.add(method);
  }
  scheduleInvoke() {
    if (this.handlers) {
      requestAnimationFrame(this.invoke.bind(this));
    }
  }
  invoke() {
    const handlers = this.handlers;
    this.handlers = null;
    if (handlers) {
      for (const [object, methods] of handlers) {
        for (const method of methods) {
          method.call(object);
        }
      }
    }
  }
};
var coalescingLevel = 0;
var postUpdateHandlers = null;
function startBatchUpdate() {
  if (!coalescingLevel++) {
    postUpdateHandlers = new InvokeOnceHandlers(false);
  }
}
function endBatchUpdate() {
  if (--coalescingLevel) {
    return;
  }
  if (postUpdateHandlers) {
    postUpdateHandlers.scheduleInvoke();
    postUpdateHandlers = null;
  }
}
var LongClickController = class _LongClickController {
  element;
  callback;
  editKey;
  longClickData;
  longClickInterval;
  constructor(element, callback, isEditKeyFunc = (event) => Platform17.KeyboardUtilities.isEnterOrSpaceKey(event)) {
    this.element = element;
    this.callback = callback;
    this.editKey = isEditKeyFunc;
    this.enable();
  }
  reset() {
    if (this.longClickInterval) {
      clearInterval(this.longClickInterval);
      delete this.longClickInterval;
    }
  }
  enable() {
    if (this.longClickData) {
      return;
    }
    const boundKeyDown = keyDown.bind(this);
    const boundKeyUp = keyUp.bind(this);
    const boundMouseDown = mouseDown.bind(this);
    const boundMouseUp = mouseUp.bind(this);
    const boundReset = this.reset.bind(this);
    this.element.addEventListener("keydown", boundKeyDown, false);
    this.element.addEventListener("keyup", boundKeyUp, false);
    this.element.addEventListener("pointerdown", boundMouseDown, false);
    this.element.addEventListener("pointerout", boundReset, false);
    this.element.addEventListener("pointerup", boundMouseUp, false);
    this.element.addEventListener("click", boundReset, true);
    this.longClickData = { mouseUp: boundMouseUp, mouseDown: boundMouseDown, reset: boundReset };
    function keyDown(e) {
      if (this.editKey(e)) {
        const callback = this.callback;
        this.longClickInterval = window.setTimeout(callback.bind(null, e), _LongClickController.TIME_MS);
      }
    }
    function keyUp(e) {
      if (this.editKey(e)) {
        this.reset();
      }
    }
    function mouseDown(e) {
      if (e.which !== 1) {
        return;
      }
      const callback = this.callback;
      this.longClickInterval = window.setTimeout(callback.bind(null, e), _LongClickController.TIME_MS);
    }
    function mouseUp(e) {
      if (e.which !== 1) {
        return;
      }
      this.reset();
    }
  }
  dispose() {
    if (!this.longClickData) {
      return;
    }
    this.element.removeEventListener("pointerdown", this.longClickData.mouseDown, false);
    this.element.removeEventListener("pointerout", this.longClickData.reset, false);
    this.element.removeEventListener("pointerup", this.longClickData.mouseUp, false);
    this.element.addEventListener("click", this.longClickData.reset, true);
    delete this.longClickData;
  }
  static TIME_MS = 200;
};
function initializeUIUtils(document2) {
  document2.body.classList.toggle("inactive", !document2.hasFocus());
  if (document2.defaultView) {
    document2.defaultView.addEventListener("focus", windowFocused.bind(void 0, document2), false);
    document2.defaultView.addEventListener("blur", windowBlurred.bind(void 0, document2), false);
  }
  document2.addEventListener("focus", focusChanged.bind(void 0), true);
  const body = document2.body;
  GlassPane.setContainer(body);
}
function beautifyFunctionName(name) {
  return name || i18nString13(UIStrings13.anonymous);
}
var createTextChild = (element, text) => {
  const textNode = element.ownerDocument.createTextNode(text);
  element.appendChild(textNode);
  return textNode;
};
var createTextChildren = (element, ...childrenText) => {
  for (const child of childrenText) {
    createTextChild(element, child);
  }
};
function createTextButton(text, clickHandler, opts) {
  const button = new Buttons7.Button.Button();
  if (opts?.className) {
    button.className = opts.className;
  }
  button.textContent = text;
  button.iconName = opts?.icon;
  button.variant = opts?.variant ? opts.variant : Buttons7.Button.Variant.OUTLINED;
  if (clickHandler) {
    button.addEventListener("click", clickHandler);
    button.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === "Space") {
        event.stopImmediatePropagation();
      }
    });
  }
  if (opts?.jslogContext) {
    button.setAttribute("jslog", `${VisualLogging15.action().track({ click: true }).context(opts.jslogContext)}`);
  }
  if (opts?.title) {
    button.setAttribute("title", opts.title);
  }
  button.type = "button";
  return button;
}
function createInput(className, type, jslogContext) {
  const element = document.createElement("input");
  if (className) {
    element.className = className;
  }
  element.spellcheck = false;
  element.classList.add("harmony-input");
  if (type) {
    element.type = type;
  }
  if (jslogContext) {
    element.setAttribute(
      "jslog",
      `${VisualLogging15.textField().track({ keydown: "Enter", change: true }).context(jslogContext)}`
    );
  }
  return element;
}
function createSelect(name, options) {
  const select = document.createElement("select");
  setLabel(select, name);
  for (const option of options) {
    if (option instanceof Map) {
      for (const [key, value] of option) {
        const optGroup = select.createChild("optgroup");
        optGroup.label = key;
        for (const child of value) {
          if (typeof child === "string") {
            optGroup.appendChild(createOption(child, child, Platform17.StringUtilities.toKebabCase(child)));
          }
        }
      }
    } else if (typeof option === "string") {
      select.add(createOption(option, option, Platform17.StringUtilities.toKebabCase(option)));
    }
  }
  return select;
}
function createOption(title, value, jslogContext) {
  const result = new Option(title, value || title);
  if (jslogContext) {
    result.setAttribute("jslog", `${VisualLogging15.item(jslogContext).track({ click: true })}`);
  }
  return result;
}
function createLabel(title, className, associatedControl) {
  const element = document.createElement("label");
  if (className) {
    element.className = className;
  }
  element.textContent = title;
  if (associatedControl) {
    bindLabelToControl(element, associatedControl);
  }
  return element;
}
function createIconLabel(options) {
  const element = document.createElement("dt-icon-label");
  if (options.title) {
    element.createChild("span").textContent = options.title;
  }
  element.data = {
    iconName: options.iconName,
    color: options.color ?? "var(--icon-default)",
    width: options.width ?? "14px",
    height: options.height ?? "14px"
  };
  return element;
}
function createRadioButton(name, title, jslogContext) {
  const label = document.createElement("label");
  const radio = label.createChild("input");
  radio.type = "radio";
  radio.name = name;
  radio.setAttribute("jslog", `${VisualLogging15.toggle().track({ change: true }).context(jslogContext)}`);
  createTextChild(label, title);
  return { label, radio };
}
function createSlider(min, max, tabIndex) {
  const element = document.createElement("input");
  element.type = "range";
  element.min = String(min);
  element.max = String(max);
  element.tabIndex = tabIndex;
  return element;
}
function setTitle(element, title) {
  setLabel(element, title);
  Tooltip.install(element, title);
}
var CheckboxLabel = class _CheckboxLabel extends HTMLElement {
  static observedAttributes = ["checked", "disabled", "indeterminate", "name", "title", "aria-label", "small", "jslogcontext"];
  #shadowRoot;
  #checkboxElement;
  #textElement;
  constructor() {
    super();
    _CheckboxLabel.lastId = _CheckboxLabel.lastId + 1;
    const id2 = "ui-checkbox-label" + _CheckboxLabel.lastId;
    this.#shadowRoot = createShadowRootWithCoreStyles(this, { cssFile: checkboxTextLabel_css_default, delegatesFocus: true });
    this.#checkboxElement = this.#shadowRoot.createChild("input");
    this.#checkboxElement.type = "checkbox";
    this.#checkboxElement.setAttribute("id", id2);
    this.#checkboxElement.addEventListener("change", () => this.dispatchEvent(new Event("change")));
    this.#textElement = this.#shadowRoot.createChild("label", "devtools-checkbox-text");
    this.#textElement.setAttribute("for", id2);
    this.#textElement.addEventListener("click", (e) => e.stopPropagation());
    this.#textElement.createChild("slot");
  }
  static create(title, checked, subtitle, jslogContext, small, tooltip) {
    const element = document.createElement("devtools-checkbox");
    element.#checkboxElement.checked = Boolean(checked);
    if (jslogContext) {
      element.jslogContext = jslogContext;
    }
    if (title !== void 0) {
      element.#textElement.textContent = title;
      if (subtitle !== void 0) {
        element.#textElement.createChild("div", "devtools-checkbox-subtitle").textContent = subtitle;
      }
    }
    const inputTooltip = tooltip ?? title;
    if (inputTooltip) {
      element.#checkboxElement.title = inputTooltip;
      element.#checkboxElement.setAttribute("aria-description", inputTooltip);
    }
    element.#checkboxElement.classList.toggle("small", small);
    return element;
  }
  attributeChangedCallback(name, oldValue, newValue) {
    if (name === "checked") {
      this.#checkboxElement.checked = newValue !== null;
    } else if (name === "disabled") {
      this.#checkboxElement.disabled = newValue !== null;
    } else if (name === "indeterminate") {
      this.#checkboxElement.indeterminate = newValue !== null;
    } else if (name === "name") {
      this.#checkboxElement.name = newValue ?? "";
    } else if (name === "title") {
      this.#checkboxElement.title = newValue ?? "";
      this.#textElement.title = newValue ?? "";
    } else if (name === "aria-label") {
      this.#checkboxElement.ariaLabel = newValue;
    } else if (name === "small") {
      this.#checkboxElement.classList.toggle("small", newValue !== null);
    } else if (name === "jslogcontext" && oldValue !== newValue) {
      const oldCheckbox = this.#checkboxElement;
      const hadFocus = this.shadowRoot?.activeElement === oldCheckbox;
      const newCheckbox = oldCheckbox.cloneNode(false);
      newCheckbox.checked = oldCheckbox.checked;
      newCheckbox.disabled = oldCheckbox.disabled;
      newCheckbox.indeterminate = oldCheckbox.indeterminate;
      if (newValue) {
        newCheckbox.setAttribute("jslog", `${VisualLogging15.toggle().track({ change: true }).context(newValue)}`);
      } else {
        newCheckbox.removeAttribute("jslog");
      }
      newCheckbox.addEventListener("change", () => this.dispatchEvent(new Event("change")));
      oldCheckbox.replaceWith(newCheckbox);
      this.#checkboxElement = newCheckbox;
      if (hadFocus) {
        newCheckbox.focus();
      }
    }
  }
  getLabelText() {
    return this.#textElement.textContent;
  }
  setLabelText(content) {
    this.#textElement.textContent = content;
  }
  get ariaLabel() {
    return this.#checkboxElement.ariaLabel;
  }
  set ariaLabel(ariaLabel) {
    this.setAttribute("aria-label", ariaLabel);
  }
  get checked() {
    return this.#checkboxElement.checked;
  }
  set checked(checked) {
    this.#checkboxElement.checked = Boolean(checked);
    this.toggleAttribute("checked", Boolean(checked));
  }
  get small() {
    return this.hasAttribute("small");
  }
  set small(small) {
    this.toggleAttribute("small", small);
  }
  set disabled(disabled) {
    this.toggleAttribute("disabled", disabled);
  }
  get disabled() {
    return this.#checkboxElement.disabled;
  }
  set indeterminate(indeterminate) {
    this.#checkboxElement.indeterminate = Boolean(indeterminate);
    this.toggleAttribute("indeterminate", Boolean(indeterminate));
  }
  get indeterminate() {
    return this.#checkboxElement.indeterminate;
  }
  set title(title) {
    this.setAttribute("title", title);
  }
  get title() {
    return this.#checkboxElement.title;
  }
  set name(name) {
    this.setAttribute("name", name);
  }
  get name() {
    return this.#checkboxElement.name;
  }
  set jslogContext(jslogContext) {
    if (jslogContext) {
      this.setAttribute("jslogcontext", jslogContext);
    } else {
      this.removeAttribute("jslogcontext");
    }
  }
  get jslogContext() {
    return this.getAttribute("jslogcontext");
  }
  click() {
    this.#checkboxElement.click();
  }
  /** Only to be used when the checkbox label is 'generated' (a regex, a className, etc). Most checkboxes should be create()'d with UIStrings */
  static createWithStringLiteral(title, checked, jslogContext, small) {
    const stringLiteral = title;
    return _CheckboxLabel.create(stringLiteral, checked, void 0, jslogContext, small);
  }
  static lastId = 0;
};
customElements.define("devtools-checkbox", CheckboxLabel);
var DevToolsIconLabel = class extends HTMLElement {
  #icon;
  constructor() {
    super();
    const root = createShadowRootWithCoreStyles(this);
    this.#icon = new Icon2();
    this.#icon.style.setProperty("margin-right", "4px");
    this.#icon.style.setProperty("vertical-align", "baseline");
    root.appendChild(this.#icon);
    root.createChild("slot");
  }
  set data(data) {
    this.#icon.data = data;
    if (data.height === "14px") {
      this.#icon.style.setProperty("margin-bottom", "-2px");
    } else if (data.height === "20px") {
      this.#icon.style.setProperty("margin-bottom", "2px");
    }
  }
};
customElements.define("dt-icon-label", DevToolsIconLabel);
var DevToolsSmallBubble = class extends HTMLElement {
  textElement;
  constructor() {
    super();
    const root = createShadowRootWithCoreStyles(this, { cssFile: smallBubble_css_default });
    this.textElement = root.createChild("div");
    this.textElement.className = "info";
    this.textElement.createChild("slot").name = "icon";
    this.textElement.createChild("span").createChild("slot");
  }
  set type(type) {
    this.textElement.className = type;
  }
};
customElements.define("dt-small-bubble", DevToolsSmallBubble);
var DevToolsCloseButton = class extends HTMLElement {
  #button;
  constructor() {
    super();
    const root = createShadowRootWithCoreStyles(this);
    this.#button = new Buttons7.Button.Button();
    this.#button.data = { variant: Buttons7.Button.Variant.ICON, iconName: "cross" };
    this.#button.classList.add("close-button");
    this.#button.setAttribute("jslog", `${VisualLogging15.close().track({ click: true })}`);
    Tooltip.install(this.#button, i18nString13(UIStrings13.close));
    setLabel(this.#button, i18nString13(UIStrings13.close));
    root.appendChild(this.#button);
  }
  setAccessibleName(name) {
    setLabel(this.#button, name);
  }
  setSize(size) {
    this.#button.size = size;
  }
  set size(size) {
    this.setSize(size);
  }
  setTabbable(tabbable) {
    if (tabbable) {
      this.#button.tabIndex = 0;
    } else {
      this.#button.tabIndex = -1;
    }
  }
  set tabbable(tabbable) {
    this.setTabbable(tabbable);
  }
  focus() {
    this.#button.focus();
  }
};
customElements.define("dt-close-button", DevToolsCloseButton);
function bindInput(input, apply, validate, numeric, modifierMultiplier) {
  const onFocus = input.select.bind(input);
  input.addEventListener("change", onChange, false);
  input.addEventListener("input", onInput, false);
  input.addEventListener("keydown", onKeyDown, false);
  input.addEventListener("focus", onFocus, false);
  function onInput() {
    input.classList.toggle("error-input", !validate(input.value));
  }
  function onChange() {
    const valid = validate(input.value);
    input.classList.toggle("error-input", !valid);
    if (valid) {
      apply(input.value);
    }
  }
  function onKeyDown(event) {
    if (event.key === "Enter" && !event.isComposing) {
      const valid2 = validate(input.value);
      if (valid2) {
        apply(input.value);
      }
      event.preventDefault();
      return;
    }
    if (!numeric) {
      return;
    }
    const value = modifiedFloatNumber(parseFloat(input.value), event, modifierMultiplier);
    if (value === null) {
      return;
    }
    const stringValue = String(value);
    const valid = validate(stringValue);
    if (valid) {
      setValue(stringValue);
    }
    event.preventDefault();
  }
  function setValue(value) {
    if (value === input.value) {
      return;
    }
    const valid = validate(value);
    input.classList.toggle("error-input", !valid);
    input.value = value;
  }
  function cleanup() {
    input.removeEventListener("change", onChange, false);
    input.removeEventListener("input", onInput, false);
    input.removeEventListener("keydown", onKeyDown, false);
    input.removeEventListener("focus", onFocus, false);
  }
  return { setValue, cleanup };
}
function trimText(context, text, maxWidth, trimFunction) {
  const maxLength = 200;
  if (maxWidth <= 10) {
    return "";
  }
  if (text.length > maxLength) {
    text = trimFunction(text, maxLength);
  }
  const textWidth = measureTextWidth(context, text);
  if (textWidth <= maxWidth) {
    return text;
  }
  let l = 0;
  let r = text.length;
  let lv = 0;
  let rv = textWidth;
  while (l < r && lv !== rv && lv !== maxWidth) {
    const m = Math.ceil(l + (r - l) * (maxWidth - lv) / (rv - lv));
    const mv = measureTextWidth(context, trimFunction(text, m));
    if (mv <= maxWidth) {
      l = m;
      lv = mv;
    } else {
      r = m - 1;
      rv = mv;
    }
  }
  text = trimFunction(text, l);
  return text !== "\u2026" ? text : "";
}
function trimTextMiddle(context, text, maxWidth) {
  return trimText(context, text, maxWidth, (text2, width) => Platform17.StringUtilities.trimMiddle(text2, width));
}
function trimTextEnd(context, text, maxWidth) {
  return trimText(context, text, maxWidth, (text2, width) => Platform17.StringUtilities.trimEndWithMaxLength(text2, width));
}
function measureTextWidth(context, text) {
  const maxCacheableLength = 200;
  if (text.length > maxCacheableLength) {
    return context.measureText(text).width;
  }
  if (!measureTextWidthCache) {
    measureTextWidthCache = /* @__PURE__ */ new Map();
  }
  const font = context.font;
  let textWidths = measureTextWidthCache.get(font);
  if (!textWidths) {
    textWidths = /* @__PURE__ */ new Map();
    measureTextWidthCache.set(font, textWidths);
  }
  let width = textWidths.get(text);
  if (!width) {
    width = context.measureText(text).width;
    textWidths.set(text, width);
  }
  return width;
}
var measureTextWidthCache = null;
function loadImage(url) {
  return new Promise((fulfill) => {
    const image = new Image();
    image.addEventListener("load", () => fulfill(image));
    image.addEventListener("error", () => fulfill(null));
    image.src = url;
  });
}
function createFileSelectorElement(callback, accept) {
  const fileSelectorElement = document.createElement("input");
  fileSelectorElement.type = "file";
  if (accept) {
    fileSelectorElement.setAttribute("accept", accept);
  }
  fileSelectorElement.style.display = "none";
  fileSelectorElement.tabIndex = -1;
  fileSelectorElement.addEventListener("change", () => {
    if (fileSelectorElement.files?.length) {
      callback(fileSelectorElement.files[0]);
    }
  });
  fileSelectorElement.addEventListener("click", () => {
    fileSelectorElement.value = "";
  });
  return fileSelectorElement;
}
var MaxLengthForDisplayedURLs = 150;
var MaxLengthForDisplayedURLsInConsole = 40;
var MessageDialog = class {
  static async show(header, message, where, jslogContext) {
    const dialog3 = new Dialog(jslogContext);
    dialog3.setSizeBehavior("MeasureContent" /* MEASURE_CONTENT */);
    dialog3.setDimmed(true);
    const shadowRoot = createShadowRootWithCoreStyles(dialog3.contentElement, { cssFile: confirmDialog_css_default });
    const content = shadowRoot.createChild("div", "widget");
    await new Promise((resolve) => {
      const okButton = createTextButton(
        i18nString13(UIStrings13.ok),
        resolve,
        { jslogContext: "confirm", variant: Buttons7.Button.Variant.PRIMARY }
      );
      content.createChild("span", "header").textContent = header;
      content.createChild("div", "message").createChild("span").textContent = message;
      content.createChild("div", "button").appendChild(okButton);
      dialog3.setOutsideClickCallback((event) => {
        event.consume();
        resolve(void 0);
      });
      dialog3.show(where);
      okButton.focus();
    });
    dialog3.hide();
  }
};
var ConfirmDialog = class {
  static async show(message, header, where, options) {
    const dialog3 = new Dialog(options?.jslogContext);
    dialog3.setSizeBehavior("MeasureContent" /* MEASURE_CONTENT */);
    dialog3.setDimmed(true);
    setLabel(dialog3.contentElement, message);
    const shadowRoot = createShadowRootWithCoreStyles(dialog3.contentElement, { cssFile: confirmDialog_css_default });
    const content = shadowRoot.createChild("div", "widget");
    if (header) {
      content.createChild("span", "header").textContent = header;
    }
    content.createChild("div", "message").createChild("span").textContent = message;
    const buttonsBar = content.createChild("div", "button");
    const result = await new Promise((resolve) => {
      const okButton = createTextButton(
        /* text= */
        options?.okButtonLabel || i18nString13(UIStrings13.ok),
        /* clickHandler= */
        () => resolve(true),
        { jslogContext: "confirm", variant: Buttons7.Button.Variant.PRIMARY }
      );
      buttonsBar.appendChild(okButton);
      buttonsBar.appendChild(createTextButton(
        options?.cancelButtonLabel || i18nString13(UIStrings13.cancel),
        () => resolve(false),
        { jslogContext: "cancel" }
      ));
      dialog3.setOutsideClickCallback((event) => {
        event.consume();
        resolve(false);
      });
      dialog3.show(where instanceof Widget ? where.element : where);
      okButton.focus();
    });
    dialog3.hide();
    return result;
  }
};
function formatTimestamp(timestamp, full) {
  const date = new Date(timestamp);
  const yymmdd = date.getFullYear() + "-" + leadZero(date.getMonth() + 1, 2) + "-" + leadZero(date.getDate(), 2);
  const hhmmssfff = leadZero(date.getHours(), 2) + ":" + leadZero(date.getMinutes(), 2) + ":" + leadZero(date.getSeconds(), 2) + "." + leadZero(date.getMilliseconds(), 3);
  return full ? yymmdd + " " + hhmmssfff : hhmmssfff;
  function leadZero(value, length) {
    const valueString = String(value);
    return valueString.padStart(length, "0");
  }
}
var isScrolledToBottom = (element) => {
  return Math.abs(element.scrollTop + element.clientHeight - element.scrollHeight) <= 2;
};
function createSVGChild(element, childType, className) {
  const child = element.ownerDocument.createElementNS("http://www.w3.org/2000/svg", childType);
  if (className) {
    child.setAttribute("class", className);
  }
  element.appendChild(child);
  return child;
}
var enclosingNodeOrSelfWithNodeNameInArray = (initialNode, nameArray) => {
  let node = initialNode;
  for (; node && node !== initialNode.ownerDocument; node = node.parentNodeOrShadowHost()) {
    for (let i = 0; i < nameArray.length; ++i) {
      if (node.nodeName.toLowerCase() === nameArray[i].toLowerCase()) {
        return node;
      }
    }
  }
  return null;
};
var enclosingNodeOrSelfWithNodeName = function(node, nodeName) {
  return enclosingNodeOrSelfWithNodeNameInArray(node, [nodeName]);
};
var deepElementFromPoint = (document2, x, y) => {
  let container = document2;
  let node = null;
  while (container) {
    const innerNode = container.elementFromPoint(x, y);
    if (!innerNode || node === innerNode) {
      break;
    }
    node = innerNode;
    container = node.shadowRoot;
  }
  return node;
};
var deepElementFromEvent = (ev) => {
  const event = ev;
  if (!event.pageX && !event.pageY && !event.clientX && !event.clientY && !event.movementX && !event.movementY) {
    if (typeof ev.composedPath !== "function") {
      return null;
    }
    return ev.composedPath().find((node) => node instanceof Element) ?? null;
  }
  const root = event.target && event.target.getComponentRoot();
  return root ? deepElementFromPoint(root, event.pageX, event.pageY) : null;
};
function updateWidgetfocusWidgetForNode(node) {
  while (node) {
    if (Widget.get(node)) {
      break;
    }
    node = node.parentNodeOrShadowHost();
  }
  if (!node) {
    return;
  }
  let widget2 = Widget.get(node);
  while (widget2?.parentWidget()) {
    const parentWidget = widget2.parentWidget();
    if (!parentWidget) {
      break;
    }
    parentWidget.setDefaultFocusedChild(widget2);
    widget2 = parentWidget;
  }
}
function focusChanged(event) {
  const target = event.target;
  const document2 = target ? target.ownerDocument : null;
  const element = document2 ? deepActiveElement(document2) : null;
  updateWidgetfocusWidgetForNode(element);
}
function createShadowRootWithCoreStyles(element, options) {
  const cssFile = options?.cssFile;
  const delegatesFocus = options?.delegatesFocus;
  const shadowRoot = element.attachShadow({ mode: "open", delegatesFocus });
  appendStyle(shadowRoot, inspectorCommon_css_default, Buttons7.textButtonStyles);
  if (Array.isArray(cssFile)) {
    appendStyle(shadowRoot, ...cssFile);
  } else if (cssFile) {
    appendStyle(shadowRoot, cssFile);
  }
  shadowRoot.addEventListener("focus", focusChanged, true);
  return shadowRoot;
}
var cachedMeasuredScrollbarWidth;
function resetMeasuredScrollbarWidthForTest() {
  cachedMeasuredScrollbarWidth = void 0;
}
function measuredScrollbarWidth(document2) {
  if (typeof cachedMeasuredScrollbarWidth === "number") {
    return cachedMeasuredScrollbarWidth;
  }
  if (!document2) {
    return 16;
  }
  const scrollDiv = document2.createElement("div");
  const innerDiv = document2.createElement("div");
  scrollDiv.setAttribute("style", "display: block; width: 100px; height: 100px; overflow: scroll;");
  innerDiv.setAttribute("style", "height: 200px");
  scrollDiv.appendChild(innerDiv);
  document2.body.appendChild(scrollDiv);
  cachedMeasuredScrollbarWidth = scrollDiv.offsetWidth - scrollDiv.clientWidth;
  document2.body.removeChild(scrollDiv);
  return cachedMeasuredScrollbarWidth;
}
var MAX_DISPLAY_COUNT = 10;
var MAX_DURATION = 60 * 24 * 60 * 60 * 1e3;
var MAX_INTERACTION_COUNT = 2;
var PromotionManager = class _PromotionManager {
  static #instance;
  static instance() {
    if (!_PromotionManager.#instance) {
      _PromotionManager.#instance = new _PromotionManager();
    }
    return _PromotionManager.#instance;
  }
  getPromotionDisplayState(id2) {
    const displayStateString = localStorage.getItem(id2);
    return displayStateString ? JSON.parse(displayStateString) : null;
  }
  setPromotionDisplayState(id2, promotionDisplayState) {
    localStorage.setItem(id2, JSON.stringify(promotionDisplayState));
  }
  registerPromotion(id2) {
    this.setPromotionDisplayState(id2, {
      displayCount: 0,
      firstRegistered: Date.now(),
      featureInteractionCount: 0
    });
  }
  recordPromotionShown(id2) {
    const displayState = this.getPromotionDisplayState(id2);
    if (!displayState) {
      throw new Error(`Cannot record promotion shown for unregistered promotion ${id2}`);
    }
    this.setPromotionDisplayState(id2, {
      ...displayState,
      displayCount: displayState.displayCount + 1
    });
  }
  canShowPromotion(id2) {
    const displayState = this.getPromotionDisplayState(id2);
    if (!displayState) {
      this.registerPromotion(id2);
      return true;
    }
    return displayState.displayCount < MAX_DISPLAY_COUNT && Date.now() - displayState.firstRegistered < MAX_DURATION && displayState.featureInteractionCount < MAX_INTERACTION_COUNT;
  }
  recordFeatureInteraction(id2) {
    const displayState = this.getPromotionDisplayState(id2);
    if (!displayState) {
      throw new Error(`Cannot record feature interaction for unregistered promotion ${id2}`);
    }
    this.setPromotionDisplayState(id2, {
      ...displayState,
      featureInteractionCount: displayState.featureInteractionCount + 1
    });
  }
  maybeShowPromotion(id2) {
    if (this.canShowPromotion(id2)) {
      this.recordPromotionShown(id2);
      return true;
    }
    return false;
  }
};
function maybeCreateNewBadge(promotionId) {
  const promotionManager = PromotionManager.instance();
  if (promotionManager.maybeShowPromotion(promotionId)) {
    return html10`<div class="new-badge" jslog=${VisualLogging15.badge("new-badge")}>${i18nString13(UIStrings13.new)}</div>`;
  }
  return void 0;
}
function bindToAction(actionName, options) {
  const action6 = ActionRegistry.instance().getAction(actionName);
  let setEnabled;
  let toggled;
  let longClickController = null;
  function actionEnabledChanged(event) {
    setEnabled(event.data);
  }
  return Directives6.ref((e) => {
    if (!e || !(e instanceof Buttons7.Button.Button)) {
      action6.removeEventListener("Enabled" /* ENABLED */, actionEnabledChanged);
      action6.removeEventListener("Toggled" /* TOGGLED */, toggled);
      longClickController?.dispose();
      longClickController = null;
      return;
    }
    setEnabled = (enabled) => {
      e.disabled = Boolean(options?.disabled) || !enabled;
    };
    action6.addEventListener("Enabled" /* ENABLED */, actionEnabledChanged);
    const toggleable = action6.toggleable();
    const title = action6.title();
    const iconName = action6.icon() ?? "";
    const jslogContext = e.hasAttribute("jslog") ? void 0 : action6.id();
    const toggledIconName = action6.toggledIcon() ?? iconName;
    const toggleType = action6.toggleWithRedColor() ? Buttons7.Button.ToggleType.RED : Buttons7.Button.ToggleType.PRIMARY;
    const hasContentChildren = Array.from(e.childNodes).some((node) => !(node instanceof Buttons7.Button.Button) && (node.nodeType !== Node.TEXT_NODE || Boolean(node.textContent?.trim())));
    const updateLongClickOptions = () => {
      const optionButtons = Array.from(e.querySelectorAll("devtools-button"));
      if (optionButtons.length > 0 && (!toggleable || action6.toggled())) {
        if (!longClickController) {
          longClickController = new LongClickController(e, showOptions);
          e.longClickable = true;
        }
      } else if (longClickController) {
        longClickController.dispose();
        longClickController = null;
        e.longClickable = false;
      }
    };
    function showOptions() {
      if (!(e instanceof Buttons7.Button.Button)) {
        return;
      }
      let buttons = [...e.querySelectorAll("devtools-button"), e];
      const document2 = e.ownerDocument;
      document2.documentElement.addEventListener("mouseup", mouseUp, false);
      const optionsGlassPane = new GlassPane();
      optionsGlassPane.setPointerEventsBehavior("BlockedByGlassPane" /* BLOCKED_BY_GLASS_PANE */);
      optionsGlassPane.show(document2);
      const optionsBar = optionsGlassPane.contentElement.createChild("devtools-toolbar");
      optionsBar.floating = true;
      const buttonHeight = 26;
      const hostButtonPosition = e.boxInWindow().relativeToElement(GlassPane.container(document2));
      const topNotBottom = hostButtonPosition.y + buttonHeight * buttons.length < document2.documentElement.offsetHeight;
      if (topNotBottom) {
        buttons = buttons.reverse();
      }
      optionsBar.style.height = buttonHeight * buttons.length + "px";
      if (topNotBottom) {
        optionsBar.style.top = hostButtonPosition.y - 5 + "px";
      } else {
        optionsBar.style.top = hostButtonPosition.y - buttonHeight * (buttons.length - 1) - 6 + "px";
      }
      optionsBar.style.left = hostButtonPosition.x - 5 + "px";
      const buttonClones = [];
      for (const button of buttons) {
        const clone = button.cloneNode(false);
        clone.longClickable = false;
        clone.classList.add("toolbar-button");
        clone.addEventListener("mousemove", mouseOver, false);
        clone.addEventListener("mouseout", mouseOut, false);
        optionsBar.appendChild(clone);
        buttonClones.push(clone);
      }
      const hostButtonIndex = topNotBottom ? 0 : buttons.length - 1;
      buttonClones[hostButtonIndex].classList.add("emulate-active");
      function mouseOver(ev) {
        if (ev.which !== 1) {
          return;
        }
        if (ev.target instanceof HTMLElement) {
          const buttonElement = ev.target.enclosingNodeOrSelfWithClass("toolbar-button");
          buttonElement?.classList.add("emulate-active");
        }
      }
      function mouseOut(ev) {
        if (ev.which !== 1) {
          return;
        }
        if (ev.target instanceof HTMLElement) {
          const buttonElement = ev.target.enclosingNodeOrSelfWithClass("toolbar-button");
          buttonElement?.classList.remove("emulate-active");
        }
      }
      function mouseUp(ev) {
        if (ev.which !== 1) {
          return;
        }
        optionsGlassPane.hide();
        document2.documentElement.removeEventListener("mouseup", mouseUp, false);
        for (let i = 0; i < buttonClones.length; ++i) {
          if (buttonClones[i].classList.contains("emulate-active")) {
            buttonClones[i].classList.remove("emulate-active");
            buttons[i].click();
            break;
          }
        }
      }
    }
    if (hasContentChildren) {
      e.jslogContext = jslogContext;
      updateLongClickOptions();
    } else if (toggleable) {
      toggled = () => {
        e.toggled = action6.toggled();
        updateLongClickOptions();
        if (action6.title()) {
          setLabel(e, action6.title());
          e.accessibleLabel = action6.title();
          Tooltip.installWithActionBinding(e, action6.title(), action6.id());
        }
      };
      action6.addEventListener("Toggled" /* TOGGLED */, toggled);
      e.data = {
        jslogContext,
        title,
        accessibleLabel: title,
        variant: Buttons7.Button.Variant.ICON_TOGGLE,
        iconName,
        toggledIconName,
        toggleType,
        toggled: action6.toggled(),
        toggleOnClick: false
      };
      toggled();
    } else if (iconName) {
      e.data = { iconName, jslogContext, title, accessibleLabel: title, variant: Buttons7.Button.Variant.ICON };
      if (title) {
        setLabel(e, title);
        Tooltip.installWithActionBinding(e, title, action6.id());
      }
      updateLongClickOptions();
    } else {
      e.data = { jslogContext, title, accessibleLabel: title, variant: Buttons7.Button.Variant.TEXT };
      if (title) {
        setLabel(e, title);
      }
      updateLongClickOptions();
    }
    setEnabled(action6.enabled());
    e.onclick = () => action6.execute();
  });
}
var cloneCustomElement = (element, deep) => {
  const clone = document.createElement(element.localName);
  for (const attribute of element.attributes) {
    clone.setAttribute(attribute.name, attribute.value);
  }
  if (deep) {
    for (const child of element.childNodes) {
      clone.appendChild(child.cloneNode(deep));
    }
  }
  return clone;
};
var UIUtilsWidgetDirective = class extends WidgetDirective {
  #renderedElement;
  #lastWidgetClass;
  #lastKey;
  update(part, args) {
    const [widgetClass, widgetParams] = args;
    if (part.type === Lit4.Directive.PartType.ELEMENT) {
      const element = part.element;
      this.#updateElementAndClones(element, widgetClass, widgetParams);
      return Lit4.nothing;
    }
    if (part.type === Lit4.Directive.PartType.CHILD) {
      let classChanged = false;
      if (this.#lastWidgetClass !== widgetClass) {
        this.#lastWidgetClass = widgetClass;
        const newKey = (
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          Widget.isPrototypeOf(widgetClass) ? widgetClass : widgetClass.toString()
        );
        if (this.#lastKey !== newKey) {
          this.#lastKey = newKey;
          classChanged = true;
        }
      }
      if (!this.#renderedElement || classChanged) {
        this.#renderedElement = document.createElement("devtools-widget");
        this.#updateElementAndClones(this.#renderedElement, widgetClass, widgetParams);
        return this.#renderedElement;
      }
      this.#updateElementAndClones(this.#renderedElement, widgetClass, widgetParams);
      return Lit4.noChange;
    }
    return super.update(part, args);
  }
  #updateElementAndClones(element, widgetClass, widgetParams) {
    const update = (el) => {
      const config = widgetConfig(widgetClass, widgetParams);
      const oldConfig = widgetConfigs.get(el);
      const widget2 = Widget.get(el);
      if (widget2 && config.widgetParams) {
        let needsUpdate = false;
        for (const key in config.widgetParams) {
          if (Object.prototype.hasOwnProperty.call(config.widgetParams, key) && config.widgetParams[key] !== oldConfig?.widgetParams?.[key]) {
            widget2[key] = config.widgetParams[key];
            needsUpdate = true;
          }
        }
        if (needsUpdate) {
          widget2.requestUpdate();
        }
      }
      registerWidgetConfig(el, config);
    };
    update(element);
    for (const clone of HTMLElementWithLightDOMTemplate.getClones(element)) {
      update(clone);
    }
  }
};
var HTMLElementWithLightDOMTemplate = class _HTMLElementWithLightDOMTemplate extends HTMLElement {
  #mutationObserver = new MutationObserver(this.#onChange.bind(this));
  #contentTemplate = null;
  constructor() {
    super();
    this.#mutationObserver.observe(this, { childList: true, attributes: true, subtree: true, characterData: true });
  }
  static #originalToClones = /* @__PURE__ */ new WeakMap();
  static getClones(node) {
    const cloneSet = this.#originalToClones.get(node);
    if (!cloneSet) {
      return [];
    }
    const clones = [];
    for (const cloneRef of cloneSet) {
      const clone = cloneRef.deref();
      const root = clone?.getRootNode();
      if (clone && (root instanceof Document || root instanceof DocumentFragment)) {
        clones.push(clone);
      } else {
        cloneSet.delete(cloneRef);
      }
    }
    return clones;
  }
  static cloneNode(node) {
    const clone = node.cloneNode(false);
    for (const child of node.childNodes) {
      clone.appendChild(_HTMLElementWithLightDOMTemplate.cloneNode(child));
    }
    if (node instanceof Element && clone instanceof Element) {
      Lit4.CustomDirectives.InterceptBindingDirective.setEventListeners(node, clone);
      const currentConfig = widgetConfigs.get(node);
      if (currentConfig) {
        registerWidgetConfig(clone, currentConfig);
      }
    }
    _HTMLElementWithLightDOMTemplate.registerClone(node, clone);
    return clone;
  }
  /**
   * Declares `clone` as a rendered counterpart of `original`. `cloneNode` calls this for each
   * node it clones. Hosts call it for elements they render by other means, e.g. the tree calls
   * it for the list item that it creates for a `<li>` config element. Resolves `clonedRef`
   * directives bound to `original`.
   */
  static registerClone(original, clone) {
    let cloneSet = _HTMLElementWithLightDOMTemplate.#originalToClones.get(original);
    if (!cloneSet) {
      cloneSet = /* @__PURE__ */ new Set();
      _HTMLElementWithLightDOMTemplate.#originalToClones.set(original, cloneSet);
    }
    cloneSet.add(new WeakRef(clone));
    if (original instanceof Element && clone instanceof Element) {
      ClonedRefDirective.notifyCloned(original, clone);
    }
  }
  static patchLitTemplate(template) {
    const interceptingWrapper = Lit4.Directive.directive(Lit4.CustomDirectives.InterceptBindingDirective);
    const patchingWrapper = (fn) => {
      return function(...args) {
        const result = fn.apply(this, args);
        return patchValue(result);
      };
    };
    if (template === Lit4.nothing) {
      return;
    }
    template.values = template.values.map(patchValue);
    function isLitTemplate(value) {
      return Boolean(typeof value === "object" && value && "_$litType$" in value && "strings" in value && "values" in value && value["_$litType$"] === 1);
    }
    function isCallable(value) {
      return typeof value === "function" && Object.getOwnPropertyDescriptor(value, "prototype")?.writable !== false;
    }
    function patchValue(value) {
      if (isCallable(value)) {
        try {
          return interceptingWrapper(value);
        } catch {
          return value;
        }
      }
      if (isLitTemplate(value)) {
        _HTMLElementWithLightDOMTemplate.patchLitTemplate(value);
        return value;
      }
      if (Lit4.isLitDirective(value)) {
        if (value["_$litDirective$"] === ClonedRefDirective) {
          return value;
        }
        if (value["_$litDirective$"] === WidgetDirective) {
          value["_$litDirective$"] = UIUtilsWidgetDirective;
        }
        for (let i = 0; i < value.values.length; i++) {
          const subvalue = value.values[i];
          if (isCallable(subvalue)) {
            value.values[i] = patchingWrapper(subvalue);
          } else {
            value.values[i] = patchValue(subvalue);
          }
        }
        return value;
      }
      if (Array.isArray(value) || value instanceof Iterator) {
        return value.map(patchValue);
      }
      return value;
    }
  }
  get templateRoot() {
    return this.#contentTemplate?.content ?? this;
  }
  set template(template) {
    if (!this.#contentTemplate) {
      for (const child of [...this.children]) {
        if (!child.hasAttribute("slot")) {
          child.remove();
        }
      }
      this.#contentTemplate = document.createElement("template");
      this.prepend(this.#contentTemplate);
      this.#mutationObserver.disconnect();
      this.#mutationObserver.observe(
        this.#contentTemplate.content,
        { childList: true, attributes: true, subtree: true, characterData: true }
      );
    }
    _HTMLElementWithLightDOMTemplate.patchLitTemplate(template);
    render13(template, this.#contentTemplate.content);
  }
  flushPendingMutationsForTesting() {
    const records = this.#mutationObserver.takeRecords();
    if (records.length > 0) {
      this.#onChange(records);
    }
  }
  #onChange(mutationList) {
    this.onChange(mutationList);
    const addedNodes = /* @__PURE__ */ new Set();
    const removedNodes = /* @__PURE__ */ new Set();
    for (let i = 0; i < mutationList.length; i++) {
      const mutation = mutationList[i];
      for (const node of mutation.addedNodes) {
        addedNodes.add(node);
      }
      for (const node of mutation.removedNodes) {
        removedNodes.add(node);
      }
    }
    if (removedNodes.size > 0) {
      this.removeNodes([...removedNodes]);
    }
    const finalAddedNodes = [...addedNodes].filter((n) => this.templateRoot.contains(n));
    if (finalAddedNodes.length > 0) {
      this.addNodes(finalAddedNodes);
    }
    for (let i = 0; i < mutationList.length; i++) {
      const mutation = mutationList[i];
      this.updateNode(mutation.target, mutation.attributeName);
    }
  }
  onChange(_mutationList) {
  }
  updateNode(_node, _attributeName) {
  }
  addNodes(_nodes) {
  }
  removeNodes(_nodes) {
  }
  static findCorrespondingElement(sourceElement, sourceRootElement, targetRootElement) {
    let currentElement = sourceElement;
    const childIndexesOnPathToRoot = [];
    while (currentElement.parentElement && currentElement !== sourceRootElement) {
      let childIndex = 0;
      let sibling = currentElement.previousElementSibling;
      while (sibling) {
        childIndex++;
        sibling = sibling.previousElementSibling;
      }
      childIndexesOnPathToRoot.push(childIndex);
      currentElement = currentElement.parentElement;
    }
    if (currentElement !== sourceRootElement) {
      return null;
    }
    let targetElement = targetRootElement;
    for (const index of childIndexesOnPathToRoot.reverse()) {
      targetElement = targetElement?.children[index] ?? null;
    }
    return targetElement;
  }
};
var ClonedRefDirective = class _ClonedRefDirective extends Lit4.AsyncDirective.AsyncDirective {
  // The template elements that have a connected directive. `registerClone` notifies only those.
  static #directivesByElement = /* @__PURE__ */ new WeakMap();
  #templateElement;
  #ref;
  #lastElement;
  constructor(partInfo) {
    super(partInfo);
    if (partInfo.type !== Lit4.AsyncDirective.PartType.ELEMENT) {
      throw new Error("The `clonedRef` directive must be bound to an element.");
    }
  }
  /** Called by `HTMLElementWithLightDOMTemplate.registerClone`. Returns at once if no directive is bound. */
  static notifyCloned(templateElement, clone) {
    const directives = _ClonedRefDirective.#directivesByElement.get(templateElement);
    if (!directives) {
      return;
    }
    for (const directive of directives) {
      directive.#setElement(clone);
    }
  }
  render(_ref) {
    return Lit4.nothing;
  }
  update(part, [ref]) {
    if (this.#templateElement !== part.element) {
      this.#untrackTemplateElement();
      this.#templateElement = part.element;
      this.#trackTemplateElement();
    }
    if (ref !== this.#ref) {
      this.#setElement(void 0);
      this.#ref = ref;
    }
    if (this.#lastElement?.deref() === void 0) {
      this.#setElement(this.#currentClone());
    }
    return Lit4.nothing;
  }
  /** The newest live clone of the template element, for a directive bound after the clone was made. */
  #currentClone() {
    if (!this.#templateElement) {
      return void 0;
    }
    const clones = HTMLElementWithLightDOMTemplate.getClones(this.#templateElement);
    for (let i = clones.length - 1; i >= 0; --i) {
      const clone = clones[i];
      if (clone instanceof Element) {
        return clone;
      }
    }
    return void 0;
  }
  #setElement(element) {
    const ref = this.#ref;
    if (!ref) {
      return;
    }
    const previous = this.#lastElement?.deref();
    this.#lastElement = element ? new WeakRef(element) : void 0;
    if (typeof ref === "function") {
      if (previous === element) {
        return;
      }
      if (previous !== void 0) {
        ref(void 0);
      }
      if (element !== void 0) {
        ref(element);
      }
    } else if (ref.value !== element) {
      const mutableRef = ref;
      mutableRef.value = element;
    }
  }
  #trackTemplateElement() {
    if (!this.#templateElement) {
      return;
    }
    const directives = _ClonedRefDirective.#directivesByElement;
    Platform17.MapUtilities.getWithDefault(directives, this.#templateElement, () => /* @__PURE__ */ new Set()).add(this);
  }
  #untrackTemplateElement() {
    if (this.#templateElement) {
      _ClonedRefDirective.#directivesByElement.get(this.#templateElement)?.delete(this);
    }
  }
  disconnected() {
    this.#untrackTemplateElement();
    this.#setElement(void 0);
  }
  reconnected() {
    this.#trackTemplateElement();
    this.#setElement(this.#currentClone());
  }
};
var clonedRef = Lit4.AsyncDirective.directive(ClonedRefDirective);
function copyTextToClipboard(text, alert) {
  Host9.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(text);
  if (alert) {
    LiveAnnouncer.alert(alert);
  }
}
function getDevToolsBoundingElement() {
  return InspectorView.maybeGetInspectorViewInstance()?.element || document.body;
}
var bindCheckbox = function(input, setting, metric) {
  const { setValue } = bindCheckboxImpl(input, setting.set.bind(setting), metric);
  setting.addChangeListener((event) => setValue(event.data));
  setValue(setting.get());
};
var bindCheckboxImpl = function(input, apply, metric) {
  input.addEventListener("change", onInputChanged, false);
  function onInputChanged() {
    apply(input.checked);
    if (input.checked && metric?.enable) {
      Host9.userMetrics.actionTaken(metric.enable);
    }
    if (!input.checked && metric?.disable) {
      Host9.userMetrics.actionTaken(metric.disable);
    }
    if (metric?.toggle) {
      Host9.userMetrics.actionTaken(metric.toggle);
    }
  }
  return {
    setValue(value) {
      if (value !== input.checked) {
        input.checked = value;
      }
    },
    cleanup() {
      input.removeEventListener("change", onInputChanged, false);
    }
  };
};
var bindToSetting = (setting, optionsOrValidator) => {
  let stringValidator;
  let jslog = true;
  if (typeof optionsOrValidator === "function") {
    stringValidator = optionsOrValidator;
  } else if (optionsOrValidator) {
    stringValidator = optionsOrValidator.validator;
    if (optionsOrValidator.jslog !== void 0) {
      jslog = optionsOrValidator.jslog;
    }
  }
  let setValue;
  let cleanup;
  function settingChanged() {
    setValue(setting.get());
  }
  if (setting.type() === Common15.Settings.SettingType.BOOLEAN || typeof setting.defaultValue === "boolean") {
    return Directives6.ref((e) => {
      if (e === void 0) {
        setting.removeChangeListener(settingChanged);
        cleanup?.();
        cleanup = void 0;
        return;
      }
      if (jslog) {
        const isButton = e instanceof Buttons7.Button.Button;
        const jslogBuilder2 = VisualLogging15.toggle(setting.name).track(isButton ? { click: true } : { change: true });
        e.setAttribute("jslog", jslogBuilder2.toString());
      }
      setting.addChangeListener(settingChanged);
      if (e instanceof Buttons7.Button.Button) {
        const clickListener = () => {
          setting.set(!setting.get());
        };
        e.addEventListener("click", clickListener);
        cleanup = () => {
          e.removeEventListener("click", clickListener);
        };
        setValue = (value) => {
          e.toggled = value;
        };
      } else {
        ({ setValue, cleanup } = bindCheckboxImpl(e, setting.set.bind(setting)));
      }
      setValue(setting.get());
    });
  }
  const jslogBuilder = jslog ? VisualLogging15.toggle(setting.name).track({ change: true }) : null;
  if (setting.type() === Common15.Settings.SettingType.REGEX || setting instanceof Common15.Settings.RegExpSetting) {
    return Directives6.ref((e) => {
      if (e === void 0) {
        setting.removeChangeListener(settingChanged);
        cleanup?.();
        cleanup = void 0;
        return;
      }
      if (jslogBuilder) {
        e.setAttribute("jslog", jslogBuilder.toString());
      }
      setting.addChangeListener(settingChanged);
      ({ setValue, cleanup } = bindInput(
        e,
        setting.set.bind(setting),
        (value) => {
          try {
            new RegExp(value);
            return true;
          } catch {
            return false;
          }
        },
        /* numeric */
        false
      ));
      setValue(setting.get());
    });
  }
  if (setting.type() === Common15.Settings.SettingType.ENUM || typeof setting.defaultValue === "string") {
    return Directives6.ref((e) => {
      if (e === void 0) {
        setting.removeChangeListener(settingChanged);
        cleanup?.();
        cleanup = void 0;
        return;
      }
      if (e instanceof HTMLSelectElement) {
        if (jslog) {
          e.setAttribute("jslog", VisualLogging15.dropDown(setting.name).track({ change: true }).toString());
        }
        setting.addChangeListener(settingChanged);
        const changeListener = () => {
          setting.set(e.value);
        };
        e.addEventListener("change", changeListener);
        cleanup = () => {
          e.removeEventListener("change", changeListener);
        };
        setValue = (value) => {
          e.value = String(value);
        };
        setValue(setting.get());
        return;
      }
      if (jslogBuilder) {
        e.setAttribute("jslog", jslogBuilder.toString());
      }
      setting.addChangeListener(settingChanged);
      ({ setValue, cleanup } = bindInput(
        e,
        setting.set.bind(setting),
        stringValidator ?? (() => true),
        /* numeric */
        false
      ));
      setValue(setting.get());
    });
  }
  throw new Error(`Cannot infer type for setting  '${setting.name}'`);
};

// ../../front_end/ui/legacy/GlassPane.ts
var GlassPane = class _GlassPane {
  #widget;
  element;
  contentElement;
  onMouseDownBound;
  onClickOutsideCallback = null;
  #onHideCallback = null;
  maxSize = null;
  positionX = null;
  positionY = null;
  anchorBox = null;
  anchorBehavior = "PreferTop" /* PREFER_TOP */;
  sizeBehavior = "SetExactSize" /* SET_EXACT_SIZE */;
  marginBehavior = "DefaultMargin" /* DEFAULT_MARGIN */;
  #ignoreLeftMargin = false;
  constructor(jslog) {
    this.#widget = new Widget({ jslog, useShadowDom: true });
    this.#widget.markAsRoot();
    this.#widget.onDetach = this.#onDetach.bind(this);
    this.element = this.#widget.element;
    this.contentElement = this.#widget.contentElement;
    this.registerRequiredCSS(glassPane_css_default);
    this.setPointerEventsBehavior("PierceGlassPane" /* PIERCE_GLASS_PANE */);
    this.onMouseDownBound = this.onMouseDown.bind(this);
  }
  setJsLog(jslog) {
    this.contentElement.setAttribute("jslog", jslog);
  }
  isShowing() {
    return this.#widget.isShowing();
  }
  isHidden() {
    return this.#widget.isHidden();
  }
  registerRequiredCSS(...cssFiles) {
    this.#widget.registerRequiredCSS(...cssFiles);
  }
  setDefaultFocusedElement(element) {
    this.#widget.setDefaultFocusedElement(element);
  }
  setDimmed(dimmed) {
    this.element.classList.toggle("dimmed-pane", dimmed);
  }
  setPointerEventsBehavior(pointerEventsBehavior) {
    this.element.classList.toggle(
      "no-pointer-events",
      pointerEventsBehavior !== "BlockedByGlassPane" /* BLOCKED_BY_GLASS_PANE */
    );
    this.contentElement.classList.toggle(
      "no-pointer-events",
      pointerEventsBehavior === "PierceContents" /* PIERCE_CONTENTS */
    );
  }
  setOutsideClickCallback(callback) {
    this.onClickOutsideCallback = callback;
  }
  setOnHideCallback(cb) {
    this.#onHideCallback = cb;
  }
  setMaxContentSize(size) {
    this.maxSize = size;
    this.positionContent();
  }
  setSizeBehavior(sizeBehavior) {
    this.sizeBehavior = sizeBehavior;
    this.positionContent();
  }
  setContentPosition(x, y) {
    this.positionX = x;
    this.positionY = y;
    this.positionContent();
  }
  setContentAnchorBox(anchorBox) {
    this.anchorBox = anchorBox;
    this.positionContent();
  }
  setAnchorBehavior(behavior) {
    this.anchorBehavior = behavior;
  }
  setMarginBehavior(behavior) {
    this.marginBehavior = behavior;
  }
  setIgnoreLeftMargin(ignore) {
    this.#ignoreLeftMargin = ignore;
  }
  show(document2) {
    if (this.isShowing()) {
      return;
    }
    this.element.style.zIndex = `${3e3 + 1e3 * panes.size}`;
    this.element.setAttribute("data-devtools-glass-pane", "");
    document2.body.addEventListener("mousedown", this.onMouseDownBound, true);
    document2.body.addEventListener("pointerdown", this.onMouseDownBound, true);
    this.#widget.show(document2.body);
    panes.add(this);
    this.positionContent();
  }
  hide() {
    if (this.isHidden()) {
      return;
    }
    this.#widget.detach(
      /* overrideHideOnDetach= */
      true
    );
  }
  #onDetach() {
    panes.delete(this);
    this.element.ownerDocument.body.removeEventListener(
      "mousedown",
      this.onMouseDownBound,
      true
    );
    this.element.ownerDocument.body.removeEventListener(
      "pointerdown",
      this.onMouseDownBound,
      true
    );
    if (this.#onHideCallback) {
      this.#onHideCallback();
    }
  }
  onMouseDown(event) {
    if (!this.onClickOutsideCallback) {
      return;
    }
    const node = deepElementFromEvent(event);
    if (!node || this.contentElement.isSelfOrAncestor(node)) {
      return;
    }
    this.onClickOutsideCallback.call(null, event);
  }
  positionContent() {
    if (this.isHidden()) {
      return;
    }
    const gutterSize = this.marginBehavior === "NoMargin" /* NO_MARGIN */ ? 0 : 3;
    const scrollbarSize = measuredScrollbarWidth(this.element.ownerDocument);
    const offsetSize = 10;
    const container = containers.get(this.element.ownerDocument);
    if (this.sizeBehavior === "MeasureContent" /* MEASURE_CONTENT */) {
      this.contentElement.positionAt(0, 0);
      this.contentElement.style.width = "";
      this.contentElement.style.maxWidth = "";
      this.contentElement.style.height = "";
      this.contentElement.style.maxHeight = "";
    }
    const containerWidth = container.offsetWidth;
    const containerHeight = container.offsetHeight;
    let width = containerWidth - gutterSize * 2;
    let height = containerHeight - gutterSize * 2;
    let positionX = gutterSize;
    let positionY = gutterSize;
    if (this.maxSize) {
      width = Math.min(width, this.maxSize.width);
      height = Math.min(height, this.maxSize.height);
    }
    if (this.sizeBehavior === "MeasureContent" /* MEASURE_CONTENT */) {
      const measuredRect = this.contentElement.getBoundingClientRect();
      const widthOverflow = height < measuredRect.height ? scrollbarSize : 0;
      const heightOverflow = width < measuredRect.width ? scrollbarSize : 0;
      width = Math.min(width, measuredRect.width + widthOverflow);
      height = Math.min(height, measuredRect.height + heightOverflow);
    }
    if (this.anchorBox) {
      const anchorBox = this.anchorBox.relativeToElement(container);
      let behavior = this.anchorBehavior;
      if (behavior === "PreferTop" /* PREFER_TOP */ || behavior === "PreferBottom" /* PREFER_BOTTOM */) {
        const top = anchorBox.y - 2 * gutterSize;
        const bottom = containerHeight - anchorBox.y - anchorBox.height - 2 * gutterSize;
        if (behavior === "PreferTop" /* PREFER_TOP */ && top < height && bottom > top) {
          behavior = "PreferBottom" /* PREFER_BOTTOM */;
        }
        if (behavior === "PreferBottom" /* PREFER_BOTTOM */ && bottom < height && top > bottom) {
          behavior = "PreferTop" /* PREFER_TOP */;
        }
        let enoughHeight = true;
        if (behavior === "PreferTop" /* PREFER_TOP */) {
          positionY = Math.max(gutterSize, anchorBox.y - height - gutterSize);
          const spaceTop = anchorBox.y - positionY - gutterSize;
          if (this.sizeBehavior === "MeasureContent" /* MEASURE_CONTENT */) {
            if (height > spaceTop) {
              enoughHeight = false;
            }
          } else {
            height = Math.min(height, spaceTop);
          }
        } else {
          positionY = anchorBox.y + anchorBox.height + gutterSize;
          const spaceBottom = containerHeight - positionY - gutterSize;
          if (this.sizeBehavior === "MeasureContent" /* MEASURE_CONTENT */) {
            if (height > spaceBottom) {
              positionY = containerHeight - gutterSize - height;
              enoughHeight = false;
            }
          } else {
            height = Math.min(height, spaceBottom);
          }
        }
        const naturalPositionX = Math.min(
          anchorBox.x,
          containerWidth - width - gutterSize
        );
        positionX = Math.max(gutterSize, naturalPositionX);
        if (this.#ignoreLeftMargin && gutterSize > naturalPositionX) {
          positionX = 0;
        }
        if (!enoughHeight) {
          positionX = Math.min(
            positionX + offsetSize,
            containerWidth - width - gutterSize
          );
        } else if (positionX - offsetSize >= gutterSize) {
          positionX -= offsetSize;
        }
        width = Math.min(width, containerWidth - positionX - gutterSize);
      } else {
        const left = anchorBox.x - 2 * gutterSize;
        const right = containerWidth - anchorBox.x - anchorBox.width - 2 * gutterSize;
        if (behavior === "PreferLeft" /* PREFER_LEFT */ && left < width && right > left) {
          behavior = "PreferRight" /* PREFER_RIGHT */;
        }
        if (behavior === "PreferRight" /* PREFER_RIGHT */ && right < width && left > right) {
          behavior = "PreferLeft" /* PREFER_LEFT */;
        }
        let enoughWidth = true;
        if (behavior === "PreferLeft" /* PREFER_LEFT */) {
          positionX = Math.max(gutterSize, anchorBox.x - width - gutterSize);
          const spaceLeft = anchorBox.x - positionX - gutterSize;
          if (this.sizeBehavior === "MeasureContent" /* MEASURE_CONTENT */) {
            if (width > spaceLeft) {
              enoughWidth = false;
            }
          } else {
            width = Math.min(width, spaceLeft);
          }
        } else {
          positionX = anchorBox.x + anchorBox.width + gutterSize;
          const spaceRight = containerWidth - positionX - gutterSize;
          if (this.sizeBehavior === "MeasureContent" /* MEASURE_CONTENT */) {
            if (width > spaceRight) {
              positionX = containerWidth - gutterSize - width;
              enoughWidth = false;
            }
          } else {
            width = Math.min(width, spaceRight);
          }
        }
        positionY = Math.max(
          gutterSize,
          Math.min(anchorBox.y, containerHeight - height - gutterSize)
        );
        if (!enoughWidth) {
          positionY = Math.min(
            positionY + offsetSize,
            containerHeight - height - gutterSize
          );
        } else if (positionY - offsetSize >= gutterSize) {
          positionY -= offsetSize;
        }
        height = Math.min(height, containerHeight - positionY - gutterSize);
      }
    } else {
      positionX = this.positionX !== null ? this.positionX : (containerWidth - width) / 2;
      positionY = this.positionY !== null ? this.positionY : (containerHeight - height) / 2;
      width = Math.min(width, containerWidth - positionX - gutterSize);
      height = Math.min(height, containerHeight - positionY - gutterSize);
    }
    this.contentElement.style.width = width + "px";
    if (this.sizeBehavior === "SetExactWidthMaxHeight" /* SET_EXACT_WIDTH_MAX_HEIGHT */) {
      this.contentElement.style.maxHeight = height + "px";
    } else {
      this.contentElement.style.height = height + "px";
    }
    this.contentElement.positionAt(positionX, positionY, container);
    this.#widget.doResize();
  }
  widget() {
    return this.#widget;
  }
  static setContainer(element) {
    containers.set(element.ownerDocument, element);
    _GlassPane.containerMoved(element);
  }
  static container(document2) {
    return containers.get(document2);
  }
  static containerMoved(element) {
    for (const pane4 of panes) {
      if (pane4.isShowing() && pane4.element.ownerDocument === element.ownerDocument) {
        pane4.positionContent();
      }
    }
  }
};
var PointerEventsBehavior = /* @__PURE__ */ ((PointerEventsBehavior2) => {
  PointerEventsBehavior2["BLOCKED_BY_GLASS_PANE"] = "BlockedByGlassPane";
  PointerEventsBehavior2["PIERCE_GLASS_PANE"] = "PierceGlassPane";
  PointerEventsBehavior2["PIERCE_CONTENTS"] = "PierceContents";
  return PointerEventsBehavior2;
})(PointerEventsBehavior || {});
var AnchorBehavior = /* @__PURE__ */ ((AnchorBehavior2) => {
  AnchorBehavior2["PREFER_TOP"] = "PreferTop";
  AnchorBehavior2["PREFER_BOTTOM"] = "PreferBottom";
  AnchorBehavior2["PREFER_LEFT"] = "PreferLeft";
  AnchorBehavior2["PREFER_RIGHT"] = "PreferRight";
  return AnchorBehavior2;
})(AnchorBehavior || {});
var SizeBehavior = /* @__PURE__ */ ((SizeBehavior2) => {
  SizeBehavior2["SET_EXACT_SIZE"] = "SetExactSize";
  SizeBehavior2["SET_EXACT_WIDTH_MAX_HEIGHT"] = "SetExactWidthMaxHeight";
  SizeBehavior2["MEASURE_CONTENT"] = "MeasureContent";
  return SizeBehavior2;
})(SizeBehavior || {});
var MarginBehavior = /* @__PURE__ */ ((MarginBehavior2) => {
  MarginBehavior2["DEFAULT_MARGIN"] = "DefaultMargin";
  MarginBehavior2["NO_MARGIN"] = "NoMargin";
  return MarginBehavior2;
})(MarginBehavior || {});
var containers = /* @__PURE__ */ new WeakMap();
var panes = /* @__PURE__ */ new Set();
var GlassPanePanes = panes;

// ../../front_end/ui/legacy/Dialog.ts
var UIStrings14 = {
  /**
   * @description Tooltip text and accessible label for the close button in a dialog.
   */
  close: "Close"
};
var str_14 = i18n27.i18n.registerUIStrings("ui/legacy/Dialog.ts", UIStrings14);
var i18nString14 = i18n27.i18n.getLocalizedString.bind(void 0, str_14);
var DialogBase = Common16.ObjectWrapper.eventMixin(
  GlassPane
);
var Dialog = class _Dialog extends DialogBase {
  tabIndexBehavior = "DisableAllTabIndex" /* DISABLE_ALL_OUTSIDE_TAB_INDEX */;
  tabIndexMap = /* @__PURE__ */ new Map();
  focusRestorer = null;
  closeOnEscape = true;
  targetDocument = null;
  targetDocumentKeyDownHandler;
  escapeKeyCallback = null;
  constructor(jslogContext) {
    super();
    this.registerRequiredCSS(dialog_css_default);
    this.contentElement.tabIndex = 0;
    this.contentElement.addEventListener("focus", () => this.widget().focus(), false);
    if (jslogContext) {
      this.jslogContext = jslogContext;
    }
    this.setPointerEventsBehavior("BlockedByGlassPane" /* BLOCKED_BY_GLASS_PANE */);
    this.setOutsideClickCallback((event) => {
      if (_Dialog.getInstance() !== this) {
        return;
      }
      this.hide();
      event.consume(true);
    });
    markAsModalDialog(this.contentElement);
    this.targetDocumentKeyDownHandler = this.onKeyDown.bind(this);
  }
  set jslogContext(jslogContext) {
    if (jslogContext) {
      this.contentElement.setAttribute("jslog", `${VisualLogging16.dialog(jslogContext).track({ resize: true })}`);
    } else {
      this.contentElement.removeAttribute("jslog");
    }
  }
  static hasInstance() {
    return _Dialog.dialogs.length > 0;
  }
  /**
   * If there is only one dialog, returns that.
   * If there are stacked dialogs, returns the topmost one.
   */
  static getInstance() {
    return _Dialog.dialogs[_Dialog.dialogs.length - 1] || null;
  }
  /**
   * `stack` parameter is needed for being able to open a dialog on top
   * of an existing dialog. The main reason is, Settings Tab is
   * implemented as a Dialog. So, if we want to open a dialog on the
   * Settings Tab, we need to stack it on top of that dialog.
   *
   * @param where Container element of the dialog.
   * @param stack Whether to open this dialog on top of an existing dialog.
   */
  show(where, stack) {
    const document2 = where instanceof Document ? where : (where || InspectorView.instance().element).ownerDocument;
    this.targetDocument = document2;
    this.targetDocument.addEventListener("keydown", this.targetDocumentKeyDownHandler, true);
    if (!stack && _Dialog.dialogs.length) {
      _Dialog.dialogs.forEach((dialog3) => dialog3.hide());
    }
    _Dialog.dialogs.push(this);
    this.disableTabIndexOnElements(document2);
    super.show(document2);
    this.focusRestorer = new WidgetFocusRestorer(this.widget());
  }
  hide() {
    if (this.focusRestorer) {
      this.focusRestorer.restore();
    }
    super.hide();
    if (this.targetDocument) {
      this.targetDocument.removeEventListener("keydown", this.targetDocumentKeyDownHandler, true);
    }
    this.restoreTabIndexOnElements();
    this.dispatchEventToListeners("hidden" /* HIDDEN */);
    const index = _Dialog.dialogs.indexOf(this);
    if (index !== -1) {
      _Dialog.dialogs.splice(index, 1);
    }
  }
  setAriaLabel(label) {
    setLabel(this.contentElement, label);
  }
  setCloseOnEscape(close5) {
    this.closeOnEscape = close5;
  }
  setEscapeKeyCallback(callback) {
    this.escapeKeyCallback = callback;
  }
  addCloseButton() {
    const button = new Buttons8.Button.Button();
    button.data = {
      variant: Buttons8.Button.Variant.ICON,
      iconName: "cross",
      accessibleLabel: i18nString14(UIStrings14.close),
      jslogContext: "dialog-close",
      title: i18nString14(UIStrings14.close)
    };
    button.classList.add("dialog-close-button");
    button.addEventListener("click", this.hide.bind(this));
    this.contentElement.appendChild(button);
  }
  setOutsideTabIndexBehavior(tabIndexBehavior) {
    this.tabIndexBehavior = tabIndexBehavior;
  }
  disableTabIndexOnElements(document2) {
    if (this.tabIndexBehavior === "PreserveTabIndex" /* PRESERVE_TAB_INDEX */) {
      return;
    }
    let exclusionSet = null;
    if (this.tabIndexBehavior === "PreserveMainViewTabIndex" /* PRESERVE_MAIN_VIEW_TAB_INDEX */) {
      exclusionSet = this.getMainWidgetTabIndexElements(InspectorView.instance().ownerSplit());
    }
    this.tabIndexMap.clear();
    let node = document2;
    for (; node; node = node.traverseNextNode(document2)) {
      if (node instanceof HTMLElement) {
        const element = node;
        const tabIndex = element.tabIndex;
        if (!exclusionSet?.has(element)) {
          if (tabIndex >= 0) {
            this.tabIndexMap.set(element, tabIndex);
            element.tabIndex = -1;
          } else if (element.hasAttribute("contenteditable")) {
            this.tabIndexMap.set(element, element.hasAttribute("tabindex") ? tabIndex : 0);
            element.tabIndex = -1;
          }
        }
      }
    }
  }
  getMainWidgetTabIndexElements(splitWidget) {
    const elementSet = /* @__PURE__ */ new Set();
    if (!splitWidget) {
      return elementSet;
    }
    const mainWidget = splitWidget.mainWidget();
    if (!mainWidget?.element) {
      return elementSet;
    }
    let node = mainWidget.element;
    for (; node; node = node.traverseNextNode(mainWidget.element)) {
      if (!(node instanceof HTMLElement)) {
        continue;
      }
      const element = node;
      const tabIndex = element.tabIndex;
      if (tabIndex < 0) {
        continue;
      }
      elementSet.add(element);
    }
    return elementSet;
  }
  restoreTabIndexOnElements() {
    for (const element of this.tabIndexMap.keys()) {
      element.tabIndex = this.tabIndexMap.get(element);
    }
    this.tabIndexMap.clear();
  }
  onKeyDown(event) {
    const keyboardEvent = event;
    if (_Dialog.getInstance() !== this) {
      return;
    }
    if (keyboardEvent.keyCode === Keys.Esc.code && KeyboardShortcut.hasNoModifiers(event)) {
      if (this.escapeKeyCallback) {
        this.escapeKeyCallback(event);
      }
      if (event.handled) {
        return;
      }
      if (this.closeOnEscape) {
        event.consume(true);
        if (VisualLogging16.needsLogging(this.contentElement)) {
          void VisualLogging16.logKeyDown(this.contentElement, event, "escape");
        }
        this.hide();
      }
    }
  }
  static dialogs = [];
};
var Events10 = /* @__PURE__ */ ((Events12) => {
  Events12["HIDDEN"] = "hidden";
  return Events12;
})(Events10 || {});
var OutsideTabIndexBehavior = /* @__PURE__ */ ((OutsideTabIndexBehavior2) => {
  OutsideTabIndexBehavior2["DISABLE_ALL_OUTSIDE_TAB_INDEX"] = "DisableAllTabIndex";
  OutsideTabIndexBehavior2["PRESERVE_MAIN_VIEW_TAB_INDEX"] = "PreserveMainViewTabIndex";
  OutsideTabIndexBehavior2["PRESERVE_TAB_INDEX"] = "PreserveTabIndex";
  return OutsideTabIndexBehavior2;
})(OutsideTabIndexBehavior || {});
var DialogWidgetBase = Common16.ObjectWrapper.eventMixin(
  Widget
);
var DialogWidget = class extends DialogWidgetBase {
  #open = false;
  #jslogContext = "";
  #dialogStack = false;
  #content = nothing10;
  #dialog = new Dialog();
  constructor(element) {
    super(element);
    this.#dialog.setSizeBehavior("MeasureContent" /* MEASURE_CONTENT */);
    this.#dialog.contentElement.tabIndex = -1;
    this.#dialog.addEventListener("hidden" /* HIDDEN */, () => {
      this.#open = false;
      this.dispatchEventToListeners("hidden" /* HIDDEN */);
    });
  }
  get open() {
    return this.#open;
  }
  set open(open) {
    if (this.#open !== open) {
      this.#open = open;
      this.requestUpdate();
    }
  }
  get dialogStack() {
    return this.#dialogStack;
  }
  set dialogStack(dialogStack) {
    if (this.#dialogStack !== dialogStack) {
      this.#dialogStack = dialogStack;
      this.requestUpdate();
    }
  }
  get content() {
    return this.#content;
  }
  set content(content) {
    this.#content = content;
    this.requestUpdate();
  }
  get jslogContext() {
    return this.#jslogContext;
  }
  set jslogContext(jslogContext) {
    if (this.#jslogContext !== jslogContext) {
      this.#jslogContext = jslogContext;
      this.#dialog.jslogContext = jslogContext;
      this.requestUpdate();
    }
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  willHide() {
    super.willHide();
    this.#dialog.hide();
  }
  onDetach() {
    super.onDetach();
    this.#dialog.hide();
  }
  performUpdate() {
    if (this.open) {
      render14(this.#content ?? nothing10, this.#dialog.contentElement);
      if (this.#dialog.isHidden()) {
        this.#dialog.show(this.contentElement.ownerDocument, this.#dialogStack);
        this.#dialog.contentElement.focus();
      } else {
        this.#dialog.positionContent();
      }
    } else if (this.#dialog.isShowing()) {
      this.#dialog.hide();
    }
  }
};

// ../../front_end/ui/legacy/ARIAUtils.ts
var id = 0;
function nextId(prefix) {
  return (prefix || "") + ++id;
}
function bindLabelToControl(label, control) {
  const controlId = nextId("labelledControl");
  control.id = controlId;
  label.setAttribute("for", controlId);
}
function markAsAlert(element) {
  element.setAttribute("role", "alert");
  element.setAttribute("aria-live", "polite");
}
function markAsApplication(element) {
  element.setAttribute("role", "application");
}
function markAsButton(element) {
  element.setAttribute("role", "button");
}
function markAsCheckbox(element) {
  element.setAttribute("role", "checkbox");
}
function markAsCombobox(element) {
  element.setAttribute("role", "combobox");
}
function markAsModalDialog(element) {
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-modal", "true");
}
function markAsGroup(element) {
  element.setAttribute("role", "group");
}
function markAsLink(element) {
  element.setAttribute("role", "link");
}
function markAsMenuButton(element) {
  markAsButton(element);
  element.setAttribute("aria-haspopup", "true");
}
function markAsProgressBar(element, min = 0, max = 100) {
  element.setAttribute("role", "progressbar");
  element.setAttribute("aria-valuemin", min.toString());
  element.setAttribute("aria-valuemax", max.toString());
}
function markAsTab(element) {
  element.setAttribute("role", "tab");
}
function markAsTablist(element) {
  element.setAttribute("role", "tablist");
}
function markAsTabpanel(element) {
  element.setAttribute("role", "tabpanel");
}
function markAsTree(element) {
  element.setAttribute("role", "tree");
}
function markAsTreeitem(element) {
  element.setAttribute("role", "treeitem");
}
function markAsTextBox(element) {
  element.setAttribute("role", "textbox");
}
function markAsMenu(element) {
  element.setAttribute("role", "menu");
}
function markAsMenuItem(element) {
  element.setAttribute("role", "menuitem");
}
function markAsMenuItemCheckBox(element) {
  element.setAttribute("role", "menuitemcheckbox");
}
function markAsMenuItemSubMenu(element) {
  markAsMenuItem(element);
  element.setAttribute("aria-haspopup", "true");
}
function markAsList(element) {
  element.setAttribute("role", "list");
}
function markAsListitem(element) {
  element.setAttribute("role", "listitem");
}
function markAsMain(element) {
  element.setAttribute("role", "main");
}
function markAsComplementary(element) {
  element.setAttribute("role", "complementary");
}
function markAsNavigation(element) {
  element.setAttribute("role", "navigation");
}
function markAsListBox(element) {
  element.setAttribute("role", "listbox");
}
function markAsMultiSelectable(element) {
  element.setAttribute("aria-multiselectable", "true");
}
function markAsOption(element) {
  element.setAttribute("role", "option");
}
function markAsRadioGroup(element) {
  element.setAttribute("role", "radiogroup");
}
function markAsSlider(element, min = 0, max = 100) {
  element.setAttribute("role", "slider");
  element.setAttribute("aria-valuemin", String(min));
  element.setAttribute("aria-valuemax", String(max));
}
function markAsHeading(element, level) {
  element.setAttribute("role", "heading");
  element.setAttribute("aria-level", level.toString());
}
function markAsPoliteLiveRegion(element, isAtomic) {
  element.setAttribute("aria-live", "polite");
  if (isAtomic) {
    element.setAttribute("aria-atomic", "true");
  }
}
function hasRole(element) {
  return element.hasAttribute("role");
}
function removeRole(element) {
  element.removeAttribute("role");
}
function setPlaceholder(element, placeholder) {
  if (placeholder) {
    element.setAttribute("aria-placeholder", placeholder);
  } else {
    element.removeAttribute("aria-placeholder");
  }
}
function markAsPresentation(element) {
  element.setAttribute("role", "presentation");
}
function markAsStatus(element) {
  element.setAttribute("role", "status");
}
function ensureId(element) {
  if (!element.id) {
    element.id = nextId("ariaElement");
  }
}
function setAriaValueText(element, valueText) {
  element.setAttribute("aria-valuetext", valueText);
}
function setAriaValueNow(element, value) {
  element.setAttribute("aria-valuenow", value);
}
function setAriaValueMinMax(element, min, max) {
  element.setAttribute("aria-valuemin", min);
  element.setAttribute("aria-valuemax", max);
}
function setControls(element, controlledElement) {
  if (!controlledElement) {
    element.removeAttribute("aria-controls");
    return;
  }
  ensureId(controlledElement);
  element.setAttribute("aria-controls", controlledElement.id);
}
function setChecked(element, value) {
  element.setAttribute("aria-checked", Boolean(value).toString());
}
function setCheckboxAsIndeterminate(element) {
  element.setAttribute("aria-checked", "mixed");
}
function setDisabled(element, value) {
  element.setAttribute("aria-disabled", Boolean(value).toString());
}
function setExpanded(element, value) {
  element.setAttribute("aria-expanded", Boolean(value).toString());
}
function unsetExpandable(element) {
  element.removeAttribute("aria-expanded");
}
function setHidden(element, value) {
  element.setAttribute("aria-hidden", value.toString());
}
function setLevel(element, level) {
  element.setAttribute("aria-level", level.toString());
}
var AutocompleteInteractionModel = /* @__PURE__ */ ((AutocompleteInteractionModel2) => {
  AutocompleteInteractionModel2["INLINE"] = "inline";
  AutocompleteInteractionModel2["LIST"] = "list";
  AutocompleteInteractionModel2["BOTH"] = "both";
  AutocompleteInteractionModel2["NONE"] = "none";
  return AutocompleteInteractionModel2;
})(AutocompleteInteractionModel || {});
function setAutocomplete(element, interactionModel = "none" /* NONE */) {
  element.setAttribute("aria-autocomplete", interactionModel);
}
function clearAutocomplete(element) {
  element.removeAttribute("aria-autocomplete");
}
var PopupRole = /* @__PURE__ */ ((PopupRole2) => {
  PopupRole2["FALSE"] = "false";
  PopupRole2["TRUE"] = "true";
  PopupRole2["MENU"] = "menu";
  PopupRole2["LIST_BOX"] = "listbox";
  PopupRole2["TREE"] = "tree";
  PopupRole2["GRID"] = "grid";
  PopupRole2["DIALOG"] = "dialog";
  return PopupRole2;
})(PopupRole || {});
function setHasPopup(element, value = "false" /* FALSE */) {
  if (value !== "false" /* FALSE */) {
    element.setAttribute("aria-haspopup", value);
  } else {
    element.removeAttribute("aria-haspopup");
  }
}
function setSelected(element, value) {
  element.setAttribute("aria-selected", Boolean(value).toString());
}
function clearSelected(element) {
  element.removeAttribute("aria-selected");
}
function setInvalid(element, value) {
  if (value) {
    element.setAttribute("aria-invalid", value.toString());
  } else {
    element.removeAttribute("aria-invalid");
  }
}
function setPressed(element, value) {
  element.setAttribute("aria-pressed", Boolean(value).toString());
}
function setValueNow(element, value) {
  element.setAttribute("aria-valuenow", value.toString());
}
function setValueText(element, value) {
  element.setAttribute("aria-valuetext", value.toString());
}
function setProgressBarValue(element, valueNow, valueText) {
  element.setAttribute("aria-valuenow", valueNow.toString());
  if (valueText) {
    element.setAttribute("aria-valuetext", valueText);
  }
}
function setLabel(element, name) {
  element.setAttribute("aria-label", name);
}
function setDescription(element, description) {
  element.setAttribute("aria-description", description);
}
function setActiveDescendant(element, activedescendant) {
  if (!activedescendant) {
    element.removeAttribute("aria-activedescendant");
    return;
  }
  if (activedescendant.isConnected && element.isConnected) {
    console.assert(
      getEnclosingShadowRootForNode(activedescendant) === getEnclosingShadowRootForNode(element),
      "elements are not in the same shadow dom"
    );
  }
  ensureId(activedescendant);
  element.setAttribute("aria-activedescendant", activedescendant.id);
}
function setSetSize(element, size) {
  element.setAttribute("aria-setsize", size.toString());
}
function setPositionInSet(element, position) {
  element.setAttribute("aria-posinset", position.toString());
}
var AnnouncerRole = /* @__PURE__ */ ((AnnouncerRole2) => {
  AnnouncerRole2["ALERT"] = "alert";
  AnnouncerRole2["STATUS"] = "status";
  return AnnouncerRole2;
})(AnnouncerRole || {});
var LiveAnnouncer = class _LiveAnnouncer {
  static #announcerElementsByRole = {
    ["alert" /* ALERT */]: /* @__PURE__ */ new WeakMap(),
    ["status" /* STATUS */]: /* @__PURE__ */ new WeakMap()
  };
  static #hideFromLayout(element) {
    element.style.position = "absolute";
    element.style.left = "-999em";
    element.style.width = "100em";
    element.style.overflow = "hidden";
  }
  static #createAnnouncerElement(container, role) {
    const element = container.createChild("div");
    _LiveAnnouncer.#hideFromLayout(element);
    element.setAttribute("role", role);
    element.setAttribute("aria-atomic", "true");
    return element;
  }
  static #removeAnnouncerElement(container, role) {
    const element = _LiveAnnouncer.#announcerElementsByRole[role].get(container);
    if (element) {
      element.remove();
      _LiveAnnouncer.#announcerElementsByRole[role].delete(container);
    }
  }
  /**
   * Announces the provided message using a dedicated ARIA alert element (`role="alert"`).
   * Ensures messages are announced even if identical to the previous message by appending
   * a non-breaking space ('\u00A0') when necessary. This works around screen reader
   * optimizations that might otherwise silence repeated identical alerts. The element's
   * `aria-atomic="true"` attribute ensures the entire message is announced upon change.
   *
   * The alert element is associated with the currently active dialog's content element
   * if a dialog is showing, otherwise defaults to an element associated with the document body.
   * Messages longer than 10000 characters will be trimmed.
   *
   * @param message The message to be announced.
   */
  static #announce(message, role) {
    const dialog3 = Dialog.getInstance();
    const element = _LiveAnnouncer.getOrCreateAnnouncerElement(dialog3?.isShowing() ? dialog3.contentElement : void 0, role);
    const announcedMessage = element.textContent === message ? `${message}\xA0` : message;
    element.textContent = Platform18.StringUtilities.trimEndWithMaxLength(announcedMessage, 1e4);
  }
  static getOrCreateAnnouncerElement(container = document.body, role, opts) {
    const existingAnnouncerElement = _LiveAnnouncer.#announcerElementsByRole[role].get(container);
    if (existingAnnouncerElement && existingAnnouncerElement.isConnected && !opts?.force) {
      return existingAnnouncerElement;
    }
    const newAnnouncerElement = _LiveAnnouncer.#createAnnouncerElement(container, role);
    _LiveAnnouncer.#announcerElementsByRole[role].set(container, newAnnouncerElement);
    return newAnnouncerElement;
  }
  static initializeAnnouncerElements(container = document.body) {
    _LiveAnnouncer.getOrCreateAnnouncerElement(container, "alert" /* ALERT */);
    _LiveAnnouncer.getOrCreateAnnouncerElement(container, "status" /* STATUS */);
  }
  static removeAnnouncerElements(container = document.body) {
    _LiveAnnouncer.#removeAnnouncerElement(container, "alert" /* ALERT */);
    _LiveAnnouncer.#removeAnnouncerElement(container, "status" /* STATUS */);
  }
  static alert(message) {
    _LiveAnnouncer.#announce(message, "alert" /* ALERT */);
  }
  static status(message) {
    _LiveAnnouncer.#announce(message, "status" /* STATUS */);
  }
};

// ../../front_end/ui/legacy/ContextFlavorListener.ts
var ContextFlavorListener_exports = {};

// ../../front_end/ui/legacy/DropTarget.ts
var DropTarget_exports = {};
__export(DropTarget_exports, {
  DropTargetElement: () => DropTargetElement,
  Type: () => Type3
});
import { html as html11, nothing as nothing11, render as render15 } from "../lit/lit.js";

// gen/front_end/ui/legacy/dropTarget.css.js
var dropTarget_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: auto;
  min-width: 0;
  min-height: 0;
}

.drop-target-mask {
  position: absolute;
  inset: 0;
  display: flex;
  background-color: color-mix(in srgb, var(--sys-color-cdt-base-container) 80%, transparent);
  z-index: 1000;
}

.drop-target-message {
  flex: auto;
  font-size: var(--sys-typescale-headline1-size);
  color: var(--sys-color-token-subtle);
  display: flex;
  justify-content: center;
  align-items: center;
  margin: var(--sys-size-9);
  border: var(--sys-size-3) dashed var(--sys-color-neutral-outline);
  pointer-events: none;
}

/*# sourceURL=${import.meta.resolve("./dropTarget.css")} */`;

// ../../front_end/ui/legacy/DropTarget.ts
var Type3 = {
  URI: { kind: "string", type: /text\/uri-list/ },
  Folder: { kind: "file", type: /$^/ },
  File: { kind: "file", type: /.*/ },
  WebFile: { kind: "file", type: /[\w]+/ },
  ImageFile: { kind: "file", type: /image\/.*/ }
};
function hasMatchingTransferType(event, transferTypes) {
  if (!event.dataTransfer) {
    return false;
  }
  for (const transferType of transferTypes) {
    const found = Array.from(event.dataTransfer.items).find((item8) => {
      return transferType.kind === item8.kind && Boolean(transferType.type.exec(item8.type));
    });
    if (found) {
      return true;
    }
  }
  return false;
}
var DEFAULT_VIEW4 = (input, _output, target) => {
  const onDrop = (event) => {
    event.consume(true);
    input.onDrop(event.dataTransfer);
  };
  const onDragLeave = (event) => {
    event.consume(true);
    input.onDragLeave();
  };
  render15(html11`
    <style>${dropTarget_css_default}</style>
    <slot></slot>
    ${input.dragging ? html11`
      <div class="drop-target-mask"
          @drop=${onDrop}
          @dragleave=${onDragLeave}>
        <div class="drop-target-message">${input.message}</div>
      </div>` : nothing11}
  `, target);
};
var DropTargetElement = class extends HTMLElement {
  static observedAttributes = ["message", "disabled"];
  #shadowRoot;
  #view;
  #transferTypes = [];
  #message = "";
  #disabled = false;
  #dragging = false;
  constructor(view = DEFAULT_VIEW4) {
    super();
    this.#view = view;
    this.#shadowRoot = this.attachShadow({ mode: "open" });
    this.addEventListener("dragenter", this.#onDragEnter, true);
    this.addEventListener("dragover", this.#onDragOver, true);
    this.#render();
  }
  get transferTypes() {
    return this.#transferTypes;
  }
  set transferTypes(transferTypes) {
    this.#transferTypes = transferTypes;
  }
  get message() {
    return this.#message;
  }
  set message(message) {
    if (this.#message === message) {
      return;
    }
    this.#message = message;
    if (this.#dragging) {
      this.#render();
    }
  }
  get disabled() {
    return this.#disabled;
  }
  set disabled(disabled) {
    if (this.#disabled === disabled) {
      return;
    }
    this.#disabled = disabled;
    if (disabled && this.#dragging) {
      this.#hideMask();
    }
  }
  attributeChangedCallback(name, _oldValue, newValue) {
    if (name === "message") {
      this.message = newValue ?? "";
    } else if (name === "disabled") {
      this.disabled = newValue !== null;
    }
  }
  disconnectedCallback() {
    this.#hideMask();
  }
  #onDragEnter = (event) => {
    if (!this.#disabled && hasMatchingTransferType(event, this.#transferTypes)) {
      event.consume(true);
    }
  };
  #onDragOver = (event) => {
    if (this.#disabled || !hasMatchingTransferType(event, this.#transferTypes)) {
      return;
    }
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "copy";
    }
    event.consume(true);
    if (this.#dragging) {
      return;
    }
    this.#dragging = true;
    this.#render();
  };
  #onDrop = (dataTransfer) => {
    this.#hideMask();
    if (!this.#disabled && dataTransfer) {
      this.dispatchEvent(new CustomEvent("droptargetdrop", { detail: dataTransfer }));
    }
  };
  #onDragLeave = () => {
    this.#hideMask();
  };
  #hideMask() {
    if (!this.#dragging) {
      return;
    }
    this.#dragging = false;
    this.#render();
  }
  #render() {
    this.#view(
      {
        dragging: this.#dragging,
        message: this.#message,
        onDrop: this.#onDrop,
        onDragLeave: this.#onDragLeave
      },
      void 0,
      this.#shadowRoot
    );
  }
};
customElements.define("devtools-drop-target", DropTargetElement);

// ../../front_end/ui/legacy/EmptyWidget.ts
var EmptyWidget_exports = {};
__export(EmptyWidget_exports, {
  EmptyWidget: () => EmptyWidget
});
import "../kit/kit.js";
import * as i18n29 from "../../core/i18n/i18n.js";
import { html as html12, render as render16 } from "../lit/lit.js";
import * as VisualLogging17 from "../visual_logging/visual_logging.js";

// gen/front_end/ui/legacy/emptyWidget.css.js
var emptyWidget_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  display: flex;
  flex-direction: column;
  flex: auto;
}

.empty-view-scroller,
:host(.empty-view-scroller) {
  overflow: auto;
}

::slotted(devtools-button) {
  margin-top: var(--sys-size-7);
}

/*# sourceURL=${import.meta.resolve("./emptyWidget.css")} */`;

// ../../front_end/ui/legacy/EmptyWidget.ts
var UIStrings15 = {
  /**
   * @description Link text in an empty state view leading to external documentation.
   */
  learnMore: "Learn more"
};
var str_15 = i18n29.i18n.registerUIStrings("ui/legacy/EmptyWidget.ts", UIStrings15);
var i18nString15 = i18n29.i18n.getLocalizedString.bind(void 0, str_15);
var DEFAULT_VIEW5 = (input, _output, target) => {
  render16(html12`
    <style>${inspectorCommon_css_default}</style>
    <style>${emptyWidget_css_default}</style>
    <div class="empty-state" jslog=${VisualLogging17.section("empty-view")}>
      <div class="empty-state-header">${input.header}</div>
      <div class="empty-state-description">
        <span>${input.text}</span>
        ${input.link ? html12`<devtools-link href=${input.link} jslogContext=${"learn-more"}>${i18nString15(UIStrings15.learnMore)}</devtools-link>` : ""}
      </div>
      <slot></slot>
    </div>`, target, { container: { classes: ["empty-widget-container", "empty-view-scroller"] } });
};
var EmptyWidget = class extends VBox {
  #header;
  #text;
  #link;
  #view;
  constructor(headerOrElement, text = "", element, view = DEFAULT_VIEW5) {
    const header = typeof headerOrElement === "string" ? headerOrElement : "";
    if (!element && headerOrElement instanceof HTMLElement) {
      element = headerOrElement;
    }
    super(element, { useShadowDom: "pure" });
    this.#header = header;
    this.#text = text;
    this.#link = void 0;
    this.#view = view;
    this.performUpdate();
  }
  get link() {
    return this.#link;
  }
  set link(link2) {
    this.#link = link2;
    this.performUpdate();
  }
  get text() {
    return this.#text;
  }
  set text(text) {
    this.#text = text;
    this.performUpdate();
  }
  get header() {
    return this.#header;
  }
  set header(header) {
    this.#header = header;
    this.performUpdate();
  }
  performUpdate() {
    this.#view({ header: this.#header, text: this.#text, link: this.#link }, void 0, this.contentElement);
  }
};

// ../../front_end/ui/legacy/FilterBar.ts
var FilterBar_exports = {};
__export(FilterBar_exports, {
  CheckboxFilterUI: () => CheckboxFilterUI,
  FilterBar: () => FilterBar,
  FilterBarEvents: () => FilterBarEvents,
  FilterUIEvents: () => FilterUIEvents,
  NamedBitSetFilterUI: () => NamedBitSetFilterUI,
  NamedBitSetFilterUIElement: () => NamedBitSetFilterUIElement,
  TextFilterUI: () => TextFilterUI,
  filterStyles: () => filter_css_default
});
import * as Common17 from "../../core/common/common.js";
import * as Host10 from "../../core/host/host.js";
import * as i18n31 from "../../core/i18n/i18n.js";
import * as Platform20 from "../../core/platform/platform.js";
import * as VisualLogging18 from "../visual_logging/visual_logging.js";

// gen/front_end/ui/legacy/filter.css.js
var filter_css_default = `/*
 * Copyright 2013 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope.filter-bar,
  :scope.filter-bar.hbox,
  .filter-bar,
  .filter-bar.hbox {
    background-color: var(--sys-color-cdt-base-container);
    flex: none;
    flex-wrap: wrap;
    align-items: center;
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
    color: var(--sys-color-on-surface-subtle);
  }

  .text-filter {
    flex-grow: 1;
    min-width: var(--sys-size-25);
    max-width: var(--sys-size-36);
  }

  .filter-bitset-filter {
    padding: var(--sys-size-2);
    display: inline-flex;
    overflow: hidden;
    min-height: var(--sys-size-11);
    height: auto;
    flex-wrap: wrap;
    row-gap: var(--sys-size-2);
    position: relative;
    margin: 0;
  }

  .filter-bitset-filter span {
    color: var(--sys-color-on-surface);
    outline: var(--sys-size-1) solid var(--sys-color-neutral-outline);
    outline-offset: calc(-1 * var(--sys-size-1));
    box-sizing: border-box;
    display: inline-block;
    flex: none;
    margin: auto var(--sys-size-2);
    /* 16px line-height (--sys-typescale-body5-medium) + 2*2px vertical padding (--sys-size-2)
     * = 20px (--sys-size-9) pill inside 24px (--sys-size-11) .filter-bitset-filter bar. */
    padding: var(--sys-size-2) var(--sys-size-4);
    background: transparent;
    border-radius: var(--sys-size-4);
    overflow: hidden;
    cursor: pointer;
    font: var(--sys-typescale-body5-medium);
  }

  .filter-bitset-filter span:focus-visible {
    outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
  }

  .filter-bitset-filter span:hover {
    background: var(--sys-color-state-hover-on-subtle);
  }

  .filter-bitset-filter span:hover:not(:focus-visible) {
    outline: none;
  }

  .filter-bitset-filter span.selected,
  .filter-bitset-filter span:active {
    color: var(--sys-color-on-tonal-container);
    background-color: var(--sys-color-tonal-container);
  }

  .filter-bitset-filter span.selected:not(:focus-visible),
  .filter-bitset-filter span:active:not(:focus-visible) {
    outline: none;
  }

  .filter-bitset-filter-divider {
    background-color: var(--sys-color-divider);
    height: var(--sys-size-8);
    width: var(--sys-size-1);
    margin: auto var(--sys-size-2);
    display: inline-block;
  }

  .filter-checkbox-filter {
    padding-left: var(--sys-size-1);
    padding-right: var(--sys-size-4);
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
    display: inline-flex;
    vertical-align: middle;
    height: var(--sys-size-11);
    position: relative;
  }

  .filter-checkbox-filter > devtools-checkbox {
    display: flex;
    margin: auto 0;
  }

  .toolbar-has-dropdown-shrinkable {
    flex-shrink: 1;
  }

  .filter-divider {
    background-color: var(--sys-color-divider);
    width: var(--sys-size-1);
    margin: var(--sys-size-3);
    height: var(--sys-size-8);
  }

  .toolbar-button {
    white-space: nowrap;
    overflow: hidden;
    min-width: var(--sys-size-12);
    background: transparent;
    border-radius: 0;
  }

  .toolbar-button .active-filters-count {
    margin-right: var(--sys-size-3);

    --override-adorner-background-color: var(--sys-color-tonal-container);
    --override-adorner-border-color: var(--sys-color-tonal-container);
    --override-adorner-text-color: var(--sys-color-primary);
    --override-adorner-font-size: var(--sys-typescale-body5-size);

    font-weight: 700;

    span {
      line-height: 1;
    }
  }

  .toolbar-text {
    margin: 0 var(--sys-size-3) 0 0;
    text-overflow: ellipsis;
    flex: auto;
    overflow: hidden;
    text-align: right;
  }

  .dropdown-filterbar {
    justify-content: space-between;
    align-items: center;
    height: var(--sys-size-9);
    margin: 0 var(--sys-size-3) 0 var(--sys-size-5);
    border: none;
    border-radius: var(--sys-shape-corner-extra-small);
    display: flex;
    background-color: transparent;
    color: var(--sys-color-on-surface-subtle);

    .toolbar-dropdown-arrow {
      top: var(--sys-size-1);
    }

    &:hover {
      background-color: var(--sys-color-state-hover-on-subtle);
    }

    &:active {
      background-color: var(--sys-color-state-ripple-neutral-on-subtle);
    }

    &:hover:active {
      background:
        linear-gradient(
          var(--sys-color-state-hover-on-subtle),
          var(--sys-color-state-hover-on-subtle)
        ),
        linear-gradient(
          var(--sys-color-state-ripple-neutral-on-subtle),
          var(--sys-color-state-ripple-neutral-on-subtle)
        );
    }

    &:focus-visible {
      outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
    }
  }

  @media (forced-colors: active) {
    .filter-bitset-filter span:hover,
    .filter-bitset-filter span.selected,
    .filter-bitset-filter span:active {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
  }
}

/*# sourceURL=${import.meta.resolve("./filter.css")} */`;

// ../../front_end/ui/legacy/FilterBar.ts
var UIStrings16 = {
  /**
   * @description Tooltip text for the filter toggle button in the filter bar.
   */
  filter: "Filter",
  /**
   * @description Placeholder text for the search input in the filter bar.
   */
  egSmalldUrlacomb: "e.g. `/small[\\d]+/ url:a.com/b`",
  /**
   * @description Tooltip text for the filter buttons in the filter bar.
   * @example {Ctrl + } PH1
   */
  sclickToSelectMultipleTypes: "{PH1}Click to select multiple types",
  /**
   * @description Label for the option to show all types in a filter bar.
   */
  allStrings: "All"
};
var str_16 = i18n31.i18n.registerUIStrings("ui/legacy/FilterBar.ts", UIStrings16);
var i18nString16 = i18n31.i18n.getLocalizedString.bind(void 0, str_16);
var FilterBarBase = Common17.ObjectWrapper.eventMixin(
  HBox
);
var FilterBar = class extends FilterBarBase {
  enabled;
  stateSetting;
  #filterButton;
  filters;
  alwaysShowFilters;
  showingWidget;
  constructor(name, visibleByDefault, element) {
    super(element);
    this.registerRequiredCSS(filter_css_default);
    this.enabled = true;
    this.element.classList.add("filter-bar");
    this.element.setAttribute("jslog", `${VisualLogging18.toolbar("filter-bar")}`);
    this.stateSetting = Common17.Settings.Settings.instance().createSetting("filter-bar-" + name + "-toggled", Boolean(visibleByDefault));
    this.#filterButton = new ToolbarSettingToggle(this.stateSetting, "filter", i18nString16(UIStrings16.filter), "filter-filled", "filter");
    this.#filterButton.element.style.setProperty("--dot-toggle-top", "13px");
    this.#filterButton.element.style.setProperty("--dot-toggle-left", "14px");
    this.filters = [];
    this.updateFilterBar();
    this.stateSetting.addChangeListener(this.updateFilterBar.bind(this));
  }
  filterButton() {
    return this.#filterButton;
  }
  addDivider() {
    const element = document.createElement("div");
    element.classList.add("filter-divider");
    this.element.appendChild(element);
  }
  addFilter(filter) {
    this.filters.push(filter);
    this.element.appendChild(filter.element());
    filter.addEventListener("FilterChanged" /* FILTER_CHANGED */, this.filterChanged, this);
    this.updateFilterButton();
  }
  setEnabled(enabled) {
    this.enabled = enabled;
    this.#filterButton.setEnabled(enabled);
    this.updateFilterBar();
  }
  filterChanged() {
    this.updateFilterButton();
    this.dispatchEventToListeners("Changed" /* CHANGED */);
  }
  wasShown() {
    super.wasShown();
    this.updateFilterBar();
  }
  updateFilterBar() {
    if (!this.parentWidget() || this.showingWidget) {
      return;
    }
    if (this.visible()) {
      this.showingWidget = true;
      this.showWidget();
      this.showingWidget = false;
    } else {
      this.hideWidget();
    }
  }
  focus() {
    for (let i = 0; i < this.filters.length; ++i) {
      if (this.filters[i] instanceof TextFilterUI) {
        const textFilterUI = this.filters[i];
        textFilterUI.focus();
        break;
      }
    }
  }
  hasActiveFilter() {
    for (const filter of this.filters) {
      if (filter.isActive()) {
        return true;
      }
    }
    return false;
  }
  updateFilterButton() {
    const isActive = this.hasActiveFilter();
    this.#filterButton.setChecked(isActive);
  }
  clear() {
    for (const child of [...this.element.childNodes]) {
      if (!(child instanceof HTMLStyleElement)) {
        child.remove();
      }
    }
    for (const filter of this.filters) {
      filter.removeEventListener("FilterChanged" /* FILTER_CHANGED */, this.filterChanged, this);
    }
    this.filters = [];
    this.updateFilterButton();
  }
  setting() {
    return this.stateSetting;
  }
  visible() {
    return this.alwaysShowFilters || this.stateSetting.get() && this.enabled;
  }
};
var FilterBarEvents = /* @__PURE__ */ ((FilterBarEvents2) => {
  FilterBarEvents2["CHANGED"] = "Changed";
  return FilterBarEvents2;
})(FilterBarEvents || {});
var FilterUIEvents = /* @__PURE__ */ ((FilterUIEvents2) => {
  FilterUIEvents2["FILTER_CHANGED"] = "FilterChanged";
  return FilterUIEvents2;
})(FilterUIEvents || {});
var TextFilterUI = class extends Common17.ObjectWrapper.ObjectWrapper {
  filterElement;
  #filter;
  suggestionProvider;
  constructor() {
    super();
    this.filterElement = document.createElement("div");
    this.filterElement.classList.add("text-filter");
    const filterToolbar = this.filterElement.createChild("devtools-toolbar");
    filterToolbar.style.borderBottom = "none";
    this.#filter = new ToolbarFilter(void 0, 1, 1, i18nString16(UIStrings16.egSmalldUrlacomb), this.completions.bind(this));
    filterToolbar.appendToolbarItem(this.#filter);
    this.#filter.addEventListener(ToolbarInput.Event.TEXT_CHANGED, () => this.valueChanged());
    this.suggestionProvider = null;
  }
  completions(expression, prefix, force) {
    if (this.suggestionProvider) {
      return this.suggestionProvider(expression, prefix, force);
    }
    return Promise.resolve([]);
  }
  isActive() {
    return Boolean(this.#filter.valueWithoutSuggestion());
  }
  element() {
    return this.filterElement;
  }
  value() {
    return this.#filter.valueWithoutSuggestion();
  }
  setValue(value) {
    this.#filter.setValue(value);
    this.valueChanged();
  }
  focus() {
    this.#filter.focus();
  }
  setSuggestionProvider(suggestionProvider) {
    this.#filter.clearAutocomplete();
    this.suggestionProvider = suggestionProvider;
  }
  valueChanged() {
    this.dispatchEventToListeners("FilterChanged" /* FILTER_CHANGED */);
  }
  clear() {
    this.setValue("");
  }
};
var NamedBitSetFilterUIElement = class extends HTMLElement {
  #options = { items: [] };
  #shadow = this.attachShadow({ mode: "open" });
  #namedBitSetFilterUI;
  set options(options) {
    if (this.#options.items.toString() === options.items.toString() && this.#options.setting === options.setting) {
      return;
    }
    this.#options = options;
    this.#shadow.innerHTML = "";
    this.#namedBitSetFilterUI = void 0;
  }
  getOrCreateNamedBitSetFilterUI() {
    if (this.#namedBitSetFilterUI) {
      return this.#namedBitSetFilterUI;
    }
    const namedBitSetFilterUI = new NamedBitSetFilterUI(this.#options.items, this.#options.setting);
    namedBitSetFilterUI.element().classList.add("named-bitset-filter");
    const styleElement = this.#shadow.createChild("style");
    styleElement.textContent = filter_css_default;
    const disclosureElement = this.#shadow.createChild("div", "named-bit-set-filter-disclosure");
    disclosureElement.appendChild(namedBitSetFilterUI.element());
    namedBitSetFilterUI.addEventListener("FilterChanged" /* FILTER_CHANGED */, this.#filterChanged.bind(this));
    this.#namedBitSetFilterUI = namedBitSetFilterUI;
    return this.#namedBitSetFilterUI;
  }
  #filterChanged() {
    const domEvent = new CustomEvent("filterChanged");
    this.dispatchEvent(domEvent);
  }
};
customElements.define("devtools-named-bit-set-filter", NamedBitSetFilterUIElement);
var NamedBitSetFilterUI = class _NamedBitSetFilterUI extends Common17.ObjectWrapper.ObjectWrapper {
  filtersElement;
  typeFilterElementTypeNames = /* @__PURE__ */ new WeakMap();
  allowedTypes = /* @__PURE__ */ new Set();
  typeFilterElements = [];
  setting;
  constructor(items, setting) {
    super();
    this.filtersElement = document.createElement("div");
    this.filtersElement.classList.add("filter-bitset-filter");
    this.filtersElement.setAttribute("jslog", `${VisualLogging18.section("filter-bitset")}`);
    markAsListBox(this.filtersElement);
    markAsMultiSelectable(this.filtersElement);
    Tooltip.install(this.filtersElement, i18nString16(UIStrings16.sclickToSelectMultipleTypes, {
      PH1: KeyboardShortcut.shortcutToString("", Modifiers.CtrlOrMeta.value)
    }));
    this.addBit(_NamedBitSetFilterUI.ALL_TYPES, i18nString16(UIStrings16.allStrings), _NamedBitSetFilterUI.ALL_TYPES);
    this.typeFilterElements[0].tabIndex = 0;
    this.filtersElement.createChild("div", "filter-bitset-filter-divider");
    for (let i = 0; i < items.length; ++i) {
      this.addBit(items[i].name, items[i].label(), items[i].jslogContext, items[i].title);
    }
    if (setting) {
      this.setting = setting;
      setting.addChangeListener(this.settingChanged.bind(this));
      this.settingChanged();
    } else {
      this.toggleTypeFilter(
        _NamedBitSetFilterUI.ALL_TYPES,
        false
        /* allowMultiSelect */
      );
    }
  }
  reset() {
    this.toggleTypeFilter(
      _NamedBitSetFilterUI.ALL_TYPES,
      false
      /* allowMultiSelect */
    );
  }
  isActive() {
    return !this.allowedTypes.has(_NamedBitSetFilterUI.ALL_TYPES);
  }
  element() {
    return this.filtersElement;
  }
  accept(typeName) {
    return this.allowedTypes.has(_NamedBitSetFilterUI.ALL_TYPES) || this.allowedTypes.has(typeName);
  }
  settingChanged() {
    const allowedTypesFromSetting = this.setting.get();
    this.allowedTypes = /* @__PURE__ */ new Set();
    for (const element of this.typeFilterElements) {
      const typeName = this.typeFilterElementTypeNames.get(element);
      if (typeName && allowedTypesFromSetting[typeName]) {
        this.allowedTypes.add(typeName);
      }
    }
    this.update();
  }
  update() {
    if (this.allowedTypes.size === 0 || this.allowedTypes.has(_NamedBitSetFilterUI.ALL_TYPES)) {
      this.allowedTypes = /* @__PURE__ */ new Set();
      this.allowedTypes.add(_NamedBitSetFilterUI.ALL_TYPES);
    }
    for (const element of this.typeFilterElements) {
      const typeName = this.typeFilterElementTypeNames.get(element);
      const active = this.allowedTypes.has(typeName || "");
      element.classList.toggle("selected", active);
      setSelected(element, active);
    }
    this.dispatchEventToListeners("FilterChanged" /* FILTER_CHANGED */);
  }
  addBit(name, label, jslogContext, title) {
    const typeFilterElement = this.filtersElement.createChild("span", name);
    typeFilterElement.tabIndex = -1;
    this.typeFilterElementTypeNames.set(typeFilterElement, name);
    createTextChild(typeFilterElement, label);
    markAsOption(typeFilterElement);
    if (title) {
      typeFilterElement.title = title;
    }
    typeFilterElement.addEventListener("click", this.onTypeFilterClicked.bind(this), false);
    typeFilterElement.addEventListener("keydown", this.onTypeFilterKeydown.bind(this), false);
    typeFilterElement.setAttribute("jslog", `${VisualLogging18.item(jslogContext).track({ click: true })}`);
    this.typeFilterElements.push(typeFilterElement);
  }
  onTypeFilterClicked(event) {
    const e = event;
    let toggle6;
    if (Host10.Platform.isMac()) {
      toggle6 = e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey;
    } else {
      toggle6 = e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey;
    }
    if (e.target) {
      const element = e.target;
      const typeName = this.typeFilterElementTypeNames.get(element);
      this.toggleTypeFilter(typeName, toggle6);
    }
  }
  onTypeFilterKeydown(event) {
    const element = event.target;
    if (!element) {
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowUp" || event.key === "Tab" && event.shiftKey) {
      if (this.keyFocusNextBit(
        element,
        true
        /* selectPrevious */
      )) {
        event.consume(true);
      }
    } else if (event.key === "ArrowRight" || event.key === "ArrowDown" || event.key === "Tab" && !event.shiftKey) {
      if (this.keyFocusNextBit(
        element,
        false
        /* selectPrevious */
      )) {
        event.consume(true);
      }
    } else if (Platform20.KeyboardUtilities.isEnterOrSpaceKey(event)) {
      this.onTypeFilterClicked(event);
    }
  }
  keyFocusNextBit(target, selectPrevious) {
    let index = this.typeFilterElements.indexOf(target);
    if (index === -1) {
      index = this.typeFilterElements.findIndex((el) => el.classList.contains("selected"));
      if (index === -1) {
        index = selectPrevious ? this.typeFilterElements.length : -1;
      }
    }
    const nextIndex = selectPrevious ? index - 1 : index + 1;
    if (nextIndex < 0 || nextIndex >= this.typeFilterElements.length) {
      return false;
    }
    const nextElement = this.typeFilterElements[nextIndex];
    nextElement.tabIndex = 0;
    target.tabIndex = -1;
    nextElement.focus();
    return true;
  }
  toggleTypeFilter(typeName, allowMultiSelect) {
    if (allowMultiSelect && typeName !== _NamedBitSetFilterUI.ALL_TYPES) {
      this.allowedTypes.delete(_NamedBitSetFilterUI.ALL_TYPES);
    } else {
      this.allowedTypes = /* @__PURE__ */ new Set();
    }
    if (this.allowedTypes.has(typeName)) {
      this.allowedTypes.delete(typeName);
    } else {
      this.allowedTypes.add(typeName);
    }
    if (this.allowedTypes.size === 0) {
      this.allowedTypes.add(_NamedBitSetFilterUI.ALL_TYPES);
    }
    if (this.setting) {
      const updatedSetting = {};
      for (const type of this.allowedTypes) {
        updatedSetting[type] = true;
      }
      this.setting.set(updatedSetting);
    } else {
      this.update();
    }
  }
  static ALL_TYPES = "all";
};
var CheckboxFilterUI = class extends Common17.ObjectWrapper.ObjectWrapper {
  filterElement;
  activeWhenChecked;
  checkbox;
  constructor(title, activeWhenChecked, setting, jslogContext) {
    super();
    this.filterElement = document.createElement("div");
    this.filterElement.classList.add("filter-checkbox-filter");
    this.activeWhenChecked = Boolean(activeWhenChecked);
    this.checkbox = CheckboxLabel.create(title, void 0, void 0, jslogContext);
    this.filterElement.appendChild(this.checkbox);
    if (setting) {
      bindCheckbox(this.checkbox, setting);
    } else {
      this.checkbox.checked = true;
    }
    this.checkbox.addEventListener("change", this.fireUpdated.bind(this), false);
  }
  isActive() {
    return this.activeWhenChecked === this.checkbox.checked;
  }
  checked() {
    return this.checkbox.checked;
  }
  setChecked(checked) {
    this.checkbox.checked = checked;
  }
  element() {
    return this.filterElement;
  }
  labelElement() {
    return this.checkbox;
  }
  fireUpdated() {
    this.dispatchEventToListeners("FilterChanged" /* FILTER_CHANGED */);
  }
};

// ../../front_end/ui/legacy/FilterSuggestionBuilder.ts
var FilterSuggestionBuilder_exports = {};
__export(FilterSuggestionBuilder_exports, {
  FilterSuggestionBuilder: () => FilterSuggestionBuilder
});
import * as Platform21 from "../../core/platform/platform.js";
var FilterSuggestionBuilder = class {
  keys;
  valueSorter;
  valuesMap = /* @__PURE__ */ new Map();
  constructor(keys, valueSorter) {
    this.keys = keys;
    this.valueSorter = valueSorter || ((_, result) => result.sort());
  }
  completions(_expression, prefix, force) {
    if (!prefix && !force) {
      return Promise.resolve([]);
    }
    const negative = prefix.startsWith("-");
    if (negative) {
      prefix = prefix.substring(1);
    }
    const modifier = negative ? "-" : "";
    const valueDelimiterIndex = prefix.indexOf(":");
    const suggestions = [];
    if (valueDelimiterIndex === -1) {
      const matcher = new RegExp("^" + Platform21.StringUtilities.escapeForRegExp(prefix), "i");
      for (const key of this.keys) {
        if (matcher.test(key)) {
          suggestions.push({ text: modifier + key + ":" });
        }
      }
    } else {
      const key = prefix.substring(0, valueDelimiterIndex).toLowerCase();
      const value = prefix.substring(valueDelimiterIndex + 1);
      const matcher = new RegExp("^" + Platform21.StringUtilities.escapeForRegExp(value), "i");
      const values = Array.from(this.valuesMap.get(key) || /* @__PURE__ */ new Set());
      this.valueSorter(key, values);
      for (const item8 of values) {
        if (matcher.test(item8) && item8 !== value) {
          suggestions.push({ text: modifier + key + ":" + item8 });
        }
      }
    }
    return Promise.resolve(suggestions);
  }
  addItem(key, value) {
    if (!value) {
      return;
    }
    let set = this.valuesMap.get(key);
    if (!set) {
      set = /* @__PURE__ */ new Set();
      this.valuesMap.set(key, set);
    }
    set.add(value);
  }
  clear() {
    this.valuesMap.clear();
  }
};

// ../../front_end/ui/legacy/ForwardedInputEventHandler.ts
var ForwardedInputEventHandler_exports = {};
__export(ForwardedInputEventHandler_exports, {
  ForwardedInputEventHandler: () => ForwardedInputEventHandler
});
import * as Host11 from "../../core/host/host.js";
var ForwardedInputEventHandler = class {
  constructor() {
    Host11.InspectorFrontendHost.InspectorFrontendHostInstance.events.addEventListener(
      Host11.InspectorFrontendHostAPI.Events.KeyEventUnhandled,
      this.#onKeyEventUnhandled,
      this
    );
  }
  async #onKeyEventUnhandled(event) {
    const { type, key, keyCode, modifiers } = event.data;
    if (type !== "keydown") {
      return;
    }
    const context = Context.instance();
    const shortcutRegistry = ShortcutRegistry.instance();
    context.setFlavor(ForwardedShortcut, ForwardedShortcut.instance);
    await shortcutRegistry.handleKey(KeyboardShortcut.makeKey(keyCode, modifiers), key);
    context.setFlavor(ForwardedShortcut, null);
  }
};
new ForwardedInputEventHandler();

// ../../front_end/ui/legacy/InplaceEditor.ts
var InplaceEditor_exports = {};
__export(InplaceEditor_exports, {
  Config: () => Config,
  InplaceEditor: () => InplaceEditor
});
import * as Platform22 from "../../core/platform/platform.js";
var inplaceEditorInstance = null;
var InplaceEditor = class _InplaceEditor {
  focusRestorer;
  static startEditing(element, config) {
    if (!inplaceEditorInstance) {
      inplaceEditorInstance = new _InplaceEditor();
    }
    return inplaceEditorInstance.startEditing(element, config);
  }
  editorContent(editingContext) {
    const element = editingContext.element;
    if (element.tagName === "INPUT" && element.type === "text") {
      return element.value;
    }
    return element.textContent || "";
  }
  setUpEditor(editingContext) {
    const element = editingContext.element;
    element.classList.add("editing");
    element.setAttribute("contenteditable", "plaintext-only");
    const oldRole = element.getAttribute("role");
    markAsTextBox(element);
    editingContext.oldRole = oldRole;
    const oldTabIndex = element.getAttribute("tabIndex");
    if (typeof oldTabIndex !== "number" || oldTabIndex < 0) {
      element.tabIndex = 0;
    }
    this.focusRestorer = new ElementFocusRestorer(element);
    editingContext.oldTabIndex = oldTabIndex;
  }
  closeEditor(editingContext) {
    const element = editingContext.element;
    element.classList.remove("editing");
    element.removeAttribute("contenteditable");
    if (typeof editingContext.oldRole !== "string") {
      element.removeAttribute("role");
    } else {
      element.setAttribute("role", editingContext.oldRole);
    }
    if (typeof editingContext.oldTabIndex !== "number") {
      element.removeAttribute("tabIndex");
    } else {
      element.setAttribute("tabIndex", editingContext.oldTabIndex);
    }
    element.scrollTop = 0;
    element.scrollLeft = 0;
  }
  cancelEditing(editingContext) {
    const element = editingContext.element;
    if (element.tagName === "INPUT" && element.type === "text") {
      element.value = editingContext.oldText || "";
    } else {
      element.textContent = editingContext.oldText;
    }
  }
  startEditing(element, config) {
    if (!markBeingEdited(element, true)) {
      return null;
    }
    const editingContext = { element, config, oldRole: null, oldTabIndex: null, oldText: null };
    const committedCallback = config.commitHandler;
    const cancelledCallback = config.cancelHandler;
    const pasteCallback = config.pasteHandler;
    const context = config.context;
    let moveDirection = "";
    const self2 = this;
    this.setUpEditor(editingContext);
    editingContext.oldText = this.editorContent(editingContext);
    function blurEventListener(e) {
      if (!config.blurHandler(element, e)) {
        return;
      }
      editingCommitted.call(element);
    }
    function cleanUpAfterEditing() {
      markBeingEdited(element, false);
      element.removeEventListener("blur", blurEventListener, false);
      element.removeEventListener("keydown", keyDownEventListener, true);
      if (pasteCallback) {
        element.removeEventListener("paste", pasteEventListener, true);
      }
      if (self2.focusRestorer) {
        self2.focusRestorer.restore();
      }
      self2.closeEditor(editingContext);
    }
    function editingCancelled() {
      self2.cancelEditing(editingContext);
      cleanUpAfterEditing();
      cancelledCallback(this, context);
    }
    function editingCommitted() {
      cleanUpAfterEditing();
      committedCallback(this, self2.editorContent(editingContext), editingContext.oldText, context, moveDirection);
      element.dispatchEvent(new Event("change"));
    }
    function defaultFinishHandler(event) {
      if (event.key === "Enter" && !event.shiftKey) {
        return "commit";
      }
      if (event.keyCode === Keys.Esc.code || event.key === Platform22.KeyboardUtilities.ESCAPE_KEY) {
        return "cancel";
      }
      if (event.key === "Tab") {
        return "move-" + (event.shiftKey ? "backward" : "forward");
      }
      return "";
    }
    function handleEditingResult(result, event) {
      if (result === "commit") {
        editingCommitted.call(element);
        event.consume(true);
      } else if (result === "cancel") {
        editingCancelled.call(element);
        event.consume(true);
      } else if (result?.startsWith("move-")) {
        moveDirection = result.substring(5);
        if (event.key === "Tab") {
          event.consume(true);
        }
        blurEventListener();
      }
    }
    function pasteEventListener(event) {
      if (!pasteCallback) {
        return;
      }
      const result = pasteCallback(event);
      handleEditingResult(result, event);
    }
    function keyDownEventListener(event) {
      let result = defaultFinishHandler(event);
      if (!result && config.postKeydownFinishHandler) {
        const postKeydownResult = config.postKeydownFinishHandler(event);
        if (postKeydownResult) {
          result = postKeydownResult;
        }
      }
      handleEditingResult(result, event);
    }
    element.addEventListener("blur", blurEventListener, false);
    element.addEventListener("keydown", keyDownEventListener, true);
    if (pasteCallback !== void 0) {
      element.addEventListener("paste", pasteEventListener, true);
    }
    const handle = { cancel: editingCancelled.bind(element), commit: editingCommitted.bind(element) };
    return handle;
  }
};
var Config = class {
  commitHandler;
  cancelHandler;
  context;
  blurHandler;
  pasteHandler;
  postKeydownFinishHandler;
  constructor(commitHandler, cancelHandler, context, blurHandler = () => true) {
    this.commitHandler = commitHandler;
    this.cancelHandler = cancelHandler;
    this.context = context;
    this.blurHandler = blurHandler;
  }
  setPostKeydownFinishHandler(postKeydownFinishHandler) {
    this.postKeydownFinishHandler = postKeydownFinishHandler;
  }
};

// ../../front_end/ui/legacy/LinkContextMenuProvider.ts
var LinkContextMenuProvider_exports = {};
__export(LinkContextMenuProvider_exports, {
  LinkContextMenuProvider: () => LinkContextMenuProvider
});
import * as Host12 from "../../core/host/host.js";
import * as UIHelpers from "../helpers/helpers.js";
import { Link } from "../kit/kit.js";
var LinkContextMenuProvider = class {
  appendApplicableItems(_event, contextMenu, target) {
    let targetNode = target;
    while (targetNode && !(targetNode instanceof Link)) {
      targetNode = targetNode.parentNodeOrShadowHost();
    }
    if (!targetNode?.href) {
      return;
    }
    const node = targetNode;
    contextMenu.revealSection().appendItem(openLinkExternallyLabel(), () => {
      if (node.href) {
        UIHelpers.openInNewTab(node.href, node.allowPrivileged);
      }
    }, { jslogContext: "open-in-new-tab" });
    contextMenu.revealSection().appendItem(copyLinkAddressLabel(), () => {
      if (node.href) {
        Host12.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(node.href);
      }
    }, { jslogContext: "copy-link-address" });
  }
};

// ../../front_end/ui/legacy/ListWidget.ts
var ListWidget_exports = {};
__export(ListWidget_exports, {
  Editor: () => Editor,
  ListWidget: () => ListWidget
});
import * as i18n33 from "../../core/i18n/i18n.js";
import * as Platform23 from "../../core/platform/platform.js";
import * as Buttons9 from "../components/buttons/buttons.js";
import { html as html13, nothing as nothing12, render as render17 } from "../lit/lit.js";
import * as VisualLogging19 from "../visual_logging/visual_logging.js";

// gen/front_end/ui/legacy/listWidget.css.js
var listWidget_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.list {
  flex: auto 0 1;
  overflow-y: auto;
  flex-direction: column;

  --override-background-list-item-color: var(--sys-color-neutral-container);

  &:has(div) {
    border: var(--sys-size-1) solid var(--sys-color-divider);
  }
}

.list-separator {
  background: var(--sys-color-divider);
  height: var(--sys-size-1);
}

.list-item {
  flex: none;
  min-height: var(--sys-size-12);
  display: flex;
  align-items: center;
  position: relative;
  overflow: hidden;
}

.list-item:focus-within:not(:active) {
  background: var(--sys-color-state-hover-on-subtle);
}

.list-widget-input-validation-error {
  color: var(--sys-color-error);
  margin: 0 var(--sys-size-3);
}

.controls-container {
  display: flex;
  flex-direction: row;
  justify-content: flex-end;
  align-items: stretch;
  pointer-events: none;
}

.controls-gradient {
  flex: 0 1 var(--sys-size-16);

  .list-item:hover & {
    background-image: linear-gradient(90deg, transparent, var(--sys-color-cdt-base-container));
  }

  .list-item:focus-within:not(:active) & {
    background-image: linear-gradient(90deg, transparent, var(--override-background-list-item-color));
  }
}

.controls-buttons {
  flex: none;
  display: flex;
  flex-direction: row;
  align-items: center;
  pointer-events: auto;
  visibility: hidden;
  background-color: var(--sys-color-cdt-base-container);

  .list-item:hover & {
    visibility: visible;
  }

  .list-item:focus-within:not(:active) & {
    background-color: var(--override-background-list-item-color);
    visibility: visible;
  }
}

.editor-container {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  flex: none;
  background: var(--sys-color-surface3);
  overflow: hidden;
}

.editor-content {
  flex: auto;
  display: flex;
  flex-direction: column;
  align-items: stretch;
}

.editor-buttons {
  flex: none;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: flex-start;
  padding: var(--sys-size-3);
  gap: var(--sys-size-6);
}

.editor-content input {
  margin-right: var(--sys-size-5);
}

.editor-content input.error-input {
  background-color: var(--sys-color-cdt-base-container);
}

@media (forced-colors: active) {
  .list-item:focus-within .controls-buttons,
  .list-item:hover .controls-buttons {
    background-color: canvas;
  }

  .list-item:focus-within,
  .list-item:hover {
    forced-color-adjust: none;
    background: Highlight;
  }

  .list-item:focus-within *,
  .list-item:hover * {
    color: HighlightText;
  }

  .list-item:focus-within .controls-gradient,
  .list-item:hover .controls-gradient {
    background-image: unset;
  }
}

/*# sourceURL=${import.meta.resolve("./listWidget.css")} */`;

// ../../front_end/ui/legacy/ListWidget.ts
var UIStrings17 = {
  /**
   * @description Tooltip text for the edit button in a list widget.
   */
  editString: "Edit",
  /**
   * @description Tooltip text for the remove button in a list widget.
   */
  removeString: "Remove",
  /**
   * @description Button text to save changes when editing an item in a list widget.
   */
  saveString: "Save",
  /**
   * @description Button text to add a new item in a list widget.
   */
  addString: "Add",
  /**
   * @description Button text to cancel editing an item in a list widget.
   */
  cancelString: "Cancel",
  /**
   * @description Announcement text for screen readers when changes to a list widget item are saved.
   */
  changesSaved: "Changes to item have been saved",
  /**
   * @description Announcement text for screen readers when a list widget item is removed.
   */
  removedItem: "Item has been removed"
};
var str_17 = i18n33.i18n.registerUIStrings("ui/legacy/ListWidget.ts", UIStrings17);
var i18nString17 = i18n33.i18n.getLocalizedString.bind(void 0, str_17);
var ListWidget = class extends VBox {
  delegate;
  list;
  lastSeparator;
  focusRestorer;
  #items;
  editable;
  elements;
  editor;
  editItem;
  editElement;
  emptyPlaceholder;
  isTable;
  headerElement = null;
  constructor(delegate, delegatesFocus = true, isTable = false) {
    super({ useShadowDom: true, delegatesFocus });
    this.registerRequiredCSS(listWidget_css_default);
    this.delegate = delegate;
    this.list = this.contentElement.createChild("div", "list");
    this.lastSeparator = false;
    this.focusRestorer = null;
    this.#items = [];
    this.editable = [];
    this.elements = [];
    this.editor = null;
    this.editItem = null;
    this.editElement = null;
    this.emptyPlaceholder = null;
    this.isTable = isTable;
    if (isTable) {
      this.list.role = "table";
    }
    this.updatePlaceholder();
  }
  get items() {
    return this.#items;
  }
  clear() {
    this.#items = [];
    this.editable = [];
    this.elements = [];
    this.lastSeparator = false;
    this.list.removeChildren();
    if (this.headerElement) {
      this.list.appendChild(this.headerElement);
    }
    this.updatePlaceholder();
    this.stopEditing();
  }
  setHeader(header) {
    if (this.headerElement) {
      this.headerElement.remove();
    }
    this.headerElement = header;
    this.list.insertBefore(header, this.list.firstChild);
  }
  updateItem(index, newItem, editable, focusable = true, controlLabels = {}) {
    if (index < 0 || index >= this.#items.length) {
      this.appendItem(newItem, editable, focusable, controlLabels);
      return;
    }
    this.#items[index] = newItem;
    this.editable[index] = editable;
    const element = this.elements[index];
    const [content, controls] = element.children;
    if (controls) {
      element.removeChild(controls);
    }
    this.delegate.updateItem?.(content, newItem, editable, index);
    element.classList.toggle("editable", editable);
    if (editable) {
      if (focusable) {
        element.tabIndex = 0;
      }
      element.appendChild(this.createControls(newItem, element, controlLabels));
    }
  }
  appendItem(item8, editable, focusable = true, controlLabels = {}) {
    if (this.lastSeparator && this.#items.length) {
      const element2 = document.createElement("div");
      element2.classList.add("list-separator");
      if (this.isTable) {
        element2.role = "rowgroup";
      }
      this.list.appendChild(element2);
    }
    this.lastSeparator = false;
    this.#items.push(item8);
    this.editable.push(editable);
    const element = this.list.createChild("div", "list-item");
    if (this.isTable) {
      element.role = "rowgroup";
    }
    const content = this.delegate.renderItem(item8, editable, this.#items.length - 1);
    if (!content.hasAttribute("jslog")) {
      element.setAttribute("jslog", `${VisualLogging19.item().track({ resize: true })}`);
    }
    element.appendChild(content);
    if (editable) {
      element.classList.add("editable");
      if (focusable) {
        element.tabIndex = 0;
      }
      element.appendChild(this.createControls(item8, element, controlLabels));
    }
    this.elements.push(element);
    this.updatePlaceholder();
  }
  appendSeparator() {
    this.lastSeparator = true;
  }
  removeItem(index) {
    if (this.editItem === this.#items[index]) {
      this.stopEditing();
    }
    const element = this.elements[index];
    const previous = element.previousElementSibling;
    const previousIsSeparator = previous?.classList.contains("list-separator");
    const next = element.nextElementSibling;
    const nextIsSeparator = next?.classList.contains("list-separator");
    if (previousIsSeparator && (nextIsSeparator || !next)) {
      previous?.remove();
    }
    if (nextIsSeparator && !previous) {
      next?.remove();
    }
    element.remove();
    this.elements.splice(index, 1);
    this.#items.splice(index, 1);
    this.editable.splice(index, 1);
    this.updatePlaceholder();
  }
  addNewItem(index, item8) {
    this.startEditing(item8, null, this.elements[index] || null);
  }
  setEmptyPlaceholder(element) {
    this.emptyPlaceholder = element;
    this.updatePlaceholder();
  }
  createControls(item8, element, controlLabels) {
    const controls = document.createElement("div");
    controls.classList.add("controls-container");
    controls.classList.add("fill");
    render17(html13`
      <div class="controls-gradient"></div>
      <div class="controls-buttons">
        <devtools-toolbar>
          ${controlLabels?.hideEdit ? nothing12 : html13`<devtools-button class=toolbar-button
                           .iconName=${"edit"}
                           .jslogContext=${"edit-item"}
                           .title=${controlLabels?.edit ?? i18nString17(UIStrings17.editString)}
                           .variant=${Buttons9.Button.Variant.ICON}
                           @click=${onEditClicked}></devtools-button>`}
          <devtools-button class=toolbar-button
                           .iconName=${"bin"}
                           .jslogContext=${"remove-item"}
                           .title=${controlLabels?.delete ?? i18nString17(UIStrings17.removeString)}
                           .variant=${Buttons9.Button.Variant.ICON}
                           @click=${onRemoveClicked}></devtools-button>
        </devtools-toolbar>
      </div>`, controls, { host: this });
    return controls;
    function onEditClicked() {
      const index = this.elements.indexOf(element);
      const insertionPoint = this.elements[index + 1] || null;
      this.startEditing(item8, element, insertionPoint);
    }
    function onRemoveClicked() {
      const index = this.elements.indexOf(element);
      this.element.focus();
      this.delegate.removeItemRequested(this.#items[index], index);
      LiveAnnouncer.alert(i18nString17(UIStrings17.removedItem));
      if (this.elements.length >= 1) {
        this.elements[Math.min(index, this.elements.length - 1)].focus();
      }
    }
  }
  wasShown() {
    super.wasShown();
    this.stopEditing();
  }
  updatePlaceholder() {
    if (!this.emptyPlaceholder) {
      return;
    }
    if (!this.elements.length && !this.editor) {
      this.list.appendChild(this.emptyPlaceholder);
    } else {
      this.emptyPlaceholder.remove();
    }
  }
  startEditing(item8, element, insertionPoint) {
    if (element && this.editElement === element) {
      return;
    }
    this.stopEditing();
    this.focusRestorer = new ElementFocusRestorer(this.element);
    this.list.classList.add("list-editing");
    this.element.classList.add("list-editing");
    this.editItem = item8;
    this.editElement = element;
    if (element) {
      element.classList.add("hidden");
    }
    const index = element ? this.elements.indexOf(element) : -1;
    this.editor = this.delegate.beginEdit(item8);
    this.updatePlaceholder();
    this.list.insertBefore(this.editor.element, insertionPoint);
    this.editor.beginEdit(
      item8,
      index,
      element ? i18nString17(UIStrings17.saveString) : i18nString17(UIStrings17.addString),
      this.commitEditing.bind(this),
      this.stopEditing.bind(this)
    );
  }
  commitEditing() {
    const editItem = this.editItem;
    const isNew = !this.editElement;
    const editor = this.editor;
    const focusElementIndex = this.editElement ? this.elements.indexOf(this.editElement) : this.elements.length - 1;
    this.stopEditing();
    if (editItem !== null) {
      this.delegate.commitEdit(editItem, editor, isNew);
      LiveAnnouncer.alert(i18nString17(UIStrings17.changesSaved));
      if (this.elements[focusElementIndex]) {
        this.elements[focusElementIndex].focus();
      }
    }
  }
  stopEditing() {
    this.list.classList.remove("list-editing");
    this.element.classList.remove("list-editing");
    if (this.focusRestorer) {
      this.focusRestorer.restore();
    }
    if (this.editElement) {
      this.editElement.classList.remove("hidden");
    }
    if (this.editor?.element.parentElement) {
      this.editor.element.remove();
    }
    this.editor = null;
    this.editItem = null;
    this.editElement = null;
    this.updatePlaceholder();
  }
};
var Editor = class {
  element;
  #contentElement;
  commitButton;
  cancelButton;
  errorMessageContainer;
  controls = [];
  controlByName = /* @__PURE__ */ new Map();
  validators = [];
  commit = null;
  cancel = null;
  item = null;
  index = -1;
  constructor() {
    this.element = document.createElement("div");
    this.element.classList.add("editor-container");
    this.element.setAttribute("jslog", `${VisualLogging19.pane("editor").track({ resize: true })}`);
    this.element.addEventListener(
      "keydown",
      onKeyDown.bind(null, Platform23.KeyboardUtilities.isEscKey, this.cancelClicked.bind(this)),
      false
    );
    this.#contentElement = this.element.createChild("div", "editor-content");
    this.#contentElement.addEventListener("keydown", onKeyDown.bind(null, (event) => {
      if (event.key !== "Enter") {
        return false;
      }
      if (event.target instanceof HTMLSelectElement) {
        return false;
      }
      return true;
    }, this.commitClicked.bind(this)), false);
    const buttonsRow = this.element.createChild("div", "editor-buttons");
    this.cancelButton = createTextButton(i18nString17(UIStrings17.cancelString), this.cancelClicked.bind(this), {
      jslogContext: "cancel",
      variant: Buttons9.Button.Variant.OUTLINED
    });
    this.cancelButton.setAttribute("jslog", `${VisualLogging19.action("cancel").track({ click: true })}`);
    buttonsRow.appendChild(this.cancelButton);
    this.commitButton = createTextButton("", this.commitClicked.bind(this), {
      jslogContext: "commit",
      variant: Buttons9.Button.Variant.PRIMARY
    });
    buttonsRow.appendChild(this.commitButton);
    this.errorMessageContainer = this.element.createChild("div", "list-widget-input-validation-error");
    markAsAlert(this.errorMessageContainer);
    function onKeyDown(predicate, callback, event) {
      if (predicate(event)) {
        event.consume(true);
        callback();
      }
    }
  }
  contentElement() {
    return this.#contentElement;
  }
  createInput(name, type, title, validator) {
    const input = createInput("", type);
    input.placeholder = title;
    input.addEventListener("input", this.validateControls.bind(this, false), false);
    input.setAttribute("jslog", `${VisualLogging19.textField().track({ change: true, keydown: "Enter" }).context(name)}`);
    setLabel(input, title);
    this.controlByName.set(name, input);
    this.controls.push(input);
    this.validators.push((item8, index) => validator(item8, index, input));
    return input;
  }
  createSelect(name, options, validator, title) {
    const select = document.createElement("select");
    select.setAttribute("jslog", `${VisualLogging19.dropDown().track({ change: true }).context(name)}`);
    for (let index = 0; index < options.length; ++index) {
      const option = select.createChild("option");
      option.value = options[index];
      option.textContent = options[index];
      option.setAttribute(
        "jslog",
        `${VisualLogging19.item(Platform23.StringUtilities.toKebabCase(options[index])).track({ click: true })}`
      );
    }
    if (title) {
      Tooltip.install(select, title);
      setLabel(select, title);
    }
    select.addEventListener("input", this.validateControls.bind(this, false), false);
    select.addEventListener("blur", this.validateControls.bind(this, false), false);
    this.controlByName.set(name, select);
    this.controls.push(select);
    this.validators.push((item8, index) => validator(item8, index, select));
    return select;
  }
  /**
   * Adds an existing element, for example the element of a widget, as an
   * editor control. The editor marks the element as invalid when the
   * validator fails. The caller keeps its own reference to the control to
   * read and write its value.
   */
  addCustomControl(element, validator) {
    this.controls.push(element);
    this.validators.push(validator);
  }
  control(name) {
    const control = this.controlByName.get(name);
    if (!control) {
      throw new Error(`Control with name ${name} does not exist, please verify.`);
    }
    return control;
  }
  validateControls(forceValid) {
    let allValid = true;
    this.errorMessageContainer.textContent = "";
    for (let index = 0; index < this.controls.length; ++index) {
      const input = this.controls[index];
      const { valid, errorMessage } = this.validators[index].call(null, this.item, this.index);
      input.classList.toggle("error-input", !valid && !forceValid);
      if (valid || forceValid) {
        setInvalid(input, false);
      } else {
        setInvalid(input, true);
      }
      if (!forceValid && errorMessage) {
        if (this.errorMessageContainer.textContent) {
          const br = document.createElement("br");
          this.errorMessageContainer.append(br);
        }
        this.errorMessageContainer.append(errorMessage);
      }
      allValid = allValid && valid;
    }
    this.commitButton.disabled = !allValid;
  }
  requestValidation() {
    this.validateControls(false);
  }
  beginEdit(item8, index, commitButtonTitle, commit, cancel) {
    this.commit = commit;
    this.cancel = cancel;
    this.item = item8;
    this.index = index;
    this.commitButton.textContent = commitButtonTitle;
    this.element.scrollIntoViewIfNeeded(false);
    if (this.controls.length) {
      this.controls[0].focus();
    }
    this.validateControls(true);
  }
  commitClicked() {
    if (this.commitButton.disabled) {
      return;
    }
    const commit = this.commit;
    this.commit = null;
    this.cancel = null;
    this.item = null;
    this.index = -1;
    if (commit) {
      commit();
    }
  }
  cancelClicked() {
    const cancel = this.cancel;
    this.commit = null;
    this.cancel = null;
    this.item = null;
    this.index = -1;
    if (cancel) {
      cancel();
    }
  }
};

// ../../front_end/ui/legacy/Panel.ts
var Panel_exports = {};
__export(Panel_exports, {
  Panel: () => Panel,
  PanelWithSidebar: () => PanelWithSidebar
});
import * as VisualLogging20 from "../visual_logging/visual_logging.js";
var Panel = class extends VBox {
  panelName;
  constructor(name, useShadowDom) {
    super({
      useShadowDom,
      classes: ["panel", name],
      jslog: `${VisualLogging20.panel().context(name).track({ resize: true })}`
    });
    this.element.setAttribute("aria-label", name);
    this.panelName = name;
    self.UI = self.UI || {};
    self.UI.panels = self.UI.panels || {};
    UI.panels[name] = this;
  }
  get name() {
    return this.panelName;
  }
  searchableView() {
    return null;
  }
  elementsToRestoreScrollPositionsFor() {
    return [];
  }
};
var PanelWithSidebar = class extends Panel {
  panelSplitWidget;
  mainWidget;
  sidebarWidget;
  constructor(name, defaultWidth) {
    super(name);
    this.panelSplitWidget = new SplitWidget(true, false, this.panelName + "-panel-split-view-state", defaultWidth || 200);
    this.panelSplitWidget.show(this.element);
    this.mainWidget = new VBox();
    this.panelSplitWidget.setMainWidget(this.mainWidget);
    this.sidebarWidget = new VBox();
    this.sidebarWidget.setMinimumSize(100, 25);
    this.panelSplitWidget.setSidebarWidget(this.sidebarWidget);
    this.sidebarWidget.element.classList.add("panel-sidebar");
    this.sidebarWidget.element.setAttribute("jslog", `${VisualLogging20.pane("sidebar").track({ resize: true })}`);
  }
  panelSidebarElement() {
    return this.sidebarWidget.element;
  }
  mainElement() {
    return this.mainWidget.element;
  }
  splitWidget() {
    return this.panelSplitWidget;
  }
};

// ../../front_end/ui/legacy/PopoverHelper.ts
var PopoverHelper_exports = {};
__export(PopoverHelper_exports, {
  PopoverHelper: () => PopoverHelper
});
import * as VisualLogging21 from "../visual_logging/visual_logging.js";

// gen/front_end/ui/legacy/popover.css.js
var popover_css_default = `/*
 * Copyright 2017 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */
@scope to (.widget > *) {
  .widget {
    display: flex;
    font: var(--sys-typescale-body4-regular);
    box-shadow: var(--sys-elevation-level2);
    color: var(--sys-color-on-surface);
    background-color: var(--sys-color-base-container-elevated);
    border-radius: var(--sys-shape-corner-small);
    padding: var(--sys-size-4);
    user-select: text;
    overflow: auto;
  }
}

.squiggles-content {
  display: flex;
  flex-direction: column;
  gap: var(--sys-size-3);
}

.squiggles-content-item {
  display: flex;
  align-items: center;
  gap: var(--sys-size-3);

  & devtools-icon {
    cursor: pointer;
  }
}

/*# sourceURL=${import.meta.resolve("./popover.css")} */`;

// ../../front_end/ui/legacy/PopoverHelper.ts
var PopoverHelper = class _PopoverHelper {
  static createPopover = (jslogContext) => {
    const popover2 = new GlassPane(`${VisualLogging21.popover(jslogContext).parent("mapped")}`);
    popover2.registerRequiredCSS(popover_css_default);
    popover2.setSizeBehavior("MeasureContent" /* MEASURE_CONTENT */);
    popover2.setMarginBehavior("DefaultMargin" /* DEFAULT_MARGIN */);
    return popover2;
  };
  disableOnClick;
  getRequest;
  scheduledRequest;
  hidePopoverCallback;
  container;
  showTimeout;
  hideTimeout;
  hidePopoverTimer;
  showPopoverTimer;
  boundMouseDown;
  boundMouseMove;
  boundMouseOut;
  boundScroll;
  boundKeyUp;
  jslogContext;
  constructor(container, getRequest, jslogContext) {
    this.disableOnClick = false;
    this.getRequest = getRequest;
    this.jslogContext = jslogContext;
    this.scheduledRequest = null;
    this.hidePopoverCallback = null;
    this.container = container;
    this.showTimeout = 0;
    this.hideTimeout = 0;
    this.hidePopoverTimer = null;
    this.showPopoverTimer = null;
    this.boundMouseDown = this.mouseDown.bind(this);
    this.boundMouseMove = this.mouseMove.bind(this);
    this.boundMouseOut = this.mouseOut.bind(this);
    this.boundScroll = this.scroll.bind(this);
    this.boundKeyUp = this.keyUp.bind(this);
    this.container.addEventListener("mousedown", this.boundMouseDown, false);
    this.container.addEventListener("mousemove", this.boundMouseMove, false);
    this.container.addEventListener("mouseout", this.boundMouseOut, false);
    this.container.addEventListener("keyup", this.boundKeyUp, false);
    this.setTimeout(1e3);
  }
  setTimeout(showTimeout, hideTimeout) {
    this.showTimeout = showTimeout;
    this.hideTimeout = typeof hideTimeout === "number" ? hideTimeout : showTimeout / 2;
  }
  setDisableOnClick(disableOnClick) {
    this.disableOnClick = disableOnClick;
  }
  eventInScheduledContent(event) {
    return this.scheduledRequest ? this.scheduledRequest.box.contains(event.clientX, event.clientY) : false;
  }
  scroll(_event) {
    this.hidePopover();
  }
  mouseDown(event) {
    if (this.disableOnClick) {
      this.hidePopover();
      return;
    }
    if (this.eventInScheduledContent(event)) {
      return;
    }
    this.startHidePopoverTimer(0);
    this.stopShowPopoverTimer();
    this.startShowPopoverTimer(event, 0);
  }
  keyUp(event) {
    if (event.altKey && event.key === "ArrowDown") {
      if (this.isPopoverVisible()) {
        this.hidePopover();
      } else {
        this.stopShowPopoverTimer();
        this.startHidePopoverTimer(0);
        this.startShowPopoverTimer(event, 0);
      }
      event.stopPropagation();
    } else if (event.key === "Escape" && this.isPopoverVisible()) {
      this.hidePopover();
      event.stopPropagation();
    }
  }
  mouseMove(event) {
    if (this.eventInScheduledContent(event)) {
      this.stopShowPopoverTimer();
      this.startShowPopoverTimer(event, this.isPopoverVisible() ? this.showTimeout * 0.6 : this.showTimeout);
      return;
    }
    this.startHidePopoverTimer(this.hideTimeout);
    this.stopShowPopoverTimer();
    if (event.buttons && this.disableOnClick) {
      return;
    }
    this.startShowPopoverTimer(event, this.isPopoverVisible() ? this.showTimeout * 0.6 : this.showTimeout);
  }
  popoverMouseMove(_event) {
    this.stopHidePopoverTimer();
  }
  popoverMouseOut(popover2, event) {
    if (popover2.isHidden()) {
      return;
    }
    const node = event.relatedTarget;
    if (node && !node.isSelfOrDescendant(popover2.contentElement)) {
      this.startHidePopoverTimer(this.hideTimeout);
    }
  }
  mouseOut(event) {
    if (!this.isPopoverVisible()) {
      return;
    }
    if (!this.eventInScheduledContent(event)) {
      this.startHidePopoverTimer(this.hideTimeout);
    }
  }
  startHidePopoverTimer(timeout) {
    if (!this.hidePopoverCallback || this.hidePopoverTimer) {
      return;
    }
    this.hidePopoverTimer = window.setTimeout(() => {
      this.#hidePopover();
      this.hidePopoverTimer = null;
    }, timeout);
  }
  startShowPopoverTimer(event, timeout) {
    this.scheduledRequest = this.getRequest.call(null, event);
    if (!this.scheduledRequest) {
      return;
    }
    this.showPopoverTimer = window.setTimeout(() => {
      this.showPopoverTimer = null;
      this.stopHidePopoverTimer();
      this.#hidePopover();
      const document2 = event.target.ownerDocument;
      this.showPopover(document2);
    }, timeout);
  }
  stopShowPopoverTimer() {
    if (!this.showPopoverTimer) {
      return;
    }
    clearTimeout(this.showPopoverTimer);
    this.showPopoverTimer = null;
  }
  isPopoverVisible() {
    return Boolean(this.hidePopoverCallback);
  }
  hidePopover() {
    this.stopShowPopoverTimer();
    this.#hidePopover();
  }
  #hidePopover() {
    if (!this.hidePopoverCallback) {
      return;
    }
    this.hidePopoverCallback.call(null);
    this.hidePopoverCallback = null;
  }
  showPopover(document2) {
    const popover2 = _PopoverHelper.createPopover(this.jslogContext);
    const request = this.scheduledRequest;
    if (!request) {
      return;
    }
    void request.show.call(null, popover2).then((success) => {
      if (!success) {
        return;
      }
      if (this.scheduledRequest !== request) {
        if (request.hide) {
          request.hide.call(null);
        }
        return;
      }
      if (popoverHelperInstance) {
        popoverHelperInstance.hidePopover();
      }
      popoverHelperInstance = this;
      VisualLogging21.setMappedParent(popover2.contentElement, this.container);
      popover2.contentElement.style.scrollbarGutter = "stable";
      popover2.contentElement.addEventListener("mousemove", this.popoverMouseMove.bind(this), true);
      popover2.contentElement.addEventListener("mouseout", this.popoverMouseOut.bind(this, popover2), true);
      popover2.setContentAnchorBox(request.box);
      popover2.show(document2);
      this.container.addEventListener("scroll", this.boundScroll, true);
      this.hidePopoverCallback = () => {
        if (request.hide) {
          request.hide.call(null);
        }
        popover2.hide();
        popoverHelperInstance = null;
        this.container.removeEventListener("scroll", this.boundScroll, true);
      };
    });
  }
  stopHidePopoverTimer() {
    if (!this.hidePopoverTimer) {
      return;
    }
    clearTimeout(this.hidePopoverTimer);
    this.hidePopoverTimer = null;
    this.stopShowPopoverTimer();
  }
  dispose() {
    this.container.removeEventListener("mousedown", this.boundMouseDown, false);
    this.container.removeEventListener("mousemove", this.boundMouseMove, false);
    this.container.removeEventListener("mouseout", this.boundMouseOut, false);
    this.container.removeEventListener("keyup", this.boundKeyUp, false);
  }
};
var popoverHelperInstance = null;

// ../../front_end/ui/legacy/ProgressIndicator.ts
var ProgressIndicator_exports = {};
__export(ProgressIndicator_exports, {
  ProgressIndicator: () => ProgressIndicator
});

// gen/front_end/ui/legacy/progressIndicator.css.js
var progressIndicator_css_default = `/*
 * Copyright 2014 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.progress-indicator-shadow-stop-button {
  background-color: var(--sys-color-error-bright);
  border: 0;
  height: var(--sys-size-6);
  border-radius: var(--sys-size-2);
}

.progress-indicator-shadow-container {
  display: flex;
  flex: 1 0 auto;
  align-items: center;
}

.progress-indicator-shadow-container .title {
  text-overflow: ellipsis;
  overflow: hidden;
  max-width: var(--sys-size-22);
  margin-right: var(--sys-size-2);
  color: var(--sys-color-token-subtle);
}

.progress-indicator-shadow-container progress {
  flex: auto;
  margin: 0 var(--sys-size-2);
  width: var(--sys-size-19);
}

/*# sourceURL=${import.meta.resolve("./progressIndicator.css")} */`;

// ../../front_end/ui/legacy/ProgressIndicator.ts
var ProgressIndicator = class extends HTMLElement {
  static observedAttributes = ["label", "total-work", "worked"];
  #shadowRoot;
  #contentElement;
  #labelElement;
  #progressElement;
  #stopButton;
  #isCanceled = false;
  #worked = 0;
  #isDone = false;
  constructor() {
    super();
    this.#shadowRoot = createShadowRootWithCoreStyles(this, { cssFile: progressIndicator_css_default });
    this.#contentElement = this.#shadowRoot.createChild("div", "progress-indicator-shadow-container");
    this.#labelElement = this.#contentElement.createChild("div", "title");
    this.#progressElement = this.#contentElement.createChild("progress");
    this.#progressElement.value = 0;
  }
  // Attributes initialize or update the underlying properties without reflecting subsequent property mutations back.
  attributeChangedCallback(name, _oldValue, newValue) {
    if (name === "label") {
      this.title = newValue ?? "";
    } else if (name === "total-work") {
      const value = Number(newValue);
      if (Number.isFinite(value)) {
        this.totalWork = value;
      }
    } else if (name === "worked") {
      const value = Number(newValue);
      if (Number.isFinite(value)) {
        this.worked = value;
      }
    }
  }
  connectedCallback() {
    this.classList.add("progress-indicator");
    if (!this.#stopButton && !this.hasAttribute("no-stop-button")) {
      this.#stopButton = this.#contentElement.createChild("button", "progress-indicator-shadow-stop-button");
      this.#stopButton.addEventListener("click", () => {
        this.canceled = true;
        this.dispatchEvent(new Event("canceled"));
      });
    }
  }
  set done(done) {
    if (this.#isDone === done) {
      return;
    }
    this.#isDone = done;
    if (done) {
      this.remove();
    }
  }
  get done() {
    return this.#isDone;
  }
  set canceled(value) {
    this.#isCanceled = value;
  }
  get canceled() {
    return this.#isCanceled;
  }
  set title(title) {
    this.#labelElement.textContent = title;
  }
  get title() {
    return this.#labelElement.textContent;
  }
  set totalWork(totalWork) {
    this.#progressElement.max = totalWork;
  }
  get totalWork() {
    return this.#progressElement.max;
  }
  set worked(worked) {
    this.#worked = worked;
    this.#progressElement.value = worked;
  }
  get worked() {
    return this.#worked;
  }
};
customElements.define("devtools-progress", ProgressIndicator);

// ../../front_end/ui/legacy/RemoteDebuggingTerminatedScreen.ts
var RemoteDebuggingTerminatedScreen_exports = {};
__export(RemoteDebuggingTerminatedScreen_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW6,
  RemoteDebuggingTerminatedScreen: () => RemoteDebuggingTerminatedScreen
});
import * as i18n35 from "../../core/i18n/i18n.js";
import * as Buttons10 from "../components/buttons/buttons.js";
import { html as html14, render as render18 } from "../lit/lit.js";

// gen/front_end/ui/legacy/remoteDebuggingTerminatedScreen.css.js
var remoteDebuggingTerminatedScreen_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */
@scope to (devtools-widget > *) {
  .header {
    padding-top: var(--sys-size-3);
    margin: var(--sys-size-5) var(--sys-size-5) var(--sys-size-5) var(--sys-size-8);
    font: var(--sys-typescale-body2-medium);
  }

  .close-button {
    margin: var(--sys-size-3);
  }

  .content {
    margin: 0 var(--sys-size-8);
  }

  .button-container {
    margin: var(--sys-size-6) var(--sys-size-8) var(--sys-size-8) var(--sys-size-8);
  }

  .reason {
    color: var(--sys-color-error);
  }
}

/*# sourceURL=${import.meta.resolve("./remoteDebuggingTerminatedScreen.css")} */`;

// ../../front_end/ui/legacy/RemoteDebuggingTerminatedScreen.ts
var UIStrings18 = {
  /**
   * @description Dialog title indicating that the remote debugging connection was closed.
   * "Remote debugging" here means that DevTools on a PC is inspecting a website running on an actual mobile device
   * (see https://developer.chrome.com/docs/devtools/remote-debugging/).
   */
  debuggingConnectionWasClosed: "Debugging connection was closed",
  /**
   * @description Text in a dialog stating the reason why the remote debugging connection was closed.
   * @example {target_closed} PH1
   */
  connectionClosedReason: "Reason: {PH1}",
  /**
   * @description Instructions in a dialog on how to reconnect remote debugging by reopening DevTools.
   * "Remote debugging" here means that DevTools on a PC is inspecting a website running on an actual mobile device
   * (see https://developer.chrome.com/docs/devtools/remote-debugging/).
   * "Reconnect when ready" refers to the state of the mobile device: the developer first has to put the mobile
   * device back in a state where it can be inspected before DevTools can reconnect to it.
   */
  reconnectWhenReadyByReopening: "Reconnect when ready by reopening DevTools",
  /**
   * @description Button text to reconnect DevTools when remote debugging is terminated.
   * "Remote debugging" here means that DevTools on a PC is inspecting a website running on an actual mobile device
   * (see https://developer.chrome.com/docs/devtools/remote-debugging/).
   */
  reconnectDevtools: "Reconnect `DevTools`"
};
var str_18 = i18n35.i18n.registerUIStrings("ui/legacy/RemoteDebuggingTerminatedScreen.ts", UIStrings18);
var i18nString18 = i18n35.i18n.getLocalizedString.bind(void 0, str_18);
var DEFAULT_VIEW6 = (input, _output, target) => {
  render18(
    html14`
    <style>${remoteDebuggingTerminatedScreen_css_default}</style>
    <div class="header">${i18nString18(UIStrings18.debuggingConnectionWasClosed)}</div>
    <div class="content">
      <div class="reason">${i18nString18(UIStrings18.connectionClosedReason, { PH1: input.reason })}</div>
      <div class="message">${i18nString18(UIStrings18.reconnectWhenReadyByReopening)}</div>
    </div>
    <div class="button-container">
      <div class="button">
        <devtools-button @click=${input.onReconnect} .jslogContext=${"reconnect"}
            .variant=${Buttons10.Button.Variant.OUTLINED}>${i18nString18(UIStrings18.reconnectDevtools)}</devtools-button>
      </div>
    </div>`,
    target
  );
};
var RemoteDebuggingTerminatedScreen = class _RemoteDebuggingTerminatedScreen extends VBox {
  constructor(reason, view = DEFAULT_VIEW6) {
    super({ useShadowDom: true });
    const input = {
      reason,
      onReconnect: () => {
        window.location.reload();
      }
    };
    view(input, void 0, this.contentElement);
  }
  static show(reason) {
    const dialog3 = new Dialog("remote-debnugging-terminated");
    dialog3.setSizeBehavior("MeasureContent" /* MEASURE_CONTENT */);
    dialog3.addCloseButton();
    dialog3.setDimmed(true);
    new _RemoteDebuggingTerminatedScreen(reason).show(dialog3.contentElement);
    dialog3.show();
  }
};

// ../../front_end/ui/legacy/ReportView.ts
var ReportView_exports = {};
__export(ReportView_exports, {
  ReportView: () => ReportView,
  Section: () => Section2
});
import * as VisualLogging22 from "../visual_logging/visual_logging.js";

// gen/front_end/ui/legacy/reportView.css.js
var reportView_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  background-color: var(--sys-color-cdt-base-container);
}

.report-content-box {
  background-color: var(--sys-color-cdt-base-container);
  overflow: auto;
}

.report-content-box.no-scroll {
  overflow: visible;
}

.report-header {
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  padding: var(--sys-size-7) var(--sys-size-9);
}

.report-header devtools-toolbar {
  margin-bottom: calc(-1 * var(--sys-size-5));
  margin-top: var(--sys-size-3);
  margin-left: calc(-1 * var(--sys-size-5));
}

.report-title {
  font: var(--sys-typescale-headline4);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  user-select: none;
}

.report-url,
.report-subtitle {
  font: var(--sys-typescale-body4-regular);
}

.report-section {
  display: flex;
  /* 12px bottom padding (--sys-size-6) minus 1px border (--sys-size-1) = 11px. */
  padding:
    var(--sys-size-7) var(--sys-size-9)
    calc(var(--sys-size-6) - var(--sys-size-1)) var(--sys-size-9);
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  flex-direction: column;
}

.report-section-header {
  padding-bottom: var(--sys-size-5);
  display: flex;
  flex-direction: row;
  align-items: center;

  devtools-button {
    flex: 0 0 auto;
  }

  &:has(.report-section-title:empty) {
    padding: 0;
  }
}

.report-section-title {
  font: var(--sys-typescale-headline5);
  flex: 1 1 auto;
  text-overflow: ellipsis;
  overflow: hidden;
  line-height: var(--sys-size-8);
  color: var(--sys-color-on-surface);
  min-width: var(--sys-size-21);
  white-space: nowrap;
}

.report-field {
  display: flex;
  padding: var(--sys-size-3) 0;
}

.report-row {
  font: var(--sys-typescale-body4-regular);
  margin: var(--sys-size-3) 0;

  > devtools-checkbox:first-child {
    margin-left: calc(var(--sys-size-4) * -1);
  }

  > devtools-icon:first-child {
    /* We have inline icons that would otherwise be mis-aligned */
    margin-inline-start: 0;
  }
}

.report-field-name {
  font: var(--sys-typescale-body5-medium);
  color: var(--sys-color-on-surface-subtle);
  flex: 0 0 var(--sys-size-21);
  text-align: left;
  white-space: pre-wrap;
}

.report-field-value {
  font: var(--sys-typescale-body4-regular);
  flex: auto;
  padding: 0 var(--sys-size-6);
  white-space: pre;
  user-select: text;
}

.report-field-value-is-flexed {
  display: flex;
  white-space: pre-wrap;
}

.report-field-value-subtitle {
  color: var(--sys-color-state-disabled);
  line-height: var(--sys-size-7);
}

.report-row-selectable {
  user-select: text;
}

@media (forced-colors: active) {
  .report-field-value .inline-icon {
    color: ButtonText;
  }

  .report-field-value .multiline-value {
    color: ButtonText;
  }
}

/*# sourceURL=${import.meta.resolve("./reportView.css")} */`;

// ../../front_end/ui/legacy/ReportView.ts
var ReportView = class extends VBox {
  contentBox;
  headerElement;
  titleElement;
  sectionList;
  subtitleElement;
  urlElement;
  constructor(title) {
    super({ useShadowDom: true });
    this.registerRequiredCSS(reportView_css_default);
    this.contentBox = this.contentElement.createChild("div", "report-content-box");
    this.headerElement = this.contentBox.createChild("div", "report-header vbox");
    this.titleElement = this.headerElement.createChild("div", "report-title");
    if (title) {
      this.titleElement.textContent = title;
    } else {
      this.headerElement.classList.add("hidden");
    }
    markAsHeading(this.titleElement, 1);
    this.sectionList = this.contentBox.createChild("div", "vbox");
  }
  getHeaderElement() {
    return this.headerElement;
  }
  setTitle(title) {
    if (this.titleElement.textContent === title) {
      return;
    }
    this.titleElement.textContent = title;
    this.headerElement.classList.toggle("hidden", Boolean(title));
  }
  setSubtitle(subtitle) {
    if (this.subtitleElement?.textContent === subtitle) {
      return;
    }
    if (!this.subtitleElement) {
      this.subtitleElement = this.headerElement.createChild("div", "report-subtitle");
    }
    this.subtitleElement.textContent = subtitle;
  }
  setURL(link2) {
    if (!this.urlElement) {
      this.urlElement = this.headerElement.createChild("div", "report-url link");
    }
    this.urlElement.removeChildren();
    if (link2) {
      this.urlElement.appendChild(link2);
    }
    this.urlElement.setAttribute("jslog", `${VisualLogging22.link("source-location").track({ click: true })}`);
  }
  createToolbar() {
    return this.headerElement.createChild("devtools-toolbar");
  }
  appendSection(title, className, jslogContext) {
    const section4 = new Section2(title, className, jslogContext);
    section4.show(this.sectionList);
    return section4;
  }
  sortSections(comparator) {
    const sections = this.children().slice();
    const sorted = sections.every((_, i, a) => !i || comparator(a[i - 1], a[i]) <= 0);
    if (sorted) {
      return;
    }
    this.detachChildWidgets();
    sections.sort(comparator);
    for (const section4 of sections) {
      section4.show(this.sectionList);
    }
  }
  setHeaderVisible(visible) {
    this.headerElement.classList.toggle("hidden", !visible);
  }
  setBodyScrollable(scrollable) {
    this.contentBox.classList.toggle("no-scroll", !scrollable);
  }
};
var Section2 = class extends VBox {
  constructor(title, className, jslogContext) {
    super();
    this.jslogContext = jslogContext;
    this.element.classList.add("report-section");
    if (className) {
      this.element.classList.add(className);
    }
    if (jslogContext) {
      this.element.setAttribute("jslog", `${VisualLogging22.section(jslogContext)}`);
    }
    this.jslogContext = jslogContext;
    this.headerElement = this.element.createChild("div", "report-section-header");
    this.titleElement = this.headerElement.createChild("div", "report-section-title");
    this.setTitle(title);
    markAsHeading(this.titleElement, 2);
    this.fieldList = this.element.createChild("div", "vbox");
  }
  jslogContext;
  headerElement;
  headerButtons = [];
  titleElement;
  fieldList;
  fieldMap = /* @__PURE__ */ new Map();
  title() {
    return this.titleElement.textContent || "";
  }
  getTitleElement() {
    return this.titleElement;
  }
  getFieldElement() {
    return this.fieldList;
  }
  getHeaderElement() {
    return this.headerElement;
  }
  appendFieldWithCustomView(customElement) {
    this.fieldList.append(customElement);
  }
  setTitle(title, tooltip) {
    if (this.titleElement.textContent !== title) {
      this.titleElement.textContent = title;
    }
    Tooltip.install(this.titleElement, tooltip || "");
    this.titleElement.classList.toggle("hidden", !this.titleElement.textContent);
  }
  /**
   * Declares the overall container to be a group and assigns a title.
   */
  setUiGroupTitle(groupTitle) {
    markAsGroup(this.element);
    setLabel(this.element, groupTitle);
  }
  appendButtonToHeader(button) {
    this.headerButtons.push(button);
    this.headerElement.appendChild(button);
  }
  setHeaderButtonsState(disabled) {
    this.headerButtons.map((button) => {
      button.disabled = disabled;
    });
  }
  appendField(title, textValue) {
    let row = this.fieldMap.get(title);
    if (!row) {
      row = this.fieldList.createChild("div", "report-field");
      row.createChild("div", "report-field-name").textContent = title;
      this.fieldMap.set(title, row);
      row.createChild("div", "report-field-value");
    }
    if (textValue && row.lastElementChild) {
      row.lastElementChild.textContent = textValue;
    }
    return row.lastElementChild;
  }
  appendFlexedField(title, textValue) {
    const field = this.appendField(title, textValue);
    field.classList.add("report-field-value-is-flexed");
    return field;
  }
  removeField(title) {
    const row = this.fieldMap.get(title);
    if (row) {
      row.remove();
    }
    this.fieldMap.delete(title);
  }
  setFieldVisible(title, visible) {
    const row = this.fieldMap.get(title);
    if (row) {
      row.classList.toggle("hidden", !visible);
    }
  }
  fieldValue(title) {
    const row = this.fieldMap.get(title);
    return row ? row.lastElementChild : null;
  }
  appendRow() {
    return this.fieldList.createChild("div", "report-row");
  }
  appendSelectableRow() {
    return this.fieldList.createChild("div", "report-row report-row-selectable");
  }
  clearContent() {
    this.fieldList.removeChildren();
    this.fieldMap.clear();
  }
  markFieldListAsGroup() {
    markAsGroup(this.fieldList);
    setLabel(this.fieldList, this.title());
  }
};

// ../../front_end/ui/legacy/RootView.ts
var RootView_exports = {};
__export(RootView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW7,
  RootView: () => RootView
});
import { html as html15, render as render19 } from "../lit/lit.js";

// gen/front_end/ui/legacy/rootView.css.js
var rootView_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  background-color: var(--sys-color-cdt-base-container);
  overflow: hidden;
  position: absolute !important; /* stylelint-disable-line declaration-no-important */
  inset: 0;
}

/*# sourceURL=${import.meta.resolve("./rootView.css")} */`;

// ../../front_end/ui/legacy/RootView.ts
var DEFAULT_VIEW7 = (input, _output, target) => {
  const onUniverseRequest = (event) => {
    if (event instanceof UniverseRequestEvent) {
      event.universe = input.universe;
      event.stopPropagation();
    }
  };
  const style = input.marginRight !== void 0 && input.marginBottom !== void 0 ? `margin-right: ${input.marginRight}px; margin-bottom: ${input.marginBottom}px;` : void 0;
  render19(
    html15`
    <style>${rootView_css_default}</style>
    <slot></slot>`,
    target,
    {
      container: {
        classes: ["root-view"],
        attributes: {
          spellcheck: "false",
          style
        },
        listeners: {
          [UniverseRequestEvent.eventName]: onUniverseRequest
        }
      }
    }
  );
};
var RootView = class extends VBox {
  #window;
  #onWindowResize = () => this.doResize();
  #universe;
  #marginRight;
  #marginBottom;
  #view;
  constructor(elementOrUniverse, universeOrView, view = DEFAULT_VIEW7) {
    const element = elementOrUniverse instanceof HTMLElement ? elementOrUniverse : void 0;
    super(element, { useShadowDom: "pure" });
    if (elementOrUniverse && !(elementOrUniverse instanceof HTMLElement)) {
      this.#universe = elementOrUniverse;
    } else if (universeOrView && typeof universeOrView !== "function") {
      this.#universe = universeOrView;
    }
    this.#view = typeof universeOrView === "function" ? universeOrView : view;
    if (!this.element.parentElement) {
      this.markAsRoot();
    }
    this.performUpdate();
  }
  get universe() {
    return this.#universe;
  }
  set universe(universe) {
    if (this.#universe === universe) {
      return;
    }
    this.#universe = universe;
    this.requestUpdate();
  }
  performUpdate() {
    this.#view(
      {
        universe: this.#universe,
        marginRight: this.#marginRight,
        marginBottom: this.#marginBottom
      },
      void 0,
      this.contentElement
    );
  }
  attachToDocument(document2) {
    this.#window?.removeEventListener("resize", this.#onWindowResize, false);
    this.#window = document2.defaultView;
    this.#window?.addEventListener("resize", this.#onWindowResize, false);
    this.doResize();
    this.show(document2.body);
  }
  onDetach() {
    this.#window?.removeEventListener("resize", this.#onWindowResize, false);
    this.#window = null;
    super.onDetach();
  }
  doResize() {
    if (this.#window) {
      const size = this.constraints().minimum;
      const zoom = ZoomManager.instance().zoomFactor();
      const marginRight = Math.min(0, this.#window.innerWidth - size.width / zoom) || 0;
      const marginBottom = Math.min(0, this.#window.innerHeight - size.height / zoom) || 0;
      if (this.#marginRight !== marginRight || this.#marginBottom !== marginBottom) {
        this.#marginRight = marginRight;
        this.#marginBottom = marginBottom;
        this.performUpdate();
      }
    }
    super.doResize();
  }
};

// ../../front_end/ui/legacy/SearchableView.ts
var SearchableView_exports = {};
__export(SearchableView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW8,
  SearchConfig: () => SearchConfig,
  SearchableView: () => SearchableView
});
import * as Common18 from "../../core/common/common.js";
import * as i18n37 from "../../core/i18n/i18n.js";
import * as Platform24 from "../../core/platform/platform.js";
import * as VisualLogging23 from "../visual_logging/visual_logging.js";
import * as Buttons11 from "../components/buttons/buttons.js";
import * as Lit5 from "../lit/lit.js";
import * as Settings11 from "../settings/settings.js";

// gen/front_end/ui/legacy/searchableView.css.js
var searchableView_css_default = `/*
 * Copyright 2014 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.search-bar {
  /* 32px search toolbar (28px row + 2x2px margin) plus 1px top border. */
  flex: 0 0 calc(var(--sys-size-13) + var(--sys-size-1));
  border-top: var(--sys-size-1) solid var(--sys-color-divider);

  devtools-icon[name="search"] {
    width: var(--sys-size-8);
    height: var(--sys-size-8);
    color: var(--sys-color-on-surface-subtle);
    margin-right: var(--sys-size-3);
  }

  &.replaceable {
    & devtools-icon[name="search"] {
      display: none;
    }
  }

  &:not(.replaceable) .replace-element {
    display: none;
  }

  .search-replace {
    appearance: none;
    color: var(--sys-color-on-surface);
    background-color: transparent;
    border: 0;
    z-index: 1;
    flex: 1;

    &::placeholder {
      color: var(--sys-color-on-surface-subtle);
    }

    &:placeholder-shown + .clear-button {
      display: none;
    }

    &::-webkit-search-cancel-button {
      display: none;
    }
  }

  .search-input-background {
    grid-row: 1/2;
  }

  .icon-and-input {
    margin-left: var(--sys-size-5);
    grid-row: 1/2;
    grid-column: 1/2;
    display: inline-flex;

    &:hover ~ .search-input-background {
      background-color: var(--sys-color-state-hover-on-subtle);
    }

    &:has(.search-replace:placeholder-shown) ~ .search-config-buttons > .clear-button {
      display: none;
    }
  }

  .toolbar-search {
    display: flex;
    margin: var(--sys-size-2);
  }

  .second-row-buttons {
    height: var(--sys-size-12);
    display: inline-flex;

    & > devtools-button {
      margin-right: var(--sys-size-3);
    }
  }

  .input-line {
    grid-column: 1/3;
    display: inline-flex;
    padding: 0 var(--sys-size-2) 0 var(--sys-size-5);
    border-radius: var(--sys-shape-corner-full);
    height: var(--sys-size-10);
    position: relative;

    &:not(:has(devtools-button:hover)):hover {
      background-color: var(--sys-color-state-hover-on-subtle);
    }

    &::before {
      content: "";
      box-sizing: inherit;
      height: 100%;
      width: 100%;
      position: absolute;
      left: 0;
      background: var(--sys-color-cdt-base);
      z-index: -10;
      border-radius: var(--sys-shape-corner-full);
      padding: var(--sys-size-2);
    }

    & > devtools-button {
      width: var(--sys-size-11);
      justify-content: center;
      margin-right: var(--sys-size-4);
    }
  }

  .search-inputs {
    display: grid;
    grid-template-columns: 1fr min-content;
    grid-auto-rows: var(--sys-size-12);
    flex-grow: 1;
    align-items: center;
    min-width: var(--sys-size-23);
  }

  .first-row-buttons {
    display: flex;
    justify-content: space-between;
  }

  devtools-toolbar {
    padding: 0;
    height: var(--sys-size-12);
    display: flex;
    align-items: center;
  }

  .search-config-buttons {
    margin: 0 var(--sys-size-3) 0 auto;
    z-index: 1;
    display: inline-flex;
    grid-row: 1/2;
    grid-column: 2/3;

    & > devtools-button:last-child {
      margin-right: var(--sys-size-4);
    }
  }

  .toolbar-search-buttons {
    margin-left: var(--sys-size-3);
  }

  .replace-element:has(input:focus) {
    box-shadow: inset 0 0 0 var(--sys-size-2) var(--sys-color-state-focus-ring);
  }

  .search-inputs:has(input[type="search"]:focus) .search-input-background {
    box-shadow: inset 0 0 0 var(--sys-size-2) var(--sys-color-state-focus-ring);
  }
}

:host-context(#sources-panel-sources-view) .search-bar {
  flex-basis: auto;
}

/*# sourceURL=${import.meta.resolve("./searchableView.css")} */`;

// ../../front_end/ui/legacy/SearchableView.ts
var { html: html16, nothing: nothing13, render: render20, Directives: Directives7 } = Lit5;
var UIStrings19 = {
  /**
   * @description Button text and placeholder to replace the current search match in the search bar.
   */
  replace: "Replace",
  /**
   * @description Tooltip text and accessible label to enable find and replace in the search bar.
   */
  enableFindAndReplace: "Find and replace",
  /**
   * @description Tooltip text and accessible label to disable find and replace in the search bar.
   */
  disableFindAndReplace: "Disable find and replace",
  /**
   * @description Placeholder text for the search input in the search bar.
   */
  findString: "Find",
  /**
   * @description Tooltip text and accessible label for the show previous result button in the search bar.
   */
  searchPrevious: "Show previous result",
  /**
   * @description Tooltip text and accessible label for the show next result button in the search bar.
   */
  searchNext: "Show next result",
  /**
   * @description Tooltip text and accessible label for the match case toggle in the search bar.
   */
  matchCase: "Match case",
  /**
   * @description Tooltip text and accessible label for the match whole word toggle in the search bar.
   */
  matchWholeWord: "Match whole word",
  /**
   * @description Tooltip text and accessible label for the regular expression toggle in the search bar.
   */
  useRegularExpression: "Use regular expression",
  /**
   * @description Tooltip text for the close button in the search bar.
   */
  closeSearchBar: "Close search bar",
  /**
   * @description Button text to replace all search matches in the search bar.
   */
  replaceAll: "Replace all",
  /**
   * @description Text showing the current search match index and the total match count in the search bar.
   * @example {2} PH1
   * @example {3} PH2
   */
  dOfD: "{PH1} of {PH2}",
  /**
   * @description Accessible label showing the current search match index and the total match count in the search bar.
   * @example {2} PH1
   * @example {3} PH2
   */
  accessibledOfD: "Shows result {PH1} of {PH2}",
  /**
   * @description Text indicating a single match in the search bar.
   */
  matchString: "1 match",
  /**
   * @description Text indicating multiple matches in the search bar.
   * @example {2} PH1
   */
  dMatches: "{PH1} matches",
  /**
   * @description Tooltip text and accessible label for the clear input button in the search bar.
   */
  clearInput: "Clear"
};
var str_19 = i18n37.i18n.registerUIStrings("ui/legacy/SearchableView.ts", UIStrings19);
var i18nString19 = i18n37.i18n.getLocalizedString.bind(void 0, str_19);
function renderClearButton(jslogContext, onClick) {
  return html16`
    <devtools-button class="clear-button" tabindex="-1" aria-label=${i18nString19(UIStrings19.clearInput)}
        .data=${{
    variant: Buttons11.Button.Variant.ICON,
    size: Buttons11.Button.Size.SMALL,
    jslogContext,
    title: i18nString19(UIStrings19.clearInput),
    iconName: "cross-circle-filled"
  }}
        @click=${onClick}></devtools-button>`;
}
function renderConfigToggle(iconName, label, toggled, onClick) {
  return html16`
    <devtools-button aria-label=${label}
        .data=${{
    variant: Buttons11.Button.Variant.ICON_TOGGLE,
    size: Buttons11.Button.Size.SMALL,
    iconName,
    toggledIconName: iconName,
    toggled,
    toggleType: Buttons11.Button.ToggleType.PRIMARY,
    title: label,
    jslogContext: iconName
  }}
        @click=${onClick}></devtools-button>`;
}
var DEFAULT_VIEW8 = (input, output, target) => {
  const replaceLabel = input.secondRowVisible ? i18nString19(UIStrings19.disableFindAndReplace) : i18nString19(UIStrings19.enableFindAndReplace);
  render20(html16`
    <style>${searchableView_css_default}</style>
    <slot></slot>
    <div class="search-bar ${input.searchIsVisible ? "" : "hidden"} ${input.secondRowVisible ? "replaceable" : ""}"
        style="order: 100"
        ${Directives7.ref((el) => {
    output.footerElementContainer = el;
  })}>
      <div class="toolbar-search" jslog=${VisualLogging23.toolbar("search").track({ resize: true })}>
        <devtools-toolbar class="replace-toggle-toolbar">
          <devtools-button class="toolbar-item" ?hidden=${!input.replaceable} aria-label=${replaceLabel}
              .data=${{
    variant: Buttons11.Button.Variant.ICON_TOGGLE,
    size: Buttons11.Button.Size.REGULAR,
    iconName: "replace",
    toggledIconName: "replace",
    toggleType: Buttons11.Button.ToggleType.PRIMARY,
    toggled: input.secondRowVisible,
    title: replaceLabel,
    jslogContext: "replace"
  }}
              @click=${input.onToggleReplace}></devtools-button>
        </devtools-toolbar>
        <div class="search-inputs">
          <div class="icon-and-input">
            <devtools-icon name="search"></devtools-icon>
            <input type="search" id="search-input-field" class="search-replace search" autocomplete="off"
                placeholder=${input.placeholder}
                aria-label=${input.searchAriaLabel ?? nothing13}
                jslog=${VisualLogging23.textField("search").track({ change: true, keydown: "ArrowUp|ArrowDown|Enter|Escape" })}
                @keydown=${input.onSearchKeyDown}
                @input=${input.onSearchInput}
                ${Directives7.ref((el) => {
    output.searchInputElement = el;
  })}>
          </div>
          <div class="replace-element input-line">
            <input class="search-replace" placeholder=${i18nString19(UIStrings19.replace)}
                jslog=${VisualLogging23.textField("replace").track({ change: true, keydown: "Enter" })}
                @keydown=${input.onReplaceKeyDown}
                ${Directives7.ref((el) => {
    output.replaceInputElement = el;
  })}>
            ${renderClearButton("clear-replace-input", input.onClearReplaceInput)}
          </div>
          <div class="search-config-buttons">
            ${renderClearButton("clear-search-input", input.onClearSearchInput)}
            ${input.supportsCaseSensitive ? renderConfigToggle(
    "match-case",
    i18nString19(UIStrings19.matchCase),
    input.caseSensitiveToggled,
    input.onToggleCaseSensitive
  ) : nothing13}
            ${input.supportsWholeWord ? renderConfigToggle(
    "match-whole-word",
    i18nString19(UIStrings19.matchWholeWord),
    input.wholeWordToggled,
    input.onToggleWholeWord
  ) : nothing13}
            ${input.supportsRegex ? renderConfigToggle(
    "regular-expression",
    i18nString19(UIStrings19.useRegularExpression),
    input.regexToggled,
    input.onToggleRegex
  ) : nothing13}
          </div>
          <div class="input-line search-input-background"></div>
        </div>
        <div class="toolbar-search-buttons">
          <div class="first-row-buttons">
            <devtools-toolbar class="toolbar-search-options">
              <devtools-button class="toolbar-item" aria-label=${i18nString19(UIStrings19.searchPrevious)} ?disabled=${!input.navEnabled}
                  .data=${{
    variant: Buttons11.Button.Variant.TOOLBAR,
    iconName: "chevron-up",
    title: i18nString19(UIStrings19.searchPrevious),
    jslogContext: "select-previous",
    disabled: !input.navEnabled
  }}
                  @click=${input.onPrevClick}></devtools-button>
              <devtools-button class="toolbar-item" aria-label=${i18nString19(UIStrings19.searchNext)} ?disabled=${!input.navEnabled}
                  .data=${{
    variant: Buttons11.Button.Variant.TOOLBAR,
    iconName: "chevron-down",
    title: i18nString19(UIStrings19.searchNext),
    jslogContext: "select-next",
    disabled: !input.navEnabled
  }}
                  @click=${input.onNextClick}></devtools-button>
              <div class="toolbar-item toolbar-text search-results-matches"
                  style="font-variant-numeric: tabular-nums; color: var(--sys-color-on-surface-subtle); padding: 0 var(--sys-size-3)"
                  aria-live="polite" aria-atomic="false" aria-label=${input.matchesAriaLabel || nothing13}>
                <span aria-hidden="true">${input.matchesText}</span>
              </div>
            </devtools-toolbar>
            <devtools-button class="close-search-button"
                .data=${{
    variant: Buttons11.Button.Variant.TOOLBAR,
    size: Buttons11.Button.Size.REGULAR,
    iconName: "cross",
    title: i18nString19(UIStrings19.closeSearchBar),
    jslogContext: "close-search"
  }}
                @click=${input.onCloseClick}></devtools-button>
          </div>
          <div class="second-row-buttons replace-element">
            <devtools-button class="search-action-button" ?disabled=${!input.replaceEnabled}
                .data=${{
    variant: Buttons11.Button.Variant.OUTLINED,
    title: i18nString19(UIStrings19.replace),
    jslogContext: "replace",
    disabled: !input.replaceEnabled
  }}
                @click=${input.onReplaceClick}>${i18nString19(UIStrings19.replace)}</devtools-button>
            <devtools-button class="search-action-button" ?disabled=${!input.replaceEnabled}
                .data=${{
    variant: Buttons11.Button.Variant.OUTLINED,
    title: i18nString19(UIStrings19.replaceAll),
    jslogContext: "replace-all",
    disabled: !input.replaceEnabled
  }}
                @click=${input.onReplaceAllClick}>${i18nString19(UIStrings19.replaceAll)}</devtools-button>
          </div>
        </div>
      </div>
    </div>
  `, target);
};
var SearchableView = class extends VBox {
  #view;
  #viewOutput = {};
  #searchProvider = null;
  #searchTarget = null;
  replaceProvider = null;
  #setting = null;
  #replaceable = false;
  minimalSearchQuerySize = 3;
  searchIsVisible;
  #secondRowVisible = false;
  #placeholder = i18nString19(UIStrings19.findString);
  #searchAriaLabel;
  #caseSensitiveToggled = false;
  #wholeWordToggled = false;
  #regexToggled = false;
  #matchesText = "";
  #matchesAriaLabel = "";
  #hasMatches = false;
  #history = [""];
  #historyPosition = 0;
  currentQuery;
  valueChangedTimeoutId;
  constructor(searchableOrElement, replaceableOrView, settingName, element, view = DEFAULT_VIEW8) {
    const isElement = searchableOrElement instanceof HTMLElement || searchableOrElement === void 0;
    super(isElement ? searchableOrElement : element, { useShadowDom: true });
    this.#view = isElement && typeof replaceableOrView === "function" ? replaceableOrView : view;
    searchableViewsByElement.set(this.element, this);
    if (!isElement) {
      this.settingName = settingName;
      this.replaceProvider = replaceableOrView ?? null;
      this.searchProvider = searchableOrElement;
    }
    this.performUpdate();
  }
  get footerElementContainer() {
    return this.#viewOutput.footerElementContainer;
  }
  get searchInputElement() {
    return this.#viewOutput.searchInputElement;
  }
  get replaceInputElement() {
    return this.#viewOutput.replaceInputElement;
  }
  performUpdate() {
    const navEnabled = this.#searchProvider?.supportsMatchCounts?.() === true ? this.#hasMatches : true;
    this.#view(
      {
        searchIsVisible: Boolean(this.searchIsVisible),
        replaceable: this.#replaceable,
        secondRowVisible: this.#secondRowVisible,
        placeholder: this.#placeholder,
        searchAriaLabel: this.#searchAriaLabel,
        supportsCaseSensitive: Boolean(this.#searchProvider?.supportsCaseSensitiveSearch()),
        caseSensitiveToggled: this.#caseSensitiveToggled,
        supportsWholeWord: Boolean(this.#searchProvider?.supportsWholeWordSearch()),
        wholeWordToggled: this.#wholeWordToggled,
        supportsRegex: Boolean(this.#searchProvider?.supportsRegexSearch()),
        regexToggled: this.#regexToggled,
        matchesText: this.#matchesText,
        matchesAriaLabel: this.#matchesAriaLabel,
        navEnabled,
        replaceEnabled: this.#hasMatches,
        onToggleReplace: () => this.toggleReplace(),
        onSearchKeyDown: (event) => this.onSearchKeyDown(event),
        onSearchInput: () => this.onInput(),
        onClearSearchInput: () => {
          if (this.searchInputElement) {
            this.searchInputElement.value = "";
            this.searchInputElement.focus();
          }
          this.clearSearch();
        },
        onReplaceKeyDown: (event) => this.onReplaceKeyDown(event),
        onClearReplaceInput: () => {
          if (this.replaceInputElement) {
            this.replaceInputElement.value = "";
            this.replaceInputElement.focus();
          }
        },
        onToggleCaseSensitive: () => this.#onToggleConfig("case"),
        onToggleWholeWord: () => this.#onToggleConfig("word"),
        onToggleRegex: () => this.#onToggleConfig("regex"),
        onPrevClick: () => this.onPrevButtonSearch(),
        onNextClick: () => this.onNextButtonSearch(),
        onCloseClick: () => this.closeSearch(),
        onReplaceClick: () => this.replace(),
        onReplaceAllClick: () => this.replaceAll()
      },
      this.#viewOutput,
      this.contentElement
    );
  }
  #onToggleConfig(type) {
    if (type === "case") {
      this.#caseSensitiveToggled = !this.#caseSensitiveToggled;
    } else if (type === "word") {
      this.#wholeWordToggled = !this.#wholeWordToggled;
    } else {
      this.#regexToggled = !this.#regexToggled;
    }
    this.#saveSetting();
    this.performSearch(false, true);
    this.performUpdate();
  }
  get searchProvider() {
    return this.#searchProvider;
  }
  set searchProvider(searchable) {
    if (this.#searchProvider === searchable) {
      return;
    }
    if (!searchable) {
      this.cancelSearch();
    }
    this.#searchProvider = searchable;
    this.#loadSetting();
    this.performUpdate();
  }
  get searchTarget() {
    return this.#searchTarget;
  }
  set searchTarget(target) {
    if (this.#searchTarget === target) {
      return;
    }
    this.#searchTarget?.setSearchableView?.(null);
    this.#searchTarget = target;
    this.#searchTarget?.setSearchableView?.(this);
    this.refreshSearch();
  }
  set settingName(settingName) {
    if (this.#setting?.name === settingName) {
      return;
    }
    this.#setting = settingName ? Common18.Settings.Settings.instance().createSetting(settingName, {}) : null;
    this.#loadSetting();
    this.performUpdate();
  }
  get replaceable() {
    return this.#replaceable;
  }
  set replaceable(replaceable) {
    if (this.#replaceable === replaceable) {
      return;
    }
    this.#replaceable = replaceable;
    if (this.searchIsVisible) {
      this.updateReplaceVisibility();
    }
    this.performUpdate();
  }
  static fromElement(element) {
    let view = null;
    while (element && !view) {
      const candidate = searchableViewsByElement.get(element) || null;
      if (candidate && candidate.#searchProvider) {
        view = candidate;
      }
      element = element.parentElementOrShadowHost();
    }
    return view;
  }
  toggleReplace() {
    this.#secondRowVisible = !this.#secondRowVisible;
    this.performUpdate();
    this.updateSecondRowVisibility();
  }
  #saveSetting() {
    if (!this.#setting) {
      return;
    }
    const settingValue = this.#setting.get() || {};
    if (this.#searchProvider?.supportsCaseSensitiveSearch()) {
      settingValue.caseSensitive = this.#caseSensitiveToggled;
    }
    if (this.#searchProvider?.supportsWholeWordSearch()) {
      settingValue.wholeWord = this.#wholeWordToggled;
    }
    if (this.#searchProvider?.supportsRegexSearch()) {
      settingValue.isRegex = this.#regexToggled;
    }
    this.#setting.set(settingValue);
  }
  #loadSetting() {
    const settingValue = this.#setting ? this.#setting.get() || {} : {};
    this.#caseSensitiveToggled = Boolean(this.#searchProvider?.supportsCaseSensitiveSearch() && settingValue.caseSensitive);
    this.#wholeWordToggled = Boolean(this.#searchProvider?.supportsWholeWordSearch() && settingValue.wholeWord);
    this.#regexToggled = Boolean(this.#searchProvider?.supportsRegexSearch() && settingValue.isRegex);
  }
  setMinimalSearchQuerySize(minimalSearchQuerySize) {
    this.minimalSearchQuerySize = minimalSearchQuerySize;
  }
  setPlaceholder(placeholder, ariaLabel) {
    this.#placeholder = placeholder;
    if (ariaLabel) {
      this.#searchAriaLabel = ariaLabel;
    }
    this.performUpdate();
  }
  get placeholder() {
    return this.#placeholder;
  }
  set placeholder(placeholder) {
    this.#placeholder = placeholder;
    this.performUpdate();
  }
  get searchAriaLabel() {
    return this.#searchAriaLabel;
  }
  set searchAriaLabel(ariaLabel) {
    if (this.#searchAriaLabel === ariaLabel) {
      return;
    }
    this.#searchAriaLabel = ariaLabel;
    this.requestUpdate();
  }
  setReplaceable(replaceable) {
    this.replaceable = replaceable;
  }
  updateSearchMatchesCount(matches) {
    if (!this.#searchProvider || this.#searchProvider.currentSearchMatches === matches) {
      return;
    }
    this.#searchProvider.currentSearchMatches = matches;
    this.updateSearchMatchesCountAndCurrentMatchIndex(this.#searchProvider.currentQuery ? matches : 0, -1);
  }
  updateCurrentMatchIndex(currentMatchIndex) {
    if (!this.#searchProvider?.currentSearchMatches) {
      return;
    }
    this.updateSearchMatchesCountAndCurrentMatchIndex(this.#searchProvider.currentSearchMatches, currentMatchIndex);
  }
  closeSearch() {
    this.cancelSearch();
    if (this.footerElementContainer?.hasFocus()) {
      this.focus();
    }
    this.#searchProvider?.onSearchClosed?.();
  }
  toggleSearchBar(toggled) {
    this.searchIsVisible = toggled;
    this.performUpdate();
    this.doResize();
  }
  cancelSearch() {
    if (!this.searchIsVisible) {
      return;
    }
    this.resetSearch();
    delete this.searchIsVisible;
    this.toggleSearchBar(false);
  }
  resetSearch() {
    this.clearSearch();
    this.updateReplaceVisibility();
    this.#matchesText = "";
    this.performUpdate();
  }
  refreshSearch() {
    if (!this.searchIsVisible || !this.#searchProvider) {
      return;
    }
    this.resetSearch();
    this.performSearch(false, false);
  }
  handleFindNextShortcut() {
    if (!this.searchIsVisible || !this.#searchProvider) {
      return false;
    }
    this.#searchProvider.jumpToNextSearchResult();
    return true;
  }
  handleFindPreviousShortcut() {
    if (!this.searchIsVisible || !this.#searchProvider) {
      return false;
    }
    this.#searchProvider.jumpToPreviousSearchResult();
    return true;
  }
  handleFindShortcut() {
    if (!this.#searchProvider) {
      return false;
    }
    this.showSearchField();
    return true;
  }
  handleCancelSearchShortcut() {
    if (!this.searchIsVisible) {
      return false;
    }
    this.closeSearch();
    InspectorView.maybeGetInspectorViewInstance()?.suppressEscapeDrawerToggle();
    return true;
  }
  updateSearchMatchesCountAndCurrentMatchIndex(matches, currentMatchIndex) {
    if (!this.currentQuery) {
      this.#matchesText = "";
    } else if (matches === 0 || currentMatchIndex >= 0) {
      this.#matchesText = i18nString19(UIStrings19.dOfD, { PH1: currentMatchIndex + 1, PH2: matches });
      this.#matchesAriaLabel = i18nString19(UIStrings19.accessibledOfD, { PH1: currentMatchIndex + 1, PH2: matches });
    } else if (matches === 1) {
      this.#matchesText = i18nString19(UIStrings19.matchString);
      this.#matchesAriaLabel = i18nString19(UIStrings19.matchString);
    } else {
      this.#matchesText = i18nString19(UIStrings19.dMatches, { PH1: matches });
      this.#matchesAriaLabel = i18nString19(UIStrings19.dMatches, { PH1: matches });
    }
    this.#hasMatches = matches > 0;
    this.performUpdate();
  }
  showSearchField() {
    if (!this.#searchProvider) {
      return;
    }
    if (this.searchIsVisible) {
      this.cancelSearch();
    }
    let queryCandidate;
    if (!this.searchInputElement?.hasFocus()) {
      const selection = InspectorView.instance().element.window().getSelection();
      if (selection?.rangeCount) {
        queryCandidate = selection.toString().replace(/\r?\n.*/, "");
      }
    }
    this.toggleSearchBar(true);
    this.updateReplaceVisibility();
    if (queryCandidate && this.searchInputElement) {
      this.searchInputElement.value = queryCandidate;
    }
    this.performSearch(false, false);
    this.searchInputElement?.focus();
    this.searchInputElement?.select();
    this.searchIsVisible = true;
  }
  updateReplaceVisibility() {
    if (!this.replaceable) {
      this.#secondRowVisible = false;
      this.performUpdate();
      this.updateSecondRowVisibility();
    }
  }
  onSearchKeyDown(event) {
    if (event.keyCode === Keys.Up.code) {
      if (this.#historyPosition > 0) {
        this.#historyPosition--;
        this.searchInputElement.value = this.#history[this.#historyPosition];
        this.onInput();
      }
      event.consume(true);
      return;
    }
    if (event.keyCode === Keys.Down.code) {
      if (this.#historyPosition < this.#history.length - 1) {
        this.#historyPosition++;
        this.searchInputElement.value = this.#history[this.#historyPosition];
        this.onInput();
      }
      event.consume(true);
      return;
    }
    if (Platform24.KeyboardUtilities.isEscKey(event)) {
      this.closeSearch();
      InspectorView.maybeGetInspectorViewInstance()?.suppressEscapeDrawerToggle();
      event.consume(true);
      return;
    }
    if (!(event.key === "Enter")) {
      return;
    }
    if (!(this.#history.length > 1 && this.#history[this.#history.length - 2] === this.searchInputElement.value)) {
      this.#history[this.#history.length - 1] = this.searchInputElement.value;
      this.#historyPosition = this.#history.length - 1;
      this.#history.push("");
    }
    if (!this.currentQuery) {
      this.performSearch(true, true, event.shiftKey);
    } else {
      this.jumpToNextSearchResult(event.shiftKey);
    }
  }
  onReplaceKeyDown(event) {
    if (Platform24.KeyboardUtilities.isEscKey(event)) {
      this.closeSearch();
      InspectorView.maybeGetInspectorViewInstance()?.suppressEscapeDrawerToggle();
      event.consume(true);
      return;
    }
    if (event.key === "Enter") {
      this.replace();
    }
  }
  jumpToNextSearchResult(isBackwardSearch) {
    if (!this.currentQuery || !this.#searchProvider) {
      return;
    }
    if (isBackwardSearch) {
      this.#searchProvider.jumpToPreviousSearchResult();
    } else {
      this.#searchProvider.jumpToNextSearchResult();
    }
  }
  onNextButtonSearch() {
    this.jumpToNextSearchResult();
  }
  onPrevButtonSearch() {
    this.jumpToNextSearchResult(true);
  }
  clearSearch() {
    this.currentQuery = void 0;
    if (this.#searchProvider?.currentQuery) {
      this.#searchProvider.currentQuery = void 0;
      this.#searchProvider.onSearchCanceled();
    }
    this.updateSearchMatchesCountAndCurrentMatchIndex(0, -1);
  }
  performSearch(forceSearch, shouldJump, jumpBackwards) {
    if (!this.#searchProvider) {
      return;
    }
    const query = this.searchInputElement?.value ?? "";
    if (!query || !forceSearch && query.length < this.minimalSearchQuerySize && !this.currentQuery) {
      this.clearSearch();
      return;
    }
    this.currentQuery = query;
    this.#searchProvider.currentQuery = query;
    const searchConfig = this.currentSearchConfig();
    this.#searchProvider.performSearch(searchConfig, shouldJump, jumpBackwards);
  }
  currentSearchConfig() {
    const query = this.searchInputElement?.value ?? "";
    return new SearchConfig(query, this.#caseSensitiveToggled, this.#wholeWordToggled, this.#regexToggled);
  }
  updateSecondRowVisibility() {
    if (this.#secondRowVisible) {
      this.replaceInputElement?.focus();
    } else {
      this.searchInputElement?.focus();
    }
    this.doResize();
  }
  replace() {
    if (!this.replaceProvider) {
      throw new Error("No 'replaceable' provided to SearchableView!");
    }
    const searchConfig = this.currentSearchConfig();
    this.replaceProvider.replaceSelectionWith(searchConfig, this.replaceInputElement?.value ?? "");
    this.currentQuery = void 0;
    this.performSearch(true, true);
  }
  replaceAll() {
    if (!this.replaceProvider) {
      throw new Error("No 'replaceable' provided to SearchableView!");
    }
    const searchConfig = this.currentSearchConfig();
    this.replaceProvider.replaceAllWith(searchConfig, this.replaceInputElement?.value ?? "");
  }
  onInput() {
    if (this.#history.length === this.#historyPosition + 1) {
      this.#history[this.#historyPosition] = this.searchInputElement.value;
    }
    if (!Common18.Settings.Settings.instance().resolve(Settings11.MainSettings.searchAsYouTypeSettingDescriptor).get()) {
      this.clearSearch();
      return;
    }
    clearTimeout(this.valueChangedTimeoutId);
    const timeout = (this.searchInputElement?.value.length ?? 0) < 3 ? 200 : 0;
    this.valueChangedTimeoutId = window.setTimeout(this.onValueChanged.bind(this), timeout);
  }
  onValueChanged() {
    if (!this.searchIsVisible) {
      return;
    }
    this.valueChangedTimeoutId = void 0;
    this.performSearch(false, true);
  }
};
var searchableViewsByElement = /* @__PURE__ */ new WeakMap();
var SearchConfig = class {
  query;
  caseSensitive;
  wholeWord;
  isRegex;
  constructor(query, caseSensitive, wholeWord, isRegex) {
    this.query = query;
    this.caseSensitive = caseSensitive;
    this.wholeWord = wholeWord;
    this.isRegex = isRegex;
  }
  toSearchRegex(global) {
    let modifiers = this.caseSensitive ? "" : "i";
    if (global) {
      modifiers += "g";
    }
    const isRegexFormatted = this.query.startsWith("/") && this.query.endsWith("/");
    const query = this.isRegex && !isRegexFormatted ? "/" + this.query + "/" : this.query;
    let regex;
    let fromQuery = false;
    try {
      if (/^\/.+\/$/.test(query) && this.isRegex) {
        regex = new RegExp(query.substring(1, query.length - 1), modifiers);
        fromQuery = true;
      }
    } catch {
    }
    if (!regex) {
      regex = Platform24.StringUtilities.createPlainTextSearchRegex(query, modifiers);
    }
    if (this.wholeWord) {
      let { source } = regex;
      if (!source.startsWith("^") && !source.startsWith("\\b")) {
        source = "\\b" + source;
      }
      if (!source.endsWith("$") && !source.endsWith("\\b")) {
        source = source + "\\b";
      }
      regex = new RegExp(source, regex.flags);
    }
    return {
      regex,
      fromQuery
    };
  }
};

// ../../front_end/ui/legacy/SoftDropDown.ts
var SoftDropDown_exports = {};
__export(SoftDropDown_exports, {
  SoftDropDown: () => SoftDropDown
});
import * as i18n39 from "../../core/i18n/i18n.js";
import * as Geometry6 from "../geometry/geometry.js";
import { createIcon as createIcon6 } from "../kit/kit.js";
import * as VisualLogging24 from "../visual_logging/visual_logging.js";

// gen/front_end/ui/legacy/softDropDown.css.js
var softDropDown_css_default = `/*
 * Copyright 2017 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.item.disabled {
  opacity: 50%;
}

.item-list {
  background-color: var(--sys-color-cdt-base-container);
  box-shadow: var(--drop-shadow);
  overflow: hidden auto;
  width: 100%;
}

.item.highlighted {
  background-color: var(--sys-color-state-hover-on-subtle);
  outline: var(--sys-size-2) solid var(--sys-color-primary);
  outline-offset: calc(-1 * var(--sys-size-2));
  border-radius: var(--sys-shape-corner-extra-small);
}

@media (forced-colors: active) {
  .item.disabled {
    opacity: 100%;
  }

  .item-list {
    border: var(--sys-size-1) solid ButtonText;
    background-color: ButtonFace;
  }

  .item.highlighted {
    forced-color-adjust: none;
    color: HighlightText;
    background-color: Highlight;
    outline: var(--sys-size-2) solid Highlight;
    outline-offset: calc(-1 * var(--sys-size-2));
    border-radius: var(--sys-shape-corner-extra-small);
  }
}

/*# sourceURL=${import.meta.resolve("./softDropDown.css")} */`;

// gen/front_end/ui/legacy/softDropDownButton.css.js
var softDropDownButton_css_default = `/*
 * Copyright 2017 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

button.soft-dropdown {
  height: var(--sys-size-9);
  text-align: left;
  position: relative;
  border: none;
  background: none;
  max-width: var(--sys-size-21);

  &[disabled] {
    background: var(--sys-color-state-disabled-container);
    color: var(--sys-color-state-disabled);

    devtools-icon {
      color: var(--sys-color-state-disabled);
    }
  }

  devtools-icon {
    top: var(--sys-size-1);
  }
}

button.soft-dropdown > .title {
  flex: 0 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
}

button.soft-dropdown:hover:not(:active) > .title {
  color: var(--sys-color-on-surface);
}

@media (forced-colors: active) {
  button.soft-dropdown {
    border: var(--sys-size-1) solid ButtonText;
    background: ButtonFace;
    color: ButtonText;
  }

  button.soft-dropdown[disabled] {
    opacity: 100%;
  }
}

/*# sourceURL=${import.meta.resolve("./softDropDownButton.css")} */`;

// ../../front_end/ui/legacy/SoftDropDown.ts
var UIStrings20 = {
  /**
   * @description Placeholder text in a dropdown when no item is selected.
   */
  noItemSelected: "(no item selected)"
};
var str_20 = i18n39.i18n.registerUIStrings("ui/legacy/SoftDropDown.ts", UIStrings20);
var i18nString20 = i18n39.i18n.getLocalizedString.bind(void 0, str_20);
var SoftDropDown = class {
  delegate;
  selectedItem;
  model;
  placeholderText;
  element;
  titleElement;
  glassPane;
  list;
  rowHeight;
  width;
  constructor(model, delegate, jslogContext) {
    this.delegate = delegate;
    this.selectedItem = null;
    this.model = model;
    this.placeholderText = i18nString20(UIStrings20.noItemSelected);
    this.element = document.createElement("button");
    if (jslogContext) {
      this.element.setAttribute(
        "jslog",
        `${VisualLogging24.dropDown().track({ click: true, keydown: "ArrowUp|ArrowDown|Enter" }).context(jslogContext)}`
      );
    }
    this.element.classList.add("soft-dropdown");
    appendStyle(this.element, softDropDownButton_css_default);
    this.titleElement = this.element.createChild("span", "title");
    const dropdownArrowIcon = createIcon6("triangle-down");
    this.element.appendChild(dropdownArrowIcon);
    setExpanded(this.element, false);
    this.glassPane = new GlassPane();
    this.glassPane.setMarginBehavior("NoMargin" /* NO_MARGIN */);
    this.glassPane.setAnchorBehavior("PreferBottom" /* PREFER_BOTTOM */);
    this.glassPane.setOutsideClickCallback(this.hide.bind(this));
    this.glassPane.setPointerEventsBehavior("BlockedByGlassPane" /* BLOCKED_BY_GLASS_PANE */);
    this.list = new ListControl(model, this, "UI.ListMode.EqualHeightItems" /* EqualHeightItems */);
    this.list.element.classList.add("item-list");
    this.rowHeight = 36;
    this.width = 315;
    createShadowRootWithCoreStyles(this.glassPane.contentElement, {
      cssFile: softDropDown_css_default
    }).appendChild(this.list.element);
    markAsMenu(this.list.element);
    VisualLogging24.setMappedParent(this.list.element, this.element);
    this.list.element.setAttribute(
      "jslog",
      `${VisualLogging24.menu().parent("mapped").track({ resize: true, keydown: "ArrowUp|ArrowDown|PageUp|PageDown" })}`
    );
    this.element.addEventListener("mousedown", (event) => {
      if (this.glassPane.isShowing()) {
        this.hide(event);
      } else if (!this.element.disabled) {
        this.show(event);
      }
    }, false);
    this.element.addEventListener("keydown", this.onKeyDownButton.bind(this), false);
    this.list.element.addEventListener("keydown", this.onKeyDownList.bind(this), false);
    this.list.element.addEventListener("focusout", this.hide.bind(this), false);
    this.list.element.addEventListener("mousedown", (event) => event.consume(true), false);
    this.list.element.addEventListener("mouseup", (event) => {
      if (event.button !== 0 || event.target === this.list.element) {
        return;
      }
      const item8 = this.list.itemForNode(event.target);
      if (!item8 || !this.delegate.isItemSelectable(item8)) {
        return;
      }
      this.selectHighlightedItem();
      if (event.target instanceof Element) {
        const loggable = event.target.closest("[jslog]") ?? event.target.closest(".item")?.querySelector("[jslog]") ?? event.target.parentElement;
        if (loggable) {
          void VisualLogging24.logClick(loggable, event);
        }
      }
      this.hide(event);
    }, false);
    model.addEventListener("ItemsReplaced" /* ITEMS_REPLACED */, this.itemsReplaced, this);
  }
  show(event) {
    if (this.glassPane.isShowing()) {
      return;
    }
    this.glassPane.setContentAnchorBox(this.element.boxInWindow());
    this.glassPane.show(this.element.ownerDocument);
    this.list.element.focus();
    setExpanded(this.element, true);
    this.updateGlasspaneSize();
    if (this.selectedItem) {
      this.list.selectItem(this.selectedItem);
    }
    event.consume(true);
  }
  updateGlasspaneSize() {
    const maxHeight = this.rowHeight * Math.min(this.model.length, 9);
    this.glassPane.setMaxContentSize(new Geometry6.Size(this.width, maxHeight));
    this.list.viewportResized();
  }
  hide(event) {
    this.glassPane.hide();
    this.list.selectItem(null);
    setExpanded(this.element, false);
    this.element.focus();
    event.consume(true);
  }
  onKeyDownButton(event) {
    let handled = false;
    switch (event.key) {
      case "ArrowUp":
        this.show(event);
        this.list.selectItemNextPage();
        handled = true;
        break;
      case "ArrowDown":
        this.show(event);
        this.list.selectItemPreviousPage();
        handled = true;
        break;
      case "Enter":
      case " ":
        this.show(event);
        handled = true;
        break;
      default:
        break;
    }
    if (handled) {
      event.consume(true);
    }
  }
  onKeyDownList(event) {
    let handled = false;
    switch (event.key) {
      case "ArrowLeft":
        handled = this.list.selectPreviousItem(false, false);
        break;
      case "ArrowRight":
        handled = this.list.selectNextItem(false, false);
        break;
      case "Home":
        for (let i = 0; i < this.model.length; i++) {
          if (this.isItemSelectable(this.model.at(i))) {
            this.list.selectItem(this.model.at(i));
            handled = true;
            break;
          }
        }
        break;
      case "End":
        for (let i = this.model.length - 1; i >= 0; i--) {
          if (this.isItemSelectable(this.model.at(i))) {
            this.list.selectItem(this.model.at(i));
            handled = true;
            break;
          }
        }
        break;
      case "Escape":
        this.hide(event);
        handled = true;
        break;
      case "Tab":
      case "Enter":
      case " ":
        this.selectHighlightedItem();
        this.hide(event);
        handled = true;
        break;
      default:
        if (event.key.length === 1) {
          const selectedIndex = this.list.selectedIndex();
          const letter = event.key.toUpperCase();
          for (let i = 0; i < this.model.length; i++) {
            const item8 = this.model.at((selectedIndex + i + 1) % this.model.length);
            if (this.delegate.titleFor(item8).toUpperCase().startsWith(letter)) {
              this.list.selectItem(item8);
              break;
            }
          }
          handled = true;
        }
        break;
    }
    if (handled) {
      event.consume(true);
    }
  }
  setWidth(width) {
    this.width = width;
    this.updateGlasspaneSize();
  }
  setRowHeight(rowHeight) {
    this.rowHeight = rowHeight;
  }
  setPlaceholderText(text) {
    this.placeholderText = text;
    if (!this.selectedItem) {
      this.titleElement.textContent = this.placeholderText;
    }
  }
  itemsReplaced(event) {
    const { removed } = event.data;
    if (this.selectedItem && removed.indexOf(this.selectedItem) !== -1) {
      this.selectedItem = null;
      this.selectHighlightedItem();
    }
    this.updateGlasspaneSize();
  }
  getSelectedItem() {
    return this.selectedItem;
  }
  selectItem(item8) {
    this.selectedItem = item8;
    if (this.selectedItem) {
      this.titleElement.textContent = this.delegate.titleFor(this.selectedItem);
    } else {
      this.titleElement.textContent = this.placeholderText;
    }
    this.delegate.itemSelected(this.selectedItem);
  }
  createElementForItem(item8) {
    const element = document.createElement("div");
    element.classList.add("item");
    element.addEventListener("mousemove", (e) => {
      if ((e.movementX || e.movementY) && this.delegate.isItemSelectable(item8)) {
        this.list.selectItem(
          item8,
          false,
          /* Don't scroll */
          true
        );
      }
    });
    element.addEventListener("mousedown", (e) => {
      if (e.button === 0 && this.delegate.isItemSelectable(item8)) {
        this.list.selectItem(
          item8,
          false,
          /* Don't scroll */
          true
        );
      }
    });
    element.classList.toggle("disabled", !this.delegate.isItemSelectable(item8));
    element.classList.toggle("highlighted", this.list.selectedItem() === item8);
    markAsMenuItem(element);
    element.appendChild(this.delegate.createElementForItem(item8));
    return element;
  }
  heightForItem(_item) {
    return this.rowHeight;
  }
  isItemSelectable(item8) {
    return this.delegate.isItemSelectable(item8);
  }
  selectedItemChanged(from, to, fromElement, toElement) {
    if (fromElement) {
      fromElement.classList.remove("highlighted");
    }
    if (toElement) {
      toElement.classList.add("highlighted");
    }
    setActiveDescendant(this.list.element, toElement);
    this.delegate.highlightedItemChanged(
      from,
      to,
      fromElement?.firstElementChild ?? null,
      toElement?.firstElementChild ?? null
    );
  }
  updateSelectedItemARIA(_fromElement, _toElement) {
    return true;
  }
  selectHighlightedItem() {
    this.selectItem(this.list.selectedItem());
  }
  refreshItem(item8) {
    this.list.refreshItem(item8);
  }
};

// ../../front_end/ui/legacy/StackPane.ts
var StackPane_exports = {};
__export(StackPane_exports, {
  StackPaneElement: () => StackPaneElement
});
import * as Lit6 from "../lit/lit.js";

// ../../front_end/ui/legacy/View.ts
var View_exports = {};
__export(View_exports, {
  SimpleView: () => SimpleView
});
import * as Platform25 from "../../core/platform/platform.js";
import { nothing as nothing14 } from "../lit/lit.js";
var SimpleView = class extends VBox {
  #title;
  #viewId;
  constructor(elementOrOptions, options) {
    super(elementOrOptions, options);
    const optionsObj = elementOrOptions instanceof HTMLElement || elementOrOptions === void 0 ? options : elementOrOptions;
    this.#title = optionsObj.title;
    this.#viewId = optionsObj.viewId;
    if (!Platform25.StringUtilities.isExtendedKebabCase(this.#viewId)) {
      throw new TypeError(`Invalid view ID '${this.#viewId}'`);
    }
  }
  viewId() {
    return this.#viewId;
  }
  title() {
    return this.#title;
  }
  isCloseable() {
    return false;
  }
  isTransient() {
    return false;
  }
  toolbarItems() {
    return Promise.resolve(nothing14);
  }
  widget() {
    return Promise.resolve(this);
  }
  revealView() {
    return ViewManager.instance().revealView(this);
  }
  disposeView() {
  }
  isPreviewFeature() {
    return false;
  }
  iconName() {
    return void 0;
  }
};

// ../../front_end/ui/legacy/StackPane.ts
var { html: html17, render: render21 } = Lit6;
var SLOT_VIEW = (input, _output, target) => {
  render21(html17`<slot name=${input.name}></slot>`, target);
};
var SlotView = class extends SimpleView {
  #pane;
  #view;
  constructor(pane4, view = SLOT_VIEW) {
    super({ title: pane4.title(), viewId: pane4.viewId() });
    this.#pane = pane4;
    this.#view = view;
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  performUpdate() {
    this.#view({ name: this.#pane.viewId() }, void 0, this.contentElement);
  }
  toolbarItems() {
    return this.#pane.toolbarItems();
  }
  focus() {
    this.#pane.focus();
  }
};
var STACK_VIEW = (input, _output, target) => {
  render21(html17`<devtools-widget ${widget(WrapperWidget, { widget: input.location.widget() })}></devtools-widget>`, target);
};
var StackPaneElement = class extends HTMLElement {
  #location = ViewManager.instance().createStackLocation();
  #slotViews = /* @__PURE__ */ new Map();
  #observer = new MutationObserver(() => this.#syncPanes());
  #shadow = createShadowRootWithCoreStyles(this);
  set isVisible(isVisible) {
    this.#location.notifyVisibilityChanged(isVisible);
  }
  connectedCallback() {
    STACK_VIEW({ location: this.#location }, void 0, this.#shadow);
    this.#syncPanes();
    this.#observer.observe(this, { childList: true });
  }
  disconnectedCallback() {
    this.#observer.disconnect();
    for (const [child, slotView] of this.#slotViews) {
      this.#location.removeView(slotView);
      this.#slotViews.delete(child);
    }
  }
  #syncPanes() {
    this.#removeStalePanes();
    this.#addNewPanes();
  }
  #childPanes() {
    const panes2 = /* @__PURE__ */ new Map();
    for (const child of this.children) {
      if (child instanceof HTMLElement && widgetConfigs.has(child)) {
        const pane4 = Widget.getOrCreateWidget(child);
        if (pane4 instanceof SimpleView) {
          panes2.set(child, pane4);
        }
      }
    }
    return panes2;
  }
  #removeStalePanes() {
    const panes2 = this.#childPanes();
    for (const [child, slotView] of this.#slotViews) {
      if (!panes2.has(child)) {
        this.#location.removeView(slotView);
        this.#slotViews.delete(child);
      }
    }
  }
  #addNewPanes() {
    let next;
    for (const [child, pane4] of [...this.#childPanes()].reverse()) {
      if (!this.#slotViews.has(child)) {
        child.slot = pane4.viewId();
        const slotView = new SlotView(pane4);
        this.#slotViews.set(child, slotView);
        void this.#location.showView(slotView, next);
      }
      next = this.#slotViews.get(child);
    }
  }
};
customElements.define("devtools-stack-pane", StackPaneElement);

// ../../front_end/ui/legacy/TargetCrashedScreen.ts
var TargetCrashedScreen_exports = {};
__export(TargetCrashedScreen_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW9,
  TargetCrashedScreen: () => TargetCrashedScreen
});
import * as i18n41 from "../../core/i18n/i18n.js";
import { html as html18, render as render22 } from "../lit/lit.js";

// gen/front_end/ui/legacy/targetCrashedScreen.css.js
var targetCrashedScreen_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */
@scope to (devtools-widget > *) {
  :scope {
    padding: var(--sys-size-11);
  }

  .message {
    font-size: larger;
    white-space: pre;
    margin: var(--sys-size-4);
  }
}

/*# sourceURL=${import.meta.resolve("./targetCrashedScreen.css")} */`;

// ../../front_end/ui/legacy/TargetCrashedScreen.ts
var UIStrings21 = {
  /**
   * @description Message shown when the inspected page crashes and DevTools is disconnected.
   */
  devtoolsWasDisconnectedFromThe: "DevTools was disconnected from the page",
  /**
   * @description Message explaining that DevTools will reconnect once the page is reloaded.
   */
  oncePageIsReloadedDevtoolsWill: "Once page is reloaded, DevTools will automatically reconnect"
};
var str_21 = i18n41.i18n.registerUIStrings("ui/legacy/TargetCrashedScreen.ts", UIStrings21);
var i18nString21 = i18n41.i18n.getLocalizedString.bind(void 0, str_21);
var DEFAULT_VIEW9 = (input, _output, target) => {
  render22(
    html18`
    <style>${targetCrashedScreen_css_default}</style>
    <div class="message">${i18nString21(UIStrings21.devtoolsWasDisconnectedFromThe)}</div>
    <div class="message">${i18nString21(UIStrings21.oncePageIsReloadedDevtoolsWill)}</div>`,
    target
  );
};
var TargetCrashedScreen = class extends VBox {
  hideCallback;
  constructor(hideCallback, view = DEFAULT_VIEW9) {
    super({ useShadowDom: true });
    view({}, void 0, this.contentElement);
    this.hideCallback = hideCallback;
  }
  willHide() {
    super.willHide();
    this.hideCallback.call(null);
  }
};

// ../../front_end/ui/legacy/Treeoutline.ts
var Treeoutline_exports = {};
__export(Treeoutline_exports, {
  Events: () => Events11,
  TreeElement: () => TreeElement,
  TreeOutline: () => TreeOutline,
  TreeOutlineInShadow: () => TreeOutlineInShadow,
  TreeSearch: () => TreeSearch,
  TreeVariant: () => TreeVariant,
  TreeViewElement: () => TreeViewElement,
  ifExpanded: () => ifExpanded,
  treeElementBylistItemNode: () => treeElementBylistItemNode
});
import * as Common19 from "../../core/common/common.js";
import * as Host13 from "../../core/host/host.js";
import * as i18n43 from "../../core/i18n/i18n.js";
import * as Platform27 from "../../core/platform/platform.js";
import * as SDK2 from "../../core/sdk/sdk.js";
import * as Highlighting from "../components/highlighting/highlighting.js";
import * as Lit7 from "../lit/lit.js";
import * as VisualLogging25 from "../visual_logging/visual_logging.js";

// gen/front_end/ui/legacy/treeoutline.css.js
var treeoutline_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  flex: 1 1 auto;
  padding: var(--sys-size-2) 0 0;
}

:host(devtools-tree) {
  display: inline-block;
}

.tree-outline-disclosure:not(.tree-outline-disclosure-hide-overflow) {
  min-width: 100%;
  display: inline-block;
}

.tree-outline {
  padding: 0 0 var(--sys-size-3) var(--sys-size-3);
  margin: 0;
  z-index: 0;
  position: relative;
}

.tree-outline:focus-visible {
  box-shadow: 0 0 0 var(--sys-size-2) var(--sys-color-state-focus-ring) inset;
}

.tree-outline li .selection {
  display: none;
  z-index: -1;
  /* Extend selection background leftward across any tree nesting depth. */
  margin-left: -100vw;
}

.tree-outline:not(.hide-selection-when-blurred, .elements-tree-outline) li.selected {
  color: var(--sys-color-on-surface-subtle);
}

.tree-outline:not(.hide-selection-when-blurred) li.selected .selection {
  display: block;
  background-color: var(--sys-color-neutral-container);
}

.tree-outline:not(.hide-selection-when-blurred) li.elements-drag-over .selection {
  display: block;
  margin-top: calc(-1 * var(--sys-size-2));
  border-top: var(--sys-size-2) solid;
  border-top-color: var(--sys-color-tonal-container);
}

.tree-outline li:hover:not(:has(devtools-checkbox)) .selection {
  display: block;
  background-color: var(--sys-color-state-hover-on-subtle);
}

.tree-outline:not(.hide-selection-when-blurred) li.hovered:not(.selected) .selection {
  display: block;
  left: var(--sys-size-2);
  right: var(--sys-size-2);
  background-color: var(--sys-color-state-hover-on-subtle);
  border-radius: var(--sys-shape-corner-extra-small);
}

.tree-outline:not(.hide-selection-when-blurred) li.in-clipboard .highlight {
  outline: var(--sys-size-1) dotted var(--sys-color-neutral-outline);
}

ol.tree-outline:not(.hide-selection-when-blurred) li.selected:focus .selection {
  background-color: var(--sys-color-tonal-container);
}

ol.tree-outline,
.tree-outline ol {
  list-style-type: none;
}

.tree-outline ol {
  padding-left: var(--sys-size-6);
}

.tree-outline li {
  text-overflow: ellipsis;
  white-space: nowrap;
  position: relative;
  display: flex;
  align-items: center;
  min-height: var(--sys-size-8);
}

ol.tree-outline:not(.hide-selection-when-blurred, .elements-tree-outline) li.selected:focus {
  color: var(--sys-color-on-tonal-container);

  & ::selection {
    background-color: var(--sys-color-state-focus-select);
    color: currentcolor;
  }

  & *:not(devtools-icon, .new-badge) {
    color: inherit;
  }
}

.tree-outline li .icons-container {
  align-self: center;
  display: flex;
  align-items: center;
}

.tree-outline li .leading-icons {
  margin-right: var(--sys-size-3);
}

.tree-outline li .trailing-icons {
  margin-left: var(--sys-size-3);
}

.tree-outline li::before {
  user-select: none;
  mask-position: left center;
  mask-image: var(--image-file-arrow-collapse);
  background-color: var(--icon-default);
  content: "\\A0\\A0";
  text-shadow: none;
  height: var(--sys-size-8);
  width: var(--sys-size-8);
}

.tree-outline li:not(.parent)::before {
  background-color: transparent;
}

.tree-outline li.parent.expanded::before {
  mask-image: var(--image-file-arrow-drop-down);
}

.tree-outline ol.children {
  display: none;
}

.tree-outline ol.children.expanded {
  display: block;
}

.tree-outline.tree-outline-dense li {
  margin-top: var(--sys-size-1);
  min-height: var(--sys-size-6);
}

.tree-outline.tree-outline-dense li.parent {
  margin-top: 0;
}

.tree-outline.tree-outline-dense li.parent::before {
  top: 0;
  /* Center the 20px mask in the 16px slot (4px inset per side) so nested
   * triangles align with parent text at the 12px .tree-outline ol indent. */
  mask-position: center;
}

.tree-outline.hide-selection-when-blurred .selected:focus-visible {
  background: var(--sys-color-state-focus-highlight);
  border-radius: var(--sys-size-2);
}

.tree-outline-disclosure:not(.tree-outline-disclosure-hide-overflow) .tree-outline.hide-selection-when-blurred .selected:focus-visible {
  width: fit-content;
  padding-right: var(--sys-size-3);
}

/* Navigation tree variant */
.tree-outline.tree-variant-navigation {
  padding: var(--sys-size-3) 0 var(--sys-size-3) var(--sys-size-3);
}

.tree-outline.tree-variant-navigation li,
.tree-outline.hide-selection-when-blurred.tree-variant-navigation li {
  height: var(--sys-size-10);
  margin-right: var(--sys-size-3);
  padding-right: var(--sys-size-3);
  padding-left: var(--sys-size-4);

  &::before {
    flex-shrink: 0;
    overflow: hidden;
    /* Shift 20px mask left by 2px to center its glyph in the 16px slot. */
    margin-right: var(--sys-size-2);
    margin-left: calc(-1 * var(--sys-size-2));
  }

  & .selection {
    border-radius: 0 var(--sys-shape-corner-full) var(--sys-shape-corner-full) 0;
  }

  &.selected:focus {
    &.parent::before {
      background-color: var(--app-color-navigation-drawer-label-selected);
    }

    .selection {
      display: block;
      background-color: var(--app-color-navigation-drawer-background-selected);
    }
  }

  & .leading-icons {
    margin-right: var(--sys-size-4);
    overflow: hidden;
  }

  & .tree-element-title {
    height: inherit;
    flex-shrink: 100;
    overflow: hidden;
    text-overflow: ellipsis;
    align-content: center;
  }
}

.theme-with-dark-background,
:host-context(.theme-with-dark-background) {
  & .tree-variant-navigation li.selected:focus,
  .tree-variant-navigation li.selected:focus devtools-icon {
    color: var(--app-color-navigation-drawer-label-selected);

    --override-file-source-icon-color: var(--app-color-navigation-drawer-label-selected);
  }
}

ol.tree-outline.tree-variant-navigation:not(.hide-selection-when-blurred) li.selected:focus .selection {
  background-color: var(--app-color-navigation-drawer-background-selected);
}

@media (forced-colors: active) {
  .tree-outline-disclosure li.parent::before,
  .tree-outline:not(.hide-selection-when-blurred) li.parent:not(.selected)::before {
    forced-color-adjust: none;
    background-color: ButtonText;
  }

  .tree-outline li devtools-icon {
    forced-color-adjust: none;
    color: ButtonText;
  }

  .tree-outline-disclosure li.parent:hover:not(.selected)::before,
  .tree-outline:not(.hide-selection-when-blurred) li.parent:hover:not(.selected)::before {
    background-color: ButtonText;
  }

  .tree-outline:not(.hide-selection-when-blurred) li.selected .selection {
    forced-color-adjust: none;
    background-color: ButtonText;
  }

  ol.tree-outline:not(.hide-selection-when-blurred) li.selected:focus .selection,
  .tree-outline.hide-selection-when-blurred .selected:focus-visible {
    forced-color-adjust: none;
    background-color: Highlight;
  }

  ol.tree-outline.tree-variant-navigation li.selected {
    &.selected,
    &.selected:focus {
      & .selection {
        forced-color-adjust: none;
        background-color: ButtonText;
      }
    }
  }

  ol.tree-outline:not(.hide-selection-when-blurred) li.parent.selected::before,
  ol.tree-outline:not(.hide-selection-when-blurred) li.parent.selected:focus::before,
  .tree-outline.hide-selection-when-blurred .selected:focus-visible::before {
    background-color: HighlightText;
  }

  .tree-outline li:not(.parent)::before,
  .tree-outline li:not(.parent):hover::before,
  .tree-outline.hide-selection-when-blurred .selected:focus-visible:not(.parent)::before {
    forced-color-adjust: none;
    background-color: transparent;
  }

  .tree-outline:not(.hide-selection-when-blurred) devtools-icon,
  .tree-outline.hide-selection-when-blurred devtools-icon {
    color: ButtonText;
  }

  .tree-outline li.selected devtools-icon,
  .tree-outline li.selected:focus devtools-icon {
    color: HighlightText !important; /* stylelint-disable-line declaration-no-important */
  }

  ol.tree-outline:not(.hide-selection-when-blurred) li.selected,
  ol.tree-outline:not(.hide-selection-when-blurred) li.selected .tree-element-title,
  ol.tree-outline:not(.hide-selection-when-blurred) li.selected:focus,
  :host-context(.theme-with-dark-background) ol.tree-outline.tree-variant-navigation:not(.hide-selection-when-blurred) li.selected:focus,
  ol.tree-outline:not(.hide-selection-when-blurred) li:focus-visible .tree-element-title,
  ol.tree-outline:not(.hide-selection-when-blurred) li.selected:focus .tree-element-title,
  ol.tree-outline:not(.hide-selection-when-blurred) li.selected span,
  .tree-outline.hide-selection-when-blurred .selected:focus-visible span {
    forced-color-adjust: none;
    color: HighlightText;

    --icon-default: HighlightText;

     &.event-listener-details .text-button {
      color: HighlightText;
    }
  }

  .tree-outline:not(.hide-selection-when-blurred) li.selected:focus-visible devtools-adorner,
  .tree-outline.hide-selection-when-blurred li.selected:focus-visible devtools-adorner {
    --override-adorner-background-color: Highlight;
    --override-adorner-border-color: HighlightText;
  }
}

/*# sourceURL=${import.meta.resolve("./treeoutline.css")} */`;

// ../../front_end/ui/legacy/Treeoutline.ts
var UIStrings22 = {
  /**
   * @description Screen reader announcement made when the user expands a tree item, such as a DOM
   * node in the Elements panel. Uses a polite live region so the tree item's name, role, and
   * position are announced before this state update.
   */
  expanded: "expanded",
  /**
   * @description Screen reader announcement made when the user collapses a tree item, such as a DOM
   * node in the Elements panel. Uses a polite live region so the tree item's name, role, and
   * position are announced before this state update.
   */
  collapsed: "collapsed"
};
var str_22 = i18n43.i18n.registerUIStrings("ui/legacy/Treeoutline.ts", UIStrings22);
var i18nString22 = i18n43.i18n.getLocalizedString.bind(void 0, str_22);
var nodeToParentTreeElementMap = /* @__PURE__ */ new WeakMap();
var { render: render23 } = Lit7;
var Events11 = /* @__PURE__ */ ((Events12) => {
  Events12["ElementAttached"] = "ElementAttached";
  Events12["ElementsDetached"] = "ElementsDetached";
  Events12["ElementExpanded"] = "ElementExpanded";
  Events12["ElementCollapsed"] = "ElementCollapsed";
  Events12["ElementSelected"] = "ElementSelected";
  return Events12;
})(Events11 || {});
var TreeOutline = class extends Common19.ObjectWrapper.ObjectWrapper {
  rootElementInternal;
  renderSelection;
  selectedTreeElement;
  expandTreeElementsWhenArrowing;
  comparator;
  contentElement;
  preventTabOrder;
  showSelectionOnKeyboardFocus;
  focusable;
  element;
  useLightSelectionColor;
  treeElementToScrollIntoView;
  centerUponScrollIntoView;
  constructor() {
    super();
    this.rootElementInternal = this.createRootElement();
    this.renderSelection = false;
    this.selectedTreeElement = null;
    this.expandTreeElementsWhenArrowing = false;
    this.comparator = null;
    this.contentElement = this.rootElementInternal.childrenListNode;
    this.contentElement.addEventListener("keydown", this.treeKeyDown.bind(this), false);
    this.preventTabOrder = false;
    this.showSelectionOnKeyboardFocus = false;
    this.focusable = true;
    this.setFocusable(true);
    this.element = this.contentElement;
    this.element.setAttribute("jslog", `${VisualLogging25.tree()}`);
    markAsTree(this.element);
    this.useLightSelectionColor = false;
    this.treeElementToScrollIntoView = null;
    this.centerUponScrollIntoView = false;
  }
  setShowSelectionOnKeyboardFocus(show, preventTabOrder) {
    this.contentElement.classList.toggle("hide-selection-when-blurred", show);
    this.preventTabOrder = Boolean(preventTabOrder);
    if (this.focusable) {
      this.contentElement.tabIndex = Boolean(preventTabOrder) ? -1 : 0;
    }
    this.showSelectionOnKeyboardFocus = show;
  }
  createRootElement() {
    const rootElement = new TreeElement();
    rootElement.treeOutline = this;
    rootElement.root = true;
    rootElement.selectable = false;
    rootElement.expanded = true;
    rootElement.childrenListNode.classList.remove("children");
    return rootElement;
  }
  rootElement() {
    return this.rootElementInternal;
  }
  firstChild() {
    return this.rootElementInternal.firstChild();
  }
  lastDescendent() {
    let last = this.rootElementInternal.lastChild();
    while (last && last.expanded && last.childCount()) {
      last = last.lastChild();
    }
    return last;
  }
  appendChild(child, comparator) {
    this.rootElementInternal.appendChild(child, comparator);
  }
  insertChild(child, index) {
    this.rootElementInternal.insertChild(child, index);
  }
  removeChild(child) {
    this.rootElementInternal.removeChild(child);
  }
  removeChildren() {
    this.rootElementInternal.removeChildren();
  }
  treeElementFromPoint(x, y) {
    const node = deepElementFromPoint(this.contentElement.ownerDocument, x, y);
    if (!node) {
      return null;
    }
    const listNode = enclosingNodeOrSelfWithNodeNameInArray(node, ["ol", "li"]);
    if (listNode) {
      return nodeToParentTreeElementMap.get(listNode) || treeElementBylistItemNode.get(listNode) || null;
    }
    return null;
  }
  treeElementFromEvent(event) {
    return event ? this.treeElementFromPoint(event.pageX, event.pageY) : null;
  }
  setComparator(comparator) {
    this.comparator = comparator;
  }
  setFocusable(focusable) {
    this.focusable = focusable;
    this.updateFocusable();
  }
  updateFocusable() {
    if (this.focusable) {
      this.contentElement.tabIndex = this.preventTabOrder || Boolean(this.selectedTreeElement) ? -1 : 0;
      if (this.selectedTreeElement) {
        this.selectedTreeElement.setFocusable(true);
      }
    } else {
      this.contentElement.removeAttribute("tabIndex");
      if (this.selectedTreeElement) {
        this.selectedTreeElement.setFocusable(false);
      }
    }
  }
  focus() {
    if (this.selectedTreeElement) {
      this.selectedTreeElement.listItemElement.focus();
    } else {
      this.contentElement.focus();
    }
  }
  setUseLightSelectionColor(flag) {
    this.useLightSelectionColor = flag;
  }
  getUseLightSelectionColor() {
    return this.useLightSelectionColor;
  }
  bindTreeElement(element) {
    if (element.treeOutline) {
      console.error("Binding element for the second time: " + new Error().stack);
    }
    element.treeOutline = this;
    element.onbind();
  }
  unbindTreeElement(element) {
    if (!element.treeOutline) {
      console.error("Unbinding element that was not bound: " + new Error().stack);
    }
    element.deselect();
    element.onunbind();
    element.treeOutline = null;
  }
  selectPrevious() {
    let nextSelectedElement = this.selectedTreeElement?.traversePreviousTreeElement(true) ?? null;
    while (nextSelectedElement && !nextSelectedElement.selectable) {
      nextSelectedElement = nextSelectedElement.traversePreviousTreeElement(!this.expandTreeElementsWhenArrowing);
    }
    if (!nextSelectedElement) {
      return false;
    }
    nextSelectedElement.select(false, true);
    return true;
  }
  selectNext() {
    let nextSelectedElement = this.selectedTreeElement?.traverseNextTreeElement(true) ?? null;
    while (nextSelectedElement && !nextSelectedElement.selectable) {
      nextSelectedElement = nextSelectedElement.traverseNextTreeElement(!this.expandTreeElementsWhenArrowing);
    }
    if (!nextSelectedElement) {
      return false;
    }
    nextSelectedElement.select(false, true);
    return true;
  }
  forceSelect(omitFocus = false, selectedByUser = true) {
    if (this.selectedTreeElement) {
      this.selectedTreeElement.deselect();
    }
    this.selectFirst(omitFocus, selectedByUser);
  }
  selectFirst(omitFocus = false, selectedByUser = true) {
    let first = this.firstChild();
    while (first && !first.selectable) {
      first = first.traverseNextTreeElement(true);
    }
    if (!first) {
      return false;
    }
    first.select(omitFocus, selectedByUser);
    return true;
  }
  selectLast() {
    let last = this.lastDescendent();
    while (last && !last.selectable) {
      last = last.traversePreviousTreeElement(true);
    }
    if (!last) {
      return false;
    }
    last.select(false, true);
    return true;
  }
  treeKeyDown(event) {
    if (event.shiftKey || event.metaKey || event.ctrlKey || isEditing()) {
      return;
    }
    let handled = false;
    if (!this.selectedTreeElement) {
      if (event.key === "ArrowUp" && !event.altKey) {
        handled = this.selectLast();
      } else if (event.key === "ArrowDown" && !event.altKey) {
        handled = this.selectFirst();
      }
    } else if (event.key === "ArrowUp" && !event.altKey) {
      handled = this.selectPrevious();
    } else if (event.key === "ArrowDown" && !event.altKey) {
      handled = this.selectNext();
    } else if (event.key === "ArrowLeft") {
      handled = this.selectedTreeElement.collapseOrAscend(event.altKey);
    } else if (event.key === "ArrowRight") {
      if (!this.selectedTreeElement.revealed()) {
        this.selectedTreeElement.reveal();
        handled = true;
      } else {
        handled = this.selectedTreeElement.descendOrExpand(event.altKey);
      }
    } else if (event.keyCode === 8 || event.keyCode === 46) {
      handled = this.selectedTreeElement.ondelete();
    } else if (event.key === "Enter") {
      handled = this.selectedTreeElement.onenter();
    } else if (event.keyCode === Keys.Space.code) {
      handled = this.selectedTreeElement.onspace();
    } else if (event.key === "Home") {
      handled = this.selectFirst();
    } else if (event.key === "End") {
      handled = this.selectLast();
    }
    if (handled) {
      event.consume(true);
    }
  }
  deferredScrollIntoView(treeElement, center) {
    const deferredScrollIntoView = () => {
      if (!this.treeElementToScrollIntoView) {
        return;
      }
      const itemRect = this.treeElementToScrollIntoView.listItemElement.getBoundingClientRect();
      let scrollParentElement = this.element;
      while (getComputedStyle(scrollParentElement).overflow === "visible" && scrollParentElement.parentElementOrShadowHost()) {
        const parent = scrollParentElement.parentElementOrShadowHost();
        Platform27.assertNotNullOrUndefined(parent);
        scrollParentElement = parent;
      }
      const viewRect = scrollParentElement.getBoundingClientRect();
      const currentScrollX = scrollParentElement.scrollLeft;
      const currentScrollY = scrollParentElement.scrollTop;
      let deltaLeft = itemRect.left - viewRect.left - scrollParentElement.clientLeft + currentScrollX;
      if (deltaLeft > currentScrollX && deltaLeft < currentScrollX + viewRect.width) {
        deltaLeft = currentScrollX;
      } else if (this.centerUponScrollIntoView) {
        deltaLeft = deltaLeft - viewRect.width / 2;
      }
      let deltaTop = itemRect.top - viewRect.top - scrollParentElement.clientTop + currentScrollY;
      if (deltaTop > currentScrollY && deltaTop < currentScrollY + viewRect.height) {
        deltaTop = currentScrollY;
      } else if (this.centerUponScrollIntoView) {
        deltaTop = deltaTop - viewRect.height / 2;
      }
      scrollParentElement.scrollTo(deltaLeft, deltaTop);
      this.treeElementToScrollIntoView = null;
    };
    if (!this.treeElementToScrollIntoView) {
      this.element.window().requestAnimationFrame(deferredScrollIntoView);
    }
    this.treeElementToScrollIntoView = treeElement;
    this.centerUponScrollIntoView = center;
  }
  onStartedEditingTitle(_treeElement) {
  }
};
var TreeVariant = /* @__PURE__ */ ((TreeVariant2) => {
  TreeVariant2["NAVIGATION_TREE"] = "NavigationTree";
  TreeVariant2["OTHER"] = "Other";
  return TreeVariant2;
})(TreeVariant || {});
var TreeOutlineInShadow = class extends TreeOutline {
  element;
  shadowRoot;
  disclosureElement;
  renderSelection;
  constructor(variant = "Other" /* OTHER */, element, delegatesFocus) {
    super();
    this.contentElement.classList.add("tree-outline");
    this.element = element ?? document.createElement("div");
    this.shadowRoot = createShadowRootWithCoreStyles(this.element, { cssFile: treeoutline_css_default, delegatesFocus });
    this.disclosureElement = this.shadowRoot.createChild("div", "tree-outline-disclosure");
    this.disclosureElement.appendChild(this.contentElement);
    this.renderSelection = true;
    if (variant === "NavigationTree" /* NAVIGATION_TREE */) {
      this.contentElement.classList.add("tree-variant-navigation");
    }
  }
  setVariant(variant) {
    this.contentElement.classList.toggle("tree-variant-navigation", variant === "NavigationTree" /* NAVIGATION_TREE */);
  }
  registerRequiredCSS(...cssFiles) {
    for (const cssFile of cssFiles) {
      appendStyle(this.shadowRoot, cssFile);
    }
  }
  setHideOverflow(hideOverflow) {
    this.disclosureElement.classList.toggle("tree-outline-disclosure-hide-overflow", hideOverflow);
  }
  setDense(dense) {
    this.contentElement.classList.toggle("tree-outline-dense", dense);
  }
  setDisclosureClass(disclosureClass) {
    const isHideOverflow = this.disclosureElement.classList.contains("tree-outline-disclosure-hide-overflow");
    this.disclosureElement.className = "tree-outline-disclosure";
    if (isHideOverflow) {
      this.disclosureElement.classList.add("tree-outline-disclosure-hide-overflow");
    }
    for (const cls of disclosureClass.split(/\s+/)) {
      if (cls) {
        this.disclosureElement.classList.add(cls);
      }
    }
  }
  onStartedEditingTitle(treeElement) {
    const selection = this.shadowRoot.getSelection();
    if (selection) {
      selection.selectAllChildren(treeElement.titleElement);
    }
  }
};
var treeElementBylistItemNode = /* @__PURE__ */ new WeakMap();
var TreeElement = class {
  treeOutline;
  parent;
  previousSibling;
  nextSibling;
  boundOnFocus;
  boundOnBlur;
  listItemNode;
  titleElement;
  titleInternal;
  childrenInternal;
  childrenListNode;
  expandLoggable = {};
  hiddenInternal;
  selectableInternal;
  expanded;
  selected;
  expandable;
  #expandRecursively = true;
  collapsible;
  toggleOnClick;
  button;
  root;
  tooltipInternal;
  leadingIconsElement;
  trailingIconsElement;
  selectionElementInternal;
  disableSelectFocus;
  constructor(title, expandable, jslogContext) {
    this.treeOutline = null;
    this.parent = null;
    this.previousSibling = null;
    this.nextSibling = null;
    this.boundOnFocus = this.onFocus.bind(this);
    this.boundOnBlur = this.onBlur.bind(this);
    this.listItemNode = document.createElement("li");
    this.titleElement = this.listItemNode.createChild("span", "tree-element-title");
    treeElementBylistItemNode.set(this.listItemNode, this);
    this.titleInternal = "";
    if (title) {
      this.title = title;
    }
    this.listItemNode.addEventListener("mousedown", this.handleMouseDown.bind(this), false);
    this.listItemNode.addEventListener("click", this.treeElementToggled.bind(this), false);
    this.listItemNode.addEventListener("dblclick", this.handleDoubleClick.bind(this), false);
    this.listItemNode.setAttribute(
      "jslog",
      `${VisualLogging25.treeItem().parent("parentTreeItem").context(jslogContext).track({
        click: true,
        resize: true,
        keydown: "ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Backspace|Delete|Enter|Space|Home|End"
      })}`
    );
    markAsTreeitem(this.listItemNode);
    this.childrenInternal = null;
    this.childrenListNode = document.createElement("ol");
    nodeToParentTreeElementMap.set(this.childrenListNode, this);
    this.childrenListNode.classList.add("children");
    markAsGroup(this.childrenListNode);
    this.hiddenInternal = false;
    this.selectableInternal = true;
    this.expanded = false;
    this.selected = false;
    this.setExpandable(expandable || false);
    this.collapsible = true;
    this.toggleOnClick = false;
    this.button = null;
    this.root = false;
    this.tooltipInternal = "";
    this.leadingIconsElement = null;
    this.trailingIconsElement = null;
    this.selectionElementInternal = null;
    this.disableSelectFocus = false;
  }
  static getTreeElementBylistItemNode(node) {
    return treeElementBylistItemNode.get(node);
  }
  hasAncestor(ancestor) {
    if (!ancestor) {
      return false;
    }
    let currentNode = this.parent;
    while (currentNode) {
      if (ancestor === currentNode) {
        return true;
      }
      currentNode = currentNode.parent;
    }
    return false;
  }
  hasAncestorOrSelf(ancestor) {
    return this === ancestor || this.hasAncestor(ancestor);
  }
  isHidden() {
    if (this.hidden) {
      return true;
    }
    let currentNode = this.parent;
    while (currentNode) {
      if (currentNode.hidden) {
        return true;
      }
      currentNode = currentNode.parent;
    }
    return false;
  }
  children() {
    return this.childrenInternal || [];
  }
  childCount() {
    return this.childrenInternal ? this.childrenInternal.length : 0;
  }
  firstChild() {
    return this.childrenInternal ? this.childrenInternal[0] : null;
  }
  lastChild() {
    return this.childrenInternal ? this.childrenInternal[this.childrenInternal.length - 1] : null;
  }
  childAt(index) {
    return this.childrenInternal ? this.childrenInternal[index] : null;
  }
  indexOfChild(child) {
    return this.childrenInternal ? this.childrenInternal.indexOf(child) : -1;
  }
  appendChild(child, comparator) {
    if (!this.childrenInternal) {
      this.childrenInternal = [];
    }
    let insertionIndex;
    if (comparator) {
      insertionIndex = Platform27.ArrayUtilities.lowerBound(this.childrenInternal, child, comparator);
    } else if (this.treeOutline?.comparator) {
      insertionIndex = Platform27.ArrayUtilities.lowerBound(this.childrenInternal, child, this.treeOutline.comparator);
    } else {
      insertionIndex = this.childrenInternal.length;
    }
    this.insertChild(child, insertionIndex);
  }
  insertChild(child, index) {
    if (!this.childrenInternal) {
      this.childrenInternal = [];
    }
    if (!child) {
      throw new Error("child can't be undefined or null");
    }
    console.assert(
      !child.parent,
      "Attempting to insert a child that is already in the tree, reparenting is not supported."
    );
    const previousChild = index > 0 ? this.childrenInternal[index - 1] : null;
    if (previousChild) {
      previousChild.nextSibling = child;
      child.previousSibling = previousChild;
    } else {
      child.previousSibling = null;
    }
    const nextChild = this.childrenInternal[index];
    if (nextChild) {
      nextChild.previousSibling = child;
      child.nextSibling = nextChild;
    } else {
      child.nextSibling = null;
    }
    this.childrenInternal.splice(index, 0, child);
    this.setExpandable(true);
    child.parent = this;
    if (this.treeOutline) {
      this.treeOutline.bindTreeElement(child);
    }
    for (let current = child.firstChild(); this.treeOutline && current; current = current.traverseNextTreeElement(false, child, true)) {
      this.treeOutline.bindTreeElement(current);
      current.ensureSelection();
    }
    child.onattach();
    child.ensureSelection();
    if (this.treeOutline) {
      this.treeOutline.dispatchEventToListeners("ElementAttached" /* ElementAttached */, child);
    }
    const nextSibling = child.nextSibling ? child.nextSibling.listItemNode : null;
    this.childrenListNode.insertBefore(child.listItemNode, nextSibling);
    this.childrenListNode.insertBefore(child.childrenListNode, nextSibling);
    if (child.selected) {
      child.select();
    }
    if (child.expanded) {
      child.expand();
    }
  }
  removeChildAtIndex(childIndex) {
    if (!this.childrenInternal || childIndex < 0 || childIndex >= this.childrenInternal.length) {
      throw new Error("childIndex out of range");
    }
    const child = this.childrenInternal[childIndex];
    this.childrenInternal.splice(childIndex, 1);
    const parent = child.parent;
    if (this.treeOutline?.selectedTreeElement?.hasAncestorOrSelf(child)) {
      if (child.nextSibling) {
        child.nextSibling.select(true);
      } else if (child.previousSibling) {
        child.previousSibling.select(true);
      } else if (parent) {
        parent.select(true);
      }
    }
    if (child.previousSibling) {
      child.previousSibling.nextSibling = child.nextSibling;
    }
    if (child.nextSibling) {
      child.nextSibling.previousSibling = child.previousSibling;
    }
    child.parent = null;
    if (this.treeOutline) {
      this.treeOutline.unbindTreeElement(child);
    }
    for (let current = child.firstChild(); this.treeOutline && current; current = current.traverseNextTreeElement(false, child, true)) {
      this.treeOutline.unbindTreeElement(current);
    }
    child.detach();
    if (this.treeOutline) {
      this.treeOutline.dispatchEventToListeners("ElementsDetached" /* ElementsDetached */);
    }
  }
  removeChild(child) {
    if (!child) {
      throw new Error("child can't be undefined or null");
    }
    if (child.parent !== this) {
      return;
    }
    const childIndex = this.childrenInternal ? this.childrenInternal.indexOf(child) : -1;
    if (childIndex === -1) {
      throw new Error("child not found in this node's children");
    }
    this.removeChildAtIndex(childIndex);
  }
  removeChildren() {
    if (!this.root && this.treeOutline?.selectedTreeElement?.hasAncestorOrSelf(this)) {
      this.select(true);
    }
    if (this.childrenInternal) {
      for (const child of this.childrenInternal) {
        child.previousSibling = null;
        child.nextSibling = null;
        child.parent = null;
        if (this.treeOutline) {
          this.treeOutline.unbindTreeElement(child);
        }
        for (let current = child.firstChild(); this.treeOutline && current; current = current.traverseNextTreeElement(false, child, true)) {
          this.treeOutline.unbindTreeElement(current);
        }
        child.detach();
      }
    }
    this.childrenInternal = [];
    if (this.treeOutline) {
      this.treeOutline.dispatchEventToListeners("ElementsDetached" /* ElementsDetached */);
    }
  }
  get selectable() {
    if (this.isHidden()) {
      return false;
    }
    return this.selectableInternal;
  }
  set selectable(x) {
    this.selectableInternal = x;
    if (!x && this.selected) {
      this.deselect();
    }
  }
  get listItemElement() {
    return this.listItemNode;
  }
  get childrenListElement() {
    return this.childrenListNode;
  }
  get title() {
    return this.titleInternal;
  }
  set title(x) {
    if (this.titleInternal === x) {
      return;
    }
    this.titleInternal = x;
    if (typeof x === "string") {
      this.titleElement.textContent = x;
      this.tooltip = x;
    } else {
      this.titleElement = x;
      this.tooltip = "";
    }
    this.listItemNode.removeChildren();
    if (this.leadingIconsElement) {
      this.listItemNode.appendChild(this.leadingIconsElement);
    }
    this.listItemNode.appendChild(this.titleElement);
    if (this.trailingIconsElement) {
      this.listItemNode.appendChild(this.trailingIconsElement);
    }
    this.ensureSelection();
  }
  titleAsText() {
    if (!this.titleInternal) {
      return "";
    }
    if (typeof this.titleInternal === "string") {
      return this.titleInternal;
    }
    return this.titleInternal.textContent || "";
  }
  startEditingTitle(editingConfig) {
    InplaceEditor.startEditing(this.titleElement, editingConfig);
    if (this.treeOutline) {
      this.treeOutline.onStartedEditingTitle(this);
    }
  }
  setLeadingIcons(icons) {
    if (!this.leadingIconsElement && !icons.length) {
      return;
    }
    if (!this.leadingIconsElement) {
      this.leadingIconsElement = document.createElement("div");
      this.leadingIconsElement.classList.add("leading-icons");
      this.leadingIconsElement.classList.add("icons-container");
      this.listItemNode.insertBefore(this.leadingIconsElement, this.titleElement);
      this.ensureSelection();
    }
    render23(icons, this.leadingIconsElement);
  }
  setTrailingIcons(icons) {
    if (!this.trailingIconsElement && !icons.length) {
      return;
    }
    if (!this.trailingIconsElement) {
      this.trailingIconsElement = document.createElement("div");
      this.trailingIconsElement.classList.add("trailing-icons");
      this.trailingIconsElement.classList.add("icons-container");
      this.listItemNode.appendChild(this.trailingIconsElement);
      this.ensureSelection();
    }
    render23(icons, this.trailingIconsElement);
  }
  get tooltip() {
    return this.tooltipInternal;
  }
  set tooltip(x) {
    if (this.tooltipInternal === x) {
      return;
    }
    this.tooltipInternal = x;
    Tooltip.install(this.listItemNode, x);
  }
  isExpandable() {
    return this.expandable;
  }
  setExpandable(expandable) {
    if (this.expandable === expandable) {
      return;
    }
    this.expandable = expandable;
    this.listItemNode.classList.toggle("parent", expandable);
    if (!expandable) {
      this.collapse();
      unsetExpandable(this.listItemNode);
    } else {
      VisualLogging25.registerLoggable(
        this.expandLoggable,
        `${VisualLogging25.expand()}`,
        this.listItemNode,
        new DOMRect(0, 0, 16, 16)
      );
      setExpanded(this.listItemNode, false);
    }
  }
  isExpandRecursively() {
    return this.#expandRecursively;
  }
  setExpandRecursively(expandRecursively) {
    this.#expandRecursively = expandRecursively;
  }
  isCollapsible() {
    return this.collapsible;
  }
  setCollapsible(collapsible) {
    if (this.collapsible === collapsible) {
      return;
    }
    this.collapsible = collapsible;
    this.listItemNode.classList.toggle("always-parent", !collapsible);
    if (!collapsible) {
      this.expand();
    }
  }
  get hidden() {
    return this.hiddenInternal;
  }
  set hidden(x) {
    if (this.hiddenInternal === x) {
      return;
    }
    this.hiddenInternal = x;
    this.listItemNode.classList.toggle("hidden", x);
    this.childrenListNode.classList.toggle("hidden", x);
    if (x && this.treeOutline?.selectedTreeElement?.hasAncestorOrSelf(this)) {
      const hadFocus = this.treeOutline.selectedTreeElement.listItemElement.hasFocus();
      this.treeOutline.forceSelect(
        !hadFocus,
        /* selectedByUser */
        false
      );
    }
  }
  invalidateChildren() {
    if (this.childrenInternal) {
      this.removeChildren();
      this.childrenInternal = null;
    }
  }
  ensureSelection() {
    if (!this.treeOutline?.renderSelection) {
      return;
    }
    if (!this.selectionElementInternal) {
      this.selectionElementInternal = document.createElement("div");
      this.selectionElementInternal.classList.add("selection");
      this.selectionElementInternal.classList.add("fill");
    }
    this.listItemNode.insertBefore(this.selectionElementInternal, this.listItemElement.firstChild);
  }
  treeElementToggled(event) {
    const element = event.currentTarget;
    if (!element || treeElementBylistItemNode.get(element) !== this || element.hasSelection()) {
      return;
    }
    console.assert(Boolean(this.treeOutline));
    const showSelectionOnKeyboardFocus = this.treeOutline ? this.treeOutline.showSelectionOnKeyboardFocus : false;
    const toggleOnClick = this.toggleOnClick && (showSelectionOnKeyboardFocus || !this.selectable);
    const isInTriangle = this.isEventWithinDisclosureTriangle(event);
    if (!toggleOnClick && !isInTriangle) {
      return;
    }
    void this.#setExpandedFromUser(!this.expanded, event.altKey);
    void VisualLogging25.logClick(this.expandLoggable, event);
    event.consume();
  }
  handleMouseDown(event) {
    const element = event.currentTarget;
    if (!element) {
      return;
    }
    if (!this.selectable) {
      return;
    }
    if (treeElementBylistItemNode.get(element) !== this) {
      return;
    }
    if (this.isEventWithinDisclosureTriangle(event)) {
      return;
    }
    this.selectOnMouseDown(event);
  }
  handleDoubleClick(event) {
    const element = event.currentTarget;
    if (!element || treeElementBylistItemNode.get(element) !== this) {
      return;
    }
    if (event.defaultPrevented) {
      return;
    }
    const handled = this.ondblclick(event);
    if (handled) {
      return;
    }
    if (this.expandable && !this.expanded) {
      void this.#setExpandedFromUser(true, false);
      if (!this.listItemElement.hasFocus()) {
        this.listItemElement.focus();
      }
    }
  }
  async #setExpandedFromUser(shouldExpand, recursively) {
    const wasExpanded = this.expanded;
    if (shouldExpand) {
      if (recursively) {
        await this.expandRecursively();
      } else {
        this.expand();
      }
    } else if (recursively) {
      this.collapseRecursively();
    } else {
      this.collapse();
    }
    if (this.expanded !== wasExpanded && Host13.Platform.isMac()) {
      LiveAnnouncer.status(this.expanded ? i18nString22(UIStrings22.expanded) : i18nString22(UIStrings22.collapsed));
    }
  }
  detach() {
    this.listItemNode.remove();
    this.childrenListNode.remove();
  }
  collapse() {
    if (!this.expanded || !this.collapsible) {
      return;
    }
    this.listItemNode.classList.remove("expanded");
    this.childrenListNode.classList.remove("expanded");
    setExpanded(this.listItemNode, false);
    this.expanded = false;
    this.oncollapse();
    if (this.treeOutline) {
      this.treeOutline.dispatchEventToListeners("ElementCollapsed" /* ElementCollapsed */, this);
    }
    const selectedTreeElement = this.treeOutline?.selectedTreeElement;
    if (selectedTreeElement?.hasAncestor(this)) {
      this.select(
        /* omitFocus */
        true,
        /* selectedByUser */
        true
      );
    }
  }
  collapseRecursively() {
    let item8 = this;
    while (item8) {
      if (item8.expanded) {
        item8.collapse();
      }
      item8 = item8.traverseNextTreeElement(false, this, true);
    }
  }
  collapseChildren() {
    if (!this.childrenInternal) {
      return;
    }
    for (const child of this.childrenInternal) {
      child.collapseRecursively();
    }
  }
  expand() {
    if (!this.expandable || this.expanded && this.childrenInternal) {
      return;
    }
    this.expanded = true;
    void this.populateIfNeeded();
    this.listItemNode.classList.add("expanded");
    this.childrenListNode.classList.add("expanded");
    setExpanded(this.listItemNode, true);
    if (this.treeOutline) {
      this.onexpand();
      this.treeOutline.dispatchEventToListeners("ElementExpanded" /* ElementExpanded */, this);
    }
  }
  async expandRecursively(maxDepth) {
    let item8 = this;
    const info = { depthChange: 0 };
    let depth = 0;
    if (maxDepth === void 0 || isNaN(maxDepth)) {
      maxDepth = 3;
    }
    do {
      if (item8.isExpandRecursively()) {
        await item8.populateIfNeeded();
        if (depth < maxDepth) {
          item8.expand();
        }
      }
      item8 = item8.traverseNextTreeElement(!item8.isExpandRecursively(), this, true, info);
      depth += info.depthChange;
    } while (item8 !== null);
  }
  collapseOrAscend(altKey) {
    if (this.expanded && this.collapsible) {
      void this.#setExpandedFromUser(false, altKey);
      return true;
    }
    if (!this.parent || this.parent.root) {
      return false;
    }
    if (!this.parent.selectable) {
      this.parent.collapse();
      return true;
    }
    let nextSelectedElement = this.parent;
    while (nextSelectedElement && !nextSelectedElement.selectable) {
      nextSelectedElement = nextSelectedElement.parent;
    }
    if (!nextSelectedElement) {
      return false;
    }
    nextSelectedElement.select(false, true);
    return true;
  }
  descendOrExpand(altKey) {
    if (!this.expandable) {
      return false;
    }
    if (!this.expanded) {
      void this.#setExpandedFromUser(true, altKey);
      return true;
    }
    let nextSelectedElement = this.firstChild();
    while (nextSelectedElement && !nextSelectedElement.selectable) {
      nextSelectedElement = nextSelectedElement.nextSibling;
    }
    if (!nextSelectedElement) {
      return false;
    }
    nextSelectedElement.select(false, true);
    return true;
  }
  reveal(center) {
    let currentAncestor = this.parent;
    while (currentAncestor && !currentAncestor.root) {
      if (!currentAncestor.expanded) {
        currentAncestor.expand();
      }
      currentAncestor = currentAncestor.parent;
    }
    if (this.treeOutline) {
      this.treeOutline.deferredScrollIntoView(this, Boolean(center));
    }
  }
  revealed() {
    let currentAncestor = this.parent;
    while (currentAncestor && !currentAncestor.root) {
      if (!currentAncestor.expanded) {
        return false;
      }
      currentAncestor = currentAncestor.parent;
    }
    return true;
  }
  selectOnMouseDown(event) {
    if (this.select(false, true)) {
      event.consume(true);
    }
    if (this.listItemNode.draggable && this.selectionElementInternal && this.treeOutline) {
      const marginLeft = this.treeOutline.element.getBoundingClientRect().left - this.listItemNode.getBoundingClientRect().left - this.treeOutline.element.scrollLeft;
      this.selectionElementInternal.style.setProperty("margin-left", marginLeft + "px");
    }
  }
  select(omitFocus, selectedByUser) {
    omitFocus = omitFocus || this.disableSelectFocus;
    if (!this.treeOutline || !this.selectable || this.selected) {
      if (!omitFocus && !this.listItemElement.hasFocus()) {
        this.listItemElement.focus();
      }
      return false;
    }
    const lastSelected = this.treeOutline.selectedTreeElement;
    this.treeOutline.selectedTreeElement = null;
    if (this.treeOutline.rootElementInternal === this) {
      if (lastSelected) {
        lastSelected.deselect();
      }
      if (!omitFocus) {
        this.listItemElement.focus();
      }
      return false;
    }
    this.selected = true;
    this.treeOutline.selectedTreeElement = this;
    this.treeOutline.updateFocusable();
    if (!omitFocus || this.treeOutline.contentElement.hasFocus()) {
      this.listItemElement.focus();
    }
    this.listItemNode.classList.add("selected");
    setSelected(this.listItemNode, true);
    this.treeOutline.dispatchEventToListeners("ElementSelected" /* ElementSelected */, this);
    if (lastSelected) {
      lastSelected.deselect();
    }
    return this.onselect(selectedByUser);
  }
  setFocusable(focusable) {
    if (focusable) {
      this.listItemNode.setAttribute("tabIndex", this.treeOutline?.preventTabOrder ? "-1" : "0");
      this.listItemNode.addEventListener("focus", this.boundOnFocus, false);
      this.listItemNode.addEventListener("blur", this.boundOnBlur, false);
    } else {
      this.listItemNode.removeAttribute("tabIndex");
      this.listItemNode.removeEventListener("focus", this.boundOnFocus, false);
      this.listItemNode.removeEventListener("blur", this.boundOnBlur, false);
    }
  }
  onFocus() {
    if (!this.treeOutline || this.treeOutline.getUseLightSelectionColor()) {
      return;
    }
    if (!this.treeOutline.contentElement.classList.contains("hide-selection-when-blurred")) {
      this.listItemNode.classList.add("force-white-icons");
    }
  }
  onBlur() {
    if (!this.treeOutline || this.treeOutline.getUseLightSelectionColor()) {
      return;
    }
    if (!this.treeOutline.contentElement.classList.contains("hide-selection-when-blurred")) {
      this.listItemNode.classList.remove("force-white-icons");
    }
  }
  revealAndSelect(omitFocus, selectedByUser) {
    this.reveal(true);
    this.select(omitFocus, selectedByUser ?? false);
  }
  deselect() {
    const hadFocus = this.listItemNode.hasFocus();
    this.selected = false;
    this.listItemNode.classList.remove("selected");
    clearSelected(this.listItemNode);
    this.setFocusable(false);
    if (this.treeOutline?.selectedTreeElement === this) {
      this.treeOutline.selectedTreeElement = null;
      this.treeOutline.updateFocusable();
      if (hadFocus) {
        this.treeOutline.focus();
      }
    }
  }
  async populateIfNeeded() {
    if (this.treeOutline && this.expandable && !this.childrenInternal) {
      this.childrenInternal = [];
      await this.onpopulate();
    }
  }
  async onpopulate() {
  }
  onenter() {
    const canToggle = this.expanded ? this.collapsible : this.expandable;
    if (!canToggle) {
      return false;
    }
    void this.#setExpandedFromUser(!this.expanded, false);
    return true;
  }
  ondelete() {
    return false;
  }
  onspace() {
    return false;
  }
  onbind() {
  }
  onunbind() {
  }
  onattach() {
  }
  onexpand() {
  }
  oncollapse() {
  }
  ondblclick(_e) {
    return false;
  }
  onselect(_selectedByUser) {
    return false;
  }
  traverseNextTreeElement(skipUnrevealed, stayWithin, dontPopulate, info) {
    if (!dontPopulate) {
      void this.populateIfNeeded();
    }
    if (info) {
      info.depthChange = 0;
    }
    let element = skipUnrevealed ? this.revealed() ? this.firstChild() : null : this.firstChild();
    if (element && (!skipUnrevealed || skipUnrevealed && this.expanded)) {
      if (info) {
        info.depthChange = 1;
      }
      return element;
    }
    if (this === stayWithin) {
      return null;
    }
    element = skipUnrevealed ? this.revealed() ? this.nextSibling : null : this.nextSibling;
    if (element) {
      return element;
    }
    element = this;
    while (element && !element.root && !(skipUnrevealed ? element.revealed() ? element.nextSibling : null : element.nextSibling) && element.parent !== stayWithin) {
      if (info) {
        info.depthChange -= 1;
      }
      element = element.parent;
    }
    if (!element || element.root) {
      return null;
    }
    return skipUnrevealed ? element.revealed() ? element.nextSibling : null : element.nextSibling;
  }
  traversePreviousTreeElement(skipUnrevealed, dontPopulate) {
    let element = skipUnrevealed ? this.revealed() ? this.previousSibling : null : this.previousSibling;
    if (!dontPopulate && element) {
      void element.populateIfNeeded();
    }
    while (element && (skipUnrevealed ? element.revealed() && element.expanded ? element.lastChild() : null : element.lastChild())) {
      if (!dontPopulate) {
        void element.populateIfNeeded();
      }
      element = skipUnrevealed ? element.revealed() && element.expanded ? element.lastChild() : null : element.lastChild();
    }
    if (element) {
      return element;
    }
    if (!this.parent || this.parent.root) {
      return null;
    }
    return this.parent;
  }
  isEventWithinDisclosureTriangle(event) {
    const arrowToggleWidth = 10;
    const paddingLeftValue = window.getComputedStyle(this.listItemNode).paddingLeft;
    console.assert(paddingLeftValue.endsWith("px"));
    const computedLeftPadding = parseFloat(paddingLeftValue);
    const left = this.listItemNode.getBoundingClientRect().left + computedLeftPadding;
    return event.pageX >= left && event.pageX <= left + arrowToggleWidth && this.expandable;
  }
  setDisableSelectFocus(toggle6) {
    this.disableSelectFocus = toggle6;
  }
};
function hasBooleanAttribute(element, name) {
  return element.hasAttribute(name) && element.getAttribute(name) !== "false";
}
var TreeSearch = class _TreeSearch extends Common19.ObjectWrapper.ObjectWrapper {
  #matches = [];
  #currentMatchIndex = 0;
  #nodeMatchMap;
  #reset() {
    this.#matches = [];
    this.#nodeMatchMap = void 0;
    this.#currentMatchIndex = 0;
  }
  reset() {
    this.#reset();
    this.dispatchEventToListeners(_TreeSearch.Events.SEARCH_CHANGED);
  }
  currentMatch() {
    return this.#matches.at(this.#currentMatchIndex);
  }
  #getNodeMatchMap() {
    if (!this.#nodeMatchMap) {
      this.#nodeMatchMap = /* @__PURE__ */ new WeakMap();
      for (const match of this.#matches) {
        let entry = this.#nodeMatchMap.get(match.node);
        if (!entry) {
          entry = [];
          this.#nodeMatchMap.set(match.node, entry);
        }
        entry.push(match);
      }
    }
    return this.#nodeMatchMap;
  }
  getResults(node) {
    return this.#getNodeMatchMap().get(node) ?? [];
  }
  static highlight(ranges, selectedRange) {
    return Lit7.Directives.ref((element) => {
      if (!(element instanceof HTMLElement)) {
        return;
      }
      const configListItem = element.closest('li[role="treeitem"]');
      const titleElement = configListItem ? TreeViewTreeElement.get(configListItem)?.titleElement : void 0;
      if (configListItem && titleElement) {
        const targetElement = HTMLElementWithLightDOMTemplate.findCorrespondingElement(
          element,
          configListItem,
          titleElement
        );
        if (targetElement) {
          Highlighting.HighlightManager.HighlightManager.instance().set(targetElement, ranges, selectedRange);
        }
      }
    });
  }
  updateSearchableView(view) {
    view.updateSearchMatchesCount(this.#matches.length);
    view.updateCurrentMatchIndex(this.#currentMatchIndex);
  }
  next() {
    this.#currentMatchIndex = Platform27.NumberUtilities.mod(this.#currentMatchIndex + 1, this.#matches.length);
    this.dispatchEventToListeners(_TreeSearch.Events.SEARCH_CHANGED);
    return this.currentMatch();
  }
  prev() {
    this.#currentMatchIndex = Platform27.NumberUtilities.mod(this.#currentMatchIndex - 1, this.#matches.length);
    this.dispatchEventToListeners(_TreeSearch.Events.SEARCH_CHANGED);
    return this.currentMatch();
  }
  // This is a generator to sidestep stack overflow risks
  *#innerSearch(node, currentMatch, jumpBackwards, match) {
    const updateCurrentMatchIndex = (isPostOrder) => {
      if (currentMatch?.node === node && currentMatch.isPostOrderMatch === isPostOrder) {
        if (currentMatch.matchIndexInNode >= preOrderMatches.length) {
          this.#currentMatchIndex = jumpBackwards ? this.#matches.length - 1 : this.#matches.length;
        } else {
          this.#currentMatchIndex = this.#matches.length - preOrderMatches.length + currentMatch.matchIndexInNode;
        }
      }
    };
    const preOrderMatches = match(
      node,
      /* isPostOrder=*/
      false
    );
    this.#matches.push(...preOrderMatches);
    updateCurrentMatchIndex(
      /* isPostOrder=*/
      false
    );
    yield* preOrderMatches.values();
    for (const child of node.treeNodeChildren()) {
      yield* this.#innerSearch(child, currentMatch, jumpBackwards, match);
    }
    const postOrderMatches = match(
      node,
      /* isPostOrder=*/
      true
    );
    this.#matches.push(...postOrderMatches);
    updateCurrentMatchIndex(
      /* isPostOrder=*/
      true
    );
    yield* postOrderMatches.values();
  }
  search(node, jumpBackwards, match) {
    const currentMatch = this.currentMatch();
    this.#reset();
    for (const _ of this.#innerSearch(node, currentMatch, jumpBackwards, match)) {
    }
    this.#currentMatchIndex = Platform27.NumberUtilities.mod(this.#currentMatchIndex, this.#matches.length);
    this.dispatchEventToListeners(_TreeSearch.Events.SEARCH_CHANGED);
    return this.#matches.length;
  }
};
((TreeSearch2) => {
  let Events12;
  ((Events13) => {
    Events13["SEARCH_CHANGED"] = "SearchChanged";
  })(Events12 = TreeSearch2.Events || (TreeSearch2.Events = {}));
})(TreeSearch || (TreeSearch = {}));
var TreeViewTreeElement = class _TreeViewTreeElement extends TreeElement {
  static CLONED_ATTRIBUTES = SDK2.DOMModel.ARIA_ATTRIBUTES.union(/* @__PURE__ */ new Set(["jslog", "draggable", "style"]));
  #clonedAttributes = /* @__PURE__ */ new Set();
  #clonedClasses = /* @__PURE__ */ new Set();
  #previousOpenAttributeValue;
  #refreshScheduled = false;
  static #elementToTreeElement = /* @__PURE__ */ new WeakMap();
  configElement;
  constructor(treeOutline, configElement) {
    super(void 0, void 0, configElement.getAttribute("jslog-context") ?? void 0);
    this.configElement = configElement;
    _TreeViewTreeElement.#elementToTreeElement.set(configElement, this);
    this.refresh();
  }
  updateExpansionFromAttribute() {
    if (!this.isExpandable()) {
      this.#previousOpenAttributeValue = void 0;
      return;
    }
    const openAttr = this.configElement.getAttribute("open");
    if (openAttr === this.#previousOpenAttributeValue) {
      return;
    }
    this.#previousOpenAttributeValue = openAttr;
    if (openAttr !== null && openAttr !== "false") {
      this.expand();
    } else {
      this.collapse();
    }
  }
  refreshSoon() {
    if (this.#refreshScheduled) {
      return;
    }
    this.#refreshScheduled = true;
    queueMicrotask(() => {
      if (this.#refreshScheduled) {
        this.refresh();
      }
    });
  }
  flushPendingRefreshForTesting() {
    if (this.#refreshScheduled) {
      this.refresh();
    }
  }
  updateAttributes() {
    const expandable = Boolean(this.configElement.querySelector(':scope > ul[role="group"]'));
    this.setExpandable(expandable);
    this.#clonedAttributes.forEach((attr) => this.listItemElement.attributes.removeNamedItem(attr));
    this.#clonedClasses.forEach((className) => this.listItemElement.classList.remove(className));
    this.#clonedAttributes.clear();
    this.#clonedClasses.clear();
    for (let i = 0; i < this.configElement.attributes.length; ++i) {
      const attribute = this.configElement.attributes.item(i);
      if (attribute && attribute.name !== "role" && (_TreeViewTreeElement.CLONED_ATTRIBUTES.has(attribute.name) || attribute.name.startsWith("data-"))) {
        this.listItemElement.setAttribute(attribute.name, attribute.value);
        this.#clonedAttributes.add(attribute.name);
      }
    }
    for (const className of this.configElement.classList) {
      this.listItemElement.classList.add(className);
      this.#clonedClasses.add(className);
    }
    this.hidden = hasBooleanAttribute(this.configElement, "hidden");
    this.selectable = !this.configElement.hasAttribute("selectable") || hasBooleanAttribute(this.configElement, "selectable");
    this.setCollapsible(!this.configElement.hasAttribute("collapsible") || hasBooleanAttribute(this.configElement, "collapsible"));
    this.updateExpansionFromAttribute();
  }
  refresh() {
    this.#refreshScheduled = false;
    const hadFocus = this.listItemElement.hasFocus();
    this.titleElement.textContent = "";
    this.updateAttributes();
    const childUl = this.configElement.querySelector(':scope > ul[role="group"]');
    const templateElements = childUl ? [this.configElement, childUl] : [this.configElement];
    Lit7.CustomDirectives.InterceptBindingDirective.setEventListeners(templateElements, this.listItemElement);
    for (const child of this.configElement.childNodes) {
      if (child instanceof HTMLUListElement && child.role === "group") {
        continue;
      }
      this.titleElement.appendChild(HTMLElementWithLightDOMTemplate.cloneNode(child));
    }
    this.hidden = hasBooleanAttribute(this.configElement, "hidden");
    this.toggleOnClick = hasBooleanAttribute(this.configElement, "toggle-on-click");
    this.updateExpansionFromAttribute();
    Highlighting.HighlightManager.HighlightManager.instance().apply(this.titleElement);
    if (hadFocus && this.selected) {
      this.listItemElement.focus();
    }
  }
  static get(configElement) {
    return configElement && _TreeViewTreeElement.#elementToTreeElement.get(configElement);
  }
  onselect(selectedByUser) {
    this.listItemElement.dispatchEvent(new TreeViewElement.SelectEvent({ selectedByUser: Boolean(selectedByUser) }));
    return super.onselect(selectedByUser);
  }
  async expandRecursively(maxDepth) {
    await super.expandRecursively(maxDepth);
    this.listItemElement.dispatchEvent(new TreeViewElement.ExpandEvent({ expanded: true, recursively: true }));
  }
  onenter() {
    const enterEvent = new TreeViewElement.EnterEvent();
    const shouldExpand = this.listItemElement.dispatchEvent(enterEvent);
    if (!shouldExpand) {
      return false;
    }
    return super.onenter();
  }
  removeFromTree() {
    removeNode(
      this,
      Boolean(this.parent && this.parent.configElement?.querySelector(':scope > ul[role="group"]'))
    );
    _TreeViewTreeElement.#elementToTreeElement.delete(this.configElement);
  }
};
function getTreeNodes(nodeList) {
  return nodeList.values().flatMap((node) => {
    if (node instanceof HTMLLIElement && node.role === "treeitem") {
      return [
        node,
        ...node.querySelectorAll('ul[role="group"] li[role="treeitem"]')
      ];
    }
    if (node instanceof HTMLElement) {
      return node.querySelectorAll('li[role="treeitem"]');
    }
    return [];
  }).toArray();
}
function getStyleElements(nodes) {
  return [...nodes].flatMap((node) => {
    if (node instanceof HTMLStyleElement) {
      return [node];
    }
    if (node instanceof HTMLElement) {
      return [...node.querySelectorAll("style")];
    }
    return [];
  });
}
function removeNode(node, preserveParentExpandable = false) {
  const parent = node.parent;
  if (parent) {
    parent.removeChild(node);
    if (!preserveParentExpandable) {
      parent.setExpandable(parent.children().length > 0);
    }
  }
}
var TreeViewElement = class _TreeViewElement extends HTMLElementWithLightDOMTemplate {
  static observedAttributes = ["navigation-variant", "hide-overflow", "dense", "show-selection-on-keyboard-focus", "disclosure-class"];
  #treeOutline = new TreeOutlineInShadow(void 0, this, true);
  #syncedTreeClasses = /* @__PURE__ */ new Set();
  #treeNodesWithTitleChildMutations = /* @__PURE__ */ new Set();
  constructor() {
    super();
    this.#treeOutline.contentElement.removeAttribute("jslog");
    if (!this.hasAttribute("jslog")) {
      this.setAttribute("jslog", `${VisualLogging25.tree()}`);
    }
    if (this.hasAttribute("disclosure-class")) {
      this.#treeOutline.setDisclosureClass(this.getAttribute("disclosure-class") ?? "");
    }
    this.addEventListener("focusin", (event) => {
      const actualTarget = event.composedPath()[0];
      if (actualTarget === this.#treeOutline.contentElement && !this.#treeOutline.selectedTreeElement && this.#treeOutline.firstChild()) {
        this.#treeOutline.firstChild()?.select(
          /* omitFocus */
          true,
          /* selectedByUser */
          false
        );
      }
    });
    this.#treeOutline.addEventListener("ElementExpanded" /* ElementExpanded */, (event) => {
      if (event.data instanceof TreeViewTreeElement) {
        event.data.listItemElement.dispatchEvent(new _TreeViewElement.ExpandEvent({ expanded: true }));
      }
    });
    this.#treeOutline.addEventListener("ElementCollapsed" /* ElementCollapsed */, (event) => {
      if (event.data instanceof TreeViewTreeElement) {
        event.data.listItemElement.dispatchEvent(new _TreeViewElement.ExpandEvent({ expanded: false }));
      }
    });
    this.addNodes(getTreeNodes([this]));
  }
  getInternalTreeOutlineForTest() {
    return this.#treeOutline;
  }
  flushPendingUpdatesForTesting() {
    this.flushPendingMutationsForTesting();
    const stack = [...this.#treeOutline.rootElement().children()];
    while (stack.length > 0) {
      const item8 = stack.pop();
      if (!item8) {
        continue;
      }
      if (item8 instanceof TreeViewTreeElement) {
        item8.flushPendingRefreshForTesting();
      }
      if (item8.children()) {
        stack.push(...item8.children());
      }
    }
    for (const widgetEl of this.#treeOutline.shadowRoot.querySelectorAll("devtools-widget")) {
      void Widget.get(widgetEl)?.performUpdate();
    }
  }
  focus() {
    if (!this.#treeOutline.selectedTreeElement && this.#treeOutline.firstChild()) {
      this.#treeOutline.firstChild()?.select(
        /* omitFocus */
        true,
        /* selectedByUser */
        false
      );
    } else {
      this.#treeOutline.focus();
    }
  }
  #getParentTreeElement(element) {
    const subtreeRoot = element.parentElement;
    if (!(subtreeRoot instanceof HTMLUListElement)) {
      return null;
    }
    if (subtreeRoot.role === "tree") {
      return {
        treeElement: this.#treeOutline.rootElement(),
        expanded: false,
        classes: subtreeRoot.classList,
        attributes: subtreeRoot.attributes
      };
    }
    if (subtreeRoot.role !== "group" || !subtreeRoot.parentElement) {
      return null;
    }
    const treeElement = TreeViewTreeElement.get(subtreeRoot.parentElement);
    const expanded = treeElement ? treeElement.expanded : hasBooleanAttribute(subtreeRoot.parentElement, "open");
    return treeElement ? { expanded, treeElement, classes: subtreeRoot.classList, attributes: subtreeRoot.attributes } : null;
  }
  onChange(mutationList) {
    this.#treeNodesWithTitleChildMutations.clear();
    for (const mutation of mutationList) {
      if (mutation.type !== "childList" || !(mutation.target instanceof HTMLLIElement) || mutation.target.role !== "treeitem") {
        continue;
      }
      const hasNonGroupChild = [...mutation.addedNodes, ...mutation.removedNodes].some(
        (node) => !(node instanceof HTMLUListElement && node.role === "group") && node.nodeType !== Node.COMMENT_NODE
      );
      if (hasNonGroupChild) {
        this.#treeNodesWithTitleChildMutations.add(mutation.target);
      }
    }
  }
  updateNode(node, attributeName) {
    if (node instanceof HTMLUListElement && node.role === "tree") {
      if (attributeName === null || attributeName === "class") {
        for (const cls of this.#syncedTreeClasses) {
          if (!node.classList.contains(cls)) {
            this.#treeOutline.contentElement.classList.remove(cls);
          }
        }
        this.#syncedTreeClasses.clear();
        for (const cls of node.classList) {
          if (cls) {
            this.#syncedTreeClasses.add(cls);
            this.#treeOutline.contentElement.classList.add(cls);
          }
        }
        this.#treeOutline.contentElement.classList.add("tree-outline");
      }
      return;
    }
    let current = node;
    while (current?.parentNode && !(current instanceof HTMLElement)) {
      current = current.parentNode;
    }
    if (current instanceof HTMLUListElement && current.role === "group") {
      return;
    }
    const treeNode = current instanceof HTMLElement ? current.closest('li[role="treeitem"]') : null;
    if (!treeNode) {
      return;
    }
    const treeElement = TreeViewTreeElement.get(treeNode);
    if (!treeElement) {
      return;
    }
    if (node === treeNode) {
      treeElement.updateAttributes();
      if (attributeName === "selected" && hasBooleanAttribute(treeNode, "selected")) {
        treeElement.revealAndSelect(!this.hasFocus());
      }
      if (attributeName === "toggle-on-click") {
        treeElement.toggleOnClick = hasBooleanAttribute(treeNode, "toggle-on-click");
      }
      if (attributeName === null && this.#treeNodesWithTitleChildMutations.has(treeNode)) {
        treeElement.refreshSoon();
      }
      return;
    }
    treeElement.refreshSoon();
  }
  addNodes(nodes) {
    for (const node of getTreeNodes(nodes)) {
      if (TreeViewTreeElement.get(node)) {
        continue;
      }
      const parent = this.#getParentTreeElement(node);
      if (!parent) {
        continue;
      }
      if (parent.treeElement.childCount() === 0) {
        parent.treeElement.childrenListElement.classList.add(...parent.classes.values());
        for (const attr of parent.attributes || []) {
          if (attr.name !== "role" && attr.name !== "class") {
            parent.treeElement.childrenListElement.setAttribute(attr.name, attr.value);
          }
        }
      }
      let nextElement = null;
      for (let e = node.nextElementSibling; e; e = e.nextElementSibling) {
        const nextTreeEl = TreeViewTreeElement.get(e);
        if (nextTreeEl) {
          nextElement = nextTreeEl;
          break;
        }
      }
      const index = nextElement ? parent.treeElement.indexOfChild(nextElement) : parent.treeElement.children().length;
      const treeElement = new TreeViewTreeElement(this.#treeOutline, node);
      const expandable = Boolean(node.querySelector(':scope > ul[role="group"]'));
      treeElement.setExpandable(expandable);
      treeElement.updateExpansionFromAttribute();
      parent.treeElement.insertChild(treeElement, index);
      if (parent.treeElement instanceof TreeViewTreeElement) {
        parent.treeElement.updateExpansionFromAttribute();
      }
      if (hasBooleanAttribute(node, "selected")) {
        treeElement.revealAndSelect(!this.hasFocus());
      }
      HTMLElementWithLightDOMTemplate.registerClone(node, treeElement.listItemElement);
      if (parent.expanded) {
        parent.treeElement.expand();
      }
    }
    for (const element of new Set(getStyleElements(nodes))) {
      this.#treeOutline.shadowRoot.appendChild(element.cloneNode(true));
    }
  }
  removeNodes(nodes) {
    const nodesWithSelection = [];
    for (const node of getTreeNodes(nodes)) {
      const treeElement = TreeViewTreeElement.get(node);
      if (treeElement && this.#treeOutline.selectedTreeElement?.hasAncestorOrSelf(treeElement)) {
        nodesWithSelection.push(node);
      } else {
        treeElement?.removeFromTree();
      }
    }
    for (const node of nodesWithSelection) {
      TreeViewTreeElement.get(node)?.removeFromTree();
    }
  }
  set hideOverflow(hide) {
    this.toggleAttribute("hide-overflow", hide);
  }
  get hideOverflow() {
    return hasBooleanAttribute(this, "hide-overflow");
  }
  set navgiationVariant(navigationVariant) {
    this.toggleAttribute("navigation-variant", navigationVariant);
  }
  get navigationVariant() {
    return hasBooleanAttribute(this, "navigation-variant");
  }
  set dense(dense) {
    this.toggleAttribute("dense", dense);
  }
  get dense() {
    return hasBooleanAttribute(this, "dense");
  }
  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) {
      return;
    }
    const booleanValueIsTrue = newValue !== null && newValue !== "false";
    switch (name) {
      case "navigation-variant":
        this.#treeOutline.setVariant(booleanValueIsTrue ? "NavigationTree" /* NAVIGATION_TREE */ : "Other" /* OTHER */);
        break;
      case "hide-overflow":
        this.#treeOutline.setHideOverflow(booleanValueIsTrue);
        break;
      case "dense":
        this.#treeOutline.setDense(booleanValueIsTrue);
        break;
      case "show-selection-on-keyboard-focus":
        this.#treeOutline.setShowSelectionOnKeyboardFocus(booleanValueIsTrue);
        break;
      case "disclosure-class":
        this.#treeOutline.setDisclosureClass(newValue ?? "");
        break;
    }
  }
};
((TreeViewElement2) => {
  class SelectEvent extends CustomEvent {
    constructor(detail) {
      super("select", { detail });
    }
  }
  TreeViewElement2.SelectEvent = SelectEvent;
  class ExpandEvent extends CustomEvent {
    constructor(detail) {
      super("expand", { detail });
    }
  }
  TreeViewElement2.ExpandEvent = ExpandEvent;
  class EnterEvent extends CustomEvent {
    constructor() {
      super("enter", { bubbles: true, cancelable: true, composed: true });
    }
  }
  TreeViewElement2.EnterEvent = EnterEvent;
})(TreeViewElement || (TreeViewElement = {}));
var IfExpandedDirective = class extends Lit7.Directive.Directive {
  #partInfo;
  constructor(partInfo) {
    if (partInfo.type !== Lit7.Directive.PartType.CHILD) {
      throw new Error("ifExpanded directive must be used in a child node");
    }
    super(partInfo);
    this.#partInfo = partInfo;
  }
  render(content) {
    if (!this.#isInExpandedRow(this.#partInfo.startNode)) {
      return Lit7.nothing;
    }
    if (typeof content === "function") {
      return content();
    }
    return content;
  }
  #isInExpandedRow(element) {
    if (!element) {
      return false;
    }
    if (!(element instanceof HTMLElement)) {
      element = element.parentNode;
    }
    if (!(element instanceof HTMLElement)) {
      return false;
    }
    element = element.closest('li[role="treeitem"]') ?? void 0;
    if (!(element instanceof HTMLLIElement)) {
      return false;
    }
    if (hasBooleanAttribute(element, "open")) {
      return true;
    }
    const node = TreeViewTreeElement.get(element);
    if (!node) {
      return false;
    }
    return node.expanded;
  }
};
var ifExpanded = Lit7.Directive.directive(IfExpandedDirective);
customElements.define("devtools-tree", TreeViewElement);
function loggingParentProvider(e) {
  const treeElement = TreeElement.getTreeElementBylistItemNode(e);
  const parentElement = treeElement?.parent?.listItemElement;
  return parentElement?.isConnected && parentElement || treeElement?.treeOutline?.contentElement;
}
VisualLogging25.registerParentProvider("parentTreeItem", loggingParentProvider);
export {
  ARIAUtils_exports as ARIAUtils,
  ActionRegistration_exports as ActionRegistration,
  ActionRegistry_exports as ActionRegistry,
  App_exports as App,
  AppProvider_exports as AppProvider,
  Context_exports as Context,
  ContextFlavorListener_exports as ContextFlavorListener,
  ContextMenu_exports as ContextMenu,
  DOMUtilities_exports as DOMUtilities,
  Dialog_exports as Dialog,
  DockController_exports as DockController,
  DropTarget_exports as DropTarget,
  EmptyWidget_exports as EmptyWidget,
  FilterBar_exports as FilterBar,
  FilterSuggestionBuilder_exports as FilterSuggestionBuilder,
  ForwardedInputEventHandler_exports as ForwardedInputEventHandler,
  GlassPane_exports as GlassPane,
  Infobar_exports as Infobar,
  InplaceEditor_exports as InplaceEditor,
  InspectorDrawerView_exports as InspectorDrawerView,
  InspectorView_exports as InspectorView,
  KeyboardShortcut_exports as KeyboardShortcut,
  LinkContextMenuProvider_exports as LinkContextMenuProvider,
  ListControl_exports as ListControl,
  ListModel_exports as ListModel,
  ListWidget_exports as ListWidget,
  Panel_exports as Panel,
  PlusButton_exports as PlusButton,
  PopoverHelper_exports as PopoverHelper,
  ProgressIndicator_exports as ProgressIndicator,
  RemoteDebuggingTerminatedScreen_exports as RemoteDebuggingTerminatedScreen,
  ReportView_exports as ReportView,
  ResizerWidget_exports as ResizerWidget,
  RootView_exports as RootView,
  SearchableView_exports as SearchableView,
  ShortcutRegistry_exports as ShortcutRegistry,
  SoftContextMenu_exports as SoftContextMenu,
  SoftDropDown_exports as SoftDropDown,
  SplitWidget_exports as SplitWidget,
  StackPane_exports as StackPane,
  StackedPane_exports as StackedPane,
  StatusBar_exports as StatusBar,
  SuggestBox_exports as SuggestBox,
  TabbedPane_exports as TabbedPane,
  TargetCrashedScreen_exports as TargetCrashedScreen,
  TextPrompt_exports as TextPrompt,
  Toolbar_exports as Toolbar,
  Tooltip_exports as Tooltip,
  Treeoutline_exports as TreeOutline,
  UIUserMetrics_exports as UIUserMetrics,
  UIUtils_exports as UIUtils,
  UniverseRequestEvent_exports as UniverseRequestEvent,
  View_exports as View,
  ViewManager_exports as ViewManager,
  Widget_exports as Widget,
  ZoomManager_exports as ZoomManager,
  inspectorCommon_css_default as inspectorCommonStyles
};
//# sourceMappingURL=legacy.js.map
