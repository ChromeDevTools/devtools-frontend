// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import {assertScreenshot, doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createNetworkRequest} from '../../testing/NetworkRequestHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as ObjectUI from '../../ui/legacy/components/object_ui/object_ui.js';
import * as UI from '../../ui/legacy/legacy.js';
import {render} from '../../ui/lit/lit.js';

import * as Network from './network.js';

const {urlString} = Platform.DevToolsPath;

describe('RequestPayloadView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  const cleanHighlights = () => {
    CSS.highlights.get('highlighted-search-result')?.clear();
    CSS.highlights.get('current-search-result')?.clear();
  };
  beforeEach(cleanHighlights);
  afterEach(cleanHighlights);
  it('decodes headers', async () => {
    const encoded = 'Test+%21%40%23%24%25%5E%26*%28%29_%2B+parameters.';
    const parameterElement = document.createDocumentFragment();
    render(Network.RequestPayloadView.RequestPayloadView.formatParameter(encoded, '', true), parameterElement);
    assert.strictEqual(parameterElement.textContent?.trim(), 'Test !@#$%^&*()_+ parameters.');
  });

  it('does not decode headers if decodeParameters is false', async () => {
    const encoded = 'Test+%21%40%23%24%25%5E%26*%28%29_%2B+parameters.';
    const parameterElement = document.createDocumentFragment();
    render(Network.RequestPayloadView.RequestPayloadView.formatParameter(encoded, '', false), parameterElement);
    assert.strictEqual(parameterElement.textContent?.trim(), encoded);
  });

  it('adds the class name to the element', async () => {
    const parameterElement = document.createDocumentFragment();
    render(Network.RequestPayloadView.RequestPayloadView.formatParameter('test', 'test-class', true), parameterElement);
    const div = parameterElement.firstElementChild;
    assert.isNotNull(div);
    assert.isTrue(div?.classList.contains('test-class'));
  });

  it('adds the empty-value class when value is empty', async () => {
    const parameterElement = document.createDocumentFragment();
    render(Network.RequestPayloadView.RequestPayloadView.formatParameter('', '', true), parameterElement);
    const div = parameterElement.firstElementChild;
    assert.isNotNull(div);
    assert.isTrue(div?.classList.contains('empty-value'));
  });

  it('shows error message when decoding fails', async () => {
    const invalidEncoded = '%E0%A4%A';  // Invalid URI sequence
    const parameterElement = document.createDocumentFragment();
    render(Network.RequestPayloadView.RequestPayloadView.formatParameter(invalidEncoded, '', true), parameterElement);
    const errorSpan = parameterElement.querySelector('.payload-decode-error');
    assert.isNotNull(errorSpan);
    assert.strictEqual(errorSpan?.textContent, '(unable to decode value)');
  });

  it('displays query string parameters', async () => {
    const request = createNetworkRequest({url: 'https://example.com/api?foo=bar&baz=qux'});
    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await assertScreenshot('network/request-payload-query-params.png');
  });

  it('displays form data parameters', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api',
      requestHeaders: [{name: 'Content-Type', value: 'application/x-www-form-urlencoded'}],
    });
    // Mock requestFormData to return URL-encoded form data.
    sinon.stub(request, 'requestFormData').resolves('foo=bar&baz=qux');

    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.updateComplete;
    await assertScreenshot('network/request-payload-data-params.png');
  });

  it('toggles URL decoding', async () => {
    const request = createNetworkRequest({url: 'https://example.com/api?foo=bar%20baz'});
    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.updateComplete;

    const treeOutline = view.element.querySelector<HTMLElement>('.request-payload-tree');
    assert.isNotNull(treeOutline);
    const shadowRoot = treeOutline.shadowRoot;
    assert.isNotNull(shadowRoot);

    const getPayloadValues = () => {
      return Array.from(shadowRoot.querySelectorAll('.payload-value')).map(el => el.textContent).join(' ');
    };

    // Initial state: Decoded
    assert.include(getPayloadValues(), 'bar baz');

    const toggleButton = shadowRoot.querySelectorAll<HTMLElement>('.payload-toggle').item(1);
    assert.exists(toggleButton);
    toggleButton.click();
    await view.updateComplete;

    // Take the screenshot before checking contents, this forces the widget to render.
    await assertScreenshot('network/request-payload-url-decoding.png');

    // Toggled state: Encoded
    assert.include(getPayloadValues(), 'bar%20baz');
  });

  it('toggles between parsed and source view', async () => {
    const request = createNetworkRequest({url: 'https://example.com/api?foo=bar'});
    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.updateComplete;

    const treeOutline = view.element.querySelector<HTMLElement>('.request-payload-tree');
    const shadowRoot = treeOutline?.shadowRoot;
    assert.exists(shadowRoot);

    const getTextContent = () => {
      const names = Array.from(shadowRoot.querySelectorAll('.payload-name')).map(el => el.textContent);
      const values = Array.from(shadowRoot.querySelectorAll('.payload-value')).map(el => el.textContent);
      const widgets = Array.from(shadowRoot.querySelectorAll('devtools-widget')).map(el => el.textContent);
      return [...names, ...values, ...widgets].join(' ');
    };

    // Initial state: Parsed (foo: bar)
    const initialText = getTextContent();
    assert.include(initialText, 'foo');
    assert.include(initialText, 'bar');

    // Find "View source" button.
    const buttons = shadowRoot.querySelectorAll<HTMLElement>('.payload-toggle');
    const viewSourceButton = Array.from(buttons).find(b => b.textContent?.includes('View source'));
    assert.exists(viewSourceButton);

    viewSourceButton.click();
    await view.updateComplete;
    await assertScreenshot('network/request-payload-url-source-view.png');

    // Source state: "foo=bar"
    const sourceText = getTextContent();
    assert.include(sourceText, 'foo=bar');

    // Toggle back
    const viewParsedButton = Array.from(shadowRoot.querySelectorAll<HTMLElement>('.payload-toggle'))
                                 .find(b => b.textContent?.includes('View parsed'));
    assert.exists(viewParsedButton);
    viewParsedButton.click();
    await view.updateComplete;

    const finalText = getTextContent();
    assert.include(finalText, 'foo');
    assert.include(finalText, 'bar');
  });

  it('truncates long source text and in a ShowMore widget', async () => {
    const text = 'A'.repeat(3010);
    const request = createNetworkRequest({url: `https://example.com/api?foo=${text}`});
    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.updateComplete;

    const treeOutline = view.element.querySelector<HTMLElement>('.request-payload-tree');
    assert.exists(treeOutline);
    const shadowRoot = treeOutline?.shadowRoot;
    assert.exists(shadowRoot);

    // Switch to View Source
    const buttons = shadowRoot.querySelectorAll<HTMLElement>('.payload-toggle');
    const viewSourceButton = Array.from(buttons).find(b => b.textContent?.includes('View source'));
    assert.exists(viewSourceButton);
    viewSourceButton.click();
    await view.updateComplete;

    const payloadValue = shadowRoot.querySelector('devtools-widget');
    assert.exists(payloadValue);
    const payloadValueWidget = UI.Widget.Widget.get(payloadValue);
    assert.instanceOf(payloadValueWidget, Network.ShowMoreDetailsWidget.ShowMoreDetailsWidget);
    assert.strictEqual(payloadValueWidget.text, `foo=${text}`);
    await assertScreenshot('network/request-payload-show-more.png');
  });

  it('passes a copy item for the source text to the ShowMore widget', async () => {
    const text = 'A'.repeat(3010);
    const copyValue = sinon.spy();
    const container = document.createElement('div');
    renderElementIntoDOM(container);

    const input: Network.RequestPayloadView.ViewInput = {
      decodeQueryParameters: true,
      setDecodeQueryParameters: sinon.spy(),
      decodeFormParameters: true,
      setDecodeFormParameters: sinon.spy(),
      viewQueryParamSource: false,
      setViewQueryParamSource: sinon.spy(),
      viewFormParamSource: false,
      setViewFormParamSource: sinon.spy(),
      viewJSONPayloadSource: true,
      setViewJSONPayloadSource: sinon.spy(),
      queryStringExpanded: true,
      setQueryStringExpanded: sinon.spy(),
      formDataExpanded: true,
      setFormDataExpanded: sinon.spy(),
      requestPayloadExpanded: true,
      setRequestPayloadExpanded: sinon.spy(),
      copyValue,
      formData: text,
      formParameters: undefined,
      queryString: null,
      queryParameters: null,
      objectTree: null,
      onPayloadContextMenu: sinon.spy(),
      onPayloadToggle: sinon.spy(),
      binaryPayloadContentData: null,
      requestUrl: urlString`https://example.com/api`,
    };

    Network.RequestPayloadView.DEFAULT_VIEW(input, undefined, container);
    await UI.Widget.Widget.allUpdatesComplete;

    const shadowRoot = container.querySelector<HTMLElement>('.request-payload-tree')?.shadowRoot;
    assert.exists(shadowRoot);
    const payloadValue = shadowRoot.querySelector('devtools-widget');
    assert.exists(payloadValue);
    const payloadValueWidget = UI.Widget.Widget.get(payloadValue);
    assert.instanceOf(payloadValueWidget, Network.ShowMoreDetailsWidget.ShowMoreDetailsWidget);

    assert.exists(payloadValueWidget.copy);
    payloadValueWidget.copy();
    sinon.assert.calledOnceWithExactly(copyValue, text);
  });

  async function copyValueFromParsedParam(value: string, decodeQueryParameters: boolean): Promise<string> {
    const copyValue = sinon.spy();
    const container = document.createElement('div');
    renderElementIntoDOM(container);

    const input: Network.RequestPayloadView.ViewInput = {
      decodeQueryParameters,
      setDecodeQueryParameters: sinon.spy(),
      decodeFormParameters: true,
      setDecodeFormParameters: sinon.spy(),
      viewQueryParamSource: false,
      setViewQueryParamSource: sinon.spy(),
      viewFormParamSource: false,
      setViewFormParamSource: sinon.spy(),
      viewJSONPayloadSource: true,
      setViewJSONPayloadSource: sinon.spy(),
      queryStringExpanded: true,
      setQueryStringExpanded: sinon.spy(),
      formDataExpanded: true,
      setFormDataExpanded: sinon.spy(),
      requestPayloadExpanded: true,
      setRequestPayloadExpanded: sinon.spy(),
      copyValue,
      formData: undefined,
      formParameters: undefined,
      queryString: `p=${value}`,
      queryParameters: [{name: 'p', value}],
      objectTree: null,
      onPayloadContextMenu: sinon.spy(),
      onPayloadToggle: sinon.spy(),
      binaryPayloadContentData: null,
      requestUrl: urlString`https://example.com/api`,
    };

    Network.RequestPayloadView.DEFAULT_VIEW(input, undefined, container);
    await UI.Widget.Widget.allUpdatesComplete;

    const shadowRoot = container.querySelector<HTMLElement>('.request-payload-tree')?.shadowRoot;
    assert.exists(shadowRoot);
    const row =
        Array.from(shadowRoot.querySelectorAll('li[role=treeitem]')).find(li => li.querySelector('.payload-name'));
    assert.exists(row);

    sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();
    const appendItem = sinon.spy(UI.ContextMenu.Section.prototype, 'appendItem');
    row.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true}));

    const copyItem = appendItem.getCalls().find(call => String(call.args[0]) === 'Copy value');
    assert.exists(copyItem);
    (copyItem.args[1] as () => void)();

    sinon.assert.calledOnce(copyValue);
    return copyValue.firstCall.args[0];
  }

  it('copies a decoded parameter value', async () => {
    assert.strictEqual(await copyValueFromParsedParam('hello%20world', true), 'hello world');
  });

  it('copies "+" as a space, like the parsed view displays it', async () => {
    assert.strictEqual(await copyValueFromParsedParam('a+b', true), 'a b');
  });

  it('copies the raw value when a percent escape is truncated', async () => {
    assert.strictEqual(await copyValueFromParsedParam('%E0%A4%A', true), '%E0%A4%A');
  });

  it('copies the raw value when the percent escapes are not valid UTF-8', async () => {
    assert.strictEqual(await copyValueFromParsedParam('%FD', true), '%FD');
  });

  it('copies the encoded value when decoding is turned off', async () => {
    assert.strictEqual(await copyValueFromParsedParam('a+b%20c', false), 'a+b%20c');
  });

  it('displays JSON payload and toggles between parsed and source view', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api',
      requestHeaders: [{name: 'Content-Type', value: 'application/json'}],
    });
    sinon.stub(request, 'requestFormData').resolves('{"foo": "bar"}');

    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.updateComplete;

    const treeOutline = view.element.querySelector<HTMLElement>('.request-payload-tree');
    assert.exists(treeOutline);
    const shadowRoot = treeOutline.shadowRoot;
    assert.exists(shadowRoot);

    const getButton = (text: string) => {
      const buttons = shadowRoot.querySelectorAll<HTMLElement>('li:not(.hidden) .payload-toggle');
      return Array.from(buttons).find(b => b.textContent?.includes(text));
    };

    // Initial state: Parsed.
    // Check that "View source" button exists
    const viewSourceButton = getButton('View source');
    assert.exists(viewSourceButton);
    await assertScreenshot('network/request-payload-json.png');

    // Toggle to source
    viewSourceButton?.click();
    await view.updateComplete;

    // Check for source text
    const payloadValue = shadowRoot.querySelector('devtools-widget');
    assert.exists(payloadValue);
    const payloadValueWidget = UI.Widget.Widget.get(payloadValue);
    assert.instanceOf(payloadValueWidget, Network.ShowMoreDetailsWidget.ShowMoreDetailsWidget);

    // Check that "View parsed" button exists
    const viewParsedButton = getButton('View parsed');
    assert.exists(viewParsedButton);
    await assertScreenshot('network/request-payload-json-source.png');

    // Click "View parsed"
    viewParsedButton?.click();
    await view.updateComplete;

    // Check that "View source" button exists again
    assert.exists(getButton('View source'));
    // And check that source text is gone
    assert.isNull(shadowRoot.querySelector('.payload-value'));
  });

  it('renders read-only object properties for payload', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api',
      requestHeaders: [{name: 'Content-Type', value: 'application/json'}],
    });
    sinon.stub(request, 'requestFormData').resolves('{"foo": "bar"}');

    const viewFunction = createViewFunctionStub(Network.RequestPayloadView.RequestPayloadView);
    const view = new Network.RequestPayloadView.RequestPayloadView(undefined, viewFunction);
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    while (!viewFunction.input?.objectTree) {
      await viewFunction.nextInput;
    }

    assert.isTrue(viewFunction.input.objectTree.readOnly);
  });

  it('calls onPayloadContextMenu and onPayloadToggle from DEFAULT_VIEW', async () => {
    const object = new SDK.RemoteObject.LocalJSONObject({foo: 'bar'});
    const objectTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(object, {
      readOnly: true,
      propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
    });
    objectTree.expanded = true;

    const onPayloadContextMenu = sinon.spy();
    const onPayloadToggle = sinon.spy();

    const container = document.createElement('div');
    renderElementIntoDOM(container);

    const input: Network.RequestPayloadView.ViewInput = {
      decodeQueryParameters: true,
      setDecodeQueryParameters: sinon.spy(),
      decodeFormParameters: true,
      setDecodeFormParameters: sinon.spy(),
      viewQueryParamSource: false,
      setViewQueryParamSource: sinon.spy(),
      viewFormParamSource: false,
      setViewFormParamSource: sinon.spy(),
      viewJSONPayloadSource: false,
      setViewJSONPayloadSource: sinon.spy(),
      queryStringExpanded: true,
      setQueryStringExpanded: sinon.spy(),
      formDataExpanded: true,
      setFormDataExpanded: sinon.spy(),
      requestPayloadExpanded: true,
      setRequestPayloadExpanded: sinon.spy(),
      copyValue: sinon.spy(),
      formData: '{"foo": "bar"}',
      formParameters: undefined,
      queryString: null,
      queryParameters: null,
      objectTree,
      onPayloadContextMenu,
      onPayloadToggle,
      binaryPayloadContentData: null,
      requestUrl: urlString`https://example.com/api`,
    };

    Network.RequestPayloadView.DEFAULT_VIEW(input, undefined, container);
    await UI.Widget.Widget.allUpdatesComplete;

    const treeOutline = container.querySelector<HTMLElement>('.request-payload-tree');
    assert.exists(treeOutline);
    const shadowRoot = treeOutline.shadowRoot;
    assert.exists(shadowRoot);

    const rootElement = shadowRoot.querySelector<HTMLElement>('li.object-properties-section-root-element');
    assert.exists(rootElement);

    const showStub = sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();
    rootElement.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true}));

    sinon.assert.calledOnce(onPayloadContextMenu);
    assert.instanceOf(onPayloadContextMenu.firstCall.args[0], UI.ContextMenu.ContextMenu);
    sinon.assert.calledOnce(showStub);

    rootElement.dispatchEvent(new UI.TreeOutline.TreeViewElement.ExpandEvent({expanded: false}));
    sinon.assert.calledWith(onPayloadToggle, false, undefined);

    rootElement.dispatchEvent(new UI.TreeOutline.TreeViewElement.ExpandEvent({expanded: true, recursively: true}));
    sinon.assert.calledWith(onPayloadToggle, true, true);
  });

  it('handles payload context menu operations in presenter', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api',
      requestHeaders: [{name: 'Content-Type', value: 'application/json'}],
    });
    sinon.stub(request, 'requestFormData').resolves('{"outer": {"inner": "val"}}');
    sinon.stub(request, 'formParameters').resolves(null);

    const viewStub = createViewFunctionStub(Network.RequestPayloadView.RequestPayloadView);
    const view = new Network.RequestPayloadView.RequestPayloadView(undefined, viewStub);
    view.request = request;
    renderElementIntoDOM(view);
    view.wasShown();

    const input = await viewStub.nextInput;
    assert.exists(input.objectTree);
    const objectTree = input.objectTree;
    await objectTree.populateChildrenIfNeeded();

    const contextMenu = new UI.ContextMenu.ContextMenu(new MouseEvent('contextmenu'));
    const appendItemSpy = sinon.spy(UI.ContextMenu.Section.prototype, 'appendItem');
    const appendCheckboxItemSpy = sinon.spy(UI.ContextMenu.Section.prototype, 'appendCheckboxItem');

    input.onPayloadContextMenu(contextMenu);

    const copyValueItem = appendItemSpy.args.find(args => args[0] === 'Copy value');
    assert.exists(copyValueItem);

    // Test "Expand recursively"
    const expandRecursivelyItem = appendItemSpy.args.find(args => args[0] === 'Expand recursively');
    assert.exists(expandRecursivelyItem);
    const expandHandler = expandRecursivelyItem[1];
    assert.isFunction(expandHandler);

    await (expandHandler as () => Promise<void>)();
    await view.updateComplete;

    assert.isTrue(objectTree.expanded);
    assert.exists(objectTree.children?.properties);
    assert.isTrue(objectTree.children.properties[0].expanded);

    // Test "Collapse children"
    const collapseChildrenItem = appendItemSpy.args.find(args => args[0] === 'Collapse children');
    assert.exists(collapseChildrenItem);
    const collapseHandler = collapseChildrenItem[1];
    assert.isFunction(collapseHandler);

    collapseHandler();
    await view.updateComplete;

    assert.isFalse(objectTree.expanded);
    assert.exists(objectTree.children?.properties);
    assert.isFalse(objectTree.children.properties[0].expanded);

    // Test "Sort properties alphabetically"
    const sortPropertiesItem = appendCheckboxItemSpy.args.find(args => args[0] === 'Sort properties alphabetically');
    assert.exists(sortPropertiesItem);
    const sortHandler = sortPropertiesItem[1];
    assert.isFunction(sortHandler);

    const initialSort = objectTree.sortPropertiesAlphabetically;
    sortHandler();
    await view.updateComplete;
    assert.strictEqual(objectTree.sortPropertiesAlphabetically, !initialSort);

    // Test "Show all"
    const showAllItem = appendCheckboxItemSpy.args.find(args => args[0] === 'Show all');
    assert.exists(showAllItem);
    const showAllHandler = showAllItem[1];
    assert.isFunction(showAllHandler);

    const initialShowAll = objectTree.includeNullOrUndefinedValues;
    showAllHandler();
    await view.updateComplete;
    assert.strictEqual(objectTree.includeNullOrUndefinedValues, !initialShowAll);

    // Test onPayloadToggle
    input.onPayloadToggle(true);
    assert.isTrue(objectTree.expanded);
    input.onPayloadToggle(false);
    assert.isFalse(objectTree.expanded);

    const expandRecursivelySpy = sinon.spy(objectTree, 'expandRecursively');
    input.onPayloadToggle(true, true);
    sinon.assert.calledOnce(expandRecursivelySpy);
    await expandRecursivelySpy.returnValues[0];
    assert.isTrue(objectTree.expanded);
    assert.exists(objectTree.children?.properties);
    assert.isTrue(objectTree.children.properties[0].expanded);
  });

  it('sets binaryPayloadContentData for base64-encoded request bodies', async () => {
    const base64Data = 'SGVsbG8gV29ybGQ=';  // "Hello World" in base64
    const binaryContentData =
        new TextUtils.ContentData.ContentData(base64Data, /* isBase64= */ true, 'application/octet-stream');

    const request = createNetworkRequest({
      url: 'https://example.com/api',
      requestHeaders: [
        {name: 'Content-Type', value: 'application/octet-stream'},
        {name: 'Content-Encoding', value: 'gzip'},
      ],
    });

    sinon.stub(request, 'requestFormData').resolves(base64Data);
    sinon.stub(request, 'formParameters').resolves(null);
    sinon.stub(request, 'requestFormDataContentData').resolves(binaryContentData);

    const viewStub = createViewFunctionStub(Network.RequestPayloadView.RequestPayloadView);
    const view = new Network.RequestPayloadView.RequestPayloadView(undefined, viewStub);
    view.request = request;
    renderElementIntoDOM(view);
    view.wasShown();

    const input = await viewStub.nextInput;
    assert.exists(input.binaryPayloadContentData,
                  'binaryPayloadContentData should be set for base64-encoded request bodies');
    assert.isTrue(input.binaryPayloadContentData.createdFromBase64, 'ContentData should be created from base64');
    assert.strictEqual(input.binaryPayloadContentData.base64, base64Data,
                       'ContentData base64 should match the original encoded data');
    assert.strictEqual(input.requestUrl, 'https://example.com/api');
  });

  it('does not set binaryPayloadContentData for text request bodies', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api',
      requestHeaders: [{name: 'Content-Type', value: 'application/json'}],
    });

    const textContentData =
        new TextUtils.ContentData.ContentData('{"foo": "bar"}', /* isBase64= */ false, 'application/json');
    sinon.stub(request, 'requestFormData').resolves('{"foo": "bar"}');
    sinon.stub(request, 'formParameters').resolves(null);
    sinon.stub(request, 'requestFormDataContentData').resolves(textContentData);

    const viewStub = createViewFunctionStub(Network.RequestPayloadView.RequestPayloadView);
    const view = new Network.RequestPayloadView.RequestPayloadView(undefined, viewStub);
    view.request = request;
    renderElementIntoDOM(view);
    view.wasShown();

    const input = await viewStub.nextInput;
    assert.isNull(input.binaryPayloadContentData, 'binaryPayloadContentData should be null for text request bodies');
  });

  it('decodes query string parameters by default even for POST requests with JSON body', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api?foo=bar%20baz',
      requestHeaders: [{name: 'Content-Type', value: 'application/json'}],
    });
    sinon.stub(request, 'requestFormData').resolves('{"jsonKey": "jsonVal"}');

    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.updateComplete;

    const treeOutline = view.element.querySelector<HTMLElement>('.request-payload-tree');
    assert.isNotNull(treeOutline);
    const shadowRoot = treeOutline.shadowRoot;
    assert.isNotNull(shadowRoot);

    const getPayloadValues = () => {
      return Array.from(shadowRoot.querySelectorAll('.payload-value')).map(el => el.textContent).join(' ');
    };

    assert.include(getPayloadValues(), 'bar baz');
  });

  it('toggles query parameters and form data independently', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api?qFoo=qBar%20qBaz',
      requestHeaders: [{name: 'Content-Type', value: 'application/x-www-form-urlencoded'}],
    });
    sinon.stub(request, 'requestFormData').resolves('fFoo=fBar%20fBaz');

    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.refreshFormDataPromiseForTest;
    await view.updateComplete;

    const treeOutline = view.element.querySelector<HTMLElement>('.request-payload-tree');
    assert.isNotNull(treeOutline);
    const shadowRoot = treeOutline.shadowRoot;
    assert.isNotNull(shadowRoot);

    const getPayloadValues = () => {
      return Array.from(shadowRoot.querySelectorAll('.payload-value')).map(el => el.textContent).join(' ');
    };

    const getButton = (sectionTitle: string, buttonText: string) => {
      const lis = shadowRoot.querySelectorAll('li[role="treeitem"]');
      const section = Array.from(lis).find(li => li.textContent?.includes(sectionTitle));
      if (!section) {
        return null;
      }
      const buttons = section.querySelectorAll<HTMLElement>('.payload-toggle');
      return Array.from(buttons).find(b => b.textContent?.includes(buttonText));
    };

    // Initial state: Both decoded
    assert.include(getPayloadValues(), 'qBar qBaz');
    assert.include(getPayloadValues(), 'fBar fBaz');

    // Find the toggle buttons.
    const getToggles = () => shadowRoot.querySelectorAll<HTMLElement>('.payload-toggle');
    assert.lengthOf(getToggles(), 5);

    // Toggle query parameters decoding (decoded -> encoded)
    const viewUrlEncodedQueryBtn = getButton('Query string parameters', 'View URL-encoded');
    assert.exists(viewUrlEncodedQueryBtn);
    viewUrlEncodedQueryBtn?.click();
    await view.updateComplete;

    // Query param should be encoded, form data should remain decoded
    assert.include(getPayloadValues(), 'qBar%20qBaz');
    assert.include(getPayloadValues(), 'fBar fBaz');

    // Toggle query parameters back (encoded -> decoded)
    const viewDecodedQueryBtn = getButton('Query string parameters', 'View decoded');
    assert.exists(viewDecodedQueryBtn);
    viewDecodedQueryBtn?.click();
    await view.updateComplete;
    assert.include(getPayloadValues(), 'qBar qBaz');

    // Toggle form data decoding (decoded -> encoded)
    const viewUrlEncodedFormBtn = getButton('Form data', 'View URL-encoded');
    assert.exists(viewUrlEncodedFormBtn);
    viewUrlEncodedFormBtn?.click();
    await view.updateComplete;

    // Form data should be encoded, query param should remain decoded
    assert.include(getPayloadValues(), 'qBar qBaz');
    assert.include(getPayloadValues(), 'fBar%20fBaz');
  });

  it('toggles section expansion on click', async () => {
    const request = createNetworkRequest({url: 'https://example.com/api?foo=bar'});
    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.updateComplete;

    const tree = view.element.querySelector('devtools-tree');
    assert.exists(tree);
    const treeOutline = tree.getInternalTreeOutlineForTest();
    const sectionElement = treeOutline.rootElement().childAt(0);
    assert.exists(sectionElement);
    assert.isTrue(sectionElement.toggleOnClick);
    assert.isTrue(sectionElement.expanded);

    // Click on the row (not on the disclosure triangle).
    sectionElement.listItemElement.dispatchEvent(
        new MouseEvent('click', {bubbles: true, cancelable: true, clientX: 100}));
    assert.isFalse(sectionElement.expanded);

    sectionElement.listItemElement.dispatchEvent(
        new MouseEvent('click', {bubbles: true, cancelable: true, clientX: 100}));
    assert.isTrue(sectionElement.expanded);
  });

  it('persists the section expansion state in a setting', async () => {
    const setting =
        Common.Settings.Settings.instance().createSetting('request-info-query-string-category-expanded', true);
    setting.set(true);
    const request = createNetworkRequest({url: 'https://example.com/api?foo=bar'});
    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.updateComplete;

    const tree = view.element.querySelector('devtools-tree');
    assert.exists(tree);
    const sectionElement = tree.getInternalTreeOutlineForTest().rootElement().childAt(0);
    assert.exists(sectionElement);

    sectionElement.collapse();
    assert.isFalse(setting.get());

    sectionElement.expand();
    assert.isTrue(setting.get());
  });

  it('renders query string parameters when expanding a previously collapsed section', async () => {
    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = createNetworkRequest({url: 'https://example.com/api?foo=bar'});
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.refreshFormDataPromiseForTest;
    await view.updateComplete;

    const tree = view.element.querySelector('devtools-tree');
    assert.exists(tree);
    const sectionElement = tree.getInternalTreeOutlineForTest().rootElement().childAt(0);
    assert.exists(sectionElement);
    assert.strictEqual(sectionElement.childCount(), 1);

    sectionElement.collapse();

    view.request = createNetworkRequest({url: 'https://example.com/api?baz=qux'});
    await view.refreshFormDataPromiseForTest;
    await view.updateComplete;

    sectionElement.expand();
    await view.updateComplete;

    assert.strictEqual(sectionElement.childCount(), 1, 'expected section to render children when expanded');
  });

  it('renders form data parameters when expanding a previously collapsed section', async () => {
    const createFormDataRequest = (formData: string) => {
      const request = createNetworkRequest({
        url: 'https://example.com/api',
        requestHeaders: [{name: 'Content-Type', value: 'application/x-www-form-urlencoded'}],
      });
      sinon.stub(request, 'requestFormData').resolves(formData);
      return request;
    };

    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = createFormDataRequest('foo=bar');
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.refreshFormDataPromiseForTest;
    await view.updateComplete;

    const tree = view.element.querySelector('devtools-tree');
    assert.exists(tree);
    const sectionElement = tree.getInternalTreeOutlineForTest().rootElement().childAt(1);
    assert.exists(sectionElement);
    assert.strictEqual(sectionElement.childCount(), 1);

    sectionElement.collapse();

    view.request = createFormDataRequest('baz=qux');
    await view.refreshFormDataPromiseForTest;
    await view.updateComplete;

    sectionElement.expand();
    await view.updateComplete;

    assert.strictEqual(sectionElement.childCount(), 1, 'expected section to render children when expanded');
  });

  it('renders request payload when expanding a previously collapsed section', async () => {
    const createJsonPayloadRequest = (payload: string) => {
      const request = createNetworkRequest({
        url: 'https://example.com/api',
        requestHeaders: [{name: 'Content-Type', value: 'application/json'}],
      });
      sinon.stub(request, 'requestFormData').resolves(payload);
      return request;
    };

    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = createJsonPayloadRequest('{"foo": "bar"}');
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.refreshFormDataPromiseForTest;
    await view.updateComplete;

    const tree = view.element.querySelector('devtools-tree');
    assert.exists(tree);
    const sectionElement = tree.getInternalTreeOutlineForTest().rootElement().childAt(2);
    assert.exists(sectionElement);
    assert.strictEqual(sectionElement.childCount(), 1);

    sectionElement.collapse();

    view.request = createJsonPayloadRequest('{"baz": "qux"}');
    await view.refreshFormDataPromiseForTest;
    await view.updateComplete;

    sectionElement.expand();
    await view.updateComplete;

    assert.strictEqual(sectionElement.childCount(), 1, 'expected section to render children when expanded');
  });

  it('auto-expands single-child JSON payload wrapper chains within the row budget', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api',
      requestHeaders: [{name: 'Content-Type', value: 'application/json'}],
    });
    sinon.stub(request, 'requestFormData').resolves('{"data":{"viewer":{"user":{"id":42,"name":"Ada"}}}}');

    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.refreshFormDataPromiseForTest;
    await view.updateComplete;
    await doubleRaf();

    const tree = view.element.querySelector('devtools-tree');
    assert.exists(tree);
    const findChild = (parent: UI.TreeOutline.TreeElement, name: string): UI.TreeOutline.TreeElement|undefined =>
        parent.children().find(c => c.listItemElement.dataset.objectPropertyNameForTest === name);

    const payloadSection = tree.getInternalTreeOutlineForTest().rootElement().childAt(2);
    assert.exists(payloadSection);
    const root = payloadSection.childAt(0);
    assert.exists(root);
    assert.isTrue(root.expanded);
    const data = findChild(root, 'data');
    assert.exists(data);
    assert.isTrue(data.expanded);
    const viewer = findChild(data, 'viewer');
    assert.exists(viewer);
    assert.isTrue(viewer.expanded);
    const user = findChild(viewer, 'user');
    assert.exists(user);
    assert.isTrue(user.expanded);
    assert.exists(findChild(user, 'name'));
  });

  it('keeps JSON payload levels collapsed when expanding them would exceed the row budget', async () => {
    const items = Array.from({length: 35}, (_, i) => ({id: `item-${i}`}));
    const request = createNetworkRequest({
      url: 'https://example.com/api',
      requestHeaders: [{name: 'Content-Type', value: 'application/json'}],
    });
    sinon.stub(request, 'requestFormData').resolves(JSON.stringify({items, meta: {page: 1, total: 35}}));

    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.refreshFormDataPromiseForTest;
    await view.updateComplete;
    await doubleRaf();

    const tree = view.element.querySelector('devtools-tree');
    assert.exists(tree);
    const payloadSection = tree.getInternalTreeOutlineForTest().rootElement().childAt(2);
    assert.exists(payloadSection);
    const root = payloadSection.childAt(0);
    assert.exists(root);
    assert.isTrue(root.expanded);
    const itemsElement = root.children().find(c => c.listItemElement.dataset.objectPropertyNameForTest === 'items');
    const metaElement = root.children().find(c => c.listItemElement.dataset.objectPropertyNameForTest === 'meta');
    assert.exists(itemsElement);
    assert.exists(metaElement);
    assert.isFalse(itemsElement.expanded);
    assert.isFalse(metaElement.expanded);
  });

  it('searches nested JSON payload values and dot/bracket property paths', async () => {
    const payload = {
      items: Array.from({length: 35}, (_, i) => ({id: i === 1 ? 'target-id' : `other-${i}`})),
    };
    const request = createNetworkRequest({
      url: 'https://example.com/api',
      requestHeaders: [{name: 'Content-Type', value: 'application/json'}],
    });
    sinon.stub(request, 'requestFormData').resolves(JSON.stringify(payload));

    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.refreshFormDataPromiseForTest;
    await view.updateComplete;
    await doubleRaf();

    const tree = view.element.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
    assert.exists(tree);
    assert.exists(UI.SearchableView.SearchableView.fromElement(tree));

    await view.performSearch(new UI.SearchableView.SearchConfig('items[1].id', false, false, false), true);
    await doubleRaf();

    assert.exists(tree.shadowRoot);
    assert.include(tree.shadowRoot.textContent ?? '', 'target-id');
    let currentMatches = CSS.highlights.get('current-search-result');
    assert.strictEqual(currentMatches?.size, 1);
    assert.exists(currentMatches);
    assert.strictEqual(Array.from(currentMatches.values())[0]?.toString(), 'id');

    await view.performSearch(new UI.SearchableView.SearchConfig('items.1.id', false, false, false), true);
    await doubleRaf();

    currentMatches = CSS.highlights.get('current-search-result');
    assert.strictEqual(currentMatches?.size, 1);
    assert.exists(currentMatches);
    assert.strictEqual(Array.from(currentMatches.values())[0]?.toString(), 'id');

    await view.performSearch(new UI.SearchableView.SearchConfig('target-id', false, false, false), true);
    await doubleRaf();

    currentMatches = CSS.highlights.get('current-search-result');
    assert.strictEqual(currentMatches?.size, 1);
    assert.exists(currentMatches);
    assert.strictEqual(Array.from(currentMatches.values())[0]?.toString(), 'target-id');

    view.onSearchCanceled();
    await doubleRaf();
    assert.strictEqual(CSS.highlights.get('current-search-result')?.size ?? 0, 0);
    assert.strictEqual(CSS.highlights.get('highlighted-search-result')?.size ?? 0, 0);
  });

  async function mountSearchableJsonPayload(json: string, query: string) {
    const request = createNetworkRequest({
      url: 'https://example.com/api',
      requestHeaders: [{name: 'Content-Type', value: 'application/json'}],
    });
    sinon.stub(request, 'requestFormData').resolves(json);

    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.refreshFormDataPromiseForTest;
    await view.updateComplete;
    await doubleRaf();

    const tree = view.element.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
    assert.exists(tree);
    const searchableView = UI.SearchableView.SearchableView.fromElement(tree);
    assert.exists(searchableView);
    searchableView.showSearchField();
    const searchInput = searchableView.contentElement.querySelector<HTMLInputElement>('#search-input-field');
    assert.exists(searchInput);
    searchInput.value = query;
    searchInput.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    await doubleRaf();
    await doubleRaf();
    return {view, tree, searchableView};
  }

  it('expands a collapsed request payload section when jumping to a search match', async () => {
    const setting =
        Common.Settings.Settings.instance().createSetting('request-info-request-payload-category-expanded', true);
    setting.set(false);
    const {searchableView} = await mountSearchableJsonPayload('{"first":"needle","second":"needle"}', 'needle');

    assert.isTrue(setting.get());
    assert.strictEqual(searchableView.contentElement.querySelector('.search-results-matches')?.textContent, '1 of 2');
    assert.strictEqual(CSS.highlights.get('current-search-result')?.size, 1);
    assert.strictEqual(CSS.highlights.get('highlighted-search-result')?.size, 1);
  });

  it('cycles forward and backward through JSON payload search matches', async () => {
    const {view, searchableView} = await mountSearchableJsonPayload('{"first":"needle","second":"needle"}', 'needle');

    const firstRange = Array.from(CSS.highlights.get('current-search-result')?.values() ?? [])[0];
    assert.exists(firstRange);

    view.jumpToNextSearchResult();
    await doubleRaf();
    assert.strictEqual(searchableView.contentElement.querySelector('.search-results-matches')?.textContent, '2 of 2');
    const secondRange = Array.from(CSS.highlights.get('current-search-result')?.values() ?? [])[0];
    assert.exists(secondRange);
    assert.notStrictEqual(secondRange.startContainer, firstRange.startContainer);

    view.jumpToPreviousSearchResult();
    await doubleRaf();
    assert.strictEqual(searchableView.contentElement.querySelector('.search-results-matches')?.textContent, '1 of 2');
    const thirdRange = Array.from(CSS.highlights.get('current-search-result')?.values() ?? [])[0];
    assert.exists(thirdRange);
    assert.strictEqual(thirdRange.startContainer, firstRange.startContainer);
  });

  it('does not attach SearchableView for non-JSON payloads', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api?foo=bar',
      requestHeaders: [{name: 'Content-Type', value: 'application/x-www-form-urlencoded'}],
    });
    sinon.stub(request, 'requestFormData').resolves('a=1&b=2');

    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.refreshFormDataPromiseForTest;
    await view.updateComplete;
    await doubleRaf();

    const tree = view.element.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
    assert.exists(tree);
    assert.isNull(UI.SearchableView.SearchableView.fromElement(tree));
  });

  it('disables Previous and Next buttons when JSON search has zero matches', async () => {
    const {searchableView} = await mountSearchableJsonPayload('{"first":"needle"}', 'doesNotExist');

    assert.strictEqual(searchableView.contentElement.querySelector('.search-results-matches')?.textContent, '0 of 0');
    const prevButton =
        searchableView.contentElement.querySelector<HTMLButtonElement>('[aria-label="Show previous result"]');
    const nextButton =
        searchableView.contentElement.querySelector<HTMLButtonElement>('[aria-label="Show next result"]');
    assert.exists(prevButton);
    assert.exists(nextButton);
    assert.isTrue(prevButton.disabled);
    assert.isTrue(nextButton.disabled);
  });

  it('reports match count without expanding when shouldJump is false and reveals match 1 on first next', async () => {
    const payload = {
      items: Array.from({length: 35}, (_, i) => ({label: i === 1 || i === 2 ? 'needle' : `other-${i}`})),
    };
    const request = createNetworkRequest({
      url: 'https://example.com/api',
      requestHeaders: [{name: 'Content-Type', value: 'application/json'}],
    });
    sinon.stub(request, 'requestFormData').resolves(JSON.stringify(payload));

    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.refreshFormDataPromiseForTest;
    await view.updateComplete;
    await doubleRaf();

    const tree = view.element.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
    assert.exists(tree);
    const searchableView = UI.SearchableView.SearchableView.fromElement(tree);
    assert.exists(searchableView);
    searchableView.showSearchField();
    const searchInput = searchableView.contentElement.querySelector<HTMLInputElement>('#search-input-field');
    assert.exists(searchInput);
    searchInput.value = 'needle';
    searchableView.refreshSearch();
    await doubleRaf();
    await doubleRaf();

    const payloadSection = tree.getInternalTreeOutlineForTest().rootElement().childAt(2);
    assert.exists(payloadSection);
    const root = payloadSection.childAt(0);
    assert.exists(root);
    const itemsElement = root.children().find(c => c.listItemElement.dataset.objectPropertyNameForTest === 'items');
    assert.exists(itemsElement);
    assert.isFalse(itemsElement.expanded);
    assert.strictEqual(searchableView.contentElement.querySelector('.search-results-matches')?.textContent,
                       '2 matches');

    searchInput.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    await doubleRaf();
    assert.isTrue(itemsElement.expanded);
    assert.strictEqual(searchableView.contentElement.querySelector('.search-results-matches')?.textContent, '1 of 2');

    searchInput.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    await doubleRaf();
    assert.strictEqual(searchableView.contentElement.querySelector('.search-results-matches')?.textContent, '2 of 2');
  });

  it('preserves active search match index across wasShown when form data is unchanged', async () => {
    const {view, searchableView} = await mountSearchableJsonPayload('{"first":"needle","second":"needle"}', 'needle');

    view.jumpToNextSearchResult();
    await doubleRaf();
    assert.strictEqual(searchableView.contentElement.querySelector('.search-results-matches')?.textContent, '2 of 2');

    view.wasShown();
    await view.refreshFormDataPromiseForTest;
    await doubleRaf();
    assert.strictEqual(searchableView.contentElement.querySelector('.search-results-matches')?.textContent, '2 of 2');
    assert.strictEqual(CSS.highlights.get('current-search-result')?.size, 1);
  });

  it('refreshes active search when form data changes', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api',
      requestHeaders: [{name: 'Content-Type', value: 'application/json'}],
    });
    let currentFormData = '{"first":"needle","second":"needle"}';
    sinon.stub(request, 'requestFormData').callsFake(async () => currentFormData);

    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.refreshFormDataPromiseForTest;
    await view.updateComplete;
    await doubleRaf();

    const tree = view.element.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
    assert.exists(tree);
    const searchableView = UI.SearchableView.SearchableView.fromElement(tree);
    assert.exists(searchableView);
    searchableView.showSearchField();
    const searchInput = searchableView.contentElement.querySelector<HTMLInputElement>('#search-input-field');
    assert.exists(searchInput);
    searchInput.value = 'needle';
    searchInput.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    await doubleRaf();
    await doubleRaf();
    assert.strictEqual(searchableView.contentElement.querySelector('.search-results-matches')?.textContent, '1 of 2');

    currentFormData = '{"first":"needle","second":"needle","third":"needle"}';
    view.wasShown();
    await view.refreshFormDataPromiseForTest;
    await doubleRaf();
    await doubleRaf();
    assert.strictEqual(searchableView.contentElement.querySelector('.search-results-matches')?.textContent,
                       '3 matches');
  });

  it('disables SearchableView in View source mode and re-enables it in View parsed mode', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api',
      requestHeaders: [{name: 'Content-Type', value: 'application/json'}],
    });
    sinon.stub(request, 'requestFormData').resolves('{"first":"needle","second":"needle"}');

    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.refreshFormDataPromiseForTest;
    await view.updateComplete;
    await doubleRaf();

    const tree = view.element.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
    assert.exists(tree);
    assert.exists(tree.shadowRoot);
    const searchableView = UI.SearchableView.SearchableView.fromElement(tree);
    assert.exists(searchableView);
    searchableView.showSearchField();
    const searchInput = searchableView.contentElement.querySelector<HTMLInputElement>('#search-input-field');
    assert.exists(searchInput);
    searchInput.value = 'needle';
    searchInput.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    await doubleRaf();
    await doubleRaf();
    assert.strictEqual(searchableView.contentElement.querySelector('.search-results-matches')?.textContent, '1 of 2');

    const requestPayloadItem = tree.shadowRoot.querySelector('li[jslog*="request-payload"]');
    assert.exists(requestPayloadItem);
    const viewSourceButton = Array.from(requestPayloadItem.querySelectorAll<HTMLElement>('.payload-toggle'))
                                 .find(b => b.textContent?.includes('View source'));
    assert.exists(viewSourceButton);
    viewSourceButton.click();
    await view.updateComplete;
    await doubleRaf();
    assert.isNull(UI.SearchableView.SearchableView.fromElement(tree));
    assert.isTrue(searchableView.contentElement.querySelector('.search-bar')?.classList.contains('hidden'));
    assert.strictEqual(CSS.highlights.get('current-search-result')?.size ?? 0, 0);

    const viewParsedButton = Array.from(requestPayloadItem.querySelectorAll<HTMLElement>('.payload-toggle'))
                                 .find(b => b.textContent?.includes('View parsed'));
    assert.exists(viewParsedButton);
    viewParsedButton.click();
    await view.updateComplete;
    await doubleRaf();
    assert.strictEqual(UI.SearchableView.SearchableView.fromElement(tree), searchableView);
  });

  it('renders auto-expanded JSON payload with search bar and highlights', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api',
      requestHeaders: [{name: 'Content-Type', value: 'application/json'}],
    });
    sinon.stub(request, 'requestFormData').resolves('{"data":{"viewer":{"user":{"id":42,"name":"Ada"}}}}');

    const view = new Network.RequestPayloadView.RequestPayloadView();
    view.element.style.width = '500px';
    view.element.style.height = '260px';
    view.request = request;
    renderElementIntoDOM(view, {includeCommonStyles: true});
    view.wasShown();

    await view.refreshFormDataPromiseForTest;
    await view.updateComplete;
    await doubleRaf();

    const tree = view.element.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
    assert.exists(tree);
    const searchableView = UI.SearchableView.SearchableView.fromElement(tree);
    assert.exists(searchableView);
    searchableView.showSearchField();
    const searchInput = searchableView.contentElement.querySelector<HTMLInputElement>('#search-input-field');
    assert.exists(searchInput);
    searchInput.value = 'data.viewer.user.name';
    searchInput.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    await doubleRaf();
    await doubleRaf();

    const matchesEl = searchableView.contentElement.querySelector('.search-results-matches');
    assert.strictEqual(matchesEl?.textContent, '1 of 1');
    await assertScreenshot('network/request-payload-json-search.png');
  });

  function createDefaultViewInput(
      overrides: Partial<Network.RequestPayloadView.ViewInput> = {},
      ): Network.RequestPayloadView.ViewInput {
    return {
      decodeQueryParameters: true,
      setDecodeQueryParameters: sinon.spy(),
      decodeFormParameters: true,
      setDecodeFormParameters: sinon.spy(),
      viewQueryParamSource: false,
      setViewQueryParamSource: sinon.spy(),
      viewFormParamSource: false,
      setViewFormParamSource: sinon.spy(),
      viewJSONPayloadSource: false,
      setViewJSONPayloadSource: sinon.spy(),
      queryStringExpanded: true,
      setQueryStringExpanded: sinon.spy(),
      formDataExpanded: true,
      setFormDataExpanded: sinon.spy(),
      requestPayloadExpanded: true,
      setRequestPayloadExpanded: sinon.spy(),
      copyValue: sinon.spy(),
      formData: '{"data":{"id":42}}',
      formParameters: undefined,
      queryString: null,
      queryParameters: null,
      objectTree: null,
      onPayloadContextMenu: sinon.spy(),
      onPayloadToggle: sinon.spy(),
      binaryPayloadContentData: null,
      requestUrl: urlString`https://example.com/api`,
      ...overrides,
    };
  }

  it('provides searchProvider for parsed JSON payloads and clears it in View source mode', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api',
      requestHeaders: [{name: 'Content-Type', value: 'application/json'}],
    });
    sinon.stub(request, 'requestFormData').resolves('{"data":{"id":42}}');

    const viewStub = createViewFunctionStub(Network.RequestPayloadView.RequestPayloadView);
    const view = new Network.RequestPayloadView.RequestPayloadView(undefined, viewStub);
    view.request = request;
    view.wasShown();

    await view.refreshFormDataPromiseForTest;
    while (!viewStub.input?.objectTree) {
      await viewStub.nextInput;
    }

    assert.strictEqual(viewStub.input.searchProvider, view);
    assert.strictEqual(viewStub.input.searchTarget, view);

    viewStub.input.setViewJSONPayloadSource(true);
    await viewStub.nextInput;

    assert.isNull(viewStub.input.searchProvider);
    assert.isNull(viewStub.input.searchTarget);
  });

  it('does not provide searchProvider for non-JSON payloads', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api',
      requestHeaders: [{name: 'Content-Type', value: 'application/x-www-form-urlencoded'}],
    });
    sinon.stub(request, 'requestFormData').resolves('a=1&b=2');

    const viewStub = createViewFunctionStub(Network.RequestPayloadView.RequestPayloadView);
    const view = new Network.RequestPayloadView.RequestPayloadView(undefined, viewStub);
    view.request = request;
    view.wasShown();

    await view.refreshFormDataPromiseForTest;
    view.requestUpdate();
    await viewStub.nextInput;

    assert.isNull(viewStub.input.searchProvider);
    assert.isNull(viewStub.input.searchTarget);
  });

  it('opens the SearchableView search field when onOpenSearch is called', async () => {
    const viewStub = createViewFunctionStub(Network.RequestPayloadView.RequestPayloadView);
    const view = new Network.RequestPayloadView.RequestPayloadView(undefined, viewStub);
    view.request = createNetworkRequest({url: 'https://example.com/api'});
    const searchableView = new UI.SearchableView.SearchableView(view, null);
    const showSearchFieldSpy = sinon.spy(searchableView, 'showSearchField');
    view.setSearchableView(searchableView);

    view.requestUpdate();
    await viewStub.nextInput;
    viewStub.input.onOpenSearch?.();

    sinon.assert.calledOnce(showSearchFieldSpy);
  });

  it('renders the Find button and path search hint in DEFAULT_VIEW when searchProvider is set', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    const onOpenSearch = sinon.spy();
    const searchProvider: UI.SearchableView.Searchable = {
      onSearchCanceled: () => {},
      performSearch: () => {},
      jumpToNextSearchResult: () => {},
      jumpToPreviousSearchResult: () => {},
      supportsCaseSensitiveSearch: () => false,
      supportsWholeWordSearch: () => false,
      supportsRegexSearch: () => false,
    };

    Network.RequestPayloadView.DEFAULT_VIEW(createDefaultViewInput({searchProvider, onOpenSearch}), undefined,
                                            container);
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();

    const tree = container.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
    assert.exists(tree);
    const searchableView = UI.SearchableView.SearchableView.fromElement(tree);
    assert.exists(searchableView);
    searchableView.showSearchField();
    const searchInput = searchableView.contentElement.querySelector<HTMLInputElement>('#search-input-field');
    assert.exists(searchInput);
    assert.strictEqual(searchInput.placeholder, 'Find key, value, or path (e.g. a.b[0])');
    assert.strictEqual(searchInput.getAttribute('aria-label'), 'Find in payload');

    const requestPayloadItem = tree.getInternalTreeOutlineForTest().rootElement().children().find(
        child => child.listItemElement.getAttribute('jslog')?.includes('request-payload'));
    assert.exists(requestPayloadItem);
    const findButton = requestPayloadItem.listItemElement.querySelector<HTMLElement>('.payload-find-button');
    assert.exists(findButton);
    findButton.click();

    sinon.assert.calledOnce(onOpenSearch);
  });

  it('omits the Find button in DEFAULT_VIEW when searchProvider is null', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);

    Network.RequestPayloadView.DEFAULT_VIEW(createDefaultViewInput({searchProvider: null}), undefined, container);
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();

    const tree = container.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
    assert.exists(tree);
    const requestPayloadItem = tree.getInternalTreeOutlineForTest().rootElement().children().find(
        child => child.listItemElement.getAttribute('jslog')?.includes('request-payload'));
    assert.exists(requestPayloadItem);
    assert.isNull(requestPayloadItem.listItemElement.querySelector('.payload-find-button'));
  });
});
