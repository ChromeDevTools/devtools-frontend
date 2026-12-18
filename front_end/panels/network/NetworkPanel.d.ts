import '../../ui/legacy/legacy.js';
import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as NetworkTimeCalculator from '../../models/network_time_calculator/network_time_calculator.js';
import * as Trace from '../../models/trace/trace.js';
import * as Workspace from '../../models/workspace/workspace.js';
import type * as PanelCommon from '../../panels/common/common.js';
import * as NetworkForward from '../../panels/network/forward/forward.js';
import * as Tracing from '../../services/tracing/tracing.js';
import * as PerfUI from '../../ui/legacy/components/perf_ui/perf_ui.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Search from '../search/search.js';
import { type RequestActivatedEvent } from './NetworkDataGridNode.js';
import { NetworkItemView, type NetworkItemViewConfig } from './NetworkItemView.js';
import { NetworkLogView } from './NetworkLogView.js';
type BackendLinkingRule = NetworkForward.BackendLinking.BackendLinkingRule;
type BackendLinkingPlaceholder = NetworkForward.BackendLinking.BackendLinkingPlaceholder;
export declare class BackendLinking {
    #private;
    readonly rules: Array<{
        urlPattern: URLPattern;
        label: string;
        template: string;
        placeholders: BackendLinkingPlaceholder[];
    }>;
    constructor(setting: Common.Settings.Setting<BackendLinkingRule[]>);
    getLink(request: SDK.NetworkRequest.NetworkRequest): {
        label: string;
        url: URL;
    } | null;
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
    preserveLogSetting: Common.Settings.Setting<boolean>;
    disableCacheSetting: Common.Settings.Setting<boolean>;
    showSettingsPaneSetting: Common.Settings.Setting<boolean>;
    onSearchToggleClick: () => void;
    onOpenNetworkConditions: () => void;
    onImportHarClick: () => void;
    onExportHarSanitized: () => void;
    onPopulateExportHarMenu: (contextMenu: UI.ContextMenu.ContextMenu) => void;
    progress: ProgressViewInput | null;
}
export interface ToolbarViewOutput {
    focusSearchToggle?: () => void;
    focusAndHighlightThrottling?: () => void;
}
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
export type SettingsPaneView = (input: SettingsPaneViewInput, output: SettingsPaneViewOutput, target: HTMLElement) => void;
export interface ViewInput extends ToolbarViewInput, SettingsPaneViewInput {
    recording: boolean;
    showOverview: boolean;
    overviewControls: PerfUI.TimelineOverviewPane.TimelineOverview[];
    overviewBounds: {
        min: Trace.Types.Timing.Milli;
        max: Trace.Types.Timing.Milli;
    } | null;
    showFilmStrip: boolean;
    filmStripModel: Trace.Extras.FilmStrip.Data | null;
    filmStripStatusText: string;
    showRequestPanel: boolean;
    requestDetailsConfig: NetworkItemViewConfig | null;
    largeRows: boolean;
    createProgressIndicator: () => Common.Progress.Progress;
    onSidebarSplitChange: (isOpen: boolean, fromEscape?: boolean) => void;
    onFilterChanged: () => void;
    onOverviewWindowChanged: (startTimeMs: number, endTimeMs: number) => void;
    onFilmFrameSelected: (timestampMs: number) => void;
    onFilmFrameEnter: (timestampMs: number) => void;
    onFilmFrameExit: () => void;
    onRequestSelected: (request: SDK.NetworkRequest.NetworkRequest | null) => void;
    onRequestActivated: (event: RequestActivatedEvent) => void;
}
export interface ViewOutput extends ToolbarViewOutput, SettingsPaneViewOutput {
    createSidebarTabbedLocation?: (viewManager: UI.ViewManager.ViewManager, revealCallback: () => void) => UI.View.TabbedViewLocation;
    focusFilterBar?: () => void;
    setTextFilterValue?: (filterValue: string) => void;
    setNetworkLogWindow?: (startTime: number, endTime: number) => void;
    addFilmStripFrames?: (timestamps: number[]) => void;
    selectFilmStripFrame?: (timeInSeconds: number) => void;
    clearFilmStripFrame?: () => void;
    resetFilter?: () => Promise<void>;
    resetNetworkLogFocus?: () => void;
    selectRequest?: (request: SDK.NetworkRequest.NetworkRequest, options?: NetworkForward.UIRequestLocation.FilterOptions) => void;
    revealAndHighlightRequest?: (request: SDK.NetworkRequest.NetworkRequest) => void;
    revealAndHighlightRequestWithId?: (requestId: NetworkForward.NetworkRequestId.NetworkRequestId) => void;
    importHarFile?: (file: File) => Promise<void>;
    exportHar?: (options: {
        sanitize: boolean;
    }) => Promise<void>;
    getScrollableElements?: () => Element[];
    getTimeCalculator?: () => NetworkTimeCalculator.NetworkTransferTimeCalculator;
    setOverviewWindowTimes?: (startTime: Trace.Types.Timing.Milli, endTime: Trace.Types.Timing.Milli) => void;
    resetOverviewPane?: () => void;
    focusNetworkItemView?: () => void;
}
export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
export declare class NetworkPanel extends UI.Panel.Panel implements UI.ContextMenu
    .Provider<SDK.NetworkRequest.NetworkRequest | SDK.Resource.Resource | Workspace.UISourceCode.UISourceCode>, UI.View.ViewLocationResolver {
    #private;
    readonly networkRecordFilmStripSetting: Common.Settings.Setting<boolean>;
    recordLogSetting: Common.Settings.Setting<boolean>;
    readonly backendLinking: BackendLinking | null;
    get networkItemView(): NetworkItemView | null;
    get filmStripView(): PerfUI.FilmStripView.FilmStripView | null;
    get overviewPane(): PerfUI.TimelineOverviewPane.TimelineOverviewPane | null;
    get networkLogView(): NetworkLogView;
    constructor(displayScreenshotDelay?: number, view?: View);
    static instance(opts?: {
        forceNew: boolean;
        displayScreenshotDelay?: number;
    }): NetworkPanel;
    static revealAndFilter(filters: Array<{
        filterType: NetworkForward.UIFilter.FilterType | null;
        filterValue: string;
    }>): Promise<void>;
    revealNetworkThrottling(): void;
    toggleRecord(toggled: boolean): void;
    elementsToRestoreScrollPositionsFor(): Element[];
    requestUpdate(): void;
    performUpdate(): void;
    wasShown(): void;
    willHide(): void;
    revealAndHighlightRequest(request: SDK.NetworkRequest.NetworkRequest): void;
    revealAndHighlightRequestWithId(request: NetworkForward.NetworkRequestId.NetworkRequestId): void;
    selectAndActivateRequest(request: SDK.NetworkRequest.NetworkRequest, shownTab?: NetworkForward.UIRequestLocation.UIRequestTabs, options?: NetworkForward.UIRequestLocation.FilterOptions): Promise<NetworkItemView | null>;
    onRequestSelected(event: Common.EventTarget.EventTargetEvent<SDK.NetworkRequest.NetworkRequest | null>): void;
    showRequestPanel(shownTab?: NetworkForward.UIRequestLocation.UIRequestTabs, takeFocus?: boolean): void;
    isRequestPanelShown(): boolean;
    resetNetworkLogFocus(): void;
    hideRequestPanel(): void;
    appendApplicableItems(this: NetworkPanel, event: Event, contextMenu: UI.ContextMenu.ContextMenu, target: SDK.NetworkRequest.NetworkRequest | SDK.Resource.Resource | Workspace.UISourceCode.UISourceCode | SDK.TraceObject.RevealableNetworkRequest): void;
    resolveLocation(locationName: string): UI.View.ViewLocation | null;
}
export declare class RequestRevealer implements Common.Revealer.Revealer<SDK.NetworkRequest.NetworkRequest> {
    reveal(request: SDK.NetworkRequest.NetworkRequest): Promise<void>;
}
export declare class RequestIdRevealer implements Common.Revealer.Revealer<NetworkForward.NetworkRequestId.NetworkRequestId> {
    reveal(requestId: NetworkForward.NetworkRequestId.NetworkRequestId): Promise<void>;
}
export declare class NetworkLogWithFilterRevealer implements Common.Revealer
    .Revealer<PanelCommon.ExtensionServer.RevealableNetworkRequestFilter | NetworkForward.UIFilter.UIRequestFilter> {
    reveal(request: PanelCommon.ExtensionServer.RevealableNetworkRequestFilter | NetworkForward.UIFilter.UIRequestFilter): Promise<void>;
}
export declare class FilmStripRecorder implements Tracing.TracingManager.TracingManagerClient {
    #private;
    constructor(timeCalculatorOrGetter: NetworkTimeCalculator.NetworkTimeCalculator | (() => NetworkTimeCalculator.NetworkTimeCalculator), filmStripViewOrCallback: PerfUI.FilmStripView.FilmStripView | ((statusText: string, reset?: boolean) => void));
    traceEventsCollected(events: Trace.Types.Events.Event[]): void;
    tracingComplete(): Promise<void>;
    tracingBufferUsage(): void;
    eventsRetrievalProgress(_progress: number): void;
    startRecording(): void;
    isRecording(): boolean;
    stopRecording(callback: (filmStrip: Trace.Extras.FilmStrip.Data) => void): void;
}
export declare class ActionDelegate implements UI.ActionRegistration.ActionDelegate {
    handleAction(context: UI.Context.Context, actionId: string, opts?: Record<string, unknown>): boolean;
}
export declare class RequestLocationRevealer implements Common.Revealer.Revealer<NetworkForward.UIRequestLocation.UIRequestLocation> {
    reveal(location: NetworkForward.UIRequestLocation.UIRequestLocation): Promise<void>;
}
export declare class NetworkThrottlingRevealer implements Common.Revealer.Revealer<SDK.NetworkManager.RevealableNetworkThrottling> {
    reveal(): Promise<void>;
}
export declare class SearchNetworkView extends Search.SearchView.SearchView {
    private constructor();
    static instance(opts?: {
        forceNew: boolean | null;
    }): SearchNetworkView;
    static openSearch(query: string, searchImmediately?: boolean): Promise<Search.SearchView.SearchView>;
    createScope(): Search.SearchScope.SearchScope;
}
export {};
