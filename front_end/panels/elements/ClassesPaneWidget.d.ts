import * as SDK from '../../core/sdk/sdk.js';
import * as UI from '../../ui/legacy/legacy.js';
export interface ClassItem {
    className: string;
    enabled: boolean;
}
export interface ViewInput {
    classes: ClassItem[];
    onCommit: () => void;
    /** Returns whether the prompt had text to discard, in which case the key event is fully consumed. */
    onCancel: () => boolean;
    onClick: (className: string, enabled: boolean) => void;
}
export interface ViewOutput {
    attachPrompt?: (prompt: UI.TextPrompt.TextPrompt) => void;
}
export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
export declare class ClassesPaneWidget extends UI.Widget.Widget {
    #private;
    constructor(element?: HTMLElement, view?: View);
    wasShown(): void;
    performUpdate(): void;
}
export declare class ButtonProvider implements UI.Toolbar.Provider {
    #private;
    private constructor();
    static instance(opts?: {
        forceNew: boolean | null;
    }): ButtonProvider;
    item(): UI.Toolbar.ToolbarToggle;
}
export declare class ClassNamePrompt extends UI.TextPrompt.TextPrompt {
    #private;
    constructor(nodeClasses: (arg0: SDK.DOMModel.DOMNode) => Map<string, boolean>);
}
