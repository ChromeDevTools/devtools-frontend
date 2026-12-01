// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-lit-render-outside-of-view */
import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import { AsyncDirective, Directives, html, nothing, render } from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import { ImagePreviewPopover } from './ImagePreviewPopover.js';
import { unescapeCssString } from './StylesSidebarPane.js';
const UIStrings = {
    /**
     * @description Text that is announced by the screen reader when the user focuses on an input field for entering the name of a CSS property in the Styles tab of the Elements panel.
     * @example {margin} PH1
     */
    cssPropertyName: '`CSS` property name: {PH1}',
    /**
     * @description Text that is announced by the screen reader when the user focuses on an input field for entering the value of a CSS property in the Styles tab of the Elements panel.
     * @example {10px} PH1
     */
    cssPropertyValue: '`CSS` property value: {PH1}',
};
const str_ = i18n.i18n.registerUIStrings('panels/elements/PropertyRenderer.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const { widget } = UI.Widget;
export function precedingSpace(node, ast, matchedResult) {
    let cur = node;
    while (cur && !cur.prevSibling) {
        cur = cur.parent;
    }
    const prev = cur?.prevSibling;
    if (!prev) {
        return '';
    }
    const space = ast.rule.substring(prev.to, node.from);
    if (space || !matchedResult) {
        return space;
    }
    return SDK.CSSPropertyParser.requiresSpace(matchedResult.getComputedText(prev), matchedResult.getComputedText(node)) ?
        ' ' :
        '';
}
// A mixin to automatically expose the match type on specific renrerers
export function rendererBase(matchT) {
    class RendererBaseClass {
        matchType = matchT;
        render(_match, _context) {
            return nothing;
        }
    }
    return RendererBaseClass;
}
/**
 * This class implements highlighting for rendered nodes in value traces. On hover, all nodes belonging to the same
 * Match (using object identity) are highlighted.
 **/
export class Highlighting {
    static REGISTRY_NAME = 'css-value-tracing';
    // This holds a stack of active ranges, the top-stack is the currently highlighted set. mouseenter and mouseleave
    // push and pop range sets, respectively.
    #activeHighlights = [];
    // We hold a bidirectional mapping between nodes and matches. A node can belong to multiple matches when matches are
    // nested (via function arguments for instance).
    #nodesForMatches = new Map();
    #matchesForNodes = new Map();
    #registry;
    onEnter;
    onExit;
    constructor() {
        const registry = CSS.highlights.get(Highlighting.REGISTRY_NAME);
        this.#registry = registry ?? new Highlight();
        if (!registry) {
            CSS.highlights.set(Highlighting.REGISTRY_NAME, this.#registry);
        }
        this.onExit = this.#onExit.bind(this);
        this.onEnter = this.#onEnter.bind(this);
    }
    registerMatchElement(match, element) {
        const existingMatches = this.#matchesForNodes.get(element);
        if (existingMatches?.includes(match)) {
            return;
        }
        const ranges = this.#nodesForMatches.get(match);
        if (ranges) {
            ranges.push([element]);
        }
        else {
            this.#nodesForMatches.set(match, [[element]]);
        }
        if (existingMatches) {
            existingMatches.push(match);
        }
        else {
            this.#matchesForNodes.set(element, [match]);
        }
    }
    addMatch(match, nodes) {
        if (nodes.length > 0) {
            const ranges = this.#nodesForMatches.get(match);
            if (ranges) {
                ranges.push(nodes);
            }
            else {
                this.#nodesForMatches.set(match, [nodes]);
            }
        }
        for (const node of nodes) {
            const matches = this.#matchesForNodes.get(node);
            if (matches) {
                matches.push(match);
            }
            else {
                this.#matchesForNodes.set(node, [match]);
            }
            if (node instanceof HTMLElement) {
                node.onmouseenter = this.onEnter;
                node.onmouseleave = this.onExit;
                node.onfocus = this.onEnter;
                node.onblur = this.onExit;
                node.tabIndex = 0;
            }
        }
    }
    *#nodeRangesHitByMouseEvent(e) {
        let hitTabbableMatch = false;
        for (const node of e.composedPath()) {
            const matches = this.#matchesForNodes.get(node);
            if (!matches) {
                continue;
            }
            const isTabbable = node instanceof HTMLElement && node.hasAttribute('tabindex');
            if (hitTabbableMatch && isTabbable) {
                break;
            }
            for (const match of matches) {
                yield* this.#nodesForMatches.get(match) ?? [];
            }
            if (isTabbable) {
                hitTabbableMatch = true;
            }
        }
    }
    #onEnter(e) {
        this.#registry.clear();
        this.#activeHighlights.push([]);
        for (const nodeRange of this.#nodeRangesHitByMouseEvent(e)) {
            const range = new Range();
            const begin = nodeRange[0];
            const end = nodeRange[nodeRange.length - 1];
            if (begin.parentNode && end.parentNode) {
                range.setStartBefore(begin);
                range.setEndAfter(end);
                this.#activeHighlights[this.#activeHighlights.length - 1].push(range);
                this.#registry.add(range);
            }
        }
    }
    #onExit() {
        this.#registry.clear();
        this.#activeHighlights.pop();
        if (this.#activeHighlights.length > 0) {
            this.#activeHighlights[this.#activeHighlights.length - 1].forEach(range => this.#registry.add(range));
        }
    }
}
function highlight(highlighting, match, template, tabbable = true, autofocus = false) {
    if (!highlighting) {
        return template;
    }
    const register = Directives.ref(element => {
        if (element instanceof HTMLElement) {
            highlighting.registerMatchElement(match, element);
        }
    });
    if (!tabbable) {
        return html `<span ${register}>${template}</span>`;
    }
    return html `<span
      tabindex="0"
      ?autofocus=${autofocus}
      @mouseenter=${highlighting.onEnter}
      @mouseleave=${highlighting.onExit}
      @focus=${highlighting.onEnter}
      @blur=${highlighting.onExit}
      ${register}>${template}</span>`;
}
class LazyEvaluationBlackboard {
    #result;
    callback;
    #asyncEvalCallback;
    constructor(asyncEvalCallback) {
        this.#asyncEvalCallback = asyncEvalCallback;
    }
    get result() {
        return this.#result;
    }
    set result(val) {
        if (this.#result === val) {
            return;
        }
        this.#result = val;
        this.callback?.(val);
    }
    asyncEvalCallback = async () => {
        const result = await this.#asyncEvalCallback();
        if (result) {
            this.result = result;
        }
        return Boolean(result);
    };
}
class LazyEvaluationDirective extends AsyncDirective.AsyncDirective {
    render(placeholder, blackboard) {
        blackboard.callback = result => {
            if (this.isConnected) {
                this.setValue(result);
            }
        };
        return blackboard.result ?? placeholder;
    }
}
const lazyEvaluation = AsyncDirective.directive(LazyEvaluationDirective);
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
export class TracingContext {
    #substitutionDepth = 0;
    #hasMoreSubstitutions;
    #parent = null;
    #evaluationCount = 0;
    #appliedEvaluations = 0;
    #hasMoreEvaluations = true;
    #longhandOffset;
    #highlighting;
    #parsedValueCache = new Map();
    #root = null;
    #propertyName;
    #asyncEvalCallbacks = [];
    #autofocusNextMatch = false;
    #matchStack = [];
    expandPercentagesInShorthands;
    constructor(highlighting, expandPercentagesInShorthands, initialLonghandOffset = 0, matchedResult) {
        this.#highlighting = highlighting;
        this.#hasMoreSubstitutions = matchedResult?.hasMatches(SDK.CSSPropertyParserMatchers.VariableMatch, SDK.CSSPropertyParserMatchers.BaseVariableMatch, SDK.CSSPropertyParserMatchers.AttributeMatch, SDK.CSSPropertyParserMatchers.EnvFunctionMatch) ??
            false;
        this.#propertyName = matchedResult?.ast.propertyName ?? null;
        this.#longhandOffset = initialLonghandOffset;
        this.expandPercentagesInShorthands = expandPercentagesInShorthands;
    }
    #rootTracing() {
        return this.#parent ? this.#parent.#rootTracing() : this;
    }
    enableAutofocusOnFirstMatch() {
        this.#rootTracing().#autofocusNextMatch = true;
    }
    beginMatch() {
        const root = this.#rootTracing();
        const parentFrame = root.#matchStack.at(-1);
        let autofocus = false;
        if (parentFrame?.substituted && parentFrame.autofocus && !parentFrame.hasChildMatch) {
            autofocus = true;
            parentFrame.autofocus = false;
        }
        else if (root.#autofocusNextMatch) {
            autofocus = true;
            root.#autofocusNextMatch = false;
        }
        if (parentFrame) {
            parentFrame.hasChildMatch = true;
        }
        root.#matchStack.push({ autofocus, hasChildMatch: false, substituted: false });
    }
    endMatch(hasOutput) {
        const root = this.#rootTracing();
        const frame = root.#matchStack.pop();
        if (!frame) {
            return { substituted: false, autofocus: false };
        }
        const substituted = frame.substituted && frame.hasChildMatch;
        if (!hasOutput && frame.autofocus) {
            root.#autofocusNextMatch = true;
        }
        return { substituted, autofocus: hasOutput && !substituted && frame.autofocus };
    }
    get highlighting() {
        return this.#highlighting;
    }
    get root() {
        return this.#root;
    }
    get propertyName() {
        return this.#propertyName;
    }
    get longhandOffset() {
        return this.#longhandOffset;
    }
    renderingContext(context) {
        return new RenderingContext(context.ast, context.property, context.renderers, context.matchedResult, context.options, this);
    }
    nextSubstitution() {
        if (!this.#hasMoreSubstitutions) {
            return false;
        }
        this.#substitutionDepth++;
        this.#hasMoreSubstitutions = false;
        this.#asyncEvalCallbacks = [];
        return true;
    }
    nextEvaluation() {
        if (this.#hasMoreSubstitutions) {
            throw new Error('Need to apply substitutions first');
        }
        if (!this.#hasMoreEvaluations) {
            return false;
        }
        this.#appliedEvaluations = 0;
        this.#hasMoreEvaluations = false;
        this.#evaluationCount++;
        this.#asyncEvalCallbacks = [];
        return true;
    }
    #setHasMoreEvaluations(value) {
        if (this.#parent) {
            this.#parent.#setHasMoreEvaluations(value);
        }
        this.#hasMoreEvaluations = value;
    }
    // Evaluations are applied bottom up, i.e., innermost sub-expressions are evaluated first before evaluating any
    // function call. This function produces TracingContexts for each of the arguments of the function call which should
    // be passed to the Renderer calls for the respective subtrees.
    evaluation(args, root = null) {
        const childContexts = args.map(() => {
            const child = new TracingContext(this.#highlighting, this.expandPercentagesInShorthands);
            child.#parent = this;
            child.#substitutionDepth = this.#substitutionDepth;
            child.#evaluationCount = this.#evaluationCount;
            child.#hasMoreSubstitutions = this.#hasMoreSubstitutions;
            child.#parsedValueCache = this.#parsedValueCache;
            child.#root = root;
            child.#propertyName = this.propertyName;
            return child;
        });
        return childContexts;
    }
    #setAppliedEvaluations(value) {
        if (this.#parent) {
            this.#parent.#setAppliedEvaluations(value);
        }
        this.#appliedEvaluations = Math.max(this.#appliedEvaluations, value);
    }
    // After rendering the arguments of a function call, the TracingContext produced by TracingContext#evaluation need to
    // be passed here to determine whether the "current" function call should be evaluated or not. If so, the
    // evaluation callback is run. The callback should return synchronously a template as placeholder to be
    // rendered immediately and optionally a callback for asynchronous updates of the template.
    applyEvaluation(children, evaluation) {
        if (this.#evaluationCount === 0 || children.some(child => child.#appliedEvaluations >= this.#evaluationCount)) {
            this.#setHasMoreEvaluations(true);
            children.forEach(child => this.#asyncEvalCallbacks.push(...child.#asyncEvalCallbacks));
            return null;
        }
        this.#setAppliedEvaluations(children.map(child => child.#appliedEvaluations).reduce((a, b) => Math.max(a, b), 0) +
            1);
        const result = evaluation();
        if (!result.asyncEvalCallback) {
            this.#asyncEvalCallbacks.push(result.asyncEvalCallback);
            return result.template;
        }
        const blackboard = new LazyEvaluationBlackboard(result.asyncEvalCallback);
        this.#asyncEvalCallbacks.push(blackboard.asyncEvalCallback);
        return html `${lazyEvaluation(result.template, blackboard)}`;
    }
    #setHasMoreSubstitutions() {
        if (this.#parent) {
            this.#parent.#setHasMoreSubstitutions();
        }
        this.#hasMoreSubstitutions = true;
    }
    // Request a tracing context for the next level of substitutions. If this returns null, no further substitution should
    // be applied on this branch of the AST. Otherwise, the TracingContext should be passed to the Renderer call for the
    // substitution subtree.
    substitution(root = null) {
        if (this.#substitutionDepth <= 0) {
            this.#setHasMoreSubstitutions();
            return null;
        }
        const parentFrame = this.#rootTracing().#matchStack.at(-1);
        if (parentFrame) {
            parentFrame.substituted = true;
        }
        const child = new TracingContext(this.#highlighting, this.expandPercentagesInShorthands);
        child.#parent = this;
        child.#substitutionDepth = this.#substitutionDepth - 1;
        child.#evaluationCount = this.#evaluationCount;
        child.#hasMoreSubstitutions = false;
        child.#parsedValueCache = this.#parsedValueCache;
        child.#root = root;
        // Async evaluation callbacks need to be gathered across substitution contexts so that they bubble to the root. That
        // is not the case for evaluation contexts since `applyEvaluation` conditionally collects callbacks for its subtree
        // already.
        child.#asyncEvalCallbacks = this.#asyncEvalCallbacks;
        child.#longhandOffset =
            this.#longhandOffset + (root?.context.matchedResult.getComputedLonghandName(root?.match.node) ?? 0);
        child.#propertyName = this.propertyName;
        return child;
    }
    cachedParsedValue(declaration, matchedStyles, computedStyles) {
        const cachedValue = this.#parsedValueCache.get(declaration);
        if (cachedValue?.matchedStyles === matchedStyles && cachedValue?.computedStyles === computedStyles) {
            return cachedValue.parsedValue;
        }
        const parsedValue = declaration.parseValue(matchedStyles, computedStyles);
        this.#parsedValueCache.set(declaration, { matchedStyles, computedStyles, parsedValue });
        return parsedValue;
    }
    // If this returns `false`, all evaluations for this trace line have failed.
    async runAsyncEvaluations() {
        const results = await Promise.all(this.#asyncEvalCallbacks.map(callback => callback?.()));
        return results.some(result => result !== false);
    }
}
/**
 * Records that the text of `original` was modified to `value`, e.g. because the user changed it in an editor. In a
 * `ComputedText`, a ValueEdit stands in for `original`: it takes over the range of `original` and substitutes `value`
 * for its text. This keeps modifications separate from `original.computedText()`, which stands for the result of
 * resolving var()s, stripping comments and the like.
 *
 * A function as `value` is called whenever the text is read. This is for renderers that put the text of their match
 * together from parts that keep changing.
 **/
class ValueEdit {
    original;
    value;
    constructor(original, value) {
        this.original = original;
        this.value = value;
    }
    get text() {
        return this.original.text;
    }
    get node() {
        return this.original.node;
    }
    computedText() {
        return typeof this.value === 'string' ? this.value : this.value();
    }
}
/**
 * Tracks the changes that renderers make to the text of the value of a declaration, e.g. because the user picked a
 * color, and puts the text of the value together from them. It wraps a `ComputedText` over the authored text of the
 * declaration, in which a change takes the place of the match that it replaces.
 **/
export class ValueUpdateTracking {
    #text;
    // A match is pushed to the text once, later changes of it update its edit. See `#get` for how they get picked up.
    #edits = new Map();
    // The text spans the whole declaration, including the name of the property and the trailing ';}'. Offsets in it are
    // relative to the start of the declaration, whereas the AST that a renderer works on may be a subtree of it.
    #declarationStart;
    // The value in the text: from the first node after the colon to the last node of the declaration, which may be a
    // comment that follows the value.
    #valueBegin;
    #valueEnd;
    constructor(ast) {
        const { siblings, declValue, range } = SDK.CSSPropertyParser.ASTUtils;
        const { tree, trailingNodes } = ast;
        const [first, last] = range(siblings(declValue(tree)));
        const end = trailingNodes.at(-1) ?? last;
        this.#declarationStart = tree.from;
        this.#text = new SDK.CSSPropertyParser.ComputedText(ast.rule.substring(tree.from));
        if (first && end) {
            this.#valueBegin = first.from - tree.from;
            this.#valueEnd = end.to - tree.from;
        }
        else {
            // Without a value, the range is empty.
            this.#valueBegin = 0;
            this.#valueEnd = 0;
        }
    }
    // Records that the text of `match` was changed to `value`. This replaces the change of `match` that was recorded
    // before, if any. A function is called every time the text is read.
    recordEdit(match, value) {
        const existing = this.#edits.get(match);
        if (existing) {
            existing.value = value;
            return;
        }
        const edit = new ValueEdit(match, value);
        this.#edits.set(match, edit);
        // A match of the whole declaration stands for its value, which starts after the name of the property.
        const offset = match.node.name === 'Declaration' ? this.#valueBegin : match.node.from - this.#declarationStart;
        this.#text.push(edit, offset);
    }
    // The text of the value with the recorded changes applied.
    valueText() {
        return this.#get(this.#valueBegin, this.#valueEnd);
    }
    getEdit(match) {
        return this.#edits.get(match)?.computedText();
    }
    // The text of the nodes `from` to `to` with the recorded changes applied, like `SyntaxTree.textRange` for the authored
    // text.
    textRange(from, to) {
        if (!from || !to) {
            return '';
        }
        return this.#get(from.from - this.#declarationStart, to.to - this.#declarationStart);
    }
    // A `ComputedText` remembers the text of a chunk after reading it for the first time, which would hide later changes
    // of an edit. Asking the edits for their text through the substitution hook avoids that.
    #get(begin, end) {
        return this.#text.get(begin, end, match => match.computedText?.() ?? null);
    }
}
export class ValueEditEvent extends CustomEvent {
    static eventName = 'valueedit';
    constructor(value) {
        super(ValueEditEvent.eventName, { bubbles: true, detail: value });
    }
}
export const DEFAULT_VIEW = (input, _output, target) => {
    const onValueEdit = (event) => {
        event.stopPropagation();
        input.onValueEdit(event.detail);
    };
    render(html `<slot name="icon" @valueedit=${onValueEdit}></slot>${input.editedValue ?? html `<slot></slot>`}`, target);
};
/**
 * Hosts a value part that can be edited through an inline swatch or icon.
 *
 * The swatch or icon goes into the `icon` slot, and the initial rendered AST nodes go into the default slot. When the
 * swatch or icon dispatches a `ValueEditEvent`, the default slot is replaced with the new text while the `icon` slot
 * stays in place.
 **/
export class EditableContent extends UI.Widget.Widget {
    #editedValue = null;
    #view;
    constructor(element, view = DEFAULT_VIEW) {
        super(element, { useShadowDom: 'pure' });
        this.element.classList.remove('widget');
        this.#view = view;
        // Render synchronously so that `<slot name="icon">` is in the DOM before synchronous callers dispatch edits.
        this.performUpdate();
    }
    #onValueEdit = (value) => {
        if (this.#editedValue === value) {
            return;
        }
        this.#editedValue = value;
        // Render synchronously so that synchronous callers (e.g. `renderedPropertyText()`) observe the updated text immediately.
        this.performUpdate();
    };
    performUpdate() {
        this.#view({ editedValue: this.#editedValue, onValueEdit: this.#onValueEdit }, undefined, this.contentElement);
    }
}
export const DEFAULT_CSS_PROPERTY_VALUE_VIEW = (input, _output, target) => {
    const nodes = Renderer.renderValueNodes(input.property, input.matchedResult, input.renderers, input.tracing, input.signal, input.edits);
    render(nodes, target);
};
/**
 * Renders the value of a CSS property. The view runs the renderers, see `Renderer.renderValueNodes`.
 *
 * The renderers create the controls of the value, e.g. swatches, and the controls hold UI state, such as the color
 * that the user picked. The value is rendered again only when one of the inputs changes.
 **/
export class CSSPropertyValueWidget extends UI.Widget.Widget {
    #property;
    #matchedResult = null;
    #renderers = [];
    #tracing;
    #signal;
    #edits;
    #needsUpdate = false;
    #view;
    constructor(element, view = DEFAULT_CSS_PROPERTY_VALUE_VIEW) {
        super(element);
        this.#view = view;
    }
    get property() {
        return this.#property;
    }
    set property(property) {
        if (this.#property === property) {
            return;
        }
        this.#property = property;
        this.#needsUpdate = true;
        this.requestUpdate();
    }
    get matchedResult() {
        return this.#matchedResult;
    }
    set matchedResult(matchedResult) {
        if (this.#matchedResult === matchedResult) {
            return;
        }
        this.#matchedResult = matchedResult;
        this.#needsUpdate = true;
        this.requestUpdate();
    }
    get renderers() {
        return this.#renderers;
    }
    set renderers(renderers) {
        if (this.#renderers === renderers) {
            return;
        }
        this.#renderers = renderers;
        this.#needsUpdate = true;
        this.requestUpdate();
    }
    get tracing() {
        return this.#tracing;
    }
    set tracing(tracing) {
        if (this.#tracing === tracing) {
            return;
        }
        this.#tracing = tracing;
        this.#needsUpdate = true;
        this.requestUpdate();
    }
    get signal() {
        return this.#signal;
    }
    set signal(signal) {
        if (this.#signal === signal) {
            return;
        }
        this.#signal = signal;
        this.#needsUpdate = true;
        this.requestUpdate();
    }
    get edits() {
        return this.#edits;
    }
    set edits(edits) {
        if (this.#edits === edits) {
            return;
        }
        this.#edits = edits;
        this.#needsUpdate = true;
        this.requestUpdate();
    }
    wasShown() {
        super.wasShown();
        if (this.#needsUpdate) {
            this.requestUpdate();
        }
    }
    performUpdate() {
        if (!this.#property) {
            return;
        }
        this.#needsUpdate = false;
        this.#view({
            property: this.#property,
            matchedResult: this.#matchedResult,
            renderers: this.#renderers,
            tracing: this.#tracing,
            signal: this.#signal,
            edits: this.#edits,
        }, undefined, this.contentElement);
    }
}
export class RenderingContext {
    ast;
    property;
    renderers;
    matchedResult;
    options;
    tracing;
    signal;
    edits;
    callbacks;
    constructor(ast, property, renderers, matchedResult, options = {}, tracing, signal, edits, callbacks = {}) {
        this.ast = ast;
        this.property = property;
        this.renderers = renderers;
        this.matchedResult = matchedResult;
        this.options = options;
        this.tracing = tracing;
        this.signal = signal;
        this.edits = edits;
        this.callbacks = callbacks;
    }
    // Records that a renderer changed the text of `match` to `value`, e.g. because the user picked a color, so that the
    // change becomes part of the text of the property. A function is called every time the text of the property is put
    // together. Does nothing if the context doesn't track changes, e.g. for value traces.
    recordEdit(match, value) {
        this.edits?.recordEdit(match, value);
    }
    getComputedLonghandName(node) {
        if (!this.matchedResult.ast.propertyName) {
            return null;
        }
        const longhands = SDK.CSSMetadata.cssMetadata().getLonghands(this.tracing?.propertyName ?? this.matchedResult.ast.propertyName);
        if (!longhands) {
            return null;
        }
        const index = this.matchedResult.getComputedLonghandName(node);
        return longhands[index + (this.tracing?.longhandOffset ?? 0)] ?? null;
    }
    findParent(node, matchType) {
        while (node) {
            const match = this.matchedResult.getMatch(node);
            if (match instanceof matchType) {
                return match;
            }
            node = node.parent;
        }
        if (this.tracing?.root) {
            return this.tracing.root.context.findParent(this.tracing.root.match.node, matchType);
        }
        return null;
    }
}
export class Renderer extends SDK.CSSPropertyParser.TreeWalker {
    #matchedResult;
    #output = [];
    #context;
    constructor(ast, property, renderers, matchedResult, options, tracing, signal, edits, callbacks) {
        super(ast);
        this.#matchedResult = matchedResult;
        this.#context = new RenderingContext(this.ast, property, renderers, this.#matchedResult, options, tracing, signal, edits, callbacks);
    }
    // Renders `nodeOrNodes` and passes `callbacks` to the renderers of the matches in them. The callbacks of `context`
    // are not forwarded automatically; see `RenderingCallbacks`.
    static render(nodeOrNodes, context, callbacks) {
        if (!Array.isArray(nodeOrNodes)) {
            return this.render([nodeOrNodes], context, callbacks);
        }
        const renderers = nodeOrNodes.map(node => this.walkExcludingSuccessors(context.ast.subtree(node), context.property, context.renderers, context.matchedResult, context.options, context.tracing, context.signal, context.edits, callbacks));
        const nodes = renderers.reduce((nodes, renderer) => {
            if (renderer !== renderers[0]) {
                const spacing = precedingSpace(renderer.ast.tree, context.ast, context.matchedResult);
                if (spacing) {
                    nodes.push(html `${spacing}`);
                }
            }
            nodes.push(...renderer.#output);
            return nodes;
        }, []);
        return html `${nodes}`;
    }
    renderedMatchForTest(_nodes, _match) {
    }
    enter({ node }) {
        const match = this.#matchedResult.getMatch(node);
        const renderer = match &&
            this.#context.renderers.get(match.constructor);
        if (renderer || match instanceof SDK.CSSPropertyParserMatchers.TextMatch) {
            this.#context.tracing?.beginMatch();
            const rendered = renderer?.render(match, this.#context) ?? html `<span>${match.text}</span>`;
            const { substituted, autofocus } = this.#context.tracing?.endMatch(rendered !== nothing) ?? { substituted: false, autofocus: false };
            const output = rendered === nothing ?
                nothing :
                highlight(this.#context.tracing?.highlighting, match, rendered, !substituted, autofocus);
            this.renderedMatchForTest(output, match);
            if (this.#output.some(t => t !== nothing)) {
                const spacing = precedingSpace(node, this.#context.ast, this.#matchedResult);
                if (spacing) {
                    this.#output.push(html `${spacing}`);
                }
            }
            this.#output.push(output);
            return false;
        }
        return true;
    }
    static renderNameElement(name) {
        const fragment = document.createDocumentFragment();
        render(this.nameTemplate(name), fragment);
        const nameElement = fragment.firstElementChild;
        // Detach from the render fragment so callers get a standalone element.
        nameElement.remove();
        nameElement.normalize();
        return nameElement;
    }
    static nameTemplate(name) {
        // clang-format off
        return html `<span
      jslog=${VisualLogging.key().track({
            change: true,
            keydown: 'ArrowLeft|ArrowUp|PageUp|Home|PageDown|ArrowRight|ArrowDown|End|Space|Tab|Enter|Escape',
        })}
      aria-label=${i18nString(UIStrings.cssPropertyName, { PH1: name })}
      class="webkit-css-property"
      tabindex="-1"
    >${name}</span>`;
        // clang-format on
    }
    // This function renders a property value as HTML, customizing the presentation with a set of given AST matchers. This
    // comprises the following steps:
    // 1. Build an AST of the property.
    // 2. Apply tree matchers during bottom up traversal.
    // 3. Render the value from left to right into HTML, deferring rendering of matched subtrees to the matchers
    //
    // More general, longer matches take precedence over shorter, more specific matches. Whitespaces are normalized, for
    // unmatched text and around rendered matching results.
    //
    // The renderers record the changes they make to the text of the value in `edits`, if given, see
    // `RenderingContext.recordEdit`.
    static renderValueElement(property, matchedResult, renderers, tracing, signal, edits) {
        const template = this.valueTemplate(property, matchedResult, renderers, tracing, signal, edits);
        const fragment = document.createDocumentFragment();
        render(template, fragment);
        const valueElement = fragment.firstElementChild;
        // Detach from the render fragment so callers get a standalone element.
        valueElement.remove();
        return valueElement;
    }
    // When `matchedResult` is present, the value is rendered by a `CSSPropertyValueWidget` inside of the value element
    // on the next animation frame after the element enters the document. Without a `matchedResult` (such as lazy
    // placeholders), the plain text is rendered directly to avoid widget overhead.
    static valueTemplate(property, matchedResult, renderers, tracing, signal, edits) {
        const content = matchedResult ?
            widget(CSSPropertyValueWidget, { property, matchedResult, renderers, tracing, signal, edits }) :
            property.value;
        // clang-format off
        return html `<span
      jslog=${VisualLogging.value().track({
            change: true,
            keydown: 'ArrowLeft|ArrowUp|PageUp|Home|PageDown|ArrowRight|ArrowDown|End|Space|Tab|Enter|Escape',
        })}
      aria-label=${i18nString(UIStrings.cssPropertyValue, { PH1: property.value })}
      class="value"
      tabindex="-1"
    >${content}</span>`;
        // clang-format on
    }
    static renderValueNodes(property, matchedResult, renderers, tracing, signal, edits, callbacks) {
        if (!matchedResult) {
            return html `${property.value}`;
        }
        const rendererMap = new Map();
        for (const renderer of renderers) {
            rendererMap.set(renderer.matchType, renderer);
        }
        const context = new RenderingContext(matchedResult.ast, property instanceof SDK.CSSProperty.CSSProperty ? property : null, rendererMap, matchedResult, {}, tracing, signal, edits);
        return Renderer.render([matchedResult.ast.tree, ...matchedResult.ast.trailingNodes], context, callbacks);
    }
}
const URLRendererBase = rendererBase(SDK.CSSPropertyParserMatchers.URLMatch);
// clang-format off
export class URLRenderer extends URLRendererBase {
    // clang-format on
    #rule;
    #node;
    constructor(rule, node) {
        super();
        this.#rule = rule;
        this.#node = node;
    }
    render(match) {
        const url = unescapeCssString(match.url);
        let hrefUrl = null;
        if (this.#rule?.resourceURL()) {
            hrefUrl = Common.ParsedURL.ParsedURL.completeURL(this.#rule.resourceURL(), url);
        }
        else if (this.#node) {
            hrefUrl = this.#node.resolveURL(url);
        }
        const link = ImagePreviewPopover.setImageUrl(Components.Linkifier.Linkifier.linkifyURL(hrefUrl || url, {
            text: url,
            preventClick: false,
            // crbug.com/1027168
            // We rely on CSS text-overflow: ellipsis to hide long URLs in the Style panel,
            // so that we don't have to keep two versions (original vs. trimmed) of URL
            // at the same time, which complicates both StylesSidebarPane and StylePropertyTreeElement.
            bypassURLTrimming: true,
            showColumnNumber: false,
        }), hrefUrl || url);
        return html `url(${link})`;
    }
}
const StringRendererBase = rendererBase(SDK.CSSPropertyParserMatchers.StringMatch);
// clang-format off
export class StringRenderer extends StringRendererBase {
    // clang-format on
    render(match) {
        return html `<span title=${unescapeCssString(match.text)}>${match.text}</span>`;
    }
}
const BinOpRendererBase = rendererBase(SDK.CSSPropertyParserMatchers.BinOpMatch);
// clang-format off
export class BinOpRenderer extends BinOpRendererBase {
    // clang-format on
    render(match, context) {
        const [lhs, binop, rhs] = SDK.CSSPropertyParser.ASTUtils.children(match.node)
            .map(child => html `<span>${Renderer.render(child, context)}</span>`);
        return html `${lhs} ${binop} ${rhs}`;
    }
}
//# sourceMappingURL=PropertyRenderer.js.map