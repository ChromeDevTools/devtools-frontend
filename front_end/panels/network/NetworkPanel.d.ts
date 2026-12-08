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
import { NetworkItemView } from './NetworkItemView.js';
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
    filterButton?: HTMLElement;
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
export type ToolbarView = (input: ToolbarViewInput, output: ToolbarViewOutput, target: HTMLElement) => void;
export declare const DEFAULT_TOOLBAR_VIEW: ToolbarView;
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
export declare const DEFAULT_SETTINGS_PANE_VIEW: SettingsPaneView;
export declare class NetworkPanel extends UI.Panel.Panel implements UI.ContextMenu
    .Provider<SDK.NetworkRequest.NetworkRequest | SDK.Resource.Resource | Workspace.UISourceCode.UISourceCode>, UI.View.ViewLocationResolver {
    #private;
    private readonly networkRecordFilmStripSetting;
    private readonly toggleRecordAction;
    private pendingStopTimer;
    networkItemView: NetworkItemView | null;
    private filmStripView;
    private filmStripRecorder;
    private currentRequest;
    private readonly filterBar;
    private readonly filmStripPlaceholderElement;
    private readonly overviewPane;
    private readonly networkOverview;
    private readonly overviewPlaceholderElement;
    private readonly calculator;
    private splitWidget;
    private readonly sidebarLocation;
    networkLogView: NetworkLogView;
    private readonly detailsWidget;
    private preserveLogSetting;
    recordLogSetting: Common.Settings.Setting<boolean>;
    private readonly displayScreenshotDelay;
    readonly backendLinking: BackendLinking | null;
    constructor(displayScreenshotDelay: number, settingsPaneView?: SettingsPaneView, toolbarView?: ToolbarView);
    static instance(opts?: {
        forceNew: boolean;
        displayScreenshotDelay?: number;
    }): NetworkPanel;
    static revealAndFilter(filters: Array<{
        filterType: NetworkForward.UIFilter.FilterType | null;
        filterValue: string;
    }>): Promise<void>;
    revealNetworkThrottling(): void;
    private updateNetworkLogWindow;
    private onWindowChanged;
    private searchToggleClick;
    toggleRecord(toggled: boolean): void;
    private filmStripAvailable;
    private onNetworkLogReset;
    private willReloadPage;
    private load;
    private stopFilmStripRecording;
    private toggleRecordFilmStrip;
    private resetFilmStripView;
    elementsToRestoreScrollPositionsFor(): Element[];
    performUpdate(): void;
    wasShown(): void;
    willHide(): void;
    revealAndHighlightRequest(request: SDK.NetworkRequest.NetworkRequest): void;
    revealAndHighlightRequestWithId(request: NetworkForward.NetworkRequestId.NetworkRequestId): void;
    selectAndActivateRequest(request: SDK.NetworkRequest.NetworkRequest, shownTab?: NetworkForward.UIRequestLocation.UIRequestTabs, options?: NetworkForward.UIRequestLocation.FilterOptions): Promise<NetworkItemView | null>;
    private handleFilterChanged;
    private onRequestSelected;
    private onRequestActivated;
    private showRequestPanel;
    hideRequestPanel(): void;
    private updateNetworkItemView;
    private clearNetworkItemView;
    private createNetworkItemView;
    appendApplicableItems(this: NetworkPanel, event: Event, contextMenu: UI.ContextMenu.ContextMenu, target: SDK.NetworkRequest.NetworkRequest | SDK.Resource.Resource | Workspace.UISourceCode.UISourceCode | SDK.TraceObject.RevealableNetworkRequest): void;
    private onFilmFrameSelected;
    private onFilmFrameEnter;
    private onFilmFrameExit;
    private onUpdateRequest;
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
    constructor(timeCalculator: NetworkTimeCalculator.NetworkTimeCalculator, filmStripView: PerfUI.FilmStripView.FilmStripView);
    traceEventsCollected(events: Trace.Types.Events.Event[]): void;
    tracingComplete(): Promise<void>;
    tracingBufferUsage(): void;
    eventsRetrievalProgress(_progress: number): void;
    startRecording(): void;
    isRecording(): boolean;
    stopRecording(callback: (filmStrip: Trace.Extras.FilmStrip.Data) => void): void;
}
export declare class ActionDelegate implements UI.ActionRegistration.ActionDelegate {
    handleAction(context: UI.Context.Context, actionId: string): boolean;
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
