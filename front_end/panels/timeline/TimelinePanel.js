// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/*
 * Copyright (C) 2012 Google Inc. All rights reserved.
 * Copyright (C) 2012 Intel Inc. All rights reserved.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are
 * met:
 *
 *     * Redistributions of source code must retain the above copyright
 * notice, this list of conditions and the following disclaimer.
 *     * Redistributions in binary form must reproduce the above
 * copyright notice, this list of conditions and the following disclaimer
 * in the documentation and/or other materials provided with the
 * distribution.
 *     * Neither the name of Google Inc. nor the names of its
 * contributors may be used to endorse or promote products derived from
 * this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
 * "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
 * LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
 * A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
 * OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
 * SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
 * LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
 * DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
 * THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
import '../../ui/components/dialogs/dialogs.js';
import '../../ui/legacy/legacy.js';
import '../../ui/kit/kit.js';
import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as AiAssistanceModel from '../../models/ai_assistance/ai_assistance.js';
import * as Badges from '../../models/badges/badges.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as LiveMetrics from '../../models/live-metrics/live-metrics.js';
import * as Trace from '../../models/trace/trace.js';
import * as SourceMapsResolver from '../../models/trace_source_maps_resolver/trace_source_maps_resolver.js';
import * as Workspace from '../../models/workspace/workspace.js';
import * as TraceBounds from '../../services/trace_bounds/trace_bounds.js';
import * as Tracing from '../../services/tracing/tracing.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as PerfUI from '../../ui/legacy/components/perf_ui/perf_ui.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as ThemeSupport from '../../ui/legacy/theme_support/theme_support.js';
import { Directives, html, nothing, render } from '../../ui/lit/lit.js';
import * as SettingUIRegistration from '../../ui/settings/settings.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import * as MobileThrottling from '../mobile_throttling/mobile_throttling.js';
import * as PanelUtils from '../utils/utils.js';
import { ActiveFilters } from './ActiveFilters.js';
import * as AnnotationHelpers from './AnnotationHelpers.js';
import { TraceLoadEvent } from './BenchmarkEvents.js';
import * as TimelineComponents from './components/components.js';
import { IsolateSelector } from './IsolateSelector.js';
import { AnnotationModifiedEvent, ModificationsManager } from './ModificationsManager.js';
import * as Overlays from './overlays/overlays.js';
import { traceJsonGenerator } from './SaveFileFormatter.js';
import { StatusDialog } from './StatusDialog.js';
import { isWorkerTargetOfInspectedPage } from './TargetForEvent.js';
import { TimelineController } from './TimelineController.js';
import { Tab } from './TimelineDetailsView.js';
import { TimelineFlameChartView } from './TimelineFlameChartView.js';
import { renderHistoryButton, TimelineHistoryManager, } from './TimelineHistoryManager.js';
import { TimelineLoader } from './TimelineLoader.js';
import { TimelineMiniMap } from './TimelineMiniMap.js';
import timelinePanelStyles from './timelinePanel.css.js';
import { rangeForSelection, selectionFromEvent, selectionIsRange, selectionsEqual, } from './TimelineSelection.js';
import { TimelineUIUtils } from './TimelineUIUtils.js';
import { createHiddenTracksOverlay } from './TrackConfigBanner.js';
import { UIDevtoolsController } from './UIDevtoolsController.js';
import { UIDevtoolsUtils } from './UIDevtoolsUtils.js';
const { bindToAction, bindToSetting } = UI.UIUtils;
const { widget, widgetRef } = UI.Widget;
const { classMap, live, ref, repeat } = Directives;
const initializedSplitWidgets = new WeakSet();
const UIStrings = {
    /**
     * @description Text shown on the drag-and-drop overlay in the Performance panel.
     */
    dropTimelineFileOrUrlHere: 'Drop trace file or URL here',
    /**
     * @description Dropdown option in the Performance panel for the default screenshot capture preset (500 x 500 pixels, up to 450 frames).
     */
    screenshotPresetDefault: '500 x 500 px, up to 450 frames',
    /**
     * @description Dropdown option in the Performance panel for a screenshot capture preset that uses smaller frames so more fit in memory (250 x 250 pixels, up to 1800 frames).
     */
    screenshotPresetMedium: '250 x 250 px, up to 1800 frames',
    /**
     * @description Dropdown option in the Performance panel for a screenshot capture preset that uses higher-resolution frames (1000 x 1000 pixels, up to 100 frames).
     */
    screenshotPresetLarge: '1000 x 1000 px, up to 100 frames',
    /**
     * @description Dropdown option in the Performance panel for a screenshot capture preset that uses very small frames (100 x 100 pixels, up to 11250 frames).
     */
    screenshotPresetTiny: '100 x 100 px, up to 11250 frames',
    /**
     * @description Tooltip for the clear button in the Performance panel toolbar.
     */
    clear: 'Clear',
    /**
     * @description Tooltip for the load trace button in the Performance panel toolbar.
     */
    loadTrace: 'Load trace…',
    /**
     * @description Label for the capture screenshots checkbox in the Performance panel settings.
     */
    captureScreenshots: 'Capture screenshots',
    /**
     * @description Label for the show memory timeline checkbox in the Performance panel toolbar.
     */
    showMemoryTimeline: 'Show memory timeline',
    /**
     * @description Tooltip for the capture settings button in the Performance panel toolbar.
     */
    captureSettings: 'Capture settings',
    /**
     * @description Tooltip for the checkbox that disables JavaScript sampling in the capture settings of the Performance panel.
     */
    disablesJavascriptSampling: 'Disables JavaScript sampling, reduces overhead when running against mobile devices',
    /**
     * @description Tooltip for the checkbox that captures advanced paint instrumentation in the capture settings of the Performance panel.
     */
    capturesAdvancedPaint: 'Captures advanced paint instrumentation, introduces significant performance overhead',
    /**
     * @description Tooltip for the checkbox that captures CSS selector statistics in the capture settings of the Performance panel.
     */
    capturesSelectorStats: 'Captures CSS selector statistics',
    /**
     * @description Label for the network throttling setting in the capture settings of the Performance panel.
     */
    network: 'Network:',
    /**
     * @description Label for the CPU throttling setting in the capture settings of the Performance panel.
     */
    cpu: 'CPU:',
    /**
     * @description Status message indicating that CPU throttling is enabled in the Performance panel.
     */
    CpuThrottlingIsEnabled: '- CPU throttling is enabled',
    /**
     * @description Status message indicating that network throttling is enabled in the Performance panel.
     */
    NetworkThrottlingIsEnabled: '- Network throttling is enabled',
    /**
     * @description Status message indicating that advanced paint instrumentation is active in the Performance panel.
     */
    SignificantOverheadDueToPaint: '- Significant overhead due to paint instrumentation',
    /**
     * @description Status message indicating that CSS selector statistics capture is enabled in the Performance panel.
     */
    SelectorStatsEnabled: '- Selector stats is enabled',
    /**
     * @description Status message indicating that JavaScript sampling is disabled in the Performance panel.
     */
    JavascriptSamplingIsDisabled: '- JavaScript sampling is disabled',
    /**
     * @description Status text shown while stopping a timeline recording in the Performance panel.
     */
    stoppingTimeline: 'Stopping timeline…',
    /**
     * @description Status label for received data during trace recording in the Performance panel.
     */
    received: 'Received',
    /**
     * @description Status label for processed data during trace recording in the Performance panel.
     */
    processed: 'Processed',
    /**
     * @description Button label to close the status dialog in the Performance panel.
     */
    close: 'Close',
    /**
     * @description Status text indicating that trace recording failed in the Performance panel.
     */
    recordingFailed: 'Recording failed',
    /**
     * @description Status text indicating that exporting the trace failed in the Performance panel.
     */
    exportingFailed: 'Exporting the trace failed',
    /**
     * @description Status text shown while initializing trace recording in the Performance panel.
     */
    initializingTracing: 'Initializing tracing…',
    /**
     * @description Status text shown while recording a trace in the Performance panel.
     */
    tracing: 'Tracing…',
    /**
     * @description Label for trace buffer usage progress in the status dialog of the Performance panel.
     */
    bufferUsage: 'Buffer usage',
    /**
     * @description Status text shown while loading a trace file in the Performance panel.
     */
    loadingTrace: 'Loading trace…',
    /**
     * @description Status text shown while processing a trace in the Performance panel.
     */
    processingTrace: 'Processing trace…',
    /**
     * @description Status text shown while preparing a trace for download in the Performance panel.
     */
    preparingTraceForDownload: 'Preparing…',
    /**
     * @description Status text shown while compressing a trace for download in the Performance panel.
     */
    compressingTraceForDownload: 'Compressing…',
    /**
     * @description Status text shown while encoding a trace for download in the Performance panel.
     */
    encodingTraceForDownload: 'Encoding…',
    /**
     * @description Label for the checkbox to show data added by extensions in the Performance panel.
     */
    showDataAddedByExtensions: 'Show data added by extensions of the Performance panel',
    /**
     * @description Tooltip for the button to show the sidebar in the Performance panel.
     */
    showSidebar: 'Show sidebar',
    /**
     * @description Tooltip for the button to hide the sidebar in the Performance panel.
     */
    hideSidebar: 'Hide sidebar',
    /**
     * @description Screen reader announcement when the sidebar is shown in the Performance panel.
     */
    sidebarShown: 'Performance sidebar shown',
    /**
     * @description Screen reader announcement when the sidebar is hidden in the Performance panel.
     */
    sidebarHidden: 'Performance sidebar hidden',
    /**
     * @description Screen reader announcement when the selection is cleared in the Performance panel.
     */
    selectionCleared: 'Selection cleared',
    /**
     * @description Screen reader announcement when a frame is selected in the Performance panel.
     */
    frameSelected: 'Frame selected',
    /**
     * @description Screen reader announcement when a trace event is selected in the Performance panel.
     * @example {Paint} PH1
     */
    eventSelected: 'Event {PH1} selected',
    /**
     * @description Link text to open documentation in the Performance panel.
     */
    learnMore: 'Learn more',
    /**
     * @description Tooltip for the button to return to the live metrics page in the Performance panel.
     */
    backToLiveMetrics: 'Go back to the live metrics page',
    /**
     * @description Label for zoom keyboard shortcuts in the shortcuts dialog of the Performance panel.
     */
    timelineZoom: 'Zoom',
    /**
     * @description Label for scroll and pan keyboard shortcuts in the shortcuts dialog of the Performance panel.
     */
    timelineScrollPan: 'Scroll & pan',
    /**
     * @description Tooltip describing that third-party entities are classified by the third-party-web database.
     */
    thirdPartiesByThirdPartyWeb: '3rd parties classified by third-party-web',
    /**
     * @description Title of the shortcuts dialog listing keyboard shortcuts for the timeline flame chart.
     */
    shortcutsDialogTitle: 'Keyboard shortcuts for flame chart',
    /**
     * @description Header for the confirmation dialog asking whether to load a CPU profile in the Performance panel.
     */
    loadCpuProfileHeader: 'Load CPU profile?',
    /**
     * @description Confirmation message asking whether to load a recorded CPU profile into the Performance panel.
     * @example {Profile 1} PH1
     */
    loadCpuProfileConfirmation: 'Do you want to load the recorded CPU profile "{PH1}" into the Performance panel?',
};
const str_ = i18n.i18n.registerUIStrings('panels/timeline/TimelinePanel.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
/**
 * Screenshot capture presets exposed in the performance panel settings pane.
 * Each entry pairs a maximum per-frame edge length (square frames) with a
 * maximum frame count. All presets are sized to stay within the backend's
 * per-session memory budget (~450 MB at 4 bytes per pixel).
 */
const SCREENSHOT_CAPTURE_PRESETS = [
    {
        key: '500-450',
        maxSize: 500,
        maxCount: 450,
        label: () => i18nString(UIStrings.screenshotPresetDefault),
    },
    {
        key: '250-1800',
        maxSize: 250,
        maxCount: 1800,
        label: () => i18nString(UIStrings.screenshotPresetMedium),
    },
    {
        key: '1000-100',
        maxSize: 1000,
        maxCount: 100,
        label: () => i18nString(UIStrings.screenshotPresetLarge),
    },
    {
        key: '100-11250',
        maxSize: 100,
        maxCount: 11250,
        label: () => i18nString(UIStrings.screenshotPresetTiny),
    },
];
let timelinePanelInstance;
// Total time to wait for source maps to load before giving up so trace processing can proceed.
const SOURCE_MAP_LOAD_TIMEOUT_MS = 5000;
const TimelinePanelBase = Common.ObjectWrapper.eventMixin(UI.Panel.Panel);
function renderSidebarToggle(input) {
    const title = input.sidebarShown ? i18nString(UIStrings.hideSidebar) : i18nString(UIStrings.showSidebar);
    // clang-format off
    return html `
    <devtools-button class="toolbar-button"
        jslog=${VisualLogging.toggleSubpane().track({ click: true }).context('timeline.sidebar')}
        .data=${{
        variant: "icon" /* Buttons.Button.Variant.ICON */,
        iconName: input.sidebarShown ? 'left-panel-close' : 'left-panel-open',
        disabled: input.isLoading,
        title,
        accessibleLabel: title,
    }}
        @click=${input.onToggleSidebar}></devtools-button>`;
    // clang-format on
}
function renderIsolateSelector(input, disabled) {
    // clang-format off
    return html `
    <select title=${input.title} aria-label=${input.title} ?disabled=${disabled}
        jslog=${VisualLogging.dropDown('isolates').track({ change: true })}
        @change=${(event) => input.onSelect(event.target.value)}>
      <option value="" disabled hidden .selected=${live(input.selectedId === null)}>${input.title}</option>
      ${repeat(input.options, option => option.id, option => html `
        <option value=${option.id} .selected=${live(option.id === input.selectedId)}>${option.title}</option>`)}
    </select>`;
    // clang-format on
}
function renderMainToolbar(input) {
    const toolbarBtn = (label, iconName, disabled, jslogContext, onClick) => html `<devtools-button .title=${label} .accessibleLabel=${label} .iconName=${iconName}
          .disabled=${disabled} .variant=${"toolbar" /* Buttons.Button.Variant.TOOLBAR */} .jslogContext=${jslogContext}
          @click=${onClick}></devtools-button>`;
    const settingCheckbox = (setting, title, tooltip, disabled, indeterminate = false) => html `<devtools-checkbox title=${tooltip} .ariaLabel=${title || tooltip}
          ?disabled=${disabled} .indeterminate=${indeterminate} ${bindToSetting(setting)}>${title}</devtools-checkbox>`;
    // clang-format off
    return html `
    <devtools-toolbar class="timeline-main-toolbar" role="presentation" wrappable>
      ${input.showSidebarToggleButton ? renderSidebarToggle(input) : nothing}
      ${input.canRecord || input.isNode ? html `
        <devtools-button jslog=${VisualLogging.toggle().track({ click: true }).context('timeline.toggle-recording')}
            ${bindToAction('timeline.toggle-recording')}></devtools-button>` : nothing}
      ${input.canRecord ? html `<devtools-button ${bindToAction('timeline.record-reload')}></devtools-button>` : nothing}
      ${toolbarBtn(i18nString(UIStrings.clear), 'clear', !input.isIdle, 'timeline.clear', input.onClearClick)}
      <div class="toolbar-divider"></div>
      ${toolbarBtn(i18nString(UIStrings.loadTrace), 'import', !input.isIdle, 'timeline.load-from-file', input.onLoadClick)}
      <devtools-widget class="toolbar-item"
          ${widget(TimelineComponents.ExportTraceOptions.ExportTraceOptions, {
        onExport: input.onSaveToFile,
        buttonEnabled: input.isIdle && input.isViewingTrace,
        annotationsExist: input.annotationsExist,
    })}></devtools-widget>
      ${input.canRecord ? html `
        <div class="toolbar-divider"></div>
        ${!input.isNode ? html `
          ${toolbarBtn(i18nString(UIStrings.backToLiveMetrics), 'home', !(input.isIdle && input.isViewingTrace), 'timeline.back-to-live-metrics', input.onHomeClick)}
          <div class="toolbar-divider"></div>` : nothing}` : nothing}
      ${renderHistoryButton(input.historyButton, input.onHistoryClick)}
      <div class="toolbar-divider"></div>
      ${!input.isNode ? settingCheckbox(input.showScreenshotsSetting, input.showScreenshotsTitle, i18nString(UIStrings.captureScreenshots), input.isLoading || !input.uiControlsEnabled) : nothing}
      ${input.canRecord ? html `
        ${settingCheckbox(input.showMemorySetting, input.showMemoryTitle, i18nString(UIStrings.showMemoryTimeline), input.isLoading || !input.uiControlsEnabled)}
        <devtools-button ${bindToAction('components.collect-garbage', { disabled: input.isLoading })}></devtools-button>` : nothing}
      <div class="toolbar-divider"></div>
      ${widget(TimelineComponents.IgnoreListSetting.IgnoreListSetting)}
      ${input.dimThirdPartiesSetting ? settingCheckbox(input.dimThirdPartiesSetting, input.dimThirdPartiesTitle ?? '', i18nString(UIStrings.thirdPartiesByThirdPartyWeb), input.isLoading || !input.uiControlsEnabled || input.thirdPartyCheckboxDisabled, input.thirdPartyCheckboxIndeterminate) : nothing}
      ${input.isNode && input.isolateSelector ? html `
        <div class="toolbar-divider"></div>
        ${renderIsolateSelector(input.isolateSelector, input.isLoading)}` : nothing}
    </devtools-toolbar>`;
    // clang-format on
}
export const DEFAULT_MAIN_TOOLBAR_VIEW = (input, _output, target) => {
    render(renderMainToolbar(input), target);
};
function renderRightToolbar(input) {
    const { settingsToggle } = input;
    // clang-format off
    return html `
    <devtools-toolbar class="timeline-right-toolbar" role="presentation">
      ${!input.isNode && input.canRecord && settingsToggle ? html `
        <div class="toolbar-divider"></div>
        <devtools-button class="toolbar-button timeline-settings-toggle"
            jslog=${VisualLogging.toggle().track({ click: true }).context('timeline-settings-toggle')}
            .data=${{
        variant: "icon_toggle" /* Buttons.Button.Variant.ICON_TOGGLE */,
        iconName: 'gear',
        toggledIconName: 'gear-filled',
        toggleType: "primary-toggle" /* Buttons.Button.ToggleType.PRIMARY */,
        toggleOnClick: false,
        toggled: settingsToggle.toggled,
        checked: settingsToggle.checked,
        disabled: input.isLoading,
        title: settingsToggle.title,
        accessibleLabel: settingsToggle.title,
    }}
            @click=${settingsToggle.onToggle}></devtools-button>` : nothing}
      ${input.navigationSettingInitialized ? html `
        <devtools-shortcut-dialog class="toolbar-item"
            jslog=${VisualLogging.action().track({ click: true }).context('timeline.shortcuts-dialog-toggle')}
            .data=${{
        customTitle: input.shortcutsDialogTitle,
        shortcuts: input.shortcuts,
        open: input.shortcutsDialogOpen,
        disabled: input.isLoading,
    }}>
          <form class="nav-radio-buttons" role="radiogroup">
            <label>
              <input type="radio" name="flamechart-selected-navigation"
                  jslog=${VisualLogging.toggle().track({ change: true }).context('timeline.select-modern-navigation')}
                  .checked=${!input.isNavClassic}
                  @change=${() => input.onNavRadioChange('modern')}>
              Modern - normal scrolling
            </label>
            <label>
              <input type="radio" name="flamechart-selected-navigation"
                  jslog=${VisualLogging.toggle().track({ change: true }).context('timeline.select-classic-navigation')}
                  .checked=${input.isNavClassic}
                  @change=${() => input.onNavRadioChange('classic')}>
              Classic - scroll to zoom
            </label>
          </form>
        </devtools-shortcut-dialog>` : nothing}
    </devtools-toolbar>`;
    // clang-format on
}
export const DEFAULT_RIGHT_TOOLBAR_VIEW = (input, _output, target) => {
    render(renderRightToolbar(input), target);
};
class GlobalNetworkThrottlingSelect extends MobileThrottling.NetworkThrottlingSelector.NetworkThrottlingSelect {
    constructor(element) {
        super(element, {
            title: i18nString(UIStrings.network),
            jslogContext: SDK.NetworkManager.activeNetworkThrottlingKeySetting(Common.Settings.Settings.instance()).name,
        });
        this.bindToGlobalConditions = true;
    }
}
function renderSettingsPane(input, output) {
    // clang-format off
    return html `
    ${!input.isNode && input.canRecord ? html `
      <div class="timeline-settings-pane" ?hidden=${!input.showSettingsPane}
          jslog=${VisualLogging.pane('timeline-settings-pane').track({ resize: true })}>
        <div>
          ${i18nString(UIStrings.cpu)}
          <select ${widget(MobileThrottling.CPUThrottlingSelector.CPUThrottlingSelector)}
              ${ref(el => {
        output.focusAndHighlightCPUThrottling = el instanceof HTMLSelectElement ? () => {
            el.focus();
            PanelUtils.PanelUtils.highlightElement(el);
        } : undefined;
    })}></select>
        </div>
        <devtools-checkbox title=${i18nString(UIStrings.capturesSelectorStats)}
            .ariaLabel=${input.captureSelectorStatsTitle || i18nString(UIStrings.capturesSelectorStats)}
            ${bindToSetting(input.captureSelectorStatsSetting)}>
          ${input.captureSelectorStatsTitle}
        </devtools-checkbox>
        <div>
          ${i18nString(UIStrings.network)}
          <select ${widget(GlobalNetworkThrottlingSelect)}></select>
        </div>
        <devtools-checkbox title=${i18nString(UIStrings.capturesAdvancedPaint)}
            .ariaLabel=${input.captureLayersAndPicturesTitle || i18nString(UIStrings.capturesAdvancedPaint)}
            ${bindToSetting(input.captureLayersAndPicturesSetting)}>
          ${input.captureLayersAndPicturesTitle}
        </devtools-checkbox>
        <devtools-checkbox title=${i18nString(UIStrings.disablesJavascriptSampling)}
            .ariaLabel=${input.disableCaptureJSProfileTitle || i18nString(UIStrings.disablesJavascriptSampling)}
            ${bindToSetting(input.disableCaptureJSProfileSetting)}>
          ${input.disableCaptureJSProfileTitle}
        </devtools-checkbox>
        <div ?hidden=${!input.showScreenshots}>
          ${input.screenshotCaptureModeTitle}
          <select title=${input.screenshotCaptureModeTitle} aria-label=${input.screenshotCaptureModeTitle}
              jslog=${VisualLogging.dropDown('screenshot-capture-mode').track({ change: true })}
              @change=${(e) => input.onScreenshotPresetChange(e.target.value)}>
            ${SCREENSHOT_CAPTURE_PRESETS.map(preset => html `
              <option value=${preset.key} .selected=${preset.key === input.selectedScreenshotCaptureMode}
                  jslog=${VisualLogging.item(`tracing.screenshot-size.${preset.key}`).track({ click: true })}>
                ${preset.label()}
              </option>`)}
          </select>
        </div>
        <span class="hbox" style="align-items: center;">
          <devtools-checkbox title=${i18nString(UIStrings.showDataAddedByExtensions)}
              .ariaLabel=${input.thirdPartyTracksTitle || i18nString(UIStrings.showDataAddedByExtensions)}
              ?disabled=${!input.uiControlsEnabled}
              ${bindToSetting(input.thirdPartyTracksSetting)}>
            ${input.thirdPartyTracksTitle}
          </devtools-checkbox>
          <devtools-link class="devtools-link"
              href="https://developer.chrome.com/docs/devtools/performance/extension"
              style="margin-left: 5px;">
            ${i18nString(UIStrings.learnMore)}
          </devtools-link>
        </span>
      </div>` : nothing}
    <input type="file" accept=".json,.gz,.gzip,.cpuprofile" hidden tabindex="-1"
        ${ref(el => {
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
export const DEFAULT_SETTINGS_PANE_VIEW = (input, output, target) => {
    render(renderSettingsPane(input, output), target);
};
function renderSplitPane(input) {
    let searchableViewWidget;
    let flameChartWidget;
    const syncSearchable = () => {
        if (searchableViewWidget && flameChartWidget) {
            searchableViewWidget.searchProvider = flameChartWidget;
            flameChartWidget.setSearchableView(searchableViewWidget);
        }
    };
    // clang-format off
    return html `
    <devtools-split-view direction="column" sidebar-position="first" name="timeline-panel-sidebar-state"
        show="main" sidebar-initial-size=${TimelineComponents.Sidebar.DEFAULT_SIDEBAR_WIDTH_PX}
        @change=${(event) => {
        // Ignore bubbling `change` events from form controls inside the split view.
        if (event.target === event.currentTarget && event instanceof CustomEvent) {
            input.onSidebarShowModeChanged(event.detail);
        }
    }}
        ${widgetRef(UI.SplitWidget.SplitWidget, splitWidget => {
        if (!initializedSplitWidgets.has(splitWidget)) {
            initializedSplitWidgets.add(splitWidget);
            splitWidget.enableShowModeSaving();
        }
    })}>
      <devtools-widget slot="sidebar" data-timeline-sidebar
          ${widget(TimelineComponents.Sidebar.SidebarWidget, {
        parsedTrace: input.parsedTrace,
        annotationsData: input.annotationsData,
    })}
          ${widgetRef(TimelineComponents.Sidebar.SidebarWidget, () => { })}
          @insightdeactivated=${() => input.onInsightDeactivated()}
          @insightactivated=${(event) => input.onInsightActivated(event.model, event.insightSetKey)}
          @insightprovideoverlays=${(event) => input.onInsightProvideOverlays(event.overlays, event.options)}
          @eventreferenceclick=${(event) => input.onEventReferenceClick(event.event)}
          @removeannotation=${(event) => input.onRemoveAnnotation(event.removedAnnotation)}
          @revealannotation=${(event) => input.onRevealAnnotation(event.annotation)}
          @hoverannotation=${(event) => input.onHoverAnnotation(event.annotation)}
          @annotationhoverout=${() => input.onAnnotationHoverOut()}
          @insightsethovered=${(event) => input.onInsightSetHovered(event.bounds)}
          @insightsetzoom=${(event) => input.onInsightSetZoom(event.bounds)}>
      </devtools-widget>
      <div slot="main" class="vbox flex-auto" ${widget(UI.Widget.VBox)}>
        <div id="timeline-overview-panel" class="hbox">
          ${input.mountTraceView ? html `
            <devtools-widget data-timeline-minimap
                ${widget(TimelineMiniMap, { data: input.minimapData })}
                ${widgetRef(TimelineMiniMap, () => { })}
                @OverviewPaneMouseMove=${(event) => input.onOverviewMouseMove(event.detail.timeInMicroSeconds)}
                @OverviewPaneMouseLeave=${() => input.onOverviewMouseLeave()}>
            </devtools-widget>` : nothing}
        </div>
        <div class=${classMap({
        'status-pane-container': true,
        fill: true,
        tinted: input.statusDialog?.mode === 'tinted',
        opaque: Boolean(input.statusDialog && input.statusDialog.mode !== 'tinted'),
    })}>
          ${input.showLandingPage ? html `
            <devtools-widget class="timeline-landing-page fill"
                ${widget(TimelineComponents.LiveMetricsView.LiveMetricsView)}
                ${widgetRef(TimelineComponents.LiveMetricsView.LiveMetricsView, w => w.contentElement.classList.add('fill'))}>
            </devtools-widget>` : nothing}
          ${input.statusDialog ? widget(StatusDialog, { config: input.statusDialog }) : nothing}
        </div>
        ${input.mountTraceView ? html `
          <devtools-widget class="searchable-view"
              ${widget(UI.SearchableView.SearchableView, { minimalSearchQuerySize: 2 })}
              ${widgetRef(UI.SearchableView.SearchableView, sv => {
        sv.setMinimumSize(0, 100);
        searchableViewWidget = sv;
        syncSearchable();
    })}>
            <devtools-widget data-timeline-flamechart
                ${widget((el) => new TimelineFlameChartView(el, [input.commentManager]), {
        delegate: input.flameChartDelegate,
        commentManager: input.commentManager,
        showMemoryGraph: input.showMemoryGraph,
    })}
                ${widgetRef(TimelineFlameChartView, fc => {
        flameChartWidget = fc;
        syncSearchable();
    })}
                @MainEntryHovered=${(event) => input.onMainEntryHovered(event.detail)}
                @TimeRangeMouseOver=${(event) => {
        const overlayBounds = Overlays.Overlays.traceWindowContainingOverlays([event.detail]);
        if (overlayBounds) {
            input.onTimeRangeBoundsHovered(overlayBounds);
        }
    }}
                @TimeRangeMouseOut=${() => input.onTimeRangeBoundsHovered(null)}
                @EntryLabelAnnotationClicked=${(event) => input.onEntryLabelAnnotationClicked(event.detail.entry)}>
            </devtools-widget>
          </devtools-widget>` : nothing}
      </div>
    </devtools-split-view>`;
    // clang-format on
}
export const DEFAULT_SPLIT_PANE_VIEW = (input, _output, target) => {
    render(renderSplitPane(input), target);
};
export const DEFAULT_VIEW = (input, output, target) => {
    // clang-format off
    render(html `
    <style>${timelinePanelStyles}</style>
    <devtools-drop-target
        .transferTypes=${[UI.DropTarget.Type.File, UI.DropTarget.Type.URI]}
        message=${i18nString(UIStrings.dropTimelineFileOrUrlHere)}
        ?disabled=${!input.isIdle}
        @droptargetdrop=${(e) => input.onDrop(e.detail)}>
      <div class="timeline-toolbar-container" role="toolbar" jslog=${VisualLogging.toolbar()}>
        ${renderMainToolbar(input)}
        ${renderRightToolbar(input)}
      </div>
      ${renderSettingsPane(input, output)}
      ${renderSplitPane(input)}
    </devtools-drop-target>`, target, {
        container: {
            listeners: {
                contextmenu: (event) => {
                    if (!input.canOpenContextMenu) {
                        event.preventDefault();
                        event.stopPropagation();
                        return;
                    }
                    if (event instanceof MouseEvent && input.isFlameChartEntryAt(event.offsetX, event.offsetY)) {
                        return;
                    }
                    const contextMenu = new UI.ContextMenu.ContextMenu(event);
                    input.onPopulateContextMenu(contextMenu);
                    void contextMenu.show();
                },
                'toggle-popover': (event) => {
                    if (event instanceof CustomEvent) {
                        input.onTogglePopover(event.detail);
                    }
                },
            },
        },
    });
    // clang-format on
};
export class TimelinePanel extends TimelinePanelBase {
    state;
    recordingPageReload;
    toggleRecordAction;
    recordReloadAction;
    #historyManager;
    disableCaptureJSProfileSetting;
    captureLayersAndPicturesSetting;
    captureSelectorStatsSetting;
    screenshotCaptureModeSetting;
    #thirdPartyTracksSetting;
    showScreenshotsSetting;
    showMemorySetting;
    #view;
    #viewOutput = {};
    #isolateSelector;
    #showSidebarToggleButton = false;
    #thirdPartyCheckboxDisabled = false;
    #annotationsExist = false;
    #minimapData = null;
    #activeParsedTrace = null;
    #annotationsData = { annotations: [], annotationEntryToColorMap: new Map() };
    #statusDialogConfig = null;
    #viewMode = { mode: 'LANDING_PAGE' };
    /**
     * The minimap and the flame chart only display a trace, so they stay
     * unmounted until the panel first leaves the landing page. This keeps
     * opening the panel cheap.
     */
    #traceViewMounted = false;
    #dimThirdPartiesSetting = null;
    #isNode = Root.Runtime.Runtime.isNodeApp();
    #onAnnotationModifiedEventBound = this.#onAnnotationModifiedEvent.bind(this);
    /**
     * We get given any filters for a new trace when it is recorded/imported.
     * Because the user can then use the dropdown to navigate to another trace,
     * we store the filters by the trace index, so if the user then navigates back
     * to a previous trace we can reinstate the filters from this map.
     */
    #exclusiveFilterPerTrace = new Map();
    #hasSettingsToggle = false;
    /** Warnings shown in the settings toggle tooltip, e.g. enabled throttling or capture overhead. */
    #settingsToggleWarnings = [];
    showSettingsPaneSetting;
    #showSettingsPane = false;
    #uiControlsEnabled = true;
    controller;
    cpuProfiler;
    loader;
    selection = null;
    traceLoadStart;
    #traceEngineModel;
    #sourceMapsResolver = null;
    #entityMapper = null;
    #onSourceMapsNodeNamesResolvedBound = this.#onSourceMapsNodeNamesResolved.bind(this);
    #onSaveToFile = this.saveToFile.bind(this);
    #sidebarShown = false;
    #eventToRelatedInsights = new Map();
    /**
     * Track if the user has opened the shortcuts dialog before. We do this so that the
     * very first time the performance panel is open after the shortcuts dialog ships, we can
     * automatically pop it open to aid discovery.
     */
    #userHadShortcutsDialogOpenedOnce = Common.Settings.Settings.instance().createSetting('timeline.user-had-shortcuts-dialog-opened-once', false);
    /**
     * Rather than auto-pop the sidebar every time the user records a trace,
     * which could get annoying, we instead persist the state of the sidebar
     * visibility to a setting so it's restored across sessions.
     * However, sometimes we have to automatically hide the sidebar, like when a
     * trace recording is happening, or the user is on the landing page. In those
     * times, we toggle this flag to true. Then, when we enter the VIEWING_TRACE
     * mode, we check this flag and pop the sidebar open if it's set to true.
     * Longer term a better fix here would be to divide the 3 UI screens
     * (status pane, landing page, trace view) into distinct components /
     * widgets, to avoid this complexity.
     */
    #restoreSidebarVisibilityOnTraceLoad = false;
    #navigationSetting = Common.Settings.Settings.instance().resolve(SettingUIRegistration.TimelineSettings.flamechartSelectedNavigationSettingDescriptor);
    #navigationSettingInitialized = false;
    #shortcutsDialogOpen = false;
    #hiddenTracksInfoBarByParsedTrace = new WeakMap();
    #resourceLoader;
    #targetManager;
    #isolateManager;
    #commentManager;
    #onOverviewMouseMoveBound = (timeInMicroSeconds) => {
        this.#tryGetFlameChart()?.addTimestampMarkerOverlay(timeInMicroSeconds);
    };
    #onOverviewMouseLeaveBound = () => {
        void this.#tryGetFlameChart()?.removeTimestampMarkerOverlay();
    };
    #onMainEntryHoveredBound = (entryIndex) => {
        this.#onEntryHovered(entryIndex);
    };
    #onEntryLabelAnnotationClickedBound = (entry) => {
        this.select(selectionFromEvent(entry));
    };
    #onTimeRangeBoundsHoveredBound = (bounds) => {
        if (bounds) {
            this.#tryGetMinimap()?.highlightBounds(bounds, /* withBracket */ false);
        }
        else {
            this.#tryGetMinimap()?.clearBoundsHighlight();
        }
    };
    #onInsightDeactivatedBound = () => {
        this.#setActiveInsight(null);
    };
    #onInsightActivatedBound = (model, insightSetKey) => {
        this.#setActiveInsight({ model, insightSetKey });
        if (model.insightKey === Trace.Insights.Types.InsightKeys.THIRD_PARTIES) {
            void window.scheduler.postTask(() => {
                this.#openSummaryTab();
            }, { priority: 'background' });
        }
    };
    #onInsightProvideOverlaysBound = (overlays, options) => {
        void window.scheduler.postTask(() => {
            this.#tryGetFlameChart()?.setOverlays(overlays, options);
            const overlaysBounds = Overlays.Overlays.traceWindowContainingOverlays(overlays);
            if (overlaysBounds) {
                this.#tryGetMinimap()?.highlightBounds(overlaysBounds, /* withBracket */ true);
            }
            else {
                this.#tryGetMinimap()?.clearBoundsHighlight();
            }
        }, { priority: 'user-visible' });
    };
    #onEventReferenceClickBound = (event) => {
        this.select(selectionFromEvent(event));
    };
    #onRemoveAnnotationBound = (removedAnnotation) => {
        ModificationsManager.activeManager()?.removeAnnotation(removedAnnotation);
    };
    #onRevealAnnotationBound = (annotation) => {
        this.#tryGetFlameChart()?.revealAnnotation(annotation);
    };
    #onHoverAnnotationBound = (annotation) => {
        this.#tryGetFlameChart()?.hoverAnnotationInSidebar(annotation);
    };
    #onAnnotationHoverOutBound = () => {
        this.#tryGetFlameChart()?.sidebarAnnotationHoverOut();
    };
    #onInsightSetHoveredBound = (bounds) => {
        if (bounds) {
            this.#tryGetMinimap()?.highlightBounds(bounds, /* withBracket */ true);
        }
        else {
            this.#tryGetMinimap()?.clearBoundsHighlight();
        }
    };
    #onInsightSetZoomBound = (bounds) => {
        TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(bounds, { ignoreMiniMapBounds: true, shouldAnimate: true });
    };
    constructor(resourceLoader, targetManager, isolateManager, commentManager, traceModel, view = DEFAULT_VIEW) {
        super('timeline');
        this.#view = view;
        this.#resourceLoader = resourceLoader;
        this.#targetManager = targetManager;
        this.#isolateManager = isolateManager;
        this.#commentManager = commentManager;
        this.#traceEngineModel = traceModel || this.#instantiateNewModel();
        this.state = "Idle" /* State.IDLE */;
        this.recordingPageReload = false;
        this.toggleRecordAction = UI.ActionRegistry.ActionRegistry.instance().getAction('timeline.toggle-recording');
        this.recordReloadAction = UI.ActionRegistry.ActionRegistry.instance().getAction('timeline.record-reload');
        this.#historyManager = new TimelineHistoryManager(() => this.#tryGetMinimap(), this.#isNode);
        this.#historyManager.addEventListener("ButtonStateChanged" /* TimelineHistoryManagerEvents.BUTTON_STATE_CHANGED */, () => this.requestUpdate(), this);
        if (this.#isNode) {
            this.#isolateSelector = new IsolateSelector(this.#targetManager, this.#isolateManager);
            this.#isolateSelector.addEventListener("Changed" /* IsolateSelectorEvents.CHANGED */, () => this.requestUpdate(), this);
        }
        this.traceLoadStart = null;
        this.disableCaptureJSProfileSetting = Common.Settings.Settings.instance().resolve(SettingUIRegistration.TimelineSettings.timelineDisableJsSamplingSettingDescriptor);
        this.captureLayersAndPicturesSetting = Common.Settings.Settings.instance().resolve(SettingUIRegistration.TimelineSettings.timelineCaptureLayersAndPicturesSettingDescriptor);
        this.captureSelectorStatsSetting = Common.Settings.Settings.instance().resolve(SettingUIRegistration.TimelineSettings.timelineCaptureSelectorStatsSettingDescriptor);
        this.screenshotCaptureModeSetting = Common.Settings.Settings.instance().resolve(SettingUIRegistration.TimelineSettings.timelineScreenshotCaptureModeSettingDescriptor);
        this.showScreenshotsSetting = Common.Settings.Settings.instance().resolve(SettingUIRegistration.TimelineSettings.timelineShowScreenshotsSettingDescriptor);
        this.showMemorySetting = Common.Settings.Settings.instance().resolve(SettingUIRegistration.TimelineSettings.timelineShowMemorySettingDescriptor);
        this.showMemorySetting.addChangeListener(this.onMemoryModeChanged, this);
        this.#dimThirdPartiesSetting = Common.Settings.Settings.instance().resolve(SettingUIRegistration.TimelineSettings.timelineDimThirdPartiesSettingDescriptor);
        this.#dimThirdPartiesSetting.addChangeListener(this.onDimThirdPartiesChanged, this);
        this.#thirdPartyTracksSetting = TimelinePanel.extensionDataVisibilitySetting();
        this.#thirdPartyTracksSetting.addChangeListener(this.#extensionDataVisibilityChanged, this);
        Common.Settings.Settings.instance()
            .resolve(LiveMetrics.timelineEnableSoftNavigationsSettingDescriptor)
            .addChangeListener(this.#onModelConfigurationChanged, this);
        if (!this.#isNode && this.canRecord()) {
            this.createSettingsPane();
            this.updateShowSettingsToolbarButton();
        }
        this.updateTimelineControls();
        this.performUpdate();
        this.onMemoryModeChanged();
        this.#showLandingPage();
        SDK.TargetManager.TargetManager.instance().addEventListener("SuspendStateChanged" /* SDK.TargetManager.Events.SUSPEND_STATE_CHANGED */, this.onSuspendStateChanged, this);
    }
    #tryGetSplitWidget() {
        return this.element
            .querySelector('devtools-split-view[name="timeline-panel-sidebar-state"]')
            ?.getWidget() ??
            undefined;
    }
    #tryGetSidebar() {
        return this.element
            .querySelector('devtools-widget[data-timeline-sidebar]')
            ?.getWidget();
    }
    #tryGetMinimap() {
        return this.element
            .querySelector('devtools-widget[data-timeline-minimap]')
            ?.getWidget();
    }
    #tryGetFlameChart() {
        return this.element
            .querySelector('devtools-widget[data-timeline-flamechart]')
            ?.getWidget();
    }
    // Accessed in web_tests.
    get panelToolbar() {
        return this.element.querySelector('.timeline-main-toolbar');
    }
    // Accessed in web_tests.
    get panelRightToolbar() {
        return this.element.querySelector('.timeline-right-toolbar');
    }
    // Accessed in web_tests.
    get showSettingsPaneButton() {
        const element = this.element.querySelector('.timeline-settings-toggle');
        return element ? { element } : null;
    }
    // Accessed in web_tests.
    get settingsPane() {
        return this.element.querySelector('.timeline-settings-pane');
    }
    // Accessed in web_tests.
    get flameChart() {
        return this.getFlameChart();
    }
    performUpdate() {
        const isNavClassic = this.#navigationSetting.get() === 'classic';
        const canOpenContextMenu = !(this.state === "StartPending" /* State.START_PENDING */ || this.state === "Recording" /* State.RECORDING */ || this.state === "StopPending" /* State.STOP_PENDING */);
        const shortcutsDialogOpen = this.#shortcutsDialogOpen;
        this.#shortcutsDialogOpen = false;
        this.#view({
            isNode: this.#isNode,
            canRecord: this.canRecord(),
            isIdle: this.state === "Idle" /* State.IDLE */,
            isLoading: this.state === "Loading" /* State.LOADING */,
            isViewingTrace: this.#hasActiveTrace(),
            showSidebarToggleButton: this.#showSidebarToggleButton,
            sidebarShown: this.#sidebarShown,
            onToggleSidebar: this.#toggleSidebar,
            historyButton: this.#historyManager.buttonState(),
            onHistoryClick: () => this.#historyManager.activateButton(),
            isolateSelector: this.#isolateSelectorViewInput(),
            uiControlsEnabled: this.#uiControlsEnabled,
            showScreenshotsSetting: this.showScreenshotsSetting,
            showScreenshotsTitle: SettingUIRegistration.SettingUIRegistration.resolve(this.showScreenshotsSetting).title,
            showMemorySetting: this.showMemorySetting,
            showMemoryTitle: SettingUIRegistration.SettingUIRegistration.resolve(this.showMemorySetting).title,
            dimThirdPartiesSetting: this.#dimThirdPartiesSetting,
            dimThirdPartiesTitle: this.#dimThirdPartiesSetting ?
                SettingUIRegistration.SettingUIRegistration.resolve(this.#dimThirdPartiesSetting).title :
                undefined,
            thirdPartyCheckboxDisabled: this.#thirdPartyCheckboxDisabled,
            thirdPartyCheckboxIndeterminate: Boolean(this.#dimThirdPartiesSetting?.get() && this.#thirdPartyCheckboxDisabled),
            annotationsExist: this.#annotationsExist,
            settingsToggle: this.#settingsToggleViewInput(),
            navigationSettingInitialized: this.#navigationSettingInitialized,
            isNavClassic,
            shortcutsDialogTitle: i18nString(UIStrings.shortcutsDialogTitle),
            shortcuts: this.#getShortcutsInfo(isNavClassic),
            shortcutsDialogOpen,
            showSettingsPane: this.#showSettingsPane,
            showScreenshots: this.showScreenshotsSetting.get(),
            captureSelectorStatsSetting: this.captureSelectorStatsSetting,
            captureSelectorStatsTitle: SettingUIRegistration.SettingUIRegistration.resolve(this.captureSelectorStatsSetting.descriptor()).title,
            captureLayersAndPicturesSetting: this.captureLayersAndPicturesSetting,
            captureLayersAndPicturesTitle: SettingUIRegistration.SettingUIRegistration.resolve(this.captureLayersAndPicturesSetting.descriptor())
                .title,
            disableCaptureJSProfileSetting: this.disableCaptureJSProfileSetting,
            disableCaptureJSProfileTitle: SettingUIRegistration.SettingUIRegistration.resolve(this.disableCaptureJSProfileSetting.descriptor())
                .title,
            screenshotCaptureModeTitle: SettingUIRegistration.SettingUIRegistration.resolve(this.screenshotCaptureModeSetting.descriptor()).title,
            selectedScreenshotCaptureMode: this.screenshotCaptureModeSetting.get(),
            thirdPartyTracksSetting: this.#thirdPartyTracksSetting,
            thirdPartyTracksTitle: SettingUIRegistration.SettingUIRegistration.resolve(this.#thirdPartyTracksSetting.descriptor()).title,
            flameChartDelegate: this,
            commentManager: this.#commentManager,
            showMemoryGraph: this.showMemorySetting.get(),
            minimapData: this.#minimapData,
            parsedTrace: this.#activeParsedTrace,
            annotationsData: this.#annotationsData,
            showLandingPage: this.#viewMode.mode === 'LANDING_PAGE',
            mountTraceView: this.#traceViewMounted,
            statusDialog: this.#statusDialogConfig,
            onOverviewMouseMove: this.#onOverviewMouseMoveBound,
            onOverviewMouseLeave: this.#onOverviewMouseLeaveBound,
            onMainEntryHovered: this.#onMainEntryHoveredBound,
            onEntryLabelAnnotationClicked: this.#onEntryLabelAnnotationClickedBound,
            onTimeRangeBoundsHovered: this.#onTimeRangeBoundsHoveredBound,
            onInsightDeactivated: this.#onInsightDeactivatedBound,
            onInsightActivated: this.#onInsightActivatedBound,
            onInsightProvideOverlays: this.#onInsightProvideOverlaysBound,
            onEventReferenceClick: this.#onEventReferenceClickBound,
            onRemoveAnnotation: this.#onRemoveAnnotationBound,
            onRevealAnnotation: this.#onRevealAnnotationBound,
            onHoverAnnotation: this.#onHoverAnnotationBound,
            onAnnotationHoverOut: this.#onAnnotationHoverOutBound,
            onInsightSetHovered: this.#onInsightSetHoveredBound,
            onInsightSetZoom: this.#onInsightSetZoomBound,
            onSidebarShowModeChanged: showMode => {
                this.#sidebarShown = showMode !== "OnlyMain" /* UI.SplitWidget.ShowMode.ONLY_MAIN */;
                this.requestUpdate();
            },
            canOpenContextMenu,
            isFlameChartEntryAt: (x, y) => this.#tryGetFlameChart()?.hasMainEntryAt(x, y) ?? false,
            onPopulateContextMenu: contextMenu => {
                contextMenu.appendItemsAtLocation('timelineMenu');
            },
            onTogglePopover: detail => this.#tryGetFlameChart()?.togglePopover(detail),
            onDrop: this.handleDrop.bind(this),
            onClearClick: () => this.onClearButton(),
            onLoadClick: () => {
                Host.userMetrics.actionTaken(Host.UserMetrics.Action.PerfPanelTraceImported);
                this.selectFileToLoad();
            },
            onSaveToFile: this.#onSaveToFile,
            onHomeClick: () => {
                this.#changeView({ mode: 'LANDING_PAGE' });
                this.#historyManager.navigateToLandingPage();
            },
            onNavRadioChange: mode => {
                this.#shortcutsDialogOpen = false;
                this.#navigationSetting.set(mode);
                this.#updateNavigationSettingSelection();
            },
            onScreenshotPresetChange: value => this.screenshotCaptureModeSetting.set(value),
            onLoadFromFile: file => {
                void this.loadFromFile(file);
            },
        }, this.#viewOutput, this.contentElement);
        this.#syncSearchableViewVisibility();
    }
    #toggleSidebar = () => {
        const splitWidget = this.#tryGetSplitWidget();
        if (!splitWidget) {
            return;
        }
        const shown = splitWidget.toggleSidebar();
        UI.ARIAUtils.LiveAnnouncer.alert(shown ? i18nString(UIStrings.sidebarShown) : i18nString(UIStrings.sidebarHidden));
    };
    #isolateSelectorViewInput() {
        const selector = this.#isolateSelector;
        if (!selector) {
            return null;
        }
        return {
            title: selector.title,
            options: selector.options(),
            selectedId: selector.selectedId(),
            onSelect: id => selector.select(id),
        };
    }
    zoomEvent(event) {
        this.#tryGetFlameChart()?.zoomEvent(event);
    }
    /**
     * Activates an insight and ensures the sidebar is open too.
     * Pass `highlightInsight: true` to flash the insight with the background highlight colour.
     */
    #setActiveInsight(insight, opts = { highlightInsight: false }) {
        const splitWidget = this.#tryGetSplitWidget();
        if (insight && splitWidget && splitWidget.showMode() !== "Both" /* UI.SplitWidget.ShowMode.BOTH */) {
            splitWidget.showBoth();
        }
        this.#tryGetSidebar()?.setActiveInsight(insight, { highlight: opts.highlightInsight });
        this.#tryGetFlameChart()?.setActiveInsight(insight);
        if (insight) {
            const selectedInsight = new SelectedInsight(insight);
            UI.Context.Context.instance().setFlavor(SelectedInsight, selectedInsight);
        }
        else {
            UI.Context.Context.instance().setFlavor(SelectedInsight, null);
        }
    }
    /**
     * This disables the 3P checkbox in the toolbar.
     * If the checkbox was checked, we flip it to indeterminiate to communicate it doesn't currently apply.
     */
    set3PCheckboxDisabled(disabled) {
        if (this.#thirdPartyCheckboxDisabled === disabled) {
            return;
        }
        this.#thirdPartyCheckboxDisabled = disabled;
        this.requestUpdate();
    }
    static instance(opts = undefined) {
        if (opts) {
            timelinePanelInstance = new TimelinePanel(opts.resourceLoader, opts.targetManager, opts.isolateManager, opts.commentManager, opts.traceModel, opts.view);
        }
        if (!timelinePanelInstance) {
            throw new Error('No TimelinePanel instance');
        }
        return timelinePanelInstance;
    }
    static removeInstance() {
        // TODO(crbug.com/358583420): Simplify attached data management
        // so that we don't have to maintain all of these singletons.
        SourceMapsResolver.SourceMapsResolver.clearResolvedNodeNames();
        Trace.Helpers.SyntheticEvents.SyntheticEventsManager.reset();
        TraceBounds.TraceBounds.BoundsManager.removeInstance();
        ModificationsManager.reset();
        ActiveFilters.removeInstance();
        timelinePanelInstance = undefined;
    }
    #getModelConfig() {
        const config = Trace.Types.Configuration.defaults();
        config.showAllEvents = Common.Settings.Settings.instance()
            .resolve(SettingUIRegistration.TimelineSettings.timelineShowAllEventsSettingDescriptor)
            .get();
        config.debugMode = Common.Settings.Settings.instance()
            .resolve(SettingUIRegistration.TimelineSettings.timelineDebugModeSettingDescriptor)
            .get();
        config.enableSoftNavigation =
            Common.Settings.Settings.instance().resolve(LiveMetrics.timelineEnableSoftNavigationsSettingDescriptor).get();
        return config;
    }
    #onModelConfigurationChanged() {
        this.#traceEngineModel.updateConfiguration(this.#getModelConfig());
    }
    #instantiateNewModel() {
        const traceEngineModel = Trace.TraceModel.Model.createWithAllHandlers(this.#getModelConfig());
        traceEngineModel.addEventListener(Trace.TraceModel.ModelUpdateEvent.eventName, e => {
            const updateEvent = e;
            const str = i18nString(UIStrings.processed);
            // Trace Engine will report progress from [0...1] but we still have more work to do. So, scale them down a bit.
            const traceParseMaxProgress = 0.7;
            if (updateEvent.data.type === Trace.TraceModel.ModelUpdateType.COMPLETE) {
                this.#updateStatusDialogProgress(str, 100 * traceParseMaxProgress);
            }
            else if (updateEvent.data.type === Trace.TraceModel.ModelUpdateType.PROGRESS_UPDATE) {
                const data = updateEvent.data.data;
                this.#updateStatusDialogProgress(str, data.percent * 100 * traceParseMaxProgress);
            }
        });
        this.#traceEngineModel = traceEngineModel;
        return this.#traceEngineModel;
    }
    #setStatusDialog(config) {
        this.#statusDialogConfig = config;
        this.requestUpdate();
    }
    #updateStatusDialog(patch) {
        if (!this.#statusDialogConfig) {
            return;
        }
        this.#statusDialogConfig = { ...this.#statusDialogConfig, ...patch };
        this.requestUpdate();
    }
    #updateStatusDialogProgress(activity, percent) {
        this.#updateStatusDialog({ progressActivity: activity, progressPercent: percent });
    }
    static extensionDataVisibilitySetting() {
        // Calling this multiple times doesn't recreate the setting.
        // Instead, after the second call, the cached setting is returned.
        return Common.Settings.Settings.instance().resolve(SettingUIRegistration.TimelineSettings.timelineShowExtensionDataSettingDescriptor);
    }
    searchableView() {
        return this.element
            .querySelector('devtools-widget.searchable-view')
            ?.getWidget() ??
            null;
    }
    show(parentElement, insertBefore, suppressOrphanWidgetError) {
        super.show(parentElement, insertBefore, suppressOrphanWidgetError);
        if (!this.#hasActiveTrace()) {
            this.#hideSidebar();
        }
        this.#syncSearchableViewVisibility();
    }
    #syncSearchableViewVisibility() {
        const searchableView = this.searchableView();
        if (!searchableView?.parentWidget()) {
            return;
        }
        if (this.#hasActiveTrace()) {
            searchableView.showWidget();
        }
        else {
            searchableView.hideWidget();
        }
    }
    wasShown() {
        super.wasShown();
        UI.Context.Context.instance().setFlavor(TimelinePanel, this);
        this.showScreenshotsSetting.addChangeListener(this.updateMiniMap, this);
        this.showScreenshotsSetting.addChangeListener(this.requestUpdate, this);
        this.screenshotCaptureModeSetting.addChangeListener(this.requestUpdate, this);
        this.#navigationSetting.addChangeListener(this.requestUpdate, this);
        this.updateMiniMap();
        this.requestUpdate();
        // Record the performance tool load time.
        UI.UIUserMetrics.UIUserMetrics.instance().panelLoaded('timeline', 'DevTools.Launch.Timeline');
    }
    willHide() {
        this.showScreenshotsSetting.removeChangeListener(this.updateMiniMap, this);
        this.showScreenshotsSetting.removeChangeListener(this.requestUpdate, this);
        this.screenshotCaptureModeSetting.removeChangeListener(this.requestUpdate, this);
        this.#navigationSetting.removeChangeListener(this.requestUpdate, this);
        super.willHide();
        UI.Context.Context.instance().setFlavor(TimelinePanel, null);
        this.#historyManager.cancelIfShowing();
    }
    loadFromEvents(events) {
        if (this.state !== "Idle" /* State.IDLE */) {
            return;
        }
        this.prepareToLoadTimeline();
        this.loader = TimelineLoader.loadFromEvents(events, this);
    }
    loadFromTraceFile(traceFile) {
        if (this.state !== "Idle" /* State.IDLE */) {
            return;
        }
        this.prepareToLoadTimeline();
        this.loader = TimelineLoader.loadFromTraceFile(traceFile, this);
    }
    getFlameChart() {
        this.#mountTraceView();
        const flameChart = this.#tryGetFlameChart();
        if (!flameChart) {
            throw new Error('TimelineFlameChartView is not initialized');
        }
        return flameChart;
    }
    /**
     * Mounts the minimap and the flame chart. This renders synchronously,
     * because callers use these widgets right after this call.
     */
    #mountTraceView() {
        if (this.#traceViewMounted) {
            return;
        }
        this.#traceViewMounted = true;
        this.performUpdate();
    }
    /**
     * Determine if two view modes are equivalent. Useful because if
     * {@link TimelinePanel.#changeView} gets called and the new mode is identical to the current,
     * we can bail without doing any UI updates.
     */
    #viewModesEquivalent(m1, m2) {
        if (m1.mode === 'LANDING_PAGE' && m2.mode === 'LANDING_PAGE') {
            return true;
        }
        if (m1.mode === 'STATUS_PANE_OVERLAY' && m2.mode === 'STATUS_PANE_OVERLAY') {
            return true;
        }
        // VIEWING_TRACE views are only equivalent if their traceIndex is the same.
        if (m1.mode === 'VIEWING_TRACE' && m2.mode === 'VIEWING_TRACE' && m1.traceIndex === m2.traceIndex) {
            return true;
        }
        return false;
    }
    #uninstallSourceMapsResolver() {
        if (this.#sourceMapsResolver) {
            // this set of NodeNames is cached by PIDs, so we clear it so we don't
            // use incorrect names from another trace that might happen to share
            // PID/TIDs.
            SourceMapsResolver.SourceMapsResolver.clearResolvedNodeNames();
            this.#sourceMapsResolver.removeEventListener(SourceMapsResolver.SourceMappingsUpdated.eventName, this.#onSourceMapsNodeNamesResolvedBound);
            this.#sourceMapsResolver.uninstall();
            this.#sourceMapsResolver = null;
        }
    }
    #removeStatusPane() {
        this.#setStatusDialog(null);
    }
    hasActiveTrace() {
        return this.#viewMode.mode === 'VIEWING_TRACE';
    }
    #changeView(newMode) {
        if (this.#viewModesEquivalent(this.#viewMode, newMode)) {
            return;
        }
        if (this.#viewMode.mode === 'VIEWING_TRACE') {
            // If the current / about to be "old" view was viewing a trace
            // we also uninstall any source maps resolver for the trace that was active.
            // If the user swaps back to this trace via the history dropdown, this will be reinstated.
            this.#uninstallSourceMapsResolver();
            // Store any modifications (e.g. annotations) that the user has created
            // on the current trace before we move away to a new view.
            this.#saveModificationsForActiveTrace();
            // No need to listen to annotation events, they cannot occur on non
            // visible traces. When a trace is made visible, this listener is added
            // back.
            const manager = ModificationsManager.activeManager();
            if (manager) {
                manager.removeEventListener(AnnotationModifiedEvent.eventName, this.#onAnnotationModifiedEventBound);
            }
        }
        this.#viewMode = newMode;
        this.updateTimelineControls();
        if (newMode.mode !== 'LANDING_PAGE') {
            // Only the landing page works without the minimap and the flame chart.
            this.#mountTraceView();
        }
        /**
         * Note that the TimelinePanel UI is really rendered in two distinct layers.
         * 1. status-pane-container: this is what renders both the StatusPane
         *    loading modal AND the landing page.
         *    What is important to note is that this renders ON TOP of the
         *    SearchableView widget, which is what holds the FlameChartView.
         *
         * 2. SearchableView: this is the container that renders
         *    TimelineFlameChartView and the rest of the flame chart code.
         *
         * What this layering means is that when we swap to the LANDING_PAGE or
         * STATUS_PANE_OVERLAY view, we don't actually need to reset the
         * SearchableView that is rendered behind it, because it won't be visible
         * and will be hidden behind the StatusPane/Landing Page.
         *
         * So the only time we update this SearchableView is when the user goes to
         * view a trace. That is why in the switch() statement below you won't see
         * any code that resets the SearchableView because we don't need to. We do
         * mark it as hidden, but mainly so the user can't accidentally use Cmd-F
         * to search a hidden view.
         */
        switch (newMode.mode) {
            case 'LANDING_PAGE': {
                this.#removeStatusPane();
                this.#showLandingPage();
                this.updateMiniMap();
                this.dispatchEventToListeners("IsViewingTrace" /* Events.IS_VIEWING_TRACE */, false);
                // Whilst we don't reset this, we hide it, mainly so the user cannot
                // hit Ctrl/Cmd-F and try to search when it isn't visible.
                this.#syncSearchableViewVisibility();
                return;
            }
            case 'VIEWING_TRACE': {
                this.#hideLandingPage();
                this.#setModelForActiveTrace();
                this.#removeStatusPane();
                this.#showSidebarIfRequired();
                this.#tryGetFlameChart()?.dimThirdPartiesIfRequired();
                this.dispatchEventToListeners("IsViewingTrace" /* Events.IS_VIEWING_TRACE */, true);
                return;
            }
            case 'STATUS_PANE_OVERLAY': {
                // We don't manage the StatusPane UI here; it is done in the
                // recordingStarted/recordingProgress callbacks, but we do make sure we
                // hide the landing page.
                this.#hideLandingPage();
                this.dispatchEventToListeners("IsViewingTrace" /* Events.IS_VIEWING_TRACE */, false);
                // We also hide the sidebar - else if the user is viewing a trace and
                // then load/record another, the sidebar remains visible.
                this.#hideSidebar();
                // Hide the SearchableView so Ctrl/Cmd-F cannot search a hidden trace
                // and flame chart overlays (such as comment pins rendered on
                // document.body) do not remain visible above the StatusDialog.
                this.#syncSearchableViewVisibility();
                return;
            }
            default:
                Platform.assertNever(newMode, 'Unsupported TimelinePanel viewMode');
        }
    }
    #activeTraceIndex() {
        if (this.#viewMode.mode === 'VIEWING_TRACE') {
            return this.#viewMode.traceIndex;
        }
        return null;
    }
    /**
     * Exposed for handling external requests.
     */
    get model() {
        return this.#traceEngineModel;
    }
    /**
     * NOTE: this method only exists to enable some layout tests to be migrated to the new engine.
     * DO NOT use this method within DevTools. It is marked as deprecated so
     * within DevTools you are warned when using the method.
     * @deprecated
     **/
    getParsedTraceForLayoutTests() {
        const traceIndex = this.#activeTraceIndex();
        if (traceIndex === null) {
            throw new Error('No trace index active.');
        }
        const data = this.#traceEngineModel.parsedTrace(traceIndex)?.data;
        if (!data) {
            throw new Error('No trace engine data found.');
        }
        return data;
    }
    /**
     * NOTE: this method only exists to enable some layout tests to be migrated to the new engine.
     * DO NOT use this method within DevTools. It is marked as deprecated so
     * within DevTools you are warned when using the method.
     * @deprecated
     **/
    getTraceEngineRawTraceEventsForLayoutTests() {
        const traceIndex = this.#activeTraceIndex();
        if (traceIndex === null) {
            throw new Error('No trace index active.');
        }
        const data = this.#traceEngineModel.parsedTrace(traceIndex);
        if (!data) {
            throw new Error('No trace engine data found.');
        }
        return data.traceEvents;
    }
    #onEntryHovered(entryIndex) {
        if (entryIndex === -1) {
            this.#tryGetMinimap()?.clearBoundsHighlight();
            return;
        }
        const traceEvent = this.#tryGetFlameChart()?.getMainDataProvider().eventByIndex(entryIndex);
        if (!traceEvent) {
            return;
        }
        const bounds = Trace.Helpers.Timing.traceWindowFromEvent(traceEvent);
        this.#tryGetMinimap()?.highlightBounds(bounds, /* withBracket */ false);
    }
    loadFromCpuProfile(profile, title) {
        if (this.state !== "Idle" /* State.IDLE */ || profile === null) {
            return;
        }
        this.prepareToLoadTimeline();
        this.loader = TimelineLoader.loadFromCpuProfile(profile, this, title);
    }
    setState(state) {
        this.state = state;
        this.updateTimelineControls();
    }
    #addSidebarIconToToolbar() {
        if (this.#showSidebarToggleButton) {
            return;
        }
        this.#showSidebarToggleButton = true;
        this.requestUpdate();
    }
    #removeSidebarIconFromToolbar() {
        if (!this.#showSidebarToggleButton) {
            return;
        }
        this.#showSidebarToggleButton = false;
        this.requestUpdate();
    }
    canRecord() {
        return !Root.Runtime.Runtime.isTraceApp();
    }
    #setupNavigationSetting() {
        const hideTheDialogForTests = localStorage.getItem('hide-shortcuts-dialog-for-test');
        const userHadShortcutsDialogOpenedOnce = this.#userHadShortcutsDialogOpenedOnce.get();
        this.#updateNavigationSettingSelection();
        this.#shortcutsDialogOpen = !userHadShortcutsDialogOpenedOnce && hideTheDialogForTests !== 'true' &&
            !Host.InspectorFrontendHost.isUnderTest();
        this.#userHadShortcutsDialogOpenedOnce.set(true);
        this.requestUpdate();
    }
    #updateNavigationSettingSelection() {
        const currentNavSetting = this.#navigationSetting.get();
        if (currentNavSetting === 'classic') {
            Host.userMetrics.navigationSettingAtFirstTimelineLoad(Host.UserMetrics.TimelineNavigationSetting.SWITCHED_TO_CLASSIC);
        }
        else if (currentNavSetting === 'modern') {
            Host.userMetrics.navigationSettingAtFirstTimelineLoad(Host.UserMetrics.TimelineNavigationSetting.SWITCHED_TO_MODERN);
        }
    }
    #getShortcutsInfo(isNavClassic) {
        const metaKey = Host.Platform.isMac() ? '⌘' : 'Ctrl';
        if (isNavClassic) {
            // Classic navigation = scroll to zoom.
            return [
                {
                    title: i18nString(UIStrings.timelineZoom),
                    rows: [
                        [{ key: 'Scroll ↕' }],
                        [{ key: 'W' }, { key: 'S' }, { joinText: 'or' }, { key: '+' }, { key: '-' }],
                        { footnote: 'hold shift for fast zoom' },
                    ],
                },
                {
                    title: i18nString(UIStrings.timelineScrollPan),
                    rows: [
                        [{ key: 'Shift' }, { joinText: '+' }, { key: 'Scroll ↕' }],
                        [{ key: 'Scroll ↔' }, { joinText: 'or' }, { key: 'A' }, { key: 'D' }],
                        [
                            { key: 'Drag' },
                            { joinText: 'or' },
                            { key: 'Shift' },
                            { joinText: '+' },
                            { key: '↑' },
                            { key: '↓' },
                            { key: '←' },
                            { key: '→' },
                        ],
                    ],
                },
            ];
        }
        // New navigation where scroll = scroll.
        return [
            {
                title: i18nString(UIStrings.timelineZoom),
                rows: [
                    [{ key: metaKey }, { joinText: '+' }, { key: 'Scroll ↕' }],
                    [{ key: 'W' }, { key: 'S' }, { joinText: 'or' }, { key: '+' }, { key: '-' }],
                    { footnote: '' },
                ],
            },
            {
                title: i18nString(UIStrings.timelineScrollPan),
                rows: [
                    [{ key: 'Scroll ↕' }],
                    [
                        { key: 'Shift' },
                        { joinText: '+' },
                        { key: 'Scroll ↕' },
                        { joinText: 'or' },
                        { key: 'Scroll ↔' },
                        { joinText: 'or' },
                        { key: 'A' },
                        { key: 'D' },
                    ],
                    [
                        { key: 'Drag' },
                        { joinText: 'or' },
                        { key: 'Shift' },
                        { joinText: '+' },
                        { key: '↑' },
                        { key: '↓' },
                        { key: '←' },
                        { key: '→' },
                    ],
                ],
            },
        ];
    }
    createSettingsPane() {
        this.showSettingsPaneSetting =
            Common.Settings.Settings.instance().createSetting('timeline-show-settings-toolbar', false);
        this.#hasSettingsToggle = true;
        SDK.NetworkManager.MultitargetNetworkManager.instance().addEventListener("ConditionsChanged" /* SDK.NetworkManager.MultitargetNetworkManager.Events.CONDITIONS_CHANGED */, this.updateShowSettingsToolbarButton, this);
        SDK.CPUThrottlingManager.CPUThrottlingManager.instance().addEventListener("RateChanged" /* SDK.CPUThrottlingManager.Events.RATE_CHANGED */, this.updateShowSettingsToolbarButton, this);
        this.disableCaptureJSProfileSetting.addChangeListener(this.updateShowSettingsToolbarButton, this);
        this.captureLayersAndPicturesSetting.addChangeListener(this.updateShowSettingsToolbarButton, this);
        this.captureSelectorStatsSetting.addChangeListener(this.updateShowSettingsToolbarButton, this);
        this.showSettingsPaneSetting.addChangeListener(this.updateSettingsPaneVisibility, this);
        this.#showSettingsPane = this.showSettingsPaneSetting.get();
    }
    #toggleSettingsPane = () => {
        // The pane can be hidden while the setting stays enabled (see `#hideLandingPage`),
        // so toggle the visible state rather than the setting value.
        this.#showSettingsPane = !this.#showSettingsPane;
        this.showSettingsPaneSetting.set(this.#showSettingsPane);
        this.requestUpdate();
    };
    #settingsToggleViewInput() {
        if (!this.#hasSettingsToggle) {
            return null;
        }
        const warnings = this.#settingsToggleWarnings;
        return {
            toggled: this.#showSettingsPane,
            checked: warnings.length > 0,
            title: warnings.length ? warnings.join('\n') : i18nString(UIStrings.captureSettings),
            onToggle: this.#toggleSettingsPane,
        };
    }
    prepareToLoadTimeline() {
        console.assert(this.state === "Idle" /* State.IDLE */);
        this.setState("Loading" /* State.LOADING */);
    }
    async saveToFile(config) {
        if (this.state !== "Idle" /* State.IDLE */) {
            return;
        }
        if (this.#viewMode.mode !== 'VIEWING_TRACE') {
            return;
        }
        const parsedTrace = this.#traceEngineModel.parsedTrace(this.#viewMode.traceIndex);
        if (!parsedTrace) {
            return;
        }
        // Map scripts by ID so extension script content can be removed. Read them
        // from the saved trace's `parsedTrace.data`, because the global `Scripts`
        // handler state is reset after every parse.
        const mappedScriptsWithData = parsedTrace.data.Scripts.scripts;
        const scriptByIdMap = new Map();
        for (const mapScript of mappedScriptsWithData) {
            scriptByIdMap.set(`${mapScript.isolate}.${mapScript.scriptId}`, mapScript);
        }
        const traceEvents = parsedTrace.traceEvents.map(event => {
            if (Trace.Types.Events.isAnyScriptSourceEvent(event) && event.name !== 'StubScriptCatchup') {
                const mappedScript = scriptByIdMap.get(`${event.args.data.isolate}.${event.args.data.scriptId}`);
                if (!config.includeResourceContent ||
                    (mappedScript?.url && Trace.Helpers.Trace.isExtensionUrl(mappedScript.url))) {
                    return {
                        cat: event.cat,
                        name: 'StubScriptCatchup',
                        ts: event.ts,
                        dur: event.dur,
                        ph: event.ph,
                        pid: event.pid,
                        tid: event.tid,
                        args: {
                            data: { isolate: event.args.data.isolate, scriptId: event.args.data.scriptId },
                        },
                    };
                }
            }
            return event;
        });
        const metadata = parsedTrace.metadata;
        metadata.modifications = config.addModifications ? ModificationsManager.activeManager()?.toJSON() : undefined;
        // NOTE: we used to export the track configuration changes into the trace
        // file here.
        // We don't do this now because as of August 2025 (M141) track
        // configuration is persisted globally (not per trace). When a user imports
        // a trace, we don't look for any configuration (as we treat the user's
        // DevTools config as the canonical config), so it doesn't make sense to
        // export the config.
        try {
            await this.innerSaveToFile(traceEvents, metadata, {
                includeResourceContent: config.includeResourceContent,
                includeSourceMaps: config.includeSourceMaps,
                addModifications: config.addModifications,
                shouldCompress: config.shouldCompress,
            });
        }
        catch (e) {
            // We expect the error to be an Error class, but this deals with any weird case where it's not.
            const error = e instanceof Error ? e : new Error(e);
            console.error(error.stack);
            if (error.name === 'AbortError') {
                // The user cancelled the action, so this is not an error we need to report.
                return;
            }
            this.#showExportTraceErrorDialog(error);
        }
        finally {
            this.#setStatusDialog(null);
        }
    }
    async innerSaveToFile(traceEvents, metadata, config) {
        this.#setStatusDialog({
            mode: 'tinted',
            hideStopButton: true,
            showProgress: true,
            statusText: i18nString(UIStrings.preparingTraceForDownload),
            progressActivity: i18nString(UIStrings.preparingTraceForDownload),
            progressPercent: 0,
            onButtonClick: () => {
                this.#setStatusDialog(null);
            },
        });
        await this.updateComplete;
        await UI.Widget.Widget.allUpdatesComplete;
        // Not sure why the above isn't sufficient.
        await new Promise(resolve => requestAnimationFrame(resolve));
        await new Promise(resolve => requestAnimationFrame(resolve));
        // Base the filename on the trace's time of recording
        const isoDate = Platform.DateUtilities.toISO8601Compact(metadata.startTime ? new Date(metadata.startTime) : new Date());
        const isCpuProfile = metadata.dataOrigin === Trace.Types.File.DataOrigin.CPU_PROFILE;
        const { includeResourceContent, includeSourceMaps } = config;
        metadata.enhancedTraceVersion =
            includeResourceContent ? SDK.EnhancedTracesParser.EnhancedTracesParser.enhancedTraceVersion : undefined;
        let fileName = (isCpuProfile ? `CPU-${isoDate}.cpuprofile` : `Trace-${isoDate}.json`);
        let blobParts = [];
        if (isCpuProfile) {
            const profile = Trace.Helpers.SamplesIntegrator.SamplesIntegrator.extractCpuProfileFromFakeTrace(traceEvents);
            blobParts = [JSON.stringify(profile)];
        }
        else {
            const filteredMetadataSourceMaps = includeResourceContent && includeSourceMaps ? this.#filterMetadataSourceMaps(metadata) : undefined;
            const filteredResources = includeResourceContent ? this.#filterMetadataResoures(metadata) : undefined;
            const formattedTraceIter = traceJsonGenerator(traceEvents, {
                ...metadata,
                sourceMaps: filteredMetadataSourceMaps,
                resources: filteredResources,
            });
            // Wrap each chunk in a Blob as soon as it is generated, so that each
            // chunk string can be garbage collected straight away. Collecting all
            // the strings first would hold the whole serialized trace in the JS heap.
            for (const chunk of formattedTraceIter) {
                blobParts.push(new Blob([chunk]));
            }
        }
        if (!blobParts.length) {
            throw new Error('Trace content empty');
        }
        let blob = new Blob(blobParts, { type: 'application/json' });
        blobParts.length = 0; // Don't retain this large object for the remaining lifetime of this function.
        if (config.shouldCompress) {
            this.#updateStatusDialog({
                statusText: i18nString(UIStrings.compressingTraceForDownload),
                progressActivity: i18nString(UIStrings.compressingTraceForDownload),
                progressPercent: 0,
            });
            fileName = `${fileName}.gz`;
            const inputSize = blob.size;
            const monitoredStream = Common.Gzip.createMonitoredStream(blob.stream(), bytesRead => {
                this.#updateStatusDialogProgress(i18nString(UIStrings.compressingTraceForDownload), bytesRead / inputSize * 100);
            });
            const gzStream = Common.Gzip.compressStream(monitoredStream);
            blob = await new Response(gzStream, {
                headers: { 'Content-Type': 'application/gzip' },
            }).blob();
            // At this point this should be true:
            //  blobParts.join('') === (await gzBlob.arrayBuffer().then(bytes => Common.Gzip.arrayBufferToString(bytes)))
        }
        const blobType = blob.type; // blob may be reassigned later.
        // In some cases Base64.encode() can return undefined; see crbug.com/436482118 for details.
        let bytesAsB64 = null;
        try {
            // The maximum string length in v8 is `2 ** 29 - 23`, aka 538 MB.
            // If the gzipped&base64-encoded trace is larger than that, this'll throw a RangeError.
            this.#updateStatusDialog({
                statusText: i18nString(UIStrings.encodingTraceForDownload),
                progressActivity: i18nString(UIStrings.encodingTraceForDownload),
                progressPercent: 100,
            });
            bytesAsB64 = await Common.Base64.encode(blob);
            blob = new Blob(); // Don't retain this large object for the remaining lifetime of this function.
        }
        catch (err) {
            if (err instanceof Error && err.message.startsWith('failed to convert to base64')) {
                // Expected and handled below.
            }
            else {
                throw err;
            }
        }
        if (bytesAsB64) {
            const contentData = new TextUtils.ContentData.ContentData(bytesAsB64, /* isBase64=*/ true, blobType);
            await Workspace.FileManager.FileManager.instance().save(fileName, contentData, /* forceSaveAs=*/ true);
            Workspace.FileManager.FileManager.instance().close(fileName);
        }
        else {
            // Fallback scenario used in edge case where trace.gz.base64 is larger than 538 MB.
            const url = URL.createObjectURL(blob);
            Object.assign(document.createElement('a'), { href: url, download: fileName }).click();
            URL.revokeObjectURL(url);
        }
        this.#setStatusDialog(null);
    }
    async handleSaveToFileAction() {
        await this.saveToFile(TimelineComponents.ExportTraceOptions.getCurrentExportTraceConfig());
    }
    #filterMetadataSourceMaps(metadata) {
        if (!metadata.sourceMaps) {
            return undefined;
        }
        // extensions sourcemaps provide little to no-value for the exported trace
        // debugging, so they are filtered out.
        return metadata.sourceMaps.filter(value => {
            return !Trace.Helpers.Trace.isExtensionUrl(value.url);
        });
    }
    #filterMetadataResoures(metadata) {
        if (!metadata.resources) {
            return undefined;
        }
        return metadata.resources;
    }
    #showExportTraceErrorDialog(error) {
        this.#setStatusDialog({
            mode: 'opaque',
            description: error.message ?? error.toString(),
            buttonText: i18nString(UIStrings.close),
            hideStopButton: false,
            showProgress: false,
            showTimer: false,
            statusText: i18nString(UIStrings.exportingFailed),
            onButtonClick: () => {
                this.#setStatusDialog(null);
            },
        });
    }
    async showHistoryDropdown() {
        const anchor = this.contentElement.querySelector('.history-dropdown-button');
        if (!anchor) {
            return;
        }
        const recordingData = await this.#historyManager.showHistoryDropDown(anchor);
        if (recordingData) {
            if (recordingData.type === 'LANDING_PAGE') {
                this.#changeView({ mode: 'LANDING_PAGE' });
            }
            else {
                this.#changeView({
                    mode: 'VIEWING_TRACE',
                    traceIndex: recordingData.parsedTraceIndex,
                });
            }
        }
    }
    async revealCPUThrottling() {
        // The capture settings pane is not rendered in Node mode or when recording is unavailable.
        if (this.#isNode || !this.canRecord()) {
            return;
        }
        this.showSettingsPaneSetting.set(true);
        this.updateSettingsPaneVisibility();
        await this.updateComplete;
        this.#viewOutput.focusAndHighlightCPUThrottling?.();
    }
    revealParsedTrace(revealable) {
        const index = this.model.indexForTrace(revealable.parsedTrace);
        if (index === -1) {
            return;
        }
        if (this.#activeTraceIndex() === index) {
            // Already viewing this trace.
            return;
        }
        this.#changeView({
            mode: 'VIEWING_TRACE',
            traceIndex: index,
        });
    }
    navigateHistory(direction) {
        const recordingData = this.#historyManager.navigate(direction);
        // When navigating programmatically, you cannot navigate to the landing page
        // view, so we can discount that possibility here.
        if (recordingData?.type === 'TRACE_INDEX') {
            this.#changeView({
                mode: 'VIEWING_TRACE',
                traceIndex: recordingData.parsedTraceIndex,
            });
        }
        return true;
    }
    #saveModificationsForActiveTrace() {
        if (this.#viewMode.mode !== 'VIEWING_TRACE') {
            return;
        }
        const newModifications = ModificationsManager.activeManager()?.toJSON();
        if (newModifications) {
            this.#traceEngineModel.overrideModifications(this.#viewMode.traceIndex, newModifications);
        }
    }
    selectFileToLoad() {
        this.#viewOutput.openFileSelector?.();
    }
    async loadFromFile(file) {
        if (this.state !== "Idle" /* State.IDLE */) {
            return;
        }
        const content = await Common.Gzip.fileToString(file);
        if (content.includes('enhancedTraceVersion')) {
            this.#launchRehydratedSession(content);
        }
        else {
            this.loader = TimelineLoader.loadFromParsedJsonFile(JSON.parse(content), this);
            this.prepareToLoadTimeline();
        }
    }
    #launchRehydratedSession(traceJson) {
        let pathToLaunch = null;
        const url = new URL(window.location.href);
        const pathToEntrypoint = url.pathname.slice(0, url.pathname.lastIndexOf('/'));
        url.pathname = `${pathToEntrypoint}/trace_app.html`;
        url.search = '';
        pathToLaunch = url.toString();
        // Clarifying the window the code is referring to
        const hostWindow = window;
        const rehydratingWindow = this.isDocked() ?
            hostWindow.open(pathToLaunch, /* target: */ '_blank', 'noopener=false,popup=false') :
            hostWindow.open(pathToLaunch, /* target: */ undefined, 'noopener=false,popup=true');
        if (!rehydratingWindow) {
            return;
        }
        function onMessageHandler(ev) {
            if (ev.source !== rehydratingWindow || ev.data?.type !== 'REHYDRATING_WINDOW_READY') {
                return;
            }
            rehydratingWindow?.postMessage({ type: 'REHYDRATING_TRACE_FILE', traceJson }, url.origin);
            hostWindow.removeEventListener('message', onMessageHandler);
        }
        hostWindow.addEventListener('message', onMessageHandler);
    }
    async loadFromURL(url) {
        if (this.state !== "Idle" /* State.IDLE */) {
            return;
        }
        this.prepareToLoadTimeline();
        this.loader = await TimelineLoader.loadFromURL(url, this);
    }
    isDocked() {
        return UI.DockController.DockController.instance().dockSide() !== "undocked" /* UI.DockController.DockState.UNDOCKED */;
    }
    updateMiniMap() {
        if (this.#viewMode.mode !== 'VIEWING_TRACE') {
            this.#minimapData = null;
            this.#tryGetMinimap()?.setData(null);
            this.requestUpdate();
            return;
        }
        const parsedTrace = this.#traceEngineModel.parsedTrace(this.#viewMode.traceIndex);
        const isCpuProfile = parsedTrace?.metadata.dataOrigin === Trace.Types.File.DataOrigin.CPU_PROFILE;
        if (!parsedTrace) {
            return;
        }
        this.#minimapData = {
            parsedTrace,
            isCpuProfile,
            settings: {
                showScreenshots: this.showScreenshotsSetting.get(),
                showMemory: this.showMemorySetting.get(),
            },
        };
        this.#tryGetMinimap()?.setData(this.#minimapData);
        this.requestUpdate();
    }
    onMemoryModeChanged() {
        this.#tryGetFlameChart()?.updateCountersGraphToggle(this.showMemorySetting.get());
        this.updateMiniMap();
        this.doResize();
        this.select(null);
    }
    onDimThirdPartiesChanged() {
        this.requestUpdate();
        if (this.#viewMode.mode !== 'VIEWING_TRACE') {
            return;
        }
        this.#tryGetFlameChart()?.dimThirdPartiesIfRequired();
    }
    #extensionDataVisibilityChanged() {
        this.#tryGetFlameChart()?.rebuildDataForTrace({ updateType: 'REDRAW_EXISTING_TRACE' });
    }
    updateSettingsPaneVisibility() {
        if (this.#isNode || !this.canRecord()) {
            return;
        }
        const showSettingsPane = this.showSettingsPaneSetting.get();
        if (this.#showSettingsPane === showSettingsPane) {
            return;
        }
        this.#showSettingsPane = showSettingsPane;
        this.requestUpdate();
    }
    updateShowSettingsToolbarButton() {
        if (!this.#hasSettingsToggle) {
            return;
        }
        const messages = [];
        if (SDK.CPUThrottlingManager.CPUThrottlingManager.instance().cpuThrottlingRate() !== 1) {
            messages.push(i18nString(UIStrings.CpuThrottlingIsEnabled));
        }
        if (SDK.NetworkManager.MultitargetNetworkManager.instance().isThrottling()) {
            messages.push(i18nString(UIStrings.NetworkThrottlingIsEnabled));
        }
        if (this.captureLayersAndPicturesSetting.get()) {
            messages.push(i18nString(UIStrings.SignificantOverheadDueToPaint));
        }
        if (this.captureSelectorStatsSetting.get()) {
            messages.push(i18nString(UIStrings.SelectorStatsEnabled));
        }
        if (this.disableCaptureJSProfileSetting.get()) {
            messages.push(i18nString(UIStrings.JavascriptSamplingIsDisabled));
        }
        this.#settingsToggleWarnings = messages;
        this.requestUpdate();
    }
    setUIControlsEnabled(enabled) {
        this.#uiControlsEnabled = enabled;
        this.requestUpdate();
    }
    async #evaluateInspectedURL() {
        if (!this.controller) {
            return Platform.DevToolsPath.EmptyUrlString;
        }
        // target.inspectedURL is reliably populated, however it lacks any url #hash
        const inspectedURL = this.controller.primaryPageTarget.inspectedURL();
        // We'll use the navigationHistory to acquire the current URL including hash
        const resourceTreeModel = this.controller.primaryPageTarget.model(SDK.ResourceTreeModel.ResourceTreeModel);
        const navHistory = resourceTreeModel && await resourceTreeModel.navigationHistory();
        if (!resourceTreeModel || !navHistory) {
            return inspectedURL;
        }
        const { currentIndex, entries } = navHistory;
        const navigationEntry = entries[currentIndex];
        return navigationEntry.url;
    }
    async #startCPUProfilingRecording() {
        try {
            this.cpuProfiler = UI.Context.Context.instance().flavor(SDK.CPUProfilerModel.CPUProfilerModel);
            if (!this.cpuProfiler) {
                // If there is no isolate selected, we will profile the first isolate that devtools connects to.
                // If we profile all target, but this will cause some bugs like time for the function is calculated wrong,
                // because the profiles will be concated and sorted together, so the total time will be amplified.
                // Multiple targets problem might happen when you inspect multiple node servers on different port at same time,
                // or when you let DevTools listen to both localhost:9229 & 127.0.0.1:9229.
                const firstNodeTarget = SDK.TargetManager.TargetManager.instance().targets().find(target => target.type() === SDK.Target.Type.NODE);
                if (!firstNodeTarget) {
                    throw new Error('Could not load any Node target.');
                }
                if (firstNodeTarget) {
                    this.cpuProfiler = firstNodeTarget.model(SDK.CPUProfilerModel.CPUProfilerModel);
                }
            }
            this.setUIControlsEnabled(false);
            this.#changeView({ mode: 'STATUS_PANE_OVERLAY' });
            if (!this.cpuProfiler) {
                throw new Error('No Node target is found.');
            }
            await SDK.TargetManager.TargetManager.instance().suspendAllTargets('performance-timeline');
            await this.cpuProfiler.startRecording();
            this.#updateStatusDialog({ statusText: i18nString(UIStrings.tracing) });
            this.recordingStarted();
        }
        catch (e) {
            await this.recordingFailed(e.message);
        }
    }
    async #startTraceRecording() {
        try {
            // We record against the root target, but also need to use the
            // primaryPageTarget to inspect the current URL. For more info, see the
            // JSDoc comment on the TimelineController constructor.
            const rootTarget = SDK.TargetManager.TargetManager.instance().rootTarget();
            const primaryPageTarget = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
            if (!primaryPageTarget) {
                throw new Error('Could not load primary page target.');
            }
            if (!rootTarget) {
                throw new Error('Could not load root target.');
            }
            if (UIDevtoolsUtils.isUiDevTools()) {
                this.controller = new UIDevtoolsController(rootTarget, primaryPageTarget, this);
            }
            else {
                this.controller = new TimelineController(rootTarget, primaryPageTarget, this);
            }
            this.setUIControlsEnabled(false);
            this.#changeView({ mode: 'STATUS_PANE_OVERLAY' });
            if (!this.controller) {
                throw new Error('Could not create Timeline controller');
            }
            const urlToTrace = await this.#evaluateInspectedURL();
            // Resolve the user's screenshot capture preset (resolution x frame count).
            // All presets are sized to fit within the backend's per-session memory
            // budget, which the backend additionally enforces. Forward the values
            // only when screenshots are actually being captured.
            const screenshotPreset = SCREENSHOT_CAPTURE_PRESETS.find(p => p.key === this.screenshotCaptureModeSetting.get()) ??
                SCREENSHOT_CAPTURE_PRESETS[0];
            // Order is important here: we tell the controller to start recording, which enables tracing.
            await this.controller.startRecording({
                enableJSSampling: !this.disableCaptureJSProfileSetting.get(),
                capturePictures: this.captureLayersAndPicturesSetting.get(),
                captureFilmStrip: this.showScreenshotsSetting.get(),
                captureSelectorStats: this.captureSelectorStatsSetting.get(),
                navigateToUrl: this.recordingPageReload ? urlToTrace : undefined,
                ...(this.showScreenshotsSetting.get() ?
                    { screenshotMaxSize: screenshotPreset.maxSize, screenshotMaxCount: screenshotPreset.maxCount } :
                    {}),
            });
            // Once we get here, we know tracing is active.
            this.recordingStarted();
        }
        catch (e) {
            await this.recordingFailed(e.message);
        }
    }
    async startRecording() {
        console.assert(!this.#statusDialogConfig, 'Status pane is already opened.');
        this.setState("StartPending" /* State.START_PENDING */);
        this.showRecordingStarted();
        if (this.#isNode) {
            await this.#startCPUProfilingRecording();
        }
        else {
            await this.#startTraceRecording();
        }
        Badges.UserBadges.instance().recordAction(Badges.BadgeAction.PERFORMANCE_RECORDING_STARTED);
    }
    async stopRecording() {
        if (this.state !== "Recording" /* State.RECORDING */) {
            return;
        }
        this.#updateStatusDialog({
            timerRunning: false,
            hideStopButton: true,
            statusText: i18nString(UIStrings.stoppingTimeline),
            progressActivity: i18nString(UIStrings.received),
            progressPercent: 0,
        });
        this.setState("StopPending" /* State.STOP_PENDING */);
        if (this.controller) {
            await this.controller.stopRecording();
            this.setUIControlsEnabled(true);
            await this.controller.dispose();
            this.controller = null;
            return;
        }
        if (this.cpuProfiler) {
            const profile = await this.cpuProfiler.stopRecording();
            this.setState("Idle" /* State.IDLE */);
            this.loadFromCpuProfile(profile);
            this.setUIControlsEnabled(true);
            this.cpuProfiler = null;
            await SDK.TargetManager.TargetManager.instance().resumeAllTargets();
        }
    }
    async recordingFailed(error, rawEvents) {
        this.#setStatusDialog({
            mode: 'opaque',
            description: error,
            buttonText: i18nString(UIStrings.close),
            hideStopButton: false,
            statusText: i18nString(UIStrings.recordingFailed),
            rawEvents,
            // When recording failed, we should load null to go back to the landing page.
            onButtonClick: async () => {
                this.#setStatusDialog(null);
                await this.loadingComplete(
                /* no collectedEvents */ [], 
                /* exclusiveFilter= */ null, 
                /* metadata= */ null);
            },
        });
        this.setState("RecordingFailed" /* State.RECORDING_FAILED */);
        this.traceLoadStart = null;
        this.setUIControlsEnabled(true);
        if (this.controller) {
            await this.controller.dispose();
            this.controller = null;
        }
        // Ensure we resume all targets, otherwise DevTools remains unresponsive in the event of an error.
        void SDK.TargetManager.TargetManager.instance().resumeAllTargets();
    }
    onSuspendStateChanged() {
        this.updateTimelineControls();
    }
    updateTimelineControls() {
        if (this.#viewMode.mode === 'VIEWING_TRACE') {
            this.#addSidebarIconToToolbar();
        }
        this.#historyManager.setEnabled(this.state === "Idle" /* State.IDLE */);
        this.toggleRecordAction.setToggled(this.state === "Recording" /* State.RECORDING */);
        this.toggleRecordAction.setEnabled(this.state === "Recording" /* State.RECORDING */ || this.state === "Idle" /* State.IDLE */);
        if (this.canRecord()) {
            this.recordReloadAction.setEnabled(this.#isNode ? false : this.state === "Idle" /* State.IDLE */);
        }
        this.requestUpdate();
    }
    async toggleRecording() {
        if (this.state === "Idle" /* State.IDLE */) {
            this.recordingPageReload = false;
            await this.startRecording();
            Host.userMetrics.actionTaken(Host.UserMetrics.Action.TimelineStarted);
        }
        else if (this.state === "Recording" /* State.RECORDING */) {
            await this.stopRecording();
        }
    }
    recordReload() {
        if (this.state !== "Idle" /* State.IDLE */) {
            return;
        }
        this.recordingPageReload = true;
        void this.startRecording();
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.TimelinePageReloadStarted);
    }
    onClearButton() {
        this.#historyManager.clear();
        this.#instantiateNewModel();
        ModificationsManager.reset();
        this.#uninstallSourceMapsResolver();
        this.#activeParsedTrace = null;
        this.#annotationsData = { annotations: [], annotationEntryToColorMap: new Map() };
        this.selection = null;
        this.#tryGetFlameChart()?.setModel(null);
        this.#entityMapper = null;
        this.#eventToRelatedInsights.clear();
        Trace.Helpers.SyntheticEvents.SyntheticEventsManager.reset();
        this.#changeView({ mode: 'LANDING_PAGE' });
        // Clear the sidebar after `#changeView()` hides it so `#insightToRestoreOnOpen`
        // saved in `willHide()` is cleared and the queued clear update runs immediately.
        this.#tryGetSidebar()?.setParsedTrace(null);
        UI.Context.Context.instance().setFlavor(AiAssistanceModel.AIContext.AgentFocus, null);
    }
    #hasActiveTrace() {
        return this.#viewMode.mode === 'VIEWING_TRACE';
    }
    #applyActiveFilters(traceIsGeneric, exclusiveFilter = null) {
        if (traceIsGeneric ||
            Common.Settings.Settings.instance()
                .resolve(SettingUIRegistration.TimelineSettings.timelineShowAllEventsSettingDescriptor)
                .get()) {
            return;
        }
        const newActiveFilters = exclusiveFilter ? [exclusiveFilter] : [
            TimelineUIUtils.visibleEventsFilter(),
        ];
        ActiveFilters.instance().setFilters(newActiveFilters);
    }
    /**
     * Called when we update the active trace that is being shown to the user.
     * This is called from {@link TimelinePanel.#changeView} when we change the UI to show a
     * trace - either one the user has just recorded/imported, or one they have
     * navigated to via the dropdown.
     *
     * If you need code to execute whenever the active trace changes, this is the method to use.
     * If you need code to execute ONLY ON NEW TRACES, then use {@link TimelinePanel.loadingComplete}
     * You should not call this method directly if you want the UI to update; use
     * {@link TimelinePanel.#changeView} to control what is shown to the user.
     */
    #setModelForActiveTrace() {
        if (this.#viewMode.mode !== 'VIEWING_TRACE') {
            return;
        }
        const { traceIndex } = this.#viewMode;
        const parsedTrace = this.#traceEngineModel.parsedTrace(traceIndex);
        const syntheticEventsManager = this.#traceEngineModel.syntheticTraceEventsManager(traceIndex);
        if (!parsedTrace || !syntheticEventsManager) {
            // This should not happen, because you can only get into the
            // VIEWING_TRACE viewMode if you have a valid trace index from the
            // Trace Engine. If it does, let's bail back to the landing page.
            console.error(`setModelForActiveTrace was called with an invalid trace index: ${traceIndex}`);
            this.#changeView({ mode: 'LANDING_PAGE' });
            return;
        }
        Trace.Helpers.SyntheticEvents.SyntheticEventsManager.activate(syntheticEventsManager);
        this.#minimapData = null;
        this.#tryGetMinimap()?.reset();
        // Order is important: the bounds must be set before we initiate any UI
        // rendering.
        const data = parsedTrace.data;
        TraceBounds.TraceBounds.BoundsManager.instance().resetWithNewBounds(data.Meta.traceBounds);
        // Set up the modifications manager for the newly active trace.
        // The order is important: this needs to happen before we trigger a flame chart redraw by setting the model.
        // (it could happen after, but then we would need to trigger a fresh redraw so let's not do that)
        const currentManager = ModificationsManager.initAndActivateModificationsManager(this.#traceEngineModel, traceIndex);
        if (!currentManager) {
            console.error('ModificationsManager could not be created or activated.');
        }
        this.#updateStatusDialogProgress(i18nString(UIStrings.processed), 70);
        const flameChart = this.#tryGetFlameChart();
        flameChart?.setModel({ parsedTrace, eventToRelatedInsightsMap: this.#eventToRelatedInsights });
        flameChart?.resizeToPreferredHeights();
        // Reset the visual selection as we've just swapped to a new trace.
        void flameChart?.setSelectionAndReveal(null);
        this.#activeParsedTrace = parsedTrace;
        this.#tryGetSidebar()?.setParsedTrace(parsedTrace);
        this.#syncSearchableViewVisibility();
        const exclusiveFilter = this.#exclusiveFilterPerTrace.get(traceIndex) ?? null;
        this.#applyActiveFilters(parsedTrace.data.Meta.traceIsGeneric, exclusiveFilter);
        this.#annotationsExist = Boolean(currentManager && currentManager.getAnnotations().length > 0);
        this.requestUpdate();
        // Add ModificationsManager listeners for annotations change to update the
        // Annotation Overlays.
        currentManager?.addEventListener(AnnotationModifiedEvent.eventName, this.#onAnnotationModifiedEventBound);
        // To calculate the activity we might want to zoom in, we use the top-most main-thread track.
        // If the trace has an active breadcrumb that is not the initial full trace breadcrumb, restore
        // its bounds in BoundsManager instead of auto-zooming (since resetWithNewBounds() above resets
        // BoundsManager to the full trace bounds on every trace switch).
        const breadcrumbs = currentManager?.getTimelineBreadcrumbs();
        const hasActiveBreadcrumb = breadcrumbs ? breadcrumbs.activeBreadcrumb !== breadcrumbs.initialBreadcrumb : false;
        if (hasActiveBreadcrumb && breadcrumbs) {
            breadcrumbs.setActiveBreadcrumb(breadcrumbs.activeBreadcrumb, { removeChildBreadcrumbs: false, updateVisibleWindow: true });
        }
        else {
            const topMostMainThreadAppender = flameChart?.getMainDataProvider().compatibilityTracksAppenderInstance().threadAppenders().at(0);
            const zoomWindow = calculateAutoZoomWindow(parsedTrace.data.Meta.traceBounds, topMostMainThreadAppender?.getEntries());
            if (zoomWindow) {
                TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(zoomWindow);
            }
        }
        // Add overlays for annotations loaded from the trace file
        const currModificationManager = ModificationsManager.activeManager();
        if (currModificationManager) {
            const annotations = currModificationManager.getAnnotations();
            const annotationEntryToColorMap = this.buildColorsAnnotationsMap(annotations);
            this.#annotationsData = { annotations, annotationEntryToColorMap };
            this.#tryGetSidebar()?.setAnnotations(annotations, annotationEntryToColorMap);
            flameChart?.bulkAddOverlays(currModificationManager.getOverlays());
        }
        // Set up line level profiling with CPU profiles.
        const primaryPageTarget = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
        // Gather up all CPU Profiles we found when parsing this trace.
        const cpuProfiles = Array.from(parsedTrace.data.Samples.profilesInProcess).flatMap(([_processId, threadsInProcess]) => {
            const profiles = Array.from(threadsInProcess.values()).map(profileData => profileData.parsedProfile);
            return profiles;
        });
        PerfUI.LineLevelProfile.Performance.instance().initialize(cpuProfiles, primaryPageTarget);
        // Initialize EntityMapper
        this.#entityMapper = Trace.EntityMapper.EntityMapper.getOrCreate(parsedTrace);
        // Set up SourceMapsResolver to ensure we resolve any function names in
        // profile calls.
        // Pass in the entity mapper.
        this.#sourceMapsResolver = new SourceMapsResolver.SourceMapsResolver(parsedTrace, this.#entityMapper, Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance(), this.#targetManager);
        this.#sourceMapsResolver.addEventListener(SourceMapsResolver.SourceMappingsUpdated.eventName, this.#onSourceMapsNodeNamesResolvedBound);
        void this.#sourceMapsResolver.install();
        this.#updateStatusDialogProgress(i18nString(UIStrings.processed), 80);
        this.updateMiniMap();
        this.#updateStatusDialogProgress(i18nString(UIStrings.processed), 90);
        this.updateTimelineControls();
        this.#maybeCreateHiddenTracksBanner(parsedTrace);
        this.#setActiveInsight(null);
        this.#eventToRelatedInsights.clear();
        if (parsedTrace.insights) {
            for (const [insightSetKey, insightSet] of parsedTrace.insights) {
                for (const model of Object.values(insightSet.model)) {
                    let relatedEvents = model.relatedEvents;
                    if (!relatedEvents) {
                        relatedEvents = new Map();
                    }
                    else if (Array.isArray(relatedEvents)) {
                        relatedEvents = new Map(relatedEvents.map(e => [e, []]));
                    }
                    for (const [event, messages] of relatedEvents.entries()) {
                        const relatedInsights = this.#eventToRelatedInsights.get(event) ?? [];
                        this.#eventToRelatedInsights.set(event, relatedInsights);
                        relatedInsights.push({
                            insightLabel: model.title,
                            messages,
                            activateInsight: () => {
                                this.#setActiveInsight({ model, insightSetKey });
                            },
                        });
                    }
                }
            }
        }
        // When the timeline is loaded for the first time, setup the shortcuts dialog and log what navigation setting is selected.
        // Logging the setting on the first timeline load will allow us to get an estimate number of people using each option.
        if (!this.#navigationSettingInitialized && this.#traceEngineModel.size() === 1) {
            this.#navigationSettingInitialized = true;
            this.#setupNavigationSetting();
            if (this.#navigationSetting.get() === 'classic') {
                Host.userMetrics.navigationSettingAtFirstTimelineLoad(Host.UserMetrics.TimelineNavigationSetting.CLASSIC_AT_SESSION_FIRST_TRACE);
            }
            else {
                Host.userMetrics.navigationSettingAtFirstTimelineLoad(Host.UserMetrics.TimelineNavigationSetting.MODERN_AT_SESSION_FIRST_TRACE);
            }
        }
        if (parsedTrace.metadata.dataOrigin !== Trace.Types.File.DataOrigin.CPU_PROFILE) {
            UI.Context.Context.instance().setFlavor(AiAssistanceModel.AIContext.AgentFocus, AiAssistanceModel.AIContext.AgentFocus.fromParsedTrace(parsedTrace));
        }
    }
    #onAnnotationModifiedEvent(e) {
        const event = e;
        const announcementText = AnnotationHelpers.ariaAnnouncementForModifiedEvent(event);
        if (announcementText) {
            UI.ARIAUtils.LiveAnnouncer.alert(announcementText);
        }
        const { overlay, action } = event;
        const flameChart = this.#tryGetFlameChart();
        if (action === 'Add') {
            flameChart?.addOverlay(overlay);
        }
        else if (action === 'Remove') {
            flameChart?.removeOverlay(overlay);
        }
        else if (action === 'UpdateTimeRange' && AnnotationHelpers.isTimeRangeLabel(overlay)) {
            flameChart?.updateExistingOverlay(overlay, {
                bounds: overlay.bounds,
            });
        }
        else if (action === 'UpdateLinkToEntry' && AnnotationHelpers.isEntriesLink(overlay)) {
            flameChart?.updateExistingOverlay(overlay, {
                entryTo: overlay.entryTo,
            });
        }
        else if (action === 'EnterLabelEditState' && AnnotationHelpers.isEntryLabel(overlay)) {
            flameChart?.enterLabelEditMode(overlay);
        }
        else if (action === 'LabelBringForward' && AnnotationHelpers.isEntryLabel(overlay)) {
            flameChart?.bringLabelForward(overlay);
        }
        const currentManager = ModificationsManager.activeManager();
        const annotations = currentManager?.getAnnotations() ?? [];
        const annotationEntryToColorMap = this.buildColorsAnnotationsMap(annotations);
        this.#annotationsData = { annotations, annotationEntryToColorMap };
        this.#tryGetSidebar()?.setAnnotations(annotations, annotationEntryToColorMap);
        this.#annotationsExist = Boolean(currentManager && currentManager.getAnnotations().length > 0);
        this.requestUpdate();
    }
    /**
     * After the user imports / records a trace, we auto-show the sidebar if:
     * 1. The user has never seen it before, so we show it once to aid discovery
     * 2. The user had it open, and we hid it (for example, during recording), so now we need to bring it back.
     */
    #showSidebarIfRequired() {
        const disabledByLocalStorage = window.localStorage.getItem('disable-auto-show-rpp-sidebar-for-test') === 'true';
        if (Root.Runtime.Runtime.queryParam('disable-auto-performance-sidebar-reveal') !== null || disabledByLocalStorage) {
            // Used in interaction tests & screenshot tests.
            return;
        }
        const needToRestore = this.#restoreSidebarVisibilityOnTraceLoad;
        const userHasSeenSidebar = this.#tryGetSidebar()?.sidebarHasBeenOpened() ??
            Common.Settings.Settings.instance()
                .createSetting('timeline-sidebar-opened-at-least-once', false)
                .get();
        const splitWidget = this.#tryGetSplitWidget();
        if ((!userHasSeenSidebar || needToRestore) && splitWidget && !splitWidget.sidebarIsShowing()) {
            splitWidget.showBoth();
        }
        this.#restoreSidebarVisibilityOnTraceLoad = false;
    }
    /**
     * Exposed for testing.
     */
    splitWidget() {
        const splitWidget = this.#tryGetSplitWidget();
        if (!splitWidget) {
            throw new Error('SplitWidget is not initialized');
        }
        return splitWidget;
    }
    // Build a map mapping annotated entries to the colours that are used to display them in the FlameChart.
    // We need this map to display the entries in the sidebar with the same colours.
    buildColorsAnnotationsMap(annotations) {
        const annotationEntryToColorMap = new Map();
        for (const annotation of annotations) {
            if (Trace.Types.File.isEntryLabelAnnotation(annotation)) {
                annotationEntryToColorMap.set(annotation.entry, this.getEntryColorByEntry(annotation.entry));
            }
            else if (Trace.Types.File.isEntriesLinkAnnotation(annotation)) {
                annotationEntryToColorMap.set(annotation.entryFrom, this.getEntryColorByEntry(annotation.entryFrom));
                if (annotation.entryTo) {
                    annotationEntryToColorMap.set(annotation.entryTo, this.getEntryColorByEntry(annotation.entryTo));
                }
            }
        }
        return annotationEntryToColorMap;
    }
    /**
     * If the user imports or records a trace and we have any hidden tracks, we
     * show a warning banner at the bottom. This can be dismissed by the user and
     * if that happens we do not want to bring it back again.
     */
    #maybeCreateHiddenTracksBanner(parsedTrace) {
        const flameChart = this.#tryGetFlameChart();
        if (!flameChart?.hasHiddenTracks()) {
            return;
        }
        const maybeOverlay = createHiddenTracksOverlay(parsedTrace, {
            onClose: () => {
                this.#tryGetFlameChart()?.removeOverlaysOfType('BOTTOM_INFO_BAR');
                this.#hiddenTracksInfoBarByParsedTrace.set(parsedTrace, 'DISMISSED');
            },
            onShowAllTracks: () => {
                this.#tryGetFlameChart()?.showAllMainChartTracks();
            },
            onShowTrackConfigurationMode: () => {
                this.#tryGetFlameChart()?.enterMainChartTrackConfigurationMode();
            },
        });
        if (maybeOverlay) {
            flameChart.addOverlay(maybeOverlay);
        }
    }
    getEntryColorByEntry(entry) {
        const flameChart = this.#tryGetFlameChart();
        const mainIndex = flameChart?.getMainDataProvider().indexForEvent(entry) ?? null;
        const networkIndex = flameChart?.getNetworkDataProvider().indexForEvent(entry) ?? null;
        if (mainIndex !== null && flameChart) {
            const color = flameChart.getMainDataProvider().entryColor(mainIndex);
            // The color for idle frames will be white in flame chart, which will display weird in the sidebar, so just use a
            // light gray color instead.
            if (color === 'white') {
                return ThemeSupport.ThemeSupport.instance().getComputedValue('--app-color-system');
            }
            return color;
        }
        if (networkIndex !== null && flameChart) {
            const color = flameChart.getNetworkDataProvider().entryColor(networkIndex);
            return color;
        }
        console.warn('Could not get entry color for ', entry);
        return ThemeSupport.ThemeSupport.instance().getComputedValue('--app-color-system');
    }
    recordingStarted() {
        this.#changeView({ mode: 'STATUS_PANE_OVERLAY' });
        this.setState("Recording" /* State.RECORDING */);
        this.#updateStatusDialog({
            hideStopButton: false,
            focusStopButton: true,
            progressActivity: i18nString(UIStrings.bufferUsage),
            progressPercent: 0,
            timerRunning: true,
        });
    }
    recordingProgress(usage) {
        this.#updateStatusDialogProgress(i18nString(UIStrings.bufferUsage), usage * 100);
    }
    recordingStatus(status) {
        this.#updateStatusDialog({ statusText: status });
    }
    /**
     * Hide the sidebar, but persist the user's state, because when they import a
     * trace we want to revert the sidebar back to what it was.
     */
    #hideSidebar() {
        const splitWidget = this.#tryGetSplitWidget();
        if (splitWidget?.sidebarIsShowing()) {
            this.#restoreSidebarVisibilityOnTraceLoad = true;
            splitWidget.hideSidebar();
        }
    }
    #showLandingPage() {
        this.updateSettingsPaneVisibility();
        this.#removeSidebarIconFromToolbar();
        this.#hideSidebar();
        this.requestUpdate();
    }
    #hideLandingPage() {
        // Hide pane settings in trace view to conserve UI space, but preserve underlying setting.
        this.#showSettingsPane = false;
        this.requestUpdate();
    }
    async loadingStarted() {
        this.#changeView({ mode: 'STATUS_PANE_OVERLAY' });
        // If recording was stopped automatically (e.g. page reload or AI-triggered trace),
        // we must transition to STOP_PENDING so that loadingComplete() knows the resulting
        // trace is a fresh recording.
        if (this.state === "Recording" /* State.RECORDING */) {
            this.setState("StopPending" /* State.STOP_PENDING */);
        }
        this.#setStatusDialog({
            mode: 'opaque',
            showProgress: true,
            hideStopButton: true,
            statusText: i18nString(UIStrings.loadingTrace),
            onButtonClick: () => this.cancelLoading(),
        });
        this.traceLoadStart = Trace.Types.Timing.Milli(performance.now());
        await this.loadingProgress(0);
    }
    async loadingProgress(progress) {
        if (typeof progress === 'number') {
            this.#updateStatusDialogProgress(i18nString(UIStrings.received), progress * 100);
        }
    }
    async processingStarted() {
        this.#updateStatusDialog({ statusText: i18nString(UIStrings.processingTrace) });
    }
    #onSourceMapsNodeNamesResolved() {
        // Source maps can change the way calls hierarchies should look in
        // the flame chart (f.e. if some calls are ignore listed after
        // resolving source maps). Thus, we must reappend the flamechart
        // entries.
        const flameChart = this.#tryGetFlameChart();
        flameChart?.getMainDataProvider().timelineData(true);
        flameChart?.refreshMainFlameChart();
    }
    /**
     * This is called with we are done loading a trace from a file, or after we
     * have recorded a fresh trace.
     *
     * IMPORTANT: All the code in here should be code that is only required when we have
     * recorded or imported from disk a brand new trace. If you need the code to
     * run when the user switches to an existing trace, please @see
     * #setModelForActiveTrace and put your code in there.
     **/
    async loadingComplete(collectedEvents, exclusiveFilter = null, metadata) {
        this.#traceEngineModel.resetProcessor();
        delete this.loader;
        // If the user just recorded this trace via the record UI, the state will
        // be StopPending. Whereas if it was an existing trace they loaded via a
        // file, it will be State.Loading. This means we can tell the recording is
        // fresh by checking the state value.
        const recordingIsFresh = this.state === "StopPending" /* State.STOP_PENDING */;
        this.setState("Idle" /* State.IDLE */);
        if (collectedEvents.length === 0) {
            // 0 collected events indicates probably an invalid file was imported.
            // If the user does not have any already-loaded traces, then we should
            // just reset the panel back to the landing page. However if they had a
            // previous trace imported, we should go to that instead.
            if (this.#traceEngineModel.size()) {
                this.#changeView({
                    mode: 'VIEWING_TRACE',
                    traceIndex: this.#traceEngineModel.lastTraceIndex(),
                });
            }
            else {
                this.#changeView({ mode: 'LANDING_PAGE' });
            }
            return;
        }
        try {
            await this.#executeNewTrace(collectedEvents, recordingIsFresh, metadata);
            const traceIndex = this.#traceEngineModel.lastTraceIndex();
            if (exclusiveFilter) {
                this.#exclusiveFilterPerTrace.set(traceIndex, exclusiveFilter);
            }
            this.#changeView({
                mode: 'VIEWING_TRACE',
                traceIndex,
            });
            const parsedTrace = this.#traceEngineModel.parsedTrace(traceIndex);
            if (!parsedTrace) {
                throw new Error(`Could not get trace data at index ${traceIndex}`);
            }
            if (recordingIsFresh) {
                Tracing.FreshRecording.Tracker.instance().registerFreshRecording(parsedTrace);
            }
            // We store the index of the active trace so we can load it back easily
            // if the user goes to a different trace then comes back.
            // However we also pass in the full trace data because we use it to build
            // the preview overview thumbnail of the trace that gets shown in the UI.
            this.#historyManager.addRecording({
                data: {
                    parsedTraceIndex: traceIndex,
                    type: 'TRACE_INDEX',
                },
                filmStripForPreview: Trace.Extras.FilmStrip.fromHandlerData(parsedTrace.data),
                parsedTrace,
            });
            this.dispatchEventToListeners("RecordingCompleted" /* Events.RECORDING_COMPLETED */, {
                traceIndex,
            });
        }
        catch (error) {
            // If we errored during the parsing stage, it
            // is useful to get access to the raw events to download the trace. This
            // allows us to debug crashes!
            void this.recordingFailed(error.message, collectedEvents);
            console.error(error);
            this.dispatchEventToListeners("RecordingCompleted" /* Events.RECORDING_COMPLETED */, { errorText: error.message });
        }
        finally {
            this.recordTraceLoadMetric();
        }
    }
    recordTraceLoadMetric() {
        if (!this.traceLoadStart) {
            return;
        }
        const start = this.traceLoadStart;
        // Right *now* is the end of trace parsing and model building, but the flamechart rendering
        // isn't complete yet. To capture that we'll do a rAF+setTimeout to give the most accurate timestamp
        // for the first paint of the flamechart
        requestAnimationFrame(() => {
            setTimeout(() => {
                const end = Trace.Types.Timing.Milli(performance.now());
                const measure = performance.measure('TraceLoad', { start, end });
                const duration = Trace.Types.Timing.Milli(measure.duration);
                this.element.dispatchEvent(new TraceLoadEvent(duration));
                UI.UIUserMetrics.UIUserMetrics.instance().performanceTraceLoad(measure);
            }, 0);
        });
    }
    #getDebuggerModelForFrameId() {
        const debuggerModelForFrameId = new Map();
        for (const target of this.#targetManager.targets()) {
            const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
            if (!debuggerModel) {
                continue;
            }
            const resourceModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
            const activeFrameIds = (resourceModel?.frames() ?? []).map(frame => frame.id);
            for (const frameId of activeFrameIds) {
                debuggerModelForFrameId.set(frameId, debuggerModel);
            }
        }
        return debuggerModelForFrameId;
    }
    /**
     * Store source maps on trace metadata (but just the non-data url ones).
     *
     * Many raw source maps are already in memory, but there are some cases where they may
     * not be and have to be fetched here (e.g., if the trace processor via
     * `#createSourceMapResolver` never fetched it due to `ScriptsHandler` skipping the
     * script when it could not find an associated frame). Source maps whose fetch was
     * already started during `#createSourceMapResolver` or earlier in this retention
     * pass (tracked in `sourceMapPromisesByUrl`) reuse the existing promise.
     */
    async #retainSourceMapsForEnhancedTrace(parsedTrace, metadata, sourceMapPromisesByUrl) {
        const debuggerModelForFrameId = this.#getDebuggerModelForFrameId();
        const workerIdByProcessAndThread = new Map();
        for (const sessionEvent of parsedTrace.data.Workers.workerSessionIdEvents) {
            if (sessionEvent.args.data) {
                workerIdByProcessAndThread.set(`${sessionEvent.pid}:${sessionEvent.args.data.workerThreadId}`, sessionEvent.args.data.workerId);
            }
        }
        const findLiveWorkerTarget = (script) => {
            if (script.frame || script.pid === undefined || script.tid === undefined) {
                return null;
            }
            const workerId = workerIdByProcessAndThread.get(`${script.pid}:${script.tid}`);
            const workerTarget = workerId ? this.#targetManager.targetById(workerId) : null;
            return workerTarget && isWorkerTargetOfInspectedPage(workerTarget, this.#targetManager) ? workerTarget : null;
        };
        // Reuse an existing fetch from #createSourceMapResolver or start a new one
        // only if the script's frame or worker target is still live.
        const loadRawSourceMap = async (script, sourceMapUrl) => {
            let target = debuggerModelForFrameId.get(script.frame)?.target();
            let frameId = script.frame;
            if (!target) {
                const workerTarget = findLiveWorkerTarget(script);
                if (!workerTarget) {
                    return null;
                }
                const debuggerModel = workerTarget.model(SDK.DebuggerModel.DebuggerModel);
                const sdkScript = debuggerModel?.scriptForId(script.scriptId);
                if (debuggerModel && sdkScript && (!script.url || script.url === sdkScript.sourceURL)) {
                    const existing = (await debuggerModel.sourceMapManager().sourceMapForClientPromise(sdkScript))?.json();
                    if (existing) {
                        return existing;
                    }
                }
                target = workerTarget;
                frameId = null;
            }
            let payloadPromise = sourceMapPromisesByUrl.get(sourceMapUrl);
            if (!payloadPromise) {
                const initiator = {
                    target,
                    frameId,
                    initiatorUrl: script.url,
                };
                payloadPromise = SDK.SourceMapManager.tryLoadSourceMap(this.#resourceLoader, sourceMapUrl, initiator);
                sourceMapPromisesByUrl.set(sourceMapUrl, payloadPromise);
            }
            return await payloadPromise;
        };
        const handleScript = async (script) => {
            if (script.sourceMapUrlElided) {
                if (metadata.sourceMaps?.find(m => m.url === script.url)) {
                    return;
                }
                const rawSourceMap = script.sourceMap?.json();
                if (rawSourceMap && script.url) {
                    metadata.sourceMaps?.push({ url: script.url, sourceMap: rawSourceMap });
                }
                return;
            }
            if (!script.sourceMapUrl || script.sourceMapUrl.startsWith('data:')) {
                return;
            }
            // Skip scripts without a network or document URL (e.g. dynamically evaluated
            // scripts), as their source maps cannot be stored in metadata.sourceMaps.
            if (!script.url) {
                return;
            }
            // Resolve relative sourceMapUrl values (for scripts skipped by ScriptsHandler)
            // against the script URL before deduplicating or loading.
            const sourceMapUrl = Common.ParsedURL.ParsedURL.completeURL(script.url, script.sourceMapUrl);
            if (!sourceMapUrl) {
                return;
            }
            if (metadata.sourceMaps?.find(m => m.sourceMapUrl === sourceMapUrl)) {
                return;
            }
            // TimelineController sets `SDK.SourceMap.SourceMap.retainRawSourceMaps` to true,
            // which means the raw source map is present (assuming `script.sourceMap` is too).
            const rawSourceMap = script.sourceMap?.json() ?? await loadRawSourceMap(script, sourceMapUrl);
            if (rawSourceMap && !metadata.sourceMaps?.find(m => m.sourceMapUrl === sourceMapUrl)) {
                metadata.sourceMaps?.push({ url: script.url, sourceMapUrl, sourceMap: rawSourceMap });
            }
        };
        metadata.sourceMaps = [];
        await this.#handleSourceMapPromise(parsedTrace, handleScript);
    }
    async #handleSourceMapPromise(parsedTrace, handleScript) {
        const promises = [];
        for (const script of parsedTrace?.data.Scripts.scripts.values() ?? []) {
            promises.push(handleScript(script));
        }
        const timeout = new Promise(resolve => setTimeout(resolve, SOURCE_MAP_LOAD_TIMEOUT_MS));
        await Promise.race([Promise.allSettled(promises), timeout]);
    }
    #createSourceMapResolver(isFreshRecording, metadata, sourceMapPromisesByUrl) {
        const debuggerModelForFrameId = this.#getDebuggerModelForFrameId();
        const resourceLoader = this.#resourceLoader;
        async function getExistingSourceMap(frame, scriptId, scriptUrl) {
            const debuggerModel = debuggerModelForFrameId.get(frame);
            if (!debuggerModel) {
                return;
            }
            const script = debuggerModel.scriptForId(scriptId);
            if (!script || (scriptUrl && scriptUrl !== script.sourceURL)) {
                return;
            }
            return await debuggerModel.sourceMapManager().sourceMapForClientPromise(script);
        }
        async function resolveSourceMap(params) {
            const { scriptId, scriptUrl, sourceUrl, sourceMapUrl, frame, cachedRawSourceMap } = params;
            if (cachedRawSourceMap) {
                return new SDK.SourceMap.SourceMap(sourceUrl, sourceMapUrl ?? '', cachedRawSourceMap, Common.Console.Console.instance());
            }
            // For still-active frames, the source map is likely already fetched or at least in-flight.
            if (isFreshRecording) {
                const map = await getExistingSourceMap(frame, scriptId, scriptUrl);
                if (map) {
                    return map;
                }
            }
            if (!sourceMapUrl) {
                return null;
            }
            // If loading from disk, check the metadata for source maps.
            // The metadata doesn't store data url source maps.
            const isDataUrl = sourceMapUrl.startsWith('data:');
            if (!isFreshRecording && metadata?.sourceMaps && !isDataUrl) {
                const cachedSourceMap = metadata.sourceMaps.find(m => m.sourceMapUrl === sourceMapUrl);
                if (cachedSourceMap) {
                    return new SDK.SourceMap.SourceMap(sourceUrl, sourceMapUrl, cachedSourceMap.sourceMap, Common.Console.Console.instance());
                }
            }
            // Never fetch source maps if the trace is not fresh - the source maps may not
            // reflect what was actually loaded by the page for this trace on disk.
            if (!isFreshRecording && !isDataUrl) {
                return null;
            }
            if (!sourceUrl) {
                return null;
            }
            // In all other cases, fetch the source map.
            //
            // 1) data urls (decoded locally, no network request)
            // 2) fresh recording + live frame whose source map was not already fetched by the debugger model
            const target = isDataUrl ? null : (debuggerModelForFrameId.get(frame)?.target() ?? null);
            if (!isDataUrl && !target) {
                return null;
            }
            // Reuse any in-flight or completed fetch for the same sourceMapUrl across trace
            // parsing and #retainSourceMapsForEnhancedTrace so duplicate or failed fetches
            // are not repeated.
            let payloadPromise = sourceMapPromisesByUrl.get(sourceMapUrl);
            if (!payloadPromise) {
                const initiator = {
                    target,
                    frameId: frame,
                    // Use scriptUrl (the script's actual network/document URL) rather than sourceUrl
                    // (which can be overridden by an untrusted //# sourceURL= comment).
                    initiatorUrl: scriptUrl,
                };
                payloadPromise = SDK.SourceMapManager.tryLoadSourceMap(resourceLoader, sourceMapUrl, initiator);
                sourceMapPromisesByUrl.set(sourceMapUrl, payloadPromise);
            }
            const payload = await payloadPromise;
            return payload ?
                new SDK.SourceMap.SourceMap(sourceUrl, sourceMapUrl, payload, Common.Console.Console.instance()) :
                null;
        }
        const timeout = new Promise(resolve => setTimeout(() => resolve(null), SOURCE_MAP_LOAD_TIMEOUT_MS));
        return function resolveSourceMapWithTimeout(params) {
            return Promise.race([resolveSourceMap(params), timeout]);
        };
    }
    async #retainResourceContentsForEnhancedTrace(parsedTrace, metadata) {
        // Scripts are already stored as trace events.
        const resourceTypesToRetain = new Set(["Document" /* Protocol.Network.ResourceType.Document */, "Stylesheet" /* Protocol.Network.ResourceType.Stylesheet */]);
        for (const request of parsedTrace.data.NetworkRequests.byId.values()) {
            if (!resourceTypesToRetain.has(request.args.data.resourceType)) {
                continue;
            }
            const url = request.args.data.url;
            const resource = SDK.ResourceTreeModel.ResourceTreeModel.resourceForURL(SDK.TargetManager.TargetManager.instance(), url);
            if (!resource) {
                continue;
            }
            const content = await resource.requestContentData();
            if ('error' in content) {
                continue;
            }
            if (!content.isTextContent) {
                continue;
            }
            if (!metadata.resources) {
                metadata.resources = [];
            }
            metadata.resources.push({
                url,
                frame: resource.frameId ?? '',
                content: content.text,
                mimeType: content.mimeType,
            });
        }
    }
    async #executeNewTrace(collectedEvents, isFreshRecording, metadata) {
        // Share in-flight and completed source map fetch promises between trace parsing
        // and enhanced-trace retention so duplicate URLs and failed loads are not retried.
        const sourceMapPromisesByUrl = new Map();
        const config = {
            metadata: metadata ?? undefined,
            isFreshRecording,
            resolveSourceMap: this.#createSourceMapResolver(isFreshRecording, metadata, sourceMapPromisesByUrl),
            isCPUProfile: metadata?.dataOrigin === Trace.Types.File.DataOrigin.CPU_PROFILE,
        };
        if (window.location.href.includes('devtools/bundled') || window.location.search.includes('debugFrontend')) {
            // Someone is debugging DevTools, enable the logger to give timings
            // when tracing the performance panel itself.
            const times = {};
            config.logger = {
                start(id) {
                    times[id] = performance.now();
                },
                end(id) {
                    performance.measure(id, { start: times[id] });
                },
            };
        }
        this.#traceEngineModel.updateConfiguration(this.#getModelConfig());
        await this.#traceEngineModel.parse(collectedEvents, config);
        // Store all source maps on the trace metadata.
        // If not fresh, we can't validate the maps are still accurate.
        // Also handle HTML content.
        if (isFreshRecording && metadata) {
            const traceIndex = this.#traceEngineModel.lastTraceIndex();
            const parsedTrace = this.#traceEngineModel.parsedTrace(traceIndex);
            if (parsedTrace) {
                await this.#retainSourceMapsForEnhancedTrace(parsedTrace, metadata, sourceMapPromisesByUrl);
                await this.#retainResourceContentsForEnhancedTrace(parsedTrace, metadata);
            }
        }
    }
    loadingCompleteForTest() {
        // Not implemented, added only for allowing the TimelineTestRunner
        // to be in sync when a trace load is finished.
    }
    showRecordingStarted() {
        this.#changeView({ mode: 'STATUS_PANE_OVERLAY' });
        this.#setStatusDialog({
            mode: 'opaque',
            showTimer: true,
            showProgress: true,
            hideStopButton: true,
            statusText: i18nString(UIStrings.initializingTracing),
            progressActivity: i18nString(UIStrings.bufferUsage),
            progressPercent: 0,
            onButtonClick: () => this.stopRecording(),
        });
    }
    cancelLoading() {
        if (this.loader) {
            void this.loader.cancel();
        }
    }
    frameForSelection(selection) {
        if (this.#viewMode.mode !== 'VIEWING_TRACE') {
            return null;
        }
        if (selectionIsRange(selection)) {
            return null;
        }
        if (Trace.Types.Events.isSyntheticNetworkRequest(selection.event)) {
            return null;
        }
        // If the user has selected a random trace event, the frame we want is the last
        // frame in that time window, hence why the window we look for is the
        // endTime to the endTime.
        const parsedTrace = this.#traceEngineModel.parsedTrace(this.#viewMode.traceIndex);
        if (!parsedTrace) {
            return null;
        }
        const endTime = rangeForSelection(selection).max;
        const lastFrameInSelection = Trace.Handlers.ModelHandlers.Frames
            .framesWithinWindow(parsedTrace.data.Frames.frames, endTime, endTime)
            .at(0);
        return lastFrameInSelection || null;
    }
    jumpToFrame(offset) {
        if (this.#viewMode.mode !== 'VIEWING_TRACE') {
            return;
        }
        const currentFrame = this.selection && this.frameForSelection(this.selection);
        if (!currentFrame) {
            return;
        }
        const parsedTrace = this.#traceEngineModel.parsedTrace(this.#viewMode.traceIndex);
        if (!parsedTrace) {
            return;
        }
        let index = parsedTrace.data.Frames.frames.indexOf(currentFrame);
        console.assert(index >= 0, 'Can\'t find current frame in the frame list');
        index = Platform.NumberUtilities.clamp(index + offset, 0, parsedTrace.data.Frames.frames.length - 1);
        const frame = parsedTrace.data.Frames.frames[index];
        this.#revealTimeRange(Trace.Helpers.Timing.microToMilli(frame.startTime), Trace.Helpers.Timing.microToMilli(frame.endTime));
        this.select(selectionFromEvent(frame));
        return true;
    }
    #announceSelectionToAria(oldSelection, newSelection) {
        if (oldSelection !== null && newSelection === null) {
            UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.selectionCleared));
        }
        if (newSelection === null) {
            return;
        }
        if (oldSelection && selectionsEqual(oldSelection, newSelection)) {
            // Don't announce to the user if the selection has not changed.
            return;
        }
        if (selectionIsRange(newSelection)) {
            // We don't announce here; within the annotations code we announce when
            // the user creates a new time range selection. So if we also announce
            // here we will duplicate and overwhelm rather than be useful.
            return;
        }
        // Announce the type of event that was selected (special casing frames.)
        if (Trace.Types.Events.isLegacyTimelineFrame(newSelection.event)) {
            UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.frameSelected));
            return;
        }
        const name = Trace.Name.forEntry(newSelection.event);
        UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.eventSelected, { PH1: name }));
    }
    select(selection) {
        this.#announceSelectionToAria(this.selection, selection);
        this.selection = selection;
        void this.#tryGetFlameChart()?.setSelectionAndReveal(selection);
    }
    selectEntryAtTime(events, time) {
        if (!events) {
            return;
        }
        if (events.length === 0) {
            this.select(null);
            return;
        }
        // Find best match, then backtrack to the first visible entry.
        for (let index = Platform.ArrayUtilities.upperBound(events, time, (time, event) => time - event.ts) - 1; index >= 0; --index) {
            const event = events[index];
            const { endTime } = Trace.Helpers.Timing.eventTimingsMilliSeconds(event);
            if (Trace.Helpers.Trace.isTopLevelEvent(event) && endTime < time) {
                break;
            }
            if (ActiveFilters.instance().isVisible(event) && endTime >= time) {
                this.select(selectionFromEvent(event));
                return;
            }
        }
        this.select(null);
    }
    highlightEvent(event) {
        this.#tryGetFlameChart()?.highlightEvent(event);
    }
    #revealTimeRange(startTime, endTime) {
        const traceBoundsState = TraceBounds.TraceBounds.BoundsManager.instance().state();
        if (!traceBoundsState) {
            return;
        }
        const traceWindow = traceBoundsState.milli.timelineTraceWindow;
        let offset = 0;
        if (traceWindow.max < endTime) {
            offset = endTime - traceWindow.max;
        }
        else if (traceWindow.min > startTime) {
            offset = startTime - traceWindow.min;
        }
        TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(Trace.Helpers.Timing.traceWindowFromMilliSeconds(Trace.Types.Timing.Milli(traceWindow.min + offset), Trace.Types.Timing.Milli(traceWindow.max + offset)), {
            shouldAnimate: true,
        });
    }
    handleDrop(dataTransfer) {
        const items = dataTransfer.items;
        if (!items.length) {
            return;
        }
        const item = items[0];
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.PerfPanelTraceImported);
        if (item.kind === 'string') {
            const url = dataTransfer.getData('text/uri-list');
            if (new Common.ParsedURL.ParsedURL(url).isValid) {
                void this.loadFromURL(url);
            }
        }
        else if (item.kind === 'file') {
            const file = items[0].getAsFile();
            if (!file) {
                return;
            }
            void this.loadFromFile(file);
        }
    }
    #openSummaryTab() {
        // If we have a selection, we should remove it.
        const flameChart = this.#tryGetFlameChart();
        void flameChart?.setSelectionAndReveal(null);
        flameChart?.selectDetailsViewTab(Tab.Details, null);
    }
    /**
     * Used to reveal an insight - and is called from the AI Assistance panel when the user clicks on the Insight context button that is shown.
     * Revealing an insight should:
     * 1. Ensure the sidebar is open
     * 2. Ensure the insight is expanded
     *    (both of these should be true in the AI Assistance case)
     * 3. Flash the Insight with the highlight colour we use in other panels.
     */
    revealInsight(insightModel) {
        const insightSetKey = Trace.Helpers.Trace.navigationIDForEvent(insightModel.navigation) ?? Trace.Types.Events.NO_NAVIGATION;
        this.#setActiveInsight({ model: insightModel, insightSetKey }, { highlightInsight: true });
    }
    revealCoreVitals(revealable) {
        const splitWidget = this.#tryGetSplitWidget();
        if (splitWidget && splitWidget.showMode() !== "Both" /* UI.SplitWidget.ShowMode.BOTH */) {
            splitWidget.showBoth();
        }
        const sidebar = this.#tryGetSidebar();
        sidebar?.openInsightsTab();
        if (revealable.insightSetKey) {
            sidebar?.setActiveInsightSet(revealable.insightSetKey);
            this.#setActiveInsight(null);
        }
    }
    static async executeRecordAndReload(options) {
        if (options?.signal?.aborted) {
            throw new Error('Recording was aborted');
        }
        await UI.ViewManager.ViewManager.instance().showView('timeline');
        await SDK.TargetManager.TargetManager.instance().primaryPageTarget()?.pageAgent().invoke_bringToFront();
        if (options?.signal?.aborted) {
            throw new Error('Recording was aborted');
        }
        const panelInstance = TimelinePanel.instance();
        const result = await new Promise((resolve, reject) => {
            function cleanup() {
                panelInstance.removeEventListener("RecordingCompleted" /* Events.RECORDING_COMPLETED */, listener);
                options?.signal?.removeEventListener('abort', onAbort);
            }
            function listener(e) {
                cleanup();
                resolve(e.data);
            }
            function onAbort() {
                cleanup();
                // Only stop once State.RECORDING is reached; calling stopRecording()
                // during State.START_PENDING nulls out this.controller while
                // #startTraceRecording() is still awaiting setup.
                if (panelInstance.state === "Recording" /* State.RECORDING */) {
                    void panelInstance.stopRecording();
                }
                reject(new Error('Recording was aborted'));
            }
            panelInstance.addEventListener("RecordingCompleted" /* Events.RECORDING_COMPLETED */, listener);
            options?.signal?.addEventListener('abort', onAbort, { once: true });
            panelInstance.recordReload();
        });
        if ('errorText' in result) {
            throw new Error(result.errorText);
        }
        const trace = panelInstance.model.parsedTrace(result.traceIndex);
        if (!trace) {
            throw new Error('Failed to parse trace');
        }
        return trace;
    }
}
export var State;
(function (State) {
    State["IDLE"] = "Idle";
    State["START_PENDING"] = "StartPending";
    State["RECORDING"] = "Recording";
    State["STOP_PENDING"] = "StopPending";
    State["LOADING"] = "Loading";
    State["RECORDING_FAILED"] = "RecordingFailed";
})(State || (State = {}));
/** Define row and header height, should be in sync with styles for timeline graphs. **/
export const rowHeight = 18;
export const headerHeight = 20;
export class TraceRevealer {
    async reveal(trace) {
        await UI.ViewManager.ViewManager.instance().showView('timeline');
        TimelinePanel.instance().loadFromTraceFile(trace);
    }
}
export class ParsedTraceRevealer {
    async reveal(traceRevealer) {
        await UI.ViewManager.ViewManager.instance().showView('timeline');
        TimelinePanel.instance().revealParsedTrace(traceRevealer);
    }
}
export class ParsedTraceRevealable {
    parsedTrace;
    constructor(parsedTrace) {
        this.parsedTrace = parsedTrace;
    }
}
export class EventRevealer {
    async reveal(rEvent) {
        await UI.ViewManager.ViewManager.instance().showView('timeline');
        TimelinePanel.instance().select(selectionFromEvent(rEvent.event));
    }
}
export class InsightRevealer {
    async reveal(revealable) {
        await UI.ViewManager.ViewManager.instance().showView('timeline');
        TimelinePanel.instance().revealInsight(revealable.insight);
    }
}
export class CoreVitalsRevealer {
    async reveal(revealable) {
        await UI.ViewManager.ViewManager.instance().showView('timeline');
        TimelinePanel.instance().revealCoreVitals(revealable);
    }
}
export class TimeRangeRevealer {
    async reveal(revealable) {
        await UI.ViewManager.ViewManager.instance().showView('timeline');
        const panel = TimelinePanel.instance();
        TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(revealable.bounds, { ignoreMiniMapBounds: true, shouldAnimate: true });
        panel.select(null);
        panel.getFlameChart().selectDetailsViewTab(Tab.Details, null);
    }
}
export class BottomUpProfileRevealer {
    async reveal(revealable) {
        await UI.ViewManager.ViewManager.instance().showView('timeline');
        const panel = TimelinePanel.instance();
        TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(revealable.bounds, { ignoreMiniMapBounds: true, shouldAnimate: true });
        panel.select(null);
        panel.getFlameChart().selectDetailsViewTab(Tab.BottomUp, revealable.node ?? null);
    }
}
export class ProfileFinishedRevealer {
    static #consoleProfilePromiseChain = Promise.resolve();
    async reveal(data) {
        const taskPromise = ProfileFinishedRevealer.#consoleProfilePromiseChain.then(async () => {
            const title = data.title || 'Untitled';
            const confirmed = await UI.UIUtils.ConfirmDialog.show(i18nString(UIStrings.loadCpuProfileConfirmation, { PH1: title }), i18nString(UIStrings.loadCpuProfileHeader), undefined, { jslogContext: 'load-cpu-profile-confirmation' });
            if (confirmed) {
                await UI.ViewManager.ViewManager.instance().showView('timeline');
                TimelinePanel.instance().loadFromCpuProfile(data.cpuProfile, title);
            }
        });
        ProfileFinishedRevealer.#consoleProfilePromiseChain = taskPromise.catch(() => { });
        return await taskPromise;
    }
}
export class CPUThrottlingRevealer {
    async reveal() {
        await UI.ViewManager.ViewManager.instance().showView('timeline');
        await TimelinePanel.instance().revealCPUThrottling();
    }
}
export class ActionDelegate {
    handleAction(context, actionId) {
        const panel = context.flavor(TimelinePanel);
        if (panel === null) {
            return false;
        }
        switch (actionId) {
            case 'timeline.toggle-recording':
                void panel.toggleRecording();
                return true;
            case 'timeline.record-reload':
                panel.recordReload();
                return true;
            case 'timeline.save-to-file':
                void panel.handleSaveToFileAction();
                return true;
            case 'timeline.load-from-file':
                panel.selectFileToLoad();
                return true;
            case 'timeline.jump-to-previous-frame':
                panel.jumpToFrame(-1);
                return true;
            case 'timeline.jump-to-next-frame':
                panel.jumpToFrame(1);
                return true;
            case 'timeline.show-history':
                void panel.showHistoryDropdown();
                return true;
            case 'timeline.previous-recording':
                panel.navigateHistory(1);
                return true;
            case 'timeline.next-recording':
                panel.navigateHistory(-1);
                return true;
        }
        return false;
    }
}
/**
 * Used to set the UI.Context when the user expands an Insight. This is only
 * relied upon in the AI Agent code to know which agent to pick by default based
 * on the context of the panel.
 */
export class SelectedInsight {
    insight;
    constructor(insight) {
        this.insight = insight;
    }
}
export var Events;
(function (Events) {
    Events["IS_VIEWING_TRACE"] = "IsViewingTrace";
    Events["RECORDING_COMPLETED"] = "RecordingCompleted";
})(Events || (Events = {}));
/**
 * Calculates the window to auto-zoom into when a trace is loaded.
 * We only auto-zoom to the main thread activity if there is no active breadcrumb,
 * as we want to preserve the active breadcrumb's window if one exists.
 *
 * @returns the window to zoom into, or null if no auto-zoom should be applied.
 */
export function calculateAutoZoomWindow(traceBounds, topMostMainThreadAppenderEntries) {
    if (!topMostMainThreadAppenderEntries || topMostMainThreadAppenderEntries.length === 0) {
        return null;
    }
    return Trace.Extras.MainThreadActivity.calculateWindow(traceBounds, topMostMainThreadAppenderEntries);
}
//# sourceMappingURL=TimelinePanel.js.map