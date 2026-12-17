import * as UI from '../../../ui/legacy/legacy.js';
import { type LitTemplate } from '../../../ui/lit/lit.js';
export interface ViewInput {
    selector: string;
    active: boolean;
    onNavigateToSource: () => void;
    ruleOriginNode?: LitTemplate;
}
export type View = (input: ViewInput, output: undefined, target: HTMLElement | DocumentFragment) => void;
export declare const DEFAULT_VIEW: View;
export declare class ComputedStyleTrace extends UI.Widget.Widget<ShadowRoot> {
    #private;
    constructor(element?: HTMLElement, view?: View);
    wasShown(): void;
    set selector(selector: string);
    set active(active: boolean);
    set onNavigateToSource(onNavigateToSource: () => void);
    set ruleOriginNode(ruleOriginNode: LitTemplate | undefined);
    performUpdate(): void;
}
