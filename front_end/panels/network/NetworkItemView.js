// Copyright 2010 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import '../../ui/kit/kit.js';
import '../../ui/legacy/legacy.js';
import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as NetworkForward from '../../panels/network/forward/forward.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';
import { Directives, html, nothing, render } from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import * as NetworkComponents from './components/components.js';
import { EventSourceMessagesView } from './EventSourceMessagesView.js';
import networkItemViewStyles from './networkItemView.css.js';
import { RequestCookiesView } from './RequestCookiesView.js';
import { RequestDeviceBoundSessionsView, } from './RequestDeviceBoundSessionsView.js';
import { RequestHeadersView } from './RequestHeadersView.js';
import { RequestInitiatorView } from './RequestInitiatorView.js';
import { RequestPayloadView } from './RequestPayloadView.js';
import { RequestPreviewView } from './RequestPreviewView.js';
import { RequestResponseView } from './RequestResponseView.js';
import { RequestTimingView } from './RequestTimingView.js';
import { ResourceDirectSocketChunkView, } from './ResourceDirectSocketChunkView.js';
import { ResourceWebSocketFrameView } from './ResourceWebSocketFrameView.js';
const { widget, widgetRef } = UI.Widget;
const UIStrings = {
    /**
     * @description Title of a tab in network item view of the Network panel for
     * viewing HTTP request/response headers.
     */
    headers: 'Headers',
    /**
     * @description Title of a tab in network item view of the Network panel for
     * viewing DirectSocket connection info.
     */
    connectionInfo: 'Connection info',
    /**
     * @description Title of a tab in network item view of the Network panel for
     * viewing request payload parameters and form data.
     */
    payload: 'Payload',
    /**
     * @description Title of a tab in network item view of the Network panel for
     * viewing WebSocket or DirectSocket messages.
     */
    messages: 'Messages',
    /**
     * @description Accessible tooltip for the WebSocket messages tab in network
     * item view of the Network panel.
     */
    websocketMessages: 'WebSocket messages',
    /**
     * @description Accessible tooltip for the DirectSocket messages tab in
     * network item view of the Network panel.
     */
    directsocketMessages: 'DirectSocket messages',
    /**
     * @description Title of a tab in network item view of the Network panel for
     * viewing Server-Sent Event (EventStream) messages.
     */
    eventstream: 'EventStream',
    /**
     * @description Title of a tab in network item view of the Network panel for
     * previewing response content.
     */
    preview: 'Preview',
    /**
     * @description Accessible tooltip for the response preview tab in network
     * item view of the Network panel.
     */
    responsePreview: 'Response preview',
    /**
     * @description Tooltip for error icon on preview tab in network item view of
     * the Network panel when signed exchange has errors.
     */
    signedexchangeError: 'SignedExchange error',
    /**
     * @description Title of a tab in network item view of the Network panel for
     * viewing raw response content. A Network response refers to the act of
     * acknowledging a network request. Should not be confused with answer.
     */
    response: 'Response',
    /**
     * @description Accessible tooltip for the raw response data tab in network
     * item view of the Network panel.
     */
    rawResponseData: 'Raw response data',
    /**
     * @description Title of a tab in network item view of the Network panel for
     * viewing request initiator stack trace and chain.
     */
    initiator: 'Initiator',
    /**
     * @description Accessible tooltip for the request initiator tab in network
     * item view of the Network panel. An initiator is a piece of code/entity in
     * the code that initiated/started the network request, i.e. caused the
     * network request. The 'call stack' is the location in the code where the
     * initiation happened.
     */
    requestInitiatorCallStack: 'Request initiator call stack',
    /**
     * @description Title of a tab in network item view of the Network panel for
     * viewing request timing breakdown.
     */
    timing: 'Timing',
    /**
     * @description Accessible tooltip for the request timing tab in network item
     * view of the Network panel.
     */
    requestAndResponseTimeline: 'Request and response timeline',
    /**
     * @description Tooltip text for warning icon on cookies tab in network item
     * view of the Network panel when third-party cookies are blocked.
     */
    thirdPartyPhaseout: 'Cookies blocked due to third-party cookie phaseout',
    /**
     * @description Title of a tab in network item view of the Network panel for
     * viewing Private State Tokens operation details.
     */
    trustTokens: 'Private state tokens',
    /**
     * @description Accessible tooltip for the Private State Tokens tab in network
     * item view of the Network panel.
     */
    trustTokenOperationDetails: 'Private State Token operation details',
    /**
     * @description Title of a tab in network item view of the Network panel for
     * viewing request and response cookies.
     */
    cookies: 'Cookies',
    /**
     * @description Title of the Device Bound Sessions tab in the Network panel. A
     * website may decide to create a session for a user, for example when the
     * user logs in. They can use a protocol to make it a "device bound session".
     * That means that when the session expires, it is only possible for it to be
     * extended on the device it was created on. Thus the session is considered
     * to be bound to that device. For more details on the protocol, see
     * https://github.com/w3c/webappsec-dbsc/blob/main/README.md and
     * https://w3c.github.io/webappsec-dbsc/.
     */
    deviceBoundSessions: 'Device bound sessions',
    /**
     * @description Accessible tooltip for the cookies tab in network item view of
     * the Network panel.
     */
    requestAndResponseCookies: 'Request and response cookies',
    /**
     * @description Tooltip text for status indicator dot on headers tab in
     * network item view of the Network panel when headers are overridden by
     * DevTools.
     */
    containsOverriddenHeaders: 'This response contains headers which are overridden by DevTools',
    /**
     * @description Tooltip text for status indicator dot on response tab in
     * network item view of the Network panel when response content is overridden
     * by DevTools.
     */
    responseIsOverridden: 'This response is overridden by DevTools',
    /**
     * @description Tooltip and accessible label for the toolbar toggle button in
     * the request details tab bar of the Network panel that displays the request
     * payload alongside the response.
     */
    showPayloadAlongsideResponse: 'Show payload alongside response',
    /**
     * @description Tooltip and accessible label for the toolbar toggle button in
     * the request details tab bar of the Network panel that exits the split
     * payload and response view.
     */
    hidePayloadAlongsideResponse: 'Hide split payload view',
};
const str_ = i18n.i18n.registerUIStrings('panels/network/NetworkItemView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
export const DEFAULT_VIEW = (input, output, target) => {
    const shouldRenderTab = (tabId) => input.selectedTab === tabId || Boolean(input.visitedTabs?.has(tabId));
    const splitToggleTitle = input.splitPayloadAndResponse ? i18nString(UIStrings.hidePayloadAlongsideResponse) :
        i18nString(UIStrings.showPayloadAlongsideResponse);
    const renderSplitPane = (responseLabel, responseContent) => 
    // clang-format off
    html `
        <devtools-split-view
          class="network-item-payload-split flex-auto"
          direction="auto"
          sidebar-position="first"
          name="network-item-payload-split"
          sidebar-initial-size="0.5">
          <div slot="sidebar" role="region" class="vbox flex-auto network-item-split-pane"
               aria-label=${i18nString(UIStrings.payload)}>
            <div class="network-item-split-pane-header">${i18nString(UIStrings.payload)}</div>
            <div class="vbox flex-auto network-item-split-pane-body">
              ${widget(RequestPayloadView, { request: input.request })}
            </div>
          </div>
          <div slot="main" role="region" class="vbox flex-auto network-item-split-pane"
               aria-label=${responseLabel}>
            <div class="network-item-split-pane-header">${responseLabel}</div>
            <div class="vbox flex-auto network-item-split-pane-body">
              ${responseContent}
            </div>
          </div>
        </devtools-split-view>
      `;
    // clang-format on
    const renderResponseWidget = () => 
    // clang-format off
    html `
        <devtools-widget
          ${widget(RequestResponseView, { request: input.request })}
          ${widgetRef(RequestResponseView, w => { output.revealResponseBody = w.revealPosition.bind(w); })}>
        </devtools-widget>
      `;
    // clang-format on
    const renderPayloadTabContent = () => {
        if (input.splitPayloadAndResponse) {
            if (input.selectedTab !== "payload" /* NetworkForward.UIRequestLocation.UIRequestTabs.PAYLOAD */) {
                return nothing;
            }
            if (input.splitResponseTab === "response" /* NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE */) {
                return renderSplitPane(i18nString(UIStrings.response), html `${widget(RequestResponseView, { request: input.request })}`);
            }
            return renderSplitPane(i18nString(UIStrings.preview), html `${widget(RequestPreviewView, { request: input.request })}`);
        }
        return shouldRenderTab("payload" /* NetworkForward.UIRequestLocation.UIRequestTabs.PAYLOAD */) ?
            html `${widget(RequestPayloadView, { request: input.request })}` :
            nothing;
    };
    const renderPreviewTabContent = () => {
        if (input.splitPayloadAndResponse) {
            return input.selectedTab === "preview" /* NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW */ ?
                renderSplitPane(i18nString(UIStrings.preview), html `${widget(RequestPreviewView, { request: input.request })}`) :
                nothing;
        }
        return shouldRenderTab("preview" /* NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW */) ?
            html `${widget(RequestPreviewView, { request: input.request })}` :
            nothing;
    };
    const renderResponseTabContent = () => {
        if (input.splitPayloadAndResponse) {
            return input.selectedTab === "response" /* NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE */ ?
                renderSplitPane(i18nString(UIStrings.response), renderResponseWidget()) :
                nothing;
        }
        return shouldRenderTab("response" /* NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE */) ? renderResponseWidget() : nothing;
    };
    // clang-format off
    render(html `
    <style>${networkItemViewStyles}</style>
    <devtools-tabbed-pane
      class="network-item-view flex-auto vbox"
      .headerJslog=${`${VisualLogging.toolbar('request-details').track({
        keydown: 'ArrowUp|ArrowLeft|ArrowDown|ArrowRight|Enter|Space',
    })}`}
      @select=${(e) => {
        if (e.detail.isUserGesture) {
            input.onTabSelect(e.detail.tabId);
        }
    }}>
      <devtools-toolbar class="tabbed-pane-left-toolbar" slot="left">
        <dt-close-button style="margin: 0 5px;" @click=${input.onClose}></dt-close-button>
      </devtools-toolbar>
      ${input.showSplitToggle ? html `
        <devtools-toolbar class="tabbed-pane-right-toolbar" slot="right">
          <devtools-button
            .data=${{
        variant: "icon_toggle" /* Buttons.Button.Variant.ICON_TOGGLE */,
        toggleType: "primary-toggle" /* Buttons.Button.ToggleType.PRIMARY */,
        iconName: 'left-panel-open',
        toggledIconName: 'left-panel-close',
        toggled: input.splitPayloadAndResponse,
        toggleOnClick: false,
        title: splitToggleTitle,
        accessibleLabel: splitToggleTitle,
        jslogContext: 'split-payload-response',
    }}
            @click=${input.onToggleSplitPayloadAndResponse}>
          </devtools-button>
        </devtools-toolbar>
      ` : nothing}
      ${input.isDirectSocket ? html `
        <div
          id=${"direct-socket-connection" /* NetworkForward.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CONNECTION */}
          class="vbox flex-auto"
          label=${i18nString(UIStrings.connectionInfo)}
          tab-tooltip=${i18nString(UIStrings.connectionInfo)}
          ?selected=${Directives.live(input.selectedTab === "direct-socket-connection" /* NetworkForward.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CONNECTION */)}>
          ${shouldRenderTab("direct-socket-connection" /* NetworkForward.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CONNECTION */) ?
        widget(NetworkComponents.DirectSocketConnectionView.DirectSocketConnectionView, { request: input.request }) : nothing}
        </div>
      ` : html `
        <div
          id=${"headers-component" /* NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT */}
          class="vbox flex-auto"
          label=${i18nString(UIStrings.headers)}
          tab-tooltip=${i18nString(UIStrings.headers)}
          ?selected=${Directives.live(input.selectedTab === "headers-component" /* NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT */)}>
          ${shouldRenderTab("headers-component" /* NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT */) ? html `
            <devtools-widget
              ${widget(RequestHeadersView, { request: input.request })}
              ${widgetRef(RequestHeadersView, w => { output.revealHeader = w.revealHeader.bind(w); })}>
            </devtools-widget>
          ` : nothing}
        </div>
        ${input.hasOverriddenHeaders ? html `
          <div slot=${`suffix-${"headers-component" /* NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT */}`} class="status-dot"
               title=${i18nString(UIStrings.containsOverriddenHeaders)}></div>
        ` : nothing}
      `}
      ${input.hasPayload ? html `
        <div
          id=${"payload" /* NetworkForward.UIRequestLocation.UIRequestTabs.PAYLOAD */}
          class="vbox flex-auto"
          label=${i18nString(UIStrings.payload)}
          tab-tooltip=${i18nString(UIStrings.payload)}
          ?selected=${Directives.live(input.selectedTab === "payload" /* NetworkForward.UIRequestLocation.UIRequestTabs.PAYLOAD */)}>
          ${renderPayloadTabContent()}
        </div>
      ` : nothing}
      ${input.isWebSocket ? html `
        <div
          id=${"web-socket-frames" /* NetworkForward.UIRequestLocation.UIRequestTabs.WS_FRAMES */}
          class="vbox flex-auto"
          label=${i18nString(UIStrings.messages)}
          tab-tooltip=${i18nString(UIStrings.websocketMessages)}
          ?selected=${Directives.live(input.selectedTab === "web-socket-frames" /* NetworkForward.UIRequestLocation.UIRequestTabs.WS_FRAMES */)}>
          ${shouldRenderTab("web-socket-frames" /* NetworkForward.UIRequestLocation.UIRequestTabs.WS_FRAMES */) ?
        widget(ResourceWebSocketFrameView, { request: input.request }) : nothing}
        </div>
      ` : input.isDirectSocket ? html `
        <div
          id=${"direct-socket-chunks" /* NetworkForward.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CHUNKS */}
          class="vbox flex-auto"
          label=${i18nString(UIStrings.messages)}
          tab-tooltip=${i18nString(UIStrings.directsocketMessages)}
          ?selected=${Directives.live(input.selectedTab === "direct-socket-chunks" /* NetworkForward.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CHUNKS */)}>
          ${shouldRenderTab("direct-socket-chunks" /* NetworkForward.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CHUNKS */) ?
        widget(ResourceDirectSocketChunkView, { request: input.request }) : nothing}
        </div>
      ` : input.isEventStream ? html `
        <div
          id=${"eventSource" /* NetworkForward.UIRequestLocation.UIRequestTabs.EVENT_SOURCE */}
          class="vbox flex-auto"
          label=${i18nString(UIStrings.eventstream)}
          ?selected=${Directives.live(input.selectedTab === "eventSource" /* NetworkForward.UIRequestLocation.UIRequestTabs.EVENT_SOURCE */)}>
          ${shouldRenderTab("eventSource" /* NetworkForward.UIRequestLocation.UIRequestTabs.EVENT_SOURCE */) ?
        widget(EventSourceMessagesView, { request: input.request }) : nothing}
        </div>
        <div
          id=${"response" /* NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE */}
          class="vbox flex-auto"
          label=${i18nString(UIStrings.response)}
          tab-tooltip=${i18nString(UIStrings.rawResponseData)}
          ?selected=${Directives.live(input.selectedTab === "response" /* NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE */)}>
          ${renderResponseTabContent()}
        </div>
      ` : html `
        <div
          id=${"preview" /* NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW */}
          class="vbox flex-auto"
          label=${i18nString(UIStrings.preview)}
          tab-tooltip=${i18nString(UIStrings.responsePreview)}
          ?selected=${Directives.live(input.selectedTab === "preview" /* NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW */)}>
          ${renderPreviewTabContent()}
        </div>
        ${input.hasSignedExchangeErrors ? html `
          <devtools-icon slot=${`icon-${"preview" /* NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW */}`} class="small" name="cross-circle-filled"
                         title=${i18nString(UIStrings.signedexchangeError)}></devtools-icon>
        ` : nothing}
        <div
          id=${"response" /* NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE */}
          class="vbox flex-auto"
          label=${i18nString(UIStrings.response)}
          tab-tooltip=${i18nString(UIStrings.rawResponseData)}
          ?selected=${Directives.live(input.selectedTab === "response" /* NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE */)}>
          ${renderResponseTabContent()}
        </div>
        ${input.hasOverriddenContent ? html `
          <div slot=${`suffix-${"response" /* NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE */}`} class="status-dot"
               title=${i18nString(UIStrings.responseIsOverridden)}></div>
        ` : nothing}
      `}
      <div
        id=${"initiator" /* NetworkForward.UIRequestLocation.UIRequestTabs.INITIATOR */}
        class="vbox flex-auto"
        label=${i18nString(UIStrings.initiator)}
        tab-tooltip=${i18nString(UIStrings.requestInitiatorCallStack)}
        ?selected=${Directives.live(input.selectedTab === "initiator" /* NetworkForward.UIRequestLocation.UIRequestTabs.INITIATOR */)}>
        ${shouldRenderTab("initiator" /* NetworkForward.UIRequestLocation.UIRequestTabs.INITIATOR */) ?
        widget(RequestInitiatorView, { request: input.request }) : nothing}
      </div>
      <div
        id=${"timing" /* NetworkForward.UIRequestLocation.UIRequestTabs.TIMING */}
        class="vbox flex-auto"
        label=${i18nString(UIStrings.timing)}
        tab-tooltip=${i18nString(UIStrings.requestAndResponseTimeline)}
        ?selected=${Directives.live(input.selectedTab === "timing" /* NetworkForward.UIRequestLocation.UIRequestTabs.TIMING */)}>
        ${shouldRenderTab("timing" /* NetworkForward.UIRequestLocation.UIRequestTabs.TIMING */) ?
        widget(RequestTimingView, { request: input.request, calculator: input.calculator }) : nothing}
      </div>
      ${input.hasTrustTokens ? html `
        <div
          id=${"trust-tokens" /* NetworkForward.UIRequestLocation.UIRequestTabs.TRUST_TOKENS */}
          class="vbox flex-auto"
          label=${i18nString(UIStrings.trustTokens)}
          tab-tooltip=${i18nString(UIStrings.trustTokenOperationDetails)}
          ?selected=${Directives.live(input.selectedTab === "trust-tokens" /* NetworkForward.UIRequestLocation.UIRequestTabs.TRUST_TOKENS */)}>
          ${shouldRenderTab("trust-tokens" /* NetworkForward.UIRequestLocation.UIRequestTabs.TRUST_TOKENS */) ?
        widget(NetworkComponents.RequestTrustTokensView.RequestTrustTokensView, { request: input.request }) : nothing}
        </div>
        ${input.hasUnsuccessfulTrustToken ? html `
          <devtools-icon slot=${`icon-${"trust-tokens" /* NetworkForward.UIRequestLocation.UIRequestTabs.TRUST_TOKENS */}`} class="small" name="cross-circle-filled"></devtools-icon>
        ` : nothing}
      ` : nothing}
      ${input.hasCookies ? html `
        <div
          id=${"cookies" /* NetworkForward.UIRequestLocation.UIRequestTabs.COOKIES */}
          class="vbox flex-auto"
          label=${i18nString(UIStrings.cookies)}
          tab-tooltip=${i18nString(UIStrings.requestAndResponseCookies)}
          ?selected=${Directives.live(input.selectedTab === "cookies" /* NetworkForward.UIRequestLocation.UIRequestTabs.COOKIES */)}>
          ${shouldRenderTab("cookies" /* NetworkForward.UIRequestLocation.UIRequestTabs.COOKIES */) ?
        widget(RequestCookiesView, { request: input.request }) : nothing}
        </div>
        ${input.hasThirdPartyCookiePhaseoutIssue ? html `
          <devtools-icon slot=${`suffix-${"cookies" /* NetworkForward.UIRequestLocation.UIRequestTabs.COOKIES */}`} class="small" name="warning-filled"
                         title=${i18nString(UIStrings.thirdPartyPhaseout)}></devtools-icon>
        ` : nothing}
      ` : nothing}
      ${input.hasDeviceBoundSessions ? html `
        <div
          id=${"device-bound-sessions" /* NetworkForward.UIRequestLocation.UIRequestTabs.DEVICE_BOUND_SESSIONS */}
          class="vbox flex-auto"
          label=${i18nString(UIStrings.deviceBoundSessions)}
          tab-tooltip=${i18nString(UIStrings.deviceBoundSessions)}
          ?selected=${Directives.live(input.selectedTab === "device-bound-sessions" /* NetworkForward.UIRequestLocation.UIRequestTabs.DEVICE_BOUND_SESSIONS */)}>
          ${shouldRenderTab("device-bound-sessions" /* NetworkForward.UIRequestLocation.UIRequestTabs.DEVICE_BOUND_SESSIONS */) ?
        widget(RequestDeviceBoundSessionsView, { request: input.request }) : nothing}
        </div>
      ` : nothing}
    </devtools-tabbed-pane>
  `, target);
    // clang-format on
    // Synchronously sync tabs with the rendered DOM before slotchange fires.
    target.querySelector('devtools-tabbed-pane')?.tabs;
};
export class NetworkItemView extends UI.Widget.VBox {
    #request;
    #calculator;
    #resourceViewTabSetting;
    #splitPayloadAndResponseSetting;
    #view;
    #viewOutput = {};
    #visitedTabs = new Set();
    #selectedTab = "headers-component" /* NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT */;
    #lastSplitResponseTab = "preview" /* NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW */;
    #hasPayload = false;
    #lastSelectionRevision;
    constructor(requestOrElement, calculatorOrView, initialTab, view = DEFAULT_VIEW) {
        super(requestOrElement instanceof HTMLElement ? requestOrElement : undefined);
        this.#view = typeof calculatorOrView === 'function' ? calculatorOrView : view;
        if (requestOrElement && !(requestOrElement instanceof HTMLElement) && calculatorOrView &&
            typeof calculatorOrView !== 'function') {
            this.#configure(requestOrElement, calculatorOrView, initialTab);
        }
    }
    set config(config) {
        if (this.#request === config.request && this.#lastSelectionRevision === config.selectionRevision) {
            return;
        }
        this.#lastSelectionRevision = config.selectionRevision;
        this.#configure(config.request, config.calculator, config.initialTab);
        this.requestUpdate();
    }
    #configure(request, calculator, initialTab) {
        const requestChanged = this.#request !== request;
        if (requestChanged) {
            this.#visitedTabs.clear();
        }
        if (this.isShowing() && this.#request && requestChanged) {
            this.#detachRequestListeners();
        }
        this.#request = request;
        this.#calculator = calculator;
        const firstTab = request.resourceType() === Common.ResourceType.resourceTypes.DirectSocket ? "direct-socket-connection" /* NetworkForward.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CONNECTION */ : "headers-component" /* NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT */;
        this.#resourceViewTabSetting = Common.Settings.Settings.instance().createSetting('resource-view-tab', firstTab);
        this.#splitPayloadAndResponseSetting =
            Common.Settings.Settings.instance().createSetting('network-item-view-split-payload-response', false);
        this.#selectedTab = initialTab || this.#resourceViewTabSetting.get();
        if (this.#selectedTab === "preview" /* NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW */ ||
            this.#selectedTab === "response" /* NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE */) {
            this.#lastSplitResponseTab = this.#selectedTab;
        }
        this.#hasPayload = Boolean(request.queryParameters);
        if (this.isShowing() && requestChanged) {
            this.#attachRequestListeners();
        }
        void this.#updateHasPayload();
    }
    #attachRequestListeners() {
        this.#request.addEventListener(SDK.NetworkRequest.Events.REQUEST_HEADERS_CHANGED, this.#requestHeadersChanged, this);
        this.#request.addEventListener(SDK.NetworkRequest.Events.RESPONSE_HEADERS_CHANGED, this.requestUpdate, this);
        this.#request.addEventListener(SDK.NetworkRequest.Events.TRUST_TOKEN_RESULT_ADDED, this.requestUpdate, this);
    }
    #detachRequestListeners() {
        this.#request.removeEventListener(SDK.NetworkRequest.Events.REQUEST_HEADERS_CHANGED, this.#requestHeadersChanged, this);
        this.#request.removeEventListener(SDK.NetworkRequest.Events.RESPONSE_HEADERS_CHANGED, this.requestUpdate, this);
        this.#request.removeEventListener(SDK.NetworkRequest.Events.TRUST_TOKEN_RESULT_ADDED, this.requestUpdate, this);
    }
    shouldHideOnDetach() {
        return false;
    }
    wasShown() {
        super.wasShown();
        if (!this.#request) {
            return;
        }
        this.#attachRequestListeners();
        this.requestUpdate();
    }
    willHide() {
        super.willHide();
        if (this.#request) {
            this.#detachRequestListeners();
        }
    }
    performUpdate() {
        if (!this.#request) {
            return;
        }
        const isDirectSocket = this.#request.resourceType() === Common.ResourceType.resourceTypes.DirectSocket;
        const isWebSocket = this.#request.resourceType() === Common.ResourceType.resourceTypes.WebSocket;
        const isEventStream = !isDirectSocket && !isWebSocket && this.#request.mimeType === "text/event-stream" /* Platform.MimeType.MimeType.EVENTSTREAM */;
        const firstTab = isDirectSocket ? "direct-socket-connection" /* NetworkForward.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CONNECTION */ : "headers-component" /* NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT */;
        const hasTrustTokens = Boolean(this.#request.trustTokenParams());
        const hasCookies = this.#request.hasRequestCookies() || this.#request.responseCookies.length > 0;
        const hasDeviceBoundSessions = this.#request.getDeviceBoundSessionUsages().length > 0;
        const availableTabs = new Set([
            firstTab,
            "initiator" /* NetworkForward.UIRequestLocation.UIRequestTabs.INITIATOR */,
            "timing" /* NetworkForward.UIRequestLocation.UIRequestTabs.TIMING */,
        ]);
        if (this.#hasPayload) {
            availableTabs.add("payload" /* NetworkForward.UIRequestLocation.UIRequestTabs.PAYLOAD */);
        }
        if (isWebSocket) {
            availableTabs.add("web-socket-frames" /* NetworkForward.UIRequestLocation.UIRequestTabs.WS_FRAMES */);
        }
        else if (isDirectSocket) {
            availableTabs.add("direct-socket-chunks" /* NetworkForward.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CHUNKS */);
        }
        else if (isEventStream) {
            availableTabs.add("eventSource" /* NetworkForward.UIRequestLocation.UIRequestTabs.EVENT_SOURCE */);
            availableTabs.add("response" /* NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE */);
        }
        else {
            availableTabs.add("preview" /* NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW */);
            availableTabs.add("response" /* NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE */);
        }
        if (hasTrustTokens) {
            availableTabs.add("trust-tokens" /* NetworkForward.UIRequestLocation.UIRequestTabs.TRUST_TOKENS */);
        }
        if (hasCookies) {
            availableTabs.add("cookies" /* NetworkForward.UIRequestLocation.UIRequestTabs.COOKIES */);
        }
        if (hasDeviceBoundSessions) {
            availableTabs.add("device-bound-sessions" /* NetworkForward.UIRequestLocation.UIRequestTabs.DEVICE_BOUND_SESSIONS */);
        }
        const selectedTab = availableTabs.has(this.#selectedTab) ? this.#selectedTab : firstTab;
        this.#visitedTabs.add(selectedTab);
        const trustTokenResult = this.#request.trustTokenOperationDoneEvent();
        const canSplitPayload = this.#hasPayload && !isWebSocket && !isDirectSocket;
        const isSplitCompatibleTab = selectedTab === "payload" /* NetworkForward.UIRequestLocation.UIRequestTabs.PAYLOAD */ ||
            selectedTab === "preview" /* NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW */ ||
            selectedTab === "response" /* NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE */;
        const showSplitToggle = canSplitPayload && isSplitCompatibleTab;
        const splitPayloadAndResponse = canSplitPayload && Boolean(this.#splitPayloadAndResponseSetting?.get());
        const splitResponseTab = isEventStream || selectedTab === "response" /* NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE */ ? "response" /* NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE */ :
            selectedTab === "preview" /* NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW */ ? "preview" /* NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW */ :
                this.#lastSplitResponseTab;
        this.#view({
            request: this.#request,
            calculator: this.#calculator,
            selectedTab,
            visitedTabs: new Set(this.#visitedTabs),
            isDirectSocket,
            isWebSocket,
            isEventStream,
            hasPayload: this.#hasPayload,
            hasTrustTokens,
            hasUnsuccessfulTrustToken: Boolean(trustTokenResult &&
                !NetworkComponents.RequestTrustTokensView.statusConsideredSuccess(trustTokenResult.status)),
            hasCookies,
            hasThirdPartyCookiePhaseoutIssue: this.#request.hasThirdPartyCookiePhaseoutIssue(),
            hasDeviceBoundSessions,
            hasOverriddenHeaders: this.#request.hasOverriddenHeaders(),
            hasSignedExchangeErrors: Boolean(this.#request.signedExchangeInfo()?.errors?.length),
            hasOverriddenContent: this.#request.hasOverriddenContent,
            showSplitToggle,
            splitPayloadAndResponse,
            splitResponseTab,
            onTabSelect: tabId => {
                if (this.#selectedTab !== tabId) {
                    this.#selectedTab = tabId;
                    if (tabId === "preview" /* NetworkForward.UIRequestLocation.UIRequestTabs.PREVIEW */ ||
                        tabId === "response" /* NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE */) {
                        this.#lastSplitResponseTab = tabId;
                    }
                    this.#resourceViewTabSetting?.set(tabId);
                    this.requestUpdate();
                }
            },
            onToggleSplitPayloadAndResponse: () => {
                if (!this.#splitPayloadAndResponseSetting) {
                    return;
                }
                this.#splitPayloadAndResponseSetting.set(!this.#splitPayloadAndResponseSetting.get());
                this.requestUpdate();
            },
            onClose: () => {
                if (UI.ActionRegistry.ActionRegistry.instance().hasAction('network.hide-request-details')) {
                    void UI.ActionRegistry.ActionRegistry.instance().getAction('network.hide-request-details').execute();
                }
            },
        }, this.#viewOutput, this.contentElement);
    }
    #requestHeadersChanged() {
        void this.#updateHasPayload();
        this.requestUpdate();
    }
    async #updateHasPayload() {
        const request = this.#request;
        if (!request) {
            return;
        }
        const hasPayload = Boolean(request.queryParameters || await request.requestFormData());
        if (this.#request === request && this.#hasPayload !== hasPayload) {
            this.#hasPayload = hasPayload;
            // The view may have been detached while waiting for the form data;
            // `wasShown()` re-renders anyway when it is shown again.
            if (this.isShowing()) {
                this.requestUpdate();
            }
        }
    }
    request() {
        return this.#request;
    }
    async revealResponseBody(position) {
        this.#selectedTab = "response" /* NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE */;
        this.#lastSplitResponseTab = "response" /* NetworkForward.UIRequestLocation.UIRequestTabs.RESPONSE */;
        this.performUpdate();
        await this.#viewOutput.revealResponseBody?.(position);
    }
    revealHeader(section, header) {
        this.#selectedTab = "headers-component" /* NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT */;
        this.performUpdate();
        this.#viewOutput.revealHeader?.(section, header);
    }
}
//# sourceMappingURL=NetworkItemView.js.map