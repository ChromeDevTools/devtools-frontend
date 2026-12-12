import '../../ui/legacy/legacy.js';
import type * as Trace from '../../models/trace/trace.js';
import * as UI from '../../ui/legacy/legacy.js';
export interface ViewInput {
    statusText: string;
    showTimer: boolean;
    timeText: string;
    showProgress: boolean;
    progressActivity: string;
    progressPercent: number;
    descriptionText: string | undefined;
    buttonText: string;
    hideStopButton: boolean;
    focusStopButton: boolean;
    showDownloadButton: boolean;
    downloadButtonDisabled: boolean;
    onStopClick: () => void;
    onDownloadClick: () => void;
}
export type View = (input: ViewInput, output: undefined, target: DocumentFragment) => void;
export declare const DEFAULT_VIEW: View;
export interface StatusDialogOptions {
    hideStopButton: boolean;
    showTimer?: boolean;
    showProgress?: boolean;
    description?: string;
    buttonText?: string;
}
export interface StatusDialogConfig extends StatusDialogOptions {
    mode?: 'opaque' | 'tinted';
    statusText: string;
    timerRunning?: boolean;
    progressActivity?: string;
    progressPercent?: number;
    focusStopButton?: boolean;
    rawEvents?: Trace.Types.Events.Event[];
    onButtonClick: () => Promise<void> | void;
}
/**
 * This is the dialog shown whilst a trace is being recorded/imported.
 */
export declare class StatusDialog extends UI.Widget.VBox<ShadowRoot> {
    #private;
    constructor(element?: HTMLElement, view?: View);
    constructor(options: StatusDialogOptions, onButtonClickCallback: () => (Promise<void> | void), view?: View);
    set config(config: StatusDialogConfig);
    onDetach(): void;
    finish(): void;
    enableDownloadOfEvents(rawEvents: Trace.Types.Events.Event[]): void;
    remove(): void;
    showPane(parent: Element, mode?: 'tinted' | 'opaque'): void;
    enableAndFocusButton(): void;
    updateStatus(text: string): void;
    updateProgressBar(activity: string, percent: number): void;
    startTimer(): void;
    performUpdate(): void;
    wasShown(): void;
}
