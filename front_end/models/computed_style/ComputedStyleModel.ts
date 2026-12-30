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
export class ComputedStyleModel extends Common.ObjectWrapper.ObjectWrapper<EventTypes> implements Disposable {
  #node: SDK.DOMModel.DOMNode|null = null;
  #cssModel: SDK.CSSModel.CSSModel|null = null;
  #modelDisposables?: DisposableStack;
  #frameResizedTimer?: ReturnType<typeof setTimeout>;
  #computedStylePromise?: Promise<ComputedStyle|null>;

  constructor(node?: SDK.DOMModel.DOMNode|null) {
    super();
    if (node) {
      // Call the explicit setter to trigger the setup and event binding.
      this.node = node;
    }
  }

  get node(): SDK.DOMModel.DOMNode|null {
    return this.#node;
  }

  set node(node: SDK.DOMModel.DOMNode|null) {
    this.#node = node;
    this.#updateModel(this.#node ? this.#node.domModel().cssModel() : null);
    this.#onCSSModelChanged(null);
  }

  cssModel(): SDK.CSSModel.CSSModel|null {
    return this.#cssModel?.isEnabled() ? this.#cssModel : null;
  }

  /**
   * Clears all event listeners to ensure the instance can be GC'd without leaking memory.
   */
  [Symbol.dispose](): void {
    this.#modelDisposables?.dispose();
    this.#modelDisposables = undefined;
    this.node = null;
    this.#cssModel = null;
    this.#computedStylePromise = undefined;

    clearTimeout(this.#frameResizedTimer);
    this.#frameResizedTimer = undefined;
  }

  #updateModel(cssModel: SDK.CSSModel.CSSModel|null): void {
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
      stack.use(
          cssModel.addEventListener(SDK.CSSModel.Events.StartingStylesStateForced, this.#onCSSModelChanged, this));
      stack.use(cssModel.addEventListener(SDK.CSSModel.Events.ModelWasEnabled, this.#onCSSModelChanged, this));
      stack.use(
          cssModel.addEventListener(SDK.CSSModel.Events.ComputedStyleUpdated, this.#onComputedStyleChanged, this));
      stack.use(domModel.addEventListener(SDK.DOMModel.Events.DOMMutated, this.#onDOMModelChanged, this));
      stack.use(
          resourceTreeModel.addEventListener(SDK.ResourceTreeModel.Events.FrameResized, this.#onFrameResized, this));
      this.#modelDisposables = stack;
    }
  }

  #onCSSModelChanged(event: Common.EventTarget.EventTargetEvent<CSSModelChangedEvent>|null): void {
    this.#computedStylePromise = undefined;
    if (!(event?.data && 'edit' in event.data && event.data.edit)) {
      this.#cssModel?.discardCachedMatchedCascade();
    }
    this.dispatchEventToListeners(Events.CSS_MODEL_CHANGED, event?.data ?? null);
  }

  #onComputedStyleChanged(event: Common.EventTarget.EventTargetEvent<SDK.CSSModel.ComputedStyleUpdatedEvent>|
                          null): void {
    this.#computedStylePromise = undefined;
    // If the event contains `nodeId` and that's not the same as this node's id
    // we don't emit the COMPUTED_STYLE_CHANGED event.
    if (event?.data && 'nodeId' in event.data && event.data.nodeId !== this.#node?.id) {
      return;
    }

    this.dispatchEventToListeners(Events.COMPUTED_STYLE_CHANGED);
  }

  #onDOMModelChanged(event: Common.EventTarget.EventTargetEvent<SDK.DOMModel.DOMNode>): void {
    // Any attribute removal or modification can affect the styles of "related" nodes.
    const node = event.data;
    if (!this.#node ||
        this.#node !== node && node.parentNode !== this.#node.parentNode && !node.isAncestor(this.#node)) {
      return;
    }
    this.#onCSSModelChanged(null);
  }

  #onFrameResized(): void {
    clearTimeout(this.#frameResizedTimer);
    this.#frameResizedTimer = globalThis.setTimeout(() => {
      this.#onCSSModelChanged(null);
      this.#frameResizedTimer = undefined;
    }, 100);
  }

  #elementNode(): SDK.DOMModel.DOMNode|null {
    const node = this.node;
    if (!node) {
      return null;
    }
    return node.enclosingElementOrSelf();
  }

  async fetchComputedStyle(): Promise<ComputedStyle|null> {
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
  #validateNodeStyles(node: SDK.DOMModel.DOMNode, styles: Map<string, string>|null): ComputedStyle|null {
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
  async fetchMatchedCascade(): Promise<SDK.CSSMatchedStyles.CSSMatchedStyles|null> {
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

  computePropertyTraces(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles):
      Map<string, SDK.CSSProperty.CSSProperty[]> {
    const result = new Map<string, SDK.CSSProperty.CSSProperty[]>();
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

export const enum Events {
  CSS_MODEL_CHANGED = 'CSSModelChanged',
  COMPUTED_STYLE_CHANGED = 'ComputedStyleChanged',
}

export type CSSModelChangedEvent = SDK.CSSStyleSheetHeader.CSSStyleSheetHeader|SDK.CSSModel.StyleSheetChangedEvent|
                                   SDK.CSSModel.PseudoStateForcedEvent|SDK.DOMModel.DOMNode|
                                   SDK.CSSModel.ComputedStyleUpdatedEvent|null|void;

export interface EventTypes {
  [Events.CSS_MODEL_CHANGED]: CSSModelChangedEvent;
  [Events.COMPUTED_STYLE_CHANGED]: void;
}

export class ComputedStyle {
  node: SDK.DOMModel.DOMNode;
  computedStyle: Map<string, string>;
  constructor(node: SDK.DOMModel.DOMNode, computedStyle: Map<string, string>) {
    this.node = node;
    this.computedStyle = computedStyle;
  }
}

export interface ComputedStyleProperty {
  name: string;
  value: string;
  inherited: boolean;
}

export interface FilterComputedStylePropertiesOptions {
  showAll?: boolean;
  extraProperties?: Iterable<string>;
  sort?: boolean;
}

const alwaysShownComputedProperties: ReadonlySet<string> = new Set<string>(['display', 'height', 'width']);

export function propertySorter(propA: string, propB: string): number {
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

export function computeNonInheritedProperties(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles): Set<string> {
  const result = new Set<string>();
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

export function filterComputedStyleProperties(
    computedStyle: ReadonlyMap<string, string>,
    matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
    options?: FilterComputedStylePropertiesOptions,
    ): ComputedStyleProperty[] {
  const showAll = options?.showAll ?? false;
  const sort = options?.sort ?? true;
  const extraProperties = options?.extraProperties ? new Set(options.extraProperties) : null;
  const uniqueProperties = sort ? [...computedStyle.keys()].sort(propertySorter) : computedStyle.keys();
  const nonInheritedProperties = computeNonInheritedProperties(matchedStyles);

  const result: ComputedStyleProperty[] = [];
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
