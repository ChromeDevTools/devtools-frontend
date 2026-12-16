import * as SDK from '../../core/sdk/sdk.js';
import * as NetworkTimeCalculator from '../../models/network_time_calculator/network_time_calculator.js';
import * as PerfUI from '../../ui/legacy/components/perf_ui/perf_ui.js';
export declare class NetworkOverview extends PerfUI.TimelineOverviewPane.TimelineOverviewBase {
    #private;
    constructor(element?: HTMLElement);
    setHighlightedRequest(request: SDK.NetworkRequest.NetworkRequest | null): void;
    selectFilmStripFrame(time: number): void;
    clearFilmStripFrame(): void;
    updateRequest(request: SDK.NetworkRequest.NetworkRequest): void;
    wasShown(): void;
    calculator(): PerfUI.TimelineOverviewCalculator.TimelineOverviewCalculator;
    onResize(): void;
    reset(): void;
    scheduleUpdate(): void;
    performUpdate(): void;
    update(): void;
}
export declare const RequestTimeRangeNameToColor: Record<NetworkTimeCalculator.RequestTimeRangeNames, string>;
