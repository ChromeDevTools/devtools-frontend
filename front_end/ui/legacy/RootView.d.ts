import type * as Foundation from '../../foundation/foundation.js';
import { VBox } from './Widget.js';
export interface ViewInput {
    universe?: Foundation.Universe.Universe;
    marginRight?: number;
    marginBottom?: number;
}
export type View = (input: ViewInput, output: undefined, target: HTMLElement | ShadowRoot) => void;
export declare const DEFAULT_VIEW: View;
export declare class RootView extends VBox<ShadowRoot> {
    #private;
    constructor(universe: Foundation.Universe.Universe, view?: View);
    constructor(element?: HTMLElement, universe?: Foundation.Universe.Universe, view?: View);
    constructor(element?: HTMLElement, view?: View);
    get universe(): Foundation.Universe.Universe | undefined;
    set universe(universe: Foundation.Universe.Universe | undefined);
    performUpdate(): void;
    attachToDocument(document: Document): void;
    onDetach(): void;
    doResize(): void;
}
