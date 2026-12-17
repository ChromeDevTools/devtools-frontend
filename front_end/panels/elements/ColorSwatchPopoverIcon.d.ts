import * as Common from '../../core/common/common.js';
import type * as SDK from '../../core/sdk/sdk.js';
import type { Icon } from '../../ui/kit/kit.js';
import * as ColorPicker from '../../ui/legacy/components/color_picker/color_picker.js';
import * as InlineEditor from '../../ui/legacy/components/inline_editor/inline_editor.js';
import { type RenderingContext } from './PropertyRenderer.js';
import type { StylePropertyData } from './StylePropertyTreeElement.js';
interface BezierPopoverIconParams {
    propertyData: StylePropertyData;
    swatchPopoverHelper: InlineEditor.SwatchPopoverHelper.SwatchPopoverHelper;
    swatch: Icon;
    match: SDK.CSSPropertyParser.Match;
    context: RenderingContext;
}
export declare class BezierPopoverIcon {
    #private;
    constructor({ propertyData, swatchPopoverHelper, swatch, match, context, }: BezierPopoverIconParams);
}
export declare const enum ColorSwatchPopoverIconEvents {
    COLOR_CHANGED = "colorchanged"
}
export interface ColorSwatchPopoverIconEventTypes {
    [ColorSwatchPopoverIconEvents.COLOR_CHANGED]: Common.Color.Color;
}
export declare class ColorSwatchPopoverIcon extends Common.ObjectWrapper.ObjectWrapper<ColorSwatchPopoverIconEventTypes> {
    #private;
    constructor(propertyData: StylePropertyData, swatchPopoverHelper: InlineEditor.SwatchPopoverHelper.SwatchPopoverHelper, swatch: InlineEditor.ColorSwatch.ColorSwatch);
    setContrastInfo(contrastInfo: ColorPicker.ContrastInfo.ContrastInfo): void;
    toggleEyeDropper(): Promise<void>;
    showPopover(): void;
}
export declare const enum ShadowEvents {
    SHADOW_CHANGED = "shadowChanged"
}
export interface ShadowEventTypes {
    [ShadowEvents.SHADOW_CHANGED]: InlineEditor.CSSShadowEditor.CSSShadowModel;
}
export declare class ShadowSwatchPopoverHelper extends Common.ObjectWrapper.ObjectWrapper<ShadowEventTypes> {
    #private;
    constructor(propertyData: StylePropertyData, swatchPopoverHelper: InlineEditor.SwatchPopoverHelper.SwatchPopoverHelper);
    showPopover(model: InlineEditor.CSSShadowEditor.CSSShadowModel, anchorElement: Element): void;
}
export {};
