// Copyright 2015 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import { html, nothing, render } from '../lit/lit.js';
import dropTargetStyles from './dropTarget.css.js';
export const Type = {
    URI: { kind: 'string', type: /text\/uri-list/ },
    Folder: { kind: 'file', type: /$^/ },
    File: { kind: 'file', type: /.*/ },
    WebFile: { kind: 'file', type: /[\w]+/ },
    ImageFile: { kind: 'file', type: /image\/.*/ },
};
function hasMatchingTransferType(event, transferTypes) {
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
const DEFAULT_VIEW = (input, _output, target) => {
    const onDrop = (event) => {
        event.consume(true);
        input.onDrop(event.dataTransfer);
    };
    const onDragLeave = (event) => {
        event.consume(true);
        input.onDragLeave();
    };
    // clang-format off
    render(html `
    <style>${dropTargetStyles}</style>
    <slot></slot>
    ${input.dragging ? html `
      <div class="drop-target-mask"
          @drop=${onDrop}
          @dragleave=${onDragLeave}>
        <div class="drop-target-message">${input.message}</div>
      </div>` : nothing}
  `, target);
    // clang-format on
};
export class DropTargetElement extends HTMLElement {
    static observedAttributes = ['message', 'disabled'];
    #shadowRoot;
    #view;
    #transferTypes = [];
    #message = '';
    #disabled = false;
    #dragging = false;
    constructor(view = DEFAULT_VIEW) {
        super();
        this.#view = view;
        this.#shadowRoot = this.attachShadow({ mode: 'open' });
        this.addEventListener('dragenter', this.#onDragEnter, true);
        this.addEventListener('dragover', this.#onDragOver, true);
        this.#render();
    }
    get transferTypes() {
        return this.#transferTypes;
    }
    set transferTypes(transferTypes) {
        this.#transferTypes = transferTypes;
    }
    get message() {
        return this.#message;
    }
    set message(message) {
        if (this.#message === message) {
            return;
        }
        this.#message = message;
        if (this.#dragging) {
            this.#render();
        }
    }
    get disabled() {
        return this.#disabled;
    }
    set disabled(disabled) {
        if (this.#disabled === disabled) {
            return;
        }
        this.#disabled = disabled;
        if (disabled && this.#dragging) {
            this.#hideMask();
        }
    }
    attributeChangedCallback(name, _oldValue, newValue) {
        if (name === 'message') {
            this.message = newValue ?? '';
        }
        else if (name === 'disabled') {
            this.disabled = newValue !== null;
        }
    }
    disconnectedCallback() {
        this.#hideMask();
    }
    #onDragEnter = (event) => {
        if (!this.#disabled && hasMatchingTransferType(event, this.#transferTypes)) {
            event.consume(true);
        }
    };
    #onDragOver = (event) => {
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
    #onDrop = (dataTransfer) => {
        this.#hideMask();
        if (!this.#disabled && dataTransfer) {
            this.dispatchEvent(new CustomEvent('droptargetdrop', { detail: dataTransfer }));
        }
    };
    #onDragLeave = () => {
        this.#hideMask();
    };
    #hideMask() {
        if (!this.#dragging) {
            return;
        }
        this.#dragging = false;
        this.#render();
    }
    #render() {
        this.#view({
            dragging: this.#dragging,
            message: this.#message,
            onDrop: this.#onDrop,
            onDragLeave: this.#onDragLeave,
        }, undefined, this.#shadowRoot);
    }
}
customElements.define('devtools-drop-target', DropTargetElement);
//# sourceMappingURL=DropTarget.js.map