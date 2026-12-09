// Copyright 2018 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import type * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as EmulationModel from '../../models/emulation/emulation.js';
import * as LighthouseModel from '../../models/lighthouse/lighthouse.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as SettingsUI from '../../ui/settings/settings.js';
import * as Emulation from '../emulation/emulation.js';

import type {LighthouseRun as LighthouseRunType, ProtocolService} from './LighthouseProtocolService.js';

const UIStrings = {
  /**
   * @description Explanation for user that Lighthouse can only audit HTTP/HTTPS pages.
   */
  canOnlyAuditHttphttpsPages: 'Can only audit pages on HTTP or HTTPS. Navigate to a different page.',
  /**
   * @description Text when stored data in one location may affect Lighthouse run.
   * @example {IndexedDB} PH1
   */
  thereMayBeStoredDataAffectingSingular:
      'There may be stored data affecting loading performance in this location: {PH1}. Audit this page in an incognito window to stop those resources from affecting your scores.',
  /**
   * @description Text when stored data in multiple locations may affect Lighthouse run.
   * @example {IndexedDB} PH1
   */
  thereMayBeStoredDataAffectingLoadingPlural:
      'There may be stored data affecting loading performance in these locations: {PH1}. Audit this page in an incognito window to stop those resources from affecting your scores.',
  /**
   * @description Help text in the Lighthouse panel.
   */
  multipleTabsAreBeingControlledBy:
      'Multiple tabs are being controlled by the same `service worker`. Close your other tabs on the same origin to audit this page.',
  /**
   * @description Help text in the Lighthouse panel.
   */
  atLeastOneCategoryMustBeSelected: 'At least one category must be selected',
  /**
   * @description Text in sidebar of the Application panel.
   */
  localStorage: 'Local storage',
  /**
   * @description Text in sidebar of the Application panel.
   */
  indexeddb: 'IndexedDB',
  /**
   * @description Text of checkbox to include running the performance audits in Lighthouse.
   */
  performance: 'Performance',
  /**
   * @description Tooltip text of checkbox to include running the performance audits in Lighthouse.
   */
  howLongDoesThisAppTakeToShow: 'How long does this app take to show content and become usable',
  /**
   * @description Text of checkbox to include running the Best Practices audits in Lighthouse.
   */
  bestPractices: 'Best practices',
  /**
   * @description Tooltip text of checkbox to include running the Best Practices audits in Lighthouse.
   */
  doesThisPageFollowBestPractices: 'Does this page follow best practices for modern web development',
  /**
   * @description Text of checkbox to include running the Accessibility audits in Lighthouse.
   */
  accessibility: 'Accessibility',
  /**
   * @description Tooltip text of checkbox to include running the Accessibility audits in Lighthouse.
   */
  isThisPageUsableByPeopleWith: 'Is this page usable by people with disabilities or impairments',
  /**
   * @description Text of checkbox to include running the Search Engine Optimization audits in Lighthouse.
   */
  seo: 'SEO',
  /**
   * @description Tooltip text of checkbox to include running the Search Engine Optimization audits in Lighthouse.
   */
  isThisPageOptimizedForSearch: 'Is this page optimized for search engine results ranking',
  /**
   * @description Text of checkbox to include running the Agentic Browsing audits in Lighthouse.
   */
  agenticBrowsing: 'Agentic browsing',
  /**
   * @description Tooltip text of checkbox to include running the Agentic Browsing audits in Lighthouse.
   */
  agenticBrowsingDescription:
      'These checks ensure high-quality, browsable websites for AI agents and validate the correctness of WebMCP integrations. This category is still under development and subject to change.',
  /**
   * @description ARIA label for a radio button input to emulate mobile device behavior when running audits in Lighthouse.
   */
  applyMobileEmulation: 'Apply mobile emulation',
  /**
   * @description Tooltip text of checkbox to emulate mobile device behavior when running audits in Lighthouse.
   */
  applyMobileEmulationDuring: 'Apply mobile emulation during auditing',
  /**
   * @description Tooltip text of checkbox to emulate desktop device behavior when running audits in Lighthouse.
   */
  applyDesktopEmulationDuring: 'Apply desktop emulation during auditing',
  /**
   * @description ARIA label for a radio button input to select the Lighthouse mode.
   */
  lighthouseMode: 'Lighthouse mode',
  /**
   * @description Tooltip text of a radio button to select the Lighthouse mode. "Navigation" is a Lighthouse mode that audits a page navigation. "Timespan" is a Lighthouse mode that audits user interactions over a period of time. "Snapshot" is a Lighthouse mode that audits the current page state.
   */
  runLighthouseInMode: 'Run Lighthouse in navigation, timespan, or snapshot mode',
  /**
   * @description Label of a radio option for a Lighthouse mode that audits a page navigation. This should be marked as the default radio option.
   */
  navigation: 'Navigation (default)',
  /**
   * @description Tooltip description of a radio option for a Lighthouse mode that audits a page navigation.
   */
  navigationTooltip: 'Navigation mode analyzes a page load, exactly like the original Lighthouse reports',
  /**
   * @description Label of a radio option for a Lighthouse mode that audits user interactions over a period of time.
   */
  timespan: 'Timespan',
  /**
   * @description Tooltip description of a radio option for a Lighthouse mode that audits user interactions over a period of time.
   */
  timespanTooltip: 'Timespan mode analyzes an arbitrary period of time, typically containing user interactions',
  /**
   * @description Label of a radio option for a Lighthouse mode that audits the current page state.
   */
  snapshot: 'Snapshot',
  /**
   * @description Tooltip description of a radio option for a Lighthouse mode that audits the current page state.
   */
  snapshotTooltip: 'Snapshot mode analyzes the page in a particular state, typically after user interactions',
  /**
   * @description Text for the mobile platform, as opposed to desktop.
   */
  mobile: 'Mobile',
  /**
   * @description Text for the desktop platform, as opposed to mobile.
   */
  desktop: 'Desktop',
  /**
   * @description Text for an option to select a throttling method.
   */
  throttlingMethod: 'Throttling method',
  /**
   * @description Text for an option in a dropdown to use simulated throttling. This is the default setting.
   */
  simulatedThrottling: 'Simulated throttling (default)',
  /**
   * @description Text for an option in a dropdown to use DevTools throttling. This option should only be used by advanced users.
   */
  devtoolsThrottling: 'DevTools throttling (advanced)',
  /**
   * @description Tooltip text that appears when hovering over the 'Throttling method' dropdown in the settings toolbar of the Lighthouse panel.
   */
  simulateASlowerPageLoadBasedOn:
      'Simulated throttling models a slower network and CPU from an unthrottled load. DevTools throttling slows down network and CPU in real time using Lighthouse presets (ignoring Network and Performance panel settings).',
  /**
   * @description Text of checkbox to reset storage features prior to running audits in Lighthouse.
   */
  clearStorage: 'Clear storage',
  /**
   * @description Tooltip text of checkbox to reset storage features prior to running audits in
   * Lighthouse. Resetting the storage clears/empties it to a neutral state.
   */
  resetStorageLocalstorage:
      'Reset storage (`cache`, `service workers`, etc) before auditing (Good for performance & `PWA` testing)',
  /**
   * @description Text of checkbox to enable JavaScript sampling while running audits in Lighthouse.
   */
  enableSampling: 'Enable JS sampling',
  /**
   * @description Tooltip text of checkbox to enable JavaScript sampling while running audits in Lighthouse.
   */
  enableJavaScriptSampling:
      'Enable JavaScript sampling during the Lighthouse run. This will provide more execution details in the Performance panel when you view the trace, but has higher CPU overhead and may impact the performance of the page.',
  /**
   * @description Explanation for user that Lighthouse can only audit when JavaScript is enabled.
   */
  javaScriptDisabled:
      'JavaScript is disabled. You need to enable JavaScript to audit this page. Open the command menu and run the Enable JavaScript command to enable JavaScript.',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/lighthouse/LighthouseController.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const i18nLazyString = i18n.i18n.getLazilyComputedLocalizedString.bind(undefined, str_);

/**
 * Queries the browser process (`Page.getNavigationHistory`) for the current
 * top-level URL. Never falls back to renderer-controlled `inspectedURL()`.
 */
async function evaluateBrowserAuthoritativeURL(): Promise<Platform.DevToolsPath.UrlString|null> {
  const mainTarget = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
  const resourceTreeModel = mainTarget?.model(SDK.ResourceTreeModel.ResourceTreeModel);
  if (!resourceTreeModel) {
    return null;
  }

  const navHistory = await resourceTreeModel.navigationHistory();
  if (!navHistory || !Array.isArray(navHistory.entries) || navHistory.currentIndex < 0 ||
      navHistory.currentIndex >= navHistory.entries.length) {
    return null;
  }

  const navigationEntry = navHistory.entries[navHistory.currentIndex];
  if (!navigationEntry?.url) {
    return null;
  }
  return navigationEntry.url as Platform.DevToolsPath.UrlString;
}

/**
 * Resolves the browser-authoritative security origin for the primary page target.
 *
 * Combines `Page.getNavigationHistory` (browser-process `NavigationController`)
 * with (for non-`file://` URLs) main-frame opaque-origin checks and browser-process
 * `Storage.getStorageKey` verification so CSP-sandboxed opaque documents cannot
 * inherit their URL's tuple origin. Never falls back to renderer-controlled
 * `inspectedURL()`.
 */
async function evaluateBrowserAuthoritativeOrigin(
    auditedURL?: Platform.DevToolsPath.UrlString|null,
    ): Promise<SDK.SecurityOrigin.SecurityOrigin> {
  // TODO(alexrudenko): Simplify this once frame origins reported over CDP are
  // browser-authoritative; the Page.getNavigationHistory and
  // Storage.getStorageKey round trips will then be unnecessary.
  const url = auditedURL === undefined ? await evaluateBrowserAuthoritativeURL() : auditedURL;
  if (!url) {
    return SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
  }
  const urlOrigin = SDK.SecurityOrigin.SecurityOrigin.create(url);
  if (urlOrigin.isOpaque()) {
    return SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
  }

  const mainTarget = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
  const mainFrame = mainTarget?.model(SDK.ResourceTreeModel.ResourceTreeModel)?.mainFrame;
  if (!mainTarget || !mainFrame) {
    return SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
  }
  if (!urlOrigin.isFile()) {
    if (mainFrame.securityOrigin().isOpaque()) {
      return SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
    }
    const storageKeyResponse = await mainTarget.storageAgent().invoke_getStorageKey({frameId: mainFrame.id});
    if (storageKeyResponse.getError() || !storageKeyResponse.storageKey) {
      return SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
    }
    const storageKeyOrigin = SDK.SecurityOrigin.SecurityOrigin.create(
        SDK.StorageKeyManager.parseStorageKey(storageKeyResponse.storageKey).origin);
    if (storageKeyOrigin.isOpaque() || !storageKeyOrigin.isSameOriginWith(urlOrigin)) {
      return SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
    }
  }

  return urlOrigin;
}

class LighthouseRun {
  readonly controller: LighthouseController;
  readonly inspectedURL: Platform.DevToolsPath.UrlString;
  readonly auditedStartOrigin: SDK.SecurityOrigin.SecurityOrigin;
  readonly categoryIDs: string[];
  readonly flags: {
    formFactor: (string|undefined),
    mode: string,
  };
  readonly isAIControlled: boolean;
  #emulationStateBefore?: {
    emulation: {
      type: EmulationModel.DeviceModeModel.Type,
      enabled: boolean,

      toolbarControlsEnabled: boolean,
      scale: number,
      device: EmulationModel.EmulatedDevices.EmulatedDevice|null,
      mode: EmulationModel.EmulatedDevices.Mode|null,
    },
    network: {conditions: SDK.NetworkManager.Conditions},
    cpuThrottlingRate: number,
  };
  readonly #protocolService: ProtocolService;
  #isRunning: boolean;
  #cancelPromise: Promise<void>|null = null;

  constructor(controller: LighthouseController, protocolService: ProtocolService,
              inspectedURL: Platform.DevToolsPath.UrlString, auditedStartOrigin: SDK.SecurityOrigin.SecurityOrigin,
              categoryIDs: string[], flags: {formFactor: (string|undefined), mode: string}, isAIControlled: boolean) {
    this.controller = controller;
    this.#protocolService = protocolService;
    this.inspectedURL = inspectedURL;
    this.auditedStartOrigin = auditedStartOrigin;
    this.categoryIDs = categoryIDs;
    this.flags = flags;
    this.isAIControlled = isAIControlled;
    this.#isRunning = false;
  }

  isRunning(): boolean {
    return this.#isRunning;
  }

  async start(): Promise<void> {
    this.#isRunning = true;
    try {
      await this.#setupEmulationAndProtocolConnection();
      if (this.flags.mode === 'timespan') {
        await this.#protocolService.startTimespan(
            {inspectedURL: this.inspectedURL, categoryIDs: this.categoryIDs, flags: this.flags});
      }
    } catch (err) {
      await this.cancel();
      throw err;
    }
  }

  async collect(): Promise<LighthouseModel.ReporterTypes.RunnerResult> {
    try {
      const lighthouseResponse = await this.#protocolService.collectLighthouseResults(
          {inspectedURL: this.inspectedURL, categoryIDs: this.categoryIDs, flags: this.flags});
      if (!lighthouseResponse) {
        throw new Error('No Lighthouse response');
      }

      if (lighthouseResponse.fatal) {
        const error = new Error(lighthouseResponse.message);
        error.stack = lighthouseResponse.stack;
        throw error;
      }

      const endOrigin = await evaluateBrowserAuthoritativeOrigin();
      const verifiedOrigin =
          !this.auditedStartOrigin.isOpaque() && this.auditedStartOrigin.isSameOriginWith(endOrigin) ?
          this.auditedStartOrigin :
          SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
      if (lighthouseResponse.lhr) {
        LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance().registerReportOrigin(lighthouseResponse.lhr,
                                                                                                verifiedOrigin);
      }

      return lighthouseResponse;
    } finally {
      await this.cancel();
    }
  }

  async cancel(): Promise<void> {
    if (!this.#cancelPromise) {
      this.#isRunning = false;
      this.#cancelPromise = this.#restoreEmulationAndProtocolConnection();
    }

    return await this.#cancelPromise;
  }

  /**
   * We set the device emulation on the DevTools-side for two reasons:
   * 1. To workaround some odd device metrics emulation bugs like occuluding viewports
   */
  async #setupEmulationAndProtocolConnection(): Promise<void> {
    const emulationModel = EmulationModel.DeviceModeModel.DeviceModeModel.instance();
    const cpuThrottlingManager = SDK.CPUThrottlingManager.CPUThrottlingManager.instance();
    this.#emulationStateBefore = {
      emulation: {
        type: emulationModel.type(),
        enabled: emulationModel.enabledSetting().get(),
        toolbarControlsEnabled: emulationModel.toolbarControlsEnabledSetting().get(),
        scale: emulationModel.scaleSetting().get(),
        device: emulationModel.device(),
        mode: emulationModel.mode(),
      },
      network: {conditions: SDK.NetworkManager.MultitargetNetworkManager.instance().networkConditions()},
      cpuThrottlingRate: cpuThrottlingManager.cpuThrottlingRate(),
    };

    emulationModel.toolbarControlsEnabledSetting().set(false);
    if ('formFactor' in this.flags && this.flags.formFactor === 'desktop') {
      emulationModel.enabledSetting().set(false);
      emulationModel.emulate(EmulationModel.DeviceModeModel.Type.None, null, null);
    } else if (this.flags.formFactor === 'mobile') {
      emulationModel.enabledSetting().set(true);

      // The emulation model is currently coupled to the UI.
      // We must wait for the device mode view to render so that it can
      // initialize the model with the available spatial constraints.
      await UI.Widget.Widget.allUpdatesComplete;

      for (const device of EmulationModel.EmulatedDevices.EmulatedDevicesList.instance().standard()) {
        if (device.title === 'Moto G Power') {
          emulationModel.emulate(EmulationModel.DeviceModeModel.Type.Device, device, device.modes[0], 1);
        }
      }
    }

    // Reset DevTools CPU throttling so Lighthouse's simulated mode collects an unthrottled baseline instead of double-throttling.
    cpuThrottlingManager.setCPUThrottlingRate(1);
    await this.#protocolService.attach(this.inspectedURL);
  }

  async #restoreEmulationAndProtocolConnection(): Promise<void> {
    await this.#protocolService.detach();

    if (this.#emulationStateBefore) {
      const emulationModel = EmulationModel.DeviceModeModel.DeviceModeModel.instance();

      // Detaching a session after overriding device metrics will prevent other sessions from overriding device metrics in the future.
      // A workaround is to call "Emulation.clearDeviceMetricOverride" which is the result of the next line.
      // https://bugs.chromium.org/p/chromium/issues/detail?id=1337089
      emulationModel.emulate(EmulationModel.DeviceModeModel.Type.None, null, null);

      const {type, enabled, toolbarControlsEnabled, scale, device, mode} = this.#emulationStateBefore.emulation;
      emulationModel.enabledSetting().set(enabled);

      emulationModel.toolbarControlsEnabledSetting().set(toolbarControlsEnabled);

      // `emulate` will ignore the `scale` parameter for responsive emulation.
      // In this case we can just set it here.
      if (type === EmulationModel.DeviceModeModel.Type.Responsive) {
        emulationModel.scaleSetting().set(scale);
      }

      emulationModel.emulate(type, device, mode, scale);

      SDK.NetworkManager.MultitargetNetworkManager.instance().setNetworkConditions(
          this.#emulationStateBefore.network.conditions);
      SDK.CPUThrottlingManager.CPUThrottlingManager.instance().setCPUThrottlingRate(
          this.#emulationStateBefore.cpuThrottlingRate);
      this.#emulationStateBefore = undefined;
    }

    Emulation.InspectedPagePlaceholder.InspectedPagePlaceholder.instance().update(true);

    const mainTarget = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
    if (!mainTarget) {
      return;
    }
    const resourceTreeModel = mainTarget.model(SDK.ResourceTreeModel.ResourceTreeModel);
    if (!resourceTreeModel) {
      return;
    }

    // Reload to reset page state after a navigation.
    // We want to retain page state for timespan and snapshot modes.
    const mode = this.flags.mode;
    if (mode === 'navigation') {
      const inspectedURL = await this.controller.getInspectedURL();
      await resourceTreeModel.navigate(inspectedURL);
    }
  }
}

export class LighthouseController extends Common.ObjectWrapper.ObjectWrapper<EventTypes> implements
    SDK.TargetManager.SDKModelObserver<SDK.ServiceWorkerManager.ServiceWorkerManager> {
  readonly #protocolService: ProtocolService;
  #manager?: SDK.ServiceWorkerManager.ServiceWorkerManager|null;
  #serviceWorkerListeners?: Common.EventTarget.EventDescriptor[];
  #inspectedURL?: Platform.DevToolsPath.UrlString;
  #currentLighthouseRun?: LighthouseRun;
  #lastAction: Promise<void>|null = null;

  constructor(protocolService: ProtocolService) {
    super();

    this.#protocolService = protocolService;
    protocolService.registerStatusCallback(
        message => this.dispatchEventToListeners(Events.AuditProgressChanged, {message}));

    for (const preset of getPresets()) {
      preset.setting.addChangeListener(this.recomputePageAuditability.bind(this));
    }

    for (const runtimeSetting of getRuntimeSettings()) {
      runtimeSetting.setting.addChangeListener(this.recomputePageAuditability.bind(this));
    }

    const javaScriptDisabledSetting =
        Common.Settings.Settings.instance().resolve(SDK.SDKSettings.javaScriptDisabledSettingDescriptor);
    javaScriptDisabledSetting.addChangeListener(this.recomputePageAuditability.bind(this));

    SDK.TargetManager.TargetManager.instance().observeModels(SDK.ServiceWorkerManager.ServiceWorkerManager, this);
    SDK.TargetManager.TargetManager.instance().addEventListener(
        SDK.TargetManager.Events.INSPECTED_URL_CHANGED, this.recomputePageAuditability, this);
  }

  modelAdded(serviceWorkerManager: SDK.ServiceWorkerManager.ServiceWorkerManager): void {
    if (serviceWorkerManager.target() !== SDK.TargetManager.TargetManager.instance().primaryPageTarget()) {
      return;
    }

    this.#manager = serviceWorkerManager;
    this.#serviceWorkerListeners = [
      this.#manager.addEventListener(SDK.ServiceWorkerManager.Events.REGISTRATION_UPDATED,
                                     this.recomputePageAuditability, this),
      this.#manager.addEventListener(SDK.ServiceWorkerManager.Events.REGISTRATION_DELETED,
                                     this.recomputePageAuditability, this),
    ];

    this.recomputePageAuditability();
  }

  modelRemoved(serviceWorkerManager: SDK.ServiceWorkerManager.ServiceWorkerManager): void {
    if (this.#manager !== serviceWorkerManager) {
      return;
    }
    if (this.#serviceWorkerListeners) {
      Common.EventTarget.removeEventListeners(this.#serviceWorkerListeners);
    }
    this.#manager = null;
    this.recomputePageAuditability();
  }

  #hasActiveServiceWorker(): boolean {
    if (!this.#manager) {
      return false;
    }

    const mainTarget = this.#manager.target();
    if (!mainTarget) {
      return false;
    }

    const inspectedURL = Common.ParsedURL.ParsedURL.fromString(mainTarget.inspectedURL());
    const inspectedOrigin = inspectedURL?.securityOrigin();
    for (const registration of this.#manager.registrations().values()) {
      if (registration.securityOrigin !== inspectedOrigin) {
        continue;
      }

      for (const version of registration.versions.values()) {
        if (version.controlledClients.length > 1) {
          return true;
        }
      }
    }

    return false;
  }

  #hasAtLeastOneCategory(): boolean {
    return getPresets().some(preset => preset.setting.get());
  }

  #unauditablePageMessage(): string|null {
    if (!this.#manager || this.getFlags().mode !== 'navigation') {
      return null;
    }

    const mainTarget = this.#manager.target();
    const inspectedURL = mainTarget?.inspectedURL();
    /*
     * The full history of Lighthouse panel + extensions et al:
     *
     * Running Lighthouse against extensions caused crashes (crbug.com/734532), so we disabled it in Aug 2017
     * Unfortunately, the CAN_DOCK heuristic used also disabled auditing any page while remote-debugging.
     * FYI: The CAN_DOCK signal is what determines if the device-mode functionality (viewport emulation) should be shown in the UI.
     *
     * In Sept 2017 we allow-listed http* and chrome-extension URLs formally: crrev.com/c/639032
     * This added support for chrome-extension:// pages (not overlays/popups) as they satisfy CAN_DOCK.
     *
     * We wanted remote-debugging support restored, and the crashes were fixed,
     * so we renabled auditing in all CAN_DOCK cases in Feb 2019 (crbug.com/931849). This included all chrome extensions views.
     *
     * Auditing overlay windows/popups cause problems with viewport emulation (eg crbug.com/1116347)
     * And even full-page extension tabs (like OneTab) have NO_NAVSTART problems and others (crbug.com/1065323)
     * So in in April 2023 we blocked all chrome-extension cases.
     */
    // Only http*, thus disallow: chrome-extension://*, about:*, chrome://dino, file://*, devtools://*, etc.
    if (!inspectedURL?.startsWith('http')) {
      return i18nString(UIStrings.canOnlyAuditHttphttpsPages);
    }

    // Catch .pdf. TODO: handle other MimeHandler extensions. crbug.com/1168245
    try {
      const isPdf = new URL(inspectedURL).pathname.endsWith('.pdf');
      if (isPdf) {
        return i18nString(UIStrings.canOnlyAuditHttphttpsPages);
      }
    } catch {
      return i18nString(UIStrings.canOnlyAuditHttphttpsPages);
    }

    return null;
  }

  #javaScriptDisabled(): boolean {
    return Common.Settings.Settings.instance().resolve(SDK.SDKSettings.javaScriptDisabledSettingDescriptor).get();
  }

  async #hasImportantResourcesNotCleared(): Promise<string> {
    const clearStorageSetting =
        getRuntimeSettings().find(runtimeSetting => runtimeSetting.setting.name === 'lighthouse.clear-storage');
    if (clearStorageSetting && !clearStorageSetting.setting.get()) {
      return '';
    }
    if (!this.#manager) {
      return '';
    }
    const mainTarget = this.#manager.target();
    const origin = mainTarget.inspectedURL();
    if (!origin?.startsWith('http')) {
      return '';
    }
    const usageData = await mainTarget.storageAgent().invoke_getUsageAndQuota({origin});
    if (usageData.getError()) {
      return '';
    }
    const locations = usageData.usageBreakdown.filter(usage => usage.usage)
                          .map(usage => STORAGE_TYPE_NAMES.get(usage.storageType))
                          .map(i18nStringFn => i18nStringFn ? i18nStringFn() : undefined)
                          .filter(Boolean);
    if (locations.length === 1) {
      return i18nString(UIStrings.thereMayBeStoredDataAffectingSingular, {PH1: String(locations[0])});
    }
    if (locations.length > 1) {
      return i18nString(UIStrings.thereMayBeStoredDataAffectingLoadingPlural, {PH1: locations.join(', ')});
    }
    return '';
  }

  async #evaluateInspectedURL(): Promise<Platform.DevToolsPath.UrlString> {
    const mainTarget = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
    if (!mainTarget) {
      throw new Error('Unable to find main target required for Lighthouse');
    }

    // target.inspectedURL is reliably populated, however it lacks any url #hash
    const inspectedURL = mainTarget.inspectedURL();

    // We'll use the navigationHistory to acquire the current URL including hash
    return await evaluateBrowserAuthoritativeURL() ?? inspectedURL;
  }

  /**
   * Used downstream in Lighthouse's CI (pptr-run-devtools.js, see
   * https://github.com/GoogleChrome/lighthouse/blob/main/.github/workflows/devtools.yml)
   * to pass a custom Lighthouse config to the worker. Must not be deleted.
   */
  setConfigForTesting(config: object): void {
    this.#protocolService.setConfigForTesting(config);
  }

  getCurrentRun(): LighthouseRunType|undefined {
    if (!this.#currentLighthouseRun?.isRunning()) {
      return;
    }

    return {
      inspectedURL: this.#currentLighthouseRun.inspectedURL,
      categoryIDs: this.#currentLighthouseRun.categoryIDs,
      flags: this.#currentLighthouseRun.flags,
      isAIControlled: this.#currentLighthouseRun.isAIControlled,
    };
  }

  getFlags(): {
    formFactor: (string|undefined),
    mode: string,
  } {
    const flags = {};
    for (const runtimeSetting of getRuntimeSettings()) {
      runtimeSetting.setFlags(flags, runtimeSetting.setting.get());
    }
    return flags as {
      formFactor: (string | undefined),
      mode: string,
    };
  }

  getCategoryIDs(options?: {isAIControlled?: boolean, mode?: string}): LighthouseModel.RunTypes.CategoryId[] {
    const mode = options?.mode ?? this.getFlags().mode;
    const categoryIDs: LighthouseModel.RunTypes.CategoryId[] = [];
    for (const preset of getPresets()) {
      if (mode && !preset.supportedModes.includes(mode)) {
        continue;
      }

      if (options?.isAIControlled) {
        if (preset.configID !== 'agentic-browsing') {
          categoryIDs.push(preset.configID);
        }
      } else if (preset.setting.get()) {
        categoryIDs.push(preset.configID);
      }
    }
    return categoryIDs;
  }

  async getInspectedURL(options?: {force: boolean}): Promise<Platform.DevToolsPath.UrlString> {
    if (options?.force || !this.#inspectedURL) {
      this.#inspectedURL = await this.#evaluateInspectedURL();
    }
    return this.#inspectedURL;
  }

  recomputePageAuditability(): void {
    const hasActiveServiceWorker = this.#hasActiveServiceWorker();
    const hasAtLeastOneCategory = this.#hasAtLeastOneCategory();
    const unauditablePageMessage = this.#unauditablePageMessage();
    const javaScriptDisabled = this.#javaScriptDisabled();

    let helpText = '';
    if (hasActiveServiceWorker) {
      helpText = i18nString(UIStrings.multipleTabsAreBeingControlledBy);
    } else if (!hasAtLeastOneCategory) {
      helpText = i18nString(UIStrings.atLeastOneCategoryMustBeSelected);
    } else if (unauditablePageMessage) {
      helpText = unauditablePageMessage;
    } else if (javaScriptDisabled) {
      helpText = i18nString(UIStrings.javaScriptDisabled);
    }

    this.dispatchEventToListeners(Events.PageAuditabilityChanged, {helpText});

    void this.#hasImportantResourcesNotCleared().then(warning => {
      if (this.getFlags().mode !== 'navigation') {
        warning = '';
      }
      this.dispatchEventToListeners(Events.PageWarningsChanged, {warning});
    });
  }

  #recordMetrics(flags: {mode: string}, categoryIds: string[]): void {
    Host.userMetrics.actionTaken(Host.UserMetrics.Action.LighthouseStarted);

    for (const preset of getPresets()) {
      if (!categoryIds.includes(preset.configID)) {
        continue;
      }
      Host.userMetrics.lighthouseCategoryUsed(preset.userMetric);
    }

    switch (flags.mode) {
      case 'navigation':
        Host.userMetrics.lighthouseModeRun(Host.UserMetrics.LighthouseModeRun.NAVIGATION);
        break;
      case 'timespan':
        Host.userMetrics.lighthouseModeRun(Host.UserMetrics.LighthouseModeRun.TIMESPAN);
        break;
      case 'snapshot':
        Host.userMetrics.lighthouseModeRun(Host.UserMetrics.LighthouseModeRun.SNAPSHOT);
        break;
    }
  }

  /**
   * Starts a LH run. By default it will use the categories based on what the
   * user has selected in the UI, but these can be overridden by passing in the
   * category IDs, in which case these take priority.
   */
  async startLighthouse(overrides?: LighthouseModel.RunTypes.RunOverrides): Promise<void> {
    await this.#enqueueAction(async () => {
      await this.#cancelCurrentRun();

      const mainTarget = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
      if (!mainTarget) {
        throw new Error('Unable to find main target required for Lighthouse');
      }
      const auditedStartURL = await evaluateBrowserAuthoritativeURL();
      const auditedStartOrigin = await evaluateBrowserAuthoritativeOrigin(auditedStartURL);
      const inspectedURL = auditedStartURL ?? mainTarget.inspectedURL();
      this.#inspectedURL = inspectedURL;
      const flags = this.getFlags();
      if (overrides?.mode) {
        flags.mode = overrides.mode;
      }
      const categoryIDs =
          overrides?.categoryIds ?? this.getCategoryIDs({isAIControlled: overrides?.isAIControlled, mode: flags.mode});

      this.#recordMetrics(flags, categoryIDs);

      this.#currentLighthouseRun = new LighthouseRun(this, this.#protocolService, inspectedURL, auditedStartOrigin,
                                                     categoryIDs, flags, Boolean(overrides?.isAIControlled));
      await this.#currentLighthouseRun.start();
    });
  }

  async collectLighthouseResults(): Promise<LighthouseModel.ReporterTypes.RunnerResult> {
    if (!this.#currentLighthouseRun) {
      throw new Error('Lighthouse is not started');
    }

    const lighthouseResponse = await this.#currentLighthouseRun.collect();
    Host.userMetrics.actionTaken(Host.UserMetrics.Action.LighthouseFinished);
    this.#currentLighthouseRun = undefined;
    return lighthouseResponse;
  }

  async cancelLighthouse(): Promise<void> {
    await this.#enqueueAction(() => this.#cancelCurrentRun());
  }

  /**
   * Runs `action` once the previous start or cancel action has settled, so
   * that runs are started and cancelled one at a time. If an action fails, only
   * its own caller sees the error; later actions still run.
   */
  #enqueueAction(action: () => Promise<void>): Promise<void> {
    const previousAction = this.#lastAction;
    const nextAction = (async () => {
      if (previousAction) {
        await Promise.allSettled([previousAction]);
      }
      await action();
    })();
    this.#lastAction = nextAction;
    return nextAction;
  }

  /**
   * Cancels the current run, if any. The run is cleared before cancelling so
   * that a failed cleanup does not block later runs.
   */
  async #cancelCurrentRun(): Promise<void> {
    const run = this.#currentLighthouseRun;
    this.#currentLighthouseRun = undefined;
    await run?.cancel();
  }
}

const STORAGE_TYPE_NAMES = new Map([
  [Protocol.Storage.StorageType.Local_storage, i18nLazyString(UIStrings.localStorage)],
  [Protocol.Storage.StorageType.Indexeddb, i18nLazyString(UIStrings.indexeddb)],
]);

let presets: LighthouseModel.RunTypes.Preset[]|null = null;
export function getPresets(): LighthouseModel.RunTypes.Preset[] {
  if (!presets) {
    presets = [
      // configID maps to Lighthouse's Object.keys(config.categories)[0] value
      {
        setting: Common.Settings.Settings.instance().resolve(SettingsUI.LighthouseSettings.catPerfSettingDescriptor),
        configID: 'performance',
        title: i18nLazyString(UIStrings.performance),
        description: i18nLazyString(UIStrings.howLongDoesThisAppTakeToShow),
        supportedModes: LighthouseModel.RunTypes.CATEGORY_SUPPORTED_MODES.performance,
        userMetric: Host.UserMetrics.LighthouseCategoryUsed.PERFORMANCE,
      },
      {
        setting: Common.Settings.Settings.instance().resolve(SettingsUI.LighthouseSettings.catA11ySettingDescriptor),
        configID: 'accessibility',
        title: i18nLazyString(UIStrings.accessibility),
        description: i18nLazyString(UIStrings.isThisPageUsableByPeopleWith),
        supportedModes: LighthouseModel.RunTypes.CATEGORY_SUPPORTED_MODES.accessibility,
        userMetric: Host.UserMetrics.LighthouseCategoryUsed.ACCESSIBILITY,
      },
      {
        setting: Common.Settings.Settings.instance().resolve(
            SettingsUI.LighthouseSettings.catBestPracticesSettingDescriptor),
        configID: 'best-practices',
        title: i18nLazyString(UIStrings.bestPractices),
        description: i18nLazyString(UIStrings.doesThisPageFollowBestPractices),
        supportedModes: LighthouseModel.RunTypes.CATEGORY_SUPPORTED_MODES['best-practices'],
        userMetric: Host.UserMetrics.LighthouseCategoryUsed.BEST_PRACTICES,
      },
      {
        setting: Common.Settings.Settings.instance().resolve(SettingsUI.LighthouseSettings.catSeoSettingDescriptor),
        configID: 'seo',
        title: i18nLazyString(UIStrings.seo),
        description: i18nLazyString(UIStrings.isThisPageOptimizedForSearch),
        supportedModes: LighthouseModel.RunTypes.CATEGORY_SUPPORTED_MODES.seo,
        userMetric: Host.UserMetrics.LighthouseCategoryUsed.SEO,
      },
      {
        setting: Common.Settings.Settings.instance().resolve(
            SettingsUI.LighthouseSettings.catAgenticBrowsingSettingDescriptor),
        configID: 'agentic-browsing',
        title: i18nLazyString(UIStrings.agenticBrowsing),
        description: i18nLazyString(UIStrings.agenticBrowsingDescription),
        supportedModes: LighthouseModel.RunTypes.CATEGORY_SUPPORTED_MODES['agentic-browsing'],
        userMetric: Host.UserMetrics.LighthouseCategoryUsed.AGENTIC_BROWSING,
      },
    ];
  }
  return presets;
}

let runtimeSettings: LighthouseModel.RunTypes.RuntimeSetting[]|null = null;
export function getRuntimeSettings(): LighthouseModel.RunTypes.RuntimeSetting[] {
  if (!runtimeSettings) {
    runtimeSettings = [
      {
        setting: Common.Settings.Settings.instance().resolve(SettingsUI.LighthouseSettings.deviceTypeSettingDescriptor),
        title: i18nLazyString(UIStrings.applyMobileEmulation),
        description: i18nLazyString(UIStrings.applyMobileEmulationDuring),
        setFlags: (flags: LighthouseModel.RunTypes.Flags, value: string|boolean) => {
          // See Audits.AuditsPanel._setupEmulationAndProtocolConnection()
          flags.formFactor = value;
        },
        options: [
          {
            label: i18nLazyString(UIStrings.mobile),
            tooltip: i18nLazyString(UIStrings.applyMobileEmulationDuring),
            value: 'mobile',
          },
          {
            label: i18nLazyString(UIStrings.desktop),
            tooltip: i18nLazyString(UIStrings.applyDesktopEmulationDuring),
            value: 'desktop',
          },
        ],
      },
      {
        setting: Common.Settings.Settings.instance().resolve(SettingsUI.LighthouseSettings.modeSettingDescriptor),
        title: i18nLazyString(UIStrings.lighthouseMode),
        description: i18nLazyString(UIStrings.runLighthouseInMode),
        setFlags: (flags: LighthouseModel.RunTypes.Flags, value: string|boolean) => {
          flags.mode = value as LighthouseModel.RunTypes.RunMode;
        },
        options: [
          {
            label: i18nLazyString(UIStrings.navigation),
            tooltip: i18nLazyString(UIStrings.navigationTooltip),
            value: 'navigation',
          },
          {
            label: i18nLazyString(UIStrings.timespan),
            tooltip: i18nLazyString(UIStrings.timespanTooltip),
            value: 'timespan',
          },
          {
            label: i18nLazyString(UIStrings.snapshot),
            tooltip: i18nLazyString(UIStrings.snapshotTooltip),
            value: 'snapshot',
          },
        ],
        learnMore: 'https://github.com/GoogleChrome/lighthouse/blob/HEAD/docs/user-flows.md' as
            Platform.DevToolsPath.UrlString,
      },
      {
        // This setting is disabled, but we keep it around to show in the UI.
        setting: Common.Settings.Settings.instance().resolve(SettingsUI.LighthouseSettings.throttlingSettingDescriptor),
        title: i18nLazyString(UIStrings.throttlingMethod),
        // We will disable this when we have a Lantern trace viewer within DevTools.
        learnMore:
            'https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md#devtools-lighthouse-panel-throttling' as
            Platform.DevToolsPath.UrlString,
        description: i18nLazyString(UIStrings.simulateASlowerPageLoadBasedOn),
        setFlags: (flags: LighthouseModel.RunTypes.Flags, value: string|boolean) => {
          if (typeof value === 'string') {
            flags.throttlingMethod = value;
          } else {
            flags.throttlingMethod = value ? 'simulate' : 'devtools';
          }
        },
        options: [
          {label: i18nLazyString(UIStrings.simulatedThrottling), value: 'simulate'},
          {label: i18nLazyString(UIStrings.devtoolsThrottling), value: 'devtools'},
        ],
      },
      {
        setting:
            Common.Settings.Settings.instance().resolve(SettingsUI.LighthouseSettings.clearStorageSettingDescriptor),
        title: i18nLazyString(UIStrings.clearStorage),
        description: i18nLazyString(UIStrings.resetStorageLocalstorage),
        setFlags: (flags: LighthouseModel.RunTypes.Flags, value: string|boolean) => {
          flags.disableStorageReset = !value;
        },
      },
      {
        setting:
            Common.Settings.Settings.instance().resolve(SettingsUI.LighthouseSettings.enableSamplingSettingDescriptor),
        title: i18nLazyString(UIStrings.enableSampling),
        description: i18nLazyString(UIStrings.enableJavaScriptSampling),
        setFlags: (flags: LighthouseModel.RunTypes.Flags, value: string|boolean) => {
          if (value) {
            flags.additionalTraceCategories = 'disabled-by-default-v8.cpu_profiler';
          } else {
            flags.additionalTraceCategories = '';
          }
        },
      },
    ];
  }
  return runtimeSettings;
}

export enum Events {
  /* eslint-disable @typescript-eslint/naming-convention -- Used by web_tests. */
  PageAuditabilityChanged = 'PageAuditabilityChanged',
  PageWarningsChanged = 'PageWarningsChanged',
  AuditProgressChanged = 'AuditProgressChanged',
  /* eslint-enable @typescript-eslint/naming-convention */
}

export interface PageAuditabilityChangedEvent {
  helpText: string;
}

export interface PageWarningsChangedEvent {
  warning: string;
}

export interface AuditProgressChangedEvent {
  message: string;
}

export interface EventTypes {
  [Events.PageAuditabilityChanged]: PageAuditabilityChangedEvent;
  [Events.PageWarningsChanged]: PageWarningsChangedEvent;
  [Events.AuditProgressChanged]: AuditProgressChangedEvent;
}

export function clearSettingsCacheForTest(): void {
  runtimeSettings = null;
  presets = null;
}
