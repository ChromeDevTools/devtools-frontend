// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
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
import * as NetworkForward from '../../panels/network/forward/forward.js';
import * as Tracing from '../../services/tracing/tracing.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as PerfUI from '../../ui/legacy/components/perf_ui/perf_ui.js';
import * as UI from '../../ui/legacy/legacy.js';
import { Directives, html, nothing, render } from '../../ui/lit/lit.js';
import * as Settings from '../../ui/settings/settings.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import * as MobileThrottling from '../mobile_throttling/mobile_throttling.js';
import * as Search from '../search/search.js';
import { NetworkItemView } from './NetworkItemView.js';
import { NetworkLogView } from './NetworkLogView.js';
import { NetworkOverview } from './NetworkOverview.js';
import networkPanelStyles from './networkPanel.css.js';
import { NetworkSearchScope } from './NetworkSearchScope.js';
const { bindToAction, bindToSetting } = UI.UIUtils;
const { widget, widgetRef } = UI.Widget;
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
};
const str_ = i18n.i18n.registerUIStrings('panels/network/NetworkPanel.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
let networkPanelInstance;
const BACKEND_LINKING_PLACEHOLDERS = NetworkForward.BackendLinking.BACKEND_LINKING_PLACEHOLDERS;
const backendLinkingRulesSettingDescriptor = NetworkForward.BackendLinking.backendLinkingRulesSettingDescriptor;
export class BackendLinking {
    #setting;
    rules = [];
    constructor(setting) {
        this.#setting = setting;
        this.#setting.addChangeListener(this.#rulesChanged.bind(this));
        this.#rulesChanged();
    }
    #rulesChanged() {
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
            }
            catch {
            }
        }
    }
    getLink(request) {
        if (!Root.Runtime.hostConfig.devToolsNetworkBackendLinking?.enabled) {
            return null;
        }
        const devtoolsDebugIdTiming = request.serverTimings?.find(timing => timing.metric.toLowerCase() === 'devtools-debug-id' && timing.description);
        const traceParentTiming = request.serverTimings?.find(timing => timing.metric.toLowerCase() === 'traceparent' && timing.description);
        const traceParentTimingData = traceParentTiming?.description?.split('-');
        const traceParentHeader = request.responseHeaderValue('traceparent');
        const traceParentHeaderData = traceParentHeader?.split('-');
        const placeholderValues = {};
        if (traceParentTimingData && traceParentTimingData.length >= 4) {
            placeholderValues['${traceId}'] = traceParentTimingData[1];
            placeholderValues['${spanId}'] = traceParentTimingData[2];
        }
        else if (traceParentHeaderData && traceParentHeaderData.length >= 4) {
            placeholderValues['${traceId}'] = traceParentHeaderData[1];
            placeholderValues['${spanId}'] = traceParentHeaderData[2];
        }
        else {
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
                    backendLink.replaceAll(placeholder, () => encodeURIComponent(placeholderValues[placeholder]));
            }
            try {
                return { label: rule.label, url: new URL(backendLink) };
            }
            catch {
                continue;
            }
        }
        return null;
    }
}
function isSidebarOpenInSplitSetting(settingName) {
    const state = Common.Settings.Settings.instance().createSetting(settingName, {}).get();
    const showMode = state.vertical?.showMode ?? state.horizontal?.showMode;
    return showMode === "Both" /* UI.SplitWidget.ShowMode.BOTH */;
}
function setSidebarOpenInSplitSetting(settingName, open) {
    const setting = Common.Settings.Settings.instance().createSetting(settingName, {});
    const state = setting.get();
    const vertical = {
        size: state.vertical?.size ?? 0,
        showMode: open ? "Both" /* UI.SplitWidget.ShowMode.BOTH */ : "OnlyMain" /* UI.SplitWidget.ShowMode.ONLY_MAIN */,
    };
    setting.set({ ...state, vertical });
}
function renderToolbar(input, output, onFilterButtonContainer) {
    const toolbarBtn = (iconName, title, jslogContext) => ({
        variant: "toolbar" /* Buttons.Button.Variant.TOOLBAR */,
        iconName,
        title,
        accessibleLabel: title,
        jslogContext,
    });
    // clang-format off
    return html `
    <devtools-toolbar role="presentation" wrappable jslog=${VisualLogging.toolbar('network-main')}>
      <devtools-button ${bindToAction('network.toggle-recording')}></devtools-button>
      <devtools-button ${bindToAction('network.clear')}></devtools-button>
      <div class="toolbar-divider"></div>
      <span style="display: contents" ${Directives.ref(onFilterButtonContainer)}></span>
      <devtools-button
          .data=${{
        variant: "icon_toggle" /* Buttons.Button.Variant.ICON_TOGGLE */,
        iconName: 'search',
        toggledIconName: 'search',
        toggleType: "primary-toggle" /* Buttons.Button.ToggleType.PRIMARY */,
        toggled: input.isSidebarOpen,
        toggleOnClick: false,
        title: i18nString(UIStrings.search),
        accessibleLabel: i18nString(UIStrings.search),
    }}
          jslog=${VisualLogging.toggle('search').track({ click: true })}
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
      ${input.showOptionsToGenerateHarWithSensitiveData ? html `
        <devtools-menu-button icon-name="download"
            .accessibleLabel=${i18nString(UIStrings.exportHar)} .jslogContext=${'export-har-menu'}
            .populateMenuCall=${input.onPopulateExportHarMenu}></devtools-menu-button>
      ` : html `
        <devtools-button .data=${toolbarBtn('download', i18nString(UIStrings.exportHarSanitized), 'export-har')}
            @click=${input.onExportHarSanitized}></devtools-button>
      `}
    </devtools-toolbar>
    <devtools-toolbar role="presentation">
      ${input.progress ? html `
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
        variant: "icon_toggle" /* Buttons.Button.Variant.ICON_TOGGLE */,
        iconName: 'gear',
        toggledIconName: 'gear-filled',
        toggleType: "primary-toggle" /* Buttons.Button.ToggleType.PRIMARY */,
        toggled: input.showSettingsPane,
        toggleOnClick: false,
        title: i18nString(UIStrings.networkSettings),
        accessibleLabel: i18nString(UIStrings.networkSettings),
    }}
          jslog=${VisualLogging.toggle('network-settings').track({ click: true })}
          ${bindToSetting(input.showSettingsPaneSetting, { jslog: false })}></devtools-button>
    </devtools-toolbar>`;
    // clang-format on
}
function renderSettingsPane(input, output) {
    // clang-format off
    return html `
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
        @click=${(event) => {
        if (event.target instanceof HTMLInputElement) {
            event.target.value = '';
        }
    }}
        @change=${(event) => {
        if (event.target instanceof HTMLInputElement && event.target.files?.length) {
            input.onLoadFromFile(event.target.files[0]);
        }
    }}>`;
    // clang-format on
}
class NetworkFilterBar extends UI.FilterBar.FilterBar {
    constructor(element) {
        super('network-panel', true, element);
    }
}
class NetworkOverviewPane extends PerfUI.TimelineOverviewPane.TimelineOverviewPane {
    #controls = [];
    #bounds = null;
    constructor(element) {
        super(element, PerfUI.TimelineOverviewPane.DEFAULT_VIEW, 'network');
    }
    set controls(controls) {
        if (this.#controls === controls) {
            return;
        }
        this.#controls = controls;
        this.setOverviewControls(controls);
    }
    set bounds(bounds) {
        if (this.#bounds === bounds) {
            return;
        }
        this.#bounds = bounds;
        if (bounds) {
            this.setBounds(bounds.min, bounds.max);
        }
    }
}
const initializedSidebarPanes = new WeakSet();
export const DEFAULT_VIEW = (input, output, target) => {
    if (!input.showRequestPanel || !input.requestDetailsConfig) {
        output.focusNetworkItemView = undefined;
    }
    if (!input.showOverview) {
        output.setOverviewWindowTimes = undefined;
        output.resetOverviewPane = undefined;
    }
    let filterButtonContainer;
    let currentFilterBar;
    let currentLogView;
    const syncFilterBar = () => {
        if (filterButtonContainer && currentFilterBar) {
            const buttonElement = currentFilterBar.filterButton().element;
            if (buttonElement.parentElement !== filterButtonContainer) {
                filterButtonContainer.replaceChildren(buttonElement);
            }
        }
        if (currentLogView && currentFilterBar) {
            currentLogView.filterBar = currentFilterBar;
        }
    };
    // clang-format off
    render(html `
    <style>${networkPanelStyles}</style>
    <devtools-split-view autofocus direction="column" sidebar-position="first" name="network-panel-sidebar-state"
        sidebar-initial-size="225" show=${input.isSidebarOpen ? 'both' : 'main'}
        @change=${(event) => {
        if (event.target === event.currentTarget && event instanceof CustomEvent) {
            input.onSidebarSplitChange(event.detail === "Both" /* UI.SplitWidget.ShowMode.BOTH */);
        }
    }}>
      <devtools-tabbed-pane slot="sidebar" class="network-tabbed-pane"
          ${widgetRef(UI.TabbedPane.TabbedPane, tabbedPane => {
        if (!initializedSidebarPanes.has(tabbedPane)) {
            initializedSidebarPanes.add(tabbedPane);
            tabbedPane.setMinimumSize(100, 25);
            const closeSidebar = new UI.UIUtils.DevToolsCloseButton();
            closeSidebar.setAccessibleName(i18nString(UIStrings.close));
            closeSidebar.addEventListener('click', () => input.onSidebarSplitChange(false));
            tabbedPane.rightToolbar().appendToolbarItem(new UI.Toolbar.ToolbarItem(closeSidebar));
        }
        output.createSidebarTabbedLocation = (viewManager, revealCallback) => viewManager.createTabbedLocation(revealCallback, 'network-sidebar', true, undefined, {
            tabbedPaneFactory: () => tabbedPane,
        });
    })}
          @keydown=${(event) => {
        if (event.key === Platform.KeyboardUtilities.ESCAPE_KEY && !event.isComposing) {
            input.onSidebarSplitChange(false, /* fromEscape */ true);
            event.consume(true);
            void VisualLogging.logKeyDown(event.currentTarget, event, 'hide-sidebar');
        }
    }}>
      </devtools-tabbed-pane>
      <div slot="main" class="vbox flex-auto" autofocus ${widget(UI.Widget.VBox)}>
        <div class="network-toolbar-container" role="toolbar">
          ${renderToolbar(input, output, el => {
        filterButtonContainer = el instanceof HTMLElement ? el : undefined;
        syncFilterBar();
    })}
        </div>
        <devtools-widget autofocus
            ${widget(NetworkFilterBar)}
            @Changed=${input.onFilterChanged}
            ${widgetRef(NetworkFilterBar, filterBar => {
        currentFilterBar = filterBar;
        output.focusFilterBar = () => filterBar.focus();
        syncFilterBar();
    })}>
        </devtools-widget>
        ${renderSettingsPane(input, output)}
        <div class="network-film-strip-placeholder">
          ${input.showFilmStrip ? html `
            <devtools-widget class="network-film-strip"
                jslog=${VisualLogging.section('film-strip')}
                ${widget(PerfUI.FilmStripView.FilmStripView, {
        model: input.filmStripModel,
        statusText: input.filmStripStatusText,
    })}
                @FrameSelected=${(event) => input.onFilmFrameSelected(event.detail)}
                @FrameEnter=${(event) => input.onFilmFrameEnter(event.detail)}
                @FrameExit=${() => input.onFilmFrameExit()}>
            </devtools-widget>` : nothing}
        </div>
        ${input.showOverview ? html `
          <div
              ${widget(NetworkOverviewPane, {
        controls: input.overviewControls,
        bounds: input.overviewBounds,
    })}
              ${widgetRef(NetworkOverviewPane, overviewPane => {
        output.setOverviewWindowTimes = (startTime, endTime) => overviewPane.setWindowTimes(startTime, endTime);
        output.resetOverviewPane = () => overviewPane.reset();
    })}
              @OverviewPaneWindowChanged=${(event) => input.onOverviewWindowChanged(event.detail.startTime, event.detail.endTime)}>
          </div>` : nothing}
        <devtools-split-view direction="column" sidebar-position="first"
            name="network-panel-split-view-state" show=${input.showRequestPanel ? 'both' : 'sidebar'}>
          <devtools-widget slot="sidebar" id="network-container"
              ${widget(NetworkLogView, {
        createProgressIndicator: input.createProgressIndicator,
        recordingState: input.recording,
        compactMode: input.showRequestPanel,
    })}
              ${widgetRef(NetworkLogView, logView => {
        currentLogView = logView;
        output.setTextFilterValue = val => logView.setTextFilterValue(val);
        output.setNetworkLogWindow = (start, end) => logView.setWindow(start, end);
        output.addFilmStripFrames = timestamps => logView.addFilmStripFrames(timestamps);
        output.selectFilmStripFrame = time => logView.selectFilmStripFrame(time);
        output.clearFilmStripFrame = () => logView.clearFilmStripFrame();
        output.resetFilter = () => logView.resetFilter();
        output.resetNetworkLogFocus = () => logView.resetFocus();
        output.selectRequest = (req, opts) => logView.selectRequest(req, opts);
        output.revealAndHighlightRequest = req => logView.revealAndHighlightRequest(req);
        output.revealAndHighlightRequestWithId = id => logView.revealAndHighlightRequestWithId(id);
        output.importHarFile = file => logView.onLoadFromFile(file);
        output.exportHar = opts => logView.exportAll(opts);
        output.getScrollableElements = () => logView.elementsToRestoreScrollPositionsFor();
        output.getTimeCalculator = () => logView.timeCalculator();
        syncFilterBar();
    })}
              @RequestSelected=${(event) => input.onRequestSelected(event.detail)}
              @RequestActivated=${(event) => input.onRequestActivated(event.detail)}>
          </devtools-widget>
          <devtools-widget slot="main"
              class="network-details-view ${input.largeRows ? 'network-details-view-tall-header' : ''}"
              ${widget(UI.Widget.VBox)}>
            ${input.showRequestPanel && input.requestDetailsConfig ? html `
              <devtools-widget
                  ${widget(NetworkItemView, {
        config: input.requestDetailsConfig,
    })}
                  ${widgetRef(NetworkItemView, itemView => {
        output.focusNetworkItemView = () => itemView.focus();
    })}>
              </devtools-widget>` : nothing}
          </devtools-widget>
        </devtools-split-view>
      </div>
    </devtools-split-view>
  `, target);
    // clang-format on
};
export class NetworkPanel extends UI.Panel.Panel {
    #networkLogShowOverviewSetting;
    #networkLogLargeRowsSetting;
    // TODO(bmeurer): Still accessed in web_tests.
    networkRecordFilmStripSetting;
    #showSettingsPaneSetting;
    #groupByFrameSetting;
    #disableCacheSetting;
    #showOptionsToGenerateHarWithSensitiveDataSetting;
    #preserveLogSetting;
    #toggleRecordAction;
    #pendingStopTimer;
    #filmStripRecorder = null;
    #filmStripModel = null;
    #filmStripStatusText = '';
    #showFilmStrip = false;
    #currentRequest = null;
    #initialRequestTab;
    #requestSelectionRevision = 0;
    #networkOverview;
    #overviewControls;
    #overviewBounds = null;
    #calculator;
    #sidebarLocation;
    #exportProgress = null;
    #fallbackNetworkLogView;
    recordLogSetting;
    #recording = false;
    #displayScreenshotDelay;
    backendLinking;
    #isSidebarOpen;
    #showRequestPanel = false;
    #hasRenderedOnce = false;
    #hasPendingViewSync = false;
    #view;
    #viewOutput = {};
    #createProgressIndicatorBound = () => this.#createExportProgress();
    #onRecordLogSettingChanged = ({ data }) => {
        this.toggleRecord(data);
    };
    // TODO(bmeurer): Revisit once Blink web_tests are migrated. Web tests synchronously inspect
    // these legacy child-widget getters immediately after mutating settings or calling
    // showRequestPanel()/hideRequestPanel() without awaiting updateComplete.
    #flushPendingUpdateForWebTests() {
        if (this.#hasPendingViewSync && this.isShowing()) {
            this.performUpdate();
        }
    }
    // Accessed in web_tests.
    get networkItemView() {
        this.#flushPendingUpdateForWebTests();
        const el = this.contentElement.querySelector('.network-details-view > devtools-widget');
        return el?.getWidget() ?? null;
    }
    // Accessed in web_tests.
    get filmStripView() {
        this.#flushPendingUpdateForWebTests();
        const el = this.contentElement.querySelector('.network-film-strip');
        return el?.getWidget() ?? null;
    }
    // Accessed in web_tests.
    get overviewPane() {
        this.#flushPendingUpdateForWebTests();
        const el = this.contentElement.querySelector('#network-overview-pane');
        return (el ? UI.Widget.Widget.get(el) : undefined) ?? null;
    }
    // Accessed in web_tests.
    get networkLogView() {
        const mounted = this.#mountedNetworkLogView();
        if (mounted) {
            return mounted;
        }
        if (!this.#fallbackNetworkLogView) {
            this.#fallbackNetworkLogView = new NetworkLogView(new UI.FilterBar.FilterBar('network-panel', true), this.#createProgressIndicatorBound, this.#networkLogLargeRowsSetting);
            this.#fallbackNetworkLogView.setRecording(this.#recording);
            this.#fallbackNetworkLogView.addEventListener("RequestSelected" /* Events.RequestSelected */, this.onRequestSelected, this);
            this.#fallbackNetworkLogView.addEventListener("RequestActivated" /* Events.RequestActivated */, this.#onRequestActivated, this);
        }
        return this.#fallbackNetworkLogView;
    }
    constructor(displayScreenshotDelay = 1000, view = DEFAULT_VIEW) {
        super('network');
        this.#view = view;
        const backendLinkingSetting = Common.Settings.Settings.instance().maybeResolve(backendLinkingRulesSettingDescriptor);
        this.backendLinking = 'setting' in backendLinkingSetting ? new BackendLinking(backendLinkingSetting.setting) : null;
        this.#displayScreenshotDelay = displayScreenshotDelay;
        this.#networkLogShowOverviewSetting =
            Common.Settings.Settings.instance().createSetting('network-log-show-overview', true);
        this.#networkLogLargeRowsSetting =
            Common.Settings.Settings.instance().createSetting('network-log-large-rows', false);
        this.networkRecordFilmStripSetting =
            Common.Settings.Settings.instance().createSetting('network-record-film-strip-setting', false);
        this.#toggleRecordAction = UI.ActionRegistry.ActionRegistry.instance().getAction('network.toggle-recording');
        this.#disableCacheSetting =
            Common.Settings.Settings.instance().resolve(SDK.SDKSettings.cacheDisabledSettingDescriptor);
        this.#showOptionsToGenerateHarWithSensitiveDataSetting = Common.Settings.Settings.instance().resolve(Settings.NetworkSettings.showOptionsToGenerateHarWithSensitiveDataSettingDescriptor);
        this.#groupByFrameSetting =
            Common.Settings.Settings.instance().resolve(Settings.NetworkSettings.groupByFrameSettingDescriptor);
        this.#showSettingsPaneSetting =
            Common.Settings.Settings.instance().createSetting('network-show-settings-toolbar', false);
        this.#networkOverview = new NetworkOverview();
        this.#overviewControls = [this.#networkOverview];
        this.#calculator = new NetworkTimeCalculator.NetworkTransferTimeCalculator();
        this.#isSidebarOpen = isSidebarOpenInSplitSetting('network-panel-sidebar-state');
        this.#preserveLogSetting =
            Common.Settings.Settings.instance().resolve(SDK.SDKSettings.preserveNetworkLogSettingDescriptor);
        this.recordLogSetting =
            Common.Settings.Settings.instance().resolve(Logs.NetworkLog.recordNetworkLogSettingDescriptor);
        this.toggleRecord(this.recordLogSetting.get());
        this.#toggleRecordFilmStrip();
        this.#updateUI();
        SDK.TargetManager.TargetManager.instance().addModelListener(SDK.ResourceTreeModel.ResourceTreeModel, SDK.ResourceTreeModel.Events.WillReloadPage, this.#willReloadPage, this, { scoped: true });
        SDK.TargetManager.TargetManager.instance().addModelListener(SDK.ResourceTreeModel.ResourceTreeModel, SDK.ResourceTreeModel.Events.Load, this.#load, this, { scoped: true });
        Logs.NetworkLog.NetworkLog.instance().addEventListener(Logs.NetworkLog.Events.RequestAdded, this.#onUpdateRequest, this);
        Logs.NetworkLog.NetworkLog.instance().addEventListener(Logs.NetworkLog.Events.RequestUpdated, this.#onUpdateRequest, this);
        Logs.NetworkLog.NetworkLog.instance().addEventListener(Logs.NetworkLog.Events.Reset, this.#onNetworkLogReset, this);
    }
    static instance(opts) {
        if (!networkPanelInstance || opts?.forceNew) {
            networkPanelInstance = new NetworkPanel(opts?.displayScreenshotDelay ?? 1000);
        }
        return networkPanelInstance;
    }
    static async revealAndFilter(filters) {
        const panel = NetworkPanel.instance();
        let filterString = '';
        for (const filter of filters) {
            if (filter.filterType) {
                filterString += `${filter.filterType}:${filter.filterValue} `;
            }
            else {
                filterString += `${filter.filterValue} `;
            }
        }
        await UI.ViewManager.ViewManager.instance().showView('network');
        await panel.updateComplete;
        if (panel.#viewOutput.setTextFilterValue) {
            panel.#viewOutput.setTextFilterValue(filterString);
        }
        else {
            panel.networkLogView.setTextFilterValue(filterString);
        }
        Common.Settings.Settings.instance().createSetting('filter-bar-network-panel-toggled', true).set(true);
        panel.#viewOutput.focusFilterBar?.();
    }
    revealNetworkThrottling() {
        this.#viewOutput.focusAndHighlightThrottling?.();
    }
    async #setSidebarOpen(isOpen) {
        if (this.#isSidebarOpen === isOpen) {
            return;
        }
        this.#isSidebarOpen = isOpen;
        setSidebarOpenInSplitSetting('network-panel-sidebar-state', isOpen);
        this.requestUpdate();
        if (!isOpen) {
            await this.updateComplete;
            this.#viewOutput.focusSearchToggle?.();
        }
    }
    #createExportProgress() {
        const delegate = new Common.Progress.Progress();
        const progress = new Common.Progress.ProgressProxy(delegate, () => {
            if (this.#exportProgress === delegate) {
                this.#exportProgress = null;
                this.requestUpdate();
            }
        }, () => this.requestUpdate());
        this.#exportProgress = delegate;
        this.requestUpdate();
        return progress;
    }
    #populateExportHarMenu(contextMenu) {
        contextMenu.defaultSection().appendItem(i18nString(UIStrings.exportHarSanitized), () => {
            void this.#exportHar({ sanitize: true });
        }, { jslogContext: 'export-har' });
        contextMenu.defaultSection().appendItem(i18nString(UIStrings.exportHarWithSensitiveData), () => {
            void this.#exportHar({ sanitize: false });
        }, { jslogContext: 'export-har-with-sensitive-data' });
    }
    async #exportHar(options) {
        if (this.#viewOutput.exportHar) {
            await this.#viewOutput.exportHar(options);
        }
        else {
            await this.networkLogView.exportAll(options);
        }
    }
    #updateNetworkLogWindow(startTimeMs, endTimeMs) {
        const startTime = Math.max(this.#calculator.minimumBoundary(), startTimeMs / 1000);
        const endTime = Math.min(this.#calculator.maximumBoundary(), endTimeMs / 1000);
        const setWindow = (start, end) => {
            if (this.#viewOutput.setNetworkLogWindow) {
                this.#viewOutput.setNetworkLogWindow(start, end);
            }
            else {
                this.networkLogView.setWindow(start, end);
            }
        };
        if (startTime === this.#calculator.minimumBoundary() && endTime === this.#calculator.maximumBoundary()) {
            // Reset the filters for NetworkLogView when the window is reset
            // to its boundaries. This clears the filters and allows the users
            // to see the incoming requests after they have updated the curtains
            // to be in the edges. (ex: by double clicking on the overview grid)
            setWindow(0, 0);
        }
        else {
            setWindow(startTime, endTime);
        }
    }
    async #searchToggleClick() {
        const action = UI.ActionRegistry.ActionRegistry.instance().getAction('network.search');
        await action.execute();
    }
    toggleRecord(toggled) {
        this.#toggleRecordAction.setToggled(toggled);
        if (this.recordLogSetting.get() !== toggled) {
            this.recordLogSetting.set(toggled);
        }
        this.#recording = toggled;
        this.#fallbackNetworkLogView?.setRecording(toggled);
        if (!toggled && this.#filmStripRecorder) {
            this.#filmStripRecorder.stopRecording(this.#filmStripAvailable.bind(this));
        }
        this.requestUpdate();
    }
    #filmStripAvailable(filmStrip) {
        this.#filmStripModel = filmStrip;
        const timestamps = filmStrip.frames.map(frame => {
            // The network view works in seconds.
            return Trace.Helpers.Timing.microToSeconds(frame.screenshotEvent.ts);
        });
        if (this.#viewOutput.addFilmStripFrames) {
            this.#viewOutput.addFilmStripFrames(timestamps);
        }
        else {
            this.networkLogView.addFilmStripFrames(timestamps);
        }
        this.requestUpdate();
    }
    #onNetworkLogReset(event) {
        const { clearIfPreserved } = event.data;
        if (!this.#preserveLogSetting.get() || clearIfPreserved) {
            this.#calculator.reset();
            this.#overviewBounds = null;
            this.#viewOutput.resetOverviewPane?.();
        }
        if (this.#showFilmStrip) {
            this.#resetFilmStripState();
        }
        this.requestUpdate();
    }
    #willReloadPage() {
        if (this.#pendingStopTimer) {
            clearTimeout(this.#pendingStopTimer);
            this.#pendingStopTimer = undefined;
        }
        if (this.isShowing() && this.#filmStripRecorder) {
            this.#filmStripRecorder.startRecording();
        }
    }
    #load() {
        if (this.#filmStripRecorder?.isRecording()) {
            if (this.#pendingStopTimer) {
                window.clearTimeout(this.#pendingStopTimer);
            }
            this.#pendingStopTimer = window.setTimeout(this.#stopFilmStripRecording.bind(this), this.#displayScreenshotDelay);
        }
    }
    #stopFilmStripRecording() {
        if (this.#filmStripRecorder) {
            this.#filmStripRecorder.stopRecording(this.#filmStripAvailable.bind(this));
        }
        this.#pendingStopTimer = undefined;
    }
    #toggleLargerRequests() {
        this.#updateUI();
    }
    async #toggleShowOverview() {
        this.requestUpdate();
        await this.updateComplete;
        this.doResize();
    }
    #toggleRecordFilmStrip() {
        const toggled = this.networkRecordFilmStripSetting.get();
        if (toggled && !this.#filmStripRecorder) {
            this.#showFilmStrip = true;
            this.#filmStripRecorder = new FilmStripRecorder(() => this.#viewOutput.getTimeCalculator?.() ?? this.#calculator, (statusText, reset) => {
                if (reset) {
                    this.#filmStripModel = null;
                }
                this.#filmStripStatusText = statusText;
                this.requestUpdate();
            });
            this.#resetFilmStripState();
            this.requestUpdate();
        }
        else if (!toggled && this.#filmStripRecorder) {
            this.#showFilmStrip = false;
            this.#filmStripModel = null;
            this.#filmStripRecorder = null;
            this.requestUpdate();
        }
    }
    #resetFilmStripState() {
        const reloadShortcut = UI.ShortcutRegistry.ShortcutRegistry.instance().shortcutsForAction('inspector-main.reload')[0];
        this.#filmStripModel = null;
        this.#filmStripStatusText =
            reloadShortcut ? i18nString(UIStrings.hitSToReloadAndCaptureFilmstrip, { PH1: reloadShortcut.title() }) : '';
    }
    elementsToRestoreScrollPositionsFor() {
        return this.#viewOutput.getScrollableElements?.() ?? this.networkLogView.elementsToRestoreScrollPositionsFor();
    }
    requestUpdate() {
        this.#hasPendingViewSync = true;
        super.requestUpdate();
    }
    performUpdate() {
        this.#hasPendingViewSync = false;
        const showOverview = this.#networkLogShowOverviewSetting.get();
        const requestDetailsConfig = this.#showRequestPanel && this.#currentRequest ? {
            request: this.#currentRequest,
            calculator: this.#viewOutput.getTimeCalculator?.() ?? this.#calculator,
            initialTab: this.#initialRequestTab,
            selectionRevision: this.#requestSelectionRevision,
        } :
            null;
        this.#view({
            recording: this.#recording,
            isSidebarOpen: this.#isSidebarOpen,
            showSettingsPane: this.#showSettingsPaneSetting.get(),
            showOverview,
            overviewControls: this.#overviewControls,
            overviewBounds: this.#overviewBounds,
            showFilmStrip: this.#showFilmStrip,
            filmStripModel: this.#filmStripModel,
            filmStripStatusText: this.#filmStripStatusText,
            showRequestPanel: this.#showRequestPanel,
            requestDetailsConfig,
            largeRows: this.#networkLogLargeRowsSetting.get(),
            showOptionsToGenerateHarWithSensitiveData: this.#showOptionsToGenerateHarWithSensitiveDataSetting.get(),
            preserveLogSetting: this.#preserveLogSetting,
            disableCacheSetting: this.#disableCacheSetting,
            showSettingsPaneSetting: this.#showSettingsPaneSetting,
            largeRowsSetting: this.#networkLogLargeRowsSetting,
            groupByFrameSetting: this.#groupByFrameSetting,
            showOverviewSetting: this.#networkLogShowOverviewSetting,
            recordFilmStripSetting: this.networkRecordFilmStripSetting,
            createProgressIndicator: this.#createProgressIndicatorBound,
            onSidebarSplitChange: (isOpen, fromEscape) => {
                void this.#setSidebarOpen(isOpen);
                if (!isOpen && fromEscape) {
                    UI.InspectorView.InspectorView.maybeGetInspectorViewInstance()?.suppressEscapeDrawerToggle();
                }
            },
            onFilterChanged: () => this.#handleFilterChanged(),
            onOverviewWindowChanged: (startTimeMs, endTimeMs) => this.#updateNetworkLogWindow(startTimeMs, endTimeMs),
            onFilmFrameSelected: timestampMs => this.#onFilmFrameSelected(timestampMs),
            onFilmFrameEnter: timestampMs => this.#onFilmFrameEnter(timestampMs),
            onFilmFrameExit: () => this.#onFilmFrameExit(),
            onRequestSelected: request => this.#handleRequestSelected(request),
            onRequestActivated: event => this.#handleRequestActivated(event),
            onSearchToggleClick: () => {
                void this.#searchToggleClick();
            },
            onOpenNetworkConditions: () => {
                void UI.ViewManager.ViewManager.instance().showView('network.config');
            },
            onImportHarClick: () => {
                this.#viewOutput.openFileSelector?.();
            },
            onLoadFromFile: (file) => {
                if (this.#viewOutput.importHarFile) {
                    void this.#viewOutput.importHarFile(file);
                }
                else {
                    void this.networkLogView.onLoadFromFile(file);
                }
            },
            onExportHarSanitized: () => {
                void this.#exportHar({ sanitize: true });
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
        }, this.#viewOutput, this.contentElement);
        this.#hasRenderedOnce = true;
        this.#disposeFallbackNetworkLogView();
    }
    #mountedNetworkLogView() {
        const el = this.contentElement.querySelector('#network-container');
        return el?.getWidget() ?? null;
    }
    /** Stops the fallback network log view once the view has mounted the real one. */
    #disposeFallbackNetworkLogView() {
        if (!this.#fallbackNetworkLogView || !this.#mountedNetworkLogView()) {
            return;
        }
        this.#fallbackNetworkLogView.removeEventListener("RequestSelected" /* Events.RequestSelected */, this.onRequestSelected, this);
        this.#fallbackNetworkLogView.removeEventListener("RequestActivated" /* Events.RequestActivated */, this.#onRequestActivated, this);
        this.#fallbackNetworkLogView.dispose();
        this.#fallbackNetworkLogView = undefined;
    }
    wasShown() {
        super.wasShown();
        UI.Context.Context.instance().setFlavor(NetworkPanel, this);
        this.#networkLogShowOverviewSetting.addChangeListener(this.#toggleShowOverview, this);
        this.#networkLogLargeRowsSetting.addChangeListener(this.#toggleLargerRequests, this);
        this.networkRecordFilmStripSetting.addChangeListener(this.#toggleRecordFilmStrip, this);
        this.#showSettingsPaneSetting.addChangeListener(this.requestUpdate, this);
        this.#showOptionsToGenerateHarWithSensitiveDataSetting.addChangeListener(this.requestUpdate, this);
        this.recordLogSetting.addChangeListener(this.#onRecordLogSettingChanged);
        this.toggleRecord(this.recordLogSetting.get());
        this.#toggleRecordFilmStrip();
        if (!this.#hasRenderedOnce) {
            // Render synchronously on first show so ViewManager's immediate panel.focus() finds the autofocus filter bar.
            this.performUpdate();
        }
        this.#updateUI();
        // Record the network tool load time after the panel has loaded.
        UI.UIUserMetrics.UIUserMetrics.instance().panelLoaded('network', 'DevTools.Launch.Network');
    }
    willHide() {
        this.#networkLogShowOverviewSetting.removeChangeListener(this.#toggleShowOverview, this);
        this.#networkLogLargeRowsSetting.removeChangeListener(this.#toggleLargerRequests, this);
        this.networkRecordFilmStripSetting.removeChangeListener(this.#toggleRecordFilmStrip, this);
        this.#showSettingsPaneSetting.removeChangeListener(this.requestUpdate, this);
        this.#showOptionsToGenerateHarWithSensitiveDataSetting.removeChangeListener(this.requestUpdate, this);
        this.recordLogSetting.removeChangeListener(this.#onRecordLogSettingChanged);
        UI.Context.Context.instance().setFlavor(NetworkPanel, null);
        super.willHide();
    }
    revealAndHighlightRequest(request) {
        this.hideRequestPanel();
        if (request) {
            if (this.#viewOutput.revealAndHighlightRequest) {
                this.#viewOutput.revealAndHighlightRequest(request);
            }
            else {
                this.networkLogView.revealAndHighlightRequest(request);
            }
        }
    }
    revealAndHighlightRequestWithId(request) {
        this.hideRequestPanel();
        if (request) {
            if (this.#viewOutput.revealAndHighlightRequestWithId) {
                this.#viewOutput.revealAndHighlightRequestWithId(request);
            }
            else {
                this.networkLogView.revealAndHighlightRequestWithId(request);
            }
        }
    }
    async selectAndActivateRequest(request, shownTab, options) {
        await UI.ViewManager.ViewManager.instance().showView('network');
        await this.updateComplete;
        if (this.#viewOutput.selectRequest) {
            this.#viewOutput.selectRequest(request, options);
        }
        else {
            this.networkLogView.selectRequest(request, options);
        }
        this.showRequestPanel(shownTab);
        await this.updateComplete;
        if (this.#viewOutput.revealAndHighlightRequest) {
            this.#viewOutput.revealAndHighlightRequest(request);
        }
        else {
            this.networkLogView.revealAndHighlightRequest(request);
        }
        return this.networkItemView;
    }
    #handleFilterChanged() {
        this.hideRequestPanel();
    }
    // Used by legacy Blink web tests.
    onRequestSelected(event) {
        this.#handleRequestSelected(event.data);
    }
    #handleRequestSelected(request) {
        this.#currentRequest = request;
        this.#networkOverview.setHighlightedRequest(request);
        if (this.#showRequestPanel) {
            this.#initialRequestTab = undefined;
            this.#requestSelectionRevision++;
            this.#updateUI();
        }
        UI.Context.Context.instance().setFlavor(SDK.NetworkRequest.NetworkRequest, request);
    }
    #onRequestActivated(event) {
        this.#handleRequestActivated(event.data);
    }
    #handleRequestActivated(data) {
        const { showPanel, tab, takeFocus } = data;
        if (showPanel === "ShowPanel" /* RequestPanelBehavior.ShowPanel */) {
            this.showRequestPanel(tab, takeFocus);
        }
        else if (showPanel === "HidePanel" /* RequestPanelBehavior.HidePanel */) {
            this.hideRequestPanel();
        }
    }
    // Accessed in web_tests.
    showRequestPanel(shownTab, takeFocus) {
        if (this.#showRequestPanel && !shownTab && !takeFocus) {
            // If panel is already shown, and we are not forcing a specific tab, return.
            return;
        }
        this.#initialRequestTab = shownTab;
        this.#requestSelectionRevision++;
        this.#showRequestPanel = Boolean(this.#currentRequest);
        this.#updateUI();
        if (this.#showRequestPanel && takeFocus) {
            void this.updateComplete.then(() => this.#viewOutput.focusNetworkItemView?.());
        }
    }
    isRequestPanelShown() {
        return this.#showRequestPanel;
    }
    resetNetworkLogFocus() {
        if (this.#viewOutput.resetNetworkLogFocus) {
            this.#viewOutput.resetNetworkLogFocus();
        }
        else {
            this.networkLogView.resetFocus();
        }
    }
    hideRequestPanel() {
        this.#initialRequestTab = undefined;
        this.#showRequestPanel = false;
        this.#updateUI();
    }
    #updateUI() {
        this.#fallbackNetworkLogView?.switchViewMode(!this.#showRequestPanel);
        this.requestUpdate();
    }
    appendApplicableItems(event, contextMenu, target) {
        const resetFilter = () => {
            if (this.#viewOutput.resetFilter) {
                return this.#viewOutput.resetFilter();
            }
            return this.networkLogView.resetFilter();
        };
        const appendRevealItem = (request) => {
            contextMenu.revealSection().appendItem(i18nString(UIStrings.openInNetworkPanel), () => UI.ViewManager.ViewManager.instance()
                .showView('network')
                .then(() => this.updateComplete)
                .then(resetFilter)
                .then(this.revealAndHighlightRequest.bind(this, request)), { jslogContext: 'reveal-in-network' });
        };
        const appendRevealItemMissingData = () => {
            contextMenu.revealSection().appendItem(i18nString(UIStrings.openInNetworkPanelMissingRequest), () => { }, {
                disabled: true,
                jslogContext: 'reveal-in-network',
            });
        };
        const appendRevealItemAndSelect = (request) => {
            contextMenu.revealSection().appendItem(i18nString(UIStrings.openInNetworkPanel), () => UI.ViewManager.ViewManager.instance()
                .showView('network')
                .then(() => this.updateComplete)
                .then(resetFilter)
                .then(this.selectAndActivateRequest.bind(this, request.networkRequest, "headers-component" /* NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT */, 
            /* FilterOptions= */ undefined)), { jslogContext: 'timeline.reveal-in-network' });
        };
        if (event.target.isSelfOrDescendant(this.element)) {
            return;
        }
        if (target instanceof SDK.Resource.Resource) {
            if (target.request) {
                appendRevealItem(target.request);
            }
            else {
                appendRevealItemMissingData();
            }
            return;
        }
        if (target instanceof Workspace.UISourceCode.UISourceCode) {
            const resource = SDK.ResourceTreeModel.ResourceTreeModel.resourceForURL(SDK.TargetManager.TargetManager.instance(), target.url());
            if (resource?.request) {
                appendRevealItem(resource.request);
            }
            else {
                appendRevealItemMissingData();
            }
            return;
        }
        if (target instanceof SDK.TraceObject.RevealableNetworkRequest) {
            appendRevealItemAndSelect(target);
            return;
        }
        const activeItemView = this.networkItemView;
        if (activeItemView && activeItemView.isShowing() && activeItemView.request() === target) {
            return;
        }
        appendRevealItem(target);
    }
    #onFilmFrameSelected(timestamp) {
        this.#viewOutput.setOverviewWindowTimes?.(Trace.Types.Timing.Milli(0), Trace.Types.Timing.Milli(timestamp));
        this.#updateNetworkLogWindow(0, timestamp);
    }
    #onFilmFrameEnter(timestamp) {
        this.#networkOverview.selectFilmStripFrame(timestamp);
        if (this.#viewOutput.selectFilmStripFrame) {
            this.#viewOutput.selectFilmStripFrame(timestamp / 1000);
        }
        else {
            this.networkLogView.selectFilmStripFrame(timestamp / 1000);
        }
    }
    #onFilmFrameExit() {
        this.#networkOverview.clearFilmStripFrame();
        if (this.#viewOutput.clearFilmStripFrame) {
            this.#viewOutput.clearFilmStripFrame();
        }
        else {
            this.networkLogView.clearFilmStripFrame();
        }
    }
    #onUpdateRequest(event) {
        const { request } = event.data;
        this.#calculator.updateBoundaries(request);
        // FIXME: Unify all time units across the frontend!
        this.#overviewBounds = {
            min: Trace.Types.Timing.Milli(this.#calculator.minimumBoundary() * 1000),
            max: Trace.Types.Timing.Milli(this.#calculator.maximumBoundary() * 1000),
        };
        this.#networkOverview.updateRequest(request);
        this.requestUpdate();
    }
    resolveLocation(locationName) {
        if (locationName === 'network-sidebar') {
            if (!this.#sidebarLocation) {
                if (!this.#hasRenderedOnce) {
                    this.performUpdate();
                }
                const viewManager = UI.ViewManager.ViewManager.instance();
                const revealCallback = () => {
                    void viewManager.showView('network');
                    if (!this.#isSidebarOpen) {
                        this.#isSidebarOpen = true;
                        setSidebarOpenInSplitSetting('network-panel-sidebar-state', true);
                        this.performUpdate();
                    }
                };
                this.#sidebarLocation = this.#viewOutput.createSidebarTabbedLocation ?
                    this.#viewOutput.createSidebarTabbedLocation(viewManager, revealCallback) :
                    viewManager.createTabbedLocation(revealCallback, 'network-sidebar', true);
            }
            return this.#sidebarLocation;
        }
        return null;
    }
}
export class RequestRevealer {
    reveal(request) {
        const panel = NetworkPanel.instance();
        return UI.ViewManager.ViewManager.instance().showView('network').then(panel.revealAndHighlightRequest.bind(panel, request));
    }
}
export class RequestIdRevealer {
    reveal(requestId) {
        const panel = NetworkPanel.instance();
        return UI.ViewManager.ViewManager.instance().showView('network').then(panel.revealAndHighlightRequestWithId.bind(panel, requestId));
    }
}
export class NetworkLogWithFilterRevealer {
    reveal(request) {
        if ('filters' in request) {
            return NetworkPanel.revealAndFilter(request.filters);
        }
        return NetworkPanel.revealAndFilter(request.filter ? [{ filterType: null, filterValue: request.filter }] : []);
    }
}
export class FilmStripRecorder {
    #tracingManager = null;
    #resourceTreeModel = null;
    #getTimeCalculator;
    #onStatusUpdate;
    #callback = null;
    // Used to fetch screenshots of the page load and show them in the panel.
    #traceEngine = Trace.TraceModel.Model.createWithSubsetOfHandlers({
        Screenshots: Trace.Handlers.ModelHandlers.Screenshots,
    });
    #collectedTraceEvents = [];
    constructor(timeCalculatorOrGetter, filmStripViewOrCallback) {
        this.#getTimeCalculator =
            typeof timeCalculatorOrGetter === 'function' ? timeCalculatorOrGetter : () => timeCalculatorOrGetter;
        this.#onStatusUpdate =
            typeof filmStripViewOrCallback === 'function' ? filmStripViewOrCallback : (statusText, reset) => {
                if (reset) {
                    filmStripViewOrCallback.reset();
                }
                filmStripViewOrCallback.setStatusText(statusText);
            };
    }
    traceEventsCollected(events) {
        this.#collectedTraceEvents.push(...events);
    }
    async tracingComplete() {
        if (!this.#tracingManager) {
            return;
        }
        this.#tracingManager = null;
        const events = this.#collectedTraceEvents;
        this.#collectedTraceEvents = [];
        await this.#traceEngine.parse(events);
        const data = this.#traceEngine.parsedTrace(this.#traceEngine.size() - 1)?.data;
        if (!data) {
            return;
        }
        const zeroTimeInSeconds = Trace.Types.Timing.Seconds(this.#getTimeCalculator().minimumBoundary());
        const filmStrip = Trace.Extras.FilmStrip.fromHandlerData(data, Trace.Helpers.Timing.secondsToMicro(zeroTimeInSeconds));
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
    tracingBufferUsage() {
    }
    eventsRetrievalProgress(_progress) {
    }
    startRecording() {
        this.#collectedTraceEvents = [];
        this.#onStatusUpdate(i18nString(UIStrings.recordingFrames), true);
        const tracingManager = SDK.TargetManager.TargetManager.instance().scopeTarget()?.model(Tracing.TracingManager.TracingManager);
        if (this.#tracingManager || !tracingManager) {
            return;
        }
        this.#tracingManager = tracingManager;
        this.#resourceTreeModel = this.#tracingManager.target().model(SDK.ResourceTreeModel.ResourceTreeModel);
        void this.#tracingManager.start(this, ['-*', ...Trace.Types.Events.OptionalCategories.Screenshot].join(','));
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.FilmStripStartedRecording);
    }
    isRecording() {
        return Boolean(this.#tracingManager);
    }
    stopRecording(callback) {
        if (!this.#tracingManager) {
            return;
        }
        this.#tracingManager.stop();
        if (this.#resourceTreeModel) {
            this.#resourceTreeModel.suspendReload();
        }
        this.#callback = callback;
        this.#onStatusUpdate(i18nString(UIStrings.fetchingFrames), false);
    }
}
export class ActionDelegate {
    handleAction(context, actionId, opts) {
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
                if (!panel.isRequestPanelShown()) {
                    return false;
                }
                panel.hideRequestPanel();
                panel.resetNetworkLogFocus();
                const keyboardEvent = opts?.['keyboardEvent'];
                if (keyboardEvent instanceof KeyboardEvent && Platform.KeyboardUtilities.isEscKey(keyboardEvent)) {
                    UI.InspectorView.InspectorView.maybeGetInspectorViewInstance()?.suppressEscapeDrawerToggle();
                }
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
export class RequestLocationRevealer {
    async reveal(location) {
        const view = await NetworkPanel.instance().selectAndActivateRequest(location.request, location.tab, location.filterOptions);
        if (!view) {
            return;
        }
        if (location.searchMatch) {
            const { lineNumber, columnNumber, matchLength } = location.searchMatch;
            const revealPosition = {
                from: { lineNumber, columnNumber },
                to: { lineNumber, columnNumber: columnNumber + matchLength },
            };
            await view.revealResponseBody(revealPosition);
        }
        if (location.header) {
            view.revealHeader(location.header.section, location.header.header?.name);
        }
    }
}
export class NetworkThrottlingRevealer {
    async reveal() {
        const panel = NetworkPanel.instance();
        await UI.ViewManager.ViewManager.instance().showView('network');
        await panel.updateComplete;
        panel.revealNetworkThrottling();
    }
}
let searchNetworkViewInstance;
export class SearchNetworkView extends Search.SearchView.SearchView {
    constructor() {
        super('network');
    }
    static instance(opts = { forceNew: null }) {
        const { forceNew } = opts;
        if (!searchNetworkViewInstance || forceNew) {
            searchNetworkViewInstance = new SearchNetworkView();
        }
        return searchNetworkViewInstance;
    }
    static async openSearch(query, searchImmediately) {
        await UI.ViewManager.ViewManager.instance().showView('network.search-network-tab');
        const searchView = SearchNetworkView.instance();
        searchView.toggle(query, Boolean(searchImmediately));
        return searchView;
    }
    createScope() {
        return new NetworkSearchScope(Logs.NetworkLog.NetworkLog.instance());
    }
}
//# sourceMappingURL=NetworkPanel.js.map