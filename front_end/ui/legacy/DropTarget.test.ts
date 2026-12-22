// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import {getElementWithinComponent, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {html, render} from '../lit/lit.js';

import * as UI from './legacy.js';

function createDragEvent(
    type: string, items: Array<{kind: 'file', type: string}|{kind: 'string', data: string, type: string}>): DragEvent {
  const dataTransfer = new DataTransfer();
  for (const item of items) {
    if (item.kind === 'file') {
      dataTransfer.items.add(new File([''], 'test', {type: item.type}));
    } else {
      dataTransfer.items.add(item.data, item.type);
    }
  }
  return new DragEvent(type, {bubbles: true, cancelable: true, dataTransfer});
}

describe('DropTargetElement', () => {
  function renderDropTarget(opts: {
    transferTypes?: readonly UI.DropTarget.DropTargetType[],
    message?: string,
    disabled?: boolean,
    onDrop?: (event: CustomEvent<DataTransfer>) => void,
  } = {}): UI.DropTarget.DropTargetElement {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    // clang-format off
    render(html`
      <devtools-drop-target
          .transferTypes=${opts.transferTypes ?? [UI.DropTarget.Type.File]}
          message=${opts.message ?? 'Drop files here'}
          ?disabled=${Boolean(opts.disabled)}
          @droptargetdrop=${opts.onDrop}>
        <div class="inner-content">Panel content</div>
      </devtools-drop-target>
    `, container);
    // clang-format on
    const element = container.querySelector('devtools-drop-target');
    assert.exists(element);
    return element;
  }

  it('renders slotted content without showing the mask initially', () => {
    const element = renderDropTarget();
    assert.exists(element.querySelector('.inner-content'));
    assert.isNull(element.shadowRoot?.querySelector('.drop-target-mask'));
  });

  it('shows the overlay mask on matching dragover and hides it on dragleave', () => {
    const element = renderDropTarget({message: 'Drop HAR files here'});
    const dragOver = createDragEvent('dragover', [{kind: 'file', type: 'application/json'}]);
    element.dispatchEvent(dragOver);

    assert.isTrue(dragOver.defaultPrevented);
    const mask = getElementWithinComponent(element, '.drop-target-mask', HTMLElement);
    assert.strictEqual(mask.querySelector('.drop-target-message')?.textContent, 'Drop HAR files here');

    mask.dispatchEvent(new Event('dragleave', {bubbles: true, cancelable: true}));
    assert.isNull(element.shadowRoot?.querySelector('.drop-target-mask'));
  });

  it('ignores non-matching transfer types', () => {
    const element = renderDropTarget({transferTypes: [UI.DropTarget.Type.ImageFile]});
    const dragOver = createDragEvent('dragover', [{kind: 'string', data: 'hello', type: 'text/plain'}]);
    element.dispatchEvent(dragOver);

    assert.isNull(element.shadowRoot?.querySelector('.drop-target-mask'));
    assert.isFalse(dragOver.defaultPrevented);
  });

  it('dispatches droptargetdrop and hides the mask on drop', () => {
    const onDrop = sinon.spy();
    const element = renderDropTarget({onDrop});
    element.dispatchEvent(createDragEvent('dragover', [{kind: 'file', type: 'text/plain'}]));

    const mask = getElementWithinComponent(element, '.drop-target-mask', HTMLElement);

    const dropEvent = createDragEvent('drop', [{kind: 'file', type: 'text/plain'}]);
    mask.dispatchEvent(dropEvent);

    assert.isNull(element.shadowRoot?.querySelector('.drop-target-mask'));
    sinon.assert.calledOnce(onDrop);
    const dispatched = onDrop.firstCall.args[0];
    assert.instanceOf(dispatched, CustomEvent);
    assert.strictEqual(dispatched.detail, dropEvent.dataTransfer);
    assert.isFalse(dispatched.bubbles);
  });

  it('ignores dragover when disabled', () => {
    const element = renderDropTarget({disabled: true});
    element.dispatchEvent(createDragEvent('dragover', [{kind: 'file', type: 'text/plain'}]));
    assert.isNull(element.shadowRoot?.querySelector('.drop-target-mask'));
  });

  it('hides an active mask when disabled', () => {
    const element = renderDropTarget();
    element.dispatchEvent(createDragEvent('dragover', [{kind: 'file', type: 'text/plain'}]));
    getElementWithinComponent(element, '.drop-target-mask', HTMLElement);

    element.disabled = true;
    assert.isNull(element.shadowRoot?.querySelector('.drop-target-mask'));
  });

  it('hides an active mask when disconnected', () => {
    const element = renderDropTarget();
    element.dispatchEvent(createDragEvent('dragover', [{kind: 'file', type: 'text/plain'}]));
    getElementWithinComponent(element, '.drop-target-mask', HTMLElement);

    element.remove();
    assert.isNull(element.shadowRoot?.querySelector('.drop-target-mask'));
  });
});
