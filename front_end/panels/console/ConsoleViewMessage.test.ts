// Copyright 2023 The Chromium Authors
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
import * as AiUtilsModel from '../../models/ai-utils/ai-utils.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as IssuesManager from '../../models/issues_manager/issues_manager.js';
import * as Logs from '../../models/logs/logs.js';
import type * as StackTrace from '../../models/stack_trace/stack_trace.js';
import * as Workspace from '../../models/workspace/workspace.js';
import {
  createConsoleViewMessageWithStubDeps,
  createStackTrace,
} from '../../testing/ConsoleHelpers.js';
import {raf, renderElementIntoDOM, stripLitHtmlCommentNodes} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {expectCall} from '../../testing/ExpectStubCall.js';
import {setupActionRegistry, setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {dispatchEvent} from '../../testing/MockConnection.js';
import {
  getInitializedResourceTreeModel,
  MAIN_FRAME_ID,
  mockResourceTree,
} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {stubFrame, StubParsedErrorStackTrace, StubStackTrace} from '../../testing/StackTraceHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as DataGrid from '../../ui/legacy/components/data_grid/data_grid.js';
import * as ObjectUI from '../../ui/legacy/components/object_ui/object_ui.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';
import * as Settings from '../../ui/settings/settings.js';
import * as Elements from '../elements/elements.js';

import * as Console from './console.js';
// The css files aren't exported by the bundle, so we need to import it directly.
import consoleViewStyles from './consoleView.css.js';

const {html} = Lit;

describe('ConsoleViewMessage', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  const env = setupGlobalTestUniverseHooks();
  setupActionRegistry();
  describe('anchor rendering', () => {
    it('links to the top frame for normal console message', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const stackTrace = createStackTrace([
        'USER_ID::userNestedFunction::http://example.com/script.js::40::15',
        'USER_ID::userFunction::http://example.com/script.js::10::2',
        'APP_ID::entry::http://example.com/app.js::25::10',
      ]);
      const messageDetails = {
        type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
        stackTrace,
      };
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          /* level */ null,
          'got here',
          messageDetails,
      );
      const {message, linkifier} = createConsoleViewMessageWithStubDeps(rawMessage);

      message.toMessageElement();  // Trigger rendering.

      sinon.assert.calledOnceWithExactly(
          linkifier.linkifyStackTraceTopFrame,
          target,
          stackTrace,
      );
    });

    it('links to the frame with the logpoint/breakpoint if the stack trace contains the "marker sourceURL"', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const stackTrace = createStackTrace([
        `LOG_ID::eval::${SDK.DebuggerModel.LOGPOINT_SOURCE_URL}::0::15`,
        'USER_ID::userFunction::http://example.com/script.js::10::2',
        'APP_ID::entry::http://example.com/app.js::25::10',
      ]);
      const messageDetails = {
        type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
        stackTrace,
      };
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          /* level */ null,
          'value of x is 42',
          messageDetails,
      );
      const {message, linkifier} = createConsoleViewMessageWithStubDeps(rawMessage);

      message.toMessageElement();  // Trigger rendering.

      const expectedCallFrame = stackTrace.callFrames[1];  // userFunction.
      sinon.assert.calledOnceWithExactly(
          linkifier.maybeLinkifyConsoleCallFrame,
          target,
          expectedCallFrame,
          {revealBreakpoint: true, userMetric: undefined},
      );
    });

    it('uses the last "marker sourceURL" frame when searching for the breakpoint/logpoint frame', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const stackTrace = createStackTrace([
        `LOG_ID::leakedClosure::${SDK.DebuggerModel.LOGPOINT_SOURCE_URL}::2::3`,
        'USER_ID::callback::http://example.com/script.js::5::42',
        `LOG_ID::eval::${SDK.DebuggerModel.LOGPOINT_SOURCE_URL}::0::15`,
        'USER_ID::userFunction::http://example.com/script.js::10::2',
        'APP_ID::entry::http://example.com/app.js::25::10',
      ]);
      const messageDetails = {
        type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
        stackTrace,
      };
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          /* level */ null,
          'value of x is 42',
          messageDetails,
      );
      const {message, linkifier} = createConsoleViewMessageWithStubDeps(rawMessage);

      message.toMessageElement();  // Trigger rendering.

      const expectedCallFrame = stackTrace.callFrames[3];  // userFunction.
      sinon.assert.calledOnceWithExactly(
          linkifier.maybeLinkifyConsoleCallFrame,
          target,
          expectedCallFrame,
          {revealBreakpoint: true, userMetric: undefined},
      );
    });

    it('reveals script location on click for message added before script was parsed', async () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);

      const debuggerWorkspaceBinding = env.universe.debuggerWorkspaceBinding;

      const linkifier = new Components.Linkifier.Linkifier(100, false);
      linkifier.targetAdded(target);
      const requestResolver = sinon.createStubInstance(
          Logs.RequestResolver.RequestResolver,
      );
      const issuesResolver = sinon.createStubInstance(
          IssuesManager.IssueResolver.IssueResolver,
      );

      const url = Platform.DevToolsPath.urlString`http://example.com/source2.js`;
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          'hello?',
          {url},
      );
      const message = new Console.ConsoleViewMessage.ConsoleViewMessage(
          rawMessage,
          linkifier,
          requestResolver,
          issuesResolver,
          /* onResize */ () => {},
      );

      const messageElement = message.toMessageElement();
      const anchorElement = messageElement.querySelector(
                                '.devtools-link',
                                ) as HTMLElement;
      assert.exists(anchorElement);

      const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();

      const scriptParsedEvent: Protocol.Debugger.ScriptParsedEvent = {
        scriptId: '1' as Protocol.Runtime.ScriptId,
        url,
        startLine: 0,
        startColumn: 0,
        endLine: 10,
        endColumn: 10,
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
        hash: '',
        buildId: '',
        sourceMapURL: undefined,
        hasSourceURL: false,
        length: 10,
      };
      dispatchEvent(target, 'Debugger.scriptParsed', scriptParsedEvent);

      await debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();

      anchorElement.click();

      sinon.assert.calledOnce(revealStub);
      const revealedLocation = revealStub.firstCall.args[0] as Workspace.UISourceCode.UILocation;
      assert.strictEqual(revealedLocation.uiSourceCode.url(), url);
    });
  });

  describe('formatParameter', () => {
    it('creates an editable object properties section for objects', async () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const remoteObject = SDK.RemoteObject.RemoteObject.fromLocalObject({
        foo: 'bar',
      });
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {parameters: [remoteObject]},
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const messageElement = message.toMessageElement();

      const propertiesSectionElement = messageElement.querySelector(
          '.console-view-object-properties-section',
      );
      assert.exists(propertiesSectionElement);

      const section = UI.Widget.Widget.get(propertiesSectionElement) as
          ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget;
      assert.exists(section);

      assert.exists(section.objectTree);
      assert.isFalse(section.objectTree.readOnly);
    });

    function createDOMNodeMessage(
        level: Protocol.Log.LogEntryLevel = Protocol.Log.LogEntryLevel.Info,
        nodePayload: Protocol.DOM.Node = {
          nodeId: 1 as Protocol.DOM.NodeId,
          backendNodeId: 1 as Protocol.DOM.BackendNodeId,
          nodeType: Node.ELEMENT_NODE,
          nodeName: 'DIV',
          localName: 'div',
          nodeValue: '',
          attributes: ['id', 'logged'],
          childNodeCount: 1,
          children: [{
            nodeId: 2 as Protocol.DOM.NodeId,
            parentId: 1 as Protocol.DOM.NodeId,
            backendNodeId: 2 as Protocol.DOM.BackendNodeId,
            nodeType: Node.ELEMENT_NODE,
            nodeName: 'SPAN',
            localName: 'span',
            nodeValue: '',
            childNodeCount: 0,
          }],
        },
        className = 'HTMLDivElement',
        description = 'div#logged',
    ) {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const domModel = target.model(SDK.DOMModel.DOMModel);
      assert.exists(runtimeModel);
      assert.exists(domModel);

      const node = SDK.DOMModel.DOMNode.create(domModel, null, false, nodePayload);
      const pushObjectAsNodeToFrontend = sinon.stub(domModel, 'pushObjectAsNodeToFrontend').resolves(node);

      const remoteObject = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        subtype: Protocol.Runtime.RemoteObjectSubtype.Node,
        className,
        description,
        objectId: '1' as Protocol.Runtime.RemoteObjectId,
      });
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          level,
          '',
          {parameters: [remoteObject]},
      );
      const onResize = sinon.stub();
      const message = new Console.ConsoleViewMessage.ConsoleViewMessage(
          rawMessage, sinon.createStubInstance(Components.Linkifier.Linkifier),
          sinon.createStubInstance(Logs.RequestResolver.RequestResolver),
          sinon.createStubInstance(IssuesManager.IssueResolver.IssueResolver), onResize);
      return {node, message, onResize, pushObjectAsNodeToFrontend};
    }

    function getDOMTreeWidgetFor(tree: Element): Elements.DOMTreeWidget.DOMTreeWidget {
      let domTree: UI.Widget.Widget|undefined;
      for (let el = tree.parentElement; el && !domTree; el = el.parentElement) {
        domTree = UI.Widget.Widget.get(el);
      }
      assert.instanceOf(domTree, Elements.DOMTreeWidget.DOMTreeWidget);
      return domTree;
    }

    it('renders DOM node parameters with a DOMTreeWidget and reports resizes', async () => {
      const {node, message, onResize} = createDOMNodeMessage();
      const messageElement = message.toMessageElement();
      renderElementIntoDOM(messageElement);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const tree = messageElement.querySelector('devtools-tree');
      assert.exists(tree?.shadowRoot);
      // Long lines wrap with the message instead of overflowing horizontally.
      assert.isFalse(tree.classList.contains('elements-tree-nowrap'));
      const widgetElement = tree.shadowRoot.querySelector('devtools-widget');
      assert.exists(widgetElement);
      const treeWidget = UI.Widget.Widget.get(widgetElement) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
      assert.instanceOf(treeWidget, Elements.DOMTreeElementWidget.DOMTreeElementWidget);
      assert.strictEqual(treeWidget.node, node);
      assert.include(tree.shadowRoot.textContent, 'logged');
      sinon.assert.called(onResize);

      // Expanding the node must notify the viewport about the size change.
      const domTree = getDOMTreeWidgetFor(tree);
      assert.strictEqual(domTree.rootDOMNode, node);
      onResize.resetHistory();
      domTree.setNodeExpanded(node, true);
      await UI.Widget.Widget.allUpdatesComplete;
      sinon.assert.called(onResize);
      assert.include(tree.shadowRoot.textContent, 'span');
    });

    it('renders ATTRIBUTE_NODE parameters as attribute markup', async () => {
      const {node, message} = createDOMNodeMessage(
          Protocol.Log.LogEntryLevel.Info,
          {
            nodeId: 1 as Protocol.DOM.NodeId,
            backendNodeId: 1 as Protocol.DOM.BackendNodeId,
            nodeType: Node.ATTRIBUTE_NODE,
            nodeName: 'href',
            localName: 'href',
            nodeValue: '',
            name: 'href',
            value: 'http://chromium.org',
          },
          'Attr',
          'href',
      );
      const messageElement = message.toMessageElement();
      renderElementIntoDOM(messageElement);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const tree = messageElement.querySelector('devtools-tree');
      assert.exists(tree);
      const rootTreeElement = tree.getInternalTreeOutlineForTest().firstChild();
      assert.exists(rootTreeElement);
      const widgetElement = rootTreeElement.listItemElement.querySelector('devtools-widget');
      assert.exists(widgetElement);
      const treeWidget = UI.Widget.Widget.get(widgetElement);
      assert.instanceOf(treeWidget, Elements.DOMTreeElementWidget.DOMTreeElementWidget);
      assert.strictEqual(treeWidget.node, node);
      const attrEl = treeWidget.contentElement.querySelector('.webkit-html-attribute');
      assert.exists(attrEl);
      assert.strictEqual(attrEl.textContent?.replace(/\u200B/g, ''), 'href="http://chromium.org"');
    });

    it('renders DOM node parameters that resolved while the message was detached once attached', async () => {
      // The Console viewport builds message elements before attaching them,
      // and the Console panel may be hidden while the node is pushed to the
      // frontend. The tree is rendered as soon as the message element is
      // attached to the document.
      const {node, message, pushObjectAsNodeToFrontend} = createDOMNodeMessage();
      const messageElement = message.toMessageElement();
      sinon.assert.calledOnce(pushObjectAsNodeToFrontend);
      await pushObjectAsNodeToFrontend.firstCall.returnValue;
      await raf();

      const tree = messageElement.querySelector('devtools-tree');
      assert.exists(tree);
      assert.isFalse(messageElement.isConnected);
      assert.strictEqual(getDOMTreeWidgetFor(tree).rootDOMNode, node);

      renderElementIntoDOM(messageElement);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      assert.exists(tree.shadowRoot);
      const widgetElement = tree.shadowRoot.querySelector('devtools-widget');
      assert.exists(widgetElement);
      const treeWidget = UI.Widget.Widget.get(widgetElement) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
      assert.instanceOf(treeWidget, Elements.DOMTreeElementWidget.DOMTreeElementWidget);
      assert.strictEqual(treeWidget.node, node);
      assert.include(tree.shadowRoot.textContent, 'logged');
    });

    it('holds DOM tree listeners only while the message is visible', async () => {
      const targetManager = SDK.TargetManager.TargetManager.instance();
      const addModelListener = sinon.spy(targetManager, 'addModelListener');
      const removeModelListener = sinon.spy(targetManager, 'removeModelListener');
      const {message, pushObjectAsNodeToFrontend} = createDOMNodeMessage();
      const messageElement = message.toMessageElement();
      await pushObjectAsNodeToFrontend.firstCall.returnValue;
      await UI.Widget.Widget.allUpdatesComplete;
      const tree = messageElement.querySelector('devtools-tree');
      assert.exists(tree);
      const domTree = getDOMTreeWidgetFor(tree);
      const activeHighlightListeners = (): number => {
        const matches = (call: sinon.SinonSpyCall): boolean => call.args[0] === SDK.OverlayModel.OverlayModel &&
            call.args[1] === SDK.OverlayModel.Events.HIGHLIGHT_NODE_REQUESTED && call.args[3] === domTree;
        return addModelListener.getCalls().filter(matches).length -
            removeModelListener.getCalls().filter(matches).length;
      };

      // The message element was built while not visible (e.g. for filtering),
      // so the tree must not hold on to global listeners.
      assert.strictEqual(activeHighlightListeners(), 0);

      renderElementIntoDOM(messageElement);
      message.wasShown();
      assert.strictEqual(activeHighlightListeners(), 1);

      message.willHide();
      assert.strictEqual(activeHighlightListeners(), 0);

      message.wasShown();
      assert.strictEqual(activeHighlightListeners(), 1);
      message.willHide();
    });

    it('only shows the current DOM tree after the node resolves', async () => {
      const targetManager = SDK.TargetManager.TargetManager.instance();
      const addModelListener = sinon.spy(targetManager, 'addModelListener');
      const removeModelListener = sinon.spy(targetManager, 'removeModelListener');
      const {node, message, pushObjectAsNodeToFrontend} = createDOMNodeMessage();
      const {promise, resolve} = Promise.withResolvers<SDK.DOMModel.DOMNode|null>();
      pushObjectAsNodeToFrontend.returns(promise);
      const messageElement = message.toMessageElement();
      renderElementIntoDOM(messageElement);
      message.wasShown();
      const isHighlightListener = (call: sinon.SinonSpyCall): boolean =>
          call.args[0] === SDK.OverlayModel.OverlayModel &&
          call.args[1] === SDK.OverlayModel.Events.HIGHLIGHT_NODE_REQUESTED;
      assert.strictEqual(addModelListener.getCalls().filter(isHighlightListener).length -
                             removeModelListener.getCalls().filter(isHighlightListener).length,
                         0);

      resolve(node);
      await UI.Widget.Widget.allUpdatesComplete;

      assert.strictEqual(addModelListener.getCalls().filter(isHighlightListener).length -
                             removeModelListener.getCalls().filter(isHighlightListener).length,
                         1);
      message.willHide();
    });

    it('falls back to an object section when the DOM node cannot be resolved', async () => {
      const {message, pushObjectAsNodeToFrontend} = createDOMNodeMessage();
      pushObjectAsNodeToFrontend.resolves(null);
      const messageElement = message.toMessageElement();
      await pushObjectAsNodeToFrontend.firstCall.returnValue;
      await UI.Widget.Widget.allUpdatesComplete;

      assert.notExists(messageElement.querySelector('.elements-tree-outline'));
      const section = messageElement.querySelector<HTMLElement>('.console-view-object-properties-section');
      assert.exists(section);
      // The object is rendered in place of the DOM tree, inside the node parameter.
      const nodeParam = section.closest<HTMLElement>('.console-node-param');
      assert.isTrue(nodeParam?.classList.contains('object-value-node'));
      // ConsoleNodeParam must not inject duplicate per-node <style> elements into Light DOM.
      assert.isNull(nodeParam?.querySelector('style'));
      // Verify scoped consoleViewStyles from the parent reach the fallback object section inside ConsoleNodeParam.
      renderElementIntoDOM(messageElement, {includeCommonStyles: true, extraStyles: [consoleViewStyles]});
      assert.strictEqual(getComputedStyle(section).display, 'inline-block');
    });

    it('uses error text color on ConsoleNodeParam fallback section inside console.error', async () => {
      const {message, pushObjectAsNodeToFrontend} = createDOMNodeMessage(Protocol.Log.LogEntryLevel.Error);
      pushObjectAsNodeToFrontend.resolves(null);
      const messageElement = message.toMessageElement();
      await pushObjectAsNodeToFrontend.firstCall.returnValue;
      await UI.Widget.Widget.allUpdatesComplete;

      const wrapper = document.createElement('div');
      wrapper.className = 'console-message-wrapper console-error-level';
      wrapper.style.setProperty('--override-error-text-color', 'rgb(180, 10, 20)');
      wrapper.style.setProperty('--sys-color-token-variable', 'rgb(10, 90, 200)');
      const objectValueStyleEl = document.createElement('style');
      objectValueStyleEl.textContent =
          '@scope to (devtools-widget > *) { .object-value-node { color: var(--sys-color-token-variable); } }';
      wrapper.append(objectValueStyleEl, messageElement);
      renderElementIntoDOM(wrapper, {includeCommonStyles: true, extraStyles: [consoleViewStyles]});

      const nodeParam = messageElement.querySelector<HTMLElement>('.console-node-param');
      const section = messageElement.querySelector<HTMLElement>('.console-view-object-properties-section');
      assert.exists(nodeParam);
      assert.exists(section);
      assert.isNull(nodeParam.querySelector('style'));
      assert.strictEqual(getComputedStyle(nodeParam).color, 'rgb(10, 90, 200)');
      assert.strictEqual(getComputedStyle(section).color, 'rgb(180, 10, 20)');
    });

    it('holds stack trace preview listeners only while the message is visible', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI, Protocol.Log.LogEntryLevel.Error, 'boom',
          {type: Protocol.Runtime.ConsoleAPICalledEventType.Error});
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const ignoreListManager = env.universe.ignoreListManager;
      const addChangeListener = sinon.spy(ignoreListManager, 'addChangeListener');
      const removeChangeListener = sinon.spy(ignoreListManager, 'removeChangeListener');
      const activeIgnoreListListeners = (): number => addChangeListener.callCount - removeChangeListener.callCount;

      const messageElement = message.toMessageElement();
      assert.strictEqual(activeIgnoreListListeners(), 0);

      renderElementIntoDOM(messageElement);
      message.wasShown();
      assert.strictEqual(activeIgnoreListListeners(), 1);

      message.willHide();
      assert.strictEqual(activeIgnoreListListeners(), 0);

      message.wasShown();
      assert.strictEqual(activeIgnoreListListeners(), 1);
      message.willHide();
      assert.strictEqual(activeIgnoreListListeners(), 0);
    });

    it('opens the DOM node context menu and stops propagation when right-clicking a logged node', async () => {
      const actionRegistry = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});
      UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry});

      const {node, message} = createDOMNodeMessage();
      const messageElement = message.toMessageElement();
      renderElementIntoDOM(messageElement);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const showSpy = sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();
      const appendApplicableItemsSpy = sinon.spy(UI.ContextMenu.ContextMenu.prototype, 'appendApplicableItems');

      const tree = messageElement.querySelector('devtools-tree');
      assert.exists(tree?.shadowRoot);
      const treeItem = tree.shadowRoot.querySelector('li[role="treeitem"]');
      assert.exists(treeItem);

      const event = new MouseEvent('contextmenu', {bubbles: true, cancelable: true});
      const stopPropagationSpy = sinon.spy(event, 'stopPropagation');
      treeItem.dispatchEvent(event);

      await raf();
      sinon.assert.called(stopPropagationSpy);
      sinon.assert.calledWith(appendApplicableItemsSpy, node);
      sinon.assert.calledOnce(showSpy);
    });

    it('formats console.dir(document.__proto__) without exception', async () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const remoteObject = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        subtype: Protocol.Runtime.RemoteObjectSubtype.Node,
        className: 'HTMLDocument',
        description: 'HTMLDocument',
        objectId: '1' as Protocol.Runtime.RemoteObjectId,
      });
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Dir,
            parameters: [remoteObject],
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const messageElement = message.toMessageElement();
      renderElementIntoDOM(messageElement);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const propertiesSectionElement = messageElement.querySelector(
          '.console-view-object-properties-section',
      );
      assert.exists(propertiesSectionElement);
      const tree = propertiesSectionElement.querySelector('devtools-tree');
      assert.exists(tree?.shadowRoot);
      assert.include(tree.shadowRoot.textContent || '', 'HTMLDocument');
    });

    it('formats an object which throws on string conversion without crashing', async () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const remoteObject = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        className: 'Object',
        description: 'Object',
        objectId: '1' as Protocol.Runtime.RemoteObjectId,
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          description: 'Object',
          overflow: false,
          properties: [
            {
              name: 'toString',
              type: Protocol.Runtime.PropertyPreviewType.Object,
              value: 'Object',
            },
          ],
        },
      });
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [remoteObject],
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const messageElement = message.toMessageElement();
      renderElementIntoDOM(messageElement);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const propertiesSectionElement = messageElement.querySelector(
          '.console-view-object-properties-section',
      );
      assert.exists(propertiesSectionElement);
      const tree = propertiesSectionElement.querySelector('devtools-tree');
      assert.exists(tree?.shadowRoot);
      assert.include(tree.shadowRoot.textContent || '', 'toString');
    });

    it('formats native functions without exception', async () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);

      const mathRandomFunction = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Function,
        description: 'function random() { [native code] }',
        objectId: '1' as Protocol.Runtime.RemoteObjectId,
      });
      const appendChildFunction = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Function,
        description: 'function appendChild() { [native code] }',
        objectId: '2' as Protocol.Runtime.RemoteObjectId,
      });

      const rawMessage1 = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {
            type: SDK.ConsoleModel.FrontendMessageType.Result,
            parameters: [mathRandomFunction],
          },
      );
      const {message: message1} = createConsoleViewMessageWithStubDeps(rawMessage1);

      const formattedPromise1 = expectCall(
          sinon.stub(
              message1,
              'formattedParameterAsFunctionForTest' as keyof typeof message1,
              ),
      );
      const messageElement1 = message1.toMessageElement();
      await formattedPromise1;
      assert.strictEqual(
          messageElement1.deepTextContent(),
          'ƒ random() { [native code] }',
      );

      const rawMessage2 = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {
            type: SDK.ConsoleModel.FrontendMessageType.Result,
            parameters: [appendChildFunction],
          },
      );
      const {message: message2} = createConsoleViewMessageWithStubDeps(rawMessage2);

      const formattedPromise2 = expectCall(
          sinon.stub(
              message2,
              'formattedParameterAsFunctionForTest' as keyof typeof message2,
              ),
      );
      const messageElement2 = message2.toMessageElement();
      await formattedPromise2;
      assert.strictEqual(
          messageElement2.deepTextContent(),
          'ƒ appendChild() { [native code] }',
      );
    });

    it('reuses the remote object of a raw function parameter when formatting again', async () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const fn: Protocol.Runtime.RemoteObject = {
        type: Protocol.Runtime.RemoteObjectType.Function,
        description: 'function random() { [native code] }',
        objectId: '1' as Protocol.Runtime.RemoteObjectId,
      };
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI, Protocol.Log.LogEntryLevel.Info, '',
          {type: SDK.ConsoleModel.FrontendMessageType.Result, parameters: [fn]});
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const createRemoteObject = sinon.spy(runtimeModel, 'createRemoteObject');
      const formatted = expectCall(sinon.stub(message, 'formattedParameterAsFunctionForTest' as keyof typeof message));
      const messageElement = message.toMessageElement();
      await formatted;
      assert.strictEqual(messageElement.deepTextContent(), 'ƒ random() { [native code] }');

      message.updateMessageElement();

      sinon.assert.calledOnceWithExactly(createRemoteObject, fn);
    });

    it('formats performance getters (PerformanceTiming and MemoryInfo)', async () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const performanceTimingObject = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        className: 'PerformanceTiming',
        description: 'PerformanceTiming',
        objectId: '1' as Protocol.Runtime.RemoteObjectId,
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          description: 'PerformanceTiming',
          overflow: true,
          properties: [
            {name: 'navigationStart', type: Protocol.Runtime.PropertyPreviewType.Number, value: '1000'},
            {name: 'unloadEventStart', type: Protocol.Runtime.PropertyPreviewType.Number, value: '0'},
            {name: 'unloadEventEnd', type: Protocol.Runtime.PropertyPreviewType.Number, value: '0'},
            {name: 'redirectStart', type: Protocol.Runtime.PropertyPreviewType.Number, value: '0'},
            {name: 'redirectEnd', type: Protocol.Runtime.PropertyPreviewType.Number, value: '0'},
          ],
        },
      });
      const memoryInfoObject = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        className: 'MemoryInfo',
        description: 'MemoryInfo',
        objectId: '2' as Protocol.Runtime.RemoteObjectId,
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          description: 'MemoryInfo',
          overflow: false,
          properties: [
            {name: 'totalJSHeapSize', type: Protocol.Runtime.PropertyPreviewType.Number, value: '10000000'},
            {name: 'usedJSHeapSize', type: Protocol.Runtime.PropertyPreviewType.Number, value: '1000000'},
            {name: 'jsHeapSizeLimit', type: Protocol.Runtime.PropertyPreviewType.Number, value: '2000000000'},
          ],
        },
      });
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [performanceTimingObject, memoryInfoObject],
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const messageElement = message.toMessageElement();
      renderElementIntoDOM(messageElement);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const textContent = messageElement.deepTextContent();
      assert.include(textContent, 'PerformanceTiming');
      assert.include(textContent, 'navigationStart');
      assert.include(textContent, 'MemoryInfo');
      assert.include(textContent, 'totalJSHeapSize');
    });

    it('formats iterator parameters and arrays containing iterators as object sections', async () => {
      const connection = new MockCDPConnection();
      const target = env.universe.createTarget({connection});
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const linkifier = new Components.Linkifier.Linkifier(100, false);
      try {
        linkifier.targetAdded(target);
        const requestResolver = sinon.createStubInstance(Logs.RequestResolver.RequestResolver);
        const issuesResolver = sinon.createStubInstance(IssuesManager.IssueResolver.IssueResolver);
        const iteratorPreview: Protocol.Runtime.ObjectPreview = {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: Protocol.Runtime.ObjectPreviewSubtype.Iterator,
          description: 'MapIterator',
          overflow: false,
          properties: [],
          entries: [
            {
              value: {
                type: Protocol.Runtime.ObjectPreviewType.Number,
                description: '41',
                overflow: false,
                properties: [],
              },
            },
            {
              value: {
                type: Protocol.Runtime.ObjectPreviewType.Object,
                description: 'Object',
                overflow: false,
                properties: [],
              },
            },
          ],
        };
        const iteratorObject = runtimeModel.createRemoteObject({
          type: Protocol.Runtime.RemoteObjectType.Object,
          subtype: Protocol.Runtime.RemoteObjectSubtype.Iterator,
          description: 'MapIterator',
          objectId: 'iter-1' as Protocol.Runtime.RemoteObjectId,
          preview: iteratorPreview,
        });
        const arrayWithIterator = runtimeModel.createRemoteObject({
          type: Protocol.Runtime.RemoteObjectType.Object,
          subtype: Protocol.Runtime.RemoteObjectSubtype.Array,
          className: 'Array',
          description: 'Array(1)',
          objectId: 'array-1' as Protocol.Runtime.RemoteObjectId,
          preview: {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
            description: 'Array(1)',
            overflow: false,
            properties: [{
              name: '0',
              type: Protocol.Runtime.PropertyPreviewType.Object,
              subtype: Protocol.Runtime.PropertyPreviewSubtype.Iterator,
              value: 'MapIterator',
            }],
          },
        });

        const rawIteratorMessage = new SDK.ConsoleModel.ConsoleMessage(
            runtimeModel,
            Common.Console.FrontendMessageSource.ConsoleAPI,
            Protocol.Log.LogEntryLevel.Info,
            '',
            {
              type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
              parameters: [iteratorObject],
            },
        );
        const iteratorMessage = new Console.ConsoleViewMessage.ConsoleViewMessage(
            rawIteratorMessage, linkifier, requestResolver, issuesResolver, /* onResize */ () => {});
        const iteratorMessageElement = iteratorMessage.toMessageElement();

        const rawArrayMessage = new SDK.ConsoleModel.ConsoleMessage(
            runtimeModel,
            Common.Console.FrontendMessageSource.ConsoleAPI,
            Protocol.Log.LogEntryLevel.Info,
            '',
            {
              type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
              parameters: [arrayWithIterator],
            },
        );
        const arrayMessage = new Console.ConsoleViewMessage.ConsoleViewMessage(
            rawArrayMessage, linkifier, requestResolver, issuesResolver, /* onResize */ () => {});
        const arrayMessageElement = arrayMessage.toMessageElement();

        const container = document.createElement('div');
        container.append(iteratorMessageElement, arrayMessageElement);
        renderElementIntoDOM(container);

        await UI.Widget.Widget.allUpdatesComplete;
        await raf();

        const iteratorWrapper = iteratorMessageElement.querySelector('.object-value-iterator');
        assert.exists(iteratorWrapper);
        const iteratorSectionElement = iteratorWrapper.querySelector('.console-view-object-properties-section');
        assert.exists(iteratorSectionElement);
        const iteratorSection = UI.Widget.Widget.get(iteratorSectionElement) as
            ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget;
        assert.exists(iteratorSection?.objectTree);
        assert.isFalse(iteratorSection.objectTree.readOnly);
        const iteratorTree = iteratorSectionElement.querySelector('devtools-tree');
        assert.exists(iteratorTree?.shadowRoot);
        assert.strictEqual(
            iteratorTree.shadowRoot.querySelector('.console-object-preview')?.textContent?.replace(/\xa0/g, ' '),
            'MapIterator {41, {…}}',
        );

        const arrayWrapper = arrayMessageElement.querySelector('.object-value-array');
        assert.exists(arrayWrapper);
        const arraySectionElement = arrayWrapper.querySelector('.console-view-object-properties-section');
        assert.exists(arraySectionElement);
        const arrayTree = arraySectionElement.querySelector('devtools-tree');
        assert.exists(arrayTree?.shadowRoot);
        assert.strictEqual(
            arrayTree.shadowRoot.querySelector('.console-object-preview')?.textContent?.replace(/\xa0/g, ' '),
            '[MapIterator]',
        );
      } finally {
        linkifier.dispose();
      }
    });

    it('renders expandable object parameters with preview text', async () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const remoteObject = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        subtype: Protocol.Runtime.RemoteObjectSubtype.Array,
        className: 'Array',
        description: 'Array(6)',
        objectId: 'array-6' as Protocol.Runtime.RemoteObjectId,
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
          description: 'Array(6)',
          overflow: false,
          properties: [
            {name: '0', type: Protocol.Runtime.PropertyPreviewType.Number, value: '1'},
            {name: '3', type: Protocol.Runtime.PropertyPreviewType.Number, value: '2'},
            {name: '4', type: Protocol.Runtime.PropertyPreviewType.Accessor},
          ],
        },
      });
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [remoteObject],
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const messageElement = message.toMessageElement();
      renderElementIntoDOM(messageElement);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      assert.strictEqual(
          message.toMessageTextString().replace(/\xa0/g, ' '),
          '(6) [1, empty × 2, 2, (...), empty]',
      );
    });

    it('renders Error parameters with linkified URLs and stack frames', async () => {
      const scriptId = '6' as Protocol.Runtime.ScriptId;
      const scriptUrl = Platform.DevToolsPath.urlString`test://evaluations/0/console-format-classes.js`;
      const errorStack = `Error: custom error with link www.chromium.org\n    at ${scriptUrl}:22:9`;

      const connection = new MockCDPConnection([]);
      connection.setSuccessHandler('Runtime.getExceptionDetails',
                                   () => ({
                                     exceptionDetails: {
                                       exceptionId: 1,
                                       text: 'Error: custom error with link www.chromium.org',
                                       lineNumber: 21,
                                       columnNumber: 8,
                                       scriptId,
                                       stackTrace: createStackTrace([`${scriptId}::::${scriptUrl}::21::8`]),
                                       exception: {
                                         type: Protocol.Runtime.RemoteObjectType.Object,
                                         subtype: Protocol.Runtime.RemoteObjectSubtype.Error,
                                         className: 'Error',
                                         description: errorStack,
                                         objectId: '-1.2.9' as Protocol.Runtime.RemoteObjectId,
                                       },
                                     },
                                   }));
      connection.setSuccessHandler('Runtime.getProperties', () => ({result: []}));

      const target = env.universe.createTarget({connection});
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      void env.universe.debuggerWorkspaceBinding;
      connection.dispatchEvent(
          'Debugger.scriptParsed',
          {
            scriptId,
            url: scriptUrl,
            startLine: 0,
            startColumn: 0,
            endLine: 36,
            endColumn: 62,
            executionContextId: 2 as Protocol.Runtime.ExecutionContextId,
            hash: '',
            buildId: '',
            executionContextAuxData: {isDefault: true, type: 'default', frameId: MAIN_FRAME_ID},
          },
          target.sessionId,
      );

      const errorObject = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        subtype: Protocol.Runtime.RemoteObjectSubtype.Error,
        className: 'Error',
        description: errorStack,
        objectId: '-1.2.1' as Protocol.Runtime.RemoteObjectId,
      });
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Error,
          '',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [errorObject],
            stackTrace: createStackTrace([`${scriptId}::::${scriptUrl}::31::16`]),
          },
      );
      const linkifier = new Components.Linkifier.Linkifier();
      try {
        linkifier.targetAdded(target);
        const requestResolver = sinon.createStubInstance(Logs.RequestResolver.RequestResolver);
        const issuesResolver = sinon.createStubInstance(IssuesManager.IssueResolver.IssueResolver);
        const viewMessage = new Console.ConsoleViewMessage.ConsoleViewMessage(rawMessage, linkifier, requestResolver,
                                                                              issuesResolver, /* onResize */ () => {});
        const messageEl = viewMessage.toMessageElement();
        renderElementIntoDOM(messageEl);
        await viewMessage.formatErrorStackPromiseForTest();
        await env.universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
        await UI.Widget.Widget.allUpdatesComplete;
        await raf();

        const anchorLink = messageEl.querySelector<HTMLElement>('.console-message-anchor .devtools-link');
        assert.strictEqual(anchorLink?.textContent, 'console-format-classes.js:32');
        const messageText = viewMessage.toMessageTextString();
        assert.include(messageText, 'Error: custom error with link www.chromium.org');
        assert.include(messageText, 'console-format-classes.js:22:9');
        const messageLinks = [...messageEl.querySelectorAll<HTMLElement>('.console-message-text .devtools-link')];
        assert.deepEqual(
            messageLinks.map(link => link.textContent),
            ['www.chromium.org', 'console-format-classes.js:22:9'],
        );
      } finally {
        linkifier.dispose();
      }
    });

    it('linkifies relative URLs in error-like string messages against the target inspected URL', async () => {
      const errorText = [
        'Error with relative links',
        '    at (foo1.js:10:50)',
        '    at (//foo2.js:10:50)',
        '    at (/foo3.js:10:50)',
        '    at (../foo4.js:10:50)',
        '    at (./foo5.js:10:50)',
        '    at (./bar/foo6.js:10:50)',
      ].join('\n');

      const target = createTarget();
      target.setInspectedURL(
          Platform.DevToolsPath.urlString`http://127.0.0.1:8000/devtools/resources/inspected-page.html`);
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);

      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          errorText,
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [{type: Protocol.Runtime.RemoteObjectType.String, value: errorText}],
          },
      );
      const {message: viewMessage} = createConsoleViewMessageWithStubDeps(rawMessage);
      const messageEl = viewMessage.toMessageElement();
      renderElementIntoDOM(messageEl);
      await viewMessage.formatErrorStackPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      assert.strictEqual(
          viewMessage.toMessageTextString(),
          [
            'Error with relative links',
            '    at foo1.js:10:50',
            '    at foo2.js:10:50',
            '    at :8000/foo3.js:10:50',
            '    at :8000/devtools/foo4.js:10:50',
            '    at foo5.js:10:50',
            '    at bar/foo6.js:10:50',
          ].join('\n'),
      );
      const links = [...messageEl.querySelectorAll<HTMLElement>('.console-message-text .devtools-link')];
      assert.deepEqual(
          links.map(link => ({
                      text: link.textContent,
                      href: 'href' in link ? link.href : undefined,
                    })),
          [
            {text: 'foo1.js:10:50', href: 'http://127.0.0.1:8000/devtools/resources/foo1.js'},
            {text: 'foo2.js:10:50', href: 'http://foo2.js'},
            {text: ':8000/foo3.js:10:50', href: 'http://127.0.0.1:8000/foo3.js'},
            {text: ':8000/devtools/foo4.js:10:50', href: 'http://127.0.0.1:8000/devtools/foo4.js'},
            {text: 'foo5.js:10:50', href: 'http://127.0.0.1:8000/devtools/resources/foo5.js'},
            {text: 'bar/foo6.js:10:50', href: 'http://127.0.0.1:8000/devtools/resources/bar/foo6.js'},
          ],
      );
    });
  });
  describe('console insights', () => {
    const createMessage = (
        source: SDK.ConsoleModel.MessageSource,
        level: Protocol.Log.LogEntryLevel,
        messageText: string,
        ): HTMLElement => {
      sinon.stub(UI.ActionRegistry.ActionRegistry.instance(), 'hasAction')
          .withArgs('explain.console-message.hover')
          .returns(true);
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          source,
          level,
          messageText,
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const messageElement = message.toMessageElement();  // Trigger rendering.
      return messageElement;
    };

    it('shows a hover button', () => {
      const messageElement = createMessage(
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Error,
          'got here',
      );
      const button = messageElement.querySelector(
          '[aria-label=\'Understand this error\']',
      );
      assert.strictEqual(
          button?.querySelector('.button-label div')?.getAttribute('data-text'),
          'Understand this error',
      );
    });

    it('observes the hover button once across row re-renders', () => {
      const observeSpy = sinon.spy(IntersectionObserver.prototype, 'observe');
      const unobserveSpy = sinon.spy(IntersectionObserver.prototype, 'unobserve');
      sinon.stub(UI.ActionRegistry.ActionRegistry.instance(), 'hasAction')
          .withArgs('explain.console-message.hover')
          .returns(true);
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI, Protocol.Log.LogEntryLevel.Error, 'got here');
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const messageElement = message.toMessageElement();
      const button = messageElement.querySelector('.hover-button');
      assert.exists(button);
      sinon.assert.calledOnceWithExactly(observeSpy, button);

      message.updateTimestamp();

      sinon.assert.calledOnce(observeSpy);
      sinon.assert.notCalled(unobserveSpy);
    });

    it('creates teaser on hover', () => {
      const messageElement = createMessage(
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Error,
          'got here',
      );
      renderElementIntoDOM(messageElement);
      const showTeaserStub = sinon.stub(
          Console.ConsoleInsightTeaser.ConsoleInsightTeaser.prototype,
          'show',
      );
      const generateTeaserStub = sinon.stub(
          Console.ConsoleInsightTeaser.ConsoleInsightTeaser.prototype,
          'maybeGenerateTeaser',
      );
      const builtInAi = AiUtilsModel.BuiltInAi.BuiltInAi.instance();
      sinon.stub(builtInAi, 'isEventuallyAvailable').returns(true);
      messageElement.dispatchEvent(new MouseEvent('mouseenter'));
      sinon.assert.calledOnce(showTeaserStub);
      sinon.assert.calledOnce(generateTeaserStub);
    });

    it('detaches teaser when message is hidden and re-shows it when message is shown again', () => {
      const clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
      sinon.stub(UI.ActionRegistry.ActionRegistry.instance(), 'hasAction')
          .withArgs('explain.console-message.hover')
          .returns(true);
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Error,
          'got here',
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const parentWidget = new UI.Widget.VBox();
      renderElementIntoDOM(parentWidget);
      const messageElement = message.toMessageElement();
      parentWidget.contentElement.appendChild(messageElement);
      message.wasShown();

      const builtInAi = AiUtilsModel.BuiltInAi.BuiltInAi.instance();
      sinon.stub(builtInAi, 'isEventuallyAvailable').returns(true);
      sinon.stub(Console.ConsoleInsightTeaser.ConsoleInsightTeaser.prototype, 'maybeGenerateTeaser');
      sinon.stub(Console.ConsoleInsightTeaser.ConsoleInsightTeaser.prototype, 'abortTeaserGeneration').returns({
        okToRemove: false,
      });

      messageElement.dispatchEvent(new MouseEvent('mouseenter'));
      messageElement.dispatchEvent(new MouseEvent('mouseleave'));
      assert.isTrue(
          parentWidget.children().some(child => child instanceof Console.ConsoleInsightTeaser.ConsoleInsightTeaser));

      message.willHide();
      messageElement.remove();
      clock.tick(0);
      assert.isFalse(
          parentWidget.children().some(child => child instanceof Console.ConsoleInsightTeaser.ConsoleInsightTeaser));

      parentWidget.contentElement.appendChild(messageElement);
      message.wasShown();
      assert.isTrue(
          parentWidget.children().some(child => child instanceof Console.ConsoleInsightTeaser.ConsoleInsightTeaser));
      parentWidget.detach();
    });

    it('does not show a hover button if the console message text is empty', () => {
      const messageElement = createMessage(
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Error,
          '',
      );
      const button = messageElement.querySelector(
          '[aria-label=\'Understand this error\']',
      );
      assert.isNull(button);
    });

    it('does not show a hover button for the self-XSS warning message', () => {
      const messageElement = createMessage(
          Common.Console.FrontendMessageSource.SELF_XSS,
          Protocol.Log.LogEntryLevel.Warning,
          'Don’t paste code...',
      );
      const button = messageElement.querySelector(
          '[aria-label=\'Understand this warning\']',
      );
      assert.isNull(button);
    });
  });

  describe('with ignore listing', () => {
    const IGNORE_LIST_LINK = 'ignore-list-link';

    function findStackPreviewContainer(element: HTMLElement) {
      const outer = element.querySelector('.stack-preview-container');
      assert.isNotNull(outer);
      const inner = outer.shadowRoot;
      assert.isNotNull(inner);
      return inner;
    }

    function findLinks(element: HTMLElement) {
      const root = findStackPreviewContainer(element);
      const showAll = root.querySelector('.show-all-link');
      assert.isNotNull(showAll);
      const showLess = root.querySelector('.show-less-link');
      assert.isNotNull(showLess);
      return {showAll, showLess};
    }

    function assertNoLinks(element: HTMLElement) {
      const {showAll, showLess} = findLinks(element);
      assert.isFalse(showAll.checkVisibility());
      assert.isFalse(showLess.checkVisibility());
    }

    function assertShowAllLink(element: HTMLElement) {
      const {showAll, showLess} = findLinks(element);
      assert.isTrue(showAll.checkVisibility());
      assert.isFalse(showLess.checkVisibility());
    }

    function assertShowLessLink(element: HTMLElement) {
      const {showAll, showLess} = findLinks(element);
      assert.isFalse(showAll.checkVisibility());
      assert.isTrue(showLess.checkVisibility());
    }

    function errorMessageForStack(
        stack: Protocol.Runtime.StackTrace,
        withBuiltinFrames?: boolean,
    ) {
      const lines = [
        'Error:',
        ...stack.callFrames.flatMap(frame => {
          const line = `    at ${frame.functionName} (${frame.url}:${frame.lineNumber}:${frame.columnNumber})`;
          if (withBuiltinFrames) {
            return [line, '    at JSON.parse (<anonymous>)'];
          }
          return [line];
        }),
      ];
      return lines.join('\n');
    }

    function getCallFrames(element: HTMLElement): string[] {
      const results = [];
      for (const line of element.querySelectorAll(
               '.formatted-stack-frame,.formatted-builtin-stack-frame',
               )) {
        if (line.checkVisibility()) {
          results.push(line.textContent);
        }
      }
      return results;
    }

    function getStructuredCallFrames(element: HTMLElement): string[] {
      const results = [];
      for (const line of findStackPreviewContainer(element).querySelectorAll(
               'tbody tr',
               )) {
        if (line.checkVisibility()) {
          results.push(line.textContent);
        }
      }
      return results;
    }

    async function expandStructuredTrace(element: HTMLElement) {
      (element.querySelector(
           '.console-message-stack-trace-wrapper > div',
           ) as HTMLElement)
          .click();
      await UI.Widget.Widget.allUpdatesComplete;
    }

    async function expandIgnored(element: HTMLElement) {
      const {showAll} = findLinks(element);
      (showAll.querySelector('.link') as HTMLElement).click();
      await UI.Widget.Widget.allUpdatesComplete;
    }

    async function collapseIgnored(element: HTMLElement) {
      const {showLess} = findLinks(element);
      (showLess.querySelector('.link') as HTMLElement).click();
      await UI.Widget.Widget.allUpdatesComplete;
    }

    async function createConsoleMessageWithIgnoreListing(
        ignoreListFn: (url: string) => boolean,
        withBuiltinFrames?: boolean,
        ): Promise<HTMLElement> {
      const connection = new MockCDPConnection([]);
      mockResourceTree(connection);
      const target = createTarget({connection});
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const stackTrace = createStackTrace([
        'USER_ID::userNestedFunction::http://example.com/script.js::40::15',
        'USER_ID::userFunction::http://example.com/script.js::10::2',
        'APP_ID::entry::http://example.com/app.js::25::10',
      ]);
      const stackTraceMessage = errorMessageForStack(
          stackTrace,
          withBuiltinFrames,
      );
      const messageDetails = {
        type: Protocol.Runtime.ConsoleAPICalledEventType.Error,
        stackTrace,
        parameters: [
          {
            type: 'object',
            subtype: 'error',
            className: 'Error',
            description: stackTraceMessage,
          } as Protocol.Runtime.RemoteObject,
        ],
      };
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Error,
          stackTraceMessage,
          messageDetails,
      );
      const {message, linkifier} = createConsoleViewMessageWithStubDeps(rawMessage);

      linkifier.linkifyScriptLocation.callsFake(
          (_target, _scriptId, sourceURL, lineNumber, options) => {
            const link = Components.Linkifier.Linkifier.linkifyURL(sourceURL, {
              lineNumber,
              ...options,
            });
            if (ignoreListFn(sourceURL)) {
              link.classList.add(IGNORE_LIST_LINK);
            }
            return link;
          },
      );
      const originalLinkifyStackTraceFrame = Components.Linkifier.Linkifier.linkifyStackTraceFrame;
      sinon.stub(Components.Linkifier.Linkifier, 'linkifyStackTraceFrame').callsFake((frame, options) => {
        const link = originalLinkifyStackTraceFrame(frame, options);
        if ((frame.url && ignoreListFn(frame.url)) || (frame.uiSourceCode && ignoreListFn(frame.uiSourceCode.url()))) {
          link.classList.add(IGNORE_LIST_LINK);
        }
        return link;
      });
      const element = message.toMessageElement();  // Trigger rendering.

      const wrapperElement = document.createElement('div');
      const shadowElement = UI.UIUtils.createShadowRootWithCoreStyles(
          wrapperElement,
          {cssFile: consoleViewStyles},
      );
      shadowElement.appendChild(element);
      renderElementIntoDOM(wrapperElement);
      await raf();
      assert.isTrue(element.checkVisibility());
      return element;
    }

    const EXPANDED_UNSTRUCTURED = [
      '    at userNestedFunction (/script.js:40:15)\n',
      '    at userFunction (/script.js:10:2)\n',
      '    at entry (/app.js:25:10)',
    ];
    const COLLAPSED_UNSTRUCTURED = [
      '    at userNestedFunction (/script.js:40:15)\n',
      '    at userFunction (/script.js:10:2)\n',
    ];
    const EXPANDED_UNSTRUCTURED_WITH_BUILTIN = [
      '    at userNestedFunction (/script.js:40:15)\n',
      '    at JSON.parse (<anonymous>)\n',
      '    at userFunction (/script.js:10:2)\n',
      '    at JSON.parse (<anonymous>)\n',
      '    at entry (/app.js:25:10)\n',
      '    at JSON.parse (<anonymous>)',
    ];
    const COLLAPSED_UNSTRUCTURED_WITH_BUILTIN = [
      '    at userNestedFunction (/script.js:40:15)\n',
      '    at JSON.parse (<anonymous>)\n',
      '    at userFunction (/script.js:10:2)\n',
      '    at JSON.parse (<anonymous>)\n',
    ];
    const EXPANDED_STRUCTURED = [
      '\nuserNestedFunction @ /script.js:41',
      '\nuserFunction @ /script.js:11',
      '\nentry @ /app.js:26',
    ];
    const COLLAPSED_STRUCTURED = [
      '\nuserNestedFunction @ /script.js:41',
      '\nuserFunction @ /script.js:11',
    ];

    beforeEach(() => {
      void env.universe.debuggerWorkspaceBinding;
    });

    it('shows everything with no links when nothing is ignore listed', async () => {
      const element = await createConsoleMessageWithIgnoreListing(_ => false);
      assertNoLinks(element);
      assert.deepEqual(getCallFrames(element), EXPANDED_UNSTRUCTURED);
      assert.deepEqual(getStructuredCallFrames(element), []);
      await expandStructuredTrace(element);
      assertNoLinks(element);
      assert.deepEqual(getStructuredCallFrames(element), EXPANDED_STRUCTURED);
    });

    it('shows everything with no links when everything is ignore listed', async () => {
      const element = await createConsoleMessageWithIgnoreListing(_ => true);
      assertNoLinks(element);
      assert.deepEqual(getCallFrames(element), EXPANDED_UNSTRUCTURED);
      assert.deepEqual(getStructuredCallFrames(element), []);
      await expandStructuredTrace(element);
      assertNoLinks(element);
      assert.deepEqual(getStructuredCallFrames(element), EXPANDED_STRUCTURED);
    });

    // Regression test for crbug.com/379788109: when all inline Error frames
    // are ignore-listed but the structured stack trace (console.error call
    // stack) has non-ignore-listed frames, the toggle should still appear.
    it('shows expandable list when all inline frames are ignored but structured trace has non-ignored frames',
       async () => {
         const connection = new MockCDPConnection([]);
         mockResourceTree(connection);
         const target = createTarget({connection});
         const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
         const errorStackTrace = createStackTrace([
           'USER_ID::userNestedFunction::http://example.com/script.js::40::15',
           'USER_ID::userFunction::http://example.com/script.js::10::2',
         ]);
         const consoleStackTrace = createStackTrace([
           'USER_ID::userNestedFunction::http://example.com/script.js::40::15',
           'USER_ID::userFunction::http://example.com/script.js::10::2',
           'APP_ID::entry::http://example.com/app.js::25::10',
         ]);
         const stackTraceMessage = errorMessageForStack(errorStackTrace);
         const messageDetails: SDK.ConsoleModel.ConsoleMessageDetails = {
           type: Protocol.Runtime.ConsoleAPICalledEventType.Error,
           stackTrace: consoleStackTrace,
           parameters: [
             {
               type: Protocol.Runtime.RemoteObjectType.Object,
               subtype: Protocol.Runtime.RemoteObjectSubtype.Error,
               className: 'Error',
               description: stackTraceMessage,
             },
           ],
         };
         const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
             runtimeModel,
             Common.Console.FrontendMessageSource.ConsoleAPI,
             Protocol.Log.LogEntryLevel.Error,
             stackTraceMessage,
             messageDetails,
         );
         const {message} = createConsoleViewMessageWithStubDeps(rawMessage);

         // Inline Error frames: ALL ignore-listed (they are all script.js)
         // Structured stack trace: contains app.js which is not ignore-listed, so it has non-ignored frames!
         const originalLinkifyStackTraceFrame = Components.Linkifier.Linkifier.linkifyStackTraceFrame;
         sinon.stub(Components.Linkifier.Linkifier, 'linkifyStackTraceFrame').callsFake((frame, options) => {
           const link = originalLinkifyStackTraceFrame(frame, options);
           if (frame.url?.includes('/script.js') || frame.uiSourceCode?.url().includes('/script.js')) {
             link.classList.add(IGNORE_LIST_LINK);
           }
           return link;
         });
         const element = message.toMessageElement();
         await message.formatErrorStackPromiseForTest();

         const wrapperElement = document.createElement('div');
         const shadowElement = UI.UIUtils.createShadowRootWithCoreStyles(
             wrapperElement,
             {cssFile: consoleViewStyles},
         );
         shadowElement.appendChild(element);
         renderElementIntoDOM(wrapperElement);
         await raf();
         assert.isTrue(element.checkVisibility());

         // All inline frames are ignored, so with the fix they should be hidden
         // and the "Show ignore-listed frames" toggle should be visible.
         assertShowAllLink(element);
         assert.deepEqual(getCallFrames(element), []);

         // Clicking "Show ignore-listed frames" reveals them
         await expandIgnored(element);
         assertShowLessLink(element);
         assert.deepEqual(getCallFrames(element), [
           '    at userNestedFunction (/script.js:40:15)\n',
           '    at userFunction (/script.js:10:2)',
         ]);

         // Collapsing hides them again
         await collapseIgnored(element);
         assertShowAllLink(element);
         assert.deepEqual(getCallFrames(element), []);
       });

    it('shows expandable list when something is ignore listed', async () => {
      const element = await createConsoleMessageWithIgnoreListing(
          url => url.includes('/app.js'),
      );
      assertShowAllLink(element);
      assert.deepEqual(getStructuredCallFrames(element), []);
      assert.deepEqual(getCallFrames(element), COLLAPSED_UNSTRUCTURED);
      await expandIgnored(element);
      assertShowLessLink(element);
      assert.deepEqual(getCallFrames(element), EXPANDED_UNSTRUCTURED);
      await collapseIgnored(element);
      assertShowAllLink(element);

      await expandStructuredTrace(element);

      assertShowAllLink(element);
      assert.deepEqual(getStructuredCallFrames(element), COLLAPSED_STRUCTURED);
      assert.deepEqual(getCallFrames(element), COLLAPSED_UNSTRUCTURED);
      await expandIgnored(element);
      assertShowLessLink(element);
      assert.deepEqual(getCallFrames(element), EXPANDED_UNSTRUCTURED);
      assert.deepEqual(getStructuredCallFrames(element), EXPANDED_STRUCTURED);
      await collapseIgnored(element);
      assertShowAllLink(element);
      assert.deepEqual(getStructuredCallFrames(element), COLLAPSED_STRUCTURED);
      assert.deepEqual(getCallFrames(element), COLLAPSED_UNSTRUCTURED);
    });

    it('shows everything with no links when nothing is ignore listed, including builtin frames', async () => {
      const element = await createConsoleMessageWithIgnoreListing(
          _ => false,
          true,
      );
      assertNoLinks(element);
      assert.deepEqual(
          getCallFrames(element),
          EXPANDED_UNSTRUCTURED_WITH_BUILTIN,
      );
      assert.deepEqual(getStructuredCallFrames(element), []);
      await expandStructuredTrace(element);
      assertNoLinks(element);
      assert.deepEqual(getStructuredCallFrames(element), EXPANDED_STRUCTURED);
    });

    it('shows everything with no links when everything is ignore listed, including builtin frames', async () => {
      const element = await createConsoleMessageWithIgnoreListing(
          _ => true,
          true,
      );
      assertNoLinks(element);
      assert.deepEqual(
          getCallFrames(element),
          EXPANDED_UNSTRUCTURED_WITH_BUILTIN,
      );
      assert.deepEqual(getStructuredCallFrames(element), []);
      await expandStructuredTrace(element);
      assertNoLinks(element);
      assert.deepEqual(getStructuredCallFrames(element), EXPANDED_STRUCTURED);
    });

    it('shows expandable list when something is ignore listed, collapsing builtin frames', async () => {
      const element = await createConsoleMessageWithIgnoreListing(
          url => url.includes('/app.js'),
          true,
      );
      assertShowAllLink(element);
      assert.deepEqual(getStructuredCallFrames(element), []);
      assert.deepEqual(
          getCallFrames(element),
          COLLAPSED_UNSTRUCTURED_WITH_BUILTIN,
      );
      await expandIgnored(element);
      assertShowLessLink(element);
      assert.deepEqual(
          getCallFrames(element),
          EXPANDED_UNSTRUCTURED_WITH_BUILTIN,
      );
      await collapseIgnored(element);
      assertShowAllLink(element);

      await expandStructuredTrace(element);

      assertShowAllLink(element);
      assert.deepEqual(getStructuredCallFrames(element), COLLAPSED_STRUCTURED);
      assert.deepEqual(
          getCallFrames(element),
          COLLAPSED_UNSTRUCTURED_WITH_BUILTIN,
      );
      await expandIgnored(element);
      assertShowLessLink(element);
      assert.deepEqual(
          getCallFrames(element),
          EXPANDED_UNSTRUCTURED_WITH_BUILTIN,
      );
      assert.deepEqual(getStructuredCallFrames(element), EXPANDED_STRUCTURED);
      await collapseIgnored(element);
      assertShowAllLink(element);
      assert.deepEqual(getStructuredCallFrames(element), COLLAPSED_STRUCTURED);
      assert.deepEqual(
          getCallFrames(element),
          COLLAPSED_UNSTRUCTURED_WITH_BUILTIN,
      );
    });

    it('updates message anchor location when ignore listing pattern changes', async () => {
      const connection = new MockCDPConnection([]);
      mockResourceTree(connection);
      const target = createTarget({connection});
      const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
      assert.exists(debuggerModel);

      const linkifier = new Components.Linkifier.Linkifier();
      linkifier.targetAdded(target);

      // Dispatch scriptParsed events for foo.js, boo.js, and main.js.
      dispatchEvent(target, 'Debugger.scriptParsed', {
        scriptId: '1' as Protocol.Runtime.ScriptId,
        url: 'http://example.com/foo.js',
        startLine: 0,
        startColumn: 0,
        endLine: 100,
        endColumn: 0,
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
        hash: '',
        buildId: '',
        executionContextAuxData: {isDefault: true},
      });
      dispatchEvent(target, 'Debugger.scriptParsed', {
        scriptId: '2' as Protocol.Runtime.ScriptId,
        url: 'http://example.com/boo.js',
        startLine: 0,
        startColumn: 0,
        endLine: 100,
        endColumn: 0,
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
        hash: '',
        buildId: '',
        executionContextAuxData: {isDefault: true},
      });
      dispatchEvent(target, 'Debugger.scriptParsed', {
        scriptId: '3' as Protocol.Runtime.ScriptId,
        url: 'http://example.com/main.js',
        startLine: 0,
        startColumn: 0,
        endLine: 100,
        endColumn: 0,
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
        hash: '',
        buildId: '',
        executionContextAuxData: {isDefault: true},
      });

      const stackTrace = createStackTrace([
        '1::foo::http://example.com/foo.js::19::0',
        '2::boo::http://example.com/boo.js::26::0',
        '3::main::http://example.com/main.js::31::0',
      ]);
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          'trace',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Trace,
            stackTrace,
          },
      );

      const requestResolver = sinon.createStubInstance(
          Logs.RequestResolver.RequestResolver,
      );
      const issuesResolver = sinon.createStubInstance(
          IssuesManager.IssueResolver.IssueResolver,
      );
      const message = new Console.ConsoleViewMessage.ConsoleViewMessage(
          rawMessage,
          linkifier,
          requestResolver,
          issuesResolver,
          /* onResize */ () => {},
      );

      const element = message.toMessageElement();
      const debuggerWorkspaceBinding = env.universe.debuggerWorkspaceBinding;
      await debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();

      const anchor = element.querySelector('.console-message-anchor');
      assert.exists(anchor);
      assert.strictEqual(anchor.textContent?.trim(), 'foo.js:20');

      const setting = Common.Settings.Settings.instance().resolve(
                          Workspace.IgnoreListManager.skipStackFramesPatternSettingDescriptor,
                          ) as Common.Settings.RegExpSetting;

      // Ignore-list foo.js: anchor should now point to boo.js:27.
      setting.setAsArray([{pattern: 'foo\\.js', disabled: false}]);
      await debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
      assert.strictEqual(anchor.textContent?.trim(), 'boo.js:27');

      // Ignore-list foo.js and boo.js: anchor should now point to main.js:32.
      setting.setAsArray([{pattern: 'foo\\.js|boo\\.js', disabled: false}]);
      await debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
      assert.strictEqual(anchor.textContent?.trim(), 'main.js:32');

      // Reset ignore list: anchor should point back to foo.js:20.
      setting.setAsArray([]);
      await debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
      assert.strictEqual(anchor.textContent?.trim(), 'foo.js:20');

      linkifier.dispose();
    });
  });

  describe('ConsoleTableMessageView', () => {
    let copyTextStub: sinon.SinonStub;

    beforeEach(() => {
      copyTextStub = sinon.stub(
          Host.InspectorFrontendHost.InspectorFrontendHostInstance,
          'copyText',
      );
    });

    function createConsoleTableMessageView(
        rawMessage: SDK.ConsoleModel.ConsoleMessage,
    ) {
      const linkifier = sinon.createStubInstance(
          Components.Linkifier.Linkifier,
      );
      const requestResolver = sinon.createStubInstance(
          Logs.RequestResolver.RequestResolver,
      );
      const issuesResolver = sinon.createStubInstance(
          IssuesManager.IssueResolver.IssueResolver,
      );
      const message = new Console.ConsoleViewMessage.ConsoleTableMessageView(
          rawMessage,
          linkifier,
          requestResolver,
          issuesResolver,
          /* onResize */ () => {},
      );
      return {message, linkifier};
    }

    function setupMockTableMessageView() {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const preview: Protocol.Runtime.ObjectPreview = {
        type: Protocol.Runtime.ObjectPreviewType.Object,
        overflow: false,
        properties: [
          {
            name: '0',
            type: Protocol.Runtime.PropertyPreviewType.Object,
            valuePreview: {
              type: Protocol.Runtime.ObjectPreviewType.Object,
              overflow: false,
              properties: [
                {
                  name: 'a',
                  type: Protocol.Runtime.PropertyPreviewType.Number,
                  value: '1',
                },
              ],
            },
          },
        ],
      };

      const mockRemoteObject = sinon.createStubInstance(
          SDK.RemoteObject.RemoteObject,
      );
      Object.defineProperty(mockRemoteObject, 'preview', {
        get: () => preview,
        configurable: true,
      });
      Object.defineProperty(mockRemoteObject, 'type', {
        get: () => 'object',
        configurable: true,
      });
      Object.defineProperty(mockRemoteObject, 'subtype', {
        get: () => undefined,
        configurable: true,
      });
      Object.defineProperty(mockRemoteObject, 'description', {
        get: () => 'Object',
        configurable: true,
      });
      Object.defineProperty(mockRemoteObject, 'hasChildren', {
        get: () => false,
        configurable: true,
      });
      mockRemoteObject.customPreview.returns(null);

      const messageDetails = {
        type: Protocol.Runtime.ConsoleAPICalledEventType.Table,
        parameters: [mockRemoteObject],
      };
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          null,
          '',
          messageDetails,
      );
      const {message} = createConsoleTableMessageView(rawMessage);
      return message;
    }

    it('copies table as Markdown on context menu trigger', () => {
      const message = setupMockTableMessageView();

      message.toMessageElement();  // Render
      const dataGrid = message.getDataGridForTest();
      assert.exists(dataGrid);

      const contextMenu = new UI.ContextMenu.ContextMenu(
          new MouseEvent('contextmenu'),
      );
      message.populateTableContextMenuForTest(contextMenu);

      const clipboardSection = contextMenu.clipboardSection();
      const copySubMenu = clipboardSection.items.find(
          item => item.buildDescriptor().label === 'Copy table as',
      );
      assert.exists(copySubMenu);

      const subItems = (copySubMenu as UI.ContextMenu.SubMenu).defaultSection().items;
      const markdownItem = subItems.find(
          item => item.buildDescriptor().label === 'Copy as Markdown',
      );
      assert.exists(markdownItem);

      contextMenu.invokeHandler(markdownItem.id());
      const expectedMarkdown = '| \\(index\\) | a |\n' +
          '| --- | --- |\n' +
          '| 0 | 1 |';
      sinon.assert.calledOnceWithExactly(copyTextStub, expectedMarkdown);
    });

    it('copies table as CSV on context menu trigger', () => {
      const message = setupMockTableMessageView();

      message.toMessageElement();  // Render
      const dataGrid = message.getDataGridForTest();
      assert.exists(dataGrid);

      const contextMenu = new UI.ContextMenu.ContextMenu(
          new MouseEvent('contextmenu'),
      );
      message.populateTableContextMenuForTest(contextMenu);

      const clipboardSection = contextMenu.clipboardSection();
      const copySubMenu = clipboardSection.items.find(
          item => item.buildDescriptor().label === 'Copy table as',
      );
      assert.exists(copySubMenu);

      const subItems = (copySubMenu as UI.ContextMenu.SubMenu).defaultSection().items;
      const csvItem = subItems.find(
          item => item.buildDescriptor().label === 'Copy as CSV',
      );
      assert.exists(csvItem);

      contextMenu.invokeHandler(csvItem.id());
      const expectedCSV = '(index),a\n' +
          '0,1';
      sinon.assert.calledOnceWithExactly(copyTextStub, expectedCSV);
    });

    function setupMockTableMessageViewWithLargeObject(tableType: 'c'|'d') {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);

      const aProperties: Protocol.Runtime.PropertyPreview[] = [];
      const bProperties: Protocol.Runtime.PropertyPreview[] = [];

      for (let i = 0; i < 15; ++i) {
        bProperties.push({
          name: 'a' + i,
          type: Protocol.Runtime.PropertyPreviewType.String,
          value: 'a' + i,
        });
      }
      for (let i = 0; i < 15; ++i) {
        aProperties.push({
          name: 'b' + i,
          type: Protocol.Runtime.PropertyPreviewType.String,
          value: 'b' + i,
        });
        bProperties.push({
          name: 'b' + i,
          type: Protocol.Runtime.PropertyPreviewType.String,
          value: 'b' + i,
        });
      }

      const aPreview: Protocol.Runtime.ObjectPreview = {
        type: Protocol.Runtime.ObjectPreviewType.Object,
        overflow: false,
        properties: aProperties,
      };

      const bPreview: Protocol.Runtime.ObjectPreview = {
        type: Protocol.Runtime.ObjectPreviewType.Object,
        overflow: false,
        properties: bProperties,
      };

      const preview: Protocol.Runtime.ObjectPreview = {
        type: Protocol.Runtime.ObjectPreviewType.Object,
        overflow: false,
        properties: [],
      };

      if (tableType === 'c') {
        preview.properties = [
          {name: '0', type: Protocol.Runtime.PropertyPreviewType.Object, valuePreview: aPreview},
          {name: '1', type: Protocol.Runtime.PropertyPreviewType.Object, valuePreview: bPreview},
          {name: '2', type: Protocol.Runtime.PropertyPreviewType.Object, valuePreview: aPreview},
          {name: '3', type: Protocol.Runtime.PropertyPreviewType.Object, valuePreview: bPreview},
        ];
      } else {
        preview.properties = [
          {name: '0', type: Protocol.Runtime.PropertyPreviewType.Object, valuePreview: bPreview},
          {name: '1', type: Protocol.Runtime.PropertyPreviewType.Object, valuePreview: aPreview},
          {name: '2', type: Protocol.Runtime.PropertyPreviewType.Object, valuePreview: bPreview},
          {name: '3', type: Protocol.Runtime.PropertyPreviewType.Object, valuePreview: aPreview},
        ];
      }

      const mockRemoteObject = sinon.createStubInstance(
          SDK.RemoteObject.RemoteObject,
      );
      Object.defineProperty(mockRemoteObject, 'preview', {
        get: () => preview,
        configurable: true,
      });
      Object.defineProperty(mockRemoteObject, 'type', {
        get: () => 'object',
        configurable: true,
      });
      Object.defineProperty(mockRemoteObject, 'subtype', {
        get: () => undefined,
        configurable: true,
      });
      Object.defineProperty(mockRemoteObject, 'description', {
        get: () => 'Object',
        configurable: true,
      });
      Object.defineProperty(mockRemoteObject, 'hasChildren', {
        get: () => false,
        configurable: true,
      });
      mockRemoteObject.customPreview.returns(null);

      const messageDetails = {
        type: Protocol.Runtime.ConsoleAPICalledEventType.Table,
        parameters: [mockRemoteObject],
      };
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          null,
          '',
          messageDetails,
      );
      const {message} = createConsoleTableMessageView(rawMessage);
      return message;
    }

    it('properly renders tables with more than 20 columns (maxColumnsToRender) for object c', () => {
      const message = setupMockTableMessageViewWithLargeObject('c');

      message.toMessageElement();  // Render
      const dataGrid = message.getDataGridForTest();
      assert.exists(dataGrid);

      const contextMenu = new UI.ContextMenu.ContextMenu(
          new MouseEvent('contextmenu'),
      );
      message.populateTableContextMenuForTest(contextMenu);

      const clipboardSection = contextMenu.clipboardSection();
      const copySubMenu = clipboardSection.items.find(
          item => item.buildDescriptor().label === 'Copy table as',
      );
      assert.exists(copySubMenu);

      const subItems = (copySubMenu as UI.ContextMenu.SubMenu).defaultSection().items;
      const csvItem = subItems.find(
          item => item.buildDescriptor().label === 'Copy as CSV',
      );
      assert.exists(csvItem);

      contextMenu.invokeHandler(csvItem.id());
      const expectedCSV = `(index),b0,b1,b2,b3,b4,b5,b6,b7,b8,b9,b10,b11,b12,b13,b14,a0,a1,a2,a3,a4
0,'b0','b1','b2','b3','b4','b5','b6','b7','b8','b9','b10','b11','b12','b13','b14',,,,,
1,'b0','b1','b2','b3','b4','b5','b6','b7','b8','b9','b10','b11','b12','b13','b14','a0','a1','a2','a3','a4'
2,'b0','b1','b2','b3','b4','b5','b6','b7','b8','b9','b10','b11','b12','b13','b14',,,,,
3,'b0','b1','b2','b3','b4','b5','b6','b7','b8','b9','b10','b11','b12','b13','b14','a0','a1','a2','a3','a4'`;
      sinon.assert.calledOnceWithExactly(copyTextStub, expectedCSV);
    });

    it('properly renders tables with more than 20 columns (maxColumnsToRender) for object d', () => {
      const message = setupMockTableMessageViewWithLargeObject('d');

      message.toMessageElement();  // Render
      const dataGrid = message.getDataGridForTest();
      assert.exists(dataGrid);

      const contextMenu = new UI.ContextMenu.ContextMenu(
          new MouseEvent('contextmenu'),
      );
      message.populateTableContextMenuForTest(contextMenu);

      const clipboardSection = contextMenu.clipboardSection();
      const copySubMenu = clipboardSection.items.find(
          item => item.buildDescriptor().label === 'Copy table as',
      );
      assert.exists(copySubMenu);

      const subItems = (copySubMenu as UI.ContextMenu.SubMenu).defaultSection().items;
      const csvItem = subItems.find(
          item => item.buildDescriptor().label === 'Copy as CSV',
      );
      assert.exists(csvItem);

      contextMenu.invokeHandler(csvItem.id());
      const expectedCSV = `(index),a0,a1,a2,a3,a4,a5,a6,a7,a8,a9,a10,a11,a12,a13,a14,b0,b1,b2,b3,b4
0,'a0','a1','a2','a3','a4','a5','a6','a7','a8','a9','a10','a11','a12','a13','a14','b0','b1','b2','b3','b4'
1,,,,,,,,,,,,,,,,'b0','b1','b2','b3','b4'
2,'a0','a1','a2','a3','a4','a5','a6','a7','a8','a9','a10','a11','a12','a13','a14','b0','b1','b2','b3','b4'
3,,,,,,,,,,,,,,,,'b0','b1','b2','b3','b4'`;
      sinon.assert.calledOnceWithExactly(copyTextStub, expectedCSV);
    });

    it('does not corrupt widget counters or throw on repeated updateMessageElement calls', async () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          'table',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Table,
            parameters: [{
              type: Protocol.Runtime.RemoteObjectType.Object,
              subtype: Protocol.Runtime.RemoteObjectSubtype.Array,
              objectId: 'table-id' as Protocol.Runtime.RemoteObjectId,
              description: 'Array(1)',
              preview: {
                type: Protocol.Runtime.ObjectPreviewType.Object,
                subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
                description: 'Array(1)',
                overflow: false,
                properties: [{
                  name: '0',
                  type: Protocol.Runtime.PropertyPreviewType.Object,
                  value: 'Object',
                  valuePreview: {
                    type: Protocol.Runtime.ObjectPreviewType.Object,
                    overflow: false,
                    properties: [{name: 'x', type: Protocol.Runtime.PropertyPreviewType.Accessor}],
                  },
                }],
              },
            }],
          },
      );
      const {message} = createConsoleTableMessageView(rawMessage);
      const parentWidget = new UI.Widget.Widget();
      renderElementIntoDOM(parentWidget);
      const childWidget = new UI.Widget.Widget();
      childWidget.show(parentWidget.element);
      const nestedWidget = new UI.Widget.Widget();
      nestedWidget.show(childWidget.element);

      const messageEl = message.toMessageElement();
      parentWidget.element.appendChild(messageEl);
      await UI.Widget.Widget.allUpdatesComplete;
      message.updateMessageElement();
      await UI.Widget.Widget.allUpdatesComplete;
      message.updateMessageElement();
      await UI.Widget.Widget.allUpdatesComplete;
      childWidget.detach();
      parentWidget.element.removeChildren();
    });
  });

  describe('console.dir', () => {
    it('does not make boolean primitives expandable', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const messageDetails = {
        type: Protocol.Runtime.ConsoleAPICalledEventType.Dir,
        parameters: [{type: Protocol.Runtime.RemoteObjectType.Boolean, value: true} as Protocol.Runtime.RemoteObject],
      };
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI, /* level */ null, '', messageDetails);
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const messageElement = message.toMessageElement();

      assert.isNull(messageElement.querySelector('.console-view-object-properties-section'));
    });

    it('makes boolean object wrappers expandable', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const messageDetails = {
        type: Protocol.Runtime.ConsoleAPICalledEventType.Dir,
        parameters: [{
          type: Protocol.Runtime.RemoteObjectType.Object,
          objectId: '1' as Protocol.Runtime.RemoteObjectId,
          description: 'Boolean',
        } as Protocol.Runtime.RemoteObject],
      };
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI, /* level */ null, '', messageDetails);
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const messageElement = message.toMessageElement();

      assert.isNotNull(messageElement.querySelector('.console-view-object-properties-section'));
    });

    it('does not make string primitives expandable', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const messageDetails = {
        type: Protocol.Runtime.ConsoleAPICalledEventType.Dir,
        parameters: [{type: Protocol.Runtime.RemoteObjectType.String, value: 'foo'} as Protocol.Runtime.RemoteObject],
      };
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI, /* level */ null, '', messageDetails);
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const messageElement = message.toMessageElement();

      assert.isNull(messageElement.querySelector('.console-view-object-properties-section'));
    });

    it('makes string object wrappers expandable', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const messageDetails = {
        type: Protocol.Runtime.ConsoleAPICalledEventType.Dir,
        parameters: [{
          type: Protocol.Runtime.RemoteObjectType.Object,
          objectId: '2' as Protocol.Runtime.RemoteObjectId,
          description: 'String',
        } as Protocol.Runtime.RemoteObject],
      };
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI, /* level */ null, '', messageDetails);
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const messageElement = message.toMessageElement();

      assert.isNotNull(messageElement.querySelector('.console-view-object-properties-section'));
    });

    it('formats named and anonymous functions via formatObjectAsFunction', async () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
      assert.exists(runtimeModel);
      assert.exists(debuggerModel);
      const detailsStub = sinon.stub(debuggerModel, 'functionDetailsPromise');
      detailsStub.onFirstCall().resolves({functionName: 'simple', location: null});
      detailsStub.onSecondCall().resolves({functionName: '', location: null});

      const container = document.createElement('div');
      renderElementIntoDOM(container);
      const renderDirFunction = async(objectId: string, description: string): Promise<string> => {
        const messageDetails = {
          type: Protocol.Runtime.ConsoleAPICalledEventType.Dir,
          parameters: [{
            type: Protocol.Runtime.RemoteObjectType.Function,
            objectId: objectId as Protocol.Runtime.RemoteObjectId,
            description,
          }],
        };
        const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
            runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI, /* level */ null, '', messageDetails);
        const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
        container.appendChild(message.toMessageElement());
        await UI.Widget.Widget.allUpdatesComplete;
        await raf();
        return message.toMessageTextString();
      };

      assert.strictEqual(await renderDirFunction('fn-simple', 'function simple() {}'), 'ƒ simple()');
      assert.strictEqual(await renderDirFunction('fn-anon', 'function(){}'), 'ƒ ()');
      sinon.assert.calledTwice(detailsStub);
    });
  });

  describe('opening links in a new tab', () => {
    const url = Platform.DevToolsPath.urlString`https://www.example.com/path`;
    const frameId = 'FRAME_ID' as Protocol.Page.FrameId;
    const executionContextId = 1 as Protocol.Runtime.ExecutionContextId;

    function openInNewTabFromElement(element: Element,
                                     selector = '.error-message-text .devtools-link'): sinon.SinonStub {
      const link = element.querySelector(selector);
      assert.exists(link);
      const info = Components.Linkifier.Linkifier.linkInfo(link);
      assert.exists(info);
      const action =
          Components.Linkifier.Linkifier.linkActions(info).find(action => action.jslogContext === 'open-in-new-tab');
      assert.exists(action);
      const stub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'openInNewTab');
      void action.handler();
      return stub;
    }

    function openInNewTabFromMessage(message: Console.ConsoleViewMessage.ConsoleViewMessage): sinon.SinonStub {
      return openInNewTabFromElement(message.toMessageElement(), '.devtools-link');
    }

    async function renderLoggedErrorMessage():
        Promise<{element: HTMLElement, runtimeModel: SDK.RuntimeModel.RuntimeModel}> {
      const connection = new MockCDPConnection([]);
      mockResourceTree(connection);
      const target = createTarget({connection});
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      void env.universe.debuggerWorkspaceBinding;
      createExecutionContext(runtimeModel);

      const errorText = `Error: see ${url}\n    at fn (http://example.com/a.js:1:1)`;
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI, Protocol.Log.LogEntryLevel.Error, errorText, {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Error,
            executionContextId,
            parameters: [
              {
                type: Protocol.Runtime.RemoteObjectType.Object,
                subtype: Protocol.Runtime.RemoteObjectSubtype.Error,
                className: 'Error',
                description: errorText,
              },
            ],
          });
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const element = message.toMessageElement();
      renderElementIntoDOM(element);
      await message.formatErrorStackPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      return {element, runtimeModel};
    }

    function createExecutionContext(runtimeModel: SDK.RuntimeModel.RuntimeModel): void {
      runtimeModel.executionContextCreated({
        id: executionContextId,
        origin: 'https://www.example.com',
        name: '',
        uniqueId: 'UNIQUE_ID',
        auxData: {frameId, isDefault: true, type: 'default'},
      });
    }

    function createRawMessage(runtimeModel: SDK.RuntimeModel.RuntimeModel): SDK.ConsoleModel.ConsoleMessage {
      return new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI, /* level */ null, `see ${url}`,
          {type: Protocol.Runtime.ConsoleAPICalledEventType.Log, executionContextId});
    }

    it('attributes the navigation to the frame of the message', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      createExecutionContext(runtimeModel);
      const {message} = createConsoleViewMessageWithStubDeps(createRawMessage(runtimeModel));

      sinon.assert.calledOnceWithExactly(openInNewTabFromMessage(message), url, frameId);
    });

    it('does not attribute the navigation to anything if the execution context of the message is gone', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const {message} = createConsoleViewMessageWithStubDeps(createRawMessage(runtimeModel));

      sinon.assert.calledOnceWithExactly(openInNewTabFromMessage(message), url, undefined);
    });

    it('does not attribute the navigation to anything if the execution context is destroyed after the message was rendered',
       () => {
         const target = createTarget();
         const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
         assert.exists(runtimeModel);
         createExecutionContext(runtimeModel);
         const {message} = createConsoleViewMessageWithStubDeps(createRawMessage(runtimeModel));
         message.toMessageElement();
         // E.g. the frame navigates to another document; the message is kept with "Preserve log".
         runtimeModel.executionContextDestroyed(executionContextId);

         sinon.assert.calledOnceWithExactly(openInNewTabFromMessage(message), url, undefined);
       });

    it('does not attribute the navigation to anything if the target of the message is disposed after the message was rendered',
       () => {
         const target = createTarget();
         const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
         assert.exists(runtimeModel);
         createExecutionContext(runtimeModel);
         const {message} = createConsoleViewMessageWithStubDeps(createRawMessage(runtimeModel));
         message.toMessageElement();
         // E.g. the iframe that the message came from navigates into another process: its target is detached
         // without its execution contexts being destroyed, and the message is kept as it is not from the main frame.
         target.dispose('target terminated');

         sinon.assert.calledOnceWithExactly(openInNewTabFromMessage(message), url, undefined);
       });

    it('renders URLs with privileged schemes logged by the page as inert text', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const privilegedUrls = [
        Platform.DevToolsPath.urlString`chrome://settings`,
        Platform.DevToolsPath.urlString`chrome-error://chromewebdata/`,
        Platform.DevToolsPath.urlString`chrome-search://local-ntp/local-ntp.html`,
        Platform.DevToolsPath.urlString`chrome-untrusted://new-tab-page/foo`,
      ];
      for (const privilegedUrl of privilegedUrls) {
        const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
            runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI, /* level */ null, `see ${privilegedUrl}`,
            {type: Protocol.Runtime.ConsoleAPICalledEventType.Log, executionContextId});
        const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
        const messageElement = message.toMessageElement();

        assert.isNull(messageElement.querySelector('.devtools-link'), privilegedUrl);
        assert.include(messageElement.deepTextContent(), privilegedUrl);
      }
    });

    it('attributes opening a URL in a logged Error message to the frame of the message', async () => {
      const {element} = await renderLoggedErrorMessage();

      sinon.assert.calledOnceWithExactly(openInNewTabFromElement(element), url, frameId);
    });

    it('does not attribute a URL in a logged Error if the execution context is destroyed after rendering', async () => {
      const {element, runtimeModel} = await renderLoggedErrorMessage();

      runtimeModel.executionContextDestroyed(executionContextId);

      sinon.assert.calledOnceWithExactly(openInNewTabFromElement(element), url, undefined);
    });
  });

  describe('ConsoleErrorParam', () => {
    it('tracks initiatorId updates and avoids redundant updates when unchanged', async () => {
      const view = createViewFunctionStub(Console.ConsoleViewMessage.ConsoleErrorParam);
      const widget = new Console.ConsoleViewMessage.ConsoleErrorParam(undefined, view);
      renderElementIntoDOM(widget);

      const initiator1 = () => 'FRAME_1' as Protocol.Page.FrameId;
      widget.initiatorId = initiator1;
      const firstInput = await view.nextInput;
      assert.strictEqual(widget.initiatorId, initiator1);
      assert.strictEqual(firstInput.initiatorId, initiator1);
      sinon.assert.calledOnce(view);

      widget.initiatorId = initiator1;
      await UI.Widget.Widget.allUpdatesComplete;
      sinon.assert.calledOnce(view);

      const initiator2 = () => 'FRAME_2' as Protocol.Page.FrameId;
      widget.initiatorId = initiator2;
      const secondInput = await view.nextInput;
      assert.strictEqual(widget.initiatorId, initiator2);
      assert.strictEqual(secondInput.initiatorId, initiator2);
      sinon.assert.calledTwice(view);
    });
  });

  describe('ConsoleCommand', () => {
    it('substitutes control characters with replacement characters', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          'var\u001d i = 0;',
          {
            type: SDK.ConsoleModel.FrontendMessageType.Command,
          },
      );
      const linkifier = sinon.createStubInstance(Components.Linkifier.Linkifier);
      const requestResolver = sinon.createStubInstance(Logs.RequestResolver.RequestResolver);
      const issuesResolver = sinon.createStubInstance(IssuesManager.IssueResolver.IssueResolver);
      const commandMessage = new Console.ConsoleViewMessage.ConsoleCommand(
          rawMessage,
          linkifier,
          requestResolver,
          issuesResolver,
          /* onResize */ () => {},
      );
      const messageElement = commandMessage.toMessageElement();
      const formattedCommand = messageElement.querySelector('.source-code');
      assert.exists(formattedCommand);
      assert.strictEqual(formattedCommand.textContent, 'var\uFFFD i = 0;');
    });

    it('renders and removes the timestamp when the setting changes', () => {
      const timestampsSetting = Common.Settings.Settings.instance().resolve(
          Settings.ConsoleSettings.consoleTimestampsEnabledSettingDescriptor);
      timestampsSetting.set(true);
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI, Protocol.Log.LogEntryLevel.Info, '1 + 1',
          {type: SDK.ConsoleModel.FrontendMessageType.Command, timestamp: 0});
      const commandMessage = new Console.ConsoleViewMessage.ConsoleCommand(
          rawMessage, sinon.createStubInstance(Components.Linkifier.Linkifier),
          sinon.createStubInstance(Logs.RequestResolver.RequestResolver),
          sinon.createStubInstance(IssuesManager.IssueResolver.IssueResolver), /* onResize */ () => {});
      const contentElement = commandMessage.contentElement();

      const timestamp = contentElement.querySelector('.console-timestamp');
      assert.exists(timestamp);
      assert.strictEqual(timestamp.nextElementSibling, contentElement.querySelector('.command-result-icon'));

      timestampsSetting.set(false);
      commandMessage.updateTimestamp();

      assert.notExists(contentElement.querySelector('.console-timestamp'));
    });

    it('highlights command tokens asynchronously, re-applies active search, and keeps element-to-message mapping',
       async () => {
         const target = createTarget();
         const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
         const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
             runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI, Protocol.Log.LogEntryLevel.Info,
             'const x = 1;', {type: SDK.ConsoleModel.FrontendMessageType.Command});
         const commandMessage = new Console.ConsoleViewMessage.ConsoleCommand(
             rawMessage, sinon.createStubInstance(Components.Linkifier.Linkifier),
             sinon.createStubInstance(Logs.RequestResolver.RequestResolver),
             sinon.createStubInstance(IssuesManager.IssueResolver.IssueResolver), /* onResize */ () => {});

         const contentElement = commandMessage.contentElement();
         const formattedCommand = contentElement.querySelector('.source-code');
         assert.exists(formattedCommand);
         commandMessage.setSearchRegex(/const/gi);
         assert.strictEqual(commandMessage.searchCount(), 1);

         for (let i = 0; i < 50 && !formattedCommand.querySelector('span.token-keyword'); ++i) {
           await raf();
         }

         assert.exists(formattedCommand.querySelector('span.token-keyword'));
         assert.strictEqual(formattedCommand.textContent, 'const x = 1;');
         assert.strictEqual(commandMessage.searchCount(), 1);
         assert.exists(formattedCommand.querySelector('.highlighted-search-result'));
         assert.strictEqual(Console.ConsoleViewMessage.getMessageForElement(contentElement), commandMessage);
       });
  });

  describe('ConsoleGroupViewMessage', () => {
    it('keeps the group content unfocusable after re-rendering', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI, Protocol.Log.LogEntryLevel.Info, 'group',
          {type: Protocol.Runtime.ConsoleAPICalledEventType.StartGroup});
      const groupMessage = new Console.ConsoleViewMessage.ConsoleGroupViewMessage(
          rawMessage, sinon.createStubInstance(Components.Linkifier.Linkifier),
          sinon.createStubInstance(Logs.RequestResolver.RequestResolver),
          sinon.createStubInstance(IssuesManager.IssueResolver.IssueResolver), /* onToggle */ () => {},
          /* onResize */ () => {});
      groupMessage.toMessageElement();
      assert.strictEqual(groupMessage.contentElement().tabIndex, -1);

      groupMessage.updateTimestamp();

      assert.strictEqual(groupMessage.contentElement().tabIndex, -1);
    });
  });

  describe('ES2025 format', () => {
    let target: SDK.Target.Target;
    let runtimeModel: SDK.RuntimeModel.RuntimeModel;

    beforeEach(() => {
      target = createTarget();
      runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel)!;
    });

    it('formats Promise correctly', async () => {
      const promisePreview: Protocol.Runtime.ObjectPreview = {
        type: Protocol.Runtime.ObjectPreviewType.Object,
        subtype: Protocol.Runtime.ObjectPreviewSubtype.Promise,
        description: 'Promise',
        overflow: false,
        properties: [
          {name: '[[PromiseState]]', type: Protocol.Runtime.PropertyPreviewType.String, value: 'rejected'},
          {name: '[[PromiseResult]]', type: Protocol.Runtime.PropertyPreviewType.Number, value: '-0'},
        ],
      };

      const remoteObject = new SDK.RemoteObject.RemoteObjectImpl(
          runtimeModel,
          'mock-id' as Protocol.Runtime.RemoteObjectId,
          'object',
          'promise',
          undefined,
          undefined,
          'Promise',
          promisePreview,
      );

      const rawMessage =
          new SDK.ConsoleModel.ConsoleMessage(runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI,
                                              Protocol.Log.LogEntryLevel.Info, '', {parameters: [remoteObject]});
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const messageElement = message.toMessageElement();
      renderElementIntoDOM(messageElement);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const tree = messageElement.querySelector('devtools-tree');
      assert.exists(tree?.shadowRoot);
      assert.include(tree.shadowRoot.textContent || '', 'Promise {<rejected>: -0}');
    });

    it('formats Symbol correctly', () => {
      const remoteObject = new SDK.RemoteObject.RemoteObjectImpl(
          runtimeModel,
          undefined,
          'symbol',
          undefined,
          undefined,
          undefined,
          'Symbol(a)',
      );

      const rawMessage =
          new SDK.ConsoleModel.ConsoleMessage(runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI,
                                              Protocol.Log.LogEntryLevel.Info, '', {parameters: [remoteObject]});
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const messageElement = message.toMessageElement();

      assert.strictEqual(messageElement.textContent, 'Symbol(a)');
    });

    it('formats Map correctly', async () => {
      const mapPreview: Protocol.Runtime.ObjectPreview = {
        type: Protocol.Runtime.ObjectPreviewType.Object,
        subtype: Protocol.Runtime.ObjectPreviewSubtype.Map,
        description: 'Map(1)',
        overflow: false,
        properties: [],
        entries: [{
          key: {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            description: 'Object',
            overflow: false,
            properties: [],
          },
          value: {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            description: 'Object',
            overflow: false,
            properties: [],
          },
        }],
      };

      const remoteObject = new SDK.RemoteObject.RemoteObjectImpl(
          runtimeModel,
          'mock-id' as Protocol.Runtime.RemoteObjectId,
          'object',
          'map',
          undefined,
          undefined,
          'Map(1)',
          mapPreview,
      );

      const rawMessage =
          new SDK.ConsoleModel.ConsoleMessage(runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI,
                                              Protocol.Log.LogEntryLevel.Info, '', {parameters: [remoteObject]});
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const messageElement = message.toMessageElement();
      renderElementIntoDOM(messageElement);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const tree = messageElement.querySelector('devtools-tree');
      assert.exists(tree?.shadowRoot);
      assert.include(tree.shadowRoot.textContent || '', 'Map(1) {{…} => {…}}');
    });

    it('formats Set correctly', async () => {
      const setPreview: Protocol.Runtime.ObjectPreview = {
        type: Protocol.Runtime.ObjectPreviewType.Object,
        subtype: Protocol.Runtime.ObjectPreviewSubtype.Set,
        description: 'Set(1)',
        overflow: false,
        properties: [],
        entries: [{
          value: {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            description: 'Object',
            overflow: false,
            properties: [],
          },
        }],
      };

      const remoteObject = new SDK.RemoteObject.RemoteObjectImpl(
          runtimeModel,
          'mock-id' as Protocol.Runtime.RemoteObjectId,
          'object',
          'set',
          undefined,
          undefined,
          'Set(1)',
          setPreview,
      );

      const rawMessage =
          new SDK.ConsoleModel.ConsoleMessage(runtimeModel, Common.Console.FrontendMessageSource.ConsoleAPI,
                                              Protocol.Log.LogEntryLevel.Info, '', {parameters: [remoteObject]});
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const messageElement = message.toMessageElement();
      renderElementIntoDOM(messageElement);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const tree = messageElement.querySelector('devtools-tree');
      assert.exists(tree?.shadowRoot);
      assert.include(tree.shadowRoot.textContent || '', 'Set(1) {{…}}');
    });
  });

  describe('ConsoleMessageFormat', () => {
    let target: SDK.Target.Target;
    let runtimeModel: SDK.RuntimeModel.RuntimeModel;

    beforeEach(() => {
      target = createTarget();
      runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel)!;
    });

    const createMessageElement = async (formatString: string, parameters: SDK.RemoteObject.RemoteObject[]) => {
      const formatStringObj = SDK.RemoteObject.RemoteObject.fromLocalObject(formatString);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          formatString,
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [formatStringObj, ...parameters],
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const element = message.toMessageElement();
      renderElementIntoDOM(element);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      return element;
    };

    it('formats numbers correctly', async () => {
      const element = await createMessageElement(
          'Message format number %i, %d and %f',
          [
            SDK.RemoteObject.RemoteObject.fromLocalObject(1),
            SDK.RemoteObject.RemoteObject.fromLocalObject(2),
            SDK.RemoteObject.RemoteObject.fromLocalObject(3.5),
          ],
      );
      assert.strictEqual(element.deepTextContent(), 'Message format number 1, 2 and 3.5');
    });

    it('renders pure inline string tokens without wrapper elements', async () => {
      const element = await createMessageElement('hello', [SDK.RemoteObject.RemoteObject.fromLocalObject('world')]);
      const messageText = element.querySelector('.console-message-text');
      assert.exists(messageText);
      assert.strictEqual(messageText.childElementCount, 0);
      assert.strictEqual(messageText.textContent, 'hello world');
    });

    it('linkifies URLs in formatted strings and makes them keyboard-selectable', async () => {
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          'Visit %s now',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [
              SDK.RemoteObject.RemoteObject.fromLocalObject('Visit %s now'),
              SDK.RemoteObject.RemoteObject.fromLocalObject('https://example.com/page.js:10:5'),
            ],
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const element = message.toMessageElement();
      renderElementIntoDOM(element);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const link = element.querySelector<HTMLElement>('.console-message-text .devtools-link');
      assert.exists(link);
      assert.strictEqual(link.tabIndex, -1);
      assert.isTrue(message.maybeHandleOnKeyDown(new KeyboardEvent('keydown', {key: 'ArrowDown'})));
      assert.isTrue(link.hasFocus());
    });

    it('formats strings correctly', async () => {
      const element = await createMessageElement(
          'Message %s for %s',
          [
            SDK.RemoteObject.RemoteObject.fromLocalObject('format'),
            SDK.RemoteObject.RemoteObject.fromLocalObject('string'),
          ],
      );
      assert.strictEqual(element.deepTextContent(), 'Message format for string');
    });

    it('formats objects optimally (%o)', async () => {
      const obj = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        className: 'Object',
        description: 'Object',
        objectId: '1' as Protocol.Runtime.RemoteObjectId,
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          description: 'Object',
          overflow: false,
          properties: [
            {name: 'foo', type: Protocol.Runtime.PropertyPreviewType.String, value: 'bar'},
          ],
        },
      });
      const element = await createMessageElement('Object %o', [obj]);
      assert.include(element.deepTextContent(), 'Object');
      assert.include(element.deepTextContent(), 'foo');
      assert.include(element.deepTextContent(), 'bar');
    });

    it('formats arrays optimally (%o)', async () => {
      const arr = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        subtype: Protocol.Runtime.RemoteObjectSubtype.Array,
        className: 'Array',
        description: 'Array(2)',
        objectId: '1' as Protocol.Runtime.RemoteObjectId,
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
          description: 'Array(2)',
          overflow: false,
          properties: [
            {name: '0', type: Protocol.Runtime.PropertyPreviewType.String, value: 'foo'},
            {name: '1', type: Protocol.Runtime.PropertyPreviewType.String, value: 'bar'},
          ],
        },
      });
      const element = await createMessageElement('Array %o', [arr]);
      assert.include(element.deepTextContent(), 'Array');
      assert.include(element.deepTextContent(), 'foo');
      assert.include(element.deepTextContent(), 'bar');
    });

    it('formats objects generically (%O)', async () => {
      const obj = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        className: 'Object',
        description: 'Object',
        objectId: '1' as Protocol.Runtime.RemoteObjectId,
      });
      const element = await createMessageElement('Object as object: %O', [obj]);
      assert.strictEqual(element.deepTextContent(), 'Object as object: Object');
    });

    it('formats arrays generically (%O)', async () => {
      const arr = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        subtype: Protocol.Runtime.RemoteObjectSubtype.Array,
        className: 'Array',
        description: 'Array(2)',
        objectId: '1' as Protocol.Runtime.RemoteObjectId,
      });
      const element = await createMessageElement('Array as object: %O', [arr]);
      assert.strictEqual(element.deepTextContent(), 'Array as object: Array(2)');
    });

    it('formats floating points as integers (%d %i)', async () => {
      const element = await createMessageElement(
          'Floating as integers: %d %i',
          [
            SDK.RemoteObject.RemoteObject.fromLocalObject(42.5),
            SDK.RemoteObject.RemoteObject.fromLocalObject(42.5),
          ],
      );
      assert.strictEqual(element.deepTextContent(), 'Floating as integers: 42 42');
    });

    it('formats floating points as is (%f)', async () => {
      const element = await createMessageElement(
          'Floating as is: %f',
          [
            SDK.RemoteObject.RemoteObject.fromLocalObject(42.5),
          ],
      );
      assert.strictEqual(element.deepTextContent(), 'Floating as is: 42.5');
    });

    it('formats non-numbers as numbers (%d %i %f)', async () => {
      const doc = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        subtype: Protocol.Runtime.RemoteObjectSubtype.Node,
        className: 'HTMLDocument',
        description: 'document',
      });
      const element = await createMessageElement(
          'Non-numbers as numbers: %d %i %f',
          [
            doc,
            SDK.RemoteObject.RemoteObject.fromLocalObject(null),
            SDK.RemoteObject.RemoteObject.fromLocalObject('document'),
          ],
      );
      assert.strictEqual(element.deepTextContent(), 'Non-numbers as numbers: NaN NaN NaN');
    });

    it('formats string as is (%s)', async () => {
      const element = await createMessageElement(
          'String as is: %s',
          [
            SDK.RemoteObject.RemoteObject.fromLocalObject('string'),
          ],
      );
      assert.strictEqual(element.deepTextContent(), 'String as is: string');
    });

    it('formats object as string (%s)', async () => {
      const doc = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        subtype: Protocol.Runtime.RemoteObjectSubtype.Node,
        className: 'HTMLDocument',
        description: '[object HTMLDocument]',
      });
      const element = await createMessageElement(
          'Object as string: %s',
          [doc],
      );
      assert.strictEqual(element.deepTextContent(), 'Object as string: [object HTMLDocument]');
    });

    it('resolves light-magenta ANSI colors in light theme', async () => {
      const formatString = '\x1b[95m\x1b[105mlight magenta\x1b[0m';
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          formatString,
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [SDK.RemoteObject.RemoteObject.fromLocalObject(formatString)],
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const element = message.toMessageElement();

      const wrapperElement = document.createElement('div');
      const shadowElement = UI.UIUtils.createShadowRootWithCoreStyles(
          wrapperElement,
          {cssFile: consoleViewStyles},
      );
      shadowElement.appendChild(element);
      renderElementIntoDOM(wrapperElement);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const coloredSpan = element.querySelector<HTMLElement>('span[style*="var(--console-color-lightmagenta)"]');
      assert.exists(coloredSpan);
      const computedStyle = window.getComputedStyle(coloredSpan);
      assert.strictEqual(computedStyle.color, 'rgb(255, 85, 255)');
      assert.strictEqual(computedStyle.backgroundColor, 'rgb(255, 85, 255)');
    });

    it('renders customPreview widget directly inside .console-message-text', async () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const rawCustomParam: Protocol.Runtime.RemoteObject = {
        type: Protocol.Runtime.RemoteObjectType.Object,
        objectId: 'custom-1' as Protocol.Runtime.RemoteObjectId,
        customPreview: {
          header: JSON.stringify(['span', {}, 'Custom header']),
          bodyGetterId: 'body-1' as Protocol.Runtime.RemoteObjectId,
        },
      };
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [rawCustomParam],
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const host = new UI.Widget.Widget();
      host.markAsRoot();
      renderElementIntoDOM(host);
      host.contentElement.appendChild(message.toMessageElement());
      const firstInText = message.contentElement().querySelector('.console-message-text *');
      assert.exists(firstInText);
      await UI.Widget.Widget.get(firstInText)?.updateComplete;
      assert.include(firstInText.deepTextContent(), 'Custom header');
    });

    it('navigates multiple object parameters in document order on ArrowDown', async () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel)!;
      const objA = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        className: 'Object',
        description: 'ObjectA',
        objectId: 'obj-a' as Protocol.Runtime.RemoteObjectId,
      });
      const objB = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        className: 'Object',
        description: 'ObjectB',
        objectId: 'obj-b' as Protocol.Runtime.RemoteObjectId,
      });
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [objA, objB],
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const host = new UI.Widget.Widget();
      host.markAsRoot();
      renderElementIntoDOM(host);
      const wrapper = message.toMessageElement();
      host.contentElement.appendChild(wrapper);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const sections = [...wrapper.querySelectorAll<HTMLElement>('.console-view-object-properties-section')];
      assert.lengthOf(sections, 2);

      wrapper.focus();
      assert.isTrue(message.maybeHandleOnKeyDown(new KeyboardEvent('keydown', {key: 'ArrowDown'})));
      assert.isTrue(sections[0].hasFocus());

      assert.isTrue(message.maybeHandleOnKeyDown(new KeyboardEvent('keydown', {key: 'ArrowDown'})));
      assert.isTrue(sections[1].hasFocus());
      host.detach();
    });

    it('navigates past a TrustedType object parameter containing a URL on ArrowDown', async () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel)!;
      const trustedObj = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        subtype: Protocol.Runtime.RemoteObjectSubtype.Trustedtype,
        className: 'TrustedScriptURL',
        description: 'https://example.com/script.js',
        objectId: 'trusted-1' as Protocol.Runtime.RemoteObjectId,
      });
      const objB = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        className: 'Object',
        description: 'ObjectB',
        objectId: 'obj-b' as Protocol.Runtime.RemoteObjectId,
      });
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [trustedObj, objB],
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const host = new UI.Widget.Widget();
      host.markAsRoot();
      renderElementIntoDOM(host);
      const wrapper = message.toMessageElement();
      host.contentElement.appendChild(wrapper);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const sections = [...wrapper.querySelectorAll<HTMLElement>('.console-view-object-properties-section')];
      assert.lengthOf(sections, 2);

      wrapper.focus();
      assert.isTrue(message.maybeHandleOnKeyDown(new KeyboardEvent('keydown', {key: 'ArrowDown'})));
      assert.isTrue(sections[0].hasFocus());

      assert.isTrue(message.maybeHandleOnKeyDown(new KeyboardEvent('keydown', {key: 'ArrowDown'})));
      assert.isTrue(
          sections[1].hasFocus(),
          'ArrowDown should move focus past the TrustedType parameter to the next object',
      );
      host.detach();
    });

    it('shows object context menu on right-click for non-expandable objects', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel)!;
      const emptyObj = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        className: 'Object',
        description: '{}',
      });
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [emptyObj],
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const wrapper = message.toMessageElement();
      renderElementIntoDOM(wrapper);
      const showStub = sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();

      const objSpan = wrapper.querySelector('.console-object');
      assert.exists(objSpan);
      objSpan.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true}));

      sinon.assert.calledOnce(showStub);
    });

    it('renders pure-inline formatted console message text without wrapper elements', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);

      const substRawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '--%s--',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [
              SDK.RemoteObject.RemoteObject.fromLocalObject('--%s--'),
              SDK.RemoteObject.RemoteObject.fromLocalObject('text'),
            ],
          },
      );
      const substElement = createConsoleViewMessageWithStubDeps(substRawMessage).message.toMessageElement();
      const substTextEl = substElement.querySelector('.console-message-text');
      assert.isNotNull(substTextEl);
      assert.strictEqual(stripLitHtmlCommentNodes(substTextEl.innerHTML), '--text--');
    });

    it('renders sanitized %c style substitutions without wrapper elements', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);

      const sanitizedStyleRawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          'PRE%cBG',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [
              SDK.RemoteObject.RemoteObject.fromLocalObject('PRE%cBG'),
              SDK.RemoteObject.RemoteObject.fromLocalObject('background-image: url(http://localhost/image.png)'),
            ],
          },
      );
      const sanitizedElement =
          createConsoleViewMessageWithStubDeps(sanitizedStyleRawMessage).message.toMessageElement();
      const sanitizedTextEl = sanitizedElement.querySelector('.console-message-text');
      assert.isNotNull(sanitizedTextEl);
      assert.strictEqual(stripLitHtmlCommentNodes(sanitizedTextEl.innerHTML), 'PREBG');
    });

    it('renders allowed %c styles, !important priorities, and multiline <br> splits', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);

      const styledRawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '%cfirst\nsecond',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [
              SDK.RemoteObject.RemoteObject.fromLocalObject('%cfirst\nsecond'),
              SDK.RemoteObject.RemoteObject.fromLocalObject('color: red !important; font-weight: bold'),
            ],
          },
      );
      const styledElement = createConsoleViewMessageWithStubDeps(styledRawMessage).message.toMessageElement();
      const styledTextEl = styledElement.querySelector('.console-message-text');
      assert.isNotNull(styledTextEl);
      const spans = styledTextEl.querySelectorAll<HTMLSpanElement>(':scope > span');
      assert.lengthOf(spans, 2);
      assert.lengthOf(styledTextEl.querySelectorAll(':scope > br'), 1);
      for (const [index, expectedText] of ['first', 'second'].entries()) {
        const span = spans[index];
        assert.strictEqual(span.textContent, expectedText);
        assert.strictEqual(span.style.getPropertyValue('color'), 'red');
        assert.strictEqual(span.style.getPropertyPriority('color'), 'important');
        assert.strictEqual(span.style.getPropertyValue('font-weight'), 'bold');
        assert.strictEqual(span.style.getPropertyValue('contain'), 'paint');
        assert.strictEqual(span.style.getPropertyValue('display'), 'inline-block');
      }
    });

    interface StyledChildSnapshot {
      tagName: string;
      text: string;
      style: string;
    }

    const collectStyledChildren = (element: HTMLElement): StyledChildSnapshot[] => {
      const textEl = element.querySelector('.console-message-text');
      assert.exists(textEl);
      return [...textEl.querySelectorAll('*')].map(child => ({
                                                     tagName: child.tagName.toLowerCase(),
                                                     text: child.deepTextContent(),
                                                     style: (child as HTMLElement).style.cssText || 'NO STYLES DEFINED',
                                                   }));
    };

    const createStyledStackMessageElement = async(
        level: Protocol.Log.LogEntryLevel,
        type: Protocol.Runtime.ConsoleAPICalledEventType,
        formatString: string,
        style: string,
        callFrames: string[],
        ): Promise<HTMLElement> => {
      void env.universe.debuggerWorkspaceBinding;
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          level,
          formatString,
          {
            type,
            stackTrace: createStackTrace(callFrames),
            parameters: [
              SDK.RemoteObject.RemoteObject.fromLocalObject(formatString),
              SDK.RemoteObject.RemoteObject.fromLocalObject(style),
            ],
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const element = message.toMessageElement();
      renderElementIntoDOM(element);
      await message.formatErrorStackPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      return element;
    };

    const collectCollapsedStackRows = (element: HTMLElement): string[] => {
      const widgetEl =
          element.querySelector<UI.Widget.WidgetElement<Components.JSPresentationUtils.StackTracePreviewContent>>(
              '.hidden-stack-trace devtools-widget[data-console-selectable]');
      const stackWidget = widgetEl?.getWidget();
      assert.exists(stackWidget);
      assert.isTrue(stackWidget.hasContent());
      return stackWidget.contentElement.deepInnerText()
          .split('\n')
          .map(row => row.replace(/\s+/g, ' ').trim())
          .filter(Boolean);
    };

    const EXPECTED_ANSI_STYLES = [
      'contain: paint; display: inline-block; max-width: 100%; color: var(--console-color-black);',
      'contain: paint; display: inline-block; max-width: 100%; color: var(--console-color-red);',
      'contain: paint; display: inline-block; max-width: 100%; color: var(--console-color-darkgray);',
      'contain: paint; display: inline-block; max-width: 100%; color: var(--console-color-lightred);',
      'contain: paint; display: inline-block; max-width: 100%; ' +
          'color: var(--console-color-lightred); background-color: var(--console-color-black);',
      'contain: paint; display: inline-block; max-width: 100%; ' +
          'color: var(--console-color-lightred); background-color: var(--console-color-red);',
      'contain: paint; display: inline-block; max-width: 100%; ' +
          'color: var(--console-color-lightred); background-color: var(--console-color-darkgray);',
      'contain: paint; display: inline-block; max-width: 100%; ' +
          'color: var(--console-color-lightred); background-color: var(--console-color-lightred);',
    ] as const;

    it('renders single %c style token', async () => {
      const element = await createMessageElement(
          '%cBlue!.',
          [SDK.RemoteObject.RemoteObject.fromLocalObject('color: blue;')],
      );
      assert.isTrue(element.classList.contains('console-info-level'));
      assert.strictEqual(element.querySelector('.console-message-text')?.deepTextContent(), 'Blue!.');
      assert.deepEqual(collectStyledChildren(element), [
        {
          tagName: 'span',
          text: 'Blue!.',
          style: 'contain: paint; display: inline-block; max-width: 100%; color: blue;',
        },
      ]);
    });

    it('renders sequential %c style tokens', async () => {
      const element = await createMessageElement(
          '%cBlue! %cRed!',
          [
            SDK.RemoteObject.RemoteObject.fromLocalObject('color: blue;'),
            SDK.RemoteObject.RemoteObject.fromLocalObject('color: red;'),
          ],
      );
      assert.isTrue(element.classList.contains('console-info-level'));
      assert.strictEqual(element.querySelector('.console-message-text')?.deepTextContent(), 'Blue! Red!');
      assert.deepEqual(collectStyledChildren(element), [
        {
          tagName: 'span',
          text: 'Blue! ',
          style: 'contain: paint; display: inline-block; max-width: 100%; color: blue;',
        },
        {tagName: 'span', text: 'Red!', style: 'contain: paint; display: inline-block; max-width: 100%; color: red;'},
      ]);
    });

    it('splits %c styled text on newline before subsequent %c token', async () => {
      const element = await createMessageElement(
          '%cBlue!\n%cRed!',
          [
            SDK.RemoteObject.RemoteObject.fromLocalObject('color: blue;'),
            SDK.RemoteObject.RemoteObject.fromLocalObject('color: red;'),
          ],
      );
      assert.isTrue(element.classList.contains('console-info-level'));
      assert.strictEqual(element.querySelector('.console-message-text')?.deepTextContent(), 'Blue!Red!');
      assert.deepEqual(collectStyledChildren(element), [
        {tagName: 'span', text: 'Blue!', style: 'contain: paint; display: inline-block; max-width: 100%; color: blue;'},
        {tagName: 'br', text: '', style: 'NO STYLES DEFINED'},
        {tagName: 'span', text: '', style: 'contain: paint; display: inline-block; max-width: 100%; color: blue;'},
        {tagName: 'span', text: 'Red!', style: 'contain: paint; display: inline-block; max-width: 100%; color: red;'},
      ]);
    });

    it('linkifies URLs inside %c styled log messages', async () => {
      const element = await createMessageElement(
          '%cwww.google.com',
          [SDK.RemoteObject.RemoteObject.fromLocalObject('color: blue')],
      );
      assert.isTrue(element.classList.contains('console-info-level'));
      assert.strictEqual(element.querySelector('.console-message-text')?.deepTextContent(), 'www.google.com');
      assert.deepEqual(collectStyledChildren(element), [
        {
          tagName: 'span',
          text: 'www.google.com',
          style: 'contain: paint; display: inline-block; max-width: 100%; color: blue;',
        },
        {tagName: 'button', text: 'www.google.com', style: 'NO STYLES DEFINED'},
      ]);
      const link = element.querySelector<HTMLElement>('.console-message-text .devtools-link');
      assert.exists(link);
      assert.strictEqual(Components.Linkifier.Linkifier.linkInfo(link)?.url, 'http://www.google.com');
    });

    it('renders %c styled linkified warning with collapsed stack preview', async () => {
      const element = await createStyledStackMessageElement(
          Protocol.Log.LogEntryLevel.Warning,
          Protocol.Runtime.ConsoleAPICalledEventType.Warning,
          '%cwww.google.com',
          'color: blue; background: blue',
          [
            'SCRIPT_ID::onload::http://example.com/console-format-style.js::19::8',
            'SCRIPT_ID::::http://example.com/console-format-style.js::23::4',
          ],
      );
      assert.isTrue(element.classList.contains('console-warning-level'));
      assert.strictEqual(element.querySelector('devtools-icon.message-level-icon')?.getAttribute('name'),
                         'warning-filled');
      assert.strictEqual(element.querySelector('.console-message-text')?.deepTextContent(), 'www.google.com');
      assert.deepEqual(collectStyledChildren(element), [
        {
          tagName: 'span',
          text: 'www.google.com',
          style: 'contain: paint; display: inline-block; max-width: 100%; color: blue; background: blue;',
        },
        {tagName: 'button', text: 'www.google.com', style: 'NO STYLES DEFINED'},
      ]);
      const link = element.querySelector<HTMLElement>('.console-message-text .devtools-link');
      assert.exists(link);
      assert.strictEqual(Components.Linkifier.Linkifier.linkInfo(link)?.url, 'http://www.google.com');
      const stackRows = collectCollapsedStackRows(element);
      assert.lengthOf(stackRows, 2);
      assert.strictEqual(stackRows[0], 'onload @ example.com/console-format-style.js:20');
      assert.strictEqual(stackRows[1], '(anonymous) @ example.com/console-format-style.js:24');
    });

    it('renders %c styled linkified error with collapsed stack preview', async () => {
      const element = await createStyledStackMessageElement(
          Protocol.Log.LogEntryLevel.Error,
          Protocol.Runtime.ConsoleAPICalledEventType.Error,
          '%cwww.google.com',
          'color: blue; background: blue',
          [
            'SCRIPT_ID::onload::http://example.com/console-format-style.js::20::8',
            'SCRIPT_ID::::http://example.com/console-format-style.js::23::4',
          ],
      );
      assert.isTrue(element.classList.contains('console-error-level'));
      assert.strictEqual(element.querySelector('devtools-icon.message-level-icon')?.getAttribute('name'),
                         'cross-circle-filled');
      assert.strictEqual(element.querySelector('.console-message-text')?.deepTextContent(), 'www.google.com');
      assert.deepEqual(collectStyledChildren(element), [
        {
          tagName: 'span',
          text: 'www.google.com',
          style: 'contain: paint; display: inline-block; max-width: 100%; color: blue; background: blue;',
        },
        {tagName: 'button', text: 'www.google.com', style: 'NO STYLES DEFINED'},
      ]);
      const link = element.querySelector<HTMLElement>('.console-message-text .devtools-link');
      assert.exists(link);
      assert.strictEqual(Components.Linkifier.Linkifier.linkInfo(link)?.url, 'http://www.google.com');
      const stackRows = collectCollapsedStackRows(element);
      assert.lengthOf(stackRows, 2);
      assert.strictEqual(stackRows[0], 'onload @ example.com/console-format-style.js:21');
      assert.strictEqual(stackRows[1], '(anonymous) @ example.com/console-format-style.js:24');
    });

    it('renders ANSI SGR color transitions in message DOM', async () => {
      const element = await createMessageElement(
          '\x1b[30m1\x1b[31m2\x1b[90m3\x1b[91m4\x1b[40m5\x1b[41m6\x1b[100m7\x1b[101m8',
          [],
      );
      assert.isTrue(element.classList.contains('console-info-level'));
      assert.strictEqual(element.querySelector('.console-message-text')?.deepTextContent(), '12345678');
      assert.deepEqual(collectStyledChildren(element), [
        {tagName: 'span', text: '1', style: EXPECTED_ANSI_STYLES[0]},
        {tagName: 'span', text: '2', style: EXPECTED_ANSI_STYLES[1]},
        {tagName: 'span', text: '3', style: EXPECTED_ANSI_STYLES[2]},
        {tagName: 'span', text: '4', style: EXPECTED_ANSI_STYLES[3]},
        {tagName: 'span', text: '5', style: EXPECTED_ANSI_STYLES[4]},
        {tagName: 'span', text: '6', style: EXPECTED_ANSI_STYLES[5]},
        {tagName: 'span', text: '7', style: EXPECTED_ANSI_STYLES[6]},
        {tagName: 'span', text: '8', style: EXPECTED_ANSI_STYLES[7]},
      ]);
    });

    it('renders ANSI SGR colors combined with format specifiers', async () => {
      const element = await createMessageElement(
          '\x1b[30m%d\x1b[31m%f\x1b[90m%s\x1b[91m%d\x1b[40m%f\x1b[41m%s\x1b[100m%d\x1b[101m%f',
          [1, 1.1, 'a', 2, 2.2, 'b', 3, 3.3].map(value => SDK.RemoteObject.RemoteObject.fromLocalObject(value)),
      );
      assert.isTrue(element.classList.contains('console-info-level'));
      assert.strictEqual(element.querySelector('.console-message-text')?.deepTextContent(), '11.1a22.2b33.3');
      assert.deepEqual(collectStyledChildren(element), [
        {tagName: 'span', text: '1', style: EXPECTED_ANSI_STYLES[0]},
        {tagName: 'span', text: '1.1', style: EXPECTED_ANSI_STYLES[1]},
        {tagName: 'span', text: 'a', style: EXPECTED_ANSI_STYLES[2]},
        {tagName: 'span', text: '2', style: EXPECTED_ANSI_STYLES[3]},
        {tagName: 'span', text: '2.2', style: EXPECTED_ANSI_STYLES[4]},
        {tagName: 'span', text: 'b', style: EXPECTED_ANSI_STYLES[5]},
        {tagName: 'span', text: '3', style: EXPECTED_ANSI_STYLES[6]},
        {tagName: 'span', text: '3.3', style: EXPECTED_ANSI_STYLES[7]},
      ]);
    });
  });

  describe('stack trace toggle', () => {
    function createTraceableErrorMessage() {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Error,
          'traceable error',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Error,
            stackTrace: createStackTrace([
              'USER_ID::userFunction::http://example.com/script.js::10::2',
            ]),
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const element = message.toMessageElement();
      const toggleButton =
          element.querySelector<HTMLElement>('.console-message-stack-trace-wrapper > div[aria-expanded]');
      assert.exists(toggleButton);
      return {message, element, toggleButton};
    }

    it('toggles stack trace expansion on click', () => {
      const {message, element, toggleButton} = createTraceableErrorMessage();
      assert.strictEqual(toggleButton.getAttribute('aria-expanded'), 'false');
      assert.isNotNull(element.querySelector('.hidden-stack-trace'));

      toggleButton.click();
      assert.isTrue(message.isTraceExpanded());
      assert.strictEqual(toggleButton.getAttribute('aria-expanded'), 'true');
      assert.isNull(element.querySelector('.hidden-stack-trace'));

      toggleButton.click();
      assert.isFalse(message.isTraceExpanded());
      assert.strictEqual(toggleButton.getAttribute('aria-expanded'), 'false');
      assert.isNotNull(element.querySelector('.hidden-stack-trace'));
    });

    it('auto-expands console.trace stack trace when consoleTraceExpand setting is enabled', () => {
      Common.Settings.Settings.instance()
          .resolve(Settings.ConsoleSettings.consoleTraceExpandSettingDescriptor)
          .set(true);
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          'console.trace',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Trace,
            stackTrace: createStackTrace([
              'USER_ID::traceFn::http://example.com/script.js::5::1',
            ]),
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const element = message.toMessageElement();
      assert.isTrue(message.isTraceExpanded());
      assert.isNull(element.querySelector('.hidden-stack-trace'));
    });
  });

  describe('declarative view', () => {
    function createMessageWithViewSpy(
        level: Protocol.Log.LogEntryLevel,
        messageText: string,
    ) {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          level,
          messageText,
      );
      const view = sinon.spy((..._args: Parameters<Console.ConsoleViewMessage.View>) => {});
      const message = new Console.ConsoleViewMessage.ConsoleViewMessage(
          rawMessage,
          sinon.createStubInstance(Components.Linkifier.Linkifier),
          sinon.createStubInstance(Logs.RequestResolver.RequestResolver),
          sinon.createStubInstance(IssuesManager.IssueResolver.IssueResolver),
          /* onResize */ () => {},
          view,
      );
      return {message, runtimeModel, view};
    }

    it('projects repeat count updates into ViewInput', () => {
      const {message, view} = createMessageWithViewSpy(
          Protocol.Log.LogEntryLevel.Error,
          'repeated boom',
      );

      message.toMessageElement();
      sinon.assert.calledOnce(view);
      let [input] = view.lastCall.args;
      assert.strictEqual(input.repeatCount, 1);
      assert.strictEqual(input.repeatCountBubbleType, 'error');
      assert.isUndefined(input.repeatCountAriaLabel);
      assert.strictEqual(input.role, 'log');
      assert.strictEqual(input.ariaLabel, 'repeated boom');
      assert.deepEqual(input.wrapperClasses, [
        'console-message-wrapper',
        'console-from-api',
        'console-error-level',
      ]);

      message.incrementRepeatCount();
      [input] = view.lastCall.args;
      assert.strictEqual(input.repeatCount, 2);
      assert.strictEqual(input.repeatCountAriaLabel, 'Error, Repeated 2 times');

      message.resetIncrementRepeatCount();
      [input] = view.lastCall.args;
      assert.strictEqual(input.repeatCount, 1);
      assert.isUndefined(input.repeatCountAriaLabel);
      sinon.assert.callCount(view, 3);

      message.resetIncrementRepeatCount();
      message.setRepeatCount(1);
      sinon.assert.callCount(view, 3);
    });

    it('projects group collapse state into ViewInput', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const groupRawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          'group header',
          {type: Protocol.Runtime.ConsoleAPICalledEventType.StartGroupCollapsed},
      );
      const groupView = sinon.spy((..._args: Parameters<Console.ConsoleViewMessage.View>) => {});
      const onToggle = sinon.spy();
      const groupMessage = new Console.ConsoleViewMessage.ConsoleGroupViewMessage(
          groupRawMessage,
          sinon.createStubInstance(Components.Linkifier.Linkifier),
          sinon.createStubInstance(Logs.RequestResolver.RequestResolver),
          sinon.createStubInstance(IssuesManager.IssueResolver.IssueResolver),
          onToggle,
          /* onResize */ () => {},
          groupView,
      );

      groupMessage.toMessageElement();
      assert.strictEqual(groupView.lastCall.args[0].expandGroupIconName, 'triangle-right');
      assert.include(groupView.lastCall.args[0].wrapperClasses, 'console-group-title');

      groupMessage.setCollapsed(false);
      sinon.assert.calledOnce(onToggle);
      assert.strictEqual(groupView.lastCall.args[0].expandGroupIconName, 'triangle-down');
      sinon.assert.callCount(groupView, 2);

      groupMessage.setCollapsedSilent(false);
      sinon.assert.callCount(groupView, 2);
    });

    it('projects nesting level markers into ViewInput', () => {
      const {message, runtimeModel, view} = createMessageWithViewSpy(
          Protocol.Log.LogEntryLevel.Info,
          'nested item',
      );
      const groupRawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          'group header',
          {type: Protocol.Runtime.ConsoleAPICalledEventType.StartGroup},
      );
      const groupMessage = new Console.ConsoleViewMessage.ConsoleGroupViewMessage(
          groupRawMessage,
          sinon.createStubInstance(Components.Linkifier.Linkifier),
          sinon.createStubInstance(Logs.RequestResolver.RequestResolver),
          sinon.createStubInstance(IssuesManager.IssueResolver.IssueResolver),
          /* onToggle */ () => {},
          /* onResize */ () => {},
      );

      message.setConsoleGroup(groupMessage);
      message.toMessageElement();
      assert.deepEqual(view.lastCall.args[0].nestingLevels, [false]);

      message.incrementCloseGroupDecorationCount();
      assert.deepEqual(view.lastCall.args[0].nestingLevels, [true]);

      message.resetCloseGroupDecorationCount();
      assert.deepEqual(view.lastCall.args[0].nestingLevels, [false]);
    });

    it('projects similar-group state into ViewInput', () => {
      const {message, view} = createMessageWithViewSpy(
          Protocol.Log.LogEntryLevel.Info,
          'similar item',
      );

      message.toMessageElement();
      sinon.assert.callCount(view, 1);

      message.setInSimilarGroup(false);
      sinon.assert.callCount(view, 1);

      message.setInSimilarGroup(true, true);
      assert.isTrue(view.lastCall.args[0].inSimilarGroup);
      assert.isTrue(view.lastCall.args[0].lastInSimilarGroup);
      sinon.assert.callCount(view, 2);

      message.setInSimilarGroup(true, true);
      sinon.assert.callCount(view, 2);
    });

    it('projects adjacent user command result state into ViewInput', () => {
      const {message, view} = createMessageWithViewSpy(
          Protocol.Log.LogEntryLevel.Info,
          'command result neighbor',
      );

      message.toMessageElement();
      assert.notInclude(view.lastCall.args[0].wrapperClasses, 'console-adjacent-user-command-result');

      message.setAdjacentUserCommandResult(true);
      assert.include(view.lastCall.args[0].wrapperClasses, 'console-adjacent-user-command-result');
      sinon.assert.callCount(view, 2);

      message.setAdjacentUserCommandResult(true);
      sinon.assert.callCount(view, 2);
    });

    it('manages insight lifecycle through ViewInput', () => {
      const {message, view} = createMessageWithViewSpy(
          Protocol.Log.LogEntryLevel.Error,
          'insight target',
      );
      message.toMessageElement();
      assert.isNull(view.lastCall.args[0].insight);
      assert.notInclude(view.lastCall.args[0].wrapperClasses, 'has-insight');

      const insightTemplate = html`<div class="test-insight">Explanation</div>`;
      message.setInsight(insightTemplate);
      assert.strictEqual(view.lastCall.args[0].insight, insightTemplate);
      assert.include(view.lastCall.args[0].wrapperClasses, 'has-insight');

      view.lastCall.args[0].onCloseInsight();
      assert.isNull(view.lastCall.args[0].insight);
      assert.notInclude(view.lastCall.args[0].wrapperClasses, 'has-insight');
    });

    function createDefaultViewInput(
        overrides: Partial<Console.ConsoleViewMessage.ViewInput> = {},
        ): Console.ConsoleViewMessage.ViewInput {
      return {
        wrapperClasses: ['console-message-wrapper', 'console-warning-level'],
        ariaLabel: 'view warning',
        role: 'log',
        onKeyDown: () => false,
        onMouseEnter: () => {},
        onFocusIn: () => {},
        onMouseLeave: () => {},
        onFocusOut: () => {},
        onCloseInsight: () => {},
        inSimilarGroup: true,
        lastInSimilarGroup: true,
        nestingLevels: [false, true],
        repeatCount: 1,
        repeatCountBubbleType: 'warning',
        content: {
          kind: 'message',
          isCommandResult: false,
          showCommandResultIcon: false,
          toggle: {
            messageBody: html`<span class="console-message-text">view warning</span>`,
            hasStackTrace: true,
            stackTrace: null,
            expanded: false,
            stackTableState: 'Stack table collapsed',
            onToggle: () => true,
            onPreviewCreated: () => {},
          },
          expandStackTraceForTest: () => {},
        },
        insight: null,
        ...overrides,
      };
    }

    it('renders message row structure in DEFAULT_VIEW', () => {
      const target = document.createElement('div');

      Console.ConsoleViewMessage.DEFAULT_VIEW(createDefaultViewInput(), {}, target);

      assert.strictEqual(target.className, 'console-message-wrapper console-warning-level');
      assert.strictEqual(target.getAttribute('aria-label'), 'view warning');
      assert.strictEqual(target.getAttribute('role'), 'log');
      assert.strictEqual(target.getAttribute('tabindex'), '-1');
      const messageEl = target.querySelector('.console-message');
      assert.isNotNull(messageEl);
      assert.deepEqual([...messageEl.classList], ['console-message']);
      assert.isNotNull(target.querySelector('.hidden-stack-trace > devtools-widget'));
    });

    it('renders repeat bubble in DEFAULT_VIEW', () => {
      const target = document.createElement('div');

      Console.ConsoleViewMessage.DEFAULT_VIEW(
          createDefaultViewInput({
            repeatCount: 3,
            repeatCountAriaLabel: 'Warning, Repeated 3 times',
          }),
          {},
          target,
      );

      const messageEl = target.querySelector('.console-message');
      assert.isNotNull(messageEl);
      assert.deepEqual([...messageEl.classList], ['console-message', 'repeated-message']);
      const bubble = target.querySelector('dt-small-bubble');
      assert.isNotNull(bubble);
      assert.strictEqual(bubble.textContent, '3');
      assert.strictEqual(bubble.getAttribute('aria-label'), 'Warning, Repeated 3 times');
    });

    it('renders nesting markers in DEFAULT_VIEW', () => {
      const target = document.createElement('div');

      Console.ConsoleViewMessage.DEFAULT_VIEW(
          createDefaultViewInput({
            inSimilarGroup: true,
            lastInSimilarGroup: true,
            nestingLevels: [false, true],
          }),
          {},
          target,
      );

      const markers = target.querySelectorAll('.nesting-level-marker');
      assert.lengthOf(markers, 3);
      assert.strictEqual(markers[0].className, 'nesting-level-marker group-closed');
      assert.strictEqual(markers[1].className, 'nesting-level-marker');
      assert.strictEqual(markers[2].className, 'nesting-level-marker group-closed');
    });

    it('invokes onCloseInsight when closeinsight event is dispatched on DEFAULT_VIEW target', () => {
      const onCloseInsight = sinon.spy();
      const target = document.createElement('div');
      Console.ConsoleViewMessage.DEFAULT_VIEW(
          {
            wrapperClasses: ['console-message-wrapper'],
            onKeyDown: () => false,
            onMouseEnter: () => {},
            onFocusIn: () => {},
            onMouseLeave: () => {},
            onFocusOut: () => {},
            onCloseInsight,
            inSimilarGroup: false,
            lastInSimilarGroup: false,
            nestingLevels: [],
            repeatCount: 1,
            repeatCountBubbleType: 'error',
            content: {
              kind: 'command',
              commandText: '1 + 1',
              commandTokens: null,
            },
            insight: null,
          },
          {},
          target,
      );

      target.dispatchEvent(new CustomEvent('closeinsight'));
      sinon.assert.calledOnce(onCloseInsight);
    });

    it('preserves ObjectPropertiesSectionWidget ObjectTree across message state updates', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const rawObjectParam: Protocol.Runtime.RemoteObject = {
        type: Protocol.Runtime.RemoteObjectType.Object,
        className: 'Object',
        description: 'Object',
        objectId: 'obj-1' as Protocol.Runtime.RemoteObjectId,
      };
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [rawObjectParam],
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const messageElement = message.toMessageElement();

      const sectionHost = messageElement.querySelector<HTMLElement>('.console-view-object-properties-section');
      assert.isNotNull(sectionHost);
      const sectionWidget = UI.Widget.Widget.get(sectionHost);
      assert.instanceOf(sectionWidget, ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget);
      const initialTree = sectionWidget.objectTree;
      assert.exists(initialTree);

      message.resetIncrementRepeatCount();
      message.setInSimilarGroup(false);
      message.setInSimilarGroup(true, true);
      message.incrementRepeatCount();

      const updatedSectionHost = messageElement.querySelector<HTMLElement>('.console-view-object-properties-section');
      assert.isNotNull(updatedSectionHost);
      assert.strictEqual(updatedSectionHost, sectionHost);
      const updatedSectionWidget = UI.Widget.Widget.get(updatedSectionHost);
      assert.instanceOf(updatedSectionWidget, ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget);
      assert.strictEqual(updatedSectionWidget, sectionWidget);
      assert.strictEqual(updatedSectionWidget.objectTree, initialTree);
    });

    it('does not propagate shouldHideOnDetach to parent widget across reconnects', async () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const rawObjectParam: Protocol.Runtime.RemoteObject = {
        type: Protocol.Runtime.RemoteObjectType.Object,
        className: 'Object',
        description: 'Object',
        objectId: 'obj-detach' as Protocol.Runtime.RemoteObjectId,
      };
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Error,
          'boom',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Error,
            parameters: [rawObjectParam],
            stackTrace: createStackTrace([
              'USER_ID::userFunction::http://example.com/script.js::10::2',
            ]),
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const parentWidget = new UI.Widget.VBox();
      renderElementIntoDOM(parentWidget);
      parentWidget.contentElement.appendChild(message.toMessageElement());
      message.wasShown();
      await UI.Widget.Widget.allUpdatesComplete;

      assert.isNotEmpty(parentWidget.children());
      assert.isFalse(parentWidget.shouldHideOnDetach());

      parentWidget.detach();
      assert.isFalse(parentWidget.element.isConnected);
      await raf();

      renderElementIntoDOM(parentWidget);
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isNotEmpty(parentWidget.children());
      assert.isFalse(parentWidget.shouldHideOnDetach());

      parentWidget.detach();
      assert.isFalse(parentWidget.element.isConnected);
    });

    it('mounts console.table data grid without default focus', async () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const tableParam: Protocol.Runtime.RemoteObject = {
        type: Protocol.Runtime.RemoteObjectType.Object,
        subtype: Protocol.Runtime.RemoteObjectSubtype.Array,
        className: 'Array',
        description: 'Array(2)',
        objectId: 'table-1' as Protocol.Runtime.RemoteObjectId,
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
          description: 'Array(2)',
          overflow: false,
          properties: [
            {
              name: '0',
              type: Protocol.Runtime.PropertyPreviewType.Object,
              value: 'Object',
              valuePreview: {
                type: Protocol.Runtime.ObjectPreviewType.Object,
                overflow: false,
                properties: [
                  {name: 'a', type: Protocol.Runtime.PropertyPreviewType.Number, value: '1'},
                  {name: 'b', type: Protocol.Runtime.PropertyPreviewType.Number, value: '2'},
                ],
              },
            },
          ],
        },
      };
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Table,
            parameters: [tableParam],
          },
      );
      const tableMessage = new Console.ConsoleViewMessage.ConsoleTableMessageView(
          rawMessage,
          sinon.createStubInstance(Components.Linkifier.Linkifier),
          sinon.createStubInstance(Logs.RequestResolver.RequestResolver),
          sinon.createStubInstance(IssuesManager.IssueResolver.IssueResolver),
          /* onResize */ () => {},
      );
      const messageElement = tableMessage.toMessageElement();
      renderElementIntoDOM(messageElement);
      await UI.Widget.Widget.allUpdatesComplete;

      const formattedTable = messageElement.querySelector('.console-message-formatted-table');
      assert.exists(formattedTable);
      const dataGrid = tableMessage.getDataGridForTest();
      assert.exists(dataGrid);
      assert.isNull(dataGrid.asWidget().getDefaultFocusedElement());
      assert.deepEqual(
          Object.values(dataGrid.columns).filter(col => col.title).map(col => String(col.title)),
          ['(index)', 'a', 'b'],
      );
      const tableText = formattedTable.deepTextContent();
      assert.include(tableText, '(index)');
      assert.include(tableText, '1');
      assert.include(tableText, '2');
    });
  });

  describe('ConsoleAccessorParam', () => {
    it('renders the getter result once the getter is invoked', async () => {
      const view = createViewFunctionStub(Console.ConsoleViewMessage.ConsoleAccessorParam);
      const accessorParam = new Console.ConsoleViewMessage.ConsoleAccessorParam(undefined, view);
      const object = SDK.RemoteObject.RemoteObject.fromLocalObject({});
      const callResult = {object: SDK.RemoteObject.RemoteObject.fromLocalObject(42), wasThrown: false};
      const callFunction = sinon.stub(object, 'callFunction').resolves(callResult);
      const template = html`42`;
      const renderResult = sinon.stub().returns(template);

      accessorParam.object = object;
      accessorParam.propertyPath = ['a', 'b'];
      accessorParam.renderResult = renderResult;
      let input = await view.nextInput;
      assert.isNull(input.result);
      assert.exists(input.onInvoke);

      input.onInvoke();
      input = await view.nextInput;
      sinon.assert.calledOnceWithExactly(callFunction, sinon.match.func, [{value: '["a","b"]'}]);
      sinon.assert.calledOnceWithExactly(renderResult, callResult);
      assert.strictEqual(input.result, template);
    });

    it('resets the result when the object changes', async () => {
      const view = createViewFunctionStub(Console.ConsoleViewMessage.ConsoleAccessorParam);
      const accessorParam = new Console.ConsoleViewMessage.ConsoleAccessorParam(undefined, view);
      const object = SDK.RemoteObject.RemoteObject.fromLocalObject({});
      sinon.stub(object, 'callFunction')
          .resolves({object: SDK.RemoteObject.RemoteObject.fromLocalObject(42), wasThrown: false});
      accessorParam.renderResult = () => html`42`;
      accessorParam.object = object;
      (await view.nextInput).onInvoke?.();
      assert.exists((await view.nextInput).result);

      accessorParam.object = SDK.RemoteObject.RemoteObject.fromLocalObject({});
      assert.isNull((await view.nextInput).result);
    });

    it('ignores in-flight getter result when propertyPath changes on the same object', async () => {
      const view = createViewFunctionStub(Console.ConsoleViewMessage.ConsoleAccessorParam);
      const accessorParam = new Console.ConsoleViewMessage.ConsoleAccessorParam(undefined, view);
      const object = SDK.RemoteObject.RemoteObject.fromLocalObject({});
      const {promise, resolve} = Promise.withResolvers<SDK.RemoteObject.CallFunctionResult>();
      sinon.stub(object, 'callFunction').returns(promise);
      const renderResult = sinon.stub().returns(html`42`);

      accessorParam.object = object;
      accessorParam.propertyPath = ['a'];
      accessorParam.renderResult = renderResult;
      (await view.nextInput).onInvoke?.();

      accessorParam.propertyPath = ['b'];
      assert.isNull((await view.nextInput).result);

      resolve({object: SDK.RemoteObject.RemoteObject.fromLocalObject(42), wasThrown: false});
      await promise;
      await UI.Widget.Widget.allUpdatesComplete;
      sinon.assert.notCalled(renderResult);
      assert.isNull(view.input.result);
    });

    it('has nothing to invoke without an object', async () => {
      const view = createViewFunctionStub(Console.ConsoleViewMessage.ConsoleAccessorParam);
      const accessorParam = new Console.ConsoleViewMessage.ConsoleAccessorParam(undefined, view);
      accessorParam.requestUpdate();
      assert.isNull((await view.nextInput).onInvoke);
    });
  });

  describe('migrated Lit message paths', () => {
    let linkifier: Components.Linkifier.Linkifier|undefined;

    afterEach(() => {
      linkifier?.dispose();
      linkifier = undefined;
    });

    it('formats network error messages with method, revealable request link, failure, and status', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const url = Platform.DevToolsPath.urlString`https://example.com/api`;
      const request = SDK.NetworkRequest.NetworkRequest.create('req-1' as Protocol.Network.RequestId, url,
                                                               Platform.DevToolsPath.EmptyUrlString, null, null, null);
      request.requestMethod = 'GET';
      request.failed = true;
      request.localizedFailDescription = 'net::ERR_FAILED';
      request.statusCode = 404;
      request.statusText = 'Not Found';
      sinon.stub(Logs.NetworkLog.NetworkLog, 'requestForConsoleMessage').returns(request);

      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Protocol.Log.LogEntrySource.Network,
          Protocol.Log.LogEntryLevel.Error,
          'Failed to load resource',
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const element = message.toMessageElement();

      const textElement = element.querySelector<HTMLElement>('.console-message-text');
      assert.exists(textElement);
      assert.strictEqual(textElement.textContent, 'GET https://example.com/api net::ERR_FAILED 404 (Not Found)');

      const link = textElement.querySelector<HTMLElement>('.devtools-link');
      assert.exists(link);
      assert.strictEqual(Components.Linkifier.Linkifier.linkInfo(link)?.revealable, request);
    });

    interface NetworkMessageFixture {
      scriptUrl: string;
      documentUrl: string;
      requestUrl: string;
      requestId: Protocol.Network.RequestId;
      lineNumber: number;
      callerLineNumber: number;
      level?: Protocol.Log.LogEntryLevel;
      text?: string;
    }

    async function renderNetworkScriptMessage(fixture: NetworkMessageFixture) {
      const scriptUrl = Platform.DevToolsPath.urlString`${fixture.scriptUrl}`;
      const requestUrl = Platform.DevToolsPath.urlString`${fixture.requestUrl}`;
      const scriptId = '1' as Protocol.Runtime.ScriptId;
      const loaderId = `loader-${fixture.requestId}` as Protocol.Network.LoaderId;
      const executionContextId = 1 as Protocol.Runtime.ExecutionContextId;
      const stackTrace = createStackTrace([
        `${scriptId}::loadScript::${scriptUrl}::${fixture.lineNumber}::19`,
        `${scriptId}::::${scriptUrl}::${fixture.callerLineNumber}::3`,
      ]);

      void env.universe.logManager;
      void env.universe.debuggerWorkspaceBinding;

      const connection = new MockCDPConnection([]);
      const target = env.universe.createTarget({connection});
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);
      linkifier = new Components.Linkifier.Linkifier();
      linkifier.targetAdded(target);

      connection.dispatchEvent(
          'Debugger.scriptParsed',
          {
            scriptId,
            url: scriptUrl,
            startLine: 0,
            startColumn: 0,
            endLine: 25,
            endColumn: 0,
            executionContextId,
            hash: '',
            buildId: '',
          },
          target.sessionId,
      );
      connection.dispatchEvent(
          'Network.requestWillBeSent',
          {
            requestId: fixture.requestId,
            loaderId,
            documentURL: fixture.documentUrl,
            request: {
              url: requestUrl,
              method: 'GET',
              headers: {},
              initialPriority: Protocol.Network.ResourcePriority.High,
              referrerPolicy: Protocol.Network.RequestReferrerPolicy.NoReferrer,
            },
            timestamp: 1,
            wallTime: 1,
            initiator: {type: Protocol.Network.InitiatorType.Script, stack: stackTrace},
            redirectHasExtraInfo: false,
            type: Protocol.Network.ResourceType.Script,
          },
          target.sessionId,
      );
      const isWarning = fixture.level === Protocol.Log.LogEntryLevel.Warning;
      connection.dispatchEvent(
          'Network.responseReceived',
          {
            requestId: fixture.requestId,
            loaderId,
            timestamp: 1.01,
            type: Protocol.Network.ResourceType.Script,
            response: {
              url: requestUrl,
              status: isWarning ? 200 : 404,
              statusText: isWarning ? 'OK' : 'Not Found',
              headers: {},
              mimeType: 'text/html',
              charset: 'utf-8',
              connectionReused: false,
              connectionId: 1,
              encodedDataLength: 0,
              securityState: Protocol.Security.SecurityState.Neutral,
            },
            hasExtraInfo: false,
          },
          target.sessionId,
      );
      if (!isWarning) {
        connection.dispatchEvent(
            'Network.loadingFailed',
            {
              requestId: fixture.requestId,
              timestamp: 1.02,
              type: Protocol.Network.ResourceType.Script,
              errorText: 'net::ERR_ABORTED',
              canceled: false,
            },
            target.sessionId,
        );
      }
      connection.dispatchEvent(
          'Log.entryAdded',
          {
            entry: {
              source: Protocol.Log.LogEntrySource.Network,
              level: fixture.level ?? Protocol.Log.LogEntryLevel.Error,
              text: fixture.text ?? 'Failed to load resource: the server responded with a status of 404 (Not Found)',
              timestamp: 1.03,
              url: scriptUrl,
              lineNumber: fixture.lineNumber,
              stackTrace,
              networkRequestId: fixture.requestId,
            },
          },
          target.sessionId,
      );

      const rawMessages = consoleModel.messages();
      assert.lengthOf(rawMessages, 1);
      const [request] = env.universe.networkLog.requestsForId(fixture.requestId);
      assert.exists(request);

      const requestResolver = new Logs.RequestResolver.RequestResolver(env.universe.networkLog);
      const issuesResolver = sinon.createStubInstance(IssuesManager.IssueResolver.IssueResolver);
      const message = new Console.ConsoleViewMessage.ConsoleViewMessage(rawMessages[0], linkifier, requestResolver,
                                                                        issuesResolver, /* onResize */ () => {});
      const element = message.toMessageElement();
      renderElementIntoDOM(element);
      await message.formatErrorStackPromiseForTest();
      await env.universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      assert.isTrue(element.classList.contains(isWarning ? 'console-warning-level' : 'console-error-level'));
      const textElement = element.querySelector<HTMLElement>('.console-message-text');
      assert.exists(textElement);
      const link = textElement.querySelector<HTMLElement>('.devtools-link');
      assert.exists(link);
      const anchorLink = element.querySelector<HTMLElement>('.console-message-anchor .devtools-link');
      assert.exists(anchorLink);
      assert.exists(element.querySelector('.console-message-anchor devtools-request-link-icon.resource-links'));

      const stackWidgetEl =
          element.querySelector<UI.Widget.WidgetElement<Components.JSPresentationUtils.StackTracePreviewContent>>(
              '.hidden-stack-trace devtools-widget[data-console-selectable]');
      const stackWidget = stackWidgetEl?.getWidget();
      assert.exists(stackWidget);
      assert.isTrue(stackWidget.hasContent());
      const stackRows = stackWidget.contentElement.deepInnerText()
                            .split('\n')
                            .map(row => row.replace(/\s+/g, ' ').trim())
                            .filter(Boolean);

      return {message, request, textElement, link, anchorLink, stackRows};
    }

    it('trims long URLs in network error anchor links while preserving full revealable URL', async () => {
      const longRequestUrl =
          'http://127.0.0.1:8000/inspector/network/resources/script-as-text-with-a-very-very-very-very-very-very-very-very-very-very-very-very-very-very-long-url.php';
      const trimmedUrl =
          'http://127.0.0.1:8000/inspector/network/resources/script-as-text-with-a-ver…y-very-very-very-very-very-very-very-very-very-very-very-very-long-url.php';
      const {message, request, textElement, link, anchorLink, stackRows} = await renderNetworkScriptMessage({
        scriptUrl: 'http://127.0.0.1:8000/inspector/network/script-as-text-loading-long-url.js',
        documentUrl: 'http://127.0.0.1:8000/inspector/network/script-as-text-loading-long-url.html',
        requestUrl: longRequestUrl,
        requestId: 'req-long-url' as Protocol.Network.RequestId,
        lineNumber: 15,
        callerLineNumber: 19,
      });

      assert.strictEqual(textElement.textContent, `GET ${trimmedUrl} net::ERR_ABORTED 404 (Not Found)`);
      assert.strictEqual(link.querySelector('.devtools-link-ellipsis')?.textContent, '…');
      assert.strictEqual(link.textContent, trimmedUrl);
      assert.lengthOf(link.textContent, 150);
      assert.strictEqual('href' in link ? link.href : undefined, longRequestUrl);
      assert.strictEqual(Components.Linkifier.Linkifier.linkInfo(link)?.revealable, request);
      assert.strictEqual(Components.Linkifier.Linkifier.untruncatedTextContent(link), longRequestUrl);
      assert.strictEqual(anchorLink.textContent, 'script-as-text-loading-long-url.js:16');
      assert.deepEqual(stackRows, [
        'loadScript @ script-as-text-loading-long-url.js:16',
        '(anonymous) @ script-as-text-loading-long-url.js:20',
      ]);
      assert.strictEqual(
          message.toExportString(),
          `script-as-text-loading-long-url.js:16  GET ${longRequestUrl} net::ERR_ABORTED 404 (Not Found)\n` +
              'loadScript @ script-as-text-loading-long-url.js:16\n' +
              '(anonymous) @ script-as-text-loading-long-url.js:20',
      );
    });

    const CARET_REQUEST_URL =
        'http://127.0.0.1:8000/devtools/network/resources/this-is-a-weird?querystring=with^carats^like^these^because^who^doesnt^love^strange^characters^in^urls';

    function assertUnescapedCaretScriptMessage(
        expectedText: string,
        rendered: Awaited<ReturnType<typeof renderNetworkScriptMessage>>,
        ): void {
      const {message, request, textElement, link, anchorLink, stackRows} = rendered;
      assert.strictEqual(textElement.textContent, expectedText);
      const links = textElement.querySelectorAll<HTMLElement>('.devtools-link');
      assert.lengthOf(links, 1);
      assert.strictEqual(links[0], link);
      assert.isNull(link.querySelector('.devtools-link-ellipsis'));
      assert.strictEqual(link.textContent, CARET_REQUEST_URL);
      assert.notInclude(link.textContent, '%5E');
      assert.lengthOf(link.textContent, 150);
      assert.strictEqual('href' in link ? link.href : undefined, CARET_REQUEST_URL);
      assert.strictEqual(Components.Linkifier.Linkifier.linkInfo(link)?.url, CARET_REQUEST_URL);
      assert.strictEqual(Components.Linkifier.Linkifier.linkInfo(link)?.revealable, request);
      assert.strictEqual(Components.Linkifier.Linkifier.untruncatedTextContent(link), CARET_REQUEST_URL);
      assert.strictEqual(anchorLink.textContent, 'script-as-text-loading-with-caret.js:17');
      assert.deepEqual(stackRows, [
        'loadScript @ script-as-text-loading-with-caret.js:17',
        '(anonymous) @ script-as-text-loading-with-caret.js:21',
      ]);
      assert.strictEqual(
          message.toExportString(),
          `script-as-text-loading-with-caret.js:17  ${expectedText}\n` +
              'loadScript @ script-as-text-loading-with-caret.js:17\n' +
              '(anonymous) @ script-as-text-loading-with-caret.js:21',
      );
    }

    it('preserves unescaped carets in network error anchor links and export text', async () => {
      const rendered = await renderNetworkScriptMessage({
        scriptUrl: 'http://127.0.0.1:8000/devtools/network/script-as-text-loading-with-caret.js',
        documentUrl: 'http://127.0.0.1:8000/devtools/network/script-as-text-loading-with-caret.html',
        requestUrl: CARET_REQUEST_URL,
        requestId: 'req-caret-url' as Protocol.Network.RequestId,
        lineNumber: 16,
        callerLineNumber: 20,
      });

      assertUnescapedCaretScriptMessage(`GET ${CARET_REQUEST_URL} net::ERR_ABORTED 404 (Not Found)`, rendered);
    });

    it('preserves unescaped carets when tokenizing non-error network messages', async () => {
      const warningText =
          `Resource interpreted as Script but transferred with MIME type text/html: "${CARET_REQUEST_URL}".`;
      const rendered = await renderNetworkScriptMessage({
        scriptUrl: 'http://127.0.0.1:8000/devtools/network/script-as-text-loading-with-caret.js',
        documentUrl: 'http://127.0.0.1:8000/devtools/network/script-as-text-loading-with-caret.html',
        requestUrl: CARET_REQUEST_URL,
        requestId: 'req-caret-warning' as Protocol.Network.RequestId,
        lineNumber: 16,
        callerLineNumber: 20,
        level: Protocol.Log.LogEntryLevel.Warning,
        text: warningText,
      });

      assertUnescapedCaretScriptMessage(warningText, rendered);
    });

    it('falls back to message text when a network log entry has no associated request', async () => {
      void env.universe.logManager;
      const connection = new MockCDPConnection([]);
      const target = env.universe.createTarget({connection});
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);
      linkifier = new Components.Linkifier.Linkifier();

      connection.dispatchEvent(
          'Log.entryAdded',
          {
            entry: {
              source: Protocol.Log.LogEntrySource.Network,
              level: Protocol.Log.LogEntryLevel.Error,
              text: 'Failed to load resource: the server responded with a status of 404 (Not Found)',
              timestamp: 1.03,
              networkRequestId: 'missing-request' as Protocol.Network.RequestId,
            },
          },
          target.sessionId,
      );

      const [rawMessage] = consoleModel.messages();
      assert.exists(rawMessage);
      assert.isNull(Logs.NetworkLog.NetworkLog.requestForConsoleMessage(rawMessage));

      const requestResolver = new Logs.RequestResolver.RequestResolver(env.universe.networkLog);
      const issuesResolver = sinon.createStubInstance(IssuesManager.IssueResolver.IssueResolver);
      const message = new Console.ConsoleViewMessage.ConsoleViewMessage(rawMessage, linkifier, requestResolver,
                                                                        issuesResolver, /* onResize */ () => {});
      const element = message.toMessageElement();
      renderElementIntoDOM(element);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const textElement = element.querySelector<HTMLElement>('.console-message-text');
      assert.exists(textElement);
      assert.strictEqual(
          textElement.textContent,
          'Failed to load resource: the server responded with a status of 404 (Not Found)',
      );
      assert.isNull(textElement.querySelector('.devtools-link'));
    });

    it('formats non-error network messages by linking the request revealable and other URLs', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const requestUrl = Platform.DevToolsPath.urlString`https://example.com/api`;
      const otherUrl = Platform.DevToolsPath.urlString`https://other.test/page`;
      const request = SDK.NetworkRequest.NetworkRequest.create('req-2' as Protocol.Network.RequestId, requestUrl,
                                                               Platform.DevToolsPath.EmptyUrlString, null, null, null);
      sinon.stub(Logs.NetworkLog.NetworkLog, 'requestForConsoleMessage').returns(request);

      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Protocol.Log.LogEntrySource.Network,
          Protocol.Log.LogEntryLevel.Warning,
          `Redirected ${requestUrl} to ${otherUrl}`,
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const element = message.toMessageElement();

      const links = [...element.querySelectorAll<HTMLElement>('.console-message-text .devtools-link')];
      assert.lengthOf(links, 2);
      assert.strictEqual(Components.Linkifier.Linkifier.linkInfo(links[0])?.revealable, request);
      assert.isUndefined(Components.Linkifier.Linkifier.linkInfo(links[1])?.revealable);
      assert.strictEqual(Components.Linkifier.Linkifier.linkInfo(links[1])?.url, otherUrl);
    });

    it('renders affected request and issue link icons without a source anchor', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Warning,
          'Affected resources only',
          {
            affectedResources: {
              requestId: 'req-3' as Protocol.Network.RequestId,
              issueId: 'issue-3' as Protocol.Audits.IssueId,
            },
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const element = message.toMessageElement();

      const anchor = element.querySelector('.console-message-anchor');
      assert.exists(anchor);
      assert.exists(anchor.querySelector('devtools-request-link-icon.resource-links'));
      assert.exists(anchor.querySelector('devtools-issue-link-icon.resource-links'));
    });

    it('renders affected request and issue link icons alongside a source anchor', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Warning,
          'With source anchor',
          {
            url: Platform.DevToolsPath.urlString`https://example.com/app.js`,
            line: 10,
            affectedResources: {
              requestId: 'req-4' as Protocol.Network.RequestId,
              issueId: 'issue-4' as Protocol.Audits.IssueId,
            },
          },
      );
      const {message, linkifier} = createConsoleViewMessageWithStubDeps(rawMessage);
      const sourceLink = document.createElement('button');
      sourceLink.textContent = 'app.js:11';
      linkifier.linkifyScriptLocation.returns(sourceLink);

      const element = message.toMessageElement();

      const anchor = element.querySelector('.console-message-anchor');
      assert.exists(anchor);
      assert.strictEqual(anchor.firstElementChild, sourceLink);
      assert.strictEqual(sourceLink.tabIndex, -1);
      assert.exists(anchor.querySelector('devtools-request-link-icon.resource-links'));
      assert.exists(anchor.querySelector('devtools-issue-link-icon.resource-links'));
    });

    it('renders ConsoleAPICalledEventType.Clear messages for both preserve-log settings', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const preserveSetting =
          Common.Settings.Settings.instance().resolve(SDK.SDKSettings.preserveConsoleLogSettingDescriptor);

      preserveSetting.set(false);
      const clearedRaw = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {type: Protocol.Runtime.ConsoleAPICalledEventType.Clear},
      );
      const clearedElement = createConsoleViewMessageWithStubDeps(clearedRaw).message.toMessageElement();
      const clearedText = clearedElement.querySelector<HTMLElement>('.console-message-text.console-info');
      assert.exists(clearedText);
      assert.strictEqual(clearedText.textContent, 'Console was cleared');
      assert.include(clearedText.title, 'Clear all messages');

      preserveSetting.set(true);
      const preventedRaw = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {type: Protocol.Runtime.ConsoleAPICalledEventType.Clear},
      );
      const preventedElement = createConsoleViewMessageWithStubDeps(preventedRaw).message.toMessageElement();
      const preventedText = preventedElement.querySelector<HTMLElement>('.console-message-text.console-info');
      assert.exists(preventedText);
      assert.strictEqual(preventedText.textContent, 'console.clear() was prevented due to \'Keep log\'');
    });

    it('derives the stack-trace wrapper aria-label from rendered .source-code text', () => {
      void env.universe.debuggerWorkspaceBinding;
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const stackTrace = createStackTrace(['SCRIPT_ID::fn::http://example.com/a.js::1::1']);

      // Format string + multi-argument error.
      const formatRaw = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Error,
          '%s %s',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Error,
            stackTrace,
            parameters: ['%s %s', 'a', 'b'],
          },
      );
      const formatEl = createConsoleViewMessageWithStubDeps(formatRaw).message.toMessageElement();
      const formatWrapper = formatEl.querySelector<HTMLElement>('.console-message-stack-trace-wrapper');
      assert.exists(formatWrapper);
      assert.strictEqual(formatWrapper.getAttribute('aria-label'),
                         `${formatWrapper.querySelector('.source-code')?.textContent} Stack table collapsed`);
      assert.include(formatWrapper.getAttribute('aria-label') ?? '', 'a b Stack table collapsed');

      // Expanding updates the aria-label state.
      formatWrapper.querySelector<HTMLElement>(':scope > div')?.click();
      assert.strictEqual(formatWrapper.getAttribute('aria-label'),
                         `${formatWrapper.querySelector('.source-code')?.textContent} Stack table expanded`);

      // Assertion prefix.
      const assertRaw = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Error,
          'boom',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Assert,
            stackTrace,
            parameters: ['boom'],
          },
      );
      const assertEl = createConsoleViewMessageWithStubDeps(assertRaw).message.toMessageElement();
      const assertWrapper = assertEl.querySelector<HTMLElement>('.console-message-stack-trace-wrapper');
      assert.exists(assertWrapper);
      assert.include(assertWrapper.getAttribute('aria-label') ?? '', 'Assertion failed: boom Stack table collapsed');

      // console.trace() with undefined parameters.
      const traceRaw = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Trace,
            stackTrace,
          },
      );
      const traceEl = createConsoleViewMessageWithStubDeps(traceRaw).message.toMessageElement();
      const traceWrapper = traceEl.querySelector<HTMLElement>('.console-message-stack-trace-wrapper');
      assert.exists(traceWrapper);
      assert.include(traceWrapper.getAttribute('aria-label') ?? '', 'console.trace Stack table expanded');
    });

    it('omits style tag text from stack-trace wrapper aria-label for symbolized errors', async () => {
      const connection = new MockCDPConnection([]);
      mockResourceTree(connection);
      const target = createTarget({connection});
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      void env.universe.debuggerWorkspaceBinding;
      const stackTrace = createStackTrace(['SCRIPT_ID::fn::http://example.com/a.js::1::1']);
      const errorText = 'Error: boom\n    at fn (http://example.com/a.js:1:1)';
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Error,
          errorText,
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Error,
            stackTrace,
            parameters: [
              {
                type: Protocol.Runtime.RemoteObjectType.Object,
                subtype: Protocol.Runtime.RemoteObjectSubtype.Error,
                className: 'Error',
                description: errorText,
              },
            ],
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const element = message.toMessageElement();
      renderElementIntoDOM(element);
      await message.formatErrorStackPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const wrapper = element.querySelector<HTMLElement>('.console-message-stack-trace-wrapper');
      assert.exists(wrapper);
      assert.exists(wrapper.querySelector('.source-code style'));

      wrapper.querySelector<HTMLElement>(':scope > div')?.click();
      const expandedLabel = wrapper.getAttribute('aria-label') ?? '';
      assert.include(expandedLabel, 'Stack table expanded');
      assert.notInclude(expandedLabel, '@scope');
      assert.notInclude(expandedLabel, 'formatted-stack-frame');

      wrapper.querySelector<HTMLElement>(':scope > div')?.click();
      const collapsedLabel = wrapper.getAttribute('aria-label') ?? '';
      assert.include(collapsedLabel, 'Stack table collapsed');
      assert.notInclude(collapsedLabel, '@scope');
      assert.notInclude(collapsedLabel, 'formatted-stack-frame');
    });

    it('omits stack trace toggle attributes and icon when there is no stack trace', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          'plain log',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: ['plain log'],
          },
      );
      const el = createConsoleViewMessageWithStubDeps(rawMessage).message.toMessageElement();
      const wrapper = el.querySelector<HTMLElement>('.console-message-stack-trace-wrapper');
      assert.exists(wrapper);
      assert.isNull(wrapper.getAttribute('aria-label'));
      const toggle = wrapper.querySelector<HTMLElement>(':scope > div');
      assert.exists(toggle);
      assert.isNull(toggle.getAttribute('aria-expanded'));
      assert.isNull(toggle.getAttribute('tabindex'));
      assert.isNull(wrapper.querySelector('.console-message-expand-icon'));
    });

    it('does not toggle or consume clicks while editing or when text is selected', () => {
      void env.universe.debuggerWorkspaceBinding;
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const stackTrace = createStackTrace(['SCRIPT_ID::foo::https://example.com/a.js::1::1']);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Error,
          'boom',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Error,
            stackTrace,
            parameters: ['boom'],
          },
      );
      const el = createConsoleViewMessageWithStubDeps(rawMessage).message.toMessageElement();
      const wrapper = el.querySelector<HTMLElement>('.console-message-stack-trace-wrapper');
      assert.exists(wrapper);
      const toggle = wrapper.querySelector<HTMLElement>(':scope > div');
      assert.exists(toggle);
      assert.strictEqual(toggle.getAttribute('aria-expanded'), 'false');

      const parentClick = sinon.spy();
      el.addEventListener('click', parentClick);

      UI.UIUtils.markBeingEdited(el, true);
      try {
        toggle.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true}));
        assert.strictEqual(toggle.getAttribute('aria-expanded'), 'false');
        sinon.assert.calledOnce(parentClick);
      } finally {
        UI.UIUtils.markBeingEdited(el, false);
      }

      parentClick.resetHistory();
      const hasSelectionStub = sinon.stub(wrapper, 'hasSelection').returns(true);
      toggle.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true}));
      assert.strictEqual(toggle.getAttribute('aria-expanded'), 'false');
      sinon.assert.calledOnce(parentClick);
      hasSelectionStub.restore();

      parentClick.resetHistory();
      toggle.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true}));
      assert.strictEqual(toggle.getAttribute('aria-expanded'), 'true');
      sinon.assert.notCalled(parentClick);
    });
  });

  describe('ConsoleTableMessageView', () => {
    function createTableMessageView(
        properties: Protocol.Runtime.PropertyPreview[],
        runtimeModel?: SDK.RuntimeModel.RuntimeModel,
        ): Console.ConsoleViewMessage.ConsoleTableMessageView {
      const target = createTarget();
      const model = runtimeModel ?? target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(model);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          model,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          'table',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Table,
            parameters: [{
              type: Protocol.Runtime.RemoteObjectType.Object,
              subtype: Protocol.Runtime.RemoteObjectSubtype.Array,
              objectId: 'table-id' as Protocol.Runtime.RemoteObjectId,
              description: `Array(${properties.length})`,
              preview: {
                type: Protocol.Runtime.ObjectPreviewType.Object,
                subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
                description: `Array(${properties.length})`,
                overflow: false,
                properties,
              },
            }],
          },
      );
      return new Console.ConsoleViewMessage.ConsoleTableMessageView(
          rawMessage,
          sinon.createStubInstance(Components.Linkifier.Linkifier),
          sinon.createStubInstance(Logs.RequestResolver.RequestResolver),
          sinon.createStubInstance(IssuesManager.IssueResolver.IssueResolver),
          () => {},
      );
    }

    it('renders the table synchronously into shadow DOM with source-code as direct child and defaultFocused false',
       () => {
         const tableView = createTableMessageView([
           {
             name: '0',
             type: Protocol.Runtime.PropertyPreviewType.Object,
             value: 'Object',
             valuePreview: {
               type: Protocol.Runtime.ObjectPreviewType.Object,
               overflow: false,
               properties: [{name: 'name', type: Protocol.Runtime.PropertyPreviewType.String, value: 'Alice'}],
             },
           },
         ]);

         const contentElement = tableView.contentElement();
         assert.exists(contentElement.querySelector(':scope > span.source-code'));
         const deepText = contentElement.deepTextContent();
         assert.include(deepText, 'name');
         assert.include(deepText, 'Alice');

         const hostWidgetEl =
             contentElement.querySelector<UI.Widget.WidgetElement<UI.Widget.Widget>>('devtools-widget');
         assert.exists(hostWidgetEl);
         const dataGridWidgetEl = hostWidgetEl.shadowRoot?.querySelector<HTMLElement>('.widget');
         assert.exists(dataGridWidgetEl);
         const dataGridWidget = UI.Widget.Widget.get(dataGridWidgetEl) as DataGrid.DataGrid.DataGridWidget;
         assert.exists(dataGridWidget);
         assert.isFalse(dataGridWidget.defaultFocused);
         assert.isNull(dataGridWidget.getDefaultFocusedElement());

         // Verify scoped consoleViewStyles and objectValueStyles reach DataGrid cells.
         renderElementIntoDOM(contentElement, {includeCommonStyles: true});
         const nowrapSpan = hostWidgetEl.shadowRoot?.querySelector<HTMLElement>('.console-message-nowrap-below');
         assert.exists(nowrapSpan);
         const stringSpan = nowrapSpan.querySelector<HTMLElement>('.object-value-string');
         assert.exists(stringSpan);
         assert.strictEqual(getComputedStyle(stringSpan).unicodeBidi, 'isolate');
         assert.strictEqual(getComputedStyle(stringSpan).whiteSpace, 'nowrap');
       });

    it('keeps getter accessor multiline string results nowrap inside table cells', async () => {
      const target = createTarget();
      const model = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(model);
      const tableRemoteObj = model.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        subtype: Protocol.Runtime.RemoteObjectSubtype.Array,
        objectId: 'table-accessor-id' as Protocol.Runtime.RemoteObjectId,
        description: 'Array(1)',
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
          description: 'Array(1)',
          overflow: false,
          properties: [{
            name: '0',
            type: Protocol.Runtime.PropertyPreviewType.Object,
            value: 'Object',
            valuePreview: {
              type: Protocol.Runtime.ObjectPreviewType.Object,
              overflow: false,
              properties: [{name: 'bio', type: Protocol.Runtime.PropertyPreviewType.Accessor}],
            },
          }],
        },
      });
      sinon.stub(tableRemoteObj, 'callFunction').resolves({
        object: SDK.RemoteObject.RemoteObject.fromLocalObject('line1\nline2'),
        wasThrown: false,
      });
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          model,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          'table',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Table,
            parameters: [tableRemoteObj],
          },
      );
      const tableView = new Console.ConsoleViewMessage.ConsoleTableMessageView(
          rawMessage,
          sinon.createStubInstance(Components.Linkifier.Linkifier),
          sinon.createStubInstance(Logs.RequestResolver.RequestResolver),
          sinon.createStubInstance(IssuesManager.IssueResolver.IssueResolver),
          () => {},
      );

      const contentElement = tableView.contentElement();
      renderElementIntoDOM(contentElement, {includeCommonStyles: true});
      const hostWidgetEl = contentElement.querySelector<HTMLElement>('devtools-widget');
      assert.exists(hostWidgetEl?.shadowRoot);
      const invokeButton = hostWidgetEl.shadowRoot.querySelector<HTMLElement>('.object-value-calculate-value-button');
      assert.exists(invokeButton);
      invokeButton.click();
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const stringSpan = hostWidgetEl.shadowRoot.querySelector<HTMLElement>('.object-value-string');
      assert.exists(stringSpan);
      assert.strictEqual(getComputedStyle(stringSpan).whiteSpace, 'nowrap');
    });

    it('sorts sparse numeric columns as strings rather than treating missing cells as zero', () => {
      const tableView = createTableMessageView([
        {
          name: '0',
          type: Protocol.Runtime.PropertyPreviewType.Object,
          value: 'Object',
          valuePreview: {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            overflow: false,
            properties: [{name: 'a', type: Protocol.Runtime.PropertyPreviewType.Number, value: '10'}],
          },
        },
        {
          name: '1',
          type: Protocol.Runtime.PropertyPreviewType.Object,
          value: 'Object',
          valuePreview: {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            overflow: false,
            properties: [{name: 'b', type: Protocol.Runtime.PropertyPreviewType.Number, value: '2'}],
          },
        },
        {
          name: '2',
          type: Protocol.Runtime.PropertyPreviewType.Object,
          value: 'Object',
          valuePreview: {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            overflow: false,
            properties: [{name: 'a', type: Protocol.Runtime.PropertyPreviewType.Number, value: '2'}],
          },
        },
      ]);

      tableView.contentElement();
      const dataGrid = tableView.getDataGridForTest();
      assert.exists(dataGrid);
      const nodes = dataGrid.rootNode().children;
      assert.isUndefined(nodes[1].data['1']);

      dataGrid.markColumnAsSortedBy('1', DataGrid.DataGrid.Order.Ascending);
      dataGrid.dispatchEventToListeners(DataGrid.DataGrid.Events.SORTING_CHANGED);

      // StringComparator sorts '10' before '2' (lexicographically) and undefined last, unlike NumericComparator (0, 2, 10).
      assert.deepEqual(
          dataGrid.rootNode().children.map(n => n.data['1']),
          ['10', '2', undefined],
      );
    });

    it('populates accessor cell data initially and updates it when the getter is invoked', async () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const callFunctionStub = sinon.stub(SDK.RemoteObject.RemoteObjectImpl.prototype, 'callFunction').resolves({
        object: SDK.RemoteObject.RemoteObject.fromLocalObject('resolved-val'),
        wasThrown: false,
      });

      const tableView =
          createTableMessageView([{
                                   name: '0',
                                   type: Protocol.Runtime.PropertyPreviewType.Object,
                                   value: 'Object',
                                   valuePreview: {
                                     type: Protocol.Runtime.ObjectPreviewType.Object,
                                     overflow: false,
                                     properties: [{name: 'x', type: Protocol.Runtime.PropertyPreviewType.Accessor}],
                                   },
                                 }],
                                 runtimeModel);

      const messageEl = tableView.toMessageElement();
      renderElementIntoDOM(messageEl);
      await UI.Widget.Widget.allUpdatesComplete;

      const dataGrid = tableView.getDataGridForTest();
      assert.exists(dataGrid);
      const node = dataGrid.rootNode().children[0];
      assert.strictEqual(node.data['1'], '(...)');
      assert.include(node.nodeAccessibleText, 'x: (...)');

      const invokeButton = dataGrid.element.querySelector<HTMLElement>('.object-value-calculate-value-button');
      assert.exists(invokeButton);
      invokeButton.click();
      await Promise.resolve();
      await UI.Widget.Widget.allUpdatesComplete;

      sinon.assert.calledOnce(callFunctionStub);
      assert.strictEqual(node.data['1'], '\'resolved-val\'');
      assert.include(node.nodeAccessibleText, 'x: \'resolved-val\'');
      messageEl.remove();
    });

    it('preserves dataGrid and does not throw when updateMessageElement is called after mounting', async () => {
      const tableView = createTableMessageView([
        {
          name: '0',
          type: Protocol.Runtime.PropertyPreviewType.Object,
          value: 'Object',
          valuePreview: {
            type: Protocol.Runtime.ObjectPreviewType.Object,
            overflow: false,
            properties: [{name: 'k', type: Protocol.Runtime.PropertyPreviewType.String, value: 'v'}],
          },
        },
      ]);

      const messageEl = tableView.toMessageElement();
      renderElementIntoDOM(messageEl);
      await UI.Widget.Widget.allUpdatesComplete;
      const originalDataGrid = tableView.getDataGridForTest();
      assert.exists(originalDataGrid);

      assert.doesNotThrow(() => tableView.updateMessageElement());
      await UI.Widget.Widget.allUpdatesComplete;
      assert.strictEqual(tableView.getDataGridForTest(), originalDataGrid);
      assert.include(tableView.contentElement().deepTextContent(), 'v');
      messageEl.remove();
    });
  });

  describe('content box rendering', () => {
    it('reverts and reapplies search highlights across content box re-renders', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          'hello world',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: ['hello world'],
            timestamp: 1700000000000,
          },
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      const el = message.toMessageElement();

      message.setSearchRegex(/hello/gi);
      assert.strictEqual(message.searchCount(), 1);
      assert.lengthOf(el.querySelectorAll('.highlighted-search-result'), 1);

      const timestampsSetting = Common.Settings.Settings.instance().resolve(
          Settings.ConsoleSettings.consoleTimestampsEnabledSettingDescriptor);
      timestampsSetting.set(true);
      try {
        message.updateTimestamp();
        assert.exists(el.querySelector('.console-timestamp'));
        assert.strictEqual(message.searchCount(), 1);
        const highlights = el.querySelectorAll('.highlighted-search-result');
        assert.lengthOf(highlights, 1);
        assert.strictEqual(highlights[0].textContent, 'hello');
        assert.include(el.querySelector('.console-message-text')?.textContent ?? '', 'hello world');
      } finally {
        timestampsSetting.set(false);
      }
    });

    it('renders message-level icons and removes them on updateMessageElement when no longer applicable', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);

      const warnRaw = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Warning,
          'warn text',
          {type: Protocol.Runtime.ConsoleAPICalledEventType.Warning, parameters: ['warn text']},
      );
      const {message: warnMsg} = createConsoleViewMessageWithStubDeps(warnRaw);
      const warnEl = warnMsg.toMessageElement();
      const warnIcon = warnEl.querySelector('devtools-icon.message-level-icon');
      assert.exists(warnIcon);
      assert.strictEqual(warnIcon.getAttribute('name'), 'warning-filled');

      warnRaw.level = Protocol.Log.LogEntryLevel.Info;
      warnMsg.updateMessageElement();
      assert.isNull(warnEl.querySelector('devtools-icon.message-level-icon'));

      const errRaw = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Error,
          'err text',
          {type: Protocol.Runtime.ConsoleAPICalledEventType.Error, parameters: ['err text']},
      );
      const errIcon = createConsoleViewMessageWithStubDeps(errRaw).message.toMessageElement().querySelector(
          'devtools-icon.message-level-icon');
      assert.exists(errIcon);
      assert.strictEqual(errIcon.getAttribute('name'), 'cross-circle-filled');

      const logpointRaw = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          'logpoint text',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: ['logpoint text'],
            stackTrace: createStackTrace([
              `SCRIPT_ID::foo::${SDK.DebuggerModel.LOGPOINT_SOURCE_URL}::1::1`,
              'SCRIPT_ID::bar::https://example.com/a.js::1::1',
            ]),
          },
      );
      const logpointIcon = createConsoleViewMessageWithStubDeps(logpointRaw)
                               .message.toMessageElement()
                               .querySelector('devtools-icon.message-level-icon');
      assert.exists(logpointIcon);
      assert.strictEqual(logpointIcon.getAttribute('name'), 'console-logpoint');
    });

    it('renders ConsoleCommandResult with command-result class and icon', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Protocol.Log.LogEntrySource.Javascript,
          Protocol.Log.LogEntryLevel.Info,
          '42',
          {
            type: SDK.ConsoleModel.FrontendMessageType.Result,
            parameters: [{type: Protocol.Runtime.RemoteObjectType.Number, value: 42, description: '42'}],
          },
      );
      const linkifier = sinon.createStubInstance(Components.Linkifier.Linkifier);
      const requestResolver = sinon.createStubInstance(Logs.RequestResolver.RequestResolver);
      const issueResolver = sinon.createStubInstance(IssuesManager.IssueResolver.IssueResolver);
      const resultMsg = new Console.ConsoleViewMessage.ConsoleCommandResult(rawMessage, linkifier, requestResolver,
                                                                            issueResolver, () => {});
      const el = resultMsg.toMessageElement();

      const contentEl = el.querySelector('.console-message');
      assert.exists(contentEl);
      assert.isTrue(contentEl.classList.contains('console-user-command-result'));
      const icon = contentEl.querySelector('devtools-icon.command-result-icon');
      assert.exists(icon);
      assert.strictEqual(icon.getAttribute('name'), 'chevron-left-dot');
    });

    it('places .console-message directly after .nesting-level-marker without a wrapper element', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const rawMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          'nested log',
          {type: Protocol.Runtime.ConsoleAPICalledEventType.Log, parameters: ['nested log']},
      );
      const {message} = createConsoleViewMessageWithStubDeps(rawMessage);
      message.setInSimilarGroup(true, false);
      const el = message.toMessageElement();

      const marker = el.querySelector('.nesting-level-marker');
      assert.exists(marker);
      assert.isTrue(marker.nextElementSibling?.classList.contains('console-message'));
    });
  });

  describe('exporting console messages', () => {
    const SCRIPT_URL = 'http://localhost:8000/devtools/console/console-export.js';
    const SCRIPT_ID = '1' as Protocol.Runtime.ScriptId;
    const EXECUTION_CONTEXT_ID = 1 as Protocol.Runtime.ExecutionContextId;
    const NON_URL = 'foo';
    const URL = 'www.chromium.org';
    const LONG_NON_URL =
        'baaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaar';
    const LONG_URL =
        'www.loooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooongurl.com';

    async function renderConsoleCalls(
        calls: Array<{
          type: Protocol.Runtime.ConsoleAPICalledEventType,
          text: string,
          lineNumber: number,
          timestamp: number,
          includeCallerFrame?: boolean,
        }>,
        linkifier: Components.Linkifier.Linkifier,
        ): Promise<Console.ConsoleViewMessage.ConsoleViewMessage[]> {
      env.universe.settings.resolve(Settings.ConsoleSettings.consoleTraceExpandSettingDescriptor).set(true);
      const connection = new MockCDPConnection([]);
      mockResourceTree(connection);
      const target = env.universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);
      void env.universe.debuggerWorkspaceBinding;
      linkifier.targetAdded(target);

      const rawMessages: SDK.ConsoleModel.ConsoleMessage[] = [];
      env.universe.targetManager.addModelListener(
          SDK.ConsoleModel.ConsoleModel,
          SDK.ConsoleModel.Events.MessageAdded,
          event => rawMessages.push(event.data),
      );

      connection.dispatchEvent(
          'Runtime.executionContextCreated',
          {
            context: {
              id: EXECUTION_CONTEXT_ID,
              origin: 'http://localhost:8000',
              name: 'top',
              uniqueId: 'top',
              auxData: {isDefault: true, frameId: MAIN_FRAME_ID},
            },
          },
          target.sessionId,
      );
      connection.dispatchEvent(
          'Debugger.scriptParsed',
          {
            scriptId: SCRIPT_ID,
            url: SCRIPT_URL,
            startLine: 0,
            startColumn: 0,
            endLine: 40,
            endColumn: 0,
            executionContextId: EXECUTION_CONTEXT_ID,
            hash: '',
            buildId: '',
            executionContextAuxData: {isDefault: true},
          },
          target.sessionId,
      );

      for (const call of calls) {
        const frames = [`${SCRIPT_ID}::log::${SCRIPT_URL}::${call.lineNumber}::16`];
        if (call.includeCallerFrame) {
          frames.push(`${SCRIPT_ID}::::${SCRIPT_URL}::28::4`);
        }
        connection.dispatchEvent(
            'Runtime.consoleAPICalled',
            {
              type: call.type,
              args: [{type: Protocol.Runtime.RemoteObjectType.String, value: call.text}],
              executionContextId: EXECUTION_CONTEXT_ID,
              timestamp: call.timestamp,
              stackTrace: createStackTrace(frames),
            },
            target.sessionId,
        );
      }

      const requestResolver = sinon.createStubInstance(Logs.RequestResolver.RequestResolver);
      const issuesResolver = sinon.createStubInstance(IssuesManager.IssueResolver.IssueResolver);
      const viewMessages =
          rawMessages.map(rawMessage => new Console.ConsoleViewMessage.ConsoleViewMessage(
                              rawMessage, linkifier, requestResolver, issuesResolver, /* onResize */ () => {}));
      for (const message of viewMessages) {
        renderElementIntoDOM(message.toMessageElement(), {allowMultipleChildren: true});
      }
      await Promise.all(viewMessages.map(message => message.formatErrorStackPromiseForTest()));
      await env.universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      return viewMessages;
    }

    it('truncates long URLs in rendered messages while preserving full URLs in toExportString()', async () => {
      const linkifier = new Components.Linkifier.Linkifier();
      try {
        const viewMessages = await renderConsoleCalls(
            [
              {type: Protocol.Runtime.ConsoleAPICalledEventType.Log, text: NON_URL, lineNumber: 20, timestamp: 1},
              {type: Protocol.Runtime.ConsoleAPICalledEventType.Log, text: URL, lineNumber: 21, timestamp: 2},
              {type: Protocol.Runtime.ConsoleAPICalledEventType.Log, text: LONG_NON_URL, lineNumber: 22, timestamp: 3},
              {type: Protocol.Runtime.ConsoleAPICalledEventType.Log, text: LONG_URL, lineNumber: 23, timestamp: 4},
              {
                type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
                text: `${URL} ${LONG_URL} ${NON_URL} ${LONG_NON_URL} ${URL} ${LONG_URL}`,
                lineNumber: 24,
                timestamp: 5,
              },
            ],
            linkifier,
        );

        assert.deepEqual(
            viewMessages.map(message => message.element().deepTextContent().replace(/\u200b/g, '')),
            [
              'console-export.js:21 foo',
              'console-export.js:22 www.chromium.org',
              'console-export.js:23 baaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaar',
              'console-export.js:24 www.loooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooo…ooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooongurl.com',
              'console-export.js:25 www.chromium.org www.loooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooo…ooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooongurl.com foo baaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaar www.chromium.org www.loooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooo…ooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooongurl.com',
            ],
        );

        assert.deepEqual(
            viewMessages.map(message => message.toExportString()),
            [
              'console-export.js:21 foo',
              'console-export.js:22 www.chromium.org',
              'console-export.js:23 baaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaar',
              'console-export.js:24 www.loooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooongurl.com',
              'console-export.js:25 www.chromium.org www.loooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooongurl.com foo baaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaar www.chromium.org www.loooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooongurl.com',
            ],
        );
      } finally {
        linkifier.dispose();
      }
    });

    it('includes stack traces in rendered messages and toExportString() for console.trace and console.error', async () => {
      const linkifier = new Components.Linkifier.Linkifier();
      try {
        const viewMessages = await renderConsoleCalls(
            [
              {
                type: Protocol.Runtime.ConsoleAPICalledEventType.Trace,
                text: 'My important trace',
                lineNumber: 25,
                timestamp: 6,
                includeCallerFrame: true,
              },
              {
                type: Protocol.Runtime.ConsoleAPICalledEventType.Error,
                text: 'My error',
                lineNumber: 26,
                timestamp: 7,
                includeCallerFrame: true,
              },
            ],
            linkifier,
        );

        assert.deepEqual(
            viewMessages.map(message => message.element().deepTextContent().replace(/\u200b/g, '')),
            [
              'console-export.js:26 My important trace\nlog @ console-export.js:26\n(anonymous) @ console-export.js:29',
              'console-export.js:27 My error\nlog @ console-export.js:27\n(anonymous) @ console-export.js:29',
            ],
        );

        assert.deepEqual(
            viewMessages.map(message => message.toExportString()),
            [
              'console-export.js:26 My important trace\nlog @ console-export.js:26\n(anonymous) @ console-export.js:29',
              'console-export.js:27 My error\nlog @ console-export.js:27\n(anonymous) @ console-export.js:29',
            ],
        );
      } finally {
        linkifier.dispose();
      }
    });
  });

  describe('uncaught exceptions in eval', () => {
    it('renders sourceURL and anonymous eval stack traces with async setTimeout parents', async () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);

      const withSourceUrlStack = createStackTrace([
        '8::b::evalURL.js::4::20',
        '8::a::evalURL.js::9::14',
        '8::evalSource::evalURL.js::12::10',
        '8::eval::evalURL.js::13::8',
        '6::::::33::33',
      ]);
      withSourceUrlStack.parent = {
        description: 'setTimeout',
        ...createStackTrace([
          '6::doEvalWithSourceURL::::33::10',
          '7::::test://evaluations/1/eval-helper.js::43::0',
        ]),
      };
      const withSourceUrlError = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        subtype: Protocol.Runtime.RemoteObjectSubtype.Error,
        className: 'Error',
        description: [
          'Error: Exception in eval:with sourceURL',
          '    at b (evalURL.js:5:21)',
          '    at a (evalURL.js:10:15)',
          '    at evalSource (evalURL.js:13:11)',
          '    at eval (evalURL.js:14:9)',
          '    at eval (<anonymous>)',
          '    at <anonymous>:34:34',
        ].join('\n'),
        objectId: 'err-1' as Protocol.Runtime.RemoteObjectId,
      });
      const withSourceUrlExceptionDetails: Protocol.Runtime.ExceptionDetails = {
        exceptionId: 1,
        text: 'Uncaught',
        lineNumber: 4,
        columnNumber: 20,
        scriptId: '8' as Protocol.Runtime.ScriptId,
        url: 'evalURL.js',
        stackTrace: withSourceUrlStack,
      };
      const withSourceUrlRaw = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Protocol.Log.LogEntrySource.Javascript,
          Protocol.Log.LogEntryLevel.Error,
          'Uncaught Error: Exception in eval:with sourceURL',
          {
            url: Platform.DevToolsPath.urlString`evalURL.js`,
            line: 4,
            column: 20,
            scriptId: '8' as Protocol.Runtime.ScriptId,
            parameters: [SDK.RemoteObject.RemoteObject.fromLocalObject('Uncaught'), withSourceUrlError],
            stackTrace: withSourceUrlStack,
            timestamp: 1,
            exceptionDetails: withSourceUrlExceptionDetails,
          },
      );

      const anonymousStack = createStackTrace([
        '10::b::::4::20',
        '10::a::::9::14',
        '10::evalSource::::12::10',
        '10::eval::::13::8',
        '6::::::39::33',
      ]);
      anonymousStack.parent = {
        description: 'setTimeout',
        ...createStackTrace([
          '6::doAnonymousEvalWith::::39::10',
          '9::::test://evaluations/2/eval-helper.js::46::0',
        ]),
      };
      const anonymousError = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        subtype: Protocol.Runtime.RemoteObjectSubtype.Error,
        className: 'Error',
        description: [
          'Error: Exception in eval:anonymous',
          '    at b (eval at <anonymous> (http://example.com/inspected-page.html:40:34), <anonymous>:5:21)',
          '    at a (eval at <anonymous> (http://example.com/inspected-page.html:40:34), <anonymous>:10:15)',
          '    at evalSource (eval at <anonymous> (http://example.com/inspected-page.html:40:34), <anonymous>:13:11)',
          '    at eval (eval at <anonymous> (http://example.com/inspected-page.html:40:34), <anonymous>:14:9)',
          '    at eval (<anonymous>)',
          '    at <anonymous>:40:34',
        ].join('\n'),
        objectId: 'err-2' as Protocol.Runtime.RemoteObjectId,
      });
      const anonymousExceptionDetails: Protocol.Runtime.ExceptionDetails = {
        exceptionId: 2,
        text: 'Uncaught',
        lineNumber: 4,
        columnNumber: 20,
        scriptId: '10' as Protocol.Runtime.ScriptId,
        stackTrace: anonymousStack,
      };
      const anonymousRaw = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Protocol.Log.LogEntrySource.Javascript,
          Protocol.Log.LogEntryLevel.Error,
          'Uncaught Error: Exception in eval:anonymous',
          {
            line: 4,
            column: 20,
            scriptId: '10' as Protocol.Runtime.ScriptId,
            parameters: [SDK.RemoteObject.RemoteObject.fromLocalObject('Uncaught'), anonymousError],
            stackTrace: anonymousStack,
            timestamp: 2,
            exceptionDetails: anonymousExceptionDetails,
          },
      );

      const evalOrigin = stubFrame<StackTrace.StackTrace.ParsedErrorStackFrame>({
        name: '<anonymous>',
        url: 'http://example.com/inspected-page.html',
        line: 39,
        column: 33,
      });
      const createSymbolizedErrorStub = sinon.stub(env.universe.debuggerWorkspaceBinding, 'createSymbolizedError');
      createSymbolizedErrorStub.withArgs(withSourceUrlError, withSourceUrlExceptionDetails)
          .resolves(new Bindings.SymbolizedError.SymbolizedErrorObject(
              'Error: Exception in eval:with sourceURL',
              StubParsedErrorStackTrace.create([
                {name: 'b', url: 'evalURL.js', line: 4, column: 20},
                {name: 'a', url: 'evalURL.js', line: 9, column: 14},
                {name: 'evalSource', url: 'evalURL.js', line: 12, column: 10},
                {name: 'eval', url: 'evalURL.js', line: 13, column: 8},
                {name: 'eval', url: ''},
                {name: '', url: '<anonymous>', line: 33, column: 33},
              ]),
              null,
              ));
      createSymbolizedErrorStub.withArgs(anonymousError, anonymousExceptionDetails)
          .resolves(new Bindings.SymbolizedError.SymbolizedErrorObject(
              'Error: Exception in eval:anonymous',
              StubParsedErrorStackTrace.create([
                {name: 'b', url: '<anonymous>', line: 4, column: 20, isEval: true, evalOrigin},
                {name: 'a', url: '<anonymous>', line: 9, column: 14, isEval: true, evalOrigin},
                {name: 'evalSource', url: '<anonymous>', line: 12, column: 10, isEval: true, evalOrigin},
                {name: 'eval', url: '<anonymous>', line: 13, column: 8, isEval: true, evalOrigin},
                {name: 'eval', url: ''},
                {name: '', url: '<anonymous>', line: 39, column: 33},
              ]),
              null,
              ));

      const createStackTraceStub =
          sinon.stub(env.universe.debuggerWorkspaceBinding, 'createStackTraceFromProtocolRuntime');
      createStackTraceStub.withArgs(withSourceUrlStack, target)
          .resolves(StubStackTrace.create(
              [
                'evalURL.js:b:4:20',
                'evalURL.js:a:9:14',
                'evalURL.js:evalSource:12:10',
                'evalURL.js:eval:13:8',
                'debugger:///VM6::33:33',
              ],
              [{
                description: 'setTimeout',
                frames: [
                  'debugger:///VM6:doEvalWithSourceURL:33:10',
                  'test://evaluations/1/eval-helper.js::43:0',
                ],
              }],
              ));
      createStackTraceStub.withArgs(anonymousStack, target)
          .resolves(StubStackTrace.create(
              [
                'debugger:///VM10:b:4:20',
                'debugger:///VM10:a:9:14',
                'debugger:///VM10:evalSource:12:10',
                'debugger:///VM10:eval:13:8',
                'debugger:///VM6::39:33',
              ],
              [{
                description: 'setTimeout',
                frames: [
                  'debugger:///VM6:doAnonymousEvalWith:39:10',
                  'test://evaluations/2/eval-helper.js::46:0',
                ],
              }],
              ));

      const withSourceUrlView = createConsoleViewMessageWithStubDeps(withSourceUrlRaw);
      const anonymousView = createConsoleViewMessageWithStubDeps(anonymousRaw);
      const viewMessages = [withSourceUrlView.message, anonymousView.message];
      for (const message of viewMessages) {
        renderElementIntoDOM(message.toMessageElement(), {allowMultipleChildren: true});
      }
      await Promise.all(viewMessages.map(message => message.formatErrorStackPromiseForTest()));
      await UI.Widget.Widget.allUpdatesComplete;

      sinon.assert.calledOnceWithExactly(
          withSourceUrlView.linkifier.linkifyScriptLocation,
          target,
          '8' as Protocol.Runtime.ScriptId,
          Platform.DevToolsPath.urlString`evalURL.js`,
          4,
          {columnNumber: 20, userMetric: undefined},
      );
      sinon.assert.calledOnceWithExactly(
          anonymousView.linkifier.linkifyScriptLocation,
          target,
          '10' as Protocol.Runtime.ScriptId,
          Platform.DevToolsPath.EmptyUrlString,
          4,
          {columnNumber: 20, userMetric: undefined},
      );
      sinon.assert.calledTwice(createSymbolizedErrorStub);
      sinon.assert.calledTwice(createStackTraceStub);

      for (const message of viewMessages) {
        assert.isTrue(message.isExpandableTrace());
        message.setTraceExpanded(true);
      }
      await UI.Widget.Widget.allUpdatesComplete;

      const actual = viewMessages.map(message => message.element().deepTextContent().replace(/\u200b/g, ''));
      assert.deepEqual(
          actual[0].split('\n'),
          [
            'Uncaught Error: Exception in eval:with sourceURL',
            '    at b (evalURL.js:5:21)',
            '    at a (evalURL.js:10:15)',
            '    at evalSource (evalURL.js:13:11)',
            '    at eval (evalURL.js:14:9)',
            '    at eval (<anonymous>)',
            '    at <anonymous>:34:34',
            'b @ evalURL.js:5',
            'a @ evalURL.js:10',
            'evalSource @ evalURL.js:13',
            'eval @ evalURL.js:14',
            '(anonymous) @ debugger:///VM6:34',
            'setTimeout',
            'doEvalWithSourceURL @ debugger:///VM6:34',
            '(anonymous) @ test://evaluations/1/eval-helper.js:44',
          ],
      );
      assert.deepEqual(
          actual[1].split('\n'),
          [
            'Uncaught Error: Exception in eval:anonymous',
            '    at b (eval at <anonymous> (example.com/inspected-page.html:40:34), <anonymous>:5:21)',
            '    at a (eval at <anonymous> (example.com/inspected-page.html:40:34), <anonymous>:10:15)',
            '    at evalSource (eval at <anonymous> (example.com/inspected-page.html:40:34), <anonymous>:13:11)',
            '    at eval (eval at <anonymous> (example.com/inspected-page.html:40:34), <anonymous>:14:9)',
            '    at eval (<anonymous>)',
            '    at <anonymous>:40:34',
            'b @ debugger:///VM10:5',
            'a @ debugger:///VM10:10',
            'evalSource @ debugger:///VM10:13',
            'eval @ debugger:///VM10:14',
            '(anonymous) @ debugger:///VM6:40',
            'setTimeout',
            'doAnonymousEvalWith @ debugger:///VM6:40',
            '(anonymous) @ test://evaluations/2/eval-helper.js:47',
          ],
      );
    });
  });
});
