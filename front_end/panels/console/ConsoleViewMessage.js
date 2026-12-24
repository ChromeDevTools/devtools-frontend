// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/*
 * Copyright (C) 2011 Google Inc.  All rights reserved.
 * Copyright (C) 2007, 2008 Apple Inc.  All rights reserved.
 * Copyright (C) 2009 Joseph Pecoraro
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 *
 * 1.  Redistributions of source code must retain the above copyright
 *     notice, this list of conditions and the following disclaimer.
 * 2.  Redistributions in binary form must reproduce the above copyright
 *     notice, this list of conditions and the following disclaimer in the
 *     documentation and/or other materials provided with the distribution.
 * 3.  Neither the name of Apple Computer, Inc. ("Apple") nor the names of
 *     its contributors may be used to endorse or promote products derived
 *     from this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY APPLE AND ITS CONTRIBUTORS "AS IS" AND ANY
 * EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL APPLE OR ITS CONTRIBUTORS BE LIABLE FOR ANY
 * DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
 * (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
 * LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
 * ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF
 * THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
import '../../ui/components/issue_counter/issue_counter.js';
import '../../ui/components/request_link_icon/request_link_icon.js';
import '../../ui/kit/kit.js';
import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as AiUtilsModel from '../../models/ai-utils/ai-utils.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Logs from '../../models/logs/logs.js';
import * as Workspace from '../../models/workspace/workspace.js';
import * as CodeHighlighter from '../../ui/components/code_highlighter/code_highlighter.js';
import * as Highlighting from '../../ui/components/highlighting/highlighting.js';
import * as DataGrid from '../../ui/legacy/components/data_grid/data_grid.js';
import * as ObjectUI from '../../ui/legacy/components/object_ui/object_ui.js';
import objectValueStyles from '../../ui/legacy/components/object_ui/objectValue.css.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import { AsyncDirective, Directives, html, nothing, render, } from '../../ui/lit/lit.js';
import * as Settings from '../../ui/settings/settings.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import * as Elements from '../elements/elements.js';
import { format, updateStyle } from './ConsoleFormat.js';
import { ConsoleInsightTeaser } from './ConsoleInsightTeaser.js';
import consoleViewStyles from './consoleView.css.js';
import { PromptBuilder } from './PromptBuilder.js';
import { SymbolizedErrorWidget } from './SymbolizedErrorWidget.js';
const { ifDefined, ref, repeat, styleMap, until } = Directives;
const { widget, widgetRef } = UI.Widget;
/**
 * Used with `widgetRef` to create a widget as soon as its element is rendered,
 * even if the message is not attached yet (the viewport renders lazily).
 */
function ensureWidgetCreated() {
}
/**
 * Marks an element that keyboard navigation inside a console message can move
 * focus to. The value is a `SelectableKind`, or empty for a focusable element.
 */
const SELECTABLE_ATTRIBUTE = 'data-console-selectable';
function tokenizeMessageText(string) {
    const { tokenizerRegexes, tokenizerTypes } = getOrCreateTokenizers();
    if (string.length > getMaxTokenizableStringLength()) {
        return [{ text: string, type: undefined }];
    }
    const results = TextUtils.TextUtils.Utils.splitStringByRegexes(string, tokenizerRegexes);
    return results.map(result => ({ text: result.value, type: tokenizerTypes[result.regexIndex] }));
}
function tokenizeAndLinkify(string, linkifier) {
    const nodes = [];
    const tokens = tokenizeMessageText(string);
    let isBlob = false;
    for (const token of tokens) {
        if (!token.text) {
            continue;
        }
        if (isBlob) {
            token.text = `blob:${token.text}`;
            isBlob = !isBlob;
        }
        if (token.text === '\'blob:' && token === tokens[0]) {
            isBlob = true;
            token.text = '\'';
        }
        switch (token.type) {
            case 'url': {
                const realURL = (token.text.startsWith('www.') ? 'http://' + token.text : token.text);
                const splitResult = Common.ParsedURL.ParsedURL.splitLineAndColumn(realURL);
                const sourceURL = Common.ParsedURL.ParsedURL.removeWasmFunctionInfoFromURL(splitResult.url);
                if (splitResult) {
                    nodes.push(linkifier(token.text, sourceURL, splitResult.lineNumber, splitResult.columnNumber));
                }
                else {
                    nodes.push(linkifier(token.text, Platform.DevToolsPath.EmptyUrlString));
                }
                break;
            }
            default:
                nodes.push(token.text);
                break;
        }
    }
    return nodes;
}
var SelectableKind;
(function (SelectableKind) {
    /** The element hosts a widget whose `linkElements` are selectable. */
    SelectableKind["LINKS"] = "links";
    /** The element hosts a `DOMTreeWidget`; selecting it selects the root node. */
    SelectableKind["DOM_TREE"] = "dom-tree";
    /** The element hosts an object properties section; selecting it focuses its tree. */
    SelectableKind["OBJECT"] = "object";
})(SelectableKind || (SelectableKind = {}));
/**
 * The order in which the parts of a message are visited: the message text, then
 * the source location anchor (which comes first in the DOM, but is shown at the
 * end of the line), then everything else, such as the stack trace.
 */
function selectableRank(element) {
    if (element.closest('.console-message-text')) {
        return 0;
    }
    if (element.closest('.console-message-anchor')) {
        return 1;
    }
    return 2;
}
function collectSelectableElements(root, rank, result) {
    for (const element of root.children) {
        if (!(element instanceof HTMLElement)) {
            continue;
        }
        if (element.hasAttribute(SELECTABLE_ATTRIBUTE)) {
            result.push({ element, rank: rank ?? selectableRank(element) });
            continue;
        }
        if (element.shadowRoot) {
            collectSelectableElements(element.shadowRoot, rank ?? selectableRank(element), result);
        }
        collectSelectableElements(element, rank, result);
    }
}
function selectableChildrenOf(element) {
    switch (element.getAttribute(SELECTABLE_ATTRIBUTE)) {
        case "links" /* SelectableKind.LINKS */: {
            const linkWidget = UI.Widget.Widget.get(element);
            if (!(linkWidget instanceof SymbolizedErrorWidget) &&
                !(linkWidget instanceof Components.JSPresentationUtils.StackTracePreviewContent)) {
                return [];
            }
            return linkWidget.linkElements.map(link => ({ element: link, forceSelect: () => link.focus() }));
        }
        case "dom-tree" /* SelectableKind.DOM_TREE */: {
            const domTree = UI.Widget.Widget.get(element);
            const node = domTree instanceof Elements.DOMTreeWidget.DOMTreeWidget ? domTree.rootDOMNode : null;
            if (!node || !(domTree instanceof Elements.DOMTreeWidget.DOMTreeWidget)) {
                return [];
            }
            return [{ element, forceSelect: () => domTree.selectDOMNode(node, /* focus= */ true) }];
        }
        case "object" /* SelectableKind.OBJECT */:
            return [{
                    element,
                    forceSelect: () => {
                        const tree = element.querySelector('devtools-tree');
                        tree?.focus();
                        if (tree && !tree.hasFocus()) {
                            tree.focus();
                        }
                    },
                }];
        default:
            return [{ element, forceSelect: () => element.focus() }];
    }
}
/**
 * Collects what keyboard navigation can focus inside `root` from the rendered
 * DOM, so that asynchronously rendered parts (DOM trees, symbolized errors,
 * stack traces) are picked up without bookkeeping.
 */
function collectSelectableChildren(root) {
    if (!root) {
        return [];
    }
    const elements = [];
    collectSelectableElements(root, undefined, elements);
    elements.sort((a, b) => a.rank - b.rank);
    return elements.flatMap(({ element }) => selectableChildrenOf(element));
}
const UIStrings = {
    /**
     * @description Message element text content in Console view message of the Console panel. Shown
     * when the user tried to run console.clear() but the 'Keep log' option is enabled, which stops
     * the log from being cleared.
     */
    consoleclearWasPreventedDueTo: '`console.clear()` was prevented due to \'Keep log\'',
    /**
     * @description Text shown in the Console panel after the user has cleared the console, which
     * removes all messages from the console so that it is empty.
     */
    consoleWasCleared: 'Console was cleared',
    /**
     * @description Message element title in Console view message of the Console panel.
     * @example {Ctrl+L} PH1
     */
    clearAllMessagesWithS: 'Clear all messages with {PH1}',
    /**
     * @description Message prefix in Console view message of the Console panel.
     */
    assertionFailed: 'Assertion failed: ',
    /**
     * @description Message text in Console view message of the Console panel.
     * @example {console.log(1)} PH1
     */
    violationS: '`[Violation]` {PH1}',
    /**
     * @description Message text in Console view message of the Console panel.
     * @example {console.log(1)} PH1
     */
    interventionS: '`[Intervention]` {PH1}',
    /**
     * @description Message text in Console view message of the Console panel.
     * @example {console.log(1)} PH1
     */
    deprecationS: '`[Deprecation]` {PH1}',
    /**
     * @description Note title in Console view message of the Console panel.
     */
    thisValueWillNotBeCollectedUntil: 'This value won’t be collected until console is cleared',
    /**
     * @description Note title in Console view message of the Console panel.
     */
    thisValueWasEvaluatedUponFirst: 'This value was evaluated upon first expanding. It may have changed since then.',
    /**
     * @description Note title in Console view message of the Console panel.
     */
    functionWasResolvedFromBound: 'Function was resolved from bound function',
    /**
     * @description Shown in the Console panel when an exception is thrown when trying to access a
     * property on an object. Should be translated.
     */
    exception: '<exception>',
    /**
     * @description Text to indicate an item is a warning.
     */
    warning: 'Warning',
    /**
     * @description Text for errors.
     */
    error: 'Error',
    /**
     * @description Accessible label for an icon. The icon is used to mark console messages that
     * originate from a logpoint. Logpoints are special breakpoints that log a user-provided JavaScript
     * expression to the DevTools Console.
     */
    logpoint: 'Logpoint',
    /**
     * @description Accessible label for an icon. The icon is used to mark console messages that
     * originate from conditional breakpoints.
     */
    cndBreakpoint: 'Conditional breakpoint',
    /**
     * @description Announced by the screen reader to indicate how many times a particular message in
     * the console was repeated.
     */
    repeatS: '{n, plural, =1 {Repeated # time} other {Repeated # times}}',
    /**
     * @description Announced by the screen reader to indicate how many times a particular warning
     * message in the console was repeated.
     */
    warningS: '{n, plural, =1 {Warning, Repeated # time} other {Warning, Repeated # times}}',
    /**
     * @description Announced by the screen reader to indicate how many times a particular error
     * message in the console was repeated.
     */
    errorS: '{n, plural, =1 {Error, Repeated # time} other {Error, Repeated # times}}',
    /**
     * @description Text appended to grouped console messages that are related to URL requests.
     */
    url: '<URL>',
    /**
     * @description Text appended to grouped console messages about tasks that took longer than N ms.
     */
    tookNms: 'took <N>ms',
    /**
     * @description Text appended to grouped console messages about tasks that are related to some DOM event.
     */
    someEvent: '<some> event',
    /**
     * @description Text appended to grouped console messages about tasks that are related to a particular milestone.
     */
    Mxx: ' M<XX>',
    /**
     * @description Text appended to grouped console messages about tasks that are related to autofill completions.
     */
    attribute: '<attribute>',
    /**
     * @description Text for the index of something.
     */
    index: '(index)',
    /**
     * @description Text for the value of something.
     */
    value: 'Value',
    /**
     * @description Title of the Console tool.
     */
    console: 'Console',
    /**
     * @description Message to indicate a console message with a stack table is expanded.
     */
    stackMessageExpanded: 'Stack table expanded',
    /**
     * @description Message to indicate a console message with a stack table is collapsed.
     */
    stackMessageCollapsed: 'Stack table collapsed',
    /**
     * @description Message to offer insights for a console error message.
     */
    explainThisError: 'Understand this error',
    /**
     * @description Message to offer insights for a console warning message.
     */
    explainThisWarning: 'Understand this warning',
    /**
     * @description Message to offer insights for a console message.
     */
    explainThisMessage: 'Understand this message',
    /**
     * @description Message to offer insights for a console error message.
     */
    explainThisErrorWithAI: 'Understand this error',
    /**
     * @description Message to offer insights for a console warning message.
     */
    explainThisWarningWithAI: 'Understand this warning',
    /**
     * @description Message to offer insights for a console message.
     */
    explainThisMessageWithAI: 'Understand this message',
    /**
     * @description Element text content in Object properties section.
     */
    // eslint-disable-next-line @devtools/l10n-uistrings-text-style
    dots: '(...)',
    /**
     * @description Element title in Object properties section.
     */
    invokePropertyGetter: 'Invoke property getter',
    /**
     * @description Context menu item to copy table data.
     */
    copyTableAs: 'Copy table as',
    /**
     * @description Submenu item to copy table as Markdown.
     */
    copyAsMarkdown: 'Copy as Markdown',
    /**
     * @description Submenu item to copy table as CSV.
     */
    copyAsCsv: 'Copy as CSV',
};
const str_ = i18n.i18n.registerUIStrings('panels/console/ConsoleViewMessage.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const elementToMessage = new WeakMap();
export const getMessageForElement = (element) => {
    return elementToMessage.get(element);
};
// This value reflects the 18px min-height of .console-message.
// Keep in sync with consoleView.css.
const defaultConsoleRowHeight = 18;
const parameterToRemoteObject = (runtimeModel) => (parameter) => {
    if (parameter instanceof SDK.RemoteObject.RemoteObject) {
        return parameter;
    }
    if (!runtimeModel) {
        return SDK.RemoteObject.RemoteObject.fromLocalObject(parameter);
    }
    if (typeof parameter === 'object') {
        return runtimeModel.createRemoteObject(parameter);
    }
    return runtimeModel.createRemoteObjectFromPrimitiveValue(parameter);
};
const EXPLAIN_HOVER_ACTION_ID = 'explain.console-message.hover';
const EXPLAIN_CONTEXT_ERROR_ACTION_ID = 'explain.console-message.context.error';
const EXPLAIN_CONTEXT_WARNING_ACTION_ID = 'explain.console-message.context.warning';
const EXPLAIN_CONTEXT_OTHER_ACTION_ID = 'explain.console-message.context.other';
const hoverButtonObserver = new IntersectionObserver(results => {
    for (const result of results) {
        if (result.intersectionRatio > 0) {
            Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightHoverButtonShown);
        }
    }
});
function renderMessageText(formatted, extraClass = '', title) {
    const classes = extraClass ? `${extraClass} console-message-text` : 'console-message-text';
    return html `<span class=${classes} title=${ifDefined(title)}>${formatted}</span>`;
}
export const NODE_PARAM_VIEW = (input, _output, target) => {
    if (input.fallback) {
        render(input.fallback, target);
        return;
    }
    // clang-format off
    render(html `<devtools-widget
    data-console-selectable=${"dom-tree" /* SelectableKind.DOM_TREE */}
    ${widget((element) => new Elements.DOMTreeWidget.DOMTreeWidget(element), {
        omitRootDOMNode: false,
        selectEnabled: true,
        hideGutter: true,
        deindentSingleNode: true,
        showSelectionOnKeyboardFocus: true,
        // Long lines wrap like the rest of the message.
        wrap: true,
        rootDOMNode: input.node,
        onElementsTreeUpdated: input.onTreeResized,
        onElementExpanded: input.onTreeResized,
        onElementCollapsed: input.onTreeResized,
    })}
    ${widgetRef(Elements.DOMTreeWidget.DOMTreeWidget, input.onDOMTreeCreated)}></devtools-widget>`, target);
    // clang-format on
};
/**
 * A logged DOM node. Resolves the node itself and shows it as a DOM tree, or
 * falls back to `renderFallback` if the node can't be resolved.
 */
export class ConsoleNodeParam extends UI.Widget.Widget {
    #remoteObject = null;
    #node = null;
    #unresolvable = false;
    #visible = false;
    #domTree = null;
    #view;
    renderFallback = () => nothing;
    onDimensionChange = () => { };
    onNodeResolved = () => { };
    constructor(element, view = NODE_PARAM_VIEW) {
        super(element);
        this.element.classList.remove('widget');
        this.#view = view;
    }
    set remoteObject(remoteObject) {
        if (this.#remoteObject === remoteObject) {
            return;
        }
        this.#remoteObject = remoteObject;
        this.#node = null;
        this.#unresolvable = false;
        this.requestUpdate();
        void this.#resolveNode(remoteObject);
    }
    /**
     * Whether the message is visible. The DOM tree registers global listeners
     * while it is shown, so it only stays shown while the message is visible.
     */
    set visible(visible) {
        if (this.#visible === visible) {
            return;
        }
        this.#visible = visible;
        this.#updateDOMTreeVisibility();
    }
    async #resolveNode(remoteObject) {
        const domModel = remoteObject.runtimeModel().target().model(SDK.DOMModel.DOMModel);
        const node = domModel ? await domModel.pushObjectAsNodeToFrontend(remoteObject) : null;
        if (remoteObject !== this.#remoteObject) {
            return;
        }
        this.#node = node;
        this.#unresolvable = !node;
        this.requestUpdate();
        await this.updateComplete;
        // The DOM tree is a child widget, which renders the node in its own update.
        await UI.Widget.Widget.allUpdatesComplete;
        if (remoteObject !== this.#remoteObject) {
            return;
        }
        // The node arrives asynchronously, after the message was measured.
        if (this.#domTree) {
            this.onDimensionChange(this.#domTree.element);
        }
        this.onNodeResolved();
    }
    #updateDOMTreeVisibility() {
        if (!this.#domTree) {
            return;
        }
        if (!this.#visible) {
            this.#domTree.hideWidget();
        }
        else if (this.#domTree.element.isConnected) {
            this.#domTree.showWidget();
        }
    }
    #onDOMTreeCreated = (domTree) => {
        if (this.#domTree === domTree) {
            return;
        }
        this.#domTree = domTree;
        // @ts-expect-error used in console_test_runner
        domTree.element.domTreeWidgetForTest = domTree;
    };
    #onTreeResized = () => {
        if (this.#domTree) {
            this.onDimensionChange(this.#domTree.element);
        }
    };
    performUpdate() {
        if (!this.#remoteObject) {
            return;
        }
        if (this.#unresolvable) {
            this.#domTree?.hideWidget();
            this.#domTree = null;
        }
        this.#view({
            node: this.#node,
            fallback: this.#unresolvable ? this.renderFallback(this.#remoteObject) : null,
            onTreeResized: this.#onTreeResized,
            onDOMTreeCreated: this.#onDOMTreeCreated,
        }, undefined, this.contentElement);
        this.#updateDOMTreeVisibility();
    }
}
export const ERROR_PARAM_VIEW = (input, _output, target) => {
    // clang-format off
    render(html `<devtools-widget
    data-console-selectable=${"links" /* SelectableKind.LINKS */}
    ${input.error
        ? widget(SymbolizedErrorWidget, { ignoreListManager: input.ignoreListManager, error: input.error })
        : widget(SymbolizedErrorWidget, { ignoreListManager: input.ignoreListManager })}
    ${widgetRef(SymbolizedErrorWidget, ensureWidgetCreated)}></devtools-widget>`, target);
    // clang-format on
};
/** A logged error, symbolized against its source maps before it is shown. */
export class ConsoleErrorParam extends UI.Widget.Widget {
    #remoteObject = null;
    #exceptionDetails;
    #error = null;
    #symbolizeScheduled = false;
    #symbolized = Promise.resolve();
    #view;
    constructor(element, view = ERROR_PARAM_VIEW) {
        super(element);
        this.element.classList.remove('widget');
        this.#view = view;
    }
    set remoteObject(remoteObject) {
        if (this.#remoteObject === remoteObject) {
            return;
        }
        this.#remoteObject = remoteObject;
        this.#scheduleSymbolize();
    }
    set exceptionDetails(exceptionDetails) {
        if (this.#exceptionDetails === exceptionDetails) {
            return;
        }
        this.#exceptionDetails = exceptionDetails;
        this.#scheduleSymbolize();
    }
    /** Resolves once the error is symbolized and rendered. */
    get symbolizedForTest() {
        return this.#symbolized;
    }
    #scheduleSymbolize() {
        this.#error = null;
        this.requestUpdate();
        // Both properties are usually set together; symbolize once for both.
        if (this.#symbolizeScheduled) {
            return;
        }
        this.#symbolizeScheduled = true;
        this.#symbolized = Promise.resolve().then(() => {
            this.#symbolizeScheduled = false;
            return this.#symbolize();
        });
    }
    async #symbolize() {
        const remoteObject = this.#remoteObject;
        if (!remoteObject) {
            return;
        }
        const error = await Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().createSymbolizedError(remoteObject, this.#exceptionDetails);
        if (remoteObject !== this.#remoteObject || !error) {
            return;
        }
        this.#error = error;
        this.requestUpdate();
        await this.updateComplete;
        await UI.Widget.Widget.allUpdatesComplete;
    }
    performUpdate() {
        this.#view({ error: this.#error, ignoreListManager: Workspace.IgnoreListManager.IgnoreListManager.instance() }, undefined, this.contentElement);
    }
}
function invokeGetter(arrayStr) {
    let result = this;
    const properties = JSON.parse(arrayStr);
    for (let i = 0, n = properties.length; i < n; ++i) {
        // @ts-expect-error callFunction expects this to be a generic Object, so while this works we can't be more specific on types.
        result = result[properties[i]];
    }
    return result;
}
export const ACCESSOR_PARAM_VIEW = (input, _output, target) => {
    if (input.result) {
        render(html `<span>${input.result}</span>`, target);
        return;
    }
    const onInvoke = input.onInvoke;
    if (!onInvoke) {
        render(html `<span><span>${i18nString(UIStrings.dots)}</span></span>`, target);
        return;
    }
    const onClick = (event) => {
        event.consume(true);
        onInvoke();
    };
    // clang-format off
    render(html `<span><span
    class="object-value-calculate-value-button"
    role="button"
    tabindex="0"
    title=${i18nString(UIStrings.invokePropertyGetter)}
    aria-label=${i18nString(UIStrings.invokePropertyGetter)}
    @click=${onClick}
    @keydown=${(event) => {
        if (!event.isComposing && Platform.KeyboardUtilities.isEnterOrSpaceKey(event)) {
            onClick(event);
        }
    }}>${i18nString(UIStrings.dots)}</span></span>`, target);
    // clang-format on
};
/** An accessor property whose value is shown once the user invokes its getter. */
export class ConsoleAccessorParam extends UI.Widget.Widget {
    #object = null;
    #propertyPath = [];
    #renderResult = () => null;
    #onContentChanged;
    #result = null;
    #view;
    constructor(element, view = ACCESSOR_PARAM_VIEW) {
        super(element);
        this.element.classList.remove('widget');
        this.#view = view;
    }
    set object(object) {
        if (this.#object === object) {
            return;
        }
        this.#object = object;
        this.#result = null;
        this.requestUpdate();
    }
    set propertyPath(propertyPath) {
        if (this.#propertyPath.length === propertyPath.length &&
            this.#propertyPath.every((value, index) => value === propertyPath[index])) {
            return;
        }
        this.#propertyPath = propertyPath;
        this.#result = null;
        this.requestUpdate();
    }
    /** Renders the getter's result, or returns null to keep showing the invoke button. */
    set renderResult(renderResult) {
        this.#renderResult = renderResult;
    }
    set onContentChanged(callback) {
        this.#onContentChanged = callback;
    }
    async #invokeGetter() {
        const object = this.#object;
        const propertyPath = this.#propertyPath;
        if (!object) {
            return;
        }
        const result = await object.callFunction(invokeGetter, [{ value: JSON.stringify(propertyPath) }]);
        if (object !== this.#object || propertyPath !== this.#propertyPath) {
            return;
        }
        const template = this.#renderResult(result);
        if (!template) {
            return;
        }
        this.#result = template;
        this.requestUpdate();
    }
    performUpdate() {
        const onInvoke = this.#object ? () => void this.#invokeGetter() : null;
        this.#view({ result: this.#result, onInvoke }, undefined, this.contentElement);
        this.#onContentChanged?.();
    }
}
const CONSTRAINED_STACK_TRACE_OPTIONS = {
    widthConstrained: true,
};
function syncStackTraceAriaLabel(root, hasStackTrace, stackTableState) {
    const wrapper = root.querySelector('.console-message-stack-trace-toggle > .console-message-stack-trace-wrapper');
    if (!wrapper) {
        return;
    }
    if (!hasStackTrace) {
        wrapper.removeAttribute('aria-label');
        return;
    }
    const messageText = wrapper.querySelector('.source-code')?.deepTextContent() ?? '';
    UI.ARIAUtils.setLabel(wrapper, messageText ? `${messageText} ${stackTableState}` : stackTableState);
}
function renderStackTraceToggle(input) {
    // clang-format off
    return html `<div class="console-message-stack-trace-wrapper">
    <div
      aria-expanded=${ifDefined(input.hasStackTrace ? input.expanded : undefined)}
      tabindex=${ifDefined(input.hasStackTrace ? -1 : undefined)}
      @click=${input.hasStackTrace ? (event) => {
        if (input.onToggle()) {
            event.consume();
        }
    } : nothing}>${input.hasStackTrace ? html `<devtools-icon
        class="console-message-expand-icon"
        name=${input.expanded ? 'triangle-down' : 'triangle-right'}></devtools-icon>` : nothing}${input.messageBody}</div>
    <div class=${ifDefined(input.expanded ? undefined : 'hidden-stack-trace')} role="group"><devtools-widget
      data-console-selectable=${"links" /* SelectableKind.LINKS */}
      ${input.stackTrace
        ? widget(Components.JSPresentationUtils.StackTracePreviewContent, {
            options: CONSTRAINED_STACK_TRACE_OPTIONS,
            stackTrace: input.stackTrace,
        })
        : widget(Components.JSPresentationUtils.StackTracePreviewContent, { options: CONSTRAINED_STACK_TRACE_OPTIONS })}
      ${widgetRef(Components.JSPresentationUtils.StackTracePreviewContent, input.onPreviewCreated)}></devtools-widget></div>
  </div>`;
    // clang-format on
}
function renderTimestamp(timestamp) {
    if (!timestamp) {
        return nothing;
    }
    return html `<span class="console-timestamp" title=${timestamp.tooltip}>${timestamp.text}</span>`;
}
function renderMessageContent(input) {
    // clang-format off
    const messageIcon = input.messageIcon ? html `<devtools-icon
    name=${input.messageIcon.name}
    class="message-level-icon small"
    aria-label=${input.messageIcon.accessibleName}></devtools-icon>` : nothing;
    // clang-format on
    const { content } = input;
    const classes = [
        'console-message',
        ...(content.kind === 'message' && content.isCommandResult ? ['console-user-command-result'] : []),
        ...(input.repeatCount > 1 ? ['repeated-message'] : []),
    ].join(' ');
    if (content.kind === 'command') {
        const commandClasses = ['console-user-command', ...(input.repeatCount > 1 ? ['repeated-message'] : [])].join(' ');
        const command = content.commandTokens ?
            content.commandTokens.map(token => token.style ? html `<span class=${token.style}>${token.text}</span>` :
                token.text) :
            content.commandText;
        // clang-format off
        return html `<div class=${commandClasses}>${renderTimestamp(input.timestamp)}<devtools-icon
      name="chevron-right" class="command-result-icon medium"></devtools-icon><span class="source-code">${command}</span></div>`;
        // clang-format on
    }
    if (content.kind === 'table') {
        return html `<div class=${classes}>${renderTimestamp(input.timestamp)}${messageIcon}${content.body}</div>`;
    }
    const setTestHook = (element) => {
        if (element) {
            // @ts-expect-error used in web tests.
            element._expandStackTraceForTest = content.expandStackTraceForTest ?? undefined;
        }
    };
    // clang-format off
    return html `<div class=${classes} tabindex=${ifDefined(content.contentTabIndex)}>${content.showCommandResultIcon
        ? html `<devtools-icon name="chevron-left-dot" class="command-result-icon medium"></devtools-icon>`
        : nothing}${renderTimestamp(input.timestamp)}${messageIcon}<div
      class="console-message-stack-trace-toggle" ${ref(setTestHook)}>${renderStackTraceToggle(content.toggle)}</div></div>`;
    // clang-format on
}
function renderHoverButton(hoverButton) {
    if (!hoverButton) {
        return nothing;
    }
    const onClick = (event) => {
        event.stopPropagation();
        hoverButton.onClick();
    };
    // clang-format off
    return html `<button
    class="hover-button"
    aria-label=${hoverButton.ariaLabel}
    tabindex="0"
    jslog=${VisualLogging.action(EXPLAIN_HOVER_ACTION_ID).track({ click: true })}
    @click=${onClick}
    ${observeHoverButton()}><devtools-icon
      name="lightbulb-spark" class="medium" style="color: var(--devtools-icon-color);"></devtools-icon><div
      class="button-label"><div data-text=${hoverButton.label}></div></div></button>`;
    // clang-format on
}
function renderConsoleRowWrapper(input) {
    const marker = (closed) => html `<div class=${closed ? 'nesting-level-marker group-closed' : 'nesting-level-marker'}></div>`;
    const expandGroupIcon = input.expandGroupIconName ? html `<devtools-icon
        name=${input.expandGroupIconName}
        class="expand-group-icon"
        slot=${ifDefined(input.repeatCount > 1 ? 'icon' : undefined)}></devtools-icon>` :
        nothing;
    // clang-format off
    const repeatCount = input.repeatCount > 1 ? html `<dt-small-bubble
    class="console-message-repeat-count"
    aria-label=${ifDefined(input.repeatCountAriaLabel)}
    .type=${input.repeatCountBubbleType}>${expandGroupIcon}${input.repeatCount}</dt-small-bubble>` : expandGroupIcon;
    return html `<div class="console-row-wrapper">${input.inSimilarGroup ? marker(input.lastInSimilarGroup) : nothing}${input.nestingLevels.map(marker)}${repeatCount}${renderMessageContent(input)}${renderHoverButton(input.hoverButton)}</div>`;
    // clang-format on
}
export const DEFAULT_VIEW = (input, output, target) => {
    const listeners = {
        keydown: (event) => {
            const keyboardEvent = event;
            if (target.hasFocus() && !target.hasSelection() && input.onKeyDown(keyboardEvent.key)) {
                keyboardEvent.consume(true);
            }
        },
        mouseenter: () => input.onMouseEnter(),
        focusin: () => input.onFocusIn(),
        mouseleave: () => input.onMouseLeave(),
        focusout: () => input.onFocusOut(),
        closeinsight: () => input.onCloseInsight(),
    };
    if (input.onGroupClick) {
        listeners.click = input.onGroupClick;
    }
    const teaserUuid = input.teaserUuid;
    if (!teaserUuid) {
        output.maybeGenerateTeaser = undefined;
        output.abortTeaserGeneration = undefined;
    }
    // clang-format off
    const teaser = teaserUuid ? html `<devtools-widget
    ${widget(ConsoleInsightTeaser, {
        uuid: teaserUuid,
        teaserContext: input.teaserContext,
        inactive: Boolean(input.teaserInactive),
    })}
    ${widgetRef(ConsoleInsightTeaser, teaser => {
        output.maybeGenerateTeaser = () => teaser.maybeGenerateTeaser();
        output.abortTeaserGeneration = () => teaser.abortTeaserGeneration();
    })}></devtools-widget>` : nothing;
    render(html `${teaser}${renderConsoleRowWrapper(input)}${input.insight ?? nothing}`, target, {
        container: {
            classes: input.wrapperClasses,
            attributes: {
                tabindex: '-1',
                jslog: VisualLogging.item('console-message').track({
                    click: true,
                    resize: true,
                    keydown: 'ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Enter|Space|Home|End',
                }),
                'aria-label': input.ariaLabel,
                role: input.role,
                'aria-details': teaserUuid ? `teaser-${teaserUuid}` : undefined,
            },
            listeners,
        },
    });
    // clang-format on
    if (input.content.kind === 'message') {
        syncStackTraceAriaLabel(target, input.content.toggle.hasStackTrace, input.content.toggle.stackTableState);
    }
};
class ObserveHoverButtonDirective extends AsyncDirective.AsyncDirective {
    #observedElement;
    constructor(partInfo) {
        super(partInfo);
        if (partInfo.type !== AsyncDirective.PartType.ELEMENT) {
            throw new Error('observeHoverButton directive must be used as an element directive.');
        }
    }
    update(part) {
        const element = part.element;
        if (this.#observedElement !== element) {
            if (this.#observedElement) {
                hoverButtonObserver.unobserve(this.#observedElement);
            }
            this.#observedElement = element;
            if (this.isConnected) {
                hoverButtonObserver.observe(element);
            }
        }
        return nothing;
    }
    render() {
        return nothing;
    }
    disconnected() {
        if (this.#observedElement) {
            hoverButtonObserver.unobserve(this.#observedElement);
        }
    }
    reconnected() {
        if (this.#observedElement) {
            hoverButtonObserver.observe(this.#observedElement);
        }
    }
}
const observeHoverButton = AsyncDirective.directive(ObserveHoverButtonDirective);
export const TABLE_ROW_VIEW = (input, _output, target) => {
    // clang-format off
    render(html `
    ${repeat(input.cells, cell => cell.columnId, cell => html `
      <td class="${cell.columnId}-column"
          jslog=${VisualLogging.tableCell().track({ click: true }).context(Platform.StringUtilities.toKebabCase(cell.columnId))}>
        ${cell.isRawText ? cell.content : html `<span class="console-message-nowrap-below">${cell.content}</span>`}
      </td>`)}
    <td class="corner" aria-hidden="true"></td>`, target);
    // clang-format on
};
class ConsoleTableDataGridNode extends DataGrid.SortableDataGrid.SortableDataGridNode {
    #cellSuppliers;
    #view;
    #element = null;
    #cells = [];
    constructor(cellSuppliers, view = TABLE_ROW_VIEW) {
        super();
        this.selectable = false;
        this.#cellSuppliers = cellSuppliers;
        this.#view = view;
    }
    createCells(element) {
        if (!this.dataGrid || !this.parent) {
            return;
        }
        this.#element = element;
        const onUpdate = () => this.#syncCellData();
        this.#cells = this.#cellSuppliers.map(supplier => supplier(onUpdate));
        this.#view({ cells: this.#cells }, undefined, element);
        this.#syncCellData();
    }
    #syncCellData() {
        if (!this.dataGrid || !this.#element) {
            return;
        }
        const tdElements = this.#element.querySelectorAll(':scope > td:not(.corner)');
        const columnsArray = this.dataGrid.visibleColumnsArray;
        const accessibleTextArray = [];
        for (let i = 0; i < columnsArray.length; ++i) {
            const column = columnsArray[i];
            const cell = tdElements[i];
            const hasValue = this.#cells[i]?.hasValue !== false;
            const text = hasValue ? (cell?.textContent ?? '') : '';
            this.data[column.id] = hasValue ? text : undefined;
            accessibleTextArray.push(`${column.title}: ${this.cellAccessibleTextMap.get(column.id) || text}`);
        }
        this.nodeAccessibleText = accessibleTextArray.join(', ');
    }
}
const TABLE_HOST_VIEW = (input, _output, shadowTarget) => {
    if (!input.dataGrid) {
        render(nothing, shadowTarget);
        return;
    }
    // clang-format off
    render(html `
    <style>${consoleViewStyles}</style>
    <style>${objectValueStyles}</style>
    <div
      class="vbox flex-auto"
      ${widget(DataGrid.DataGrid.DataGridWidget, { dataGrid: input.dataGrid, defaultFocused: false })}
      ${widgetRef(DataGrid.DataGrid.DataGridWidget, ensureWidgetCreated)}></div>`, shadowTarget);
    // clang-format on
};
class ConsoleTableHostWidget extends UI.Widget.Widget {
    #dataGrid;
    #view;
    constructor(element, view = TABLE_HOST_VIEW) {
        super(element, { useShadowDom: 'pure' });
        this.#view = view;
    }
    set dataGrid(dataGrid) {
        if (this.#dataGrid === dataGrid) {
            return;
        }
        this.#dataGrid = dataGrid;
        // Render synchronously so ConsoleViewport height measurement (stickToBottom)
        // and synchronous deepTextContent() readers see the table immediately.
        this.performUpdate();
    }
    wasShown() {
        super.wasShown();
        this.requestUpdate();
    }
    performUpdate() {
        this.#view({ dataGrid: this.#dataGrid }, undefined, this.contentElement);
    }
}
export class ConsoleViewMessage {
    message;
    linkifier;
    repeatCountInternal;
    closeGroupDecorationCount;
    consoleGroupInternal;
    // Re-formatting reuses these, so that the rendered parameters keep their
    // identity and async content isn't requested and rendered again.
    #remoteObjects = new WeakMap();
    #objectFunctionTitlePromises = new WeakMap();
    #functionParameterPromises = new WeakMap();
    messageResized;
    // The wrapper that contains consoleRowWrapper and other elements in a column.
    elementInternal;
    // The element that wraps console message elements in a row.
    consoleRowWrapper = null;
    previewFormatter;
    searchRegexInternal;
    traceExpanded;
    expandTrace;
    hasStackTrace;
    anchorElement;
    contentElementInternal;
    searchHighlightNodes;
    searchHighlightNodeChanges;
    isVisibleInternal;
    cachedHeight;
    messagePrefix;
    inSimilarGroup;
    lastInSimilarGroup;
    groupKeyInternal;
    requestResolver;
    issueResolver;
    #adjacentUserCommandResult = false;
    #view;
    #viewOutput = {};
    #teaserUuid = undefined;
    #teaserContext;
    #insight = null;
    #hoverMetricRecorded = false;
    #anchorLinkElement = undefined;
    #contentPrepared = false;
    #messageBody = nothing;
    #resolvedStackTrace = null;
    #stackTracePreview = null;
    /** Formatting Error#stack is asynchronous. Allow tests to wait for the result */
    #formatErrorStackPromiseForTest = Promise.resolve();
    constructor(consoleMessage, linkifier, requestResolver, issueResolver, onResize, view = DEFAULT_VIEW) {
        this.message = consoleMessage;
        this.#view = view;
        this.linkifier = linkifier;
        this.requestResolver = requestResolver;
        this.issueResolver = issueResolver;
        this.repeatCountInternal = 1;
        this.closeGroupDecorationCount = 0;
        this.messageResized = onResize;
        this.elementInternal = null;
        this.previewFormatter = new ObjectUI.RemoteObjectPreviewFormatter.RemoteObjectPreviewFormatter();
        this.searchRegexInternal = null;
        this.traceExpanded = false;
        this.expandTrace = null;
        this.hasStackTrace = false;
        this.anchorElement = null;
        this.contentElementInternal = null;
        this.searchHighlightNodes = [];
        this.searchHighlightNodeChanges = [];
        this.isVisibleInternal = false;
        this.cachedHeight = 0;
        this.messagePrefix = '';
        this.inSimilarGroup = false;
        this.lastInSimilarGroup = false;
        this.groupKeyInternal = '';
        this.consoleGroupInternal = null;
    }
    setInsight(insight) {
        if (this.elementInternal) {
            this.#insight = insight;
            this.performMessageUpdate();
        }
    }
    #onCloseInsight() {
        if (this.#insight === null) {
            return;
        }
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightClosed);
        this.#insight = null;
        this.performMessageUpdate();
    }
    #buildTeaserContext() {
        this.#teaserContext ??= {
            isForWarning: this.message.level === "warning" /* Protocol.Log.LogEntryLevel.Warning */,
            getHeaderText: () => this.toMessageTextString().substring(0, 70),
            buildPrompt: () => new PromptBuilder(this).buildPrompt(),
            executeAction: () => {
                UI.Context.Context.instance().setFlavor(ConsoleViewMessage, this);
                const action = UI.ActionRegistry.ActionRegistry.instance().getAction('explain.console-message.teaser');
                void action.execute();
            },
        };
        return this.#teaserContext;
    }
    element() {
        return this.toMessageElement();
    }
    wasShown() {
        this.isVisibleInternal = true;
        for (const nodeParam of this.#nodeParams()) {
            nodeParam.visible = true;
        }
        this.#stackTracePreview?.wasShown();
    }
    onResize() {
    }
    #nodeParams() {
        const hosts = this.elementInternal?.querySelectorAll('.console-node-param') ?? [];
        return [...hosts].map(host => UI.Widget.Widget.get(host)).filter(param => param instanceof ConsoleNodeParam);
    }
    willHide() {
        this.isVisibleInternal = false;
        this.cachedHeight = this.element().offsetHeight;
        for (const nodeParam of this.#nodeParams()) {
            nodeParam.visible = false;
        }
        this.#stackTracePreview?.willHide();
        if (this.#teaserUuid) {
            const result = this.#viewOutput.abortTeaserGeneration?.();
            if (result?.okToRemove) {
                this.#teaserUuid = undefined;
                this.performMessageUpdate();
            }
        }
    }
    isVisible() {
        return this.isVisibleInternal;
    }
    fastHeight() {
        if (this.cachedHeight) {
            return this.cachedHeight;
        }
        return this.approximateFastHeight();
    }
    approximateFastHeight() {
        return defaultConsoleRowHeight;
    }
    consoleMessage() {
        return this.message;
    }
    formatErrorStackPromiseForTest() {
        return this.#formatErrorStackPromiseForTest;
    }
    buildMessage() {
        let messageBody;
        let messageText = this.message.messageText;
        if (this.message.source === Common.Console.FrontendMessageSource.ConsoleAPI) {
            switch (this.message.type) {
                case "trace" /* Protocol.Runtime.ConsoleAPICalledEventType.Trace */:
                    messageBody = renderMessageText(this.format(this.message.parameters || ['console.trace']));
                    break;
                case "clear" /* Protocol.Runtime.ConsoleAPICalledEventType.Clear */: {
                    const keepLog = Common.Settings.Settings.instance().resolve(SDK.SDKSettings.preserveConsoleLogSettingDescriptor).get();
                    const clearText = keepLog ? i18nString(UIStrings.consoleclearWasPreventedDueTo) : i18nString(UIStrings.consoleWasCleared);
                    const clearTooltip = i18nString(UIStrings.clearAllMessagesWithS, {
                        PH1: String(UI.ShortcutRegistry.ShortcutRegistry.instance().shortcutTitleForAction('console.clear')),
                    });
                    messageBody = renderMessageText(html `${clearText}`, 'console-info', clearTooltip);
                    break;
                }
                case "dir" /* Protocol.Runtime.ConsoleAPICalledEventType.Dir */: {
                    const obj = this.message.parameters ? this.message.parameters[0] : undefined;
                    const args = ['%O', obj];
                    messageBody = renderMessageText(this.format(args));
                    break;
                }
                case "profile" /* Protocol.Runtime.ConsoleAPICalledEventType.Profile */:
                case "profileEnd" /* Protocol.Runtime.ConsoleAPICalledEventType.ProfileEnd */:
                    messageBody = renderMessageText(this.format([messageText]));
                    break;
                default: {
                    if (this.message.type === "assert" /* Protocol.Runtime.ConsoleAPICalledEventType.Assert */) {
                        this.messagePrefix = i18nString(UIStrings.assertionFailed);
                    }
                    if (this.message.parameters?.length === 1) {
                        const parameter = this.message.parameters[0];
                        if (typeof parameter !== 'string' && parameter.type === 'string') {
                            const value = parameter.value;
                            const runtimeModel = this.message.runtimeModel();
                            if (runtimeModel && Bindings.SymbolizedError.isErrorLike(value)) {
                                const remoteObj = this.#parameterToRemoteObject(parameter);
                                messageBody = renderMessageText(this.renderSymbolizedError(remoteObj));
                            }
                        }
                    }
                    if (!messageBody) {
                        const args = this.message.parameters || [messageText];
                        messageBody = renderMessageText(this.format(args));
                    }
                }
            }
        }
        else if (this.message.source === "network" /* Protocol.Log.LogEntrySource.Network */) {
            messageBody = renderMessageText(this.formatAsNetworkRequest() ?? this.format([messageText]));
        }
        else {
            const messageInParameters = this.message.parameters && messageText === this.message.parameters[0];
            // These terms are locked because the console message will not be translated anyway.
            if (this.message.source === "violation" /* Protocol.Log.LogEntrySource.Violation */) {
                messageText = i18nString(UIStrings.violationS, { PH1: messageText });
            }
            else if (this.message.source === "intervention" /* Protocol.Log.LogEntrySource.Intervention */) {
                messageText = i18nString(UIStrings.interventionS, { PH1: messageText });
            }
            else if (this.message.source === "deprecation" /* Protocol.Log.LogEntrySource.Deprecation */) {
                messageText = i18nString(UIStrings.deprecationS, { PH1: messageText });
            }
            const args = this.message.parameters ? [...this.message.parameters] : [messageText];
            if (messageInParameters) {
                args[0] = messageText;
            }
            messageBody = renderMessageText(this.format(args));
        }
        const anchorTemplate = this.buildMessageAnchor();
        return html `<span class="source-code">${anchorTemplate ?? nothing}${messageBody}</span>`;
    }
    formatAsNetworkRequest() {
        const request = Logs.NetworkLog.NetworkLog.requestForConsoleMessage(this.message);
        if (!request) {
            return null;
        }
        const renderRequestLink = () => Components.Linkifier.Linkifier.renderRevealable(request, request.url(), request.url(), { jslogContext: 'network-request', onRef: link => link.setAttribute(SELECTABLE_ATTRIBUTE, '') });
        if (this.message.level === "error" /* Protocol.Log.LogEntryLevel.Error */) {
            const statusText = request.getInferredStatusText();
            // clang-format off
            return html `${request.requestMethod} ${renderRequestLink()}${request.failed ? ` ${request.localizedFailDescription || ''}` : nothing}${request.statusCode !== 0 ? ` ${request.statusCode}` : nothing}${statusText ? ` (${statusText})` : nothing}`;
            // clang-format on
        }
        const messageText = this.message.messageText;
        if (messageText.length > getMaxTokenizableStringLength()) {
            return this.linkifyStringAsFragment(messageText);
        }
        const initiatorId = () => this.initiatorId();
        const parts = tokenizeAndLinkify(messageText, (text, url, lineNumber, columnNumber) => url === request.url() ?
            renderRequestLink() :
            Components.Linkifier.Linkifier.renderLinkifiedUrl(url, {
                text,
                lineNumber,
                columnNumber,
                initiatorId,
                onRef: link => link.setAttribute(SELECTABLE_ATTRIBUTE, ''),
            }));
        return html `${parts}`;
    }
    createAffectedResourceLinks() {
        const links = [];
        const affectedResources = this.message.getAffectedResources();
        if (affectedResources?.requestId) {
            const data = {
                affectedRequest: { requestId: affectedResources.requestId },
                requestResolver: this.requestResolver,
                displayURL: false,
            };
            links.push(html `<devtools-request-link-icon class="resource-links" .data=${data}></devtools-request-link-icon>`);
        }
        if (affectedResources?.issueId) {
            const data = {
                issueId: affectedResources.issueId,
                issueResolver: this.issueResolver,
            };
            links.push(html `<devtools-issue-link-icon class="resource-links" .data=${data}></devtools-issue-link-icon>`);
        }
        return links;
    }
    #getLinkifierMetric() {
        const request = Logs.NetworkLog.NetworkLog.requestForConsoleMessage(this.message);
        if (request?.resourceType().isStyleSheet()) {
            return Host.UserMetrics.Action.StyleSheetInitiatorLinkClicked;
        }
        return undefined;
    }
    buildMessageAnchor() {
        const anchorLink = this.#anchorLink();
        const affectedResourceLinks = this.createAffectedResourceLinks();
        // Append a space to prevent the anchor text from being glued to the console message when the user selects and copies the console messages.
        if (anchorLink) {
            return html `<span class="console-message-anchor">${anchorLink}${affectedResourceLinks.map(link => html ` ${link}`)} </span>`;
        }
        if (affectedResourceLinks.length) {
            return html `<span class="console-message-anchor">${affectedResourceLinks} </span>`;
        }
        return null;
    }
    /**
     * The link to the message's source location. It is created once per message, because the
     * `Linkifier` keeps it up to date as the location changes (e.g. when a source map loads).
     */
    #anchorLink() {
        if (this.#anchorLinkElement !== undefined) {
            return this.#anchorLinkElement;
        }
        const runtimeModel = this.message.runtimeModel();
        if (!runtimeModel) {
            return null;
        }
        const { stackFrameWithBreakpoint, scriptId, stackTrace, url, line, column } = this.message;
        const userMetric = this.#getLinkifierMetric();
        let anchorLink = null;
        if (stackFrameWithBreakpoint) {
            anchorLink = this.linkifier.maybeLinkifyConsoleCallFrame(runtimeModel.target(), stackFrameWithBreakpoint, {
                revealBreakpoint: true,
                userMetric,
            });
        }
        else if (scriptId) {
            anchorLink = this.linkifier.linkifyScriptLocation(runtimeModel.target(), scriptId, url || Platform.DevToolsPath.EmptyUrlString, line, { columnNumber: column, userMetric });
        }
        else if (stackTrace?.callFrames.length) {
            anchorLink = this.linkifier.linkifyStackTraceTopFrame(runtimeModel.target(), stackTrace);
        }
        else if (url && url !== 'undefined') {
            anchorLink = this.linkifier.linkifyScriptLocation(runtimeModel.target(), /* scriptId */ null, url, line, { columnNumber: column, userMetric });
        }
        if (anchorLink) {
            // Focus is handled by the viewport.
            anchorLink.tabIndex = -1;
            anchorLink.setAttribute(SELECTABLE_ATTRIBUTE, '');
        }
        this.#anchorLinkElement = anchorLink;
        return anchorLink;
    }
    #setUpStackTrace(runtimeModel) {
        // We debounce the trace expansion metric in case this was accidental.
        const DEBOUNCE_MS = 300;
        let debounce;
        this.expandTrace = (expand) => {
            if (expand) {
                debounce = window.setTimeout(() => {
                    Host.userMetrics.actionTaken(Host.UserMetrics.Action.TraceExpanded);
                }, DEBOUNCE_MS);
            }
            else {
                clearTimeout(debounce);
            }
            this.traceExpanded = expand;
            this.performMessageUpdate();
            UI.ARIAUtils.LiveAnnouncer.alert(expand ? i18nString(UIStrings.stackMessageExpanded) :
                i18nString(UIStrings.stackMessageCollapsed));
        };
        this.hasStackTrace = true;
        const stackTrace = this.message.stackTrace;
        if (stackTrace) {
            const stackTracePromise = Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance()
                .createStackTraceFromProtocolRuntime(stackTrace, runtimeModel.target())
                .then(resolved => {
                this.#resolvedStackTrace = resolved;
                this.performMessageUpdate();
                return this.#stackTracePreview?.updateComplete;
            });
            this.#formatErrorStackPromiseForTest =
                Promise.all([this.#formatErrorStackPromiseForTest, stackTracePromise]).then(() => { });
        }
    }
    #onToggleStackTrace = () => {
        const wrapper = this.contentElementInternal?.querySelector('.console-message-stack-trace-wrapper');
        if (UI.UIUtils.isEditing() || wrapper?.hasSelection()) {
            return false;
        }
        this.expandTrace?.(!this.traceExpanded);
        return true;
    };
    #onStackTracePreviewCreated = (preview) => {
        if (this.#stackTracePreview === preview) {
            return;
        }
        this.#stackTracePreview = preview;
        // The stack trace preview is a root widget, so it does not learn about the
        // message visibility from the widget hierarchy. Follow the message instead
        // (see wasShown/willHide) so that the preview does not stay alive through
        // the global listeners it registers while showing.
        if (!this.isVisibleInternal) {
            preview.willHide();
        }
    };
    isCommandResultMessage() {
        return false;
    }
    getContentTabIndex() {
        return undefined;
    }
    getExpandGroupIconName() {
        return undefined;
    }
    getOnGroupClick() {
        return undefined;
    }
    /** Builds the parts of the content that don't change when it re-renders. Called once. */
    prepareContent() {
        const runtimeModel = this.message.runtimeModel();
        const shouldIncludeTrace = Boolean(this.message.stackTrace) &&
            (this.message.source === "network" /* Protocol.Log.LogEntrySource.Network */ ||
                this.message.source === "violation" /* Protocol.Log.LogEntrySource.Violation */ ||
                this.message.level === "error" /* Protocol.Log.LogEntryLevel.Error */ ||
                this.message.level === "warning" /* Protocol.Log.LogEntryLevel.Warning */ ||
                this.message.type === "trace" /* Protocol.Runtime.ConsoleAPICalledEventType.Trace */);
        if (runtimeModel && shouldIncludeTrace) {
            this.#setUpStackTrace(runtimeModel);
        }
        this.#messageBody = this.buildMessage();
    }
    buildMessageContentVariant(stackTraceAriaLabel) {
        const isCommandResult = this.isCommandResultMessage();
        return {
            kind: 'message',
            isCommandResult,
            showCommandResultIcon: isCommandResult && this.message.level === "info" /* Protocol.Log.LogEntryLevel.Info */,
            contentTabIndex: this.getContentTabIndex(),
            toggle: {
                messageBody: this.#messageBody,
                hasStackTrace: this.hasStackTrace,
                stackTrace: this.#resolvedStackTrace,
                expanded: this.traceExpanded,
                stackTableState: stackTraceAriaLabel,
                onToggle: this.#onToggleStackTrace,
                onPreviewCreated: this.#onStackTracePreviewCreated,
            },
            expandStackTraceForTest: this.expandTrace ? () => this.expandTrace?.(true) : null,
        };
    }
    timestampInput() {
        const timestampsEnabled = Common.Settings.Settings.instance()
            .resolve(Settings.ConsoleSettings.consoleTimestampsEnabledSettingDescriptor)
            .get();
        if (!timestampsEnabled) {
            return undefined;
        }
        return {
            text: `${UI.UIUtils.formatTimestamp(this.message.timestamp, false)} `,
            tooltip: UI.UIUtils.formatTimestamp(this.message.timestamp, true),
        };
    }
    performMessageUpdate() {
        const element = this.elementInternal;
        if (!element) {
            return;
        }
        const firstRender = !this.#contentPrepared;
        if (firstRender) {
            this.#contentPrepared = true;
            this.prepareContent();
        }
        const currentHighlightIndex = this.searchHighlightNodes.findIndex(node => node.classList.contains(Highlighting.highlightedCurrentSearchResultClassName));
        // Search highlights change the DOM, so undo them before rendering and apply them again after.
        if (this.searchHighlightNodeChanges.length) {
            Highlighting.revertDomChanges(this.searchHighlightNodeChanges);
            this.searchHighlightNodes = [];
            this.searchHighlightNodeChanges = [];
        }
        const stackTableState = this.traceExpanded ? i18nString(UIStrings.stackMessageExpanded) : i18nString(UIStrings.stackMessageCollapsed);
        const totalNesting = this.nestingLevel();
        const nestingLevels = [];
        for (let i = 0; i < totalNesting; ++i) {
            nestingLevels.push(totalNesting - i <= this.closeGroupDecorationCount);
        }
        const { repeatCount, repeatCountBubbleType, repeatCountAriaLabel } = this.#computeRepeatCountState();
        const hoverButton = this.#computeHoverButton();
        if (hoverButton && !this.#hoverMetricRecorded) {
            this.#hoverMetricRecorded = true;
            Host.userMetrics.actionTaken(Host.UserMetrics.Action.InsightConsoleMessageShown);
        }
        const { wrapperClasses, ariaLabel, role } = this.#computeWrapperAttributes(this.#insight !== null);
        const input = {
            wrapperClasses,
            ariaLabel,
            role,
            teaserUuid: this.#teaserUuid,
            teaserContext: this.#teaserUuid ? this.#buildTeaserContext() : undefined,
            teaserInactive: this.#insight !== null,
            onKeyDown: this.#onKeyDown,
            onMouseEnter: this.#startTeaserGeneration,
            onFocusIn: this.#startTeaserGeneration,
            onMouseLeave: this.#abortTeaserGeneration,
            onFocusOut: this.#abortTeaserGeneration,
            onCloseInsight: this.#onCloseInsight.bind(this),
            onGroupClick: this.getOnGroupClick(),
            insight: this.#insight,
            inSimilarGroup: this.inSimilarGroup,
            lastInSimilarGroup: this.lastInSimilarGroup,
            nestingLevels,
            repeatCount,
            repeatCountBubbleType,
            repeatCountAriaLabel,
            expandGroupIconName: this.getExpandGroupIconName(),
            timestamp: this.timestampInput(),
            messageIcon: this.#messageIcon(),
            content: this.buildMessageContentVariant(stackTableState),
            hoverButton,
        };
        this.#view(input, this.#viewOutput, element);
        this.consoleRowWrapper = element.querySelector(':scope > .console-row-wrapper');
        this.contentElementInternal = this.consoleRowWrapper?.querySelector(':scope > .console-message, :scope > .console-user-command') ??
            null;
        this.anchorElement = this.contentElementInternal?.querySelector('.console-message-anchor') ?? null;
        this.afterMessageRender();
        if (this.searchRegexInternal) {
            this.setSearchRegex(this.searchRegexInternal);
            if (currentHighlightIndex >= 0 && currentHighlightIndex < this.searchHighlightNodes.length) {
                this.searchHighlightNodes[currentHighlightIndex].classList.add(Highlighting.highlightedCurrentSearchResultClassName);
            }
        }
        if (firstRender && this.hasStackTrace && this.message.type === "trace" /* Protocol.Runtime.ConsoleAPICalledEventType.Trace */ &&
            Common.Settings.Settings.instance()
                .resolve(Settings.ConsoleSettings.consoleTraceExpandSettingDescriptor)
                .get()) {
            this.expandTrace?.(true);
        }
    }
    afterMessageRender() {
    }
    format(rawParameters) {
        const parts = [];
        if (this.messagePrefix) {
            parts.push(html `<span>${this.messagePrefix}</span>`);
        }
        if (!rawParameters.length) {
            return html `${parts}`;
        }
        // Formatting code below assumes that parameters are all wrappers whereas frontend console
        // API allows passing arbitrary values as messages (strings, numbers, etc.). Wrap them here.
        let parameters = rawParameters.map(parameter => this.#parameterToRemoteObject(parameter));
        // There can be string log and string eval result. We distinguish between them based on message type.
        const shouldFormatMessage = SDK.RemoteObject.RemoteObject.type((parameters)[0]) === 'string' &&
            (this.message.type !== SDK.ConsoleModel.FrontendMessageType.Result ||
                this.message.level === "error" /* Protocol.Log.LogEntryLevel.Error */);
        // Multiple parameters with the first being a format string. Save unused substitutions.
        if (shouldFormatMessage) {
            const substitution = this.formatWithSubstitutionString(parameters[0].description, parameters.slice(1));
            parts.push(substitution.formatted);
            parameters = substitution.args;
            if (parameters.length) {
                parts.push(' ');
            }
        }
        // Single parameter, or unused substitutions from above.
        for (let i = 0; i < parameters.length; ++i) {
            // Inline strings when formatting.
            if (shouldFormatMessage && parameters[i].type === 'string') {
                parts.push(this.linkifyStringAsFragment(parameters[i].description || ''));
            }
            else {
                parts.push(this.formatParameter(parameters[i], false, true));
            }
            if (i < parameters.length - 1) {
                parts.push(' ');
            }
        }
        return html `${parts}`;
    }
    formatParameter(output, forceObjectFormat, includePreview) {
        if (output.customPreview()) {
            return html `${widget(ObjectUI.CustomPreviewComponent.CustomPreviewComponent, { object: output })}`;
        }
        const outputType = forceObjectFormat ? 'object' : (output.subtype || output.type);
        const typeClasses = `object-value-${outputType} source-code`;
        switch (outputType) {
            case 'error':
                return this.renderSymbolizedError(output, typeClasses);
            case 'function':
                return this.formatParameterAsFunction(output, includePreview, typeClasses);
            case 'array':
            case 'arraybuffer':
            case 'blob':
            case 'dataview':
            case 'generator':
            case 'iterator':
            case 'map':
            case 'object':
            case 'promise':
            case 'proxy':
            case 'set':
            case 'typedarray':
            case 'wasmvalue':
            case 'weakmap':
            case 'weakset':
            case 'webassemblymemory':
                return this.formatParameterAsObject(output, includePreview, typeClasses);
            case 'node':
                return output.isNode() ? this.formatParameterAsNode(output, typeClasses) :
                    this.formatParameterAsObject(output, false, typeClasses);
            case 'trustedtype':
                return this.formatParameterAsObject(output, false, typeClasses);
            case 'string':
                return this.formatParameterAsString(output, typeClasses);
            case 'boolean':
            case 'date':
            case 'null':
            case 'number':
            case 'regexp':
            case 'symbol':
            case 'undefined':
            case 'bigint':
                return this.formatParameterAsValue(output, typeClasses);
            default:
                console.error(`Tried to format remote object of unknown type ${outputType}.`);
                return this.formatParameterAsValue(output, typeClasses);
        }
    }
    formatParameterAsValue(obj, extraClasses = '') {
        const description = obj.description || '';
        const classes = extraClasses || undefined;
        // clang-format off
        return html `<span
      class=${ifDefined(classes)}
      @contextmenu=${this.contextMenuEventFired.bind(this, obj)}>${description.length > getMaxTokenizableStringLength()
            ? widget(ObjectUI.ObjectPropertiesSection.ExpandableTextPropertyValue, {
                text: description,
                maxLength: getLongStringVisibleLength(),
            })
            : description}</span>`;
        // clang-format on
    }
    formatParameterAsTrustedType(obj) {
        return html `<span>${`${obj.className} `}<span class="object-value-string">${this.formatParameterAsString(obj)}</span></span>`;
    }
    formatParameterAsObject(obj, includePreview, extraClasses = '') {
        const isExpandable = Boolean(obj.hasChildren && !obj.customPreview());
        const renderTitleSpan = (extraSpanClasses = '', withContextMenu = false, filterChanged = false, includeNullOrUndefinedValues = true) => {
            const showPreview = Boolean((includePreview || filterChanged) && obj.preview);
            const spanClasses = [
                'console-object',
                showPreview ? 'console-object-preview' : '',
                !showPreview && obj.type === 'function' ? 'object-value-function' : '',
                extraSpanClasses,
            ].filter(Boolean).join(' ');
            let inner;
            if (showPreview && obj.preview) {
                inner = html `${this.previewFormatter.renderObjectPreview(obj.preview, includeNullOrUndefinedValues)}${ObjectUI.ObjectPropertiesSection.getMemoryIcon(obj)}`;
            }
            else if (obj.type === 'function') {
                inner = html `${until(this.#getObjectFunctionTitlePromise(obj))}`;
            }
            else if (obj.subtype === 'trustedtype') {
                inner = this.formatParameterAsTrustedType(obj);
            }
            else {
                inner = obj.description || '';
            }
            // clang-format off
            return html `<span
            tabindex="-1"
            class=${spanClasses}
            @contextmenu=${withContextMenu ? this.contextMenuEventFired.bind(this, obj) : nothing}>${inner}</span>`;
            // clang-format on
        };
        if (!isExpandable) {
            return renderTitleSpan(extraClasses, true);
        }
        const noteTitle = this.message.type === SDK.ConsoleModel.FrontendMessageType.QueryObjectResult ?
            i18nString(UIStrings.thisValueWillNotBeCollectedUntil) :
            i18nString(UIStrings.thisValueWasEvaluatedUponFirst);
        const sectionTitle = ({ filterChanged, includeNullOrUndefinedValues, }) => {
            return html `<style>${consoleViewStyles}</style>${renderTitleSpan('', false, filterChanged, includeNullOrUndefinedValues)}<span
          class="object-state-note info-note" title=${noteTitle}></span>`;
        };
        // clang-format off
        return html `<span class=${ifDefined(extraClasses || undefined)}><devtools-widget
      class="console-view-object-properties-section"
      data-console-selectable=${"object" /* SelectableKind.OBJECT */}
      ${widget(ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget, {
            root: obj,
            title: sectionTitle,
            linkifier: this.linkifier,
            onTreeResized: this.#onTreeResized,
            autoExpandSingleChildChain: true,
            enableInlineFilter: true,
        })}
      ${widgetRef(ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget, ensureWidgetCreated)}></devtools-widget></span>`;
        // clang-format on
    }
    formatParameterAsFunction(originalFunction, includePreview, extraClasses = '') {
        const previewKey = Boolean(includePreview);
        let byPreview = this.#functionParameterPromises.get(originalFunction);
        if (!byPreview) {
            byPreview = new Map();
            this.#functionParameterPromises.set(originalFunction, byPreview);
        }
        let promise = byPreview.get(previewKey);
        if (!promise) {
            promise = SDK.RemoteObject.RemoteFunction.objectAsFunction(originalFunction)
                .targetFunction()
                .then(async (targetFunction) => {
                const fnTemplate = await ObjectUI.ObjectPropertiesSection.formatObjectAsFunction(targetFunction, true, includePreview);
                const isBound = targetFunction !== originalFunction;
                // clang-format off
                return html `<span
                        @contextmenu=${this.contextMenuEventFired.bind(this, originalFunction)}>${fnTemplate}${isBound
                    ? html `<span
                              class="object-state-note info-note"
                              title=${i18nString(UIStrings.functionWasResolvedFromBound)}></span>`
                    : nothing}</span>`;
                // clang-format on
            });
            byPreview.set(previewKey, promise);
        }
        void promise.then(() => {
            queueMicrotask(() => this.formattedParameterAsFunctionForTest());
        });
        return html `<span class=${ifDefined(extraClasses || undefined)}>${until(promise)}</span>`;
    }
    // Sniffed in web_tests and unit tests.
    formattedParameterAsFunctionForTest() {
    }
    #parameterToRemoteObject(parameter) {
        const toRemoteObject = parameterToRemoteObject(this.message.runtimeModel());
        if (typeof parameter !== 'object' || parameter instanceof SDK.RemoteObject.RemoteObject) {
            return toRemoteObject(parameter);
        }
        let remoteObject = this.#remoteObjects.get(parameter);
        if (!remoteObject) {
            remoteObject = toRemoteObject(parameter);
            this.#remoteObjects.set(parameter, remoteObject);
        }
        return remoteObject;
    }
    #getObjectFunctionTitlePromise(obj) {
        let promise = this.#objectFunctionTitlePromises.get(obj);
        if (!promise) {
            promise = ObjectUI.ObjectPropertiesSection.formatObjectAsFunction(obj, false);
            this.#objectFunctionTitlePromises.set(obj, promise);
        }
        return promise;
    }
    #onTreeResized = (element) => {
        this.messageResized({ data: element });
    };
    contextMenuEventFired(obj, event) {
        const contextMenu = new UI.ContextMenu.ContextMenu(event);
        contextMenu.appendApplicableItems(obj);
        void contextMenu.show();
    }
    renderPropertyPreviewOrAccessor(object, property, propertyPath, onUpdate) {
        if (property.type === 'accessor') {
            return this.formatAsAccessorProperty(object, propertyPath.map(prop => prop.name.toString()), onUpdate);
        }
        return this.renderPropertyPreview(property.type, 'subtype' in property ? property.subtype : undefined, null, property.value);
    }
    formatParameterAsNode(remoteObject, extraClasses = '') {
        // clang-format off
        return html `<span class=${`console-node-param ${extraClasses}`}
      ${widget(ConsoleNodeParam, {
            remoteObject,
            visible: this.isVisibleInternal,
            renderFallback: this.#renderNodeParamFallback,
            onDimensionChange: this.#onNodeParamResized,
            onNodeResolved: this.#onNodeParamResolved,
        })}
      ${widgetRef(ConsoleNodeParam, ensureWidgetCreated)}></span>`;
        // clang-format on
    }
    #renderNodeParamFallback = (object) => this.formatParameterAsObject(object, false);
    #onNodeParamResized = (element) => {
        this.messageResized({ data: element });
    };
    #onNodeParamResolved = () => {
        this.formattedParameterAsNodeForTest();
    };
    // Sniffed in web_tests.
    formattedParameterAsNodeForTest() {
    }
    formatParameterAsString(output, extraClasses = '') {
        const description = output.description ?? '';
        const text = Platform.StringUtilities.formatAsJSLiteral(description);
        // clang-format off
        return html `<span
      class=${ifDefined(extraClasses || undefined)}
      @contextmenu=${this.contextMenuEventFired.bind(this, output)}>${this.linkifyStringAsFragment(text)}</span>`;
        // clang-format on
    }
    renderSymbolizedError(errorRemoteObject, extraClasses = '') {
        // clang-format off
        return html `<devtools-widget class=${ifDefined(extraClasses || undefined)}
      ${widget(ConsoleErrorParam, { exceptionDetails: this.message.exceptionDetails, remoteObject: errorRemoteObject })}
      ${widgetRef(ConsoleErrorParam, errorParam => {
            this.#formatErrorStackPromiseForTest =
                Promise.all([this.#formatErrorStackPromiseForTest, errorParam.symbolizedForTest]).then(() => { });
        })}></devtools-widget>`;
        // clang-format on
    }
    renderPropertyPreview(type, subtype, className, description) {
        return this.previewFormatter.renderPropertyPreview(type, subtype, className, description);
    }
    formatAsAccessorProperty(object, propertyPath, onUpdate) {
        // clang-format off
        return html `<span
      ${widget(ConsoleAccessorParam, {
            object,
            propertyPath,
            renderResult: this.#renderAccessorResult,
            onContentChanged: onUpdate,
        })}
      ${widgetRef(ConsoleAccessorParam, widget => {
            if (onUpdate) {
                widget.performUpdate();
            }
        })}></span>`;
        // clang-format on
    }
    #renderAccessorResult = (result) => {
        const resultObj = result.object;
        if (!resultObj) {
            return null;
        }
        if (result.wasThrown) {
            return html `<span title=${ifDefined(resultObj.description)}>${i18nString(UIStrings.exception)}</span>`;
        }
        // Make a PropertyPreview from the RemoteObject similar to the backend logic.
        const maxLength = 100;
        const type = resultObj.type;
        const subtype = resultObj.subtype;
        let description = '';
        if (type !== 'function' && resultObj.description) {
            if (type === 'string' || subtype === 'regexp' || subtype === 'trustedtype') {
                description = Platform.StringUtilities.trimMiddle(resultObj.description, maxLength);
            }
            else {
                description = Platform.StringUtilities.trimEndWithMaxLength(resultObj.description, maxLength);
            }
        }
        return this.renderPropertyPreview(type, subtype, resultObj.className, description);
    };
    formatWithSubstitutionString(formatString, parameters) {
        const currentStyle = new Map();
        const parts = [];
        const { tokens, args } = format(formatString, parameters);
        for (const token of tokens) {
            switch (token.type) {
                case 'generic': {
                    parts.push(this.formatParameter(token.value, true /* force */, false /* includePreview */));
                    break;
                }
                case 'optimal': {
                    parts.push(this.formatParameter(token.value, false /* force */, true /* includePreview */));
                    break;
                }
                case 'string': {
                    if (currentStyle.size === 0) {
                        parts.push(this.linkifyStringAsFragment(token.value));
                    }
                    else {
                        const lines = token.value.split('\n');
                        const style = {
                            contain: 'paint',
                            display: 'inline-block',
                            'max-width': '100%',
                        };
                        for (const [property, { value, priority }] of currentStyle) {
                            style[property] = priority ? `${value} !${priority}` : value;
                        }
                        for (let i = 0; i < lines.length; i++) {
                            if (i > 0) {
                                parts.push(html `<br>`);
                            }
                            parts.push(html `<span style=${styleMap(style)}>${this.linkifyStringAsFragment(lines[i])}</span>`);
                        }
                    }
                    break;
                }
                case 'style':
                    // Make sure that allowed properties do not interfere with link visibility.
                    updateStyle(currentStyle, token.value);
                    break;
            }
        }
        return { formatted: html `${parts}`, args };
    }
    matchesFilterRegex(regexObject) {
        regexObject.lastIndex = 0;
        const contentElement = this.contentElement();
        const anchorText = this.anchorElement ? this.anchorElement.deepTextContent() : '';
        return (Boolean(anchorText) && regexObject.test(anchorText.trim())) ||
            regexObject.test(contentElement.deepTextContent().slice(anchorText.length));
    }
    matchesFilterText(filter) {
        const text = this.contentElement().deepTextContent() + this.message.messageText;
        return text.toLowerCase().includes(filter.toLowerCase());
    }
    updateTimestamp() {
        this.performMessageUpdate();
    }
    nestingLevel() {
        let nestingLevel = 0;
        for (let group = this.consoleGroup(); group !== null; group = group.consoleGroup()) {
            nestingLevel++;
        }
        return nestingLevel;
    }
    setConsoleGroup(group) {
        // TODO(crbug.com/1477675): Figure out why `this.consoleGroupInternal` is
        //     not null here and add an assertion.
        this.consoleGroupInternal = group;
    }
    clearConsoleGroup() {
        this.consoleGroupInternal = null;
    }
    consoleGroup() {
        return this.consoleGroupInternal;
    }
    isTraceExpanded() {
        return this.traceExpanded;
    }
    isExpandableTrace() {
        return this.hasStackTrace;
    }
    setTraceExpanded(expanded) {
        if (this.expandTrace && this.traceExpanded !== expanded) {
            this.expandTrace(expanded);
        }
    }
    setInSimilarGroup(inSimilarGroup, isLast) {
        const lastInSimilarGroup = inSimilarGroup && Boolean(isLast);
        if (this.inSimilarGroup === inSimilarGroup && this.lastInSimilarGroup === lastInSimilarGroup) {
            return;
        }
        this.inSimilarGroup = inSimilarGroup;
        this.lastInSimilarGroup = lastInSimilarGroup;
        this.performMessageUpdate();
    }
    isLastInSimilarGroup() {
        return Boolean(this.inSimilarGroup) && Boolean(this.lastInSimilarGroup);
    }
    resetCloseGroupDecorationCount() {
        if (!this.closeGroupDecorationCount) {
            return;
        }
        this.closeGroupDecorationCount = 0;
        this.performMessageUpdate();
    }
    incrementCloseGroupDecorationCount() {
        ++this.closeGroupDecorationCount;
        this.performMessageUpdate();
    }
    get selectableChildren() {
        return collectSelectableChildren(this.elementInternal);
    }
    focusedChildIndex() {
        return this.selectableChildren.findIndex(child => child.element.hasFocus());
    }
    #onKeyDown = (key) => {
        if (UI.UIUtils.isEditing() || !this.elementInternal) {
            return false;
        }
        return this.maybeHandleOnKeyDown(new KeyboardEvent('keydown', { key }));
    };
    maybeHandleOnKeyDown(event) {
        // Handle trace expansion.
        const focusedChildIndex = this.focusedChildIndex();
        const isWrapperFocused = focusedChildIndex === -1;
        if (this.expandTrace && isWrapperFocused) {
            if ((event.key === 'ArrowLeft' && this.traceExpanded) || (event.key === 'ArrowRight' && !this.traceExpanded)) {
                this.expandTrace(!this.traceExpanded);
                return true;
            }
        }
        if (!this.selectableChildren.length) {
            return false;
        }
        if (event.key === 'ArrowLeft') {
            this.elementInternal?.focus();
            return true;
        }
        if (event.key === 'ArrowRight') {
            if (isWrapperFocused && this.selectNearestVisibleChild(0)) {
                return true;
            }
        }
        if (event.key === 'ArrowUp') {
            const firstVisibleChild = this.nearestVisibleChild(0);
            if (firstVisibleChild && this.selectableChildren[focusedChildIndex]?.element === firstVisibleChild.element) {
                this.elementInternal?.focus();
                return true;
            }
            if (this.selectNearestVisibleChild(focusedChildIndex - 1, true /* backwards */)) {
                return true;
            }
        }
        if (event.key === 'ArrowDown') {
            if (isWrapperFocused && this.selectNearestVisibleChild(0)) {
                return true;
            }
            if (!isWrapperFocused && this.selectNearestVisibleChild(focusedChildIndex + 1)) {
                return true;
            }
        }
        return false;
    }
    selectNearestVisibleChild(fromIndex, backwards) {
        const nearestChild = this.nearestVisibleChild(fromIndex, backwards);
        if (nearestChild) {
            nearestChild.forceSelect();
            return true;
        }
        return false;
    }
    nearestVisibleChild(fromIndex, backwards) {
        const children = this.selectableChildren;
        const childCount = children.length;
        if (fromIndex < 0 || fromIndex >= childCount) {
            return null;
        }
        const direction = backwards ? -1 : 1;
        let index = fromIndex;
        while (!children[index].element.offsetParent) {
            index += direction;
            if (index < 0 || index >= childCount) {
                return null;
            }
        }
        return children[index];
    }
    focusLastChildOrSelf() {
        if (this.elementInternal &&
            !this.selectNearestVisibleChild(this.selectableChildren.length - 1, true /* backwards */)) {
            this.elementInternal.focus();
        }
    }
    setContentElement(element) {
        console.assert(!this.contentElementInternal, 'Cannot set content element twice');
        this.contentElementInternal = element;
    }
    getContentElement() {
        return this.contentElementInternal;
    }
    contentElement() {
        if (this.contentElementInternal) {
            return this.contentElementInternal;
        }
        const messageElement = this.toMessageElement();
        return this.contentElementInternal ?? messageElement;
    }
    #startTeaserGeneration = () => {
        if (!this.elementInternal) {
            return;
        }
        if (this.shouldShowTeaser()) {
            if (!this.#teaserUuid) {
                this.#teaserUuid = crypto.randomUUID();
                this.performMessageUpdate();
            }
            this.#viewOutput.maybeGenerateTeaser?.();
        }
        else if (this.#teaserUuid) { // Removes teaser if preferences have changed
            this.#teaserUuid = undefined;
            this.performMessageUpdate();
        }
    };
    #abortTeaserGeneration = () => {
        if (this.#teaserUuid) {
            const result = this.#viewOutput.abortTeaserGeneration?.();
            if (result?.okToRemove) {
                this.#teaserUuid = undefined;
                this.performMessageUpdate();
            }
        }
    };
    toMessageElement() {
        if (this.elementInternal) {
            return this.elementInternal;
        }
        this.elementInternal = document.createElement('div');
        elementToMessage.set(this.elementInternal, this);
        this.updateMessageElement();
        return this.elementInternal;
    }
    updateMessageElement() {
        this.performMessageUpdate();
    }
    shouldShowInsights() {
        if (this.message.source === Common.Console.FrontendMessageSource.ConsoleAPI &&
            this.message.stackTrace?.callFrames[0]?.url === '') {
            // Do not show insights for direct calls to Console APIs from within DevTools Console.
            return false;
        }
        if (this.message.messageText === '' || this.message.source === Common.Console.FrontendMessageSource.SELF_XSS) {
            return false;
        }
        return this.message.level === "error" /* Protocol.Log.LogEntryLevel.Error */ ||
            this.message.level === "warning" /* Protocol.Log.LogEntryLevel.Warning */;
    }
    shouldShowTeaser() {
        if (!this.shouldShowInsights()) {
            return false;
        }
        if (!Common.Settings.Settings.instance()
            .resolve(Settings.ConsoleSettings.consoleInsightTeasersEnabledSettingDescriptor)
            .get() ||
            !AiUtilsModel.BuiltInAi.BuiltInAi.instance().isEventuallyAvailable()) {
            return false;
        }
        const devtoolsLocale = i18n.DevToolsLocale.DevToolsLocale.instance();
        if (!devtoolsLocale.locale.startsWith('en-')) {
            return false;
        }
        return true;
    }
    getExplainLabel() {
        if (this.message.level === "error" /* Protocol.Log.LogEntryLevel.Error */) {
            return i18nString(UIStrings.explainThisError);
        }
        if (this.message.level === "warning" /* Protocol.Log.LogEntryLevel.Warning */) {
            return i18nString(UIStrings.explainThisWarning);
        }
        return i18nString(UIStrings.explainThisMessage);
    }
    #getExplainAriaLabel() {
        if (this.message.level === "error" /* Protocol.Log.LogEntryLevel.Error */) {
            return i18nString(UIStrings.explainThisErrorWithAI);
        }
        if (this.message.level === "warning" /* Protocol.Log.LogEntryLevel.Warning */) {
            return i18nString(UIStrings.explainThisWarningWithAI);
        }
        return i18nString(UIStrings.explainThisMessageWithAI);
    }
    getExplainActionId() {
        if (this.message.level === "error" /* Protocol.Log.LogEntryLevel.Error */) {
            return EXPLAIN_CONTEXT_ERROR_ACTION_ID;
        }
        if (this.message.level === "warning" /* Protocol.Log.LogEntryLevel.Warning */) {
            return EXPLAIN_CONTEXT_WARNING_ACTION_ID;
        }
        return EXPLAIN_CONTEXT_OTHER_ACTION_ID;
    }
    shouldRenderAsWarning() {
        return (this.message.level === "verbose" /* Protocol.Log.LogEntryLevel.Verbose */ ||
            this.message.level === "info" /* Protocol.Log.LogEntryLevel.Info */) &&
            (this.message.source === "violation" /* Protocol.Log.LogEntrySource.Violation */ ||
                this.message.source === "deprecation" /* Protocol.Log.LogEntrySource.Deprecation */ ||
                this.message.source === "intervention" /* Protocol.Log.LogEntrySource.Intervention */ ||
                this.message.source === "recommendation" /* Protocol.Log.LogEntrySource.Recommendation */);
    }
    #computeWrapperAttributes(hasInsight) {
        const wrapperClasses = ['console-message-wrapper'];
        if (this.message.isGroupStartMessage()) {
            wrapperClasses.push('console-group-title');
        }
        if (this.message.source === Common.Console.FrontendMessageSource.ConsoleAPI) {
            wrapperClasses.push('console-from-api');
        }
        let ariaLabel;
        let role;
        switch (this.message.level) {
            case "verbose" /* Protocol.Log.LogEntryLevel.Verbose */:
                wrapperClasses.push('console-verbose-level');
                ariaLabel = this.text;
                break;
            case "info" /* Protocol.Log.LogEntryLevel.Info */:
                wrapperClasses.push('console-info-level');
                if (this.message.type === SDK.ConsoleModel.FrontendMessageType.System) {
                    wrapperClasses.push('console-system-type');
                }
                ariaLabel = this.text;
                break;
            case "warning" /* Protocol.Log.LogEntryLevel.Warning */:
                wrapperClasses.push('console-warning-level');
                role = 'log';
                ariaLabel = this.text;
                break;
            case "error" /* Protocol.Log.LogEntryLevel.Error */:
                wrapperClasses.push('console-error-level');
                role = 'log';
                ariaLabel = this.text;
                break;
        }
        if (this.shouldRenderAsWarning() && !wrapperClasses.includes('console-warning-level')) {
            wrapperClasses.push('console-warning-level');
        }
        if (this.#adjacentUserCommandResult) {
            wrapperClasses.push('console-adjacent-user-command-result');
        }
        if (hasInsight) {
            wrapperClasses.push('has-insight');
        }
        return { wrapperClasses, ariaLabel, role };
    }
    #computeRepeatCountState() {
        const repeatCount = this.repeatCountInternal;
        let repeatCountBubbleType = 'info';
        switch (this.message.level) {
            case "warning" /* Protocol.Log.LogEntryLevel.Warning */:
                repeatCountBubbleType = 'warning';
                break;
            case "error" /* Protocol.Log.LogEntryLevel.Error */:
                repeatCountBubbleType = 'error';
                break;
            case "verbose" /* Protocol.Log.LogEntryLevel.Verbose */:
                repeatCountBubbleType = 'verbose';
                break;
        }
        if (this.shouldRenderAsWarning()) {
            repeatCountBubbleType = 'warning';
        }
        let repeatCountAriaLabel;
        if (repeatCount > 1) {
            if (this.message.level === "warning" /* Protocol.Log.LogEntryLevel.Warning */) {
                repeatCountAriaLabel = i18nString(UIStrings.warningS, { n: repeatCount });
            }
            else if (this.message.level === "error" /* Protocol.Log.LogEntryLevel.Error */) {
                repeatCountAriaLabel = i18nString(UIStrings.errorS, { n: repeatCount });
            }
            else {
                repeatCountAriaLabel = i18nString(UIStrings.repeatS, { n: repeatCount });
            }
        }
        return { repeatCount, repeatCountBubbleType, repeatCountAriaLabel };
    }
    #computeHoverButton() {
        if (!UI.ActionRegistry.ActionRegistry.instance().hasAction(EXPLAIN_HOVER_ACTION_ID) || !this.shouldShowInsights()) {
            return undefined;
        }
        return {
            label: this.getExplainLabel(),
            ariaLabel: this.#getExplainAriaLabel(),
            onClick: () => {
                UI.Context.Context.instance().setFlavor(ConsoleViewMessage, this);
                const action = UI.ActionRegistry.ActionRegistry.instance().getAction(EXPLAIN_HOVER_ACTION_ID);
                void action.execute();
            },
        };
    }
    #messageIcon() {
        if (this.message.level === "warning" /* Protocol.Log.LogEntryLevel.Warning */) {
            return { name: 'warning-filled', accessibleName: i18nString(UIStrings.warning) };
        }
        if (this.message.level === "error" /* Protocol.Log.LogEntryLevel.Error */) {
            return { name: 'cross-circle-filled', accessibleName: i18nString(UIStrings.error) };
        }
        if (this.message.originatesFromLogpoint) {
            return { name: 'console-logpoint', accessibleName: i18nString(UIStrings.logpoint) };
        }
        if (this.message.originatesFromConditionalBreakpoint) {
            return { name: 'console-conditional-breakpoint', accessibleName: i18nString(UIStrings.cndBreakpoint) };
        }
        return undefined;
    }
    setAdjacentUserCommandResult(adjacentUserCommandResult) {
        if (this.#adjacentUserCommandResult === adjacentUserCommandResult) {
            return;
        }
        this.#adjacentUserCommandResult = adjacentUserCommandResult;
        this.performMessageUpdate();
    }
    repeatCount() {
        return this.repeatCountInternal || 1;
    }
    resetIncrementRepeatCount() {
        if (this.repeatCountInternal === 1) {
            return;
        }
        this.repeatCountInternal = 1;
        this.performMessageUpdate();
    }
    incrementRepeatCount() {
        this.repeatCountInternal++;
        this.showRepeatCountElement();
    }
    setRepeatCount(repeatCount) {
        if (this.repeatCountInternal === repeatCount) {
            return;
        }
        this.repeatCountInternal = repeatCount;
        this.showRepeatCountElement();
    }
    showRepeatCountElement() {
        this.performMessageUpdate();
    }
    get text() {
        return this.message.messageText;
    }
    toString() {
        return Components.Linkifier.Linkifier.untruncatedTextContent(this.contentElement());
    }
    toExportString() {
        const lines = [];
        const messageContent = this.toString();
        for (let i = 0; i < this.repeatCount(); ++i) {
            lines.push(messageContent);
        }
        return lines.join('\n');
    }
    toMessageTextString() {
        const root = this.contentElement();
        const consoleText = root.querySelector('.console-message-text');
        if (consoleText) {
            return consoleText.deepTextContent().trim();
        }
        // Fallback to SDK's message text.
        return this.consoleMessage().messageText;
    }
    setSearchRegex(regex) {
        if (this.searchHighlightNodeChanges?.length) {
            Highlighting.revertDomChanges(this.searchHighlightNodeChanges);
        }
        this.searchRegexInternal = regex;
        this.searchHighlightNodes = [];
        this.searchHighlightNodeChanges = [];
        if (!this.searchRegexInternal) {
            return;
        }
        const text = this.contentElement().deepTextContent();
        let match;
        this.searchRegexInternal.lastIndex = 0;
        const sourceRanges = [];
        while ((match = this.searchRegexInternal.exec(text)) && match[0]) {
            sourceRanges.push(new TextUtils.TextRange.SourceRange(match.index, match[0].length));
        }
        if (sourceRanges.length) {
            this.searchHighlightNodes = Highlighting.highlightRangesWithStyleClass(this.contentElement(), sourceRanges, Highlighting.highlightedSearchResultClassName, this.searchHighlightNodeChanges);
        }
    }
    searchRegex() {
        return this.searchRegexInternal;
    }
    searchCount() {
        return this.searchHighlightNodes.length;
    }
    searchHighlightNode(index) {
        return this.searchHighlightNodes[index];
    }
    static linkifyWithCustomLinkifier(string, linkifier) {
        if (string.length > getMaxTokenizableStringLength()) {
            const propertyValue = new ObjectUI.ObjectPropertiesSection.ExpandableTextPropertyValue();
            propertyValue.text = string;
            propertyValue.maxLength = getLongStringVisibleLength();
            return propertyValue;
        }
        const container = document.createDocumentFragment();
        for (const item of tokenizeAndLinkify(string, linkifier)) {
            container.appendChild(typeof item === 'string' ? document.createTextNode(item) : item);
        }
        return container;
    }
    /**
     * The frame or worker that this message came from, which the browser attributes opening one of the message's
     * URLs in a new tab to; see {@link Components.Linkifier.openInNewTabInitiatorId}. That is the frame of the
     * request for messages about a request, and the frame of the execution context otherwise, as long as that
     * context still exists. Messages whose context is gone (e.g. from a document that has since been navigated
     * away from, kept with "Preserve log") are not attributed to anything. Determined when a link is opened rather
     * than when the message is rendered, as the context may be destroyed in between.
     */
    initiatorId() {
        const requestId = this.message.getAffectedResources()?.requestId;
        if (requestId) {
            const [request] = Logs.NetworkLog.NetworkLog.instance().requestsForId(requestId);
            if (request) {
                return Components.Linkifier.openInNewTabInitiatorId(request);
            }
        }
        const executionContext = this.message.runtimeModel()?.executionContext(this.message.getExecutionContextId());
        return executionContext ? Components.Linkifier.openInNewTabInitiatorId(executionContext) : undefined;
    }
    linkifyStringAsFragment(string) {
        if (string.length > getMaxTokenizableStringLength()) {
            return html `${widget(ObjectUI.ObjectPropertiesSection.ExpandableTextPropertyValue, {
                text: string,
                maxLength: getLongStringVisibleLength(),
            })}`;
        }
        const initiatorId = () => this.initiatorId();
        const parts = tokenizeAndLinkify(string, (text, url, lineNumber, columnNumber) => Components.Linkifier.Linkifier.renderLinkifiedUrl(url, { text, lineNumber, columnNumber, initiatorId, onRef: link => link.setAttribute(SELECTABLE_ATTRIBUTE, '') }));
        return html `${parts}`;
    }
    groupKey() {
        if (!this.groupKeyInternal) {
            this.groupKeyInternal = this.message.groupCategoryKey() + ':' + this.groupTitle();
        }
        return this.groupKeyInternal;
    }
    groupTitle() {
        const tokens = tokenizeMessageText(this.message.messageText);
        const result = tokens.reduce((acc, token) => {
            let text = token.text;
            if (token.type === 'url') {
                text = i18nString(UIStrings.url);
            }
            else if (token.type === 'time') {
                text = i18nString(UIStrings.tookNms);
            }
            else if (token.type === 'event') {
                text = i18nString(UIStrings.someEvent);
            }
            else if (token.type === 'milestone') {
                text = i18nString(UIStrings.Mxx);
            }
            else if (token.type === 'autofill') {
                text = i18nString(UIStrings.attribute);
            }
            return acc + text;
        }, '');
        return result.replace(/[%]o/g, '');
    }
}
let tokenizerRegexes = null;
let tokenizerTypes = null;
function getOrCreateTokenizers() {
    if (!tokenizerRegexes || !tokenizerTypes) {
        const controlCodes = '\\u0000-\\u0020\\u007f-\\u009f';
        const linkStringRegex = new RegExp('(?:[a-zA-Z][a-zA-Z0-9+.-]{2,}:\\/\\/|data:|www\\.)[^\\s' + controlCodes + '"]{2,}[^\\s' + controlCodes +
            '"\')}\\],:;.!?]', 'u');
        const pathLineRegex = /(?:\/[\w\.-]*)+\:[\d]+/;
        const timeRegex = /took [\d]+ms/;
        const eventRegex = /'\w+' event/;
        const milestoneRegex = /\sM[6-7]\d/;
        const autofillRegex = /\(suggested: \"[\w-]+\"\)/;
        const handlers = new Map();
        handlers.set(linkStringRegex, 'url');
        handlers.set(pathLineRegex, 'url');
        handlers.set(timeRegex, 'time');
        handlers.set(eventRegex, 'event');
        handlers.set(milestoneRegex, 'milestone');
        handlers.set(autofillRegex, 'autofill');
        tokenizerRegexes = Array.from(handlers.keys());
        tokenizerTypes = Array.from(handlers.values());
        return { tokenizerRegexes, tokenizerTypes };
    }
    return { tokenizerRegexes, tokenizerTypes };
}
export class ConsoleGroupViewMessage extends ConsoleViewMessage {
    collapsedInternal;
    onToggle;
    groupEndMessageInternal;
    constructor(consoleMessage, linkifier, requestResolver, issueResolver, onToggle, onResize, view = DEFAULT_VIEW) {
        console.assert(consoleMessage.isGroupStartMessage());
        super(consoleMessage, linkifier, requestResolver, issueResolver, onResize, view);
        this.collapsedInternal = consoleMessage.type === "startGroupCollapsed" /* Protocol.Runtime.ConsoleAPICalledEventType.StartGroupCollapsed */;
        this.onToggle = onToggle;
        this.groupEndMessageInternal = null;
    }
    setCollapsed(collapsed) {
        this.setCollapsedSilent(collapsed);
        this.onToggle.call(null);
    }
    setCollapsedSilent(collapsed) {
        if (this.collapsedInternal === collapsed) {
            return;
        }
        this.collapsedInternal = collapsed;
        this.performMessageUpdate();
    }
    collapsed() {
        return this.collapsedInternal;
    }
    // Intercept focus to avoid highlight on click.
    getContentTabIndex() {
        return -1;
    }
    maybeHandleOnKeyDown(event) {
        const focusedChildIndex = this.focusedChildIndex();
        if (focusedChildIndex === -1) {
            if ((event.key === 'ArrowLeft' && !this.collapsedInternal) ||
                (event.key === 'ArrowRight' && this.collapsedInternal)) {
                this.setCollapsed(!this.collapsedInternal);
                return true;
            }
        }
        return super.maybeHandleOnKeyDown(event);
    }
    getExpandGroupIconName() {
        return this.collapsedInternal ? 'triangle-right' : 'triangle-down';
    }
    getOnGroupClick() {
        return () => this.setCollapsed(!this.collapsedInternal);
    }
    messagesHidden() {
        if (this.collapsed()) {
            return true;
        }
        const parent = this.consoleGroup();
        return Boolean(parent?.messagesHidden());
    }
    setGroupEnd(viewMessage) {
        if (viewMessage.consoleMessage().type !== "endGroup" /* Protocol.Runtime.ConsoleAPICalledEventType.EndGroup */) {
            throw new Error('Invalid console message as group end');
        }
        if (this.groupEndMessageInternal !== null) {
            throw new Error('Console group already has an end');
        }
        this.groupEndMessageInternal = viewMessage;
    }
    groupEnd() {
        return this.groupEndMessageInternal;
    }
}
export class ConsoleCommand extends ConsoleViewMessage {
    #commandTokens = null;
    prepareContent() {
        const commandText = Platform.StringUtilities.replaceControlCharacters(this.text);
        if (commandText.length >= MaxLengthToIgnoreHighlighter) {
            return;
        }
        void CodeHighlighter.CodeHighlighter.create(commandText, 'text/javascript').then(highlighter => {
            const tokens = [];
            highlighter.highlight((text, style) => {
                tokens.push({ text, style });
            });
            this.#commandTokens = tokens;
            this.performMessageUpdate();
        });
    }
    buildMessageContentVariant() {
        return {
            kind: 'command',
            commandText: Platform.StringUtilities.replaceControlCharacters(this.text),
            commandTokens: this.#commandTokens,
        };
    }
    afterMessageRender() {
        if (this.contentElementInternal) {
            elementToMessage.set(this.contentElementInternal, this);
        }
    }
}
export class ConsoleCommandResult extends ConsoleViewMessage {
    isCommandResultMessage() {
        return true;
    }
}
export class ConsoleTableMessageView extends ConsoleViewMessage {
    dataGrid;
    #tableBody = nothing;
    constructor(consoleMessage, linkifier, requestResolver, issueResolver, onResize, view = DEFAULT_VIEW) {
        super(consoleMessage, linkifier, requestResolver, issueResolver, onResize, view);
        console.assert(consoleMessage.type === "table" /* Protocol.Runtime.ConsoleAPICalledEventType.Table */);
        this.dataGrid = null;
    }
    wasShown() {
        if (this.dataGrid) {
            this.dataGrid.updateWidths();
        }
        super.wasShown();
    }
    onResize() {
        if (!this.isVisible()) {
            return;
        }
        if (this.dataGrid) {
            this.dataGrid.onResize();
        }
    }
    prepareContent() {
        this.#tableBody = this.buildTableMessage();
    }
    buildMessageContentVariant() {
        return { kind: 'table', body: this.#tableBody };
    }
    buildTableMessage() {
        const table = this.message.parameters?.length ? this.message.parameters[0] : null;
        if (!table) {
            return this.buildMessage();
        }
        const actualTable = parameterToRemoteObject(this.message.runtimeModel())(table);
        if (!actualTable?.preview) {
            return this.buildMessage();
        }
        const anchorTemplate = this.buildMessageAnchor();
        if (!this.dataGrid) {
            const rawValueColumnSymbol = Symbol('rawValueColumn');
            const columnNames = [];
            const preview = actualTable.preview;
            const rows = [];
            for (let i = 0; i < preview.properties.length; ++i) {
                const rowProperty = preview.properties[i];
                let rowSubProperties;
                if (rowProperty.valuePreview?.properties.length) {
                    rowSubProperties = rowProperty.valuePreview.properties;
                }
                else if (rowProperty.value || rowProperty.value === '') {
                    rowSubProperties =
                        [{ name: rawValueColumnSymbol, type: rowProperty.type, value: rowProperty.value }];
                }
                else {
                    continue;
                }
                const rowValue = new Map();
                const maxColumnsToRender = 20;
                for (let j = 0; j < rowSubProperties.length; ++j) {
                    const cellProperty = rowSubProperties[j];
                    let columnRendered = columnNames.indexOf(cellProperty.name) !== -1;
                    if (!columnRendered) {
                        if (columnNames.length === maxColumnsToRender) {
                            continue;
                        }
                        columnRendered = true;
                        columnNames.push(cellProperty.name);
                    }
                    if (columnRendered) {
                        rowValue.set(cellProperty.name, onUpdate => this.renderPropertyPreviewOrAccessor(actualTable, cellProperty, [rowProperty, cellProperty], onUpdate));
                    }
                }
                rows.push({ rowName: rowProperty.name, rowValue });
            }
            const dataColumnNames = [...columnNames];
            columnNames.unshift(i18nString(UIStrings.index));
            const columnDisplayNames = columnNames.map(name => name === rawValueColumnSymbol ? i18nString(UIStrings.value) : name.toString());
            if (rows.length && columnDisplayNames.length) {
                const columns = columnDisplayNames.map((title, i) => ({ id: String(i), title: title, sortable: true }));
                // eslint-disable-next-line @devtools/no-imperative-data-grid, @devtools/no-imperative-dom-api
                const dataGrid = new DataGrid.SortableDataGrid.SortableDataGrid({
                    displayName: i18nString(UIStrings.console),
                    columns,
                });
                const rootNode = dataGrid.rootNode();
                for (const { rowName, rowValue } of rows) {
                    const cellSuppliers = [
                        () => ({ columnId: '0', content: html `${rowName}`, isRawText: true }),
                        ...dataColumnNames.map((colName, j) => {
                            const renderCell = rowValue.get(colName);
                            return (onUpdate) => ({
                                columnId: String(j + 1),
                                content: renderCell ? renderCell(onUpdate) : nothing,
                                isRawText: !renderCell,
                                hasValue: Boolean(renderCell),
                            });
                        }),
                    ];
                    rootNode.appendChild(new ConsoleTableDataGridNode(cellSuppliers));
                }
                dataGrid.addEventListener("SortingChanged" /* DataGrid.DataGrid.Events.SORTING_CHANGED */, () => {
                    const nodes = dataGrid.rootNode().children;
                    const sortColumnId = dataGrid.sortColumnId();
                    if (!sortColumnId) {
                        return;
                    }
                    let columnIsNumeric = true;
                    for (let i = 0; i < nodes.length; i++) {
                        if (nodes[i].isCreationNode) {
                            continue;
                        }
                        const value = nodes[i].data[sortColumnId];
                        if (value === undefined || isNaN(Number(value))) {
                            columnIsNumeric = false;
                            break;
                        }
                    }
                    const comparator = columnIsNumeric ? DataGrid.SortableDataGrid.SortableDataGrid.NumericComparator :
                        DataGrid.SortableDataGrid.SortableDataGrid.StringComparator;
                    dataGrid.sortNodes(comparator.bind(null, sortColumnId), !dataGrid.isSortOrderAscending());
                });
                dataGrid.setStriped(true);
                dataGrid.setFocusable(false);
                dataGrid.setTableContextMenuCallback(this.populateTableContextMenu.bind(this));
                dataGrid.renderInline();
                this.dataGrid = dataGrid;
            }
        }
        const formattedArrayParam = this.dataGrid ? this.formatParameter(actualTable, true, false) : nothing;
        // clang-format off
        return html `<span class="source-code">${anchorTemplate ?? nothing}${this.dataGrid
            ? html `<span class="console-message-text"><div class="console-message-formatted-table"><devtools-widget
          ${widget(ConsoleTableHostWidget, { dataGrid: this.dataGrid })}
          ${widgetRef(ConsoleTableHostWidget, ensureWidgetCreated)}></devtools-widget>${formattedArrayParam}</div></span>`
            : nothing}</span>`;
        // clang-format on
    }
    approximateFastHeight() {
        const table = this.message.parameters?.[0];
        if (table && typeof table !== 'string' && table.preview) {
            return defaultConsoleRowHeight * table.preview.properties.length;
        }
        return defaultConsoleRowHeight;
    }
    populateTableContextMenu(contextMenu) {
        const copySubMenu = contextMenu.clipboardSection().appendSubMenuItem(i18nString(UIStrings.copyTableAs));
        copySubMenu.defaultSection().appendItem(i18nString(UIStrings.copyAsMarkdown), this.copyTableAsMarkdown.bind(this), { jslogContext: 'copy-as-markdown' });
        copySubMenu.defaultSection().appendItem(i18nString(UIStrings.copyAsCsv), this.copyTableAsCSV.bind(this), { jslogContext: 'copy-as-csv' });
    }
    copyTableAsMarkdown() {
        if (!this.dataGrid) {
            return;
        }
        const markdown = DataGrid.DataGridExporter.exportToMarkdown(this.dataGrid);
        UI.UIUtils.copyTextToClipboard(markdown);
    }
    copyTableAsCSV() {
        if (!this.dataGrid) {
            return;
        }
        const csv = DataGrid.DataGridExporter.exportToCSV(this.dataGrid);
        UI.UIUtils.copyTextToClipboard(csv);
    }
    getDataGridForTest() {
        return this.dataGrid;
    }
    populateTableContextMenuForTest(contextMenu) {
        this.populateTableContextMenu(contextMenu);
    }
}
/**
 * The maximum length before strings are considered too long for syntax highlighting.
 * @constant
 */
const MaxLengthToIgnoreHighlighter = 10000;
let maxTokenizableStringLength = 10000;
let longStringVisibleLength = 5000;
export const getMaxTokenizableStringLength = () => {
    return maxTokenizableStringLength;
};
export const setMaxTokenizableStringLength = (length) => {
    maxTokenizableStringLength = length;
};
export const getLongStringVisibleLength = () => {
    return longStringVisibleLength;
};
export const setLongStringVisibleLength = (length) => {
    longStringVisibleLength = length;
};
//# sourceMappingURL=ConsoleViewMessage.js.map