// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type * as SDK from '../../core/sdk/sdk.js';
import objectValueStyles from '../../ui/legacy/components/object_ui/objectValue.css.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directives, html, type LitTemplate, nothing, render} from '../../ui/lit/lit.js';

import accessibilityNodeStyles from './accessibilityNode.css.js';
import accessibilityPropertiesStyles from './accessibilityProperties.css.js';

const {widget} = UI.Widget;

export interface ViewInput {
  infoText?: string;
  infoClassNames?: readonly string[];
}

export type View = (input: ViewInput, output: undefined, target: HTMLElement|DocumentFragment) => void;

export function renderInfo(textContent: string, ...classNames: string[]): LitTemplate {
  const classes: Record<string, boolean> = {'info-message-overflow': true};
  for (const className of classNames.length === 0 ? ['gray-info-message'] : classNames) {
    classes[className] = true;
  }
  // clang-format off
  return html`
    <devtools-widget
      ${widget(UI.EmptyWidget.EmptyWidget, {text: textContent})}
      class=${Directives.classMap(classes)}></devtools-widget>
  `;
  // clang-format on
}

export function renderTreeOutline(items: LitTemplate): LitTemplate {
  // clang-format off
  return html`
    <devtools-tree
      hide-overflow
      .template=${html`
        <style>${accessibilityNodeStyles}</style>
        <style>${accessibilityPropertiesStyles}</style>
        <style>${objectValueStyles}</style>
        <ul role="tree">
          ${items}
        </ul>
      `}></devtools-tree>
  `;
  // clang-format on
}

export const DEFAULT_VIEW: View = (input, _output, target) => {
  // clang-format off
  render(
      html`
        <style>${accessibilityPropertiesStyles}</style>
        ${input.infoText !== undefined
            ? renderInfo(input.infoText, ...(input.infoClassNames ?? []))
            : nothing}
      `,
      target,
  );
  // clang-format on
};

export class AccessibilitySubPane<ContentTypeT extends HTMLElement|DocumentFragment = HTMLElement> extends
    UI.View.SimpleView<ContentTypeT> {
  protected axNodeInternal: SDK.AccessibilityModel.AccessibilityNode|null = null;
  protected nodeInternal: SDK.DOMModel.DOMNode|null = null;
  readonly #view: View;
  #infoText?: string;
  #infoClassNames: readonly string[] = [];

  constructor(element: HTMLElement|undefined, options: UI.View.SimpleViewOptions<ContentTypeT>,
              view: View = DEFAULT_VIEW) {
    if (element) {
      super(element, options);
    } else {
      super(options);
    }
    this.#view = view;
  }

  override wasShown(): void {
    super.wasShown();
    this.requestUpdate();
  }

  get axNode(): SDK.AccessibilityModel.AccessibilityNode|null {
    return this.axNodeInternal;
  }

  set axNode(axNode: SDK.AccessibilityModel.AccessibilityNode|null) {
    this.setAXNode(axNode);
  }

  protected setAXNode(axNode: SDK.AccessibilityModel.AccessibilityNode|null): void {
    if (this.axNodeInternal === axNode) {
      return;
    }
    this.axNodeInternal = axNode;
    this.requestUpdate();
  }

  get node(): SDK.DOMModel.DOMNode|null {
    return this.nodeInternal;
  }

  set node(node: SDK.DOMModel.DOMNode|null) {
    this.setNode(node);
  }

  protected setNode(node: SDK.DOMModel.DOMNode|null): void {
    if (this.nodeInternal === node) {
      return;
    }
    this.nodeInternal = node;
    this.requestUpdate();
  }

  setInfo(textContent?: string, ...classNames: string[]): void {
    if (this.#infoText === textContent && this.#infoClassNames.length === classNames.length &&
        this.#infoClassNames.every((cls, index) => cls === classNames[index])) {
      return;
    }
    this.#infoText = textContent;
    this.#infoClassNames = classNames;
    this.requestUpdate();
  }

  override performUpdate(): Promise<void>|void {
    this.#view(
        {
          infoText: this.#infoText,
          infoClassNames: this.#infoClassNames,
        },
        undefined,
        this.contentElement,
    );
  }
}
