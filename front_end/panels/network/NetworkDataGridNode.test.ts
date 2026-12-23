// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Logs from '../../models/logs/logs.js';
import {raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {registerNoopActions, setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {dispatchEvent} from '../../testing/MockConnection.js';
import {createNetworkRequest} from '../../testing/NetworkRequestHelpers.js';
import {getMainFrame} from '../../testing/ResourceHelpers.js';
import * as DataGrid from '../../ui/legacy/components/data_grid/data_grid.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Network from './network.js';

const {urlString} = Platform.DevToolsPath;

function createParentView(): sinon.SinonStubbedInstance<Network.NetworkLogView.NetworkLogView> {
  return sinon.createStubInstance(Network.NetworkLogView.NetworkLogView);
}

function renderNodeRow(
    node: Network.NetworkDataGridNode.NetworkRequestNode,
    columnIds: string[] = ['name'],
    ): HTMLTableRowElement {
  const dataGrid = new DataGrid.DataGrid.DataGridImpl<Network.NetworkDataGridNode.NetworkNode>({
    displayName: 'Network Log' as Platform.UIString.LocalizedString,
    columns: columnIds.map(id => ({id, title: id as Platform.UIString.LocalizedString, sortable: false})),
  });
  node.dataGrid = dataGrid;
  node.parent = dataGrid.rootNode();
  const tr = document.createElement('tr');
  node.createCells(tr);
  return tr;
}

function renderNodeCell(
    node: Network.NetworkDataGridNode.NetworkRequestNode,
    columnId: string,
    columnIds: string[] = [columnId],
    ): HTMLTableCellElement {
  const tr = renderNodeRow(node, columnIds);
  const index = columnIds.indexOf(columnId);
  return tr.cells[index >= 0 ? index : 0];
}

describe('NetworkLogView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('adds marker to requests with overridden headers', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 200,
      responseHeaders: [{name: 'foo', value: 'overridden'}],
      originalResponseHeaders: [{name: 'foo', value: 'original'}],
    });
    request.setWasIntercepted(true);

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'name');
    const marker = el.querySelector('.network-override-marker');
    const tooltip = el.querySelector('[title="Request headers are overridden"]');
    assert.instanceOf(marker, HTMLDivElement);
    assert.isNotNull(tooltip);
  });

  it('adds marker to requests with overridden content', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 200,
    });
    request.setWasIntercepted(true);
    request.hasOverriddenContent = true;

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'name');
    const marker = el.querySelector('.network-override-marker');
    const tooltip = el.querySelector('[title="Request content is overridden"]');
    assert.instanceOf(marker, HTMLDivElement);
    assert.isNotNull(tooltip);
  });

  it('adds marker to requests with overridden headers and content', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 200,
      responseHeaders: [{name: 'foo', value: 'overridden'}],
      originalResponseHeaders: [{name: 'foo', value: 'original'}],
    });
    request.setWasIntercepted(true);
    request.hasOverriddenContent = true;

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'name');
    const marker = el.querySelector('.network-override-marker');
    const tooltip = el.querySelector('[title="Both request content and headers are overridden"]');
    assert.instanceOf(marker, HTMLDivElement);
    assert.isNotNull(tooltip);
  });

  it('does not add marker to unoverridden request', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 200,
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'name');
    const marker = el.querySelector('.network-override-marker');
    assert.isNull(marker);
  });

  it('does not add a marker to requests which are intercepted but not overridden', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 200,
    });
    request.setWasIntercepted(true);

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'name');
    const marker = el.querySelector('.network-override-marker');
    assert.isNull(marker);
  });

  it('adds an error icon to the left of the failed requests', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 404,
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'name');
    const iconElement = el.querySelector('.icon') as HTMLElement;
    const iconImage = iconElement.getAttribute('name');
    assert.strictEqual('cross-circle-filled', iconImage);
  });

  it('show document icon', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com/',
      resourceType: Common.ResourceType.resourceTypes.Document,
      mimeType: 'text/html',
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'name');
    const iconElement = el.querySelector('.icon') as HTMLElement;
    const iconImage = iconElement.getAttribute('name');
    assert.strictEqual('file-document', iconImage);

    // TODO(barrypollard): Would be good to test the value of --icon-file-document
    // is correctly set to --sys-color-blue-bright. See https://crbug.com/346714111
  });

  it('show media icon', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com/test.mp3',
      resourceType: Common.ResourceType.resourceTypes.Media,
      mimeType: 'audio/mpeg',
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'name');
    const iconElement = el.querySelector('.icon') as HTMLElement;
    const iconImage = iconElement.getAttribute('name');
    assert.strictEqual('file-media', iconImage);
  });

  it('show wasm icon', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com/test.wasm',
      resourceType: Common.ResourceType.resourceTypes.Wasm,
      mimeType: 'application/wasm',
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'name');
    const iconElement = el.querySelector('.icon') as HTMLElement;
    const iconImage = iconElement.getAttribute('name');
    assert.strictEqual('file-wasm', iconImage);
  });

  it('show websocket icon', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com/ws',
      resourceType: Common.ResourceType.resourceTypes.WebSocket,
      mimeType: '',
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'name');
    const iconElement = el.querySelector('.icon') as HTMLElement;
    const iconImage = iconElement.getAttribute('name');
    assert.strictEqual('file-websocket', iconImage);
  });

  it('shows fetch icon', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com/test.json?keepalive=false',
      resourceType: Common.ResourceType.resourceTypes.Fetch,
      mimeType: '',
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'name');
    const iconElement = el.querySelector('.icon') as HTMLElement;
    const iconImage = iconElement.getAttribute('name');
    assert.strictEqual('file-fetch-xhr', iconImage);
  });

  it('shows xhr icon', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com/test.json?keepalive=false',
      resourceType: Common.ResourceType.resourceTypes.XHR,
      mimeType: 'application/octet-stream',
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'name');
    const iconElement = el.querySelector('.icon') as HTMLElement;
    const iconImage = iconElement.getAttribute('name');
    assert.strictEqual('file-fetch-xhr', iconImage);
  });

  it('mime win: show image preview icon for xhr-image', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com/test.svg',
      resourceType: Common.ResourceType.resourceTypes.XHR,
      mimeType: 'image/svg+xml',
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'name');
    const iconElement = el.querySelector('.icon.image') as HTMLElement;
    const imagePreview = el.querySelector('.image-network-icon-preview') as HTMLImageElement;

    assert.instanceOf(iconElement, HTMLDivElement);
    assert.instanceOf(imagePreview, HTMLImageElement);
  });

  it('mime win: show document icon for fetch-html', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com/page',
      resourceType: Common.ResourceType.resourceTypes.Fetch,
      mimeType: 'text/html',
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'name');
    const iconElement = el.querySelector('.icon') as HTMLElement;
    const iconImage = iconElement.getAttribute('name');
    assert.strictEqual('file-document', iconImage);
  });

  it('mime win: show generic icon for preflight-text', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com/api/test',
      resourceType: Common.ResourceType.resourceTypes.Preflight,
      mimeType: 'text/plain',
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'name');
    const iconElement = el.querySelector('.icon') as HTMLElement;
    const iconImage = iconElement.getAttribute('name');
    assert.strictEqual('file-generic', iconImage);
  });

  it('mime win: show script icon for other-javascript)', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com/ping',
      resourceType: Common.ResourceType.resourceTypes.Other,
      mimeType: 'application/javascript',
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'name');
    const iconElement = el.querySelector('.icon') as HTMLElement;
    const iconImage = iconElement.getAttribute('name');
    assert.strictEqual('file-script', iconImage);
  });

  it('mime win: shows json icon for fetch-json', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com/api/list',
      resourceType: Common.ResourceType.resourceTypes.Fetch,
      mimeType: 'application/json',
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'name');
    const iconElement = el.querySelector('.icon') as HTMLElement;
    const iconImage = iconElement.getAttribute('name');
    assert.strictEqual('file-json', iconImage);
  });

  it('shows the corresponding status text of a status code', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 305,
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'status');

    assert.strictEqual(el.title, '305 Use Proxy');
    assert.strictEqual(el.querySelector('.network-cell-subtitle')?.textContent, 'Use Proxy');
    assert.isFalse(el.classList.contains('network-dim-cell'));
  });

  it('renders a link to the headers for a request that response headers blocked', async () => {
    const request = createNetworkRequest({url: 'https://www.example.com'});
    request.setBlockedReason(Protocol.Network.BlockedReason.CorpNotSameOrigin);
    const parentView = createParentView();

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(parentView, request);
    const el = renderNodeCell(networkRequestNode, 'status');
    const link = el.querySelector<HTMLElement>('.devtools-link');
    assert.instanceOf(link, HTMLButtonElement);
    assert.include(link.getAttribute('jslog'), 'context: headers-component');
    assert.strictEqual(link.textContent, '(blocked:CORP not "same-origin")');
    assert.strictEqual(el.title,
                       'This request was blocked due to misconfigured response headers, click to view the headers');

    link.click();
    sinon.assert.calledOnce(parentView.dispatchEventToListeners);
    assert.deepEqual(parentView.dispatchEventToListeners.firstCall.args as unknown[],
                     ['RequestActivated', {showPanel: 'ShowPanel', tab: 'headers-component'}]);
  });

  it('renders the fail description as a subtitle that is always visible', async () => {
    const request = createNetworkRequest({url: 'https://www.example.com', failed: true});
    request.localizedFailDescription = 'net::ERR_FAILED';

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'status');
    const subtitle = el.querySelector('.network-cell-subtitle.always-visible');
    assert.strictEqual(subtitle?.textContent, 'net::ERR_FAILED');
    assert.strictEqual(el.title, '(failed) net::ERR_FAILED');
    assert.isNull(el.querySelector('.devtools-link'));
  });

  it('populate has-overrides: headers', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 200,
      responseHeaders: [{name: 'foo', value: 'overridden'}],
      originalResponseHeaders: [{name: 'foo', value: 'original'}],
    });
    request.setWasIntercepted(true);

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'has-overrides');
    const marker = el.innerText;
    assert.strictEqual(marker, 'headers');
  });

  it('populate has-overrides: content', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 200,
    });
    request.setWasIntercepted(true);
    request.hasOverriddenContent = true;

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'has-overrides');
    const marker = el.innerText;
    assert.strictEqual(marker, 'content');
  });

  it('populate has-overrides: content, headers', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 200,
      responseHeaders: [{name: 'foo', value: 'overridden'}],
      originalResponseHeaders: [{name: 'foo', value: 'original'}],
    });
    request.setWasIntercepted(true);
    request.hasOverriddenContent = true;

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'has-overrides');
    const marker = el.innerText;
    assert.strictEqual(marker, 'content, headers');
  });

  it('populate has-overrides: null', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 200,
    });
    request.setWasIntercepted(false);

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'has-overrides');
    const marker = el.innerText;
    assert.strictEqual(marker, '');
  });

  it('only counts non-blocked response cookies', async () => {
    const request = createNetworkRequest({url: 'https://www.example.com'});
    request.addExtraResponseInfo({
      responseHeaders:
          [{name: 'Set-Cookie', value: 'good=123; Path=/; Secure; SameSite=None\nbad=456; Path=/; SameSite=None'}],
      blockedResponseCookies: [{
        blockedReasons: [Protocol.Network.SetCookieBlockedReason.SameSiteNoneInsecure],
        cookie: null,
        cookieLine: 'bad=456; Path=/; SameSite=None',
      }],
      resourceIPAddressSpace: Protocol.Network.IPAddressSpace.Public,
      statusCode: undefined,
      cookiePartitionKey: undefined,
      cookiePartitionKeyOpaque: undefined,
      exemptedResponseCookies: undefined,
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'set-cookies');
    assert.strictEqual(el.innerText, '1');
  });

  it('shows the request number in request-number column', async () => {
    const request1 = createNetworkRequest({
      requestId: 'requestId-1',
      url: 'https://www.example.com/1',
    });
    const request2 = createNetworkRequest({
      requestId: 'requestId-2',
      url: 'https://www.example.com/2',
    });
    Logs.NetworkLog.NetworkLog.instance().importRequests([request1, request2]);

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request2);
    const el = renderNodeCell(networkRequestNode, 'request-number');

    assert.strictEqual(el.innerText, '2');
  });

  it('shows early hints in initiator column when request is from early hints', async () => {
    const request = createNetworkRequest({url: 'https://www.example.com'});
    request.setFromEarlyHints();

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'initiator');

    assert.strictEqual(el.innerText, 'Early-hints');
    const tooltip = el.getAttribute('title')!;
    assert.strictEqual(tooltip, 'Early-hints');
  });

  it('shows other in initiator column when request has no initiator and is not from early hints', async () => {
    const request = createNetworkRequest({url: 'https://www.example.com'});

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'initiator');

    assert.strictEqual(el.innerText, 'Other');
    const tooltip = el.getAttribute('title')!;
    assert.strictEqual(tooltip, 'Other');
  });

  it('shows transferred size when the matched ServiceWorker router source is network', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 200,
      serviceWorkerRouterInfo: {
        ruleIdMatched: 1,
        matchedSourceType: Protocol.Network.ServiceWorkerRouterSource.Network,
      },
    });
    request.resourceSize = 4;
    request.setTransferSize(2);

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'size');
    assert.strictEqual(el.innerText, '(ServiceWorker router)0.0\xa0kB');
    const tooltip = el.getAttribute('title')!;
    const expected = 'Matched to ServiceWorker router#1, 0.0\xa0kB transferred over network, resource size: 0.0\xa0kB';
    assert.strictEqual(tooltip, expected);
  });

  it('shows ServiceWorker when the request matches no router rule but is fulfilled by the fetch handler', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 200,
      fetchedViaServiceWorker: true,
      serviceWorkerRouterInfo: {} as Protocol.Network.ServiceWorkerRouterInfo,
    });
    request.resourceSize = 4;
    request.setTransferSize(2);

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'size');
    assert.strictEqual(el.innerText, '(ServiceWorker)0.0\xa0kB');
    const tooltip = el.getAttribute('title')!;
    assert.strictEqual(tooltip, 'Served from ServiceWorker, resource size: 0.0\xa0kB');
  });

  it('shows transferred size when the request matches no router rule and falls back to network', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 200,
      serviceWorkerRouterInfo: {} as Protocol.Network.ServiceWorkerRouterInfo,
    });
    request.resourceSize = 4;
    request.setTransferSize(2);

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'size');
    assert.strictEqual(el.innerText, '0.0\xa0kB0.0\xa0kB');
    const tooltip = el.getAttribute('title')!;
    const expected = '0.0\xa0kB transferred over network, resource size: 0.0\xa0kB, no matching ServiceWorker routes';
    assert.strictEqual(tooltip, expected);
  });

  it('styles a prefetch network request error as a warning', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 404,
      failed: true,
      resourceType: Common.ResourceType.resourceTypes.Prefetch,
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeRow(networkRequestNode, ['name']);

    // The row should have the warning-row class name.
    assert.isTrue(el.classList.contains('network-warning-row'));
    assert.isFalse(el.classList.contains('network-error-row'));

    // The icon should be the warning icon.
    const iconElement = el.querySelector('.icon') as HTMLElement;
    const iconImage = iconElement.getAttribute('name');
    assert.strictEqual('warning-filled', iconImage);
  });

  it('styles a preloading network request error as a warning', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 404,
      failed: true,
      initiator: {type: Protocol.Network.InitiatorType.Preload},
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeRow(networkRequestNode, ['name']);

    // The row should have the warning-row class name.
    assert.isTrue(el.classList.contains('network-warning-row'));
    assert.isFalse(el.classList.contains('network-error-row'));

    // The icon should be the warning icon.
    const iconElement = el.querySelector('.icon') as HTMLElement;
    const iconImage = iconElement.getAttribute('name');
    assert.strictEqual('warning-filled', iconImage);
  });

  it('styles a network request error as an error row with a cross-circle-filled icon', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 404,
      failed: true,
    });

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(
        {} as Network.NetworkDataGridNode.NetworkLogViewInterface, request);
    const el = document.createElement('div');
    networkRequestNode.createCells(el);
    const cell = el.appendChild(document.createElement('div'));
    networkRequestNode.renderCell(cell, 'name');

    assert.isTrue(el.classList.contains('network-error-row'));
    assert.isFalse(el.classList.contains('network-warning-row'));

    const iconElement = el.querySelector('devtools-icon.icon');
    assert.exists(iconElement);
    assert.strictEqual(iconElement.getAttribute('name'), 'cross-circle-filled');
  });

  describe('OverrideTypesComparator', () => {
    it('should sort correctly based on override types', () => {
      const createRequest = (hasContent: boolean, hasHeaders: boolean, id: string) => {
        const request = createNetworkRequest({
          requestId: id,
          url: 'https://www.example.com',
          statusCode: 200,
          responseHeaders: hasHeaders ? [{name: 'foo', value: 'overridden'}] : undefined,
          originalResponseHeaders: hasHeaders ? [{name: 'foo', value: 'original'}] : undefined,
        });
        request.statusCode = 200;
        if (hasContent || hasHeaders) {
          request.setWasIntercepted(true);
        }
        if (hasContent) {
          request.hasOverriddenContent = true;
        }
        if (hasHeaders) {
          request.responseHeaders = [{name: 'foo', value: 'overridden'}];
          request.originalResponseHeaders = [{name: 'foo', value: 'original'}];
        }
        return new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
      };

      const nodeNone = createRequest(false, false, 'none');
      const nodeContent = createRequest(true, false, 'content');
      const nodeHeaders = createRequest(false, true, 'headers');
      const nodeBoth = createRequest(true, true, 'both');

      // Sort order should be: "" < "content" < "content, headers" < "headers"
      assert.isBelow(Network.NetworkDataGridNode.NetworkRequestNode.OverrideTypesComparator(nodeNone, nodeContent), 0);
      assert.isAbove(Network.NetworkDataGridNode.NetworkRequestNode.OverrideTypesComparator(nodeContent, nodeNone), 0);

      assert.isBelow(Network.NetworkDataGridNode.NetworkRequestNode.OverrideTypesComparator(nodeContent, nodeBoth), 0);
      assert.isAbove(Network.NetworkDataGridNode.NetworkRequestNode.OverrideTypesComparator(nodeBoth, nodeContent), 0);

      assert.isBelow(Network.NetworkDataGridNode.NetworkRequestNode.OverrideTypesComparator(nodeBoth, nodeHeaders), 0);
      assert.isAbove(Network.NetworkDataGridNode.NetworkRequestNode.OverrideTypesComparator(nodeHeaders, nodeBoth), 0);

      assert.isBelow(Network.NetworkDataGridNode.NetworkRequestNode.OverrideTypesComparator(nodeNone, nodeHeaders), 0);

      const nodeNone2 = createRequest(false, false, 'none2');
      assert.isBelow(Network.NetworkDataGridNode.NetworkRequestNode.OverrideTypesComparator(nodeNone, nodeNone2), 0);
      assert.isAbove(Network.NetworkDataGridNode.NetworkRequestNode.OverrideTypesComparator(nodeNone2, nodeNone), 0);
    });

    it('should handle null requests correctly', () => {
      const nodeA = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), createNetworkRequest({
                                                                         requestId: 'a',
                                                                         url: 'https://www.example.com',
                                                                       }));

      const nodeNull1 = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), createNetworkRequest({
                                                                             requestId: 'null1',
                                                                             url: 'https://www.example.com',
                                                                           }));
      sinon.stub(nodeNull1, 'requestOrFirstKnownChildRequest').returns(null);

      const nodeNull2 = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), createNetworkRequest({
                                                                             requestId: 'null2',
                                                                             url: 'https://www.example.com',
                                                                           }));
      sinon.stub(nodeNull2, 'requestOrFirstKnownChildRequest').returns(null);

      // null vs null -> 0
      assert.strictEqual(
          Network.NetworkDataGridNode.NetworkRequestNode.OverrideTypesComparator(nodeNull1, nodeNull2), 0);

      // null vs valid -> -1
      assert.isBelow(Network.NetworkDataGridNode.NetworkRequestNode.OverrideTypesComparator(nodeNull1, nodeA), 0);

      // valid vs null -> 1
      assert.isAbove(Network.NetworkDataGridNode.NetworkRequestNode.OverrideTypesComparator(nodeA, nodeNull1), 0);
    });
  });

  describe('IsPreloadedComparator', () => {
    it('sorts nodes based on isLinkPreload status correctly', () => {
      const createPreloadRequest = (isLinkPreload: boolean, id: string) => {
        const req = createNetworkRequest({
          requestId: id,
          url: `https://www.example.com/${id}`,
        });
        req.setIsLinkPreload(isLinkPreload);
        return new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), req);
      };

      const nodePreloaded = createPreloadRequest(true, 'a');
      const nodeNotPreloaded = createPreloadRequest(false, 'b');

      assert.isAbove(
          Network.NetworkDataGridNode.NetworkRequestNode.IsPreloadedComparator(nodePreloaded, nodeNotPreloaded), 0);
      assert.isBelow(
          Network.NetworkDataGridNode.NetworkRequestNode.IsPreloadedComparator(nodeNotPreloaded, nodePreloaded), 0);
    });

    it('handles nodes without requests symmetrically', () => {
      const emptyNodeA = new Network.NetworkDataGridNode.NetworkGroupNode(createParentView());
      const emptyNodeB = new Network.NetworkDataGridNode.NetworkGroupNode(createParentView());

      assert.strictEqual(Network.NetworkDataGridNode.NetworkRequestNode.IsPreloadedComparator(emptyNodeA, emptyNodeB),
                         0);
    });
  });

  it('renders is-preloaded cell correctly', async () => {
    const request = createNetworkRequest({url: 'https://www.example.com'});
    request.setIsLinkPreload(true);

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'is-preloaded');
    assert.strictEqual(el.textContent, 'true');

    request.setIsLinkPreload(false);
    const el2 = renderNodeCell(networkRequestNode, 'is-preloaded');
    assert.strictEqual(el2.textContent, 'false');
  });

  describe('time cell', () => {
    it('renders the duration with the latency as a subtitle', () => {
      const request = createNetworkRequest({url: 'https://www.example.com'});
      request.setIssueTime(1, 1);
      request.responseReceivedTime = 2;
      request.endTime = 3;

      const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
      const el = renderNodeCell(networkRequestNode, 'time');
      const subtitle = el.querySelector<HTMLElement>('.network-cell-subtitle');
      assert.exists(subtitle);
      assert.strictEqual(subtitle.title, 'Latency (response received time - start time)');
      assert.isNotEmpty(el.title);
      assert.strictEqual(el.textContent, el.title + subtitle.textContent);
      assert.isFalse(el.classList.contains('network-dim-cell'));
      assert.isNull(el.querySelector('devtools-icon'));
    });

    it('renders a dimmed cell for a pending request', () => {
      const request = createNetworkRequest({url: 'https://www.example.com'});

      const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
      const el = renderNodeCell(networkRequestNode, 'time');
      assert.strictEqual(el.textContent, 'Pending');
      assert.strictEqual(el.title, 'Pending');
      assert.isTrue(el.classList.contains('network-dim-cell'));
      assert.isNull(el.querySelector('.network-cell-subtitle'));
    });
  });

  it('renders the priority cell with the initial priority as a subtitle', () => {
    const request = createNetworkRequest({url: 'https://www.example.com'});
    request.setInitialPriority(Protocol.Network.ResourcePriority.Low);
    request.setPriority(Protocol.Network.ResourcePriority.High);

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'priority');
    assert.strictEqual(el.title, 'High, Initial priority: Low');
    assert.strictEqual(el.querySelector('.network-cell-subtitle')?.textContent, 'Low');
    assert.strictEqual(el.textContent, 'HighLow');
  });

  it('renders the protocol cell with the protocol as text and title', () => {
    const request = createNetworkRequest({url: 'https://www.example.com'});
    request.protocol = 'h2';

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'protocol');
    assert.strictEqual(el.textContent, 'h2');
    assert.strictEqual(el.title, 'h2');
  });

  it('renders the render-blocking cell without a title', () => {
    const request = createNetworkRequest({url: 'https://www.example.com'});
    request.setRenderBlockingBehavior(Protocol.Network.RenderBlockingBehavior.Blocking);

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'render-blocking');
    assert.strictEqual(el.textContent, 'Blocking');
    assert.isFalse(el.hasAttribute('title'));
  });

  it('renders no text in the address space cell when the address space is unknown', () => {
    const request = createNetworkRequest({url: 'https://www.example.com'});

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'remote-address-space');
    assert.strictEqual(el.textContent, '');
  });

  it('renders a dimmed size cell with the resource size as a subtitle for a memory-cached request', () => {
    const request = createNetworkRequest({url: 'https://www.example.com', fromMemoryCache: true});
    request.resourceSize = 100;

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'size');
    const subtitle = el.querySelector('.network-cell-subtitle');
    assert.exists(subtitle);
    assert.strictEqual(el.textContent, '(memory cache)' + subtitle.textContent);
    assert.strictEqual(el.title, `Served from memory cache, resource size: ${subtitle.textContent}`);
    assert.isTrue(el.classList.contains('network-dim-cell'));
  });

  function renderSignedExchangeRedirectSizeCell(errors?: Protocol.Network.SignedExchangeError[]): HTMLTableCellElement {
    const outerRequest = createNetworkRequest({url: 'https://www.example.com/page.sxg'});
    outerRequest.setSignedExchangeInfo({
      outerResponse: {
        url: 'https://www.example.com/page.sxg',
        status: 200,
        statusText: 'OK',
        headers: {},
        mimeType: 'application/signed-exchange',
        charset: '',
        connectionReused: false,
        connectionId: 1,
        encodedDataLength: 200,
        securityState: Protocol.Security.SecurityState.Secure,
      },
      hasExtraInfo: false,
      ...(errors ? {errors} : {}),
    });
    const innerRequest = createNetworkRequest({url: 'https://www.example.com/inner.html'});
    innerRequest.resourceSize = 400;
    innerRequest.setTransferSize(200);
    innerRequest.setRedirectSource(outerRequest);

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), innerRequest);
    return renderNodeCell(networkRequestNode, 'size');
  }

  it('renders a dimmed size cell when redirect source signed exchange has no errors', () => {
    const el = renderSignedExchangeRedirectSizeCell();
    assert.strictEqual(el.textContent, '(signed-exchange)0.4\xa0kB');
    assert.strictEqual(el.title, 'Served from Signed HTTP Exchange, resource size: 0.4\xa0kB');
    assert.isTrue(el.classList.contains('network-dim-cell'));
  });

  it('renders transfer size when redirect source signed exchange has errors', () => {
    const el = renderSignedExchangeRedirectSizeCell([{message: 'Invalid signed exchange.'}]);
    assert.strictEqual(el.textContent, '0.2\xa0kB0.4\xa0kB');
    assert.strictEqual(el.title, '0.2\xa0kB transferred over network, resource size: 0.4\xa0kB');
    assert.isFalse(el.classList.contains('network-dim-cell'));
  });

  describe('getExecutionContextDescription', () => {
    it('returns empty string when there is no frame and no target', () => {
      const request = createNetworkRequest({url: 'https://www.example.com'});

      const description = Network.NetworkDataGridNode.NetworkRequestNode.getExecutionContextDescription(request);
      assert.strictEqual(description, '');
    });

    it('returns context label for a service worker target with a named default execution context', () => {
      const request = createNetworkRequest({url: 'https://www.example.com'});

      const fakeTarget = {
        type: () => SDK.Target.Type.ServiceWorker,
        name: () => 'sw-target',
        model: (modelClass: unknown) => {
          if (modelClass === SDK.RuntimeModel.RuntimeModel) {
            return {
              executionContexts: () =>
                  [{isDefault: true, name: 'https://example.com/sw1.js', label: () => 'https://example.com/sw2.js'}],
            };
          }
          return null;
        },
      };
      const fakeNetworkManager = {target: () => fakeTarget};
      sinon.stub(SDK.NetworkManager.NetworkManager, 'forRequest')
          .returns(fakeNetworkManager as unknown as SDK.NetworkManager.NetworkManager);

      const description = Network.NetworkDataGridNode.NetworkRequestNode.getExecutionContextDescription(request);
      assert.strictEqual(description, 'https://example.com/sw2.js');
    });

    it('falls back to target name when worker target has no default execution context', () => {
      const request = createNetworkRequest({url: 'https://www.example.com'});

      const fakeTarget = {
        type: () => SDK.Target.Type.Worker,
        name: () => 'my-worker',
        model: (modelClass: unknown) => {
          if (modelClass === SDK.RuntimeModel.RuntimeModel) {
            return {
              executionContexts: () => [{isDefault: false, name: 'non-default-name', label: () => 'non-default-label'}],
            };
          }
          return null;
        },
      };
      const fakeNetworkManager = {target: () => fakeTarget};
      sinon.stub(SDK.NetworkManager.NetworkManager, 'forRequest')
          .returns(fakeNetworkManager as unknown as SDK.NetworkManager.NetworkManager);

      const description = Network.NetworkDataGridNode.NetworkRequestNode.getExecutionContextDescription(request);
      assert.strictEqual(description, 'my-worker');
    });

    it('returns context label for a frame-based request with matching execution context', () => {
      const request = createNetworkRequest({
        url: 'https://www.example.com',
        frameId: 'frame-id' as Protocol.Page.FrameId,
      });

      const fakeTarget = {
        type: () => SDK.Target.Type.FRAME,
        name: () => 'main',
        model: (modelClass: unknown) => {
          if (modelClass === SDK.RuntimeModel.RuntimeModel) {
            return {
              executionContexts: () => [{
                isDefault: true,
                name: 'https://example.com/name',
                frameId: 'frame-id',
                label: () => 'https://example.com/label',
              }],
            };
          }
          return null;
        },
      };
      const fakeNetworkManager = {target: () => fakeTarget};
      sinon.stub(SDK.NetworkManager.NetworkManager, 'forRequest')
          .returns(fakeNetworkManager as unknown as SDK.NetworkManager.NetworkManager);
      sinon.stub(SDK.ResourceTreeModel.ResourceTreeModel, 'frameForRequest').returns({
        displayName: () => 'example.com',
      } as unknown as SDK.ResourceTreeModel.ResourceTreeFrame);

      const description = Network.NetworkDataGridNode.NetworkRequestNode.getExecutionContextDescription(request);
      assert.strictEqual(description, 'https://example.com/label');
    });

    it('falls back to frame displayName when no matching execution context is found', () => {
      const request = createNetworkRequest({
        url: 'https://www.example.com',
        frameId: 'frame-id' as Protocol.Page.FrameId,
      });

      const fakeTarget = {
        type: () => SDK.Target.Type.FRAME,
        name: () => 'main',
        model: (modelClass: unknown) => {
          if (modelClass === SDK.RuntimeModel.RuntimeModel) {
            return {
              executionContexts: () => [{
                isDefault: true,
                name: 'https://other.com/name',
                frameId: 'other-frame',
                label: () => 'https://other.com/label',
              }],
            };
          }
          return null;
        },
      };
      const fakeNetworkManager = {target: () => fakeTarget};
      sinon.stub(SDK.NetworkManager.NetworkManager, 'forRequest')
          .returns(fakeNetworkManager as unknown as SDK.NetworkManager.NetworkManager);
      sinon.stub(SDK.ResourceTreeModel.ResourceTreeModel, 'frameForRequest').returns({
        displayName: () => 'fallback-name',
      } as unknown as SDK.ResourceTreeModel.ResourceTreeFrame);

      const description = Network.NetworkDataGridNode.NetworkRequestNode.getExecutionContextDescription(request);
      assert.strictEqual(description, 'fallback-name');
    });
  });

  describe('renderExecutionContextCell', () => {
    it('renders without error when context is empty', () => {
      const request = createNetworkRequest({url: 'https://www.example.com'});
      const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(
          {} as Network.NetworkDataGridNode.NetworkLogViewInterface, request);
      const cell = document.createElement('td');

      networkRequestNode.renderCell(cell, 'execution-context');

      assert.exists(cell);
    });

    it('shows context text in the cell', () => {
      const request = createNetworkRequest({url: 'https://www.example.com'});

      const fakeTarget = {
        type: () => SDK.Target.Type.ServiceWorker,
        name: () => 'sw',
        model: (modelClass: unknown) => {
          if (modelClass === SDK.RuntimeModel.RuntimeModel) {
            return {
              executionContexts: () =>
                  [{isDefault: true, name: 'https://sw.example.com/name', label: () => 'https://sw.example.com/label'}],
            };
          }
          return null;
        },
      };
      const fakeNetworkManager = {target: () => fakeTarget};
      sinon.stub(SDK.NetworkManager.NetworkManager, 'forRequest')
          .returns(fakeNetworkManager as unknown as SDK.NetworkManager.NetworkManager);

      const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(
          {} as Network.NetworkDataGridNode.NetworkLogViewInterface, request);
      const cell = document.createElement('td');
      networkRequestNode.renderCell(cell, 'execution-context');

      assert.include(cell.textContent || '', 'https://sw.example.com/label');
    });
  });

  describe('ExecutionContextComparator', () => {
    it('sorts empty contexts equal to each other', () => {
      const requestA = createNetworkRequest({
        requestId: 'a',
        url: 'https://www.example.com',
      });
      const requestB = createNetworkRequest({
        requestId: 'b',
        url: 'https://www.example.com',
      });

      const nodeA = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), requestA);
      const nodeB = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), requestB);

      // Both have empty context (no target/frame), so they should be equal
      assert.strictEqual(Network.NetworkDataGridNode.NetworkRequestNode.ExecutionContextComparator(nodeA, nodeB), 0);
    });

    it('sorts non-empty contexts alphabetically', () => {
      const requestA = createNetworkRequest({
        requestId: 'a',
        url: 'https://www.example.com',
      });
      const requestB = createNetworkRequest({
        requestId: 'b',
        url: 'https://www.example.com',
      });

      sinon.stub(Network.NetworkDataGridNode.NetworkRequestNode, 'getExecutionContextDescription')
          .callsFake(request => {
            if (request === requestA) {
              return 'alpha';
            }
            if (request === requestB) {
              return 'beta';
            }
            return '';
          });

      const nodeA = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), requestA);
      const nodeB = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), requestB);

      assert.isBelow(Network.NetworkDataGridNode.NetworkRequestNode.ExecutionContextComparator(nodeA, nodeB), 0);
      assert.isAbove(Network.NetworkDataGridNode.NetworkRequestNode.ExecutionContextComparator(nodeB, nodeA), 0);
    });

    it('handles missing request by sorting it first', () => {
      const requestA = createNetworkRequest({
        requestId: 'a',
        url: 'https://www.example.com',
      });
      const nodeA = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), requestA);

      const nodeNull = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), createNetworkRequest({
                                                                            requestId: 'null',
                                                                            url: 'https://www.example.com',
                                                                          }));
      sinon.stub(nodeNull, 'requestOrFirstKnownChildRequest').returns(null);

      // null sorts before valid
      assert.isBelow(Network.NetworkDataGridNode.NetworkRequestNode.ExecutionContextComparator(nodeNull, nodeA), 0);
      assert.isAbove(Network.NetworkDataGridNode.NetworkRequestNode.ExecutionContextComparator(nodeA, nodeNull), 0);
    });
  });

  describe('InitiatorComparator', () => {
    const {InitiatorComparator} = Network.NetworkDataGridNode.NetworkRequestNode;

    function createNode(initiator: Protocol.Network.Initiator|null): Network.NetworkDataGridNode.NetworkRequestNode {
      const request = createNetworkRequest({url: 'https://www.example.com/api', initiator});
      return new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    }

    function scriptInitiator(url: string, lineNumber: number): Protocol.Network.Initiator {
      const callFrame =
          {url, scriptId: '1' as Protocol.Runtime.ScriptId, functionName: '', lineNumber, columnNumber: 0};
      return {type: Protocol.Network.InitiatorType.Script, stack: {callFrames: [callFrame]}};
    }

    it('sorts script initiators by file name and line number when no cell is rendered', () => {
      const nodeA = createNode(scriptInitiator('https://www.example.com/a.js', 20));
      const nodeB = createNode(scriptInitiator('https://www.example.com/b.js', 1));
      const nodeB2 = createNode(scriptInitiator('https://www.example.com/b.js', 2));

      assert.isBelow(InitiatorComparator(nodeA, nodeB), 0);
      assert.isAbove(InitiatorComparator(nodeB, nodeA), 0);
      assert.isBelow(InitiatorComparator(nodeB, nodeB2), 0);
      assert.strictEqual(InitiatorComparator(nodeB, nodeB), 0);
    });

    it('sorts parser, other and preload initiators by their cell text', () => {
      const parserNode = createNode({type: Protocol.Network.InitiatorType.Parser, url: 'https://www.example.com/'});
      const otherNode = createNode(null);
      const preloadNode = createNode({type: Protocol.Network.InitiatorType.Preload});

      assert.isBelow(InitiatorComparator(parserNode, otherNode), 0);
      assert.isBelow(InitiatorComparator(otherNode, preloadNode), 0);
      assert.isAbove(InitiatorComparator(preloadNode, parserNode), 0);
    });

    it('sorts a node without a request first', () => {
      const node = createNode(null);
      const nodeWithoutRequest = new Network.NetworkDataGridNode.NetworkNode(createParentView());

      assert.isBelow(InitiatorComparator(nodeWithoutRequest, node), 0);
      assert.isAbove(InitiatorComparator(node, nodeWithoutRequest), 0);
    });
  });

  describe('isConsoleOriginated', () => {
    function createRequestWithInitiator(
        resourceType: Common.ResourceType.ResourceType,
        initiator: Protocol.Network.Initiator|null,
        ): SDK.NetworkRequest.NetworkRequest {
      const request = createNetworkRequest({
        url: 'https://www.example.com/api',
        resourceType,
      });
      if (initiator) {
        sinon.stub(request, 'initiator').returns(initiator);
      } else {
        sinon.stub(request, 'initiator').returns(null);
      }
      return request;
    }

    it('returns true for a console fetch with single frame', () => {
      const request = createRequestWithInitiator(Common.ResourceType.resourceTypes.Fetch, {
        type: Protocol.Network.InitiatorType.Script,
        url: urlString``,
        stack: {
          callFrames: [
            {url: '', scriptId: '55' as Protocol.Runtime.ScriptId, functionName: '', lineNumber: 0, columnNumber: 0},
          ],
        },
      });
      assert.isTrue(Network.NetworkDataGridNode.NetworkRequestNode.isConsoleOriginated(request));
    });

    it('returns true for a console XHR with single frame', () => {
      const request = createRequestWithInitiator(Common.ResourceType.resourceTypes.XHR, {
        type: Protocol.Network.InitiatorType.Script,
        url: urlString``,
        stack: {
          callFrames: [
            {url: '', scriptId: '55' as Protocol.Runtime.ScriptId, functionName: '', lineNumber: 0, columnNumber: 0},
          ],
        },
      });
      assert.isTrue(Network.NetworkDataGridNode.NetworkRequestNode.isConsoleOriginated(request));
    });

    it('returns false for a non-fetch/XHR resource type', () => {
      const request = createRequestWithInitiator(Common.ResourceType.resourceTypes.Document, {
        type: Protocol.Network.InitiatorType.Script,
        url: urlString``,
        stack: {
          callFrames: [
            {url: '', scriptId: '55' as Protocol.Runtime.ScriptId, functionName: '', lineNumber: 0, columnNumber: 0},
          ],
        },
      });
      assert.isFalse(Network.NetworkDataGridNode.NetworkRequestNode.isConsoleOriginated(request));
    });

    it('returns false for a non-script initiator', () => {
      const request = createRequestWithInitiator(Common.ResourceType.resourceTypes.Fetch, {
        type: Protocol.Network.InitiatorType.Parser,
        url: urlString`https://example.com`,
      });
      assert.isFalse(Network.NetworkDataGridNode.NetworkRequestNode.isConsoleOriginated(request));
    });

    it('returns false when initiator is null', () => {
      const request = createRequestWithInitiator(Common.ResourceType.resourceTypes.Fetch, null);
      assert.isFalse(Network.NetworkDataGridNode.NetworkRequestNode.isConsoleOriginated(request));
    });

    it('returns false when initiator has a URL', () => {
      const request = createRequestWithInitiator(Common.ResourceType.resourceTypes.Fetch, {
        type: Protocol.Network.InitiatorType.Script,
        url: urlString`https://example.com/script.js`,
        stack: {
          callFrames: [
            {url: '', scriptId: '55' as Protocol.Runtime.ScriptId, functionName: '', lineNumber: 0, columnNumber: 0},
          ],
        },
      });
      assert.isFalse(Network.NetworkDataGridNode.NetworkRequestNode.isConsoleOriginated(request));
    });

    it('returns false when there is no stack', () => {
      const request = createRequestWithInitiator(Common.ResourceType.resourceTypes.Fetch, {
        type: Protocol.Network.InitiatorType.Script,
        url: urlString``,
      });
      assert.isFalse(Network.NetworkDataGridNode.NetworkRequestNode.isConsoleOriginated(request));
    });
  });

  describe('AI button', () => {
    const actionId = 'drjones.network-floating-button';

    afterEach(() => {
      UI.ActionRegistration.maybeRemoveActionExtension(actionId);
      UI.ActionRegistry.ActionRegistry.reset();
      UI.ShortcutRegistry.ShortcutRegistry.removeInstance();
    });

    it('is not rendered when the action is not registered', () => {
      const request = createNetworkRequest({url: 'https://www.example.com/'});
      const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
      const el = renderNodeCell(networkRequestNode, 'name');
      assert.isNull(el.querySelector('devtools-floating-button'));
    });

    it('selects the node and executes the action on click, and does not activate the request', () => {
      registerNoopActions([actionId]);
      const execute = sinon.stub(UI.ActionRegistry.ActionRegistry.instance().getAction(actionId), 'execute');
      const parentView = createParentView();
      const request = createNetworkRequest({url: 'https://www.example.com/'});
      const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(parentView, request);
      const select = sinon.stub(networkRequestNode, 'select');
      const el = renderNodeCell(networkRequestNode, 'name');

      const button = el.querySelector('.ai-button-container devtools-floating-button');
      assert.exists(button);
      assert.strictEqual(button.getAttribute('title'), 'mock');

      button.dispatchEvent(new MouseEvent('mousedown', {bubbles: true}));
      button.dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));
      sinon.assert.notCalled(select);
      sinon.assert.notCalled(parentView.dispatchEventToListeners);

      button.dispatchEvent(new MouseEvent('click', {bubbles: true}));
      sinon.assert.calledOnce(select);
      sinon.assert.calledOnce(execute);
    });
  });

  describe('console originated icon', () => {
    it('adds icon to console-originated fetch', () => {
      const request = createNetworkRequest({
        url: 'https://www.example.com/api',
        resourceType: Common.ResourceType.resourceTypes.Fetch,
      });
      sinon.stub(request, 'initiator').returns({
        type: Protocol.Network.InitiatorType.Script,
        url: urlString``,
        stack: {
          callFrames: [
            {url: '', scriptId: '55' as Protocol.Runtime.ScriptId, functionName: '', lineNumber: 0, columnNumber: 0},
          ],
        },
      });

      const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
      const el = renderNodeCell(networkRequestNode, 'name');
      const icon = el.querySelector('.network-console-icon');
      assert.instanceOf(icon, HTMLElement);
    });

    it('does not add icon to non-console request', () => {
      const request = createNetworkRequest({
        url: 'https://www.example.com/',
        resourceType: Common.ResourceType.resourceTypes.Document,
        mimeType: 'text/html',
      });

      const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
      const el = renderNodeCell(networkRequestNode, 'name');
      const icon = el.querySelector('.network-console-icon');
      assert.isNull(icon);
    });

    for (const url of ['chrome-extension://nnkmpipfcdgmkgepigmhifcgbddoohgk/secret.html',
                       'chrome://settings/reset',
                       'devtools://devtools/bundled/devtools_app.html',
                       'file:///etc/passwd',
                       'blob:devtools://devtools/0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0',
    ]) {
      it(`does not open non-web-safe URL ${url} in a new tab on double-click`, () => {
        const openInNewTabStub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'openInNewTab');
        const request = createNetworkRequest({
          url,
          resourceType: Common.ResourceType.resourceTypes.Document,
        });

        const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
        const el = renderNodeCell(networkRequestNode, 'name');
        el.dispatchEvent(new MouseEvent('dblclick'));

        sinon.assert.notCalled(openInNewTabStub);
      });
    }

    it('opens web-safe URLs in a new tab on double-click', () => {
      const openInNewTabStub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'openInNewTab');
      const request = createNetworkRequest({
        url: 'https://www.example.com/',
        resourceType: Common.ResourceType.resourceTypes.Document,
      });

      const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
      const el = renderNodeCell(networkRequestNode, 'name');
      el.dispatchEvent(new MouseEvent('dblclick'));

      sinon.assert.calledOnceWithExactly(openInNewTabStub, urlString`https://www.example.com/`, undefined);
    });

    it('attributes the new tab to the frame of the request on double-click', () => {
      const openInNewTabStub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'openInNewTab');
      const target = createTarget();
      const frame = getMainFrame(target);
      const requestId = 'REQUEST_ID' as Protocol.Network.RequestId;
      const url = urlString`https://www.example.com/`;
      dispatchEvent(target, 'Network.requestWillBeSent', {
        requestId,
        loaderId: frame.loaderId,
        documentURL: frame.url,
        request: {
          url,
          method: 'GET',
          headers: {},
          initialPriority: Protocol.Network.ResourcePriority.Medium,
          referrerPolicy: Protocol.Network.RequestReferrerPolicy.NoReferrer,
        },
        timestamp: 1,
        wallTime: 1,
        initiator: {type: Protocol.Network.InitiatorType.Other},
        redirectHasExtraInfo: false,
        type: Protocol.Network.ResourceType.Document,
        frameId: frame.id,
      });
      const request = target.model(SDK.NetworkManager.NetworkManager)?.requestForId(requestId);
      assert.exists(request);

      const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
      const el = renderNodeCell(networkRequestNode, 'name');
      el.dispatchEvent(new MouseEvent('dblclick'));

      sinon.assert.calledOnceWithExactly(openInNewTabStub, url, frame.id);
    });
  });

  describe('initiator cell', () => {
    it('renders privileged initiator URLs as inert spans rather than clickable links', () => {
      const request = SDK.NetworkRequest.NetworkRequest.createForImportedHar(
          'har-0',
          urlString`https://www.example.com/asset.js`,
          urlString`https://www.example.com/`,
          {
            type: Protocol.Network.InitiatorType.Parser,
            url: urlString`chrome-extension://nnkmpipfcdgmkgepigmhifcgbddoohgk/secret.html?csrf=1`,
            lineNumber: 0,
          },
      );

      const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(
          {} as Network.NetworkDataGridNode.NetworkLogViewInterface, request);
      const cell = document.createElement('div');
      networkRequestNode.renderCell(cell, 'initiator');

      assert.isNull(cell.querySelector('button.devtools-link'));
      const span = cell.querySelector('span');
      assert.isNotNull(span);
      assert.isFalse(span.classList.contains('devtools-link'));
    });

    function renderInitiatorCell(initiator: Protocol.Network.Initiator,
                                 parentView = createParentView()): HTMLTableCellElement {
      const request = createNetworkRequest({url: 'https://www.example.com/asset.js', initiator});
      const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(parentView, request);
      return renderNodeCell(networkRequestNode, 'initiator');
    }

    it('renders a link and the Script subtitle for a script initiator', () => {
      const parentView = createParentView();
      parentView.linkifier.returns(new Components.Linkifier.Linkifier());
      const callFrame = {
        url: 'https://www.example.com/a.js',
        scriptId: '1' as Protocol.Runtime.ScriptId,
        functionName: '',
        lineNumber: 4,
        columnNumber: 0,
      };

      const cell = renderInitiatorCell({type: Protocol.Network.InitiatorType.Script, stack: {callFrames: [callFrame]}},
                                       parentView);

      assert.lengthOf(cell.children, 2);
      assert.strictEqual(cell.querySelector('.network-cell-subtitle')?.textContent, 'Script');
      assert.isTrue(cell.classList.contains('network-script-initiated'));
      assert.isFalse(cell.classList.contains('network-dim-cell'));
    });

    it('renders a link and the Parser subtitle for a parser initiator', () => {
      const cell =
          renderInitiatorCell({type: Protocol.Network.InitiatorType.Parser, url: 'https://www.example.com/index.html'});

      assert.lengthOf(cell.children, 2);
      assert.strictEqual(cell.querySelector('.network-cell-subtitle')?.textContent, 'Parser');
      assert.include(cell.textContent, 'index.html');
    });

    it('renders a link and a subtitle for a signed exchange initiator', () => {
      const cell = renderInitiatorCell(
          {type: Protocol.Network.InitiatorType.SignedExchange, url: 'https://www.example.com/page.sxg'});

      assert.lengthOf(cell.children, 2);
      assert.strictEqual(cell.querySelector('.network-cell-subtitle')?.textContent, 'signed-exchange');
      assert.include(cell.textContent, 'page.sxg');
    });

    it('renders a dimmed text for a preload initiator', () => {
      const cell = renderInitiatorCell({type: Protocol.Network.InitiatorType.Preload});

      assert.strictEqual(cell.textContent, 'Preload');
      assert.strictEqual(cell.title, 'Preload');
      assert.isTrue(cell.classList.contains('network-dim-cell'));
    });
  });

  it('renders the method cell with a link that reveals the preflight request', () => {
    const request = createNetworkRequest({url: 'https://www.example.com/api', requestMethod: 'POST'});
    const preflightRequest = createNetworkRequest({url: 'https://www.example.com/api', requestMethod: 'OPTIONS'});
    request.setPreflightRequest(preflightRequest);
    const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal');

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'method');
    assert.strictEqual(el.textContent, 'POST + Preflight');
    assert.strictEqual(el.title, 'POST + Preflight');
    assert.lengthOf(el.children, 1);
    const link = el.children[0];
    assert.instanceOf(link, HTMLButtonElement);
    assert.strictEqual(link.textContent, 'Preflight');
    assert.strictEqual(link.title, 'Select preflight request');

    link.click();
    sinon.assert.calledOnceWithExactly(revealStub, preflightRequest, false);
  });

  it('renders an icon link that reveals the request that triggered a preflight request', () => {
    const initiatorRequest = createNetworkRequest({url: 'https://www.example.com/api', requestMethod: 'POST'});
    const request = createNetworkRequest({
      url: 'https://www.example.com/api',
      requestMethod: 'OPTIONS',
      initiator: {type: Protocol.Network.InitiatorType.Preflight},
    });
    sinon.stub(request, 'preflightInitiatorRequest').returns(initiatorRequest);
    const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal');

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const el = renderNodeCell(networkRequestNode, 'initiator');
    assert.strictEqual(el.textContent, 'Preflight');
    const link = el.querySelector<HTMLElement>('button.devtools-link.trailing-link-icon');
    assert.exists(link);
    assert.strictEqual(link.getAttribute('aria-label'), 'Select the request that triggered this preflight');
    assert.strictEqual(link.querySelector('devtools-icon')?.getAttribute('name'), 'arrow-up-down-circle');

    link.click();
    sinon.assert.calledOnceWithExactly(revealStub, initiatorRequest, false);
  });

  it('renders the disclosure cell of a group node', () => {
    const groupNode = new Network.NetworkDataGridNode.NetworkGroupNode(createParentView());
    const dataGrid = new DataGrid.DataGrid.DataGridImpl<Network.NetworkDataGridNode.NetworkNode>({
      displayName: 'Network Log' as Platform.UIString.LocalizedString,
      columns: [{id: 'name', title: 'Name' as Platform.UIString.LocalizedString, sortable: false}],
    });
    groupNode.dataGrid = dataGrid;
    groupNode.parent = dataGrid.rootNode();
    const tr = document.createElement('tr');
    groupNode.createCells(tr);

    assert.isTrue(tr.cells[0].classList.contains('disclosure'));
    assert.strictEqual(tr.cells[0].textContent, '');
  });

  async function renderAdRelatedCellAndExpandTooltip(
      request: SDK.NetworkRequest.NetworkRequest,
      ): Promise<{cell: HTMLTableCellElement, tooltip: HTMLElement}> {
    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const table = document.createElement('table');
    const tr = renderNodeRow(networkRequestNode, ['is-ad-related']);
    table.appendChild(tr);
    renderElementIntoDOM(table);

    const cell = tr.cells[0];
    const tooltip = cell.querySelector('devtools-tooltip');
    assert.isNotNull(tooltip);
    assert.strictEqual(cell.getAttribute('aria-details'), tooltip.id);
    assert.isNull(tooltip.querySelector('.ad-provenance-tooltip'));

    tooltip.showPopover();
    await raf();
    return {cell, tooltip};
  }

  it('renders plain false text without tooltip for non-ad-related request', () => {
    const request = createNetworkRequest({url: 'https://www.example.com/script.js'});
    request.setIsAdRelated(false);

    const networkRequestNode = new Network.NetworkDataGridNode.NetworkRequestNode(createParentView(), request);
    const cell = renderNodeCell(networkRequestNode, 'is-ad-related');

    assert.strictEqual(cell.textContent?.trim(), 'false');
    assert.isNull(cell.querySelector('devtools-tooltip'));
    assert.isNull(cell.getAttribute('aria-details'));
  });

  it('renders ad provenance tooltip with fallback message when provenance is unavailable', async () => {
    const request = createNetworkRequest({url: 'https://www.example.com/ad.js'});
    request.setIsAdRelated(true);

    const {cell, tooltip} = await renderAdRelatedCellAndExpandTooltip(request);

    assert.isFalse(cell.hasAttribute('title'));
    assert.strictEqual(tooltip.querySelector('.ad-provenance-tooltip-title')?.textContent,
                       'No provenance data is available');
  });

  it('renders ad provenance tooltip with fallback message when provenance is an empty object', async () => {
    const request = createNetworkRequest({url: 'https://www.example.com/ad.js'});
    request.setIsAdRelated(true);
    request.setAdProvenance({});

    const {tooltip} = await renderAdRelatedCellAndExpandTooltip(request);

    assert.strictEqual(tooltip.querySelector('.ad-provenance-tooltip-title')?.textContent,
                       'No provenance data is available');
  });

  it('renders ad provenance tooltip with fallback message when ancestryChain is empty', async () => {
    const request = createNetworkRequest({url: 'https://www.example.com/ad.js'});
    request.setIsAdRelated(true);
    request.setAdProvenance({adScriptAncestry: {ancestryChain: []}});

    const {tooltip} = await renderAdRelatedCellAndExpandTooltip(request);

    assert.strictEqual(tooltip.querySelector('.ad-provenance-tooltip-title')?.textContent,
                       'No provenance data is available');
  });

  it('renders ad provenance tooltip with filter list rule', async () => {
    const request = createNetworkRequest({url: 'https://ads.example.com/banner.png'});
    request.setIsAdRelated(true);
    request.setAdProvenance({filterlistRule: '||ads.example.com^'});

    const {tooltip} = await renderAdRelatedCellAndExpandTooltip(request);

    assert.strictEqual(tooltip.querySelector('.ad-provenance-tooltip-title')?.textContent, 'Filter list rule');
    assert.strictEqual(tooltip.querySelector('.ad-provenance-tooltip-content')?.textContent, '||ads.example.com^');
  });

  it('renders ad provenance tooltip with script name fallback when target is null', async () => {
    const request = createNetworkRequest({url: 'https://www.example.com/pixel.gif'});
    request.setIsAdRelated(true);
    request.setAdProvenance({
      adScriptAncestry: {
        ancestryChain: [
          {
            scriptId: '1' as Protocol.Runtime.ScriptId,
            debuggerId: 'dbg-1' as Protocol.Runtime.UniqueDebuggerId,
            name: 'https://ads.example.com/child.js',
          },
          {
            scriptId: '2' as Protocol.Runtime.ScriptId,
            debuggerId: 'dbg-1' as Protocol.Runtime.UniqueDebuggerId,
            name: 'https://ads.example.com/root.js',
          },
        ],
        rootScriptFilterlistRule: '||ads.example.com/root.js^',
      },
    });
    sinon.stub(SDK.NetworkManager.NetworkManager, 'forRequest').withArgs(request).returns(null);

    const {tooltip} = await renderAdRelatedCellAndExpandTooltip(request);

    const titles = Array.from(tooltip.querySelectorAll('.ad-provenance-tooltip-title')).map(el => el.textContent);
    assert.deepEqual(titles, ['Creator ad script ancestry', 'Root script filter list rule']);
    assert.isNull(tooltip.querySelector('.devtools-link'));
    const contents = tooltip.querySelectorAll('.ad-provenance-tooltip-content');
    assert.lengthOf(contents, 2);
    const scriptNames = Array.from(contents[0].querySelectorAll('div')).map(el => el.textContent?.trim());
    assert.deepEqual(scriptNames, ['https://ads.example.com/child.js', 'https://ads.example.com/root.js']);
    assert.strictEqual(contents[1].textContent?.trim(), '||ads.example.com/root.js^');
  });

  it('renders ad provenance tooltip with ad script ancestry and root filter list rule', async () => {
    Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
    const target = createTarget();
    const networkManager = target.model(SDK.NetworkManager.NetworkManager);

    const childScriptId = '1' as Protocol.Runtime.ScriptId;
    const rootScriptId = '2' as Protocol.Runtime.ScriptId;
    const debuggerId = 'dbg-1' as Protocol.Runtime.UniqueDebuggerId;
    for (const [scriptId, url] of [[childScriptId, 'https://ads.example.com/child.js'],
                                   [rootScriptId, 'https://ads.example.com/root.js'],
    ] as const) {
      dispatchEvent(target, 'Debugger.scriptParsed', {
        scriptId,
        url,
        startLine: 0,
        startColumn: 0,
        endLine: 10,
        endColumn: 10,
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
        hash: '',
        buildId: '',
      });
    }

    const request = createNetworkRequest({url: 'https://www.example.com/pixel.gif'});
    request.setIsAdRelated(true);
    request.setAdProvenance({
      adScriptAncestry: {
        ancestryChain: [
          {scriptId: childScriptId, debuggerId, name: 'https://ads.example.com/child.js'},
          {scriptId: rootScriptId, debuggerId, name: 'https://ads.example.com/root.js'},
        ],
        rootScriptFilterlistRule: '||ads.example.com/root.js^',
      },
    });
    sinon.stub(SDK.NetworkManager.NetworkManager, 'forRequest').withArgs(request).returns(networkManager);

    const {tooltip} = await renderAdRelatedCellAndExpandTooltip(request);

    const titles = Array.from(tooltip.querySelectorAll('.ad-provenance-tooltip-title')).map(el => el.textContent);
    assert.deepEqual(titles, ['Creator ad script ancestry', 'Root script filter list rule']);
    const links = Array.from(tooltip.querySelectorAll('.devtools-link')).map(el => el.textContent?.trim());
    assert.deepEqual(links, ['child.js:1', 'root.js:1']);
    const contents = tooltip.querySelectorAll('.ad-provenance-tooltip-content');
    assert.lengthOf(contents, 2);
    assert.strictEqual(contents[1].textContent?.trim(), '||ads.example.com/root.js^');
  });

  it('stops mousedown, contextmenu, and copy events from bubbling out of the ad provenance tooltip', async () => {
    const request = createNetworkRequest({url: 'https://ads.example.com/banner.png'});
    request.setIsAdRelated(true);
    request.setAdProvenance({filterlistRule: '||ads.example.com^'});

    const {cell, tooltip} = await renderAdRelatedCellAndExpandTooltip(request);
    const content = tooltip.querySelector('.ad-provenance-tooltip-content');
    assert.isNotNull(content);

    for (const eventType of ['mousedown', 'contextmenu', 'copy']) {
      const cellListener = sinon.spy();
      cell.addEventListener(eventType, cellListener);
      content.dispatchEvent(new Event(eventType, {bubbles: true}));
      sinon.assert.notCalled(cellListener);
      cell.removeEventListener(eventType, cellListener);
    }
  });
});
