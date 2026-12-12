import * as NetworkTimeCalculator from '../../models/network_time_calculator/network_time_calculator.js';
import * as UI from '../../ui/legacy/legacy.js';
import type { NetworkNode } from './NetworkDataGridNode.js';
export interface ViewInput {
    /** Canvas width in CSS pixels. */
    width: number;
    /** Canvas height in CSS pixels. */
    height: number;
    /** Ratio between the canvas backing store size and its CSS size. */
    pixelRatio: number;
    onMouseMove: (offsetY: number, shiftKey: boolean) => void;
    onMouseLeave: () => void;
    onClick: (offsetY: number) => boolean;
}
export interface ViewOutput {
    canvas?: HTMLCanvasElement;
}
export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
export declare class NetworkWaterfallColumn extends UI.Widget.VBox {
    #private;
    constructor(calculator: NetworkTimeCalculator.NetworkTimeCalculator, view?: View);
    performUpdate(): void;
    static buildRequestTimeRangeStyle(): Map<NetworkTimeCalculator.RequestTimeRangeNames, LayerStyle>;
    willHide(): void;
    wasShown(): void;
    setRowHeight(height: number): void;
    setHeaderHeight(height: number): void;
    setRightPadding(padding: number): void;
    setCalculator(calculator: NetworkTimeCalculator.NetworkTimeCalculator): void;
    getNodeFromPoint(y: number): NetworkNode | null;
    scheduleDraw(): void;
    update(scrollTop?: number, eventDividers?: Map<string, number[]>, nodes?: NetworkNode[]): void;
    onResize(): void;
    private didDrawForTest;
}
interface LayerStyle {
    fillStyle?: string;
    lineWidth?: number;
    borderColor?: string;
}
export {};
