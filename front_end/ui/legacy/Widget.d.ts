import '../dom_extension/dom_extension.js';
import * as Platform from '../../core/platform/platform.js';
import type * as Root from '../../core/root/root.js';
import type * as Foundation from '../../foundation/foundation.js';
import * as Lit from '../../ui/lit/lit.js';
import * as Geometry from '../geometry/geometry.js';
type InjectReturn<T> = T extends {
    INJECT: infer I;
} ? I : T extends {
    constructor: {
        INJECT: infer I;
    };
} ? I : [];
type MapConstructors<T> = {
    [K in keyof T]: T[K] extends Root.DevToolsContext.ConstructorT<infer Instance> ? Instance : T[K] extends new (...args: any[]) => infer Instance ? Instance : never;
};
export type WidgetDependencies<T> = MapConstructors<InjectReturn<T>>;
export declare function lookupUniverseForElement(element: HTMLElement): Foundation.Universe.Universe | undefined;
export type AnyWidget = Widget<HTMLElement | DocumentFragment>;
export type WidgetConstructor<WidgetT extends AnyWidget> = new (element: HTMLElement, ...args: any[]) => WidgetT;
export type WidgetProducer<WidgetT extends AnyWidget> = (element: HTMLElement, universe?: Foundation.Universe.Universe) => WidgetT;
export type WidgetFactory<WidgetT extends AnyWidget> = WidgetConstructor<WidgetT> | WidgetProducer<WidgetT>;
export type InferWidgetTFromFactory<F> = F extends WidgetFactory<infer WidgetT> ? WidgetT : never;
export declare class WidgetConfig<WidgetT extends AnyWidget> {
    readonly widgetClass: WidgetFactory<WidgetT>;
    readonly widgetParams?: Partial<WidgetT> | undefined;
    constructor(widgetClass: WidgetFactory<WidgetT>, widgetParams?: Partial<WidgetT> | undefined);
}
export declare function widgetConfig<F extends WidgetFactory<AnyWidget>, ParamKeys extends keyof InferWidgetTFromFactory<F>>(widgetClass: F, widgetParams?: Pick<InferWidgetTFromFactory<F>, ParamKeys> & Partial<InferWidgetTFromFactory<F>>): WidgetConfig<any>;
export declare const widgetConfigs: WeakMap<HTMLElement, WidgetConfig<any>>;
export declare function registerWidgetConfig<WidgetT extends AnyWidget>(element: HTMLElement, config: WidgetConfig<WidgetT>): void;
export declare function instantiateWidget<WidgetT extends AnyWidget>(element: HTMLElement, widgetConfig: WidgetConfig<WidgetT>): WidgetT;
export declare class WidgetElement<WidgetT extends AnyWidget> extends HTMLElement {
    #private;
    onDisconnect?: () => void;
    onConnect?: () => void;
    getWidget(): WidgetT | undefined;
    controlsChildWidget(_child: HTMLElement): boolean;
    resizerElement(): Element;
    connectedCallback(): void;
    disconnectedCallback(): void;
    appendChild<T extends Node>(child: T): T;
    insertBefore<T extends Node>(child: T, referenceChild: Node): T;
    removeChild<T extends Node>(child: T): T;
    removeChildren(): void;
    cloneNode(deep: boolean): Node;
    focus(): void;
}
declare global {
    interface HTMLElementTagNameMap {
        'devtools-widget': WidgetElement<AnyWidget>;
    }
}
export declare class WidgetDirective extends Lit.Directive.Directive {
    #private;
    constructor(partInfo: Lit.Directive.PartInfo);
    update(part: Lit.Directive.Part, [widgetClass, widgetParams]: Parameters<this['render']>): unknown;
    render<F extends WidgetFactory<AnyWidget>, ParamKeys extends keyof InferWidgetTFromFactory<F>>(widgetClass: F, widgetParams?: Pick<InferWidgetTFromFactory<F>, ParamKeys> & Partial<InferWidgetTFromFactory<F>>): unknown;
}
export declare const widget: <F extends WidgetFactory<AnyWidget>, ParamKeys extends keyof InferWidgetTFromFactory<F>>(widgetClass: F, widgetParams?: Pick<InferWidgetTFromFactory<F>, ParamKeys> & Partial<InferWidgetTFromFactory<F>>) => Lit.Directive.DirectiveResult<typeof WidgetDirective>;
export declare function widgetRef<T extends AnyWidget, Args extends unknown[]>(type: Platform.Constructor.Constructor<T, Args>, callback: (_: T) => void): ReturnType<typeof Lit.Directives.ref>;
/**
 * Additional options passed to the `Widget` constructor to configure the
 * behavior of the resulting instance.
 */
export type WidgetOptions<ContentTypeT extends HTMLElement | DocumentFragment = HTMLElement> = {
    /**
     * A boolean that, when set to `true`, specifies behavior that mitigates
     * custom element issues around focusability. When a non-focusable part of
     * the shadow DOM is clicked, the first focusable part is given focus, and
     * the shadow host is given any available `:focus` styling.
     *
     * Its default value is `false`.
     *
     * @see https://developer.mozilla.org/en-US/docs/Web/API/Element/attachShadow
     */
    delegatesFocus?: boolean;
} & (ContentTypeT extends HTMLElement ? {
    /**
     * If you pass `true` here, the `contentElement` of the resulting `Widget`
     * will be placed into the shadow DOM of its `element`. If the `element`
     * doesn't already have a `shadowRoot`, a new one will be created.
     *
     * Otherwise, the `contentElement` will be a regular child of the `element`.
     *
     * Its default value is `false`.
     */
    useShadowDom?: boolean;
    /**
     * The Visual Logging configuration to put onto the `element` of the resulting
     * `Widget`.
     */
    jslog?: string;
    /**
     * The additional classes to put onto the `element` of the resulting `Widget`.
     */
    classes?: string[];
} : {
    /**
     * If you pass `'pure'`, the `contentElement` will be the shadow root itself.
     */
    useShadowDom: 'pure';
    jslog?: never;
    classes?: never;
});
export declare class Widget<ContentTypeT extends HTMLElement | DocumentFragment = HTMLElement> {
    #private;
    readonly element: HTMLElement;
    /**
     * Constructs a new `Widget` with the given `options`.
     */
    constructor(...args: ContentTypeT extends DocumentFragment ? [
        options: WidgetOptions<ContentTypeT>
    ] : [options?: WidgetOptions<ContentTypeT>]);
    /**
     * Constructs a new `Widget` with the given `options` and attached to the
     * given `element`.
     */
    constructor(...args: ContentTypeT extends DocumentFragment ? [
        element: HTMLElement | undefined,
        options: WidgetOptions<ContentTypeT>
    ] : [
        element?: HTMLElement,
        options?: WidgetOptions<ContentTypeT>
    ]);
    /**
     * An array of dependency constructors that this widget class expects to receive as an array
     * in the second positional argument to its constructor during `instantiateWidget`:
     * `constructor(element: HTMLElement, deps: WidgetDependencies<typeof MyWidget>)`
     *
     * Override this static field in sub-classes to specify dependency constructors to be retrieved from `Universe`.
     */
    static readonly INJECT: ReadonlyArray<Root.DevToolsContext.ConstructorT<unknown>>;
    /**
     * Returns the {@link Widget} whose element is the given `node`, or `undefined`
     * if the `node` is not an element for a widget.
     *
     * @param node a DOM node.
     * @returns the {@link Widget} that is attached to the `node` or `undefined`.
     */
    static get<WidgetT extends AnyWidget = Widget>(node: Node): WidgetT | undefined;
    static get allUpdatesComplete(): Promise<void>;
    static flushPendingUpdatesForTesting(): Promise<void>;
    static getOrCreateWidget(element: HTMLElement): Widget;
    get contentElement(): ContentTypeT;
    protected set contentElement(contentElement: ContentTypeT);
    dispatchDOMEvent(event: Event): void;
    markAsRoot(): void;
    parentWidget(): Widget | null;
    children(): Widget[];
    childWasDetached(_widget: AnyWidget): void;
    /**
     * Returns whether this widget is currently showing (attached and visible).
     */
    isShowing(): boolean;
    /**
     * Returns whether this widget is currently hidden (not showing).
     */
    isHidden(): boolean;
    shouldHideOnDetach(): boolean;
    setHideOnDetach(): void;
    private inNotification;
    private parentIsShowing;
    protected callOnVisibleChildren(method: (this: AnyWidget) => void): void;
    private processWillShow;
    private processWasShown;
    private processWillHide;
    private processWasHidden;
    /**
     * Registers a mount/visibility-scoped disposable that is automatically disposed
     * when `wasHidden()` or `detach()` runs.
     *
     * Must only be called while the widget is showing (e.g. inside `wasShown()`).
     */
    protected registerMountDisposable<T extends Disposable | null | undefined>(disposable: T): T;
    /**
     * Registers a mount/visibility-scoped cleanup callback that is automatically
     * invoked when `wasHidden()` or `detach()` runs.
     *
     * Must only be called while the widget is showing (e.g. inside `wasShown()`).
     */
    protected registerMountDeferred(onDispose: () => void): void;
    private processOnResize;
    private notify;
    wasShown(): void;
    willHide(): void;
    wasHidden(): void;
    onResize(): void;
    onLayout(): void;
    onDetach(): void;
    ownerViewDisposed(): Promise<void>;
    show(parentElement: Element | DocumentFragment, insertBefore?: Node | null, suppressOrphanWidgetError?: boolean): void;
    private attach;
    showWidget(): void;
    hideWidget(): void;
    detach(overrideHideOnDetach?: boolean): void;
    detachChildWidgets(): void;
    elementsToRestoreScrollPositionsFor(): Element[];
    storeScrollPositions(): void;
    restoreScrollPositions(): void;
    doResize(): void;
    doLayout(): void;
    registerRequiredCSS(...cssFiles: Array<string & {
        _tag: 'CSS-in-JS';
    }>): void;
    printWidgetHierarchy(): void;
    private collectWidgetHierarchy;
    setDefaultFocusedElement(element: Element | null): void;
    setDefaultFocusedChild(child: Widget): void;
    getDefaultFocusedElements(): HTMLElement[];
    getDefaultFocusedElement(): HTMLElement | null;
    focus(): void;
    hasFocus(): boolean;
    calculateConstraints(): Geometry.Constraints;
    constraints(): Geometry.Constraints;
    setMinimumAndPreferredSizes(width: number, height: number, preferredWidth: number, preferredHeight: number): void;
    setMinimumSize(width: number, height: number): void;
    set minimumSize(size: Geometry.Size);
    private hasNonZeroConstraints;
    suspendInvalidations(): void;
    resumeInvalidations(): void;
    invalidateConstraints(): void;
    markAsExternallyManaged(): void;
    /**
     * Override this method in derived classes to perform the actual view update.
     *
     * This is not meant to be called directly, but invoked (indirectly) through
     * the `requestAnimationFrame` and executed with the animation frame. Instead,
     * use the `requestUpdate()` method to schedule an asynchronous update.
     *
     * @returns can either return nothing or a promise; in that latter case, the
     *          update logic will await the resolution of the returned promise
     *          before proceeding.
     */
    performUpdate(): Promise<void> | void;
    performUpdate(signal: AbortSignal): Promise<void> | void;
    addUpdateController(controller: AbortController): void;
    cancelUpdateController(): void;
    /**
     * Schedules an asynchronous update for this widget.
     *
     * The update will be deduplicated and executed with the next animation
     * frame.
     */
    requestUpdate(): void;
    /**
     * The `updateComplete` promise resolves when the widget has finished updating.
     *
     * Use `updateComplete` to wait for an update:
     * ```js
     * await widget.updateComplete;
     * // do stuff
     * ```
     *
     * This method is primarily useful for unit tests, to wait for widgets to build
     * their DOM. For example:
     * ```js
     * // Set up the test widget, and wait for the initial update cycle to complete.
     * const widget = new SomeWidget(someData);
     * widget.requestUpdate();
     * await widget.updateComplete;
     *
     * // Assert state of the widget.
     * assert.isTrue(widget.someDataLoaded);
     * ```
     *
     * @returns a promise that resolves when the widget has finished updating.
     */
    get updateComplete(): Promise<void>;
}
export declare class VBox<ContentTypeT extends HTMLElement | DocumentFragment = HTMLElement> extends Widget<ContentTypeT> {
    /**
     * Constructs a new `VBox` with the given `options`.
     *
     * @param options optional settings to configure the behavior.
     */
    constructor(options?: WidgetOptions<ContentTypeT>);
    /**
     * Constructs a new `VBox` with the given `options` and attached to the
     * given `element`.
     *
     * If `element` is `undefined`, a new `<div>` element will be created instead
     * and the widget will be attached to that.
     *
     * @param element an (optional) `HTMLElement` to attach the `VBox` to.
     * @param options optional settings to configure the behavior.
     */
    constructor(element?: HTMLElement, options?: WidgetOptions<ContentTypeT>);
    calculateConstraints(): Geometry.Constraints;
}
export declare class HBox<ContentTypeT extends HTMLElement | DocumentFragment = HTMLElement> extends Widget<ContentTypeT> {
    /**
     * Constructs a new `HBox` with the given `options`.
     *
     * @param options optional settings to configure the behavior.
     */
    constructor(options?: WidgetOptions<ContentTypeT>);
    /**
     * Constructs a new `HBox` with the given `options` and attached to the
     * given `element`.
     *
     * If `element` is `undefined`, a new `<div>` element will be created instead
     * and the widget will be attached to that.
     *
     * @param element an (optional) `HTMLElement` to attach the `HBox` to.
     * @param options optional settings to configure the behavior.
     */
    constructor(element?: HTMLElement, options?: WidgetOptions<ContentTypeT>);
    calculateConstraints(): Geometry.Constraints;
}
export declare class VBoxWithResizeCallback extends VBox {
    private readonly resizeCallback;
    constructor(resizeCallback: () => void);
    onResize(): void;
}
export declare class WidgetFocusRestorer {
    private widget;
    private previous;
    constructor(widget: AnyWidget);
    restore(): void;
}
export interface WrapperWidgetParams {
    widget: AnyWidget | null;
}
export declare class WrapperWidget extends Widget {
    #private;
    constructor(element: HTMLElement, _deps: never[], params?: WrapperWidgetParams);
    set widget(widget: AnyWidget | null);
    calculateConstraints(): Geometry.Constraints;
    focus(): void;
}
export {};
