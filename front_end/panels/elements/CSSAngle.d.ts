import * as UI from '../../ui/legacy/legacy.js';
import * as CSSAngleUtils from './CSSAngleUtils.js';
export interface ViewInput {
    angle: CSSAngleUtils.Angle;
    popoverOpen: boolean;
    popoverStyleTop: string;
    popoverStyleLeft: string;
    contextualBackground: string;
    onTogglePopover: () => void;
    onCycleUnit: () => void;
    onMinify: () => void;
    onAngleUpdate: (angle: CSSAngleUtils.Angle) => void;
}
export declare const DEFAULT_VIEW: (input: ViewInput, _output: undefined, target: HTMLElement) => void;
export declare class CSSAngle extends UI.Widget.Widget {
    #private;
    constructor(element?: HTMLElement, view?: typeof DEFAULT_VIEW);
    get angleText(): string;
    set angleText(angleText: string);
    get containingPane(): HTMLElement | undefined;
    set containingPane(containingPane: HTMLElement | undefined);
    get propertyValue(): string;
    set propertyValue(value: string);
    get onPopoverToggled(): ((open: boolean, widget: CSSAngle) => void) | undefined;
    set onPopoverToggled(callback: ((open: boolean, widget: CSSAngle) => void) | undefined);
    get onValueChanged(): ((value: string, widget: CSSAngle) => void) | undefined;
    set onValueChanged(callback: ((value: string, widget: CSSAngle) => void) | undefined);
    get onUnitChanged(): ((value: string, widget: CSSAngle) => void) | undefined;
    set onUnitChanged(callback: ((value: string, widget: CSSAngle) => void) | undefined);
    willHide(): void;
    popOver(): void;
    minify(): void;
    updateProperty(value: string): void;
    updateAngle(angle: CSSAngleUtils.Angle): void;
    performUpdate(): void;
}
