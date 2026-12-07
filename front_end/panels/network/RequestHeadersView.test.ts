// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as Persistence from '../../models/persistence/persistence.js';
import * as Workspace from '../../models/workspace/workspace.js';
import {
  assertScreenshot,
  dispatchCopyEvent,
  dispatchKeyDownEvent,
  getCleanTextContentFromElements,
  raf,
  renderElementIntoDOM,
} from '../../testing/DOMHelpers.js';
import {cleanTestDOM} from '../../testing/DOMHooks.js';
import {updateHostConfig} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createNetworkRequest} from '../../testing/NetworkRequestHelpers.js';
import {createWorkspaceProject} from '../../testing/OverridesHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {createFileSystemUISourceCode} from '../../testing/UISourceCodeHelpers.js';
import {
  recordedMetricsContain,
  resetRecordedMetrics,
  setupUserMetricHooks,
} from '../../testing/UserMetricsHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as RenderCoordinator from '../../ui/components/render_coordinator/render_coordinator.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';

import * as NetworkForward from './forward/forward.js';
import * as Network from './network.js';

const {urlString} = Platform.DevToolsPath;
const defaultRequest = {
  statusCode: 200,
  statusText: 'OK',
  getInferredStatusText: () => 'OK',
  requestMethod: 'GET',
  url: () => 'https://www.example.com/index.html',
  cachedInMemory: () => true,
  remoteAddress: () => '199.36.158.100:443',
  referrerPolicy: () => Protocol.Network.RequestReferrerPolicy.StrictOriginWhenCrossOrigin,
  sortedResponseHeaders: [
    {name: 'age', value: '0'},
    {name: 'cache-control', value: 'max-age=600'},
    {name: 'content-encoding', value: 'gzip'},
    {name: 'content-length', value: '661'},
  ],
  requestHeadersText: () => '',
  cached: () => true,
  cacheDisabled: () => false,
  requestHeaders: () => [{name: ':method', value: 'GET'}, {name: 'accept-encoding', value: 'gzip, deflate, br'},
                         {name: 'cache-control', value: 'no-cache'}],
  responseHeadersText: `HTTP/1.1 200 OK
  age: 0
  cache-control: max-age=600
  content-encoding: gzip
  content-length: 661
  `,
  wasBlocked: () => false,
  blockedResponseCookies: () => [],
  originalResponseHeaders: [],
  setCookieHeaders: [],
  getAssociatedData: () => null,
  setAssociatedData: () => {},
  earlyHintsHeaders: [
    {name: 'link', value: '<src="/script.js" as="script">'},
  ],
  serverTimings: null,
  responseHeaderValue: () => null,
} as unknown as SDK.NetworkRequest.NetworkRequest;

async function renderHeadersComponent(request: SDK.NetworkRequest.NetworkRequest) {
  Object.setPrototypeOf(request, SDK.NetworkRequest.NetworkRequest.prototype);
  const component = new Network.RequestHeadersView.RequestHeadersView();
  component.request = request;
  renderElementIntoDOM(component, {includeCommonStyles: true});
  await UI.Widget.Widget.allUpdatesComplete;
  await RenderCoordinator.done();
  await UI.Widget.Widget.allUpdatesComplete;
  return component;
}

const getTextFromRow = (row: HTMLElement) => {
  assert.isNotNull(row.shadowRoot);
  const headerNameElement = row.shadowRoot.querySelector('.header-name');
  const headerName = headerNameElement?.textContent?.trim() || '';
  const headerValueElement = row.shadowRoot.querySelector('.header-value');
  const headerValue = headerValueElement?.textContent?.trim() || '';
  return [headerName, headerValue];
};

const getRowsFromCategory = (category: HTMLDetailsElement) => {
  const section = category.lastElementChild;
  assert.instanceOf(section, HTMLElement);
  const rows = (section.shadowRoot ?? section).querySelectorAll<HTMLElement>('devtools-header-section-row');
  return Array.from(rows);
};

const getRowsTextFromCategory = (category: HTMLDetailsElement) => {
  return getRowsFromCategory(category).map(row => getTextFromRow(row));
};

const getRowHighlightStatus = (container: HTMLDetailsElement) => {
  const rows = getRowsFromCategory(container);
  return rows.map(row => {
    const element = row.shadowRoot?.querySelector('.row');
    return element?.classList.contains('header-highlight') || false;
  });
};

describe('RequestHeadersView', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  setupUserMetricHooks();
  let component: Network.RequestHeadersView.RequestHeadersView|null|undefined = null;
  let backendLinking: sinon.SinonStubbedInstance<Network.NetworkPanel.BackendLinking>;

  beforeEach(() => {
    void env.universe.networkPersistenceManager;
    resetRecordedMetrics();
    updateHostConfig({
      devToolsNetworkBackendLinking: {enabled: true},
    });
    backendLinking = sinon.createStubInstance(Network.NetworkPanel.BackendLinking);
    const networkPanel = sinon.createStubInstance(Network.NetworkPanel.NetworkPanel);
    sinon.define(networkPanel, 'backendLinking', backendLinking);
    sinon.stub(Network.NetworkPanel.NetworkPanel, 'instance').returns(networkPanel);
  });

  afterEach(async () => {
    cleanTestDOM();
    await raf();
  });

  it('renders the General section', async () => {
    component = await renderHeadersComponent(defaultRequest);

    const generalCategory = component.contentElement.querySelector('[aria-label="General"]');
    assert.instanceOf(generalCategory, HTMLElement);

    const names = getCleanTextContentFromElements(generalCategory, '.header-name');
    assert.deepEqual(names, [
      'Request URL',
      'Request Method',
      'Status Code',
      'Remote Address',
      'Referrer Policy',
    ]);

    const values = getCleanTextContentFromElements(generalCategory, '.header-value');
    assert.deepEqual(values, [
      'https://www.example.com/index.html',
      'GET',
      '200 OK (from memory cache)',
      '199.36.158.100:443',
      'strict-origin-when-cross-origin',
    ]);

    await assertScreenshot('network/request-headers-view-general.png');
  });

  it('status text of a request from cache memory corresponds to the status code', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com',
      statusCode: 200,
      fromMemoryCache: true,
    });

    component = await renderHeadersComponent(request);

    const statusCodeSection = component.contentElement.querySelector('.status-with-comment');
    assert.strictEqual('200 OK (from memory cache)', statusCodeSection?.textContent);
  });

  it('renders request and response headers', async () => {
    component = await renderHeadersComponent(defaultRequest);

    const responseHeadersCategory = component.contentElement.querySelector('[aria-label="Response headers"]');
    assert.instanceOf(responseHeadersCategory, HTMLDetailsElement);
    assert.deepEqual(
        getRowsTextFromCategory(responseHeadersCategory),
        [['age', '0'], ['cache-control', 'max-age=600'], ['content-encoding', 'gzip'], ['content-length', '661']]);

    const requestHeadersCategory = component.contentElement.querySelector('[aria-label="Request headers"]');
    assert.instanceOf(requestHeadersCategory, HTMLDetailsElement);
    assert.deepEqual(
        getRowsTextFromCategory(requestHeadersCategory),
        [[':method', 'GET'], ['accept-encoding', 'gzip, deflate, br'], ['cache-control', 'no-cache']]);
    await assertScreenshot('network/request-headers-view-response.png');
  });

  it('renders early hints headers', async () => {
    component = await renderHeadersComponent(defaultRequest);

    const earlyHintsCategory = component.contentElement.querySelector('[aria-label="Early hints headers"]');
    assert.instanceOf(earlyHintsCategory, HTMLDetailsElement);
    assert.deepEqual(getRowsTextFromCategory(earlyHintsCategory), [['link', '<src="/script.js" as="script">']]);
    await assertScreenshot('network/request-headers-view-early-hints.png');
  });

  it('passes the request cache-disabled state to the view', async () => {
    const request = SDK.NetworkRequest.NetworkRequest.create(
        'requestId' as Protocol.Network.RequestId, urlString`https://www.example.com`, urlString``, null, null, null);
    request.setCacheDisabled(true);
    const view = createViewFunctionStub(Network.RequestHeadersView.RequestHeadersView);
    const component = new Network.RequestHeadersView.RequestHeadersView(undefined, view);
    renderElementIntoDOM(component);

    component.request = request;

    const input = await view.nextInput;
    assert.isTrue(input.cacheDisabled);
  });

  it('only listens to the request, the workspace and the overrides setting while shown', async () => {
    const request = createNetworkRequest({url: 'https://www.example.com/foo.html'});
    const workspace = Workspace.Workspace.WorkspaceImpl.instance();
    const overridesSettingName =
        Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor.name;
    const countListeners = (): number[] => {
      return [
        request.listeners?.get(SDK.NetworkRequest.Events.REQUEST_HEADERS_CHANGED)?.size ?? 0,
        workspace.listeners?.get(Workspace.Workspace.Events.UISourceCodeAdded)?.size ?? 0,
        Common.Settings.Settings.instance().eventTargetForTest.listeners?.get(overridesSettingName)?.size ?? 0,
      ];
    };
    const initialCounts = countListeners();

    const view = createViewFunctionStub(Network.RequestHeadersView.RequestHeadersView);
    const component = new Network.RequestHeadersView.RequestHeadersView(undefined, view);
    component.request = request;
    assert.deepEqual(countListeners(), initialCounts);

    renderElementIntoDOM(component);
    await view.nextInput;
    assert.deepEqual(countListeners(), initialCounts.map(count => count + 1));

    component.detach();
    assert.deepEqual(countListeners(), initialCounts);
  });

  it('moves its listeners to a request that is set while shown', async () => {
    const oldRequest = createNetworkRequest({url: 'https://www.example.com/foo.html'});
    const newRequest = createNetworkRequest({url: 'https://www.example.com/bar.html'});
    const view = createViewFunctionStub(Network.RequestHeadersView.RequestHeadersView);
    const component = new Network.RequestHeadersView.RequestHeadersView(undefined, view);
    component.request = oldRequest;
    renderElementIntoDOM(component);
    await view.nextInput;

    component.request = newRequest;
    await component.updateComplete;

    assert.strictEqual(view.input.request, newRequest);
    assert.isFalse(oldRequest.hasEventListeners(SDK.NetworkRequest.Events.REQUEST_HEADERS_CHANGED));
    assert.strictEqual(newRequest.listeners?.get(SDK.NetworkRequest.Events.REQUEST_HEADERS_CHANGED)?.size, 1);
    component.detach();
  });

  it('warns for Early Hints preloads only when cache is disabled', async () => {
    const cases = [
      {cacheDisabled: false, relation: 'preload', expectsWarning: false},
      {cacheDisabled: false, relation: 'modulepreload', expectsWarning: false},
      {cacheDisabled: false, relation: 'preconnect', expectsWarning: false},
      {cacheDisabled: true, relation: 'preload', expectsWarning: true},
      {cacheDisabled: true, relation: 'modulepreload', expectsWarning: true},
      {cacheDisabled: true, relation: '"preconnect preload"', expectsWarning: true},
      {cacheDisabled: true, relation: 'preconnect', expectsWarning: false},
      {cacheDisabled: true, relation: 'superpreload', expectsWarning: false},
      {cacheDisabled: true, relation: 'preloadnever', expectsWarning: false},
    ];

    for (const {cacheDisabled, relation, expectsWarning} of cases) {
      const container = document.createElement('div');
      const request = {
        ...defaultRequest,
        earlyHintsHeaders: [{name: 'link', value: `</script.js>; rel=${relation}; as=script`}],
      } as SDK.NetworkRequest.NetworkRequest;

      Network.RequestHeadersView.DEFAULT_VIEW({
        showRequestHeadersText: false,
        showResponseHeadersText: false,
        cacheDisabled,
        request,
        toggleShowRawResponseHeaders: () => {},
        toggleShowRawRequestHeaders: () => {},
        backendLink: null,
      },
                                              undefined, container);

      assert.strictEqual(Boolean(container.querySelector('.early-hints-warning')), expectsWarning,
                         `cacheDisabled=${cacheDisabled}, rel=${relation}`);
    }
  });
  it('emits UMA event when a header value is being copied', async () => {
    component = await renderHeadersComponent(defaultRequest);

    const generalCategory = component.contentElement.querySelector('[aria-label="General"]');
    assert.instanceOf(generalCategory, HTMLElement);

    const spy = sinon.spy(Host.userMetrics, 'actionTaken');
    const headerValue = generalCategory.querySelector('.header-value');
    assert.instanceOf(headerValue, HTMLElement);

    sinon.assert.notCalled(spy);
    dispatchCopyEvent(headerValue);
    sinon.assert.calledWith(spy, Host.UserMetrics.Action.NetworkPanelCopyValue);
  });

  it('can switch between source and parsed view', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    Network.RequestHeadersView.DEFAULT_VIEW({
      showRequestHeadersText: false,
      showResponseHeadersText: true,
      cacheDisabled: false,
      request: defaultRequest,
      toggleShowRawResponseHeaders: function(): void {
        throw new Error('Function not implemented.');
      },
      toggleShowRawRequestHeaders: function(): void {
        throw new Error('Function not implemented.');
      },
      backendLink: null,
    },
                                            undefined, container);
    await UI.Widget.Widget.allUpdatesComplete;
    await RenderCoordinator.done();

    const rawHeadersDiv = container.querySelector('.raw-headers');
    assert.exists(rawHeadersDiv);
    const rawTextContent = rawHeadersDiv.textContent?.replace(/ {2,}/g, '');
    assert.strictEqual(
        rawTextContent,
        'HTTP/1.1 200 OK\nage: 0\ncache-control: max-age=600\ncontent-encoding: gzip\ncontent-length: 661\n');

    Network.RequestHeadersView.DEFAULT_VIEW({
      showRequestHeadersText: false,
      showResponseHeadersText: false,
      cacheDisabled: false,
      request: defaultRequest,
      toggleShowRawResponseHeaders: function(): void {
        throw new Error('Function not implemented.');
      },
      toggleShowRawRequestHeaders: function(): void {
        throw new Error('Function not implemented.');
      },
      backendLink: null,
    },
                                            undefined, container);
    await UI.Widget.Widget.allUpdatesComplete;
    await RenderCoordinator.done();

    const category = container.querySelector('[aria-label="Response headers"]');
    assert.instanceOf(category, HTMLDetailsElement);
    assert.deepEqual(
        getRowsTextFromCategory(category),
        [['age', '0'], ['cache-control', 'max-age=600'], ['content-encoding', 'gzip'], ['content-length', '661']]);
  });

  it('cuts off long raw headers and shows full content on button click', async () => {
    const loremIpsum = `Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor
    incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation
    ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit
    in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat
    cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.`.repeat(10);

    defaultRequest.responseHeadersText = loremIpsum;
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    Network.RequestHeadersView.DEFAULT_VIEW({
      showRequestHeadersText: false,
      showResponseHeadersText: true,
      cacheDisabled: false,
      request: defaultRequest,
      toggleShowRawResponseHeaders: function(): void {
        throw new Error('Function not implemented.');
      },
      toggleShowRawRequestHeaders: function(): void {
        throw new Error('Function not implemented.');
      },
      backendLink: null,
    },
                                            undefined, container);
    await UI.Widget.Widget.allUpdatesComplete;
    await RenderCoordinator.done();

    const responseHeadersCategory = container.querySelector('[aria-label="Response headers"]');
    assert.instanceOf(responseHeadersCategory, HTMLElement);

    const rawHeadersDiv = responseHeadersCategory.querySelector('.raw-headers');
    assert.exists(rawHeadersDiv);
    const shortenedRawTextContent = rawHeadersDiv.textContent?.replace(/ {2,}/g, '');
    assert.strictEqual(shortenedRawTextContent?.length, 2905);

    const showMoreButton = responseHeadersCategory.querySelector('devtools-button');
    assert.instanceOf(showMoreButton, HTMLElement);
    assert.strictEqual(showMoreButton.textContent, 'Show more');
    showMoreButton.click();
    await UI.Widget.Widget.allUpdatesComplete;
    await RenderCoordinator.done();

    const noMoreShowMoreButton = responseHeadersCategory.querySelector('devtools-button');
    assert.isNull(noMoreShowMoreButton);

    const fullRawTextContent = rawHeadersDiv.textContent?.replace(/ {2,}/g, '');
    assert.strictEqual(fullRawTextContent?.length, 4450);
  });

  it('re-renders on request headers update', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com/foo.html',
      responseHeaders: [{name: 'originalName', value: 'originalValue'}],
    });

    component = await renderHeadersComponent(request);
    const responseHeadersCategory = component.contentElement.querySelector('[aria-label="Response headers"]');
    assert.instanceOf(responseHeadersCategory, HTMLDetailsElement);

    assert.deepEqual(getRowsTextFromCategory(responseHeadersCategory), [['originalname', 'originalValue']]);

    request.responseHeaders = [{name: 'updatedName', value: 'updatedValue'}];
    await UI.Widget.Widget.allUpdatesComplete;
    await RenderCoordinator.done();
    await component.updateComplete;
    assert.deepEqual(getRowsTextFromCategory(responseHeadersCategory), [['updatedname', 'updatedValue']]);
  });

  it('can highlight individual response headers', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com/foo.html',
      responseHeaders: [
        {name: 'foo', value: 'bar'},
        {name: 'highlightMe', value: 'some value'},
        {name: 'DevTools', value: 'rock'},
      ],
    });

    component = await renderHeadersComponent(request);

    const responseHeadersCategory = component.contentElement.querySelector('[aria-label="Response headers"]');
    assert.instanceOf(responseHeadersCategory, HTMLDetailsElement);
    assert.deepEqual(
        getRowsTextFromCategory(responseHeadersCategory),
        [['devtools', 'rock'], ['foo', 'bar'], ['highlightme', 'some value']]);

    assert.deepEqual(getRowHighlightStatus(responseHeadersCategory), [false, false, false]);
    component.revealHeader(NetworkForward.UIRequestLocation.UIHeaderSection.RESPONSE, 'HiGhLiGhTmE');
    await UI.Widget.Widget.allUpdatesComplete;
    await RenderCoordinator.done();
    assert.deepEqual(getRowHighlightStatus(responseHeadersCategory), [false, false, true]);
    await assertScreenshot('network/request-headers-view-early-highlight.png');
  });

  it('can highlight individual request headers', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com/foo.html',
      requestHeaders: [
        {name: 'foo', value: 'bar'},
        {name: 'highlightMe', value: 'some value'},
        {name: 'DevTools', value: 'rock'},
      ],
    });

    component = await renderHeadersComponent(request);

    const requestHeadersCategory = component.contentElement.querySelector('[aria-label="Request headers"]');
    assert.instanceOf(requestHeadersCategory, HTMLDetailsElement);
    assert.deepEqual(
        getRowsTextFromCategory(requestHeadersCategory),
        [['devtools', 'rock'], ['foo', 'bar'], ['highlightme', 'some value']]);

    assert.deepEqual(getRowHighlightStatus(requestHeadersCategory), [false, false, false]);
    component.revealHeader(NetworkForward.UIRequestLocation.UIHeaderSection.REQUEST, 'HiGhLiGhTmE');
    await UI.Widget.Widget.allUpdatesComplete;
    await RenderCoordinator.done();
    assert.deepEqual(getRowHighlightStatus(requestHeadersCategory), [false, false, true]);
  });

  it('renders a link to \'.headers\'', async () => {
    const {project} = createFileSystemUISourceCode({
      url: urlString`file:///path/to/overrides/www.example.com/.headers`,
      mimeType: 'text/plain',
      fileSystemPath: 'file:///path/to/overrides',
    });

    await Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance().setProject(project);

    component = await renderHeadersComponent(defaultRequest);

    const responseHeadersCategory = component.contentElement.querySelector('[aria-label="Response headers"]');
    assert.instanceOf(responseHeadersCategory, HTMLElement);

    const linkElements = responseHeadersCategory.querySelectorAll('devtools-link');
    assert.lengthOf(linkElements, 2);

    assert.instanceOf(linkElements[0], HTMLElement);
    assert.strictEqual(linkElements[0].title, 'https://goo.gle/devtools-override');

    assert.instanceOf(linkElements[1], HTMLElement);
    assert.strictEqual(linkElements[1].textContent?.trim(), Persistence.NetworkPersistenceManager.HEADERS_FILENAME);
  });

  it('renders a link to \'.headers\' with overrides enabled and matches screenshot', async () => {
    const {project} = createFileSystemUISourceCode({
      url: urlString`file:///path/to/overrides/www.example.com/.headers`,
      mimeType: 'text/plain',
      fileSystemPath: 'file:///path/to/overrides',
    });

    await Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance().setProject(project);
    Common.Settings.Settings.instance()
        .resolve(Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor)
        .set(true);

    component = await renderHeadersComponent(defaultRequest);

    const responseHeadersCategory = component.contentElement.querySelector('[aria-label="Response headers"]');
    assert.instanceOf(responseHeadersCategory, HTMLElement);

    const linkElements = responseHeadersCategory.querySelectorAll('devtools-link');
    assert.lengthOf(linkElements, 2);

    await assertScreenshot('network/request-headers-view-header-overrides.png');
  });

  it('does not render a link to \'.headers\' if a matching \'.headers\' does not exist', async () => {
    const {project} = createFileSystemUISourceCode({
      url: urlString`file:///path/to/overrides/www.mismatch.com/.headers`,
      mimeType: 'text/plain',
      fileSystemPath: 'file:///path/to/overrides',
    });

    await Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance().setProject(project);

    component = await renderHeadersComponent(defaultRequest);

    const responseHeadersCategory = component.contentElement.querySelector('[aria-label="Response headers"]');
    assert.instanceOf(responseHeadersCategory, HTMLElement);

    const linkElement = responseHeadersCategory.querySelector('devtools-link');
    assert.isNull(linkElement);
  });

  it('allows enabling header overrides via buttons located next to each header', async () => {
    Common.Settings.Settings.instance()
        .resolve(Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor)
        .set(false);

    const request = createNetworkRequest({
      url: 'https://www.example.com/',
      responseHeaders: [
        {name: 'foo', value: 'bar'},
      ],
    });

    await createWorkspaceProject(urlString`file:///path/to/overrides`, [
      {
        name: '.headers',
        path: 'www.example.com/',
        content: '[]',
      },
    ]);

    component = await renderHeadersComponent(request);
    const responseHeaderSection = component.contentElement.querySelector('devtools-response-header-section');
    assert.instanceOf(responseHeaderSection, HTMLElement);
    assert.isNotNull(responseHeaderSection.shadowRoot);
    const headerRow = responseHeaderSection.shadowRoot.querySelector('devtools-header-section-row');
    assert.instanceOf(headerRow, HTMLElement);
    assert.isNotNull(headerRow.shadowRoot);

    const checkRow = (shadowRoot: ShadowRoot, headerName: string, headerValue: string, isEditable: boolean) => {
      assert.strictEqual(shadowRoot.querySelector('.header-name')?.textContent?.trim(), headerName);
      const valueEditableComponent = shadowRoot.querySelector('.header-value devtools-widget');
      if (isEditable) {
        assert.instanceOf(valueEditableComponent, HTMLElement);
        const valueEditable = valueEditableComponent.querySelector('.editable');
        assert.instanceOf(valueEditable, HTMLSpanElement);
        assert.strictEqual(valueEditable.textContent?.trim(), headerValue);
      } else {
        assert.strictEqual(shadowRoot.querySelector('.header-value')?.textContent?.trim(), headerValue);
        assert.isNull(valueEditableComponent);
      }
    };

    checkRow(headerRow.shadowRoot, 'foo', 'bar', false);

    const pencilButton = headerRow.shadowRoot.querySelector('.enable-editing');
    assert.instanceOf(pencilButton, HTMLElement);
    pencilButton.click();
    await UI.Widget.Widget.allUpdatesComplete;
    await RenderCoordinator.done();
    await UI.Widget.Widget.allUpdatesComplete;

    checkRow(headerRow.shadowRoot, 'foo', 'bar', true);
    assert.isTrue(recordedMetricsContain(
        Host.InspectorFrontendHostAPI.EnumeratedHistogram.ActionTaken,
        Host.UserMetrics.Action.HeaderOverrideEnableEditingClicked));
    assert.isTrue(recordedMetricsContain(
        Host.InspectorFrontendHostAPI.EnumeratedHistogram.ActionTaken,
        Host.UserMetrics.Action.PersistenceNetworkOverridesEnabled));
  });

  it('records metrics when a new \'.headers\' file is created', async () => {
    const request = createNetworkRequest({
      url: 'https://www.example.com/',
      responseHeaders: [
        {name: 'foo', value: 'bar'},
      ],
    });
    await createWorkspaceProject(urlString`file:///path/to/overrides`, []);

    component = await renderHeadersComponent(request);
    const responseHeaderSection = component.contentElement.querySelector('devtools-response-header-section');
    assert.instanceOf(responseHeaderSection, HTMLElement);
    assert.isNotNull(responseHeaderSection.shadowRoot);
    const headerRow = responseHeaderSection.shadowRoot.querySelector('devtools-header-section-row');
    assert.instanceOf(headerRow, HTMLElement);
    assert.isNotNull(headerRow.shadowRoot);

    const pencilButton = headerRow.shadowRoot.querySelector('.enable-editing');
    assert.instanceOf(pencilButton, HTMLElement);

    assert.isFalse(recordedMetricsContain(
        Host.InspectorFrontendHostAPI.EnumeratedHistogram.ActionTaken,
        Host.UserMetrics.Action.HeaderOverrideFileCreated));

    pencilButton.click();
    await UI.Widget.Widget.allUpdatesComplete;
    await RenderCoordinator.done();
    await UI.Widget.Widget.allUpdatesComplete;

    assert.isTrue(recordedMetricsContain(
        Host.InspectorFrontendHostAPI.EnumeratedHistogram.ActionTaken,
        Host.UserMetrics.Action.HeaderOverrideFileCreated));
  });

  it('categories can be opened and closed with right/left arrow keys', async () => {
    const component = document.createElement('div');
    Lit.render(
        Network.RequestHeadersView.renderCategory({
          name: 'general',
          title: 'General' as Common.UIString.LocalizedString,
          loggingContext: 'details-general',
          contents: Lit.nothing,
        }),
        component);
    renderElementIntoDOM(component);

    const details = component.querySelector('details');
    const summary = component.querySelector('summary');
    assert.exists(details);
    assert.exists(summary);

    assert.isTrue(details.hasAttribute('open'));

    dispatchKeyDownEvent(summary, {key: 'ArrowLeft'});
    assert.isFalse(details.hasAttribute('open'));

    dispatchKeyDownEvent(summary, {key: 'ArrowDown'});
    assert.isFalse(details.hasAttribute('open'));

    dispatchKeyDownEvent(summary, {key: 'ArrowLeft'});
    assert.isFalse(details.hasAttribute('open'));

    dispatchKeyDownEvent(summary, {key: 'ArrowRight'});
    assert.isTrue(details.hasAttribute('open'));

    dispatchKeyDownEvent(summary, {key: 'ArrowUp'});
    assert.isTrue(details.hasAttribute('open'));
  });

  it('presenter applies backendLink to view input', () => {
    const view = sinon.stub();
    const component = new Network.RequestHeadersView.RequestHeadersView(undefined, view);
    const expectedLink = {
      label: 'APM Trace',
      url: new URL('https://apm.example.com/trace/123'),
    };
    backendLinking.getLink.returns(expectedLink);

    component.request = defaultRequest;
    component.performUpdate();

    sinon.assert.calledOnce(view);
    assert.deepEqual(view.lastCall.args[0].backendLink, expectedLink);

    view.resetHistory();
    backendLinking.getLink.returns(null);
    component.performUpdate();

    sinon.assert.calledOnce(view);
    assert.isNull(view.lastCall.args[0].backendLink);
  });

  it('renders backend link button and matches screenshot', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    Network.RequestHeadersView.DEFAULT_VIEW({
      showRequestHeadersText: false,
      showResponseHeadersText: false,
      cacheDisabled: false,
      request: defaultRequest,
      toggleShowRawResponseHeaders: () => {},
      toggleShowRawRequestHeaders: () => {},
      backendLink: {
        label: 'APM Trace',
        url: new URL('http://localhost:8080/apm/trace/123'),
      },
    },
                                            undefined, container);
    await UI.Widget.Widget.allUpdatesComplete;
    await RenderCoordinator.done();

    const button = container.querySelector<HTMLElement>('.backend-link-button');
    assert.exists(button);
    assert.strictEqual(button.innerText.trim(), 'Open with APM Trace');
    await assertScreenshot('network/request-headers-view-backend-link.png');
  });

  it('renders backend link button and header overrides and matches screenshot', async () => {
    Common.Settings.Settings.instance()
        .resolve(Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor)
        .set(true);
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    Network.RequestHeadersView.DEFAULT_VIEW({
      showRequestHeadersText: false,
      showResponseHeadersText: false,
      cacheDisabled: false,
      request: defaultRequest,
      toggleShowRawResponseHeaders: () => {},
      toggleShowRawRequestHeaders: () => {},
      revealHeadersFile: () => {},
      backendLink: {
        label: 'APM Trace',
        url: new URL('http://localhost:8080/apm/trace/123'),
      },
    },
                                            undefined, container);
    await UI.Widget.Widget.allUpdatesComplete;
    await RenderCoordinator.done();
    await UI.Widget.Widget.allUpdatesComplete;

    const button = container.querySelector<HTMLElement>('.backend-link-button');
    assert.exists(button);
    assert.strictEqual(button.innerText.trim(), 'Open with APM Trace');
    await assertScreenshot('network/request-headers-view-backend-link-and-overrides.png');
  });
});
