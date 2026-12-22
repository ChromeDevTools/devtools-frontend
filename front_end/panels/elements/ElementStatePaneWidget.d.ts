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
export interface HoverToggleViewInput {
    enabled: boolean;
    toggled: boolean;
    onToggle: () => void;
}
export type HoverToggleView = (input: HoverToggleViewInput, output: undefined, target: HTMLElement) => void;
export declare const HOVER_TOGGLE_DEFAULT_VIEW: HoverToggleView;
export declare class HoverToggleWidget extends UI.Widget.Widget {
    #private;
    constructor(element?: HTMLElement, view?: HoverToggleView);
    wasShown(): void;
    willHide(): void;
    performUpdate(): void;
}
export declare class HoverToggleButtonProvider implements UI.Toolbar.Provider {
    #private;
    private constructor();
    static instance(opts?: {
        forceNew: boolean | null;
    }): HoverToggleButtonProvider;
    item(): UI.Toolbar.ToolbarItem;
}
export {};
