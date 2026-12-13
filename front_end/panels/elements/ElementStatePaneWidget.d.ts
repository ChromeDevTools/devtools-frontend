import * as UI from '../../ui/legacy/legacy.js';
interface ElementState {
    state: string;
    checked?: boolean;
    disabled?: boolean;
    hidden?: boolean;
    type: 'persistent' | 'specific';
}
interface ViewInput {
    states: ElementState[];
    onStateCheckboxClicked: (event: MouseEvent) => void;
}
type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
export declare class ElementStatePaneWidget extends UI.Widget.Widget {
    #private;
    constructor(view?: View);
    wasShown(): void;
    performUpdate(): Promise<void>;
}
export declare class ButtonProvider implements UI.Toolbar.Provider {
    #private;
    private constructor();
    static instance(opts?: {
        forceNew: boolean | null;
    }): ButtonProvider;
    showPane(): void;
    item(): UI.Toolbar.ToolbarToggle;
}
export {};
