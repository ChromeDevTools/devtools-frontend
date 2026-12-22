// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Host from '../../core/host/host.js';
import * as SDK from '../../core/sdk/sdk.js';
import {findMenuItemWithLabel, getMenu} from '../../testing/ContextMenuHelpers.js';
import {getAllRows} from '../../testing/DataGridHelpers.js';
import {doubleRaf, querySelectorErrorOnMissing, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createNetworkRequest} from '../../testing/NetworkRequestHelpers.js';

import * as Network from './network.js';

describe('ResourceWebSocketFrameView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  async function renderView(request: SDK.NetworkRequest.NetworkRequest):
      Promise<Network.ResourceWebSocketFrameView.ResourceWebSocketFrameView> {
    const view = new Network.ResourceWebSocketFrameView.ResourceWebSocketFrameView(request);
    renderElementIntoDOM(view, {includeCommonStyles: true, height: 400});
    await view.updateComplete;
    await doubleRaf();
    return view;
  }

  function getRows(view: Network.ResourceWebSocketFrameView.ResourceWebSocketFrameView): HTMLTableRowElement[] {
    const gridRoot = view.contentElement.querySelector('devtools-data-grid')?.shadowRoot;
    assert.exists(gridRoot);
    return getAllRows(gridRoot);
  }

  it('shows the oldest message first by default', async () => {
    const request = createNetworkRequest();
    const midnight = new Date('2026-01-02T00:00:00').getTime() / 1000;
    const frame = {type: SDK.NetworkRequest.WebSocketFrameType.Receive, opCode: 1, mask: false};
    request.addFrame({...frame, time: midnight + 1, text: 'after midnight'});
    request.addFrame({...frame, time: midnight - 1, text: 'before midnight'});

    const view = await renderView(request);
    const rows = getRows(view);
    assert.lengthOf(rows, 2);
    assert.include(rows[0].innerText, 'before midnight');
    assert.include(rows[1].innerText, 'after midnight');
  });

  const clearCases = [
    {name: 'no message selected', messages: ['first', 'second'], selectFirst: false},
    {name: 'the only message selected', messages: ['first'], selectFirst: true},
    {name: 'the first of two messages selected', messages: ['first', 'second'], selectFirst: true},
  ];
  for (const {name, messages, selectFirst} of clearCases) {
    it(`clears the list and preview on "Clear all" with ${name}`, async () => {
      const request = createNetworkRequest();
      const frame = {type: SDK.NetworkRequest.WebSocketFrameType.Receive, opCode: 1, mask: false};
      for (const [index, text] of messages.entries()) {
        request.addFrame({...frame, time: index + 1, text});
      }

      const view = await renderView(request);
      const rows = getRows(view);
      assert.lengthOf(rows, messages.length);
      if (selectFirst) {
        rows[0].dispatchEvent(new MouseEvent('mousedown', {bubbles: true}));
        await doubleRaf();
      }
      assert.strictEqual(view.getSplitWidgetForTest() !== null, selectFirst);

      querySelectorErrorOnMissing(view.contentElement, '[aria-label="Clear all"]').click();
      await view.updateComplete;
      await doubleRaf();
      assert.isEmpty(getRows(view));
      assert.isNull(view.getSplitWidgetForTest());
    });
  }

  const copyCases = [
    {
      name: 'copies the error message',
      frame: {type: SDK.NetworkRequest.WebSocketFrameType.Error, opCode: -1, text: 'websocket error'},
    },
    {
      name: 'copies the text message',
      frame: {type: SDK.NetworkRequest.WebSocketFrameType.Receive, opCode: 1, text: 'hello'},
    },
    {
      name: 'copies an empty string for an empty text message',
      frame: {type: SDK.NetworkRequest.WebSocketFrameType.Receive, opCode: 1, text: ''},
    },
    {
      name: 'copies an empty string for an empty binary message',
      frame: {type: SDK.NetworkRequest.WebSocketFrameType.Receive, opCode: 2, text: ''},
    },
  ];
  for (const {name, frame} of copyCases) {
    it(name, async () => {
      const request = createNetworkRequest();
      request.addFrame({...frame, mask: false, time: 0});

      const view = await renderView(request);
      const rows = getRows(view);
      assert.lengthOf(rows, 1);

      const copyText = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'copyText');
      const menu = getMenu(() => rows[0].dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, button: 2})));
      const copyItem = findMenuItemWithLabel(menu.clipboardSection(), 'Copy message');
      assert.exists(copyItem);
      menu.invokeHandler(copyItem.id());
      sinon.assert.calledOnceWithExactly(copyText, frame.text);
    });
  }

  for (const {name,
              text,
              length} of [{name: 'ASCII text', text: 'hello', length: '5\xA0B'},
                          {name: 'non-ASCII text 1', text: 'é', length: '2\xA0B'},
                          {name: 'non-ASCII text 2', text: '🚀', length: '4\xA0B'},
                          {name: 'non-ASCII text in kilobytes', text: 'é'.repeat(1000), length: '2.0\xA0kB'},
  ]) {
    it(`reports the UTF-8 byte length of ${name}`, () => {
      const view = new Network.ResourceWebSocketFrameView.ResourceWebSocketFrameView(createNetworkRequest());
      const item = view.createGridItem({
        text,
        type: SDK.NetworkRequest.WebSocketFrameType.Receive,
        opCode: 1,
        mask: false,
        time: 0,
      });

      assert.strictEqual(item.data.length, length, text);
    });
  }
});
