import type * as Common from '../../../../core/common/common.js';
export declare class ColorFormatChangedEvent extends Event {
    static readonly eventName = "colorformatchanged";
    data: {
        color: Common.Color.Color;
    };
    constructor(color: Common.Color.Color);
}
export declare class ColorChangedEvent extends Event {
    static readonly eventName = "colorchanged";
    data: {
        color: Common.Color.Color;
    };
    constructor(color: Common.Color.Color);
}
export declare class ClickEvent extends Event {
    static readonly eventName = "swatchclick";
    constructor();
}
export interface ViewInput {
    /** The color represented by the swatch, used to populate the format picker menu. */
    color: Common.Color.Color;
    /** The CSS color string used as the background of the swatch. */
    backgroundColor: string;
    /** The title (tooltip) of the swatch. */
    tooltip: string;
    /** Whether the swatch is read-only. Read-only swatches get the `readonly` class. */
    readonly: boolean;
    /** Called when the user activates the swatch without the Shift key. */
    onClick: () => void;
    /** Called when the user selects a converted color from the format picker menu. */
    onColorFormatChanged: (color: Common.Color.Color) => void;
}
export interface ViewOutput {
    /**
     * Returns the box of the rendered swatch in window coordinates. It is
     * undefined while no swatch is rendered.
     */
    getAnchorBox?: () => AnchorBox | null;
}
export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement | DocumentFragment) => void;
export declare const DEFAULT_VIEW: View;
export declare class ColorSwatch extends HTMLElement {
    #private;
    constructor(tooltip?: string, view?: View);
    static isColorSwatch(element: Element): element is ColorSwatch;
    /** Whether clicking the swatch is ignored instead of opening the color editor. */
    get readonly(): boolean;
    set readonly(readonly: boolean);
    setReadonly(readonly: boolean): void;
    set color(color: Common.Color.Color);
    get color(): Common.Color.Color | null;
    get anchorBox(): AnchorBox | null;
    getText(): string | undefined;
    /**
     * Render this swatch given a color object.
     * @param color The color object to use for this swatch.
     */
    renderColor(color: Common.Color.Color): void;
    setColor(color: Common.Color.Color): void;
}
declare global {
    interface HTMLElementTagNameMap {
        'devtools-color-swatch': ColorSwatch;
    }
    interface HTMLElementEventMap {
        [ColorChangedEvent.eventName]: ColorChangedEvent;
        [ColorFormatChangedEvent.eventName]: ColorFormatChangedEvent;
        [ClickEvent.eventName]: Event;
    }
}
