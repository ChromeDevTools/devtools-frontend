// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import type * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import {getAxeViolations} from '../../testing/AxeHelpers.js';
import {renderElementIntoDOM, setTestUniverseForWidgets} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {dispatchEvent} from '../../testing/MockConnection.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {beforeEachWithTeardown} from '../../testing/TestTeardown.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import * as Elements from './elements.js';

const {EventListenersWidget, DispatchFilterBy} = Elements.EventListenersWidget;

describe('EventListenersWidget', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let target: SDK.Target.Target;

  beforeEach(() => {
    target = createTarget();
  });

  async function setup() {
    const view = createViewFunctionStub(EventListenersWidget);
    const widget = new EventListenersWidget(view);
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    widget.markAsRoot();
    widget.show(container);
    await view.nextInput;
    return view;
  }

  it('updates on filter change from both programmatic setting change and UI event', async () => {
    const view = await setup();
    const dispatchFilterTypeSetting =
        Common.Settings.Settings.instance().settingForTest('event-listener-dispatch-filter-type');
    // Trigger update via setting change listener.
    dispatchFilterTypeSetting.set(DispatchFilterBy.Blocking);
    let input = await view.nextInput;
    assert.strictEqual(input.selectedDispatchFilter, DispatchFilterBy.Blocking);
    assert.isFalse(input.filter.showPassive);
    assert.isTrue(input.filter.showBlocking);

    // Trigger update via the view's event handler.
    input.onDispatchFilterTypeChange(DispatchFilterBy.Passive);
    input = await view.nextInput;
    assert.strictEqual(input.selectedDispatchFilter, DispatchFilterBy.Passive);
    assert.isTrue(input.filter.showPassive);
    assert.isFalse(input.filter.showBlocking);
  });

  it('updates on framework listeners setting change', async () => {
    const view = await setup();
    const showFrameworkListenersSetting = Common.Settings.Settings.instance().resolve(
        SettingsUI.ElementsSettings.showFrameworkListenersSettingDescriptor);
    showFrameworkListenersSetting.set(false);
    let input = await view.nextInput;
    assert.isFalse(input.filter.showFramework);

    showFrameworkListenersSetting.set(true);
    input = await view.nextInput;
    assert.isTrue(input.filter.showFramework);
  });

  it('updates on ancestor setting change', async () => {
    const view = await setup();
    const showForAncestorsSetting = Common.Settings.Settings.instance().resolve(
        SettingsUI.ElementsSettings.showEventListenersForAncestorsSettingDescriptor);

    const domModel = target.model(SDK.DOMModel.DOMModel);
    assert.exists(domModel);
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);

    const grandParent = new SDK.DOMModel.DOMNode(domModel);
    const parent = new SDK.DOMModel.DOMNode(domModel);
    parent.parentNode = grandParent;
    const node = new SDK.DOMModel.DOMNode(domModel);
    node.parentNode = parent;

    const nodeRemoteObject = sinon.createStubInstance(SDK.RemoteObject.RemoteObject);
    const parentRemoteObject = sinon.createStubInstance(SDK.RemoteObject.RemoteObject);
    const grandParentRemoteObject = sinon.createStubInstance(SDK.RemoteObject.RemoteObject);
    const windowRemoteObject = sinon.createStubInstance(SDK.RemoteObject.RemoteObject);

    sinon.stub(node, 'resolveToObject').withArgs('event-listeners-panel').resolves(nodeRemoteObject);
    sinon.stub(parent, 'resolveToObject').withArgs('event-listeners-panel').resolves(parentRemoteObject);
    sinon.stub(grandParent, 'resolveToObject').withArgs('event-listeners-panel').resolves(grandParentRemoteObject);
    const executionContext = sinon.createStubInstance(SDK.RuntimeModel.ExecutionContext);
    executionContext.evaluateWithSelectedFrameFallback.resolves({object: windowRemoteObject});
    sinon.stub(runtimeModel, 'executionContexts').returns([executionContext]);

    // Set flavor, which will trigger an update.
    showForAncestorsSetting.set(false);
    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
    let input = await view.nextInput;
    assert.deepEqual(input.eventListenerObjects, [nodeRemoteObject]);

    showForAncestorsSetting.set(true);
    input = await view.nextInput;
    assert.deepEqual(
        input.eventListenerObjects,
        [nodeRemoteObject, parentRemoteObject, grandParentRemoteObject, windowRemoteObject]);
  });

  it('updates on node change', async () => {
    const view = await setup();
    const domModel = target.model(SDK.DOMModel.DOMModel);
    assert.exists(domModel);
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);

    const node1 = new SDK.DOMModel.DOMNode(domModel);
    const node1RemoteObject = sinon.createStubInstance(SDK.RemoteObject.RemoteObject);
    sinon.stub(node1, 'resolveToObject').withArgs('event-listeners-panel').resolves(node1RemoteObject);

    const windowRemoteObject = sinon.createStubInstance(SDK.RemoteObject.RemoteObject);
    const executionContext = sinon.createStubInstance(SDK.RuntimeModel.ExecutionContext);
    executionContext.evaluateWithSelectedFrameFallback.resolves({object: windowRemoteObject});
    sinon.stub(runtimeModel, 'executionContexts').returns([executionContext]);

    Common.Settings.Settings.instance()
        .resolve(SettingsUI.ElementsSettings.showEventListenersForAncestorsSettingDescriptor)
        .set(true);
    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node1);
    const input = await view.nextInput;
    assert.deepEqual(input.eventListenerObjects, [node1RemoteObject, windowRemoteObject]);
  });
});

describe('EventListenersWidget accessibility', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let universe: TestUniverse|undefined;

  beforeEachWithTeardown(
      () => {
        universe = new TestUniverse();
        setTestUniverseForWidgets(universe);
        UI.ActionRegistration.maybeRemoveActionExtension('elements.refresh-event-listeners');
        UI.ActionRegistration.registerActionExtension({
          category: UI.ActionRegistration.ActionCategory.ELEMENTS,
          actionId: 'elements.refresh-event-listeners',
          title: () => 'Refresh' as Platform.UIString.LocalizedString,
          iconClass: UI.ActionRegistration.IconClass.REFRESH,
        });
        const actionRegistry = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});
        UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry});
      },
      () => {
        universe?.dispose();
        universe = undefined;
        UI.Context.Context.removeInstance();
        UI.ShortcutRegistry.ShortcutRegistry.removeInstance();
        UI.ActionRegistry.ActionRegistry.removeInstance();
        UI.ActionRegistration.maybeRemoveActionExtension('elements.refresh-event-listeners');
      });

  async function waitForChildView(widget: UI.Widget.Widget): Promise<void> {
    const childWidgetElement = widget.contentElement.querySelector('devtools-widget');
    assert.exists(childWidgetElement);
    const childWidget = UI.Widget.Widget.get(childWidgetElement);
    assert.exists(childWidget);
    await childWidget.updateComplete;
  }

  async function renderEventListenersWidget(): Promise<InstanceType<typeof EventListenersWidget>> {
    const widget = EventListenersWidget.instance({forceNew: true});
    renderElementIntoDOM(widget, {includeCommonStyles: true, width: 600, height: 400});
    await widget.updateComplete;
    await waitForChildView(widget);
    return widget;
  }

  it('has no axe-core violations on the event listeners widget', async () => {
    const widget = await renderEventListenersWidget();

    assert.include(widget.contentElement.textContent ?? '', 'No event listeners');
    const violations = await getAxeViolations(widget.contentElement);
    assert.isEmpty(violations);
  });

  it('has no axe-core violations on the toolbar after updating', async () => {
    const widget = await renderEventListenersWidget();

    widget.requestUpdate();
    await widget.updateComplete;
    await waitForChildView(widget);

    const toolbarElement = widget.contentElement.querySelector('devtools-toolbar');
    assert.exists(toolbarElement);
    assert.exists(toolbarElement.querySelector('devtools-button'));
    assert.exists(toolbarElement.querySelector('select.dispatch-filter'));
    const violations = await getAxeViolations(toolbarElement);
    assert.isEmpty(violations);
  });

  it('has no axe-core violations when displaying listeners for a node in a frame', async () => {
    assert.exists(universe);
    const frameId = 'main-frame' as Protocol.Page.FrameId;
    const scriptId = '1' as Protocol.Runtime.ScriptId;
    const connection = new MockCDPConnection();
    connection.setSuccessHandler('DOM.resolveNode', params => {
      if (params?.nodeId === 1) {
        return {
          object: {
            type: Protocol.Runtime.RemoteObjectType.Object,
            objectId: 'parent-obj' as Protocol.Runtime.RemoteObjectId,
            subtype: Protocol.Runtime.RemoteObjectSubtype.Node,
            className: 'HTMLHtmlElement',
            description: 'html',
          },
        };
      }
      return {
        object: {
          type: Protocol.Runtime.RemoteObjectType.Object,
          objectId: 'node-obj' as Protocol.Runtime.RemoteObjectId,
          subtype: Protocol.Runtime.RemoteObjectSubtype.Node,
          className: 'HTMLBodyElement',
          description: 'body',
        },
      };
    });
    connection.setSuccessHandler('Runtime.evaluate', () => ({
                                                       result: {
                                                         type: Protocol.Runtime.RemoteObjectType.Object,
                                                         objectId: 'win-obj' as Protocol.Runtime.RemoteObjectId,
                                                         className: 'Window',
                                                         description: 'Window',
                                                       },
                                                     }));
    connection.setSuccessHandler('DOMDebugger.getEventListeners', params => {
      if (params.objectId === 'node-obj') {
        return {
          listeners: [{
            type: 'click',
            useCapture: false,
            passive: false,
            once: false,
            scriptId,
            lineNumber: 10,
            columnNumber: 2,
            handler: {
              type: Protocol.Runtime.RemoteObjectType.Function,
              objectId: 'click-handler' as Protocol.Runtime.RemoteObjectId,
              className: 'Function',
              description: 'function onClick() {}',
            },
          }],
        };
      }
      if (params.objectId === 'parent-obj') {
        return {
          listeners: [{
            type: 'wheel',
            useCapture: true,
            passive: true,
            once: false,
            scriptId,
            lineNumber: 20,
            columnNumber: 2,
            handler: {
              type: Protocol.Runtime.RemoteObjectType.Function,
              objectId: 'wheel-handler' as Protocol.Runtime.RemoteObjectId,
              className: 'Function',
              description: 'function onWheel() {}',
            },
          }],
        };
      }
      return {listeners: []};
    });
    connection.setSuccessHandler('Runtime.callFunctionOn', () => ({
                                                             result: {
                                                               type: Protocol.Runtime.RemoteObjectType.Object,
                                                               objectId: 'fw-result' as Protocol.Runtime.RemoteObjectId,
                                                             },
                                                           }));
    connection.setSuccessHandler('Runtime.getProperties', () => ({result: []}));
    connection.setSuccessHandler('Runtime.releaseObjectGroup', () => ({}));

    const target = universe.createTarget({connection});
    const domModel = target.model(SDK.DOMModel.DOMModel);
    assert.exists(domModel);
    dispatchEvent(target, 'Runtime.executionContextCreated', {
      context: {
        id: 1 as Protocol.Runtime.ExecutionContextId,
        origin: 'https://example.com',
        name: '',
        uniqueId: 'ctx-1',
        auxData: {frameId, isDefault: true},
      },
    });
    dispatchEvent(target, 'Debugger.scriptParsed', {
      scriptId,
      url: 'https://example.com/listeners.js',
      startLine: 0,
      startColumn: 0,
      endLine: 30,
      endColumn: 0,
      executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
      hash: '',
      isLiveEdit: false,
      isModule: false,
      length: 100,
      buildId: '',
    });
    const htmlNode = SDK.DOMModel.DOMNode.create(domModel, null, false, {
      nodeId: 1 as Protocol.DOM.NodeId,
      backendNodeId: 1 as Protocol.DOM.BackendNodeId,
      nodeType: Node.ELEMENT_NODE,
      nodeName: 'HTML',
      localName: 'html',
      nodeValue: '',
      childNodeCount: 1,
      frameId,
      children: [{
        nodeId: 2 as Protocol.DOM.NodeId,
        backendNodeId: 2 as Protocol.DOM.BackendNodeId,
        nodeType: Node.ELEMENT_NODE,
        nodeName: 'BODY',
        localName: 'body',
        nodeValue: '',
        childNodeCount: 0,
      }],
    });
    const bodyNode = htmlNode.children()?.[0];
    assert.exists(bodyNode);
    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, bodyNode);

    const widget = await renderEventListenersWidget();

    assert.isNull(widget.contentElement.querySelector('.placeholder'));
    const tree = widget.contentElement.querySelector('devtools-tree');
    assert.exists(tree);
    tree.flushPendingUpdatesForTesting();
    await UI.Widget.Widget.allUpdatesComplete;

    const rootChildren = tree.getInternalTreeOutlineForTest().rootElement().children();
    assert.deepEqual(
        rootChildren.map(child => child.titleElement.textContent?.trim()),
        ['click', 'wheel'],
    );
    const [clickTreeElement, wheelTreeElement] = rootChildren;
    assert.exists(clickTreeElement);
    assert.exists(wheelTreeElement);
    assert.lengthOf(clickTreeElement.children(), 1);
    assert.lengthOf(wheelTreeElement.children(), 1);
    clickTreeElement.expand();
    wheelTreeElement.expand();
    await UI.Widget.Widget.allUpdatesComplete;

    const violations = await getAxeViolations(widget.contentElement);
    assert.isEmpty(violations);
  });
});
