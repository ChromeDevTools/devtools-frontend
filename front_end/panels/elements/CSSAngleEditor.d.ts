import * as UI from '../../ui/legacy/legacy.js';
import { type Angle } from './CSSAngleUtils.js';
export interface ViewInput {
    angle: Angle;
    background: string;
    clockRadius: number;
    interacting: boolean;
    onStartDrag: (pageX: number, pageY: number, shiftKey: boolean, targetDocument: Document | null) => void;
    onAngleChange: (angle: Angle) => void;
}
export type View = (input: ViewInput, output: undefined, target: HTMLElement | ShadowRoot) => void;
export declare const DEFAULT_VIEW: View;
export declare class CSSAngleEditor extends UI.Widget.Widget<ShadowRoot> {
    #private;
    constructor(element?: HTMLElement, view?: View);
    get angle(): Angle;
    set angle(angle: Angle);
    get onAngleUpdate(): ((angle: Angle) => void) | undefined;
    set onAngleUpdate(onAngleUpdate: ((angle: Angle) => void) | undefined);
    get background(): string;
    set background(background: string);
    willHide(): void;
    performUpdate(): void;
}
