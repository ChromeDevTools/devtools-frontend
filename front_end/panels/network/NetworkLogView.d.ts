import '../../ui/components/adorners/adorners.js';
import '../../ui/kit/kit.js';
import '../../ui/legacy/legacy.js';
import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as HAR from '../../models/har/har.js';
import * as NetworkTimeCalculator from '../../models/network_time_calculator/network_time_calculator.js';
import * as NetworkForward from '../../panels/network/forward/forward.js';
import * as DataGrid from '../../ui/legacy/components/data_grid/data_grid.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import { type EventTypes, NetworkGroupNode, type NetworkLogViewInterface, type NetworkNode, NetworkRequestNode } from './NetworkDataGridNode.js';
import { NetworkLogViewColumns } from './NetworkLogViewColumns.js';
import type { NetworkWaterfallColumn } from './NetworkWaterfallColumn.js';
export interface ViewInput {
    recording: boolean;
    showRecordingHint: boolean;
    recordingActionShortcut: string;
    onRecordingAction?: () => void;
    nodeCount: number;
    selectedNodeCount: number;
    transferSize: number;
    selectedTransferSize: number;
    resourceSize: number;
    selectedResourceSize: number;
    baseTime: number;
    maxTime: number;
    domContentLoadedTime: number;
    loadTime: number;
    isNodeSelected: boolean;
    isGridFocused: boolean;
    isWaterfallVisible: boolean;
    dataGridWidget: DataGrid.DataGrid.DataGridWidget<NetworkNode>;
    waterfallColumn: NetworkWaterfallColumn;
    onDrop: (dataTransfer: DataTransfer) => void;
}
export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
declare const NetworkLogViewBase: Common.ObjectWrapper.EventMixin<EventTypes, typeof UI.Widget.VBox>;
export declare class NetworkLogView extends NetworkLogViewBase implements SDK.TargetManager.SDKModelObserver<SDK.NetworkManager.NetworkManager>, NetworkLogViewInterface {
    #private;
    private staleRequests;
    private recording;
    private readonly resourceCategoryFilterUI;
    private dataGrid;
    constructor(element?: HTMLElement);
    constructor(filterBar: UI.FilterBar.FilterBar, createProgressIndicator: () => Common.Progress.Progress, networkLogLargeRowsSetting: Common.Settings.Setting<boolean>, view?: View);
    performUpdate(): void;
    set filterBar(filterBar: UI.FilterBar.FilterBar | undefined);
    set createProgressIndicator(createProgressIndicator: () => Common.Progress.Progress);
    set recordingState(recording: boolean);
    set compactMode(compact: boolean);
    private static subdomains;
    private static createRequestDomainFilter;
    static getHTTPRequestsFilter(request: SDK.NetworkRequest.NetworkRequest): boolean;
    onLoadFromFile(file: File): Promise<void>;
    nodeForRequest(request: SDK.NetworkRequest.NetworkRequest): NetworkRequestNode | null;
    headerHeight(): number;
    setRecording(recording: boolean): void;
    columns(): NetworkLogViewColumns;
    /**
     * Stops listening to network models, the network log, and settings. Call
     * this when the view is no longer used.
     */
    dispose(): void;
    modelAdded(networkManager: SDK.NetworkManager.NetworkManager): void;
    modelRemoved(networkManager: SDK.NetworkManager.NetworkManager): void;
    linkifier(): Components.Linkifier.Linkifier;
    setWindow(start: number, end: number): void;
    resetFocus(): void;
    resetFilter(): Promise<void>;
    elementsToRestoreScrollPositionsFor(): Element[];
    columnExtensionResolved(): void;
    hoveredNode(): NetworkNode | null;
    scheduleRefresh(): void;
    addFilmStripFrames(times: number[]): void;
    selectFilmStripFrame(time: number): void;
    clearFilmStripFrame(): void;
    timeCalculator(): NetworkTimeCalculator.NetworkTransferTimeCalculator;
    calculator(): NetworkTimeCalculator.NetworkTimeCalculator;
    setCalculator(x: NetworkTimeCalculator.NetworkTimeCalculator): void;
    wasShown(): void;
    willHide(): void;
    flatNodesList(): NetworkNode[];
    updateNodeBackground(): void;
    updateNodeSelectedClass(isSelected: boolean): void;
    stylesChanged(): void;
    private refresh;
    private didRefreshForTest;
    private reset;
    setTextFilterValue(filterString: string): void;
    rowHeight(): number;
    switchViewMode(gridMode: boolean): void;
    handleContextMenuForRequest(contextMenu: UI.ContextMenu.ContextMenu, request: SDK.NetworkRequest.NetworkRequest): void;
    exportAll(options: HAR.Log.BuildOptions): Promise<void>;
    revealAndHighlightRequest(request: SDK.NetworkRequest.NetworkRequest): void;
    revealAndHighlightRequestWithId(requestId: NetworkForward.NetworkRequestId.NetworkRequestId): void;
    selectRequest(request: SDK.NetworkRequest.NetworkRequest, options?: NetworkForward.UIRequestLocation.FilterOptions): void;
    removeAllNodeHighlights(): void;
    static generateCurlCommand(request: SDK.NetworkRequest.NetworkRequest, platform: 'unix' | 'win'): Promise<string>;
    static getDCLEventColor(): string;
    static getLoadEventColor(): string;
}
export declare function computeStackTraceText(stackTrace: Protocol.Runtime.StackTrace): string;
export declare function isRequestFilteredOut(request: NetworkRequestNode): boolean;
export declare const HTTPSchemas: {
    http: boolean;
    https: boolean;
    ws: boolean;
    wss: boolean;
};
export interface GroupLookupInterface {
    groupNodeForRequest(request: SDK.NetworkRequest.NetworkRequest): NetworkGroupNode | null;
    reset(): void;
}
export declare const overrideFilter: {
    yes: string;
    no: string;
    content: string;
    headers: string;
};
export type Filter = (request: SDK.NetworkRequest.NetworkRequest) => boolean;
export interface MoreFiltersViewInput {
    activeFiltersCount: number;
    tooltip: string;
    hideDataURLs: boolean;
    onHideDataURLsChange: () => void;
    hideChromeExtensions: boolean;
    onHideChromeExtensionsChange: () => void;
    showBlockedCookiesOnly: boolean;
    onShowBlockedCookiesOnlyChange: () => void;
    onlyBlockedRequests: boolean;
    onOnlyBlockedRequestsChange: () => void;
    onlyThirdParty: boolean;
    onOnlyThirdPartyChange: () => void;
}
export type MoreFiltersView = (input: MoreFiltersViewInput, output: undefined, target: HTMLElement) => void;
export declare const MORE_FILTERS_DEFAULT_VIEW: MoreFiltersView;
export declare class MoreFiltersDropDownUI extends Common.ObjectWrapper.ObjectWrapper<UI.FilterBar.FilterUIEventTypes> implements UI.FilterBar.FilterUI {
    #private;
    constructor(view?: MoreFiltersView);
    /** Removes the listeners on the filter settings. */
    dispose(): void;
    selectedFilters(): string[];
    performUpdate(): void;
    isActive(): boolean;
    element(): HTMLDivElement;
}
export {};
