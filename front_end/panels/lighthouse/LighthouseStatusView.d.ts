import * as Common from '../../core/common/common.js';
import * as UI from '../../ui/legacy/legacy.js';
import type { LighthousePanel } from './LighthousePanel.js';
export interface ViewInput {
    statusHeader: string;
    statusText: string;
    progressBarClass: string;
    progressBarValue: number;
    progressBarTotal: number;
    cancelButtonVisible: boolean;
    onCancel: () => void;
    bugReport?: {
        error: Error;
        auditURL: string;
        knownBugPattern?: boolean;
    };
}
export declare const DEFAULT_VIEW: (input: ViewInput, _output: undefined, target: HTMLElement | DocumentFragment) => void;
export declare class StatusView {
    #private;
    readonly dialog: UI.Dialog.Dialog;
    constructor(panel: LighthousePanel);
    show(dialogRenderElement: Element): void;
    hide(): void;
    setAIControlled(isAIControlled: boolean): void;
    setInspectedURL(url?: string): void;
    updateStatus(message: string | null): void;
    renderBugReport(err: Error): void;
    renderText(statusHeader: string, text: string): void;
    toggleCancelButton(show: boolean): void;
}
export declare const fastFactRotationInterval = 6000;
export declare const minimumTextVisibilityDuration = 3000;
export interface StatusPhase {
    id: string;
    progressBarClass: string;
    message: () => Common.UIString.LocalizedString;
    statusMessageRegex: RegExp;
}
export declare const StatusPhases: StatusPhase[];
