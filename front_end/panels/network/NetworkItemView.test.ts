// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as NetworkTimeCalculator from '../../models/network_time_calculator/network_time_calculator.js';
import {assertScreenshot, doubleRaf, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createNetworkRequest} from '../../testing/NetworkRequestHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as NetworkForward from './forward/forward.js';
import * as Network from './network.js';

function createNetworkItemView(request?: SDK.NetworkRequest.NetworkRequest) {
  if (!request) {
    request = createNetworkRequest({url: 'https://www.example.com/foo.html', finished: true});
  }
  const view = createViewFunctionStub(Network.NetworkItemView.NetworkItemView);
  const networkItemView = new Network.NetworkItemView.NetworkItemView(
      request, new NetworkTimeCalculator.NetworkTimeCalculator(true), undefined, view);
  renderElementIntoDOM(networkItemView);
  return {networkItemView, view};
}

describe('NetworkItemView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  it('reveals header in RequestHeadersView', async () => {
    const revealHeader = sinon.stub();
    const view = createViewFunctionStub(Network.NetworkItemView.NetworkItemView, {revealHeader});
    const request = createNetworkRequest({url: 'https://www.example.com/foo.html', finished: true});
    const networkItemView = new Network.NetworkItemView.NetworkItemView(
        request, new NetworkTimeCalculator.NetworkTimeCalculator(true), undefined, view);

    networkItemView.revealHeader(NetworkForward.UIRequestLocation.UIHeaderSection.RESPONSE, 'headerName');

    assert.strictEqual(view.input.selectedTab, NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT);
    sinon.assert.calledOnceWithExactly(revealHeader, NetworkForward.UIRequestLocation.UIHeaderSection.RESPONSE,
                                       'headerName');
  });
});

describe('NetworkItemView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let request: SDK.NetworkRequest.NetworkRequest;

  beforeEach(async () => {
    request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 200,
      finished: true,
    });
  });

  it('shows indicator for overridden headers and responses', async () => {
    request.setWasIntercepted(true);
    request.hasOverriddenContent = true;
    request.responseHeaders = [{name: 'foo', value: 'overridden'}];
    request.originalResponseHeaders = [{name: 'foo', value: 'original'}];

    const {view} = createNetworkItemView(request);
    const input = await view.nextInput;

    assert.isTrue(input.hasOverriddenHeaders);
    assert.isTrue(input.hasOverriddenContent);
  });

  it('shows indicator for overridden headers', async () => {
    request.setWasIntercepted(true);
    request.responseHeaders = [{name: 'foo', value: 'overridden'}];
    request.originalResponseHeaders = [{name: 'foo', value: 'original'}];

    const {view} = createNetworkItemView(request);
    const input = await view.nextInput;

    assert.isTrue(input.hasOverriddenHeaders);
    assert.isFalse(input.hasOverriddenContent);
  });

  it('shows indicator for overridden content', async () => {
    request.setWasIntercepted(true);
    request.hasOverriddenContent = true;

    const {view} = createNetworkItemView(request);
    const input = await view.nextInput;

    assert.isFalse(input.hasOverriddenHeaders);
    assert.isTrue(input.hasOverriddenContent);
  });

  it('does not show indicator for unoverriden request', async () => {
    const {view} = createNetworkItemView(request);
    const input = await view.nextInput;

    assert.isFalse(input.hasOverriddenHeaders);
    assert.isFalse(input.hasOverriddenContent);
  });

  it('shows the Response and EventSource tab for text/event-stream requests', async () => {
    request.mimeType = 'text/event-stream';
    const {view} = createNetworkItemView(request);
    const input = await view.nextInput;

    assert.isTrue(input.isEventStream);
  });

  it('shows the ConnectionInfo tab for DirectSocket requests', async () => {
    request.setResourceType(Common.ResourceType.resourceTypes.DirectSocket);
    request.directSocketInfo = {
      type: SDK.NetworkRequest.DirectSocketType.TCP,
      status: SDK.NetworkRequest.DirectSocketStatus.OPENING,
      createOptions: {
        remoteAddr: '127.0.0.1',
        remotePort: 2545,
        noDelay: false,
        keepAliveDelay: 1000,
        sendBufferSize: 1002,
        receiveBufferSize: 1003,
        dnsQueryType: undefined,
      },
    };

    const {view} = createNetworkItemView(request);
    const input = await view.nextInput;

    assert.isTrue(input.isDirectSocket);
    assert.strictEqual(input.selectedTab, NetworkForward.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CONNECTION);
  });

  it('removes its element from the DOM when detached', () => {
    const {networkItemView} = createNetworkItemView(request);
    const parentElement = networkItemView.element.parentElement;
    assert.isNotNull(parentElement);
    assert.isTrue(parentElement.contains(networkItemView.element));

    networkItemView.detach();

    assert.isFalse(parentElement.contains(networkItemView.element));
  });

  it('does not duplicate RequestPayloadView when switching away from and back to the Payload tab', async () => {
    const requestWithPayload = createNetworkRequest({
      url: 'https://www.example.com/foo.html?a=1',
      statusCode: 200,
      finished: true,
    });
    const networkItemView = new Network.NetworkItemView.NetworkItemView(
        requestWithPayload, new NetworkTimeCalculator.NetworkTimeCalculator(true),
        NetworkForward.UIRequestLocation.UIRequestTabs.PAYLOAD);
    renderElementIntoDOM(networkItemView);
    await UI.Widget.Widget.allUpdatesComplete;

    const payloadTab = networkItemView.element.querySelector<HTMLElement>('#payload');
    assert.isNotNull(payloadTab);
    const payloadTabWidget = UI.Widget.Widget.get(payloadTab);
    assert.isDefined(payloadTabWidget);

    const tabbedPane = networkItemView.element.querySelector('devtools-tabbed-pane');
    assert.isNotNull(tabbedPane);

    tabbedPane.dispatchEvent(new CustomEvent('select', {
      detail: {
        tabId: NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT,
        isUserGesture: true,
      },
    }));
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    tabbedPane.dispatchEvent(new CustomEvent('select', {
      detail: {
        tabId: NetworkForward.UIRequestLocation.UIRequestTabs.PAYLOAD,
        isUserGesture: true,
      },
    }));
    await UI.Widget.Widget.allUpdatesComplete;

    assert.lengthOf(payloadTabWidget.children(), 1);
    const payloadWidgetElement = payloadTab.querySelector<HTMLElement>('devtools-widget');
    assert.isNotNull(payloadWidgetElement);
    assert.instanceOf(UI.Widget.Widget.get(payloadWidgetElement), Network.RequestPayloadView.RequestPayloadView);
  });

  it('preserves tab widget state across tab switches', async () => {
    request.responseHeaders = [{name: 'Content-Type', value: 'text/html'}];
    request.responseHeadersText = 'HTTP/1.1 200 OK\r\nContent-Type: text/html\r\n';

    const networkItemView =
        new Network.NetworkItemView.NetworkItemView(request, new NetworkTimeCalculator.NetworkTimeCalculator(true));
    renderElementIntoDOM(networkItemView);
    await UI.Widget.Widget.allUpdatesComplete;

    const rawCheckbox = networkItemView.element.querySelector<UI.UIUtils.CheckboxLabel>(
        '[aria-label="Response headers"] devtools-checkbox');
    assert.isNotNull(rawCheckbox);
    assert.isFalse(rawCheckbox.checked);

    rawCheckbox.click();
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isTrue(rawCheckbox.checked);
    assert.isNotNull(networkItemView.element.querySelector('.raw-headers-row'));

    const tabbedPaneElement = networkItemView.element.querySelector('devtools-tabbed-pane');
    assert.isNotNull(tabbedPaneElement);
    const tabbedPane = tabbedPaneElement.getWidget();
    assert.isDefined(tabbedPane);

    tabbedPane.selectTab(NetworkForward.UIRequestLocation.UIRequestTabs.TIMING, /* userGesture= */ true);
    await UI.Widget.Widget.allUpdatesComplete;

    tabbedPane.selectTab(NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT, /* userGesture= */ true);
    await UI.Widget.Widget.allUpdatesComplete;

    const rawCheckboxAfterSwitch = networkItemView.element.querySelector<UI.UIUtils.CheckboxLabel>(
        '[aria-label="Response headers"] devtools-checkbox');
    assert.isNotNull(rawCheckboxAfterSwitch);
    assert.isTrue(rawCheckboxAfterSwitch.checked,
                  'Expected Raw response headers toggle state to be preserved across tab switches');
    assert.isNotNull(networkItemView.element.querySelector('.raw-headers-row'));

    networkItemView.detach();
  });

  describe('Payload and Response split view', () => {
    function createRequestWithJsonPayload(): SDK.NetworkRequest.NetworkRequest {
      const req = createNetworkRequest({
        url: 'https://www.example.com/api/orders?region=eu',
        statusCode: 200,
        finished: true,
        mimeType: 'application/json',
        requestHeaders: [{name: 'Content-Type', value: 'application/json'}],
      });
      sinon.stub(req, 'requestFormData').resolves(JSON.stringify({id: 42, status: 'pending'}));
      sinon.stub(req, 'requestContentData')
          .resolves(new TextUtils.ContentData.ContentData(JSON.stringify({result: {ok: true, orderId: 42}}), false,
                                                          'application/json'));
      return req;
    }

    it('exposes the split toggle on Payload, Preview, and Response tabs when the request has a payload', async () => {
      const req = createRequestWithJsonPayload();
      const view = createViewFunctionStub(Network.NetworkItemView.NetworkItemView);
      const networkItemView =
          new Network.NetworkItemView.NetworkItemView(req, new NetworkTimeCalculator.NetworkTimeCalculator(true),
                                                      NetworkForward.UIRequestLocation.UIRequestTabs.PAYLOAD, view);
      renderElementIntoDOM(networkItemView);

      let input = await view.nextInput;
      assert.isTrue(input.showSplitToggle);
      assert.isFalse(input.splitPayloadAndResponse);
      assert.strictEqual(input.splitResponseTab, NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW);

      input.onTabSelect(NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW);
      input = await view.nextInput;
      assert.isTrue(input.showSplitToggle);

      input.onTabSelect(NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE);
      input = await view.nextInput;
      assert.isTrue(input.showSplitToggle);

      networkItemView.detach();
    });

    it('hides the split toggle on non-split tabs', async () => {
      const reqWithPayload = createRequestWithJsonPayload();
      const view = createViewFunctionStub(Network.NetworkItemView.NetworkItemView);
      const networkItemView = new Network.NetworkItemView.NetworkItemView(
          reqWithPayload, new NetworkTimeCalculator.NetworkTimeCalculator(true),
          NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT, view);
      renderElementIntoDOM(networkItemView);

      const headersInput = await view.nextInput;
      assert.isFalse(headersInput.showSplitToggle);
      networkItemView.detach();
    });

    it('hides the split toggle for requests without a payload', async () => {
      const plainReq = createNetworkRequest({url: 'https://www.example.com/plain.json', finished: true});
      const plainView = createViewFunctionStub(Network.NetworkItemView.NetworkItemView);
      const plainItemView = new Network.NetworkItemView.NetworkItemView(
          plainReq, new NetworkTimeCalculator.NetworkTimeCalculator(true),
          NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW, plainView);
      renderElementIntoDOM(plainItemView);

      const plainInput = await plainView.nextInput;
      assert.isFalse(plainInput.showSplitToggle);
      plainItemView.detach();
    });

    it('persists split toggle state in settings when toggled', async () => {
      const req = createRequestWithJsonPayload();
      const view = createViewFunctionStub(Network.NetworkItemView.NetworkItemView);
      const networkItemView =
          new Network.NetworkItemView.NetworkItemView(req, new NetworkTimeCalculator.NetworkTimeCalculator(true),
                                                      NetworkForward.UIRequestLocation.UIRequestTabs.PAYLOAD, view);
      renderElementIntoDOM(networkItemView);

      const initialInput = await view.nextInput;
      assert.isFalse(initialInput.splitPayloadAndResponse);

      initialInput.onToggleSplitPayloadAndResponse();
      const enabledInput = await view.nextInput;
      assert.isTrue(enabledInput.splitPayloadAndResponse);
      assert.isTrue(
          Common.Settings.Settings.instance().createSetting('network-item-view-split-payload-response', false).get());

      enabledInput.onToggleSplitPayloadAndResponse();
      const disabledInput = await view.nextInput;
      assert.isFalse(disabledInput.splitPayloadAndResponse);
      networkItemView.detach();
    });

    it('remembers whether Preview or Response was last visited for the Payload split view', async () => {
      const req = createRequestWithJsonPayload();
      const view = createViewFunctionStub(Network.NetworkItemView.NetworkItemView);
      const networkItemView =
          new Network.NetworkItemView.NetworkItemView(req, new NetworkTimeCalculator.NetworkTimeCalculator(true),
                                                      NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE, view);
      renderElementIntoDOM(networkItemView);

      let input = await view.nextInput;
      assert.strictEqual(input.splitResponseTab, NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE);

      input.onTabSelect(NetworkForward.UIRequestLocation.UIRequestTabs.PAYLOAD);
      input = await view.nextInput;
      assert.strictEqual(input.splitResponseTab, NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE);

      input.onTabSelect(NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW);
      input = await view.nextInput;
      assert.strictEqual(input.splitResponseTab, NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW);

      input.onTabSelect(NetworkForward.UIRequestLocation.UIRequestTabs.PAYLOAD);
      input = await view.nextInput;
      assert.strictEqual(input.splitResponseTab, NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW);
      networkItemView.detach();
    });

    it('uses Response as the split secondary tab for EventStream requests', async () => {
      const req = createRequestWithJsonPayload();
      req.mimeType = 'text/event-stream';
      const view = createViewFunctionStub(Network.NetworkItemView.NetworkItemView);
      const networkItemView =
          new Network.NetworkItemView.NetworkItemView(req, new NetworkTimeCalculator.NetworkTimeCalculator(true),
                                                      NetworkForward.UIRequestLocation.UIRequestTabs.PAYLOAD, view);
      renderElementIntoDOM(networkItemView);

      const input = await view.nextInput;
      assert.isTrue(input.showSplitToggle);
      assert.strictEqual(input.splitResponseTab, NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE);
      networkItemView.detach();
    });

    it('renders Payload and Preview inside a split view via DEFAULT_VIEW and wires the toggle callback', async () => {
      const req = createRequestWithJsonPayload();
      const onToggleSplitPayloadAndResponse = sinon.spy();
      const host = new UI.Widget.VBox();
      renderElementIntoDOM(host, {includeCommonStyles: true, width: 640, height: 320});

      const baseInput: Network.NetworkItemView.ViewInput = {
        request: req,
        calculator: new NetworkTimeCalculator.NetworkTimeCalculator(true),
        selectedTab: NetworkForward.UIRequestLocation.UIRequestTabs.PAYLOAD,
        isDirectSocket: false,
        isWebSocket: false,
        isEventStream: false,
        hasPayload: true,
        hasTrustTokens: false,
        hasUnsuccessfulTrustToken: false,
        hasCookies: false,
        hasThirdPartyCookiePhaseoutIssue: false,
        hasDeviceBoundSessions: false,
        hasOverriddenHeaders: false,
        hasSignedExchangeErrors: false,
        hasOverriddenContent: false,
        showSplitToggle: true,
        splitPayloadAndResponse: false,
        splitResponseTab: NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW,
        onTabSelect: sinon.spy(),
        onToggleSplitPayloadAndResponse,
        onClose: sinon.spy(),
      };

      Network.NetworkItemView.DEFAULT_VIEW(baseInput, {}, host.contentElement);
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isNull(host.contentElement.querySelector('devtools-split-view.network-item-payload-split'));
      const toggleButton = host.contentElement.querySelector<HTMLElement>('.tabbed-pane-right-toolbar devtools-button');
      assert.exists(toggleButton);
      toggleButton.click();
      sinon.assert.calledOnce(onToggleSplitPayloadAndResponse);

      Network.NetworkItemView.DEFAULT_VIEW({...baseInput, splitPayloadAndResponse: true}, {}, host.contentElement);
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();

      const splitView = host.contentElement.querySelector('devtools-split-view.network-item-payload-split');
      assert.exists(splitView);
      const headers =
          Array.from(splitView.querySelectorAll('.network-item-split-pane-header')).map(el => el.textContent?.trim());
      assert.deepEqual(headers, ['Payload', 'Preview']);
      assert.exists(splitView.querySelector('.request-payload-view'));
      host.detach();
    });

    it('reveals response body when split view is active', async () => {
      Common.Settings.Settings.instance().createSetting('network-item-view-split-payload-response', false).set(true);
      const revealResponseBody = sinon.stub().resolves();
      const view = createViewFunctionStub(Network.NetworkItemView.NetworkItemView, {revealResponseBody});
      const req = createRequestWithJsonPayload();
      const networkItemView =
          new Network.NetworkItemView.NetworkItemView(req, new NetworkTimeCalculator.NetworkTimeCalculator(true),
                                                      NetworkForward.UIRequestLocation.UIRequestTabs.PAYLOAD, view);
      renderElementIntoDOM(networkItemView);
      await view.nextInput;

      await networkItemView.revealResponseBody({lineNumber: 0, columnNumber: 2});

      assert.strictEqual(view.input.selectedTab, NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE);
      assert.isTrue(view.input.splitPayloadAndResponse);
      sinon.assert.calledOnceWithExactly(revealResponseBody, {lineNumber: 0, columnNumber: 2});
      networkItemView.detach();
    });

    it('renders Payload and Preview side-by-side screenshot', async () => {
      Common.Settings.Settings.instance().createSetting('network-item-view-split-payload-response', false).set(true);
      const req = createRequestWithJsonPayload();
      const networkItemView =
          new Network.NetworkItemView.NetworkItemView(req, new NetworkTimeCalculator.NetworkTimeCalculator(true),
                                                      NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW);
      renderElementIntoDOM(networkItemView, {includeCommonStyles: true, width: 640, height: 320});
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();

      const splitView = networkItemView.element.querySelector('devtools-split-view.network-item-payload-split');
      assert.exists(splitView);
      await assertScreenshot('network/network_item_view_payload_split.png');
      networkItemView.detach();
    });
  });
});
