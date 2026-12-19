import * as Common from '../../core/common/common.js';
import * as Geometry from '../geometry/geometry.js';
import { ToolbarButton } from './Toolbar.js';
import { type AnyWidget, Widget, WidgetElement } from './Widget.js';
declare const SplitWidgetBase: Common.ObjectWrapper.EventMixin<EventTypes, typeof Widget>;
export declare class SplitWidget extends SplitWidgetBase {
    #private;
    private setting;
    constructor(isVertical: boolean, secondIsSidebar: boolean, settingName?: string, defaultSidebarWidth?: number, defaultSidebarHeight?: number, constraintsInDip?: boolean, element?: HTMLElement);
    isVertical(): boolean;
    setVertical(isVertical: boolean): void;
    setAutoAdjustOrientation(autoAdjustOrientation: boolean): void;
    setMainWidget(widget: AnyWidget): void;
    setSidebarWidget(widget: AnyWidget): void;
    mainWidget(): AnyWidget | null;
    sidebarWidget(): AnyWidget | null;
    childWasDetached(widget: Widget): void;
    isSidebarSecond(): boolean;
    enableShowModeSaving(): void;
    showMode(): ShowMode;
    sidebarIsShowing(): boolean;
    setSecondIsSidebar(secondIsSidebar: boolean): void;
    resizerElement(): Element;
    hideMain(animate?: boolean): void;
    hideSidebar(animate?: boolean): void;
    setSidebarMinimized(minimized: boolean): void;
    isSidebarMinimized(): boolean;
    protected showFinishedForTest(): void;
    showBoth(animate?: boolean): void;
    setResizable(resizable: boolean): void;
    forceSetSidebarWidth(width: number): void;
    isResizable(): boolean;
    setSidebarSize(size: number): void;
    sidebarSize(): number;
    totalSize(): number;
    wasShown(): void;
    willHide(): void;
    onResize(): void;
    onLayout(): void;
    calculateConstraints(): Geometry.Constraints;
    hideDefaultResizer(noSplitter?: boolean): void;
    installResizer(resizerElement: Element): void;
    uninstallResizer(resizerElement: Element): void;
    toggleResizer(resizer: Element, on: boolean): void;
    setCustomResizers(elements: Element[] | null, noSplitter?: boolean): void;
    onZoomChanged(): void;
    createShowHideSidebarButton(showTitle: Common.UIString.LocalizedString, hideTitle: Common.UIString.LocalizedString, shownString: Common.UIString.LocalizedString, hiddenString: Common.UIString.LocalizedString, jslogContext?: string): ToolbarButton;
    /**
     * @returns true if this call makes the sidebar visible, and false otherwise.
     */
    toggleSidebar(): boolean;
}
export type ShowAttribute = 'main' | 'sidebar' | 'both';
/**
 * `<devtools-split-view>` hosts a `SplitWidget`.
 *
 * `direction`, `sidebar-position`, `show`, `resizer`, and `no-splitter` can
 * change at any time. `resizer` accepts space-separated element IDs of custom
 * resizer handles (resolving `<devtools-tabbed-pane>` to its header element)
 * and disables the built-in resizer; `no-splitter` also hides the default
 * splitter border. `name`, `sidebar-initial-size`, `sidebar-initial-width`,
 * `sidebar-initial-height`, and `constraints-in-dip` are only read when
 * the widget is created.
 */
export declare class SplitWidgetElement extends WidgetElement<SplitWidget> {
    #private;
    static readonly observedAttributes: string[];
    constructor();
    controlsChildWidget(child: HTMLElement): boolean;
    connectedCallback(): void;
    disconnectedCallback(): void;
    attributeChangedCallback(name: string, _oldValue: string | null, newValue: string | null): void;
}
declare global {
    interface HTMLElementTagNameMap {
        'devtools-split-view': SplitWidgetElement;
    }
}
export declare const enum ShowMode {
    BOTH = "Both",
    ONLY_MAIN = "OnlyMain",
    ONLY_SIDEBAR = "OnlySidebar"
}
export declare const enum Events {
    SIDEBAR_SIZE_CHANGED = "SidebarSizeChanged",
    SHOW_MODE_CHANGED = "ShowModeChanged"
}
export interface EventTypes {
    [Events.SIDEBAR_SIZE_CHANGED]: number;
    [Events.SHOW_MODE_CHANGED]: string;
}
export interface SettingForOrientation {
    showMode: ShowMode;
    size: number;
}
export {};
