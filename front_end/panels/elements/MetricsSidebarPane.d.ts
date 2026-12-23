import * as SDK from '../../core/sdk/sdk.js';
import * as ComputedStyle from '../../models/computed_style/computed_style.js';
import { ElementsSidebarPane } from './ElementsSidebarPane.js';
interface ViewInput {
    style: Map<string, string>;
    highlightedMode: string;
    node: SDK.DOMModel.DOMNode | null;
    contentWidth: string;
    contentHeight: string;
    onHighlightNode: (showHighlight: boolean, mode: string) => void;
    onStartEditing: (target: Element, box: string, styleProperty: string, computedStyle: Map<string, string>) => void;
}
type View = (input: ViewInput, output: undefined, target: HTMLElement | DocumentFragment) => void;
export declare class MetricsSidebarPane extends ElementsSidebarPane<ShadowRoot> {
    #private;
    originalPropertyData: SDK.CSSProperty.CSSProperty | null;
    previousPropertyDataCandidate: SDK.CSSProperty.CSSProperty | null;
    constructor(computedStyleModel: ComputedStyle.ComputedStyleModel.ComputedStyleModel, view?: View);
    constructor(element?: HTMLElement, view?: View);
    wasShown(): void;
    performUpdate(): Promise<void>;
    onCSSModelChanged(): void;
    startEditing(targetElement: Element, box: string, styleProperty: string, computedStyle: Map<string, string>): void;
    editingEnded(element: Element, context: {
        keyDownHandler: (arg0: Event) => void;
    }): void;
    editingCancelled(element: Element, context: {
        box: string;
        styleProperty: string;
        computedStyle: Map<string, string>;
        keyDownHandler: (arg0: Event) => void;
    }): void;
}
export {};
