// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api */

/*
 * Copyright (C) 2007, 2008 Apple Inc.  All rights reserved.
 * Copyright (C) 2008, 2009 Anthony Ricaud <rik@webkit.org>
 * Copyright (C) 2011 Google Inc. All rights reserved.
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

import '../../ui/legacy/legacy.js';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Logs from '../../models/logs/logs.js';
import * as NetworkTimeCalculator from '../../models/network_time_calculator/network_time_calculator.js';
import * as Trace from '../../models/trace/trace.js';
import * as Workspace from '../../models/workspace/workspace.js';
import type * as PanelCommon from '../../panels/common/common.js';
import * as NetworkForward from '../../panels/network/forward/forward.js';
import * as Tracing from '../../services/tracing/tracing.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as PerfUI from '../../ui/legacy/components/perf_ui/perf_ui.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directives, html, type LitTemplate, nothing, render} from '../../ui/lit/lit.js';
import * as Settings from '../../ui/settings/settings.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import * as MobileThrottling from '../mobile_throttling/mobile_throttling.js';
import * as Search from '../search/search.js';

import {Events, type RequestActivatedEvent, RequestPanelBehavior} from './NetworkDataGridNode.js';
import {NetworkItemView} from './NetworkItemView.js';
import {NetworkLogView} from './NetworkLogView.js';
import {NetworkOverview} from './NetworkOverview.js';
import networkPanelStyles from './networkPanel.css.js';
import {NetworkSearchScope} from './NetworkSearchScope.js';

const {bindToAction, bindToSetting} = UI.UIUtils;
const {widget, widgetRef} = UI.Widget;

const UIStrings = {
  /**
   * @description Text to close something
   */
  close: 'Close',
  /**
   * @description Title of a search bar or tool
   */
  search: 'Search',
  /**
   * @description Tooltip text that appears on the setting to keep log when hovering over the item.
   */
  doNotClearLogOnPageReload: 'Don’t clear log on page reload / navigation',
  /**
   * @description Text to keep the log after refreshing.
   */
  preserveLog: 'Keep log',
  /**
   * @description Text to disable cache while DevTools is open
   */
  disableCacheWhileDevtoolsIsOpen: 'Disable cache while DevTools is open',
  /**
   * @description Text in Network Config View of the Network panel
   */
  disableCache: 'Disable cache',
  /**
   * @description Tooltip text for settings button in Network panel.
   */
  networkSettings: 'Network settings',
  /**
   * @description Tooltip for expanding network request row setting
   */
  showMoreInformationInRequestRows: 'Show more information in request rows',
  /**
   * @description Text in Network Panel used to toggle the "big request rows" setting.
   */
  useLargeRequestRows: 'Big request rows',
  /**
   * @description Tooltip text for network request overview setting
   */
  showOverviewOfNetworkRequests: 'Show overview of network requests',
  /**
   * @description Text in Network Panel used to show the overview for a given network request.
   */
  showOverview: 'Overview',
  /**
   * @description Tooltip for group by frame network setting
   */
  groupRequestsByTopLevelRequest: 'Group requests by top level request frame',
  /**
   * @description Text for group by frame network setting
   */
  groupByFrame: 'Group by frame',
  /**
   * @description Tooltip for capture screenshot network setting
   */
  captureScreenshotsWhenLoadingA: 'Capture screenshots when loading a page',
  /**
   * @description Text to take screenshots
   */
  captureScreenshots: 'Screenshots',
  /**
   * @description Tooltip text that appears when hovering over the largeicon load button in the
   * Network Panel. This action prompts the user to select a HAR file to upload to DevTools.
   */
  importHarFile: 'Import `HAR` file…',
  /**
   * @description Tooltip text that appears when hovering over the download button in the Network
   * panel, when the setting to allow generating HAR files with sensitive data is enabled. HAR is
   * a file format (HTTP Archive) and should not be translated. This action triggers a context
   * menu with two options, one to download HAR sanitized and one to download HAR with sensitive
   * data.
   */
  exportHar: 'Export `HAR` (either sanitized or with sensitive data)',
  /**
   * @description Tooltip text that appears when hovering over the download button in the Network
   * panel, when the setting to allow generating HAR files with sensitive data is disabled. HAR is
   * a file format (HTTP Archive) and should not be translated. This action triggers the download
   * of a HAR file.
   *
   * This string is also used as the first item in the context menu for the download button in
   * the Network panel, when the setting to allow generating HAR files with sensitive data is
   * enabled.
   */
  exportHarSanitized: 'Export `HAR` (sanitized)…',
  /**
   * @description Context menu item in the context menu for the download button of the Network panel,
   * which is only available when the Network setting to allow generating HAR with sensitive data
   * is active. HAR is a file format (HTTP Archive) and should not be translated. This action
   * triggers the download of a HAR file with sensitive data included.
   */
  exportHarWithSensitiveData: 'Export `HAR` (with sensitive data)…',
  /**
   * @description Text for throttling the network
   */
  throttling: 'Throttling',
  /**
   * @description Text in Network Panel to tell the user to reload the page to capture screenshots.
   * @example {Ctrl + R} PH1
   */
  hitSToReloadAndCaptureFilmstrip: 'Press {PH1} to reload and capture filmstrip',
  /**
   * @description A context menu item that is shown for resources in other panels
   * to open them in the Network panel.
   */
  openInNetworkPanel: 'Open in Network panel',
  /**
   * @description A context menu item that is shown for resources in other panels
   * to open them in the Network panel, but when there's no associated network
   * request. This context menu item is always disabled and only provided to give
   * the developer an idea of why they cannot open the resource in the Network
   * panel.
   */
  openInNetworkPanelMissingRequest: 'Open in Network panel (missing request)',
  /**
   * @description Text in Network Panel that is displayed whilst the recording is in progress.
   */
  recordingFrames: 'Recording frames…',
  /**
   * @description Text in Network Panel that is displayed when frames are being fetched.
   */
  fetchingFrames: 'Fetching frames…',
  /**
   * @description Text of a button in the Network panel's toolbar that open Network Conditions panel in the drawer.
   */
  moreNetworkConditions: 'More network conditions…',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/network/NetworkPanel.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
let networkPanelInstance: NetworkPanel;

type BackendLinkingRule = NetworkForward.BackendLinking.BackendLinkingRule;
const BACKEND_LINKING_PLACEHOLDERS = NetworkForward.BackendLinking.BACKEND_LINKING_PLACEHOLDERS;
type BackendLinkingPlaceholder = NetworkForward.BackendLinking.BackendLinkingPlaceholder;
const backendLinkingRulesSettingDescriptor = NetworkForward.BackendLinking.backendLinkingRulesSettingDescriptor;

export class BackendLinking {
  readonly #setting: Common.Settings.Setting<BackendLinkingRule[]>;
  readonly rules:
      Array<{urlPattern: URLPattern, label: string, template: string, placeholders: BackendLinkingPlaceholder[]}> = [];

  constructor(setting: Common.Settings.Setting<BackendLinkingRule[]>) {
    this.#setting = setting;
    this.#setting.addChangeListener(this.#rulesChanged.bind(this));
    this.#rulesChanged();
  }

  #rulesChanged(): void {
    const rules = this.#setting.get();
    this.rules.splice(0);
    for (const rule of rules) {
      try {
        const placeholders = BACKEND_LINKING_PLACEHOLDERS.filter(p => rule.targetUrlTemplate.includes(p));
        if (placeholders.length > 0) {
          this.rules.push({
            urlPattern: new URLPattern(rule.urlPattern),
            label: rule.label,
            template: rule.targetUrlTemplate,
            placeholders,
          });
        }
      } catch {
      }
    }
  }

  getLink(request: SDK.NetworkRequest.NetworkRequest): {label: string, url: URL}|null {
    if (!Root.Runtime.hostConfig.devToolsNetworkBackendLinking?.enabled) {
      return null;
    }
    const devtoolsDebugIdTiming = request.serverTimings?.find(
        timing => timing.metric.toLowerCase() === 'devtools-debug-id' && timing.description);
    const traceParentTiming =
        request.serverTimings?.find(timing => timing.metric.toLowerCase() === 'traceparent' && timing.description);
    const traceParentTimingData = traceParentTiming?.description?.split('-');
    const traceParentHeader = request.responseHeaderValue('traceparent');
    const traceParentHeaderData = traceParentHeader?.split('-');

    const placeholderValues: Partial<Record<BackendLinkingPlaceholder, string>> = {};
    if (traceParentTimingData && traceParentTimingData.length >= 4) {
      placeholderValues['${traceId}'] = traceParentTimingData[1];
      placeholderValues['${spanId}'] = traceParentTimingData[2];
    } else if (traceParentHeaderData && traceParentHeaderData.length >= 4) {
      placeholderValues['${traceId}'] = traceParentHeaderData[1];
      placeholderValues['${spanId}'] = traceParentHeaderData[2];
    } else {
      placeholderValues['${traceId}'] = request.responseHeaderValue('trace-id');
    }

    placeholderValues['${devtoolsDebugId}'] = devtoolsDebugIdTiming?.description ?? undefined;
    placeholderValues['${requestId}'] =
        request.responseHeaderValue('X-Request-ID') || request.responseHeaderValue('Request-ID');
    placeholderValues['${correlationId}'] =
        request.responseHeaderValue('X-Correlation-ID') || request.responseHeaderValue('Correlation-ID');

    for (const rule of this.rules) {
      if (!rule.urlPattern.test(request.url())) {
        continue;
      }
      if (rule.placeholders.some(placeholder => !placeholderValues[placeholder])) {
        continue;
      }
      let backendLink = rule.template;
      for (const placeholder of rule.placeholders) {
        backendLink =
            backendLink.replaceAll(placeholder, () => encodeURIComponent(placeholderValues[placeholder] as string));
      }
      try {
        return {label: rule.label, url: new URL(backendLink)};
      } catch {
        continue;
      }
    }
    return null;
  }
}

export interface ProgressViewInput {
  title: string;
  worked: number;
  totalWork: number;
  onCancel: () => void;
}

export interface ToolbarViewInput {
  isSidebarOpen: boolean;
  showSettingsPane: boolean;
  showOptionsToGenerateHarWithSensitiveData: boolean;
  filterButton?: HTMLElement;
  preserveLogSetting: Common.Settings.Setting<boolean>;
  disableCacheSetting: Common.Settings.Setting<boolean>;
  showSettingsPaneSetting: Common.Settings.Setting<boolean>;
  onSearchToggleClick: () => void;
  onOpenNetworkConditions: () => void;
  onImportHarClick: () => void;
  onExportHarSanitized: () => void;
  onPopulateExportHarMenu: (contextMenu: UI.ContextMenu.ContextMenu) => void;
  progress: ProgressViewInput|null;
}

export interface ToolbarViewOutput {
  focusSearchToggle?: () => void;
  focusAndHighlightThrottling?: () => void;
}

export type ToolbarView = (input: ToolbarViewInput, output: ToolbarViewOutput, target: HTMLElement) => void;

function renderToolbar(input: ToolbarViewInput, output: ToolbarViewOutput): LitTemplate {
  const toolbarBtn =
      (iconName: string, title: Common.UIString.LocalizedString, jslogContext: string): Buttons.Button.ButtonData => ({
        variant: Buttons.Button.Variant.TOOLBAR,
        iconName,
        title,
        accessibleLabel: title,
        jslogContext,
      });
  // clang-format off
  return html`
    <devtools-toolbar role="presentation" wrappable jslog=${VisualLogging.toolbar('network-main')}>
      <devtools-button ${bindToAction('network.toggle-recording')}></devtools-button>
      <devtools-button ${bindToAction('network.clear')}></devtools-button>
      <div class="toolbar-divider"></div>
      ${input.filterButton ?? nothing}
      <devtools-button
          .data=${{
            variant: Buttons.Button.Variant.ICON_TOGGLE,
            iconName: 'search',
            toggledIconName: 'search',
            toggleType: Buttons.Button.ToggleType.PRIMARY,
            toggled: input.isSidebarOpen,
            toggleOnClick: false,
            title: i18nString(UIStrings.search),
            accessibleLabel: i18nString(UIStrings.search),
          } as Buttons.Button.ButtonData}
          jslog=${VisualLogging.toggle('search').track({click: true})}
          ${Directives.ref(el => {
            output.focusSearchToggle = el instanceof HTMLElement ? () => el.focus() : undefined;
          })}
          @click=${input.onSearchToggleClick}></devtools-button>
      <div class="toolbar-divider"></div>
      <devtools-checkbox title=${i18nString(UIStrings.doNotClearLogOnPageReload)}
          ${bindToSetting(input.preserveLogSetting)}>${i18nString(UIStrings.preserveLog)}</devtools-checkbox>
      <div class="toolbar-divider"></div>
      <devtools-checkbox title=${i18nString(UIStrings.disableCacheWhileDevtoolsIsOpen)}
          ${bindToSetting(input.disableCacheSetting)}>${i18nString(UIStrings.disableCache)}</devtools-checkbox>
      <select class="network-throttling-select" title=${i18nString(UIStrings.throttling)}
          ${widget(MobileThrottling.NetworkThrottlingSelector.NetworkThrottlingSelect, {
            title: i18nString(UIStrings.throttling),
            bindToGlobalConditions: true,
          })}
          ${widgetRef(MobileThrottling.NetworkThrottlingSelector.NetworkThrottlingSelect, select => {
            output.focusAndHighlightThrottling = () => select.focusAndHighlight();
          })}></select>
      <devtools-button .data=${toolbarBtn('network-settings', i18nString(UIStrings.moreNetworkConditions), 'network-conditions')}
          @click=${input.onOpenNetworkConditions}></devtools-button>
      <div class="toolbar-divider"></div>
      <devtools-button .data=${toolbarBtn('import', i18nString(UIStrings.importHarFile), 'import-har')}
          @click=${input.onImportHarClick}></devtools-button>
      ${input.showOptionsToGenerateHarWithSensitiveData ? html`
        <devtools-menu-button icon-name="download"
            .accessibleLabel=${i18nString(UIStrings.exportHar)} .jslogContext=${'export-har-menu'}
            .populateMenuCall=${input.onPopulateExportHarMenu}></devtools-menu-button>
      ` : html`
        <devtools-button .data=${toolbarBtn('download', i18nString(UIStrings.exportHarSanitized), 'export-har')}
            @click=${input.onExportHarSanitized}></devtools-button>
      `}
    </devtools-toolbar>
    <devtools-toolbar role="presentation">
      ${input.progress ? html`
        <div>
          <devtools-progress
              .title=${input.progress.title}
              .worked=${input.progress.worked}
              .totalWork=${input.progress.totalWork}
              @canceled=${input.progress.onCancel}>
          </devtools-progress>
        </div>
        <div class="toolbar-divider"></div>` : nothing}
      <devtools-button
          .data=${{
            variant: Buttons.Button.Variant.ICON_TOGGLE,
            iconName: 'gear',
            toggledIconName: 'gear-filled',
            toggleType: Buttons.Button.ToggleType.PRIMARY,
            toggled: input.showSettingsPane,
            toggleOnClick: false,
            title: i18nString(UIStrings.networkSettings),
            accessibleLabel: i18nString(UIStrings.networkSettings),
          } as Buttons.Button.ButtonData}
          jslog=${VisualLogging.toggle('network-settings').track({click: true})}
          ${bindToSetting(input.showSettingsPaneSetting, {jslog: false})}></devtools-button>
    </devtools-toolbar>`;
  // clang-format on
}

export const DEFAULT_TOOLBAR_VIEW: ToolbarView = (input, output, target) => {
  render(renderToolbar(input, output), target);
};

export interface SettingsPaneViewInput {
  showSettingsPane: boolean;
  largeRowsSetting: Common.Settings.Setting<boolean>;
  groupByFrameSetting: Common.Settings.Setting<boolean>;
  showOverviewSetting: Common.Settings.Setting<boolean>;
  recordFilmStripSetting: Common.Settings.Setting<boolean>;
  onLoadFromFile: (file: File) => void;
}

export interface SettingsPaneViewOutput {
  openFileSelector?: () => void;
}

export type SettingsPaneView = (input: SettingsPaneViewInput, output: SettingsPaneViewOutput, target: HTMLElement) =>
    void;

function renderSettingsPane(input: SettingsPaneViewInput, output: SettingsPaneViewOutput): LitTemplate {
  // clang-format off
  return html`
    <div class="network-settings-pane" ?hidden=${!input.showSettingsPane}>
      <devtools-checkbox title=${i18nString(UIStrings.showMoreInformationInRequestRows)}
          ${bindToSetting(input.largeRowsSetting)}>${i18nString(UIStrings.useLargeRequestRows)}</devtools-checkbox>
      <devtools-checkbox title=${i18nString(UIStrings.groupRequestsByTopLevelRequest)}
          ${bindToSetting(input.groupByFrameSetting)}>${i18nString(UIStrings.groupByFrame)}</devtools-checkbox>
      <devtools-checkbox title=${i18nString(UIStrings.showOverviewOfNetworkRequests)}
          ${bindToSetting(input.showOverviewSetting)}>${i18nString(UIStrings.showOverview)}</devtools-checkbox>
      <devtools-checkbox title=${i18nString(UIStrings.captureScreenshotsWhenLoadingA)}
          ${bindToSetting(input.recordFilmStripSetting)}>${i18nString(UIStrings.captureScreenshots)}</devtools-checkbox>
    </div>
    <input type="file" hidden tabindex="-1"
        ${Directives.ref(el => {
          output.openFileSelector = el instanceof HTMLInputElement ? () => el.click() : undefined;
        })}
        @click=${(event: Event) => {
          if (event.target instanceof HTMLInputElement) {
            event.target.value = '';
          }
        }}
        @change=${(event: Event) => {
          if (event.target instanceof HTMLInputElement && event.target.files?.length) {
            input.onLoadFromFile(event.target.files[0]);
          }
        }}>`;
  // clang-format on
}

export const DEFAULT_SETTINGS_PANE_VIEW: SettingsPaneView = (input, output, target) => {
  render(renderSettingsPane(input, output), target);
};

export class NetworkPanel extends UI.Panel.Panel implements
    UI.ContextMenu
        .Provider<SDK.NetworkRequest.NetworkRequest|SDK.Resource.Resource|Workspace.UISourceCode.UISourceCode>,
    UI.View.ViewLocationResolver {
  readonly #networkLogShowOverviewSetting: Common.Settings.Setting<boolean>;
  readonly #networkLogLargeRowsSetting: Common.Settings.Setting<boolean>;
  // TODO(bmeurer): Still accessed in web_tests.
  readonly networkRecordFilmStripSetting: Common.Settings.Setting<boolean>;
  readonly #showSettingsPaneSetting: Common.Settings.Setting<boolean>;
  readonly #groupByFrameSetting: Common.Settings.Setting<boolean>;
  readonly #disableCacheSetting: Common.Settings.Setting<boolean>;
  readonly #showOptionsToGenerateHarWithSensitiveDataSetting: Common.Settings.Setting<boolean>;
  readonly #preserveLogSetting: Common.Settings.Setting<boolean>;
  readonly #toggleRecordAction: UI.ActionRegistration.Action;
  #pendingStopTimer?: number;
  // TODO(bmeurer): Still accessed in web_tests.
  networkItemView: NetworkItemView|null = null;
  #filmStripView: PerfUI.FilmStripView.FilmStripView|null = null;
  #filmStripRecorder: FilmStripRecorder|null = null;
  #currentRequest: SDK.NetworkRequest.NetworkRequest|null = null;
  readonly #filterBar: UI.FilterBar.FilterBar;
  readonly #overviewPane: PerfUI.TimelineOverviewPane.TimelineOverviewPane;
  readonly #networkOverview: NetworkOverview;
  readonly #calculator: NetworkTimeCalculator.NetworkTransferTimeCalculator;
  readonly #sidebarLocation: UI.View.TabbedViewLocation;
  #exportProgress: Common.Progress.Progress|null = null;
  // Accessed in web_tests.
  networkLogView: NetworkLogView;
  recordLogSetting: Common.Settings.Setting<boolean>;
  readonly #displayScreenshotDelay: number;
  readonly backendLinking: BackendLinking|null;
  #isSidebarOpen: boolean;
  #showRequestPanel = false;
  readonly #toolbarContainer: HTMLDivElement;
  readonly #toolbarOutput: ToolbarViewOutput = {};
  readonly #settingsPaneContainer = document.createElement('div');
  readonly #settingsPaneOutput: SettingsPaneViewOutput = {};
  readonly #filmStripPlaceholderElement: HTMLElement;
  readonly #overviewPlaceholderElement: HTMLElement;
  #splitWidget: UI.SplitWidget.SplitWidget;
  readonly #detailsWidget: UI.Widget.VBox;
  readonly #settingsPaneView: SettingsPaneView;
  readonly #toolbarView: ToolbarView;
  readonly #onRecordLogSettingChanged = ({data}: Common.EventTarget.EventTargetEvent<boolean>): void => {
    this.toggleRecord(data);
  };

  constructor(displayScreenshotDelay = 1000, settingsPaneView: SettingsPaneView = DEFAULT_SETTINGS_PANE_VIEW,
              toolbarView: ToolbarView = DEFAULT_TOOLBAR_VIEW) {
    super('network');
    this.#settingsPaneView = settingsPaneView;
    this.#toolbarView = toolbarView;
    this.registerRequiredCSS(networkPanelStyles);

    const backendLinkingSetting =
        Common.Settings.Settings.instance().maybeResolve(backendLinkingRulesSettingDescriptor);
    this.backendLinking = 'setting' in backendLinkingSetting ? new BackendLinking(backendLinkingSetting.setting) : null;

    this.#displayScreenshotDelay = displayScreenshotDelay;
    this.#networkLogShowOverviewSetting =
        Common.Settings.Settings.instance().createSetting('network-log-show-overview', true);
    this.#networkLogLargeRowsSetting =
        Common.Settings.Settings.instance().createSetting('network-log-large-rows', false);
    this.networkRecordFilmStripSetting =
        Common.Settings.Settings.instance().createSetting('network-record-film-strip-setting', false);
    this.#toggleRecordAction = UI.ActionRegistry.ActionRegistry.instance().getAction('network.toggle-recording');
    this.networkItemView = null;
    this.#filmStripView = null;
    this.#filmStripRecorder = null;
    this.#currentRequest = null;

    const panel = new UI.Widget.VBox();

    this.#toolbarContainer = panel.contentElement.createChild('div', 'network-toolbar-container');
    this.#toolbarContainer.role = 'toolbar';
    this.#disableCacheSetting =
        Common.Settings.Settings.instance().resolve(SDK.SDKSettings.cacheDisabledSettingDescriptor);
    this.#showOptionsToGenerateHarWithSensitiveDataSetting = Common.Settings.Settings.instance().resolve(
        Settings.NetworkSettings.showOptionsToGenerateHarWithSensitiveDataSettingDescriptor);

    this.#filterBar = new UI.FilterBar.FilterBar('network-panel', true);
    this.#filterBar.show(panel.contentElement);
    this.#filterBar.addEventListener(UI.FilterBar.FilterBarEvents.CHANGED, this.#handleFilterChanged.bind(this));

    this.#groupByFrameSetting =
        Common.Settings.Settings.instance().resolve(Settings.NetworkSettings.groupByFrameSettingDescriptor);
    this.#showSettingsPaneSetting =
        Common.Settings.Settings.instance().createSetting('network-show-settings-toolbar', false);
    panel.contentElement.appendChild(this.#settingsPaneContainer);

    this.#filmStripPlaceholderElement = panel.contentElement.createChild('div', 'network-film-strip-placeholder');

    // Create top overview component.
    this.#overviewPane = new PerfUI.TimelineOverviewPane.TimelineOverviewPane('network');
    this.#overviewPane.addEventListener(PerfUI.TimelineOverviewPane.Events.OVERVIEW_PANE_WINDOW_CHANGED,
                                        this.#onWindowChanged.bind(this));
    this.#networkOverview = new NetworkOverview();
    this.#overviewPane.setOverviewControls([this.#networkOverview]);
    this.#overviewPlaceholderElement = panel.contentElement.createChild('div');

    this.#calculator = new NetworkTimeCalculator.NetworkTransferTimeCalculator();

    this.#splitWidget = new UI.SplitWidget.SplitWidget(true, false, 'network-panel-split-view-state');
    this.#splitWidget.hideMain();
    this.#splitWidget.show(panel.contentElement);

    panel.setDefaultFocusedChild(this.#filterBar);

    const initialSidebarWidth = 225;
    const splitWidget = new UI.SplitWidget.SplitWidget(true, false, 'network-panel-sidebar-state', initialSidebarWidth);
    splitWidget.hideSidebar();
    splitWidget.enableShowModeSaving();
    this.#isSidebarOpen = splitWidget.showMode() === UI.SplitWidget.ShowMode.BOTH;
    splitWidget.show(this.element);
    splitWidget.addEventListener(UI.SplitWidget.Events.SHOW_MODE_CHANGED, () => {
      void this.#setSidebarOpen(splitWidget.showMode() === UI.SplitWidget.ShowMode.BOTH);
    });
    this.#sidebarLocation = UI.ViewManager.ViewManager.instance().createTabbedLocation(async () => {
      void UI.ViewManager.ViewManager.instance().showView('network');
      splitWidget.showBoth();
    }, 'network-sidebar', true);
    const tabbedPane = this.#sidebarLocation.tabbedPane();
    tabbedPane.setMinimumSize(100, 25);
    tabbedPane.element.classList.add('network-tabbed-pane');
    tabbedPane.element.addEventListener('keydown', event => {
      if (event.key !== Platform.KeyboardUtilities.ESCAPE_KEY) {
        return;
      }
      splitWidget.hideSidebar();
      event.consume();
      void VisualLogging.logKeyDown(event.currentTarget, event, 'hide-sidebar');
    });
    const closeSidebar = new UI.Toolbar.ToolbarButton(i18nString(UIStrings.close), 'cross');
    closeSidebar.addEventListener(UI.Toolbar.ToolbarButton.Events.CLICK, () => splitWidget.hideSidebar());
    closeSidebar.element.setAttribute('jslog', `${VisualLogging.close().track({click: true})}`);
    tabbedPane.rightToolbar().appendToolbarItem(closeSidebar);
    splitWidget.setSidebarWidget(tabbedPane);
    splitWidget.setMainWidget(panel);
    splitWidget.setDefaultFocusedChild(panel);
    this.setDefaultFocusedChild(splitWidget);

    this.networkLogView =
        new NetworkLogView(this.#filterBar, () => this.#createExportProgress(), this.#networkLogLargeRowsSetting);
    this.#splitWidget.setSidebarWidget(this.networkLogView);

    this.#detailsWidget = new UI.Widget.VBox();
    this.#detailsWidget.element.classList.add('network-details-view');
    this.#splitWidget.setMainWidget(this.#detailsWidget);

    this.#preserveLogSetting =
        Common.Settings.Settings.instance().resolve(SDK.SDKSettings.preserveNetworkLogSettingDescriptor);
    this.recordLogSetting =
        Common.Settings.Settings.instance().resolve(Logs.NetworkLog.recordNetworkLogSettingDescriptor);

    this.toggleRecord(this.recordLogSetting.get());
    this.#toggleShowOverview();
    this.#toggleLargerRequests();
    this.#toggleRecordFilmStrip();
    this.#updateUI();
    // Perform initial synchronous render for callers that inspect panel DOM immediately after construction.
    this.performUpdate();

    SDK.TargetManager.TargetManager.instance().addModelListener(SDK.ResourceTreeModel.ResourceTreeModel,
                                                                SDK.ResourceTreeModel.Events.WillReloadPage,
                                                                this.#willReloadPage, this, {scoped: true});
    SDK.TargetManager.TargetManager.instance().addModelListener(
        SDK.ResourceTreeModel.ResourceTreeModel, SDK.ResourceTreeModel.Events.Load, this.#load, this, {scoped: true});
    this.networkLogView.addEventListener(Events.RequestSelected, this.onRequestSelected, this);
    this.networkLogView.addEventListener(Events.RequestActivated, this.#onRequestActivated, this);
    Logs.NetworkLog.NetworkLog.instance().addEventListener(Logs.NetworkLog.Events.RequestAdded, this.#onUpdateRequest,
                                                           this);
    Logs.NetworkLog.NetworkLog.instance().addEventListener(Logs.NetworkLog.Events.RequestUpdated, this.#onUpdateRequest,
                                                           this);
    Logs.NetworkLog.NetworkLog.instance().addEventListener(Logs.NetworkLog.Events.Reset, this.#onNetworkLogReset, this);
  }

  static instance(opts?: {
    forceNew: boolean,
    displayScreenshotDelay?: number,
  }): NetworkPanel {
    if (!networkPanelInstance || opts?.forceNew) {
      networkPanelInstance = new NetworkPanel(opts?.displayScreenshotDelay ?? 1000);
    }

    return networkPanelInstance;
  }

  static async revealAndFilter(filters: Array<{
    filterType: NetworkForward.UIFilter.FilterType | null,
    filterValue: string,
  }>): Promise<void> {
    const panel = NetworkPanel.instance();
    let filterString = '';
    for (const filter of filters) {
      if (filter.filterType) {
        filterString += `${filter.filterType}:${filter.filterValue} `;
      } else {
        filterString += `${filter.filterValue} `;
      }
    }
    await UI.ViewManager.ViewManager.instance().showView('network');
    panel.networkLogView.setTextFilterValue(filterString);
    panel.#filterBar.setting().set(true);
    panel.#filterBar.focus();
  }

  revealNetworkThrottling(): void {
    this.#toolbarOutput.focusAndHighlightThrottling?.();
  }

  async #setSidebarOpen(isOpen: boolean): Promise<void> {
    if (this.#isSidebarOpen === isOpen) {
      return;
    }
    this.#isSidebarOpen = isOpen;
    this.requestUpdate();
    if (!isOpen) {
      await this.updateComplete;
      this.#toolbarOutput.focusSearchToggle?.();
    }
  }

  #createExportProgress(): Common.Progress.Progress {
    const delegate = new Common.Progress.Progress();
    const progress = new Common.Progress.ProgressProxy(
        delegate,
        () => {
          if (this.#exportProgress === delegate) {
            this.#exportProgress = null;
            this.requestUpdate();
          }
        },
        () => this.requestUpdate(),
    );
    this.#exportProgress = delegate;
    this.requestUpdate();
    return progress;
  }

  #populateExportHarMenu(contextMenu: UI.ContextMenu.ContextMenu): void {
    contextMenu.defaultSection().appendItem(
        i18nString(UIStrings.exportHarSanitized),
        this.networkLogView.exportAll.bind(this.networkLogView, {sanitize: true}),
        {jslogContext: 'export-har'},
    );
    contextMenu.defaultSection().appendItem(
        i18nString(UIStrings.exportHarWithSensitiveData),
        this.networkLogView.exportAll.bind(this.networkLogView, {sanitize: false}),
        {jslogContext: 'export-har-with-sensitive-data'},
    );
  }

  #updateNetworkLogWindow(startTimeMs: number, endTimeMs: number): void {
    const startTime = Math.max(this.#calculator.minimumBoundary(), startTimeMs / 1000);
    const endTime = Math.min(this.#calculator.maximumBoundary(), endTimeMs / 1000);
    if (startTime === this.#calculator.minimumBoundary() && endTime === this.#calculator.maximumBoundary()) {
      // Reset the filters for NetworkLogView when the window is reset
      // to its boundaries. This clears the filters and allows the users
      // to see the incoming requests after they have updated the curtains
      // to be in the edges. (ex: by double clicking on the overview grid)
      this.networkLogView.setWindow(0, 0);
    } else {
      this.networkLogView.setWindow(startTime, endTime);
    }
  }

  #onWindowChanged(
      event: Common.EventTarget.EventTargetEvent<PerfUI.TimelineOverviewPane.OverviewPaneWindowChangedEvent>): void {
    this.#updateNetworkLogWindow(event.data.startTime, event.data.endTime);
  }

  async #searchToggleClick(): Promise<void> {
    const action = UI.ActionRegistry.ActionRegistry.instance().getAction('network.search');
    await action.execute();
  }

  toggleRecord(toggled: boolean): void {
    this.#toggleRecordAction.setToggled(toggled);
    if (this.recordLogSetting.get() !== toggled) {
      this.recordLogSetting.set(toggled);
    }

    this.networkLogView.setRecording(toggled);
    if (!toggled && this.#filmStripRecorder) {
      this.#filmStripRecorder.stopRecording(this.#filmStripAvailable.bind(this));
    }
  }

  #filmStripAvailable(filmStrip: Trace.Extras.FilmStrip.Data): void {
    if (this.#filmStripView) {
      this.#filmStripView.setModel(filmStrip);
    }
    const timestamps = filmStrip.frames.map(frame => {
      // The network view works in seconds.
      return Trace.Helpers.Timing.microToSeconds(frame.screenshotEvent.ts);
    });

    this.networkLogView.addFilmStripFrames(timestamps);
  }

  #onNetworkLogReset(event: Common.EventTarget.EventTargetEvent<Logs.NetworkLog.ResetEvent>): void {
    const {clearIfPreserved} = event.data;
    if (!this.#preserveLogSetting.get() || clearIfPreserved) {
      this.#calculator.reset();
      this.#overviewPane.reset();
    }
    if (this.#filmStripView) {
      this.#resetFilmStripView();
    }
  }

  #willReloadPage(): void {
    if (this.#pendingStopTimer) {
      clearTimeout(this.#pendingStopTimer);
      this.#pendingStopTimer = undefined;
    }
    if (this.isShowing() && this.#filmStripRecorder) {
      this.#filmStripRecorder.startRecording();
    }
  }

  #load(): void {
    if (this.#filmStripRecorder?.isRecording()) {
      if (this.#pendingStopTimer) {
        window.clearTimeout(this.#pendingStopTimer);
      }
      this.#pendingStopTimer = window.setTimeout(this.#stopFilmStripRecording.bind(this), this.#displayScreenshotDelay);
    }
  }

  #stopFilmStripRecording(): void {
    if (this.#filmStripRecorder) {
      this.#filmStripRecorder.stopRecording(this.#filmStripAvailable.bind(this));
    }
    this.#pendingStopTimer = undefined;
  }

  #toggleLargerRequests(): void {
    this.#updateUI();
  }

  #toggleShowOverview(): void {
    const toggled = this.#networkLogShowOverviewSetting.get();
    if (toggled) {
      this.#overviewPane.show(this.#overviewPlaceholderElement);
    } else {
      this.#overviewPane.detach();
    }
    this.doResize();
  }

  #toggleRecordFilmStrip(): void {
    const toggled = this.networkRecordFilmStripSetting.get();
    if (toggled && !this.#filmStripRecorder) {
      this.#filmStripView = new PerfUI.FilmStripView.FilmStripView();
      this.#filmStripView.element.classList.add('network-film-strip');
      this.#filmStripView.element.setAttribute('jslog', `${VisualLogging.section('film-strip')}`);
      this.#filmStripRecorder = new FilmStripRecorder(this.networkLogView.timeCalculator(), this.#filmStripView);
      this.#filmStripView.show(this.#filmStripPlaceholderElement);
      this.#filmStripView.addEventListener(PerfUI.FilmStripView.Events.FRAME_SELECTED, this.#onFilmFrameSelected, this);
      this.#filmStripView.addEventListener(PerfUI.FilmStripView.Events.FRAME_ENTER, this.#onFilmFrameEnter, this);
      this.#filmStripView.addEventListener(PerfUI.FilmStripView.Events.FRAME_EXIT, this.#onFilmFrameExit, this);
      this.#resetFilmStripView();
    }

    if (!toggled && this.#filmStripRecorder) {
      if (this.#filmStripView) {
        this.#filmStripView.detach();
      }
      this.#filmStripView = null;
      this.#filmStripRecorder = null;
    }
  }

  #resetFilmStripView(): void {
    const reloadShortcut =
        UI.ShortcutRegistry.ShortcutRegistry.instance().shortcutsForAction('inspector-main.reload')[0];

    if (this.#filmStripView) {
      this.#filmStripView.reset();
      if (reloadShortcut) {
        this.#filmStripView.setStatusText(
            i18nString(UIStrings.hitSToReloadAndCaptureFilmstrip, {PH1: reloadShortcut.title()}));
      }
    }
  }

  override elementsToRestoreScrollPositionsFor(): Element[] {
    return this.networkLogView.elementsToRestoreScrollPositionsFor();
  }

  override performUpdate(): void {
    this.#toolbarView(
        {
          isSidebarOpen: this.#isSidebarOpen,
          showSettingsPane: this.#showSettingsPaneSetting.get(),
          showOptionsToGenerateHarWithSensitiveData: this.#showOptionsToGenerateHarWithSensitiveDataSetting.get(),
          filterButton: this.#filterBar.filterButton().element,
          preserveLogSetting: this.#preserveLogSetting,
          disableCacheSetting: this.#disableCacheSetting,
          showSettingsPaneSetting: this.#showSettingsPaneSetting,
          onSearchToggleClick: () => {
            void this.#searchToggleClick();
          },
          onOpenNetworkConditions: () => {
            void UI.ViewManager.ViewManager.instance().showView('network.config');
          },
          onImportHarClick: () => {
            this.#settingsPaneOutput.openFileSelector?.();
          },
          onExportHarSanitized: () => {
            void this.networkLogView.exportAll({sanitize: true});
          },
          onPopulateExportHarMenu: this.#populateExportHarMenu.bind(this),
          progress: this.#exportProgress ?
              {
                title: this.#exportProgress.title ?? '',
                worked: this.#exportProgress.worked,
                totalWork: this.#exportProgress.totalWork,
                onCancel: () => {
                  if (this.#exportProgress) {
                    this.#exportProgress.canceled = true;
                    this.requestUpdate();
                  }
                },
              } :
              null,
        },
        this.#toolbarOutput,
        this.#toolbarContainer,
    );
    this.#settingsPaneView(
        {
          showSettingsPane: this.#showSettingsPaneSetting.get(),
          largeRowsSetting: this.#networkLogLargeRowsSetting,
          groupByFrameSetting: this.#groupByFrameSetting,
          showOverviewSetting: this.#networkLogShowOverviewSetting,
          recordFilmStripSetting: this.networkRecordFilmStripSetting,
          onLoadFromFile: (file: File) => {
            void this.networkLogView.onLoadFromFile(file);
          },
        },
        this.#settingsPaneOutput,
        this.#settingsPaneContainer,
    );
  }

  override wasShown(): void {
    super.wasShown();
    UI.Context.Context.instance().setFlavor(NetworkPanel, this);
    this.#networkLogShowOverviewSetting.addChangeListener(this.#toggleShowOverview, this);
    this.#networkLogLargeRowsSetting.addChangeListener(this.#toggleLargerRequests, this);
    this.networkRecordFilmStripSetting.addChangeListener(this.#toggleRecordFilmStrip, this);
    this.#showSettingsPaneSetting.addChangeListener(this.requestUpdate, this);
    this.#showOptionsToGenerateHarWithSensitiveDataSetting.addChangeListener(this.requestUpdate, this);
    this.recordLogSetting.addChangeListener(this.#onRecordLogSettingChanged);
    this.toggleRecord(this.recordLogSetting.get());
    this.#toggleShowOverview();
    this.#toggleRecordFilmStrip();
    this.#updateUI();
    this.requestUpdate();

    // Record the network tool load time after the panel has loaded.
    UI.UIUserMetrics.UIUserMetrics.instance().panelLoaded('network', 'DevTools.Launch.Network');
  }

  override willHide(): void {
    this.#networkLogShowOverviewSetting.removeChangeListener(this.#toggleShowOverview, this);
    this.#networkLogLargeRowsSetting.removeChangeListener(this.#toggleLargerRequests, this);
    this.networkRecordFilmStripSetting.removeChangeListener(this.#toggleRecordFilmStrip, this);
    this.#showSettingsPaneSetting.removeChangeListener(this.requestUpdate, this);
    this.#showOptionsToGenerateHarWithSensitiveDataSetting.removeChangeListener(this.requestUpdate, this);
    this.recordLogSetting.removeChangeListener(this.#onRecordLogSettingChanged);
    UI.Context.Context.instance().setFlavor(NetworkPanel, null);
    super.willHide();
  }

  revealAndHighlightRequest(request: SDK.NetworkRequest.NetworkRequest): void {
    this.hideRequestPanel();
    if (request) {
      this.networkLogView.revealAndHighlightRequest(request);
    }
  }

  revealAndHighlightRequestWithId(request: NetworkForward.NetworkRequestId.NetworkRequestId): void {
    this.hideRequestPanel();
    if (request) {
      this.networkLogView.revealAndHighlightRequestWithId(request);
    }
  }

  async selectAndActivateRequest(request: SDK.NetworkRequest.NetworkRequest,
                                 shownTab?: NetworkForward.UIRequestLocation.UIRequestTabs,
                                 options?: NetworkForward.UIRequestLocation.FilterOptions):
      Promise<NetworkItemView|null> {
    await UI.ViewManager.ViewManager.instance().showView('network');
    this.networkLogView.selectRequest(request, options);
    this.showRequestPanel(shownTab);
    this.networkLogView.revealAndHighlightRequest(request);
    return this.networkItemView;
  }

  #handleFilterChanged(): void {
    this.hideRequestPanel();
  }

  // Accessed in web_tests.

  // Used by legacy Blink web tests.
  onRequestSelected(event: Common.EventTarget.EventTargetEvent<SDK.NetworkRequest.NetworkRequest|null>): void {
    const request = event.data;
    this.#currentRequest = request;
    this.#networkOverview.setHighlightedRequest(request);
    this.#updateNetworkItemView();
    UI.Context.Context.instance().setFlavor(SDK.NetworkRequest.NetworkRequest, request);
  }

  #onRequestActivated(event: Common.EventTarget.EventTargetEvent<RequestActivatedEvent>): void {
    const {showPanel, tab, takeFocus} = event.data;
    if (showPanel === RequestPanelBehavior.ShowPanel) {
      this.showRequestPanel(tab, takeFocus);
    } else if (showPanel === RequestPanelBehavior.HidePanel) {
      this.hideRequestPanel();
    }
  }

  // Accessed in web_tests.
  showRequestPanel(shownTab?: NetworkForward.UIRequestLocation.UIRequestTabs, takeFocus?: boolean): void {
    if (this.#splitWidget.showMode() === UI.SplitWidget.ShowMode.BOTH && !shownTab && !takeFocus) {
      // If panel is already shown, and we are not forcing a specific tab, return.
      return;
    }
    this.#clearNetworkItemView();
    if (this.#currentRequest) {
      const networkItemView = this.#createNetworkItemView(shownTab);
      if (networkItemView && takeFocus) {
        networkItemView.focus();
      }
    }
    this.#updateUI();
  }

  hideRequestPanel(): void {
    this.#clearNetworkItemView();
    this.#showRequestPanel = false;
    this.#splitWidget.hideMain();
    this.#updateUI();
  }

  #updateNetworkItemView(): void {
    if (this.#showRequestPanel) {
      this.#clearNetworkItemView();
      this.#createNetworkItemView();
      this.#updateUI();
    }
  }

  #clearNetworkItemView(): void {
    if (this.networkItemView) {
      this.networkItemView.detach();
      this.networkItemView = null;
    }
  }
  #createNetworkItemView(initialTab?: NetworkForward.UIRequestLocation.UIRequestTabs): NetworkItemView|undefined {
    if (!this.#currentRequest) {
      return;
    }
    this.networkItemView = new NetworkItemView(this.#currentRequest, this.networkLogView.timeCalculator(), initialTab);
    this.#showRequestPanel = true;
    this.networkItemView.show(this.#detailsWidget.element);
    this.#splitWidget.showBoth();
    return this.networkItemView;
  }

  #updateUI(): void {
    if (this.#detailsWidget) {
      this.#detailsWidget.element.classList.toggle('network-details-view-tall-header',
                                                   this.#networkLogLargeRowsSetting.get());
    }
    if (this.networkLogView) {
      this.networkLogView.switchViewMode(!this.#splitWidget.isResizable());
    }
  }

  appendApplicableItems(this: NetworkPanel, event: Event, contextMenu: UI.ContextMenu.ContextMenu,
                        target: SDK.NetworkRequest.NetworkRequest|SDK.Resource.Resource|
                        Workspace.UISourceCode.UISourceCode|SDK.TraceObject.RevealableNetworkRequest): void {
    const appendRevealItem = (request: SDK.NetworkRequest.NetworkRequest): void => {
      contextMenu.revealSection().appendItem(i18nString(UIStrings.openInNetworkPanel),
                                             () => UI.ViewManager.ViewManager.instance()
                                                       .showView('network')
                                                       .then(this.networkLogView.resetFilter.bind(this.networkLogView))
                                                       .then(this.revealAndHighlightRequest.bind(this, request)),
                                             {jslogContext: 'reveal-in-network'});
    };
    const appendRevealItemMissingData = (): void => {
      contextMenu.revealSection().appendItem(i18nString(UIStrings.openInNetworkPanelMissingRequest), () => {}, {
        disabled: true,
        jslogContext: 'reveal-in-network',
      });
    };
    const appendRevealItemAndSelect = (request: SDK.TraceObject.RevealableNetworkRequest): void => {
      contextMenu.revealSection().appendItem(
          i18nString(UIStrings.openInNetworkPanel),
          () => UI.ViewManager.ViewManager.instance()
                    .showView('network')
                    .then(this.networkLogView.resetFilter.bind(this.networkLogView))
                    .then(this.selectAndActivateRequest.bind(
                        this, request.networkRequest, NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT,
                        /* FilterOptions= */ undefined)),
          {jslogContext: 'timeline.reveal-in-network'});
    };

    if ((event.target as Node).isSelfOrDescendant(this.element)) {
      return;
    }

    if (target instanceof SDK.Resource.Resource) {
      if (target.request) {
        appendRevealItem(target.request);
      } else {
        appendRevealItemMissingData();
      }
      return;
    }
    if (target instanceof Workspace.UISourceCode.UISourceCode) {
      const resource = SDK.ResourceTreeModel.ResourceTreeModel.resourceForURL(
          SDK.TargetManager.TargetManager.instance(), target.url());
      if (resource?.request) {
        appendRevealItem(resource.request);
      } else {
        appendRevealItemMissingData();
      }
      return;
    }
    if (target instanceof SDK.TraceObject.RevealableNetworkRequest) {
      appendRevealItemAndSelect(target);
      return;
    }

    if (this.networkItemView && this.networkItemView.isShowing() && this.networkItemView.request() === target) {
      return;
    }

    appendRevealItem(target);
  }

  #onFilmFrameSelected(event: Common.EventTarget.EventTargetEvent<number>): void {
    const timestamp = event.data;
    this.#overviewPane.setWindowTimes(Trace.Types.Timing.Milli(0), Trace.Types.Timing.Milli(timestamp));
    this.#updateNetworkLogWindow(0, timestamp);
  }

  #onFilmFrameEnter(event: Common.EventTarget.EventTargetEvent<number>): void {
    const timestamp = event.data;
    this.#networkOverview.selectFilmStripFrame(timestamp);
    this.networkLogView.selectFilmStripFrame(timestamp / 1000);
  }

  #onFilmFrameExit(): void {
    this.#networkOverview.clearFilmStripFrame();
    this.networkLogView.clearFilmStripFrame();
  }

  #onUpdateRequest(event: Common.EventTarget.EventTargetEvent<{request: SDK.NetworkRequest.NetworkRequest}>): void {
    const {request} = event.data;
    this.#calculator.updateBoundaries(request);
    // FIXME: Unify all time units across the frontend!
    this.#overviewPane.setBounds(Trace.Types.Timing.Milli(this.#calculator.minimumBoundary() * 1000),
                                 Trace.Types.Timing.Milli(this.#calculator.maximumBoundary() * 1000));
    this.#networkOverview.updateRequest(request);
  }

  resolveLocation(locationName: string): UI.View.ViewLocation|null {
    if (locationName === 'network-sidebar') {
      return this.#sidebarLocation;
    }
    return null;
  }
}

export class RequestRevealer implements Common.Revealer.Revealer<SDK.NetworkRequest.NetworkRequest> {
  reveal(request: SDK.NetworkRequest.NetworkRequest): Promise<void> {
    const panel = NetworkPanel.instance();
    return UI.ViewManager.ViewManager.instance().showView('network').then(
        panel.revealAndHighlightRequest.bind(panel, request));
  }
}

export class RequestIdRevealer implements Common.Revealer.Revealer<NetworkForward.NetworkRequestId.NetworkRequestId> {
  reveal(requestId: NetworkForward.NetworkRequestId.NetworkRequestId): Promise<void> {
    const panel = NetworkPanel.instance();
    return UI.ViewManager.ViewManager.instance().showView('network').then(
        panel.revealAndHighlightRequestWithId.bind(panel, requestId));
  }
}

export class NetworkLogWithFilterRevealer implements
    Common.Revealer
        .Revealer<PanelCommon.ExtensionServer.RevealableNetworkRequestFilter|NetworkForward.UIFilter.UIRequestFilter> {
  reveal(request: PanelCommon.ExtensionServer.RevealableNetworkRequestFilter|
         NetworkForward.UIFilter.UIRequestFilter): Promise<void> {
    if ('filters' in request) {
      return NetworkPanel.revealAndFilter(request.filters);
    }
    return NetworkPanel.revealAndFilter(request.filter ? [{filterType: null, filterValue: request.filter}] : []);
  }
}

export class FilmStripRecorder implements Tracing.TracingManager.TracingManagerClient {
  #tracingManager: Tracing.TracingManager.TracingManager|null = null;
  #resourceTreeModel: SDK.ResourceTreeModel.ResourceTreeModel|null = null;
  readonly #timeCalculator: NetworkTimeCalculator.NetworkTimeCalculator;
  readonly #filmStripView: PerfUI.FilmStripView.FilmStripView;
  #callback: ((filmStrip: Trace.Extras.FilmStrip.Data) => void)|null = null;
  // Used to fetch screenshots of the page load and show them in the panel.
  #traceEngine: Trace.TraceModel.Model = Trace.TraceModel.Model.createWithSubsetOfHandlers({
    Screenshots: Trace.Handlers.ModelHandlers.Screenshots,
  });
  #collectedTraceEvents: Trace.Types.Events.Event[] = [];

  constructor(
      timeCalculator: NetworkTimeCalculator.NetworkTimeCalculator,
      filmStripView: PerfUI.FilmStripView.FilmStripView,
  ) {
    this.#timeCalculator = timeCalculator;
    this.#filmStripView = filmStripView;
  }

  traceEventsCollected(events: Trace.Types.Events.Event[]): void {
    this.#collectedTraceEvents.push(...events);
  }

  async tracingComplete(): Promise<void> {
    if (!this.#tracingManager) {
      return;
    }
    this.#tracingManager = null;
    const events = this.#collectedTraceEvents;
    this.#collectedTraceEvents = [];
    await this.#traceEngine.parse(events);

    const data = this.#traceEngine.parsedTrace(this.#traceEngine.size() - 1)?.data as
            Trace.Extras.FilmStrip.HandlerDataWithScreenshots |
        null;
    if (!data) {
      return;
    }
    const zeroTimeInSeconds = Trace.Types.Timing.Seconds(this.#timeCalculator.minimumBoundary());
    const filmStrip =
        Trace.Extras.FilmStrip.fromHandlerData(data, Trace.Helpers.Timing.secondsToMicro(zeroTimeInSeconds));

    // Delete the parsed trace and reset the processor so previous recordings
    // are not retained and the recorder is ready for the next reload.
    this.#traceEngine.deleteTraceByIndex(this.#traceEngine.size() - 1);
    this.#traceEngine.resetProcessor();

    if (this.#callback) {
      this.#callback(filmStrip);
    }
    this.#callback = null;

    if (this.#resourceTreeModel) {
      this.#resourceTreeModel.resumeReload();
    }
    this.#resourceTreeModel = null;
  }

  tracingBufferUsage(): void {
  }

  eventsRetrievalProgress(_progress: number): void {
  }

  startRecording(): void {
    this.#collectedTraceEvents = [];
    this.#filmStripView.reset();
    this.#filmStripView.setStatusText(i18nString(UIStrings.recordingFrames));
    const tracingManager =
        SDK.TargetManager.TargetManager.instance().scopeTarget()?.model(Tracing.TracingManager.TracingManager);
    if (this.#tracingManager || !tracingManager) {
      return;
    }

    this.#tracingManager = tracingManager;
    this.#resourceTreeModel = this.#tracingManager.target().model(SDK.ResourceTreeModel.ResourceTreeModel);
    void this.#tracingManager.start(this, ['-*', ...Trace.Types.Events.OptionalCategories.Screenshot].join(','));

    Host.userMetrics.actionTaken(Host.UserMetrics.Action.FilmStripStartedRecording);
  }

  isRecording(): boolean {
    return Boolean(this.#tracingManager);
  }

  stopRecording(callback: (filmStrip: Trace.Extras.FilmStrip.Data) => void): void {
    if (!this.#tracingManager) {
      return;
    }

    this.#tracingManager.stop();
    if (this.#resourceTreeModel) {
      this.#resourceTreeModel.suspendReload();
    }
    this.#callback = callback;
    this.#filmStripView.setStatusText(i18nString(UIStrings.fetchingFrames));
  }
}

export class ActionDelegate implements UI.ActionRegistration.ActionDelegate {
  handleAction(context: UI.Context.Context, actionId: string): boolean {
    const panel = context.flavor(NetworkPanel);
    if (panel === null) {
      return false;
    }
    switch (actionId) {
      case 'network.toggle-recording': {
        panel.toggleRecord(!panel.recordLogSetting.get());
        return true;
      }
      case 'network.hide-request-details': {
        if (!panel.networkItemView) {
          return false;
        }
        panel.hideRequestPanel();
        panel.networkLogView.resetFocus();
        return true;
      }
      case 'network.search': {
        const selection = UI.InspectorView.InspectorView.instance().element.window().getSelection();
        if (!selection) {
          return false;
        }
        let queryCandidate = '';
        if (selection.rangeCount) {
          queryCandidate = selection.toString().replace(/\r?\n.*/, '');
        }
        void SearchNetworkView.openSearch(queryCandidate);
        return true;
      }
      case 'network.clear': {
        Logs.NetworkLog.NetworkLog.instance().reset(true);
        return true;
      }
    }
    return false;
  }
}

export class RequestLocationRevealer implements
    Common.Revealer.Revealer<NetworkForward.UIRequestLocation.UIRequestLocation> {
  async reveal(location: NetworkForward.UIRequestLocation.UIRequestLocation): Promise<void> {
    const view =
        await NetworkPanel.instance().selectAndActivateRequest(location.request, location.tab, location.filterOptions);
    if (!view) {
      return;
    }
    if (location.searchMatch) {
      const {lineNumber, columnNumber, matchLength} = location.searchMatch;
      const revealPosition = {
        from: {lineNumber, columnNumber},
        to: {lineNumber, columnNumber: columnNumber + matchLength},
      };
      await view.revealResponseBody(revealPosition);
    }
    if (location.header) {
      view.revealHeader(location.header.section, location.header.header?.name);
    }
  }
}

export class NetworkThrottlingRevealer implements
    Common.Revealer.Revealer<SDK.NetworkManager.RevealableNetworkThrottling> {
  async reveal(): Promise<void> {
    const panel = NetworkPanel.instance();
    await UI.ViewManager.ViewManager.instance().showView('network');
    await panel.updateComplete;
    panel.revealNetworkThrottling();
  }
}

let searchNetworkViewInstance: SearchNetworkView;

export class SearchNetworkView extends Search.SearchView.SearchView {
  private constructor() {
    super('network');
  }

  static instance(opts: {
    forceNew: boolean|null,
  } = {forceNew: null}): SearchNetworkView {
    const {forceNew} = opts;
    if (!searchNetworkViewInstance || forceNew) {
      searchNetworkViewInstance = new SearchNetworkView();
    }

    return searchNetworkViewInstance;
  }

  static async openSearch(query: string, searchImmediately?: boolean): Promise<Search.SearchView.SearchView> {
    await UI.ViewManager.ViewManager.instance().showView('network.search-network-tab');
    const searchView = SearchNetworkView.instance();
    searchView.toggle(query, Boolean(searchImmediately));
    return searchView;
  }

  override createScope(): Search.SearchScope.SearchScope {
    return new NetworkSearchScope(Logs.NetworkLog.NetworkLog.instance());
  }
}
