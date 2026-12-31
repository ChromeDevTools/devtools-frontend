// Copyright 2015 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
/**
 * A thin wrapper around the CSS Model to gather up changes in CSS files that
 * could impact a node's computed styles.
 * Callers are expected to initiate tracking of the Node themselves via the CSS
 * Model trackComputedStyleUpdatesForNode method.
 */
export class ComputedStyleModel extends Common.ObjectWrapper.ObjectWrapper {
    #node = null;
    #cssModel = null;
    #modelDisposables;
    #frameResizedTimer;
    #computedStylePromise;
    constructor(node) {
        super();
        if (node) {
            // Call the explicit setter to trigger the setup and event binding.
            this.node = node;
        }
    }
    get node() {
        return this.#node;
    }
    set node(node) {
        this.#node = node;
        this.#updateModel(this.#node ? this.#node.domModel().cssModel() : null);
        this.#onCSSModelChanged(null);
    }
    cssModel() {
        return this.#cssModel?.isEnabled() ? this.#cssModel : null;
    }
    /**
     * Clears all event listeners to ensure the instance can be GC'd without leaking memory.
     */
    [Symbol.dispose]() {
        this.#modelDisposables?.dispose();
        this.#modelDisposables = undefined;
        this.node = null;
        this.#cssModel = null;
        this.#computedStylePromise = undefined;
        clearTimeout(this.#frameResizedTimer);
        this.#frameResizedTimer = undefined;
    }
    #updateModel(cssModel) {
        if (this.#cssModel === cssModel) {
            return;
        }
        this.#modelDisposables?.dispose();
        this.#modelDisposables = undefined;
        this.#cssModel = cssModel;
        const domModel = cssModel ? cssModel.domModel() : null;
        const resourceTreeModel = cssModel ? cssModel.target().model(SDK.ResourceTreeModel.ResourceTreeModel) : null;
        if (cssModel && domModel && resourceTreeModel) {
            const stack = new DisposableStack();
            stack.use(cssModel.addEventListener(SDK.CSSModel.Events.StyleSheetAdded, this.#onCSSModelChanged, this));
            stack.use(cssModel.addEventListener(SDK.CSSModel.Events.StyleSheetRemoved, this.#onCSSModelChanged, this));
            stack.use(cssModel.addEventListener(SDK.CSSModel.Events.StyleSheetChanged, this.#onCSSModelChanged, this));
            stack.use(cssModel.addEventListener(SDK.CSSModel.Events.FontsUpdated, this.#onCSSModelChanged, this));
            stack.use(cssModel.addEventListener(SDK.CSSModel.Events.MediaQueryResultChanged, this.#onCSSModelChanged, this));
            stack.use(cssModel.addEventListener(SDK.CSSModel.Events.PositionTryOptionForced, this.#onCSSModelChanged, this));
            stack.use(cssModel.addEventListener(SDK.CSSModel.Events.PseudoStateForced, this.#onCSSModelChanged, this));
            stack.use(cssModel.addEventListener(SDK.CSSModel.Events.StartingStylesStateForced, this.#onCSSModelChanged, this));
            stack.use(cssModel.addEventListener(SDK.CSSModel.Events.ModelWasEnabled, this.#onCSSModelChanged, this));
            stack.use(cssModel.addEventListener(SDK.CSSModel.Events.ComputedStyleUpdated, this.#onComputedStyleChanged, this));
            stack.use(domModel.addEventListener(SDK.DOMModel.Events.DOMMutated, this.#onDOMModelChanged, this));
            stack.use(resourceTreeModel.addEventListener(SDK.ResourceTreeModel.Events.FrameResized, this.#onFrameResized, this));
            this.#modelDisposables = stack;
        }
    }
    #onCSSModelChanged(event) {
        this.#computedStylePromise = undefined;
        if (!(event?.data && 'edit' in event.data && event.data.edit)) {
            this.#cssModel?.discardCachedMatchedCascade();
        }
        this.dispatchEventToListeners("CSSModelChanged" /* Events.CSS_MODEL_CHANGED */, event?.data ?? null);
    }
    #onComputedStyleChanged(event) {
        this.#computedStylePromise = undefined;
        // If the event contains `nodeId` and that's not the same as this node's id
        // we don't emit the COMPUTED_STYLE_CHANGED event.
        if (event?.data && 'nodeId' in event.data && event.data.nodeId !== this.#node?.id) {
            return;
        }
        this.dispatchEventToListeners("ComputedStyleChanged" /* Events.COMPUTED_STYLE_CHANGED */);
    }
    #onDOMModelChanged(event) {
        // Any attribute removal or modification can affect the styles of "related" nodes.
        const node = event.data;
        if (!this.#node ||
            this.#node !== node && node.parentNode !== this.#node.parentNode && !node.isAncestor(this.#node)) {
            return;
        }
        this.#onCSSModelChanged(null);
    }
    #onFrameResized() {
        clearTimeout(this.#frameResizedTimer);
        this.#frameResizedTimer = globalThis.setTimeout(() => {
            this.#onCSSModelChanged(null);
            this.#frameResizedTimer = undefined;
        }, 100);
    }
    #elementNode() {
        const node = this.node;
        if (!node) {
            return null;
        }
        return node.enclosingElementOrSelf();
    }
    async fetchComputedStyle() {
        const elementNode = this.#elementNode();
        const cssModel = this.cssModel();
        if (!elementNode || !cssModel) {
            return null;
        }
        const nodeId = elementNode.id;
        if (!nodeId) {
            return null;
        }
        if (!this.#computedStylePromise) {
            this.#computedStylePromise = cssModel.getComputedStyle(nodeId).then(style => {
                return this.#validateNodeStyles(elementNode, style);
            });
        }
        return await this.#computedStylePromise;
    }
    /**
     * Once we fetch the node's CSS styles, we validate them to ensure that the
     * active Node didn't change between initiating the request to fetch the
     * styles and the request returning. If it did, we discard these styles as
     * outdated.
     */
    #validateNodeStyles(node, styles) {
        if (node === this.#elementNode() && styles) {
            return new ComputedStyle(node, styles);
        }
        return null;
    }
    /**
     * Fetches the CSS cascade for the node, including matched rules, inherited
     * styles, and pseudo-elements.
     * This allows determining which properties are active or overridden.
     */
    async fetchMatchedCascade() {
        const node = this.node;
        if (!node || !this.cssModel()) {
            return null;
        }
        const cssModel = this.cssModel();
        if (!cssModel) {
            return null;
        }
        const matchedStyles = await cssModel.cachedMatchedCascadeForNode(node);
        if (!matchedStyles) {
            return null;
        }
        return matchedStyles.node() === this.node ? matchedStyles : null;
    }
    computePropertyTraces(matchedStyles) {
        const result = new Map();
        for (const style of matchedStyles.nodeStyles()) {
            const allProperties = style.allProperties();
            for (const property of allProperties) {
                if (!property.activeInStyle() || !matchedStyles.propertyState(property)) {
                    continue;
                }
                const matches = result.get(property.name) ?? [];
                matches.push(property);
                result.set(property.name, matches);
            }
        }
        return result;
    }
}
export var Events;
(function (Events) {
    Events["CSS_MODEL_CHANGED"] = "CSSModelChanged";
    Events["COMPUTED_STYLE_CHANGED"] = "ComputedStyleChanged";
})(Events || (Events = {}));
export class ComputedStyle {
    node;
    computedStyle;
    constructor(node, computedStyle) {
        this.node = node;
        this.computedStyle = computedStyle;
    }
}
const alwaysShownComputedProperties = new Set(['display', 'height', 'width']);
export function propertySorter(propA, propB) {
    if (propA.startsWith('--') !== propB.startsWith('--')) {
        return propA.startsWith('--') ? 1 : -1;
    }
    if (propA.startsWith('-webkit') !== propB.startsWith('-webkit')) {
        return propA.startsWith('-webkit') ? 1 : -1;
    }
    const canonicalA = SDK.CSSMetadata.cssMetadata().canonicalPropertyName(propA);
    const canonicalB = SDK.CSSMetadata.cssMetadata().canonicalPropertyName(propB);
    return Platform.StringUtilities.compare(canonicalA, canonicalB);
}
export function computeNonInheritedProperties(matchedStyles) {
    const result = new Set();
    for (const style of matchedStyles.nodeStyles()) {
        for (const property of style.allProperties()) {
            if (!matchedStyles.propertyState(property)) {
                continue;
            }
            result.add(SDK.CSSMetadata.cssMetadata().canonicalPropertyName(property.name));
        }
    }
    return result;
}
export function filterComputedStyleProperties(computedStyle, matchedStyles, options) {
    const showAll = options?.showAll ?? false;
    const sort = options?.sort ?? true;
    const extraProperties = options?.extraProperties ? new Set(options.extraProperties) : null;
    const uniqueProperties = sort ? [...computedStyle.keys()].sort(propertySorter) : computedStyle.keys();
    const nonInheritedProperties = computeNonInheritedProperties(matchedStyles);
    const result = [];
    for (const propertyName of uniqueProperties) {
        const propertyValue = computedStyle.get(propertyName) || '';
        const canonicalName = SDK.CSSMetadata.cssMetadata().canonicalPropertyName(propertyName);
        const isInherited = !nonInheritedProperties.has(canonicalName);
        const isExtraProperty = extraProperties?.has(propertyName) ?? false;
        if (!showAll && isInherited && !alwaysShownComputedProperties.has(propertyName) && !isExtraProperty) {
            continue;
        }
        if (!showAll && propertyName.startsWith('--') && !isExtraProperty) {
            continue;
        }
        if (propertyName !== canonicalName && propertyValue === computedStyle.get(canonicalName) && !isExtraProperty) {
            continue;
        }
        result.push({
            name: propertyName,
            value: propertyValue,
            inherited: isInherited,
        });
    }
    return result;
}
//# sourceMappingURL=ComputedStyleModel.js.map