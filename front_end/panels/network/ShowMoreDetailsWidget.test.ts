// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Network from './network.js';

function renderAndOpenContextMenu(
    text: string,
    {copy = null, showMore = false}: {copy?: (() => void)|null, showMore?: boolean} = {},
    ): {appendedItems: string[], contextMenuShown: boolean} {
  const container = document.createElement('div');
  renderElementIntoDOM(container);
  Network.ShowMoreDetailsWidget.DEFAULT_VIEW({text, showMore, onToggle: () => {}, copy}, undefined, container);

  const sourceText = container.querySelector('span');
  assert.exists(sourceText);
  const showStub = sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();
  const appendItemSpy = sinon.spy(UI.ContextMenu.Section.prototype, 'appendItem');
  sourceText.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true}));

  return {
    appendedItems: appendItemSpy.getCalls().map(call => String(call.args[0])),
    contextMenuShown: showStub.called,
  };
}

describe('ShowMoreDetailsWidget', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('updates view on text change', async () => {
    const view = createViewFunctionStub(Network.ShowMoreDetailsWidget.ShowMoreDetailsWidget);
    const widget = new Network.ShowMoreDetailsWidget.ShowMoreDetailsWidget(undefined, view);
    widget.text = 'some text';

    const input = await view.nextInput;
    assert.strictEqual(input.text, 'some text');
    assert.isFalse(input.showMore);
  });

  it('updates view on copy item change', async () => {
    const view = createViewFunctionStub(Network.ShowMoreDetailsWidget.ShowMoreDetailsWidget);
    const widget = new Network.ShowMoreDetailsWidget.ShowMoreDetailsWidget(undefined, view);

    const copyHandler = (): void => {};
    widget.copy = copyHandler;

    const input = await view.nextInput;
    assert.strictEqual(input.copy, copyHandler);
  });

  it('does not show an empty context menu when the text is not truncated and no copy handler is provided', () => {
    const {appendedItems, contextMenuShown} = renderAndOpenContextMenu('some text');

    assert.isFalse(contextMenuShown);
    assert.isEmpty(appendedItems);
  });

  it('does not show an empty context menu when truncated text is already expanded and no copy handler is provided',
     () => {
       const {appendedItems, contextMenuShown} = renderAndOpenContextMenu('A'.repeat(3010), {showMore: true});

       assert.isFalse(contextMenuShown);
       assert.isEmpty(appendedItems);
     });

  it('offers to copy when a copy handler is provided', () => {
    const {appendedItems, contextMenuShown} = renderAndOpenContextMenu('some text', {copy: () => {}});

    assert.isTrue(contextMenuShown);
    assert.include(appendedItems, 'Copy');
    assert.notInclude(appendedItems, 'Show more');
  });

  it('offers to show more when the text is truncated', () => {
    const {appendedItems, contextMenuShown} = renderAndOpenContextMenu('A'.repeat(3010));

    assert.isTrue(contextMenuShown);
    assert.include(appendedItems, 'Show more');
  });

  it('toggles showMore state', async () => {
    const view = createViewFunctionStub(Network.ShowMoreDetailsWidget.ShowMoreDetailsWidget);
    const widget = new Network.ShowMoreDetailsWidget.ShowMoreDetailsWidget(undefined, view);
    widget.text = 'some text';

    let input = await view.nextInput;
    assert.isFalse(input.showMore);

    input.onToggle();

    input = await view.nextInput;
    assert.isTrue(input.showMore);
  });
});
