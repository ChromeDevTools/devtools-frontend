import * as Common from '../../../../core/common/common.js';
import * as UI from '../../legacy.js';
export declare class SwatchPopoverHelper extends Common.ObjectWrapper.ObjectWrapper<EventTypes> {
    private readonly popover;
    private readonly hideProxy;
    private readonly boundOnKeyDown;
    private readonly boundFocusOut;
    private readonly boundOnAnchorMouseDown;
    private isHidden;
    private anchorElement;
    private view?;
    private hiddenCallback?;
    private focusRestorer?;
    constructor();
    private onFocusOut;
    /**
     * Stops `mousedown` on the anchor from moving focus out of the popover.
     * Without this, `onFocusOut` hides the popover before `click` runs, so the
     * `click` handler reopens it instead of closing it.
     *
     * Must be registered in the capture phase (`true`) because anchor internals
     * such as `ColorSwatch` stop `mousedown` propagation.
     */
    private onAnchorMouseDown;
    setAnchorElement(anchorElement: Element): void;
    isShowing(view?: UI.Widget.Widget): boolean;
    show(view: UI.Widget.Widget, anchorElement: Element, hiddenCallback?: ((arg0: boolean) => void)): void;
    reposition(): void;
    hide(commitEdit?: boolean): void;
    private onKeyDown;
}
export declare const enum Events {
    WILL_SHOW_POPOVER = "WillShowPopover"
}
export interface EventTypes {
    [Events.WILL_SHOW_POPOVER]: void;
}
