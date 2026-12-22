// Copyright 2015 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {html, nothing, render} from '../lit/lit.js';

import dropTargetStyles from './dropTarget.css.js';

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

function hasMatchingTransferType(event: DragEvent, transferTypes: readonly DropTargetType[]): boolean {
  if (!event.dataTransfer) {
    return false;
  }
  for (const transferType of transferTypes) {
    const found = Array.from(event.dataTransfer.items).find(item => {
      return transferType.kind === item.kind && Boolean(transferType.type.exec(item.type));
    });
    if (found) {
      return true;
    }
  }
  return false;
}

interface ViewInput {
  dragging: boolean;
  message: string;
  onDrop: (dataTransfer: DataTransfer|null) => void;
  onDragLeave: () => void;
}

type View = (input: ViewInput, output: undefined, target: HTMLElement|DocumentFragment) => void;

const DEFAULT_VIEW: View = (input, _output, target) => {
  const onDrop = (event: DragEvent): void => {
    event.consume(true);
    input.onDrop(event.dataTransfer);
  };
  const onDragLeave = (event: Event): void => {
    event.consume(true);
    input.onDragLeave();
  };
  // clang-format off
  render(html`
    <style>${dropTargetStyles}</style>
    <slot></slot>
    ${input.dragging ? html`
      <div class="drop-target-mask"
          @drop=${onDrop}
          @dragleave=${onDragLeave}>
        <div class="drop-target-message">${input.message}</div>
      </div>` : nothing}
  `, target);
  // clang-format on
};

export class DropTargetElement extends HTMLElement {
  static readonly observedAttributes = ['message', 'disabled'] as const;

  readonly #shadowRoot: ShadowRoot;
  readonly #view: View;
  #transferTypes: readonly DropTargetType[] = [];
  #message = '';
  #disabled = false;
  #dragging = false;

  constructor(view: View = DEFAULT_VIEW) {
    super();
    this.#view = view;
    this.#shadowRoot = this.attachShadow({mode: 'open'});
    this.addEventListener('dragenter', this.#onDragEnter, true);
    this.addEventListener('dragover', this.#onDragOver, true);
    this.#render();
  }

  get transferTypes(): readonly DropTargetType[] {
    return this.#transferTypes;
  }

  set transferTypes(transferTypes: readonly DropTargetType[]) {
    this.#transferTypes = transferTypes;
  }

  get message(): string {
    return this.#message;
  }

  set message(message: string) {
    if (this.#message === message) {
      return;
    }
    this.#message = message;
    if (this.#dragging) {
      this.#render();
    }
  }

  get disabled(): boolean {
    return this.#disabled;
  }

  set disabled(disabled: boolean) {
    if (this.#disabled === disabled) {
      return;
    }
    this.#disabled = disabled;
    if (disabled && this.#dragging) {
      this.#hideMask();
    }
  }

  attributeChangedCallback(name: string, _oldValue: string|null, newValue: string|null): void {
    if (name === 'message') {
      this.message = newValue ?? '';
    } else if (name === 'disabled') {
      this.disabled = newValue !== null;
    }
  }

  disconnectedCallback(): void {
    this.#hideMask();
  }

  readonly #onDragEnter = (event: DragEvent): void => {
    if (!this.#disabled && hasMatchingTransferType(event, this.#transferTypes)) {
      event.consume(true);
    }
  };

  readonly #onDragOver = (event: DragEvent): void => {
    if (this.#disabled || !hasMatchingTransferType(event, this.#transferTypes)) {
      return;
    }
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
    event.consume(true);
    if (this.#dragging) {
      return;
    }
    this.#dragging = true;
    this.#render();
  };

  readonly #onDrop = (dataTransfer: DataTransfer|null): void => {
    this.#hideMask();
    if (!this.#disabled && dataTransfer) {
      this.dispatchEvent(new CustomEvent<DataTransfer>('droptargetdrop', {detail: dataTransfer}));
    }
  };

  readonly #onDragLeave = (): void => {
    this.#hideMask();
  };

  #hideMask(): void {
    if (!this.#dragging) {
      return;
    }
    this.#dragging = false;
    this.#render();
  }

  #render(): void {
    this.#view({
      dragging: this.#dragging,
      message: this.#message,
      onDrop: this.#onDrop,
      onDragLeave: this.#onDragLeave,
    },
               undefined, this.#shadowRoot);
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
