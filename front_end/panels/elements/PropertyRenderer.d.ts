import * as Common from '../../core/common/common.js';
import type * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as CodeMirror from '../../third_party/codemirror.next/codemirror.next.js';
import type * as InlineEditor from '../../ui/legacy/components/inline_editor/inline_editor.js';
import * as UI from '../../ui/legacy/legacy.js';
import { type LitTemplate } from '../../ui/lit/lit.js';
export declare function precedingSpace(node: CodeMirror.SyntaxNode, ast: SDK.CSSPropertyParser.SyntaxTree, matchedResult?: SDK.CSSPropertyParser.BottomUpTreeMatching): string;
export type RendererBase<MatchT extends SDK.CSSPropertyParser.Match> = abstract new () => MatchRenderer<MatchT>;
export interface MatchRenderer<MatchT extends SDK.CSSPropertyParser.Match> {
    readonly matchType: Platform.Constructor.Constructor<MatchT>;
    render(match: MatchT, context: RenderingContext): LitTemplate;
}
export declare function rendererBase<MatchT extends SDK.CSSPropertyParser.Match>(matchT: Platform.Constructor.Constructor<MatchT>): RendererBase<MatchT>;
/**
 * This class implements highlighting for rendered nodes in value traces. On hover, all nodes belonging to the same
 * Match (using object identity) are highlighted.
 **/
export declare class Highlighting {
    #private;
    static readonly REGISTRY_NAME = "css-value-tracing";
    readonly onEnter: (e: Event) => void;
    readonly onExit: (e: Event) => void;
    constructor();
    registerMatchElement(match: SDK.CSSPropertyParser.Match, element: HTMLElement): void;
    addMatch(match: SDK.CSSPropertyParser.Match, nodes: Node[]): void;
}
/**
 * This class is used to guide value tracing when passed to the Renderer. Tracing has two phases. First, substitutions
 * such as var() are applied step by step. In each step, all vars in the value are replaced by their definition until no
 * vars remain. In the second phase, we evaluate other functions such as calc() or min() or color-mix(). Which CSS
 * function types are actually substituted or evaluated is not relevant here, rather it is decided by an individual
 * MatchRenderer.
 *
 * Callers don't need to keep track of the tracing depth (i.e., the number of substitution/evaluation steps).
 * TracingContext is stateful and keeps track of the depth, so callers can progressively produce steps by calling
 * TracingContext#nextSubstitution or TracingContext#nextEvaluation. Calling Renderer with the tracing context will then
 * produce the next step of tracing. The tracing depth is passed to the individual MatchRenderers by way of
 * TracingContext#substitution or TracingContext#applyEvaluation/TracingContext#evaluation (see function-level comments
 * about how these two play together), which MatchRenderers call to request a fresh TracingContext for the next level of
 * substitution/evaluation.
 **/
export declare class TracingContext {
    #private;
    readonly expandPercentagesInShorthands: boolean;
    constructor(highlighting: Highlighting, expandPercentagesInShorthands: boolean, initialLonghandOffset?: number, matchedResult?: SDK.CSSPropertyParser.BottomUpTreeMatching);
    enableAutofocusOnFirstMatch(): void;
    beginMatch(): void;
    endMatch(hasOutput: boolean): {
        substituted: boolean;
        autofocus: boolean;
    };
    get highlighting(): Highlighting;
    get root(): {
        match: SDK.CSSPropertyParser.Match;
        context: RenderingContext;
    } | null;
    get propertyName(): string | null;
    get longhandOffset(): number;
    renderingContext(context: RenderingContext): RenderingContext;
    nextSubstitution(): boolean;
    nextEvaluation(): boolean;
    evaluation(args: unknown[], root?: {
        match: SDK.CSSPropertyParser.Match;
        context: RenderingContext;
    } | null): TracingContext[] | null;
    applyEvaluation(children: TracingContext[], evaluation: () => {
        template: LitTemplate;
        asyncEvalCallback?: () => Promise<LitTemplate | null>;
    }): LitTemplate | null;
    substitution(root?: {
        match: SDK.CSSPropertyParser.Match;
        context: RenderingContext;
    } | null): TracingContext | null;
    cachedParsedValue(declaration: SDK.CSSProperty.CSSProperty | SDK.CSSMatchedStyles.CSSRegisteredProperty, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, computedStyles: Map<string, string>): SDK.CSSPropertyParser.BottomUpTreeMatching | null;
    runAsyncEvaluations(): Promise<boolean>;
}
/**
 * Callbacks passed by a parent renderer to `Renderer.render` to observe values reported by its direct children.
 * Callbacks are not forwarded automatically into nested `Renderer.render` calls.
 */
export interface RenderingCallbacks {
    /**
     * Called by a child color renderer during initial render and whenever the color changes. Receives a CSS color
     * string when the child does not resolve to a `Common.Color.Color` (for example, `color-mix()`), or `null` when
     * the color is not yet resolved during initial render (for example, `light-dark()`). `origin` identifies the
     * child match reporting the color.
     */
    onColor?: (color: Common.Color.Color | string | null, origin: SDK.CSSPropertyParser.Match) => void;
    /**
     * Called by a child angle renderer whenever the angle changes.
     */
    onAngle?: (angle: InlineEditor.CSSAngleUtils.Angle) => void;
}
/**
 * Tracks the changes that renderers make to the text of the value of a declaration, e.g. because the user picked a
 * color, and puts the text of the value together from them. It wraps a `ComputedText` over the authored text of the
 * declaration, in which a change takes the place of the match that it replaces.
 **/
export declare class ValueUpdateTracking {
    #private;
    constructor(ast: SDK.CSSPropertyParser.SyntaxTree);
    recordEdit(match: SDK.CSSPropertyParser.Match, value: string | (() => string)): void;
    valueText(): string;
    getEdit(match: SDK.CSSPropertyParser.Match): string | undefined;
    textRange(from: CodeMirror.SyntaxNode | undefined, to: CodeMirror.SyntaxNode | undefined): string;
}
export declare class ValueEditEvent extends CustomEvent<string> {
    static readonly eventName = "valueedit";
    constructor(value: string);
}
export interface ViewInput {
    editedValue: string | null;
    onValueEdit: (value: string) => void;
}
export type View = (input: ViewInput, output: undefined, target: HTMLElement | DocumentFragment) => void;
export declare const DEFAULT_VIEW: View;
/**
 * Hosts a value part that can be edited through an inline swatch or icon.
 *
 * The swatch or icon goes into the `icon` slot, and the initial rendered AST nodes go into the default slot. When the
 * swatch or icon dispatches a `ValueEditEvent`, the default slot is replaced with the new text while the `icon` slot
 * stays in place.
 **/
export declare class EditableContent extends UI.Widget.Widget<DocumentFragment> {
    #private;
    constructor(element?: HTMLElement, view?: View);
    performUpdate(): void;
}
export interface CSSPropertyValueViewInput {
    property: SDK.CSSProperty.CSSProperty | {
        name: string;
        value: string;
    };
    matchedResult: SDK.CSSPropertyParser.BottomUpTreeMatching | null;
    renderers: Array<MatchRenderer<SDK.CSSPropertyParser.Match>>;
    tracing?: TracingContext;
    signal?: AbortSignal;
    edits?: ValueUpdateTracking;
}
export type CSSPropertyValueView = (input: CSSPropertyValueViewInput, output: undefined, target: HTMLElement) => void;
export declare const DEFAULT_CSS_PROPERTY_VALUE_VIEW: CSSPropertyValueView;
/**
 * Renders the value of a CSS property. The view runs the renderers, see `Renderer.renderValueNodes`.
 *
 * The renderers create the controls of the value, e.g. swatches, and the controls hold UI state, such as the color
 * that the user picked. The value is rendered again only when one of the inputs changes.
 **/
export declare class CSSPropertyValueWidget extends UI.Widget.Widget {
    #private;
    constructor(element?: HTMLElement, view?: CSSPropertyValueView);
    get property(): SDK.CSSProperty.CSSProperty | {
        name: string;
        value: string;
    } | undefined;
    set property(property: SDK.CSSProperty.CSSProperty | {
        name: string;
        value: string;
    } | undefined);
    get matchedResult(): SDK.CSSPropertyParser.BottomUpTreeMatching | null;
    set matchedResult(matchedResult: SDK.CSSPropertyParser.BottomUpTreeMatching | null);
    get renderers(): Array<MatchRenderer<SDK.CSSPropertyParser.Match>>;
    set renderers(renderers: Array<MatchRenderer<SDK.CSSPropertyParser.Match>>);
    get tracing(): TracingContext | undefined;
    set tracing(tracing: TracingContext | undefined);
    get signal(): AbortSignal | undefined;
    set signal(signal: AbortSignal | undefined);
    get edits(): ValueUpdateTracking | undefined;
    set edits(edits: ValueUpdateTracking | undefined);
    wasShown(): void;
    performUpdate(): void;
}
export declare class RenderingContext {
    readonly ast: SDK.CSSPropertyParser.SyntaxTree;
    readonly property: SDK.CSSProperty.CSSProperty | null;
    readonly renderers: Map<Platform.Constructor.Constructor<SDK.CSSPropertyParser.Match>, MatchRenderer<SDK.CSSPropertyParser.Match>>;
    readonly matchedResult: SDK.CSSPropertyParser.BottomUpTreeMatching;
    readonly options: {
        readonly?: boolean;
    };
    readonly tracing?: TracingContext | undefined;
    readonly signal?: AbortSignal | undefined;
    readonly edits?: ValueUpdateTracking | undefined;
    readonly callbacks: RenderingCallbacks;
    constructor(ast: SDK.CSSPropertyParser.SyntaxTree, property: SDK.CSSProperty.CSSProperty | null, renderers: Map<Platform.Constructor.Constructor<SDK.CSSPropertyParser.Match>, MatchRenderer<SDK.CSSPropertyParser.Match>>, matchedResult: SDK.CSSPropertyParser.BottomUpTreeMatching, options?: {
        readonly?: boolean;
    }, tracing?: TracingContext | undefined, signal?: AbortSignal | undefined, edits?: ValueUpdateTracking | undefined, callbacks?: RenderingCallbacks);
    recordEdit(match: SDK.CSSPropertyParser.Match, value: string | (() => string)): void;
    getComputedLonghandName(node: CodeMirror.SyntaxNode): string | null;
    findParent<MatchT extends SDK.CSSPropertyParser.Match>(node: CodeMirror.SyntaxNode | null, matchType: Platform.Constructor.Constructor<MatchT>): MatchT | null;
}
export declare class Renderer extends SDK.CSSPropertyParser.TreeWalker {
    #private;
    constructor(ast: SDK.CSSPropertyParser.SyntaxTree, property: SDK.CSSProperty.CSSProperty | null, renderers: Map<Platform.Constructor.Constructor<SDK.CSSPropertyParser.Match>, MatchRenderer<SDK.CSSPropertyParser.Match>>, matchedResult: SDK.CSSPropertyParser.BottomUpTreeMatching, options: {
        readonly?: boolean;
    }, tracing: TracingContext | undefined, signal: AbortSignal | undefined, edits: ValueUpdateTracking | undefined, callbacks: RenderingCallbacks | undefined);
    static render(nodeOrNodes: CodeMirror.SyntaxNode | CodeMirror.SyntaxNode[], context: RenderingContext, callbacks?: RenderingCallbacks): LitTemplate;
    renderedMatchForTest(_nodes: LitTemplate, _match: SDK.CSSPropertyParser.Match): void;
    protected enter({ node }: SDK.CSSPropertyParser.SyntaxNodeRef): boolean;
    static renderNameElement(name: string): HTMLElement;
    static nameTemplate(name: string): LitTemplate;
    static renderValueElement(property: SDK.CSSProperty.CSSProperty | {
        name: string;
        value: string;
    }, matchedResult: SDK.CSSPropertyParser.BottomUpTreeMatching | null, renderers: Array<MatchRenderer<SDK.CSSPropertyParser.Match>>, tracing?: TracingContext, signal?: AbortSignal, edits?: ValueUpdateTracking): HTMLElement;
    static valueTemplate(property: SDK.CSSProperty.CSSProperty | {
        name: string;
        value: string;
    }, matchedResult: SDK.CSSPropertyParser.BottomUpTreeMatching | null, renderers: Array<MatchRenderer<SDK.CSSPropertyParser.Match>>, tracing?: TracingContext, signal?: AbortSignal, edits?: ValueUpdateTracking): LitTemplate;
    static renderValueNodes(property: SDK.CSSProperty.CSSProperty | {
        name: string;
        value: string;
    }, matchedResult: SDK.CSSPropertyParser.BottomUpTreeMatching | null, renderers: Array<MatchRenderer<SDK.CSSPropertyParser.Match>>, tracing?: TracingContext, signal?: AbortSignal, edits?: ValueUpdateTracking, callbacks?: RenderingCallbacks): LitTemplate;
}
declare const URLRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.URLMatch>;
export declare class URLRenderer extends URLRendererBase {
    #private;
    constructor(rule: SDK.CSSRule.CSSRule | null, node: SDK.DOMModel.DOMNode | null);
    render(match: SDK.CSSPropertyParserMatchers.URLMatch): LitTemplate;
}
declare const StringRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.StringMatch>;
export declare class StringRenderer extends StringRendererBase {
    render(match: SDK.CSSPropertyParserMatchers.StringMatch): LitTemplate;
}
declare const BinOpRendererBase: RendererBase<SDK.CSSPropertyParserMatchers.BinOpMatch>;
export declare class BinOpRenderer extends BinOpRendererBase {
    render(match: SDK.CSSPropertyParserMatchers.BinOpMatch, context: RenderingContext): LitTemplate;
}
export {};
