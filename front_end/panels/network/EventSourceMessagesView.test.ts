// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Host from '../../core/host/host.js';
import * as Platform from '../../core/platform/platform.js';
import type * as SDK from '../../core/sdk/sdk.js';
import {findMenuItemWithLabel} from '../../testing/ContextMenuHelpers.js';
import {getAllRows} from '../../testing/DataGridHelpers.js';
import {doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createNetworkRequest} from '../../testing/NetworkRequestHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Network from './network.js';

describe('EventSourceMessagesView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  async function renderView(request: SDK.NetworkRequest.NetworkRequest):
      Promise<Network.EventSourceMessagesView.EventSourceMessagesView> {
    const view = new Network.EventSourceMessagesView.EventSourceMessagesView(request);
    renderElementIntoDOM(view, {includeCommonStyles: true, height: 400});
    await view.updateComplete;
    await doubleRaf();
    return view;
  }

  function getRows(view: Network.EventSourceMessagesView.EventSourceMessagesView): HTMLTableRowElement[] {
    const gridRoot = view.contentElement.querySelector('devtools-data-grid')?.shadowRoot;
    assert.exists(gridRoot);
    return getAllRows(gridRoot);
  }

  it('copies message data from the row context menu', async () => {
    const request = createNetworkRequest({mimeType: Platform.MimeType.MimeType.EVENTSTREAM});
    request.addEventSourceMessage(1, 'message', '1', 'hello');

    const view = await renderView(request);
    const rows = getRows(view);
    assert.lengthOf(rows, 1);

    const copyTextStub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'copyText');
    const showStub = sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();
    rows[0].dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, button: 2}));

    sinon.assert.calledOnce(showStub);
    const menu = showStub.firstCall.thisValue as UI.ContextMenu.ContextMenu;
    const copyItem = findMenuItemWithLabel(menu.clipboardSection(), 'Copy message');
    assert.exists(copyItem);
    menu.invokeHandler(copyItem.id());
    sinon.assert.calledOnceWithExactly(copyTextStub, 'hello');
  });
});
