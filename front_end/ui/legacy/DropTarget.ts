// Copyright 2015 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api */

import dropTargetStyles from './dropTarget.css.js';
import {createShadowRootWithCoreStyles} from './UIUtils.js';

export interface DropTargetType {
  kind: string;
  type: RegExp;
}

export const Type: Record<'URI'|'Folder'|'File'|'WebFile'|'ImageFile', DropTargetType> = {
  URI: {kind: 'string', type: /text\/uri-list/},
  Folder: {kind: 'file', type: /$^/},
  File: {kind: 'file', type: /.*/},
  WebFile: {kind: 'file', type: /[\w]+/},
  ImageFile: {kind: 'file', type: /image\/.*/},
};

export class DropTarget {
  private element: HTMLElement;
  private transferTypes: readonly DropTargetType[];
  private messageText: string;
  private readonly handleDrop: (arg0: DataTransfer) => void;
  private readonly maskContainer: ShadowRoot|null;
  private enabled: boolean;
  private dragMaskElement: HTMLElement|null;

  constructor(element: HTMLElement, transferTypes: readonly DropTargetType[], messageText: string,
              handleDrop: (arg0: DataTransfer) => void, maskContainer: ShadowRoot|null = null) {
    element.addEventListener('dragenter', this.onDragEnter.bind(this), true);
    element.addEventListener('dragover', this.onDragOver.bind(this), true);
    this.element = element;
    this.transferTypes = transferTypes;
    this.messageText = messageText;
    this.handleDrop = handleDrop;
    this.maskContainer = maskContainer;
    this.enabled = true;
    this.dragMaskElement = null;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.removeMask();
    }
  }

  setTransferTypes(transferTypes: readonly DropTargetType[]): void {
    this.transferTypes = transferTypes;
  }

  setMessageText(messageText: string): void {
    this.messageText = messageText;
    const messageElement = this.dragMaskElement?.shadowRoot?.querySelector('.drop-target-message') ??
        this.dragMaskElement?.querySelector('.drop-target-message');
    if (messageElement) {
      messageElement.textContent = messageText;
    }
  }

  private onDragEnter(event: DragEvent): void {
    if (this.enabled && this.hasMatchingType(event)) {
      event.consume(true);
    }
  }

  private hasMatchingType(event: DragEvent): boolean {
    if (!event.dataTransfer) {
      return false;
    }
    for (const transferType of this.transferTypes) {
      const found = Array.from(event.dataTransfer.items).find(item => {
        return transferType.kind === item.kind && Boolean(transferType.type.exec(item.type));
      });
      if (found) {
        return true;
      }
    }
    return false;
  }

  private onDragOver(event: DragEvent): void {
    if (!this.enabled || !this.hasMatchingType(event)) {
      return;
    }
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
    event.consume(true);
    if (this.dragMaskElement) {
      return;
    }
    if (this.maskContainer) {
      this.dragMaskElement = this.maskContainer.createChild('div', 'drop-target-mask');
      this.dragMaskElement.createChild('div', 'drop-target-message').textContent = this.messageText;
    } else {
      this.dragMaskElement = this.element.createChild('div', '');
      const shadowRoot = createShadowRootWithCoreStyles(this.dragMaskElement, {cssFile: dropTargetStyles});
      shadowRoot.createChild('div', 'drop-target-message').textContent = this.messageText;
    }
    this.dragMaskElement.addEventListener('drop', this.onDrop.bind(this), true);
    this.dragMaskElement.addEventListener('dragleave', this.onDragLeave.bind(this), true);
  }

  private onDrop(event: DragEvent): void {
    event.consume(true);
    this.removeMask();
    if (this.enabled && event.dataTransfer) {
      this.handleDrop(event.dataTransfer);
    }
  }

  private onDragLeave(event: Event): void {
    event.consume(true);
    this.removeMask();
  }

  removeMask(): void {
    if (this.dragMaskElement) {
      this.dragMaskElement.remove();
      this.dragMaskElement = null;
    }
  }
}

export class DropTargetElement extends HTMLElement {
  static readonly observedAttributes = ['message', 'disabled'] as const;

  readonly #dropTarget: DropTarget;
  #transferTypes: readonly DropTargetType[] = [];
  #message = '';
  #disabled = false;

  constructor() {
    super();
    const shadowRoot = createShadowRootWithCoreStyles(this, {cssFile: dropTargetStyles});
    shadowRoot.createChild('slot');
    this.#dropTarget = new DropTarget(this, this.#transferTypes, this.#message,
                                      dataTransfer => this.dispatchEvent(new CustomEvent<DataTransfer>(
                                          'droptargetdrop', {detail: dataTransfer, bubbles: true, composed: true})),
                                      shadowRoot);
  }

  get transferTypes(): readonly DropTargetType[] {
    return this.#transferTypes;
  }

  set transferTypes(transferTypes: readonly DropTargetType[]) {
    this.#transferTypes = transferTypes;
    this.#dropTarget.setTransferTypes(transferTypes);
  }

  get message(): string {
    return this.#message;
  }

  set message(message: string) {
    this.#message = message;
    this.#dropTarget.setMessageText(message);
  }

  get disabled(): boolean {
    return this.#disabled;
  }

  set disabled(disabled: boolean) {
    this.#disabled = disabled;
    this.#dropTarget.setEnabled(!disabled);
  }

  attributeChangedCallback(name: string, _oldValue: string|null, newValue: string|null): void {
    if (name === 'message') {
      this.message = newValue ?? '';
    } else if (name === 'disabled') {
      this.disabled = newValue !== null;
    }
  }

  disconnectedCallback(): void {
    this.#dropTarget.removeMask();
  }
}

customElements.define('devtools-drop-target', DropTargetElement);

declare global {
  interface HTMLElementTagNameMap {
    'devtools-drop-target': DropTargetElement;
  }
  interface HTMLElementEventMap {
    droptargetdrop: CustomEvent<DataTransfer>;
  }
}
