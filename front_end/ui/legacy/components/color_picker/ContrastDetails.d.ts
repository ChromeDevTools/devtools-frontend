import '../../../../ui/kit/kit.js';
import '../../legacy.js';
import * as Common from '../../../../core/common/common.js';
import * as UI from '../../legacy.js';
import { type ContrastInfo } from './ContrastInfo.js';
export interface LoadedViewInput {
    state: 'loaded';
    toggleBackgroundColorPicker(): void;
    onSuggestColor(suggestedColor: Common.Color.Legacy): void;
    toggleExpand(): void;
    onShowHelp(): void;
    colorPickerActive: boolean;
    expanded: boolean;
    expanderId: string;
    useAPCA: boolean;
    fgColor: Common.Color.Legacy | null;
    bgColor: Common.Color.Legacy | null;
    targetColorFormat?: Common.Color.Format;
    contrastRatio: number | null;
    apca?: {
        threshold: number | null;
        passes: boolean;
        suggestedColor?: Common.Color.Legacy;
    };
    aa?: {
        threshold: number;
        passes: boolean;
        suggestedColor?: Common.Color.Legacy;
    };
    aaa?: {
        threshold: number;
        passes: boolean;
        suggestedColor?: Common.Color.Legacy;
    };
}
export type ViewInput = {
    state: 'loading';
} | {
    state: 'unavailable';
} | LoadedViewInput;
export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
declare const ContrastDetailsBase: Common.ObjectWrapper.EventMixin<EventTypes, typeof UI.Widget.Widget>;
export declare class ContrastDetails extends ContrastDetailsBase {
    #private;
    constructor(target?: HTMLElement, view?: View);
    wasShown(): void;
    willHide(): void;
    performUpdate(): void;
    get contrastInfo(): ContrastInfo | undefined;
    set contrastInfo(val: ContrastInfo);
    collapse(): void;
    expanded(): boolean;
    startPickingColor(): void;
    stopPickingColor(): void;
}
export declare const enum Events {
    BACKGROUND_COLOR_PICKER_WILL_BE_TOGGLED = "background-color-picker-will-be-toggled",
    MAIN_COLOR_PICKER_TOGGLED = "main-color-picker-toggled",
    COLOR_SUGGESTED = "color-suggested",
    EXPANSION_CHANGED = "expansion-changed"
}
export interface EventTypes {
    [Events.BACKGROUND_COLOR_PICKER_WILL_BE_TOGGLED]: boolean;
    [Events.MAIN_COLOR_PICKER_TOGGLED]: boolean;
    [Events.EXPANSION_CHANGED]: boolean;
    [Events.COLOR_SUGGESTED]: Common.Color.Legacy;
}
export {};
