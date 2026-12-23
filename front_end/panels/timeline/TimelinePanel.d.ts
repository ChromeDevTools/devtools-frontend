import '../../ui/components/dialogs/dialogs.js';
import '../../ui/legacy/legacy.js';
import '../../ui/kit/kit.js';
import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import type * as CommentManager from '../../models/comment_manager/comment_manager.js';
import * as Trace from '../../models/trace/trace.js';
import type * as Dialogs from '../../ui/components/dialogs/dialogs.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as TimelineComponents from './components/components.js';
import { type IsolateOption } from './IsolateSelector.js';
import * as Overlays from './overlays/overlays.js';
import { type StatusDialogConfig } from './StatusDialog.js';
import { type Client } from './TimelineController.js';
import { TimelineFlameChartView } from './TimelineFlameChartView.js';
import { type HistoryButtonState } from './TimelineHistoryManager.js';
import { type OverviewData } from './TimelineMiniMap.js';
import { type TimelineSelection } from './TimelineSelection.js';
import type * as Utils from './utils/utils.js';
declare const TimelinePanelBase: Common.ObjectWrapper.EventMixin<EventTypes, typeof UI.Panel.Panel>;
export interface SettingsToggleViewInput {
    toggled: boolean;
    /** Shows the dot indicator when capture settings add overhead or throttling is enabled. */
    checked: boolean;
    title: string;
    onToggle: () => void;
}
export interface IsolateSelectorViewInput {
    title: string;
    options: IsolateOption[];
    selectedId: string | null;
    onSelect: (id: string) => void;
}
export interface MainToolbarViewInput {
    isNode: boolean;
    canRecord: boolean;
    isIdle: boolean;
    isLoading: boolean;
    isViewingTrace: boolean;
    showSidebarToggleButton: boolean;
    sidebarShown: boolean;
    onToggleSidebar: () => void;
    historyButton: HistoryButtonState;
    onHistoryClick: () => void;
    isolateSelector: IsolateSelectorViewInput | null;
    uiControlsEnabled: boolean;
    showScreenshotsSetting: Common.Settings.Setting<boolean>;
    showScreenshotsTitle: string;
    showMemorySetting: Common.Settings.Setting<boolean>;
    showMemoryTitle: string;
    dimThirdPartiesSetting: Common.Settings.Setting<boolean> | null;
    dimThirdPartiesTitle?: string;
    thirdPartyCheckboxDisabled: boolean;
    thirdPartyCheckboxIndeterminate: boolean;
    annotationsExist: boolean;
    onClearClick: () => void;
    onLoadClick: () => void;
    onSaveToFile: (config: TimelineComponents.ExportTraceOptions.ExportTraceConfig) => Promise<void>;
    onHomeClick: () => void;
}
export type MainToolbarView = (input: MainToolbarViewInput, output: undefined, target: HTMLElement) => void;
export declare const DEFAULT_MAIN_TOOLBAR_VIEW: MainToolbarView;
export interface RightToolbarViewInput {
    isNode: boolean;
    canRecord: boolean;
    isLoading: boolean;
    settingsToggle: SettingsToggleViewInput | null;
    navigationSettingInitialized: boolean;
    isNavClassic: boolean;
    shortcutsDialogTitle: Platform.UIString.LocalizedString;
    shortcuts: Dialogs.ShortcutDialog.Shortcut[];
    shortcutsDialogOpen: boolean;
    onNavRadioChange: (mode: 'modern' | 'classic') => void;
}
export type RightToolbarView = (input: RightToolbarViewInput, output: undefined, target: HTMLElement) => void;
export declare const DEFAULT_RIGHT_TOOLBAR_VIEW: RightToolbarView;
export interface SettingsPaneViewInput {
    isNode: boolean;
    canRecord: boolean;
    uiControlsEnabled: boolean;
    showSettingsPane: boolean;
    showScreenshots: boolean;
    captureSelectorStatsSetting: Common.Settings.Setting<boolean>;
    captureSelectorStatsTitle: string;
    captureLayersAndPicturesSetting: Common.Settings.Setting<boolean>;
    captureLayersAndPicturesTitle: string;
    disableCaptureJSProfileSetting: Common.Settings.Setting<boolean>;
    disableCaptureJSProfileTitle: string;
    screenshotCaptureModeTitle: string;
    selectedScreenshotCaptureMode: string;
    thirdPartyTracksSetting: Common.Settings.Setting<boolean>;
    thirdPartyTracksTitle: string;
    onScreenshotPresetChange: (value: string) => void;
    onLoadFromFile: (file: File) => void;
}
export interface SettingsPaneViewOutput {
    openFileSelector?: () => void;
    focusAndHighlightCPUThrottling?: () => void;
}
export type SettingsPaneView = (input: SettingsPaneViewInput, output: SettingsPaneViewOutput, target: HTMLElement) => void;
export declare const DEFAULT_SETTINGS_PANE_VIEW: SettingsPaneView;
export interface SplitPaneViewInput {
    flameChartDelegate: TimelineModeViewDelegate;
    commentManager: CommentManager.CommentManager.CommentManager;
    showMemoryGraph: boolean;
    minimapData: OverviewData | null;
    parsedTrace: Trace.TraceModel.ParsedTrace | null;
    annotationsData: {
        annotations: Trace.Types.File.Annotation[];
        annotationEntryToColorMap: Map<Trace.Types.Events.Event, string>;
    };
    showLandingPage: boolean;
    /**
     * Whether to render the minimap and the flame chart. Both only display a
     * trace, so the landing page does not need them.
     */
    mountTraceView: boolean;
    statusDialog: StatusDialogConfig | null;
    onOverviewMouseMove: (timeInMicroSeconds: Trace.Types.Timing.Micro) => void;
    onOverviewMouseLeave: () => void;
    onMainEntryHovered: (entryIndex: number) => void;
    onEntryLabelAnnotationClicked: (entry: Trace.Types.Events.Event) => void;
    onTimeRangeBoundsHovered: (bounds: Trace.Types.Timing.TraceWindowMicro | null) => void;
    onInsightDeactivated: () => void;
    onInsightActivated: (model: Trace.Insights.Types.InsightModel, insightSetKey: string) => void;
    onInsightProvideOverlays: (overlays: Trace.Types.Overlays.Overlay[], options: Overlays.Overlays.TimelineOverlaySetOptions) => void;
    onEventReferenceClick: (event: Trace.Types.Events.Event) => void;
    onRemoveAnnotation: (annotation: Trace.Types.File.Annotation) => void;
    onRevealAnnotation: (annotation: Trace.Types.File.Annotation) => void;
    onHoverAnnotation: (annotation: Trace.Types.File.Annotation) => void;
    onAnnotationHoverOut: () => void;
    onInsightSetHovered: (bounds?: Trace.Types.Timing.TraceWindowMicro) => void;
    onInsightSetZoom: (bounds: Trace.Types.Timing.TraceWindowMicro) => void;
    onSidebarShowModeChanged: (showMode: UI.SplitWidget.ShowMode) => void;
}
export type SplitPaneView = (input: SplitPaneViewInput, output: undefined, target: HTMLElement) => void;
export declare const DEFAULT_SPLIT_PANE_VIEW: SplitPaneView;
export interface ViewInput extends MainToolbarViewInput, RightToolbarViewInput, SettingsPaneViewInput, SplitPaneViewInput {
    canOpenContextMenu: boolean;
    isFlameChartEntryAt: (offsetX: number, offsetY: number) => boolean;
    onPopulateContextMenu: (contextMenu: UI.ContextMenu.ContextMenu) => void;
    onTogglePopover: (detail: {
        event: Trace.Types.Events.Event;
        show: boolean;
    }) => void;
    onDrop: (dataTransfer: DataTransfer) => void;
}
export interface ViewOutput extends SettingsPaneViewOutput {
}
export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
export declare class TimelinePanel extends TimelinePanelBase implements Client, TimelineModeViewDelegate {
    #private;
    private state;
    private recordingPageReload;
    private readonly toggleRecordAction;
    private readonly recordReloadAction;
    private disableCaptureJSProfileSetting;
    private readonly captureLayersAndPicturesSetting;
    private readonly captureSelectorStatsSetting;
    private readonly screenshotCaptureModeSetting;
    private showScreenshotsSetting;
    private showMemorySetting;
    private showSettingsPaneSetting;
    private controller;
    private cpuProfiler;
    private loader?;
    private selection;
    private traceLoadStart;
    constructor(resourceLoader: SDK.PageResourceLoader.ResourceLoader, targetManager: SDK.TargetManager.TargetManager, isolateManager: SDK.IsolateManager.IsolateManager, commentManager: CommentManager.CommentManager.CommentManager, traceModel?: Trace.TraceModel.Model, view?: View);
    get panelToolbar(): HTMLElement | null;
    get panelRightToolbar(): HTMLElement | null;
    get showSettingsPaneButton(): {
        element: HTMLElement;
    } | null;
    get settingsPane(): HTMLElement | null;
    get flameChart(): TimelineFlameChartView;
    performUpdate(): void;
    zoomEvent(event: Trace.Types.Events.Event): void;
    /**
     * This disables the 3P checkbox in the toolbar.
     * If the checkbox was checked, we flip it to indeterminiate to communicate it doesn't currently apply.
     */
    set3PCheckboxDisabled(disabled: boolean): void;
    static instance(opts?: {
        forceNew: true;
        resourceLoader: SDK.PageResourceLoader.ResourceLoader;
        targetManager: SDK.TargetManager.TargetManager;
        isolateManager: SDK.IsolateManager.IsolateManager;
        commentManager: CommentManager.CommentManager.CommentManager;
        traceModel?: Trace.TraceModel.Model;
        view?: View;
    } | undefined): TimelinePanel;
    static removeInstance(): void;
    static extensionDataVisibilitySetting(): Common.Settings.Setting<boolean>;
    searchableView(): UI.SearchableView.SearchableView | null;
    show(parentElement: Element | DocumentFragment, insertBefore?: Node | null, suppressOrphanWidgetError?: boolean): void;
    wasShown(): void;
    willHide(): void;
    loadFromEvents(events: Trace.Types.Events.Event[]): void;
    loadFromTraceFile(traceFile: Trace.Types.File.TraceFile): void;
    getFlameChart(): TimelineFlameChartView;
    hasActiveTrace(): boolean;
    /**
     * Exposed for handling external requests.
     */
    get model(): Trace.TraceModel.Model;
    /**
     * NOTE: this method only exists to enable some layout tests to be migrated to the new engine.
     * DO NOT use this method within DevTools. It is marked as deprecated so
     * within DevTools you are warned when using the method.
     * @deprecated
     **/
    getParsedTraceForLayoutTests(): Trace.Handlers.Types.HandlerData;
    /**
     * NOTE: this method only exists to enable some layout tests to be migrated to the new engine.
     * DO NOT use this method within DevTools. It is marked as deprecated so
     * within DevTools you are warned when using the method.
     * @deprecated
     **/
    getTraceEngineRawTraceEventsForLayoutTests(): readonly Trace.Types.Events.Event[];
    loadFromCpuProfile(profile: Protocol.Profiler.Profile | null, title?: string): void;
    private setState;
    private canRecord;
    private createSettingsPane;
    private prepareToLoadTimeline;
    saveToFile(config: {
        includeResourceContent: boolean;
        includeSourceMaps: boolean;
        /**
         * Includes many things:
         * 1. annotations
         * 2. filtering / collapsing of the flame chart
         * 3. visual track configuration (re-ordering or hiding tracks)
         **/
        addModifications: boolean;
        shouldCompress: boolean;
    }): Promise<void>;
    innerSaveToFile(traceEvents: readonly Trace.Types.Events.Event[], metadata: Trace.Types.File.MetaData, config: {
        includeResourceContent: boolean;
        includeSourceMaps: boolean;
        addModifications: boolean;
        shouldCompress: boolean;
    }): Promise<void>;
    handleSaveToFileAction(): Promise<void>;
    showHistoryDropdown(): Promise<void>;
    revealCPUThrottling(): Promise<void>;
    revealParsedTrace(revealable: ParsedTraceRevealable): void;
    navigateHistory(direction: number): boolean;
    selectFileToLoad(): void;
    loadFromFile(file: File): Promise<void>;
    loadFromURL(url: Platform.DevToolsPath.UrlString): Promise<void>;
    private isDocked;
    private updateMiniMap;
    private onMemoryModeChanged;
    private onDimThirdPartiesChanged;
    private updateSettingsPaneVisibility;
    private updateShowSettingsToolbarButton;
    private setUIControlsEnabled;
    private startRecording;
    private stopRecording;
    private recordingFailed;
    private onSuspendStateChanged;
    private updateTimelineControls;
    toggleRecording(): Promise<void>;
    recordReload(): void;
    private onClearButton;
    /**
     * Exposed for testing.
     */
    splitWidget(): UI.SplitWidget.SplitWidget;
    private buildColorsAnnotationsMap;
    private getEntryColorByEntry;
    private recordingStarted;
    recordingProgress(usage: number): void;
    recordingStatus(status: string): void;
    loadingStarted(): Promise<void>;
    loadingProgress(progress?: number): Promise<void>;
    processingStarted(): Promise<void>;
    /**
     * This is called with we are done loading a trace from a file, or after we
     * have recorded a fresh trace.
     *
     * IMPORTANT: All the code in here should be code that is only required when we have
     * recorded or imported from disk a brand new trace. If you need the code to
     * run when the user switches to an existing trace, please @see
     * #setModelForActiveTrace and put your code in there.
     **/
    loadingComplete(collectedEvents: Trace.Types.Events.Event[], exclusiveFilter: Trace.Extras.TraceFilter.TraceFilter | null | undefined, metadata: Trace.Types.File.MetaData | null): Promise<void>;
    recordTraceLoadMetric(): void;
    loadingCompleteForTest(): void;
    private showRecordingStarted;
    private cancelLoading;
    private frameForSelection;
    jumpToFrame(offset: number): true | undefined;
    select(selection: TimelineSelection | null): void;
    selectEntryAtTime(events: Trace.Types.Events.Event[] | null, time: number): void;
    highlightEvent(event: Trace.Types.Events.Event | null): void;
    private handleDrop;
    /**
     * Used to reveal an insight - and is called from the AI Assistance panel when the user clicks on the Insight context button that is shown.
     * Revealing an insight should:
     * 1. Ensure the sidebar is open
     * 2. Ensure the insight is expanded
     *    (both of these should be true in the AI Assistance case)
     * 3. Flash the Insight with the highlight colour we use in other panels.
     */
    revealInsight(insightModel: Trace.Insights.Types.InsightModel): void;
    revealCoreVitals(revealable: Utils.Helpers.RevealableCoreVitals): void;
    static executeRecordAndReload(options?: {
        signal?: AbortSignal;
    }): Promise<Trace.TraceModel.ParsedTrace>;
}
export declare const enum State {
    IDLE = "Idle",
    START_PENDING = "StartPending",
    RECORDING = "Recording",
    STOP_PENDING = "StopPending",
    LOADING = "Loading",
    RECORDING_FAILED = "RecordingFailed"
}
/** Define row and header height, should be in sync with styles for timeline graphs. **/
export declare const rowHeight = 18;
export declare const headerHeight = 20;
export interface TimelineModeViewDelegate {
    select(selection: TimelineSelection | null): void;
    zoomEvent(event: Trace.Types.Events.Event): void;
    element: Element;
    set3PCheckboxDisabled(disabled: boolean): void;
    selectEntryAtTime(events: Trace.Types.Events.Event[] | null, time: number): void;
    highlightEvent(event: Trace.Types.Events.Event | null): void;
}
export declare class TraceRevealer implements Common.Revealer.Revealer<SDK.TraceObject.TraceObject> {
    reveal(trace: SDK.TraceObject.TraceObject): Promise<void>;
}
export declare class ParsedTraceRevealer implements Common.Revealer.Revealer<ParsedTraceRevealable> {
    reveal(traceRevealer: ParsedTraceRevealable): Promise<void>;
}
export declare class ParsedTraceRevealable {
    parsedTrace: Trace.TraceModel.ParsedTrace;
    constructor(parsedTrace: Trace.TraceModel.ParsedTrace);
}
export declare class EventRevealer implements Common.Revealer.Revealer<SDK.TraceObject.RevealableEvent> {
    reveal(rEvent: SDK.TraceObject.RevealableEvent): Promise<void>;
}
export declare class InsightRevealer implements Common.Revealer.Revealer<Utils.Helpers.RevealableInsight> {
    reveal(revealable: Utils.Helpers.RevealableInsight): Promise<void>;
}
export declare class CoreVitalsRevealer implements Common.Revealer.Revealer<Utils.Helpers.RevealableCoreVitals> {
    reveal(revealable: Utils.Helpers.RevealableCoreVitals): Promise<void>;
}
export declare class TimeRangeRevealer implements Common.Revealer.Revealer<Utils.Helpers.RevealableTimeRange> {
    reveal(revealable: Utils.Helpers.RevealableTimeRange): Promise<void>;
}
export declare class BottomUpProfileRevealer implements Common.Revealer.Revealer<Utils.Helpers.RevealableBottomUpProfile> {
    reveal(revealable: Utils.Helpers.RevealableBottomUpProfile): Promise<void>;
}
export declare class ProfileFinishedRevealer implements Common.Revealer.Revealer<SDK.CPUProfilerModel.ProfileFinishedData> {
    #private;
    reveal(data: SDK.CPUProfilerModel.ProfileFinishedData): Promise<void>;
}
export declare class CPUThrottlingRevealer implements Common.Revealer.Revealer<SDK.CPUThrottlingManager.CPUThrottlingManager> {
    reveal(): Promise<void>;
}
export declare class ActionDelegate implements UI.ActionRegistration.ActionDelegate {
    handleAction(context: UI.Context.Context, actionId: string): boolean;
}
/**
 * Used to set the UI.Context when the user expands an Insight. This is only
 * relied upon in the AI Agent code to know which agent to pick by default based
 * on the context of the panel.
 */
export declare class SelectedInsight {
    insight: TimelineComponents.Sidebar.ActiveInsight;
    constructor(insight: TimelineComponents.Sidebar.ActiveInsight);
}
export declare const enum Events {
    IS_VIEWING_TRACE = "IsViewingTrace",
    RECORDING_COMPLETED = "RecordingCompleted"
}
export interface EventTypes {
    [Events.IS_VIEWING_TRACE]: boolean;
    [Events.RECORDING_COMPLETED]: {
        traceIndex: number;
    } | {
        errorText: string;
    };
}
/**
 * Calculates the window to auto-zoom into when a trace is loaded.
 * We only auto-zoom to the main thread activity if there is no active breadcrumb,
 * as we want to preserve the active breadcrumb's window if one exists.
 *
 * @returns the window to zoom into, or null if no auto-zoom should be applied.
 */
export declare function calculateAutoZoomWindow(traceBounds: Trace.Types.Timing.TraceWindowMicro, topMostMainThreadAppenderEntries: readonly Trace.Types.Events.Event[] | undefined): Trace.Types.Timing.TraceWindowMicro | null;
export {};
