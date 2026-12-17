import * as Common from '../../core/common/common.js';
import type * as Lit from '../../ui/lit/lit.js';
export declare function serializeColorMix(space: string, items: string[]): string;
export declare function mixedColor(swatchElement: Element | null): Common.Color.Color | null;
export interface ColorMixSwatchInput {
    /** The full color-mix() expression, e.g. `color-mix(in srgb, hotpink, white)`. */
    colorMixText: string;
    /** The color arguments in order, e.g. `['hotpink', 'white']`. */
    colors: readonly string[];
    tooltipId?: string;
}
export declare function renderColorMixSwatch(input: ColorMixSwatchInput): Lit.TemplateResult;
