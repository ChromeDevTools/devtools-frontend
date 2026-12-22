// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as SourceMapScopes from '../../models/source_map_scopes/source_map_scopes.js';
import * as StackTrace from '../../models/stack_trace/stack_trace.js';
import * as Workspace from '../../models/workspace/workspace.js';
import {getAxeViolations} from '../../testing/AxeHelpers.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {deinitializeGlobalVars} from '../../testing/EnvironmentHelpers.js';
import {expectCall, spyCall} from '../../testing/ExpectStubCall.js';
import {TestPlugin} from '../../testing/LanguagePluginHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockDebuggerBackend, parseScopeChain} from '../../testing/MockScopeChain.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {stubFrame} from '../../testing/StackTraceHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as ObjectUI from '../../ui/legacy/components/object_ui/object_ui.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Sources from './sources.js';

describe('ScopeChainSidebarPane', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let backend: MockDebuggerBackend;
  let target: SDK.Target.Target;
  let linkifier: Components.Linkifier.Linkifier|undefined;

  beforeEach(() => {
    backend = new MockDebuggerBackend();
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(backend.universe.debuggerWorkspaceBinding);
    sinon.stub(SourceMapScopes.ScopeChainResolver.ScopeChainResolver, 'instance')
        .returns(backend.universe.scopeChainResolver);
    sinon.stub(Workspace.Workspace.WorkspaceImpl, 'instance').returns(backend.universe.workspace);
    sinon.stub(SDK.TargetManager.TargetManager, 'instance').returns(backend.universe.targetManager);
    sinon.stub(Common.Settings.Settings, 'instance').returns(backend.universe.settings);
    target = backend.createTarget();
  });

  afterEach(async () => {
    linkifier?.dispose();
    linkifier = undefined;
    await deinitializeGlobalVars();
  });

  it('renders correctly with scope entries', async () => {
    const source = 'function f(a) { debugger } f(1)';
    const scopes = '          {              }';
    parseScopeChain(scopes);  // Verify it parses

    const functionScopeObject = backend.createSimpleRemoteObject([{name: 'a', value: 1}]);
    const callFrame = await backend.createCallFrame(
        target, {url: 'file:///tmp/example.js', content: source}, scopes, null, [functionScopeObject]);

    const pane = new Sources.ScopeChainSidebarPane.ScopeChainSidebarPane();
    renderElementIntoDOM(pane, {includeCommonStyles: true});

    const debuggableFrame = stubFrame<StackTrace.StackTrace.DebuggableFrame>({
      sdkFrame: callFrame,
      line: 0,
      column: 0,
    });

    const flavor = StackTrace.StackTrace.DebuggableFrameFlavor.for(debuggableFrame);

    const sidebarUpdated = expectCall(sinon.stub(pane, 'sidebarPaneUpdatedForTest'));
    pane.flavorChanged(flavor);
    await sidebarUpdated;
    await UI.Widget.Widget.allUpdatesComplete;
    const tree = pane.contentElement.querySelector('devtools-tree');
    tree?.getInternalTreeOutlineForTest().focus();
    await raf();
    await assertScreenshot('sources/scope-chain-sidebar-pane.png');
  });

  it('validates object property widgets are not readonly', async () => {
    const source = 'function f(a) { debugger } f(1)';
    const scopes = '          {              }';
    parseScopeChain(scopes);

    const functionScopeObject = backend.createSimpleRemoteObject([{name: 'a', value: 1}]);
    const callFrame = await backend.createCallFrame(
        target, {url: 'file:///tmp/example.js', content: source}, scopes, null, [functionScopeObject]);

    const view = createViewFunctionStub(Sources.ScopeChainSidebarPane.ScopeChainSidebarPane);
    const pane = new Sources.ScopeChainSidebarPane.ScopeChainSidebarPane(undefined, view);
    renderElementIntoDOM(pane.contentElement);

    const debuggableFrame = stubFrame<StackTrace.StackTrace.DebuggableFrame>({
      sdkFrame: callFrame,
      line: 0,
      column: 0,
    });

    const flavor = StackTrace.StackTrace.DebuggableFrameFlavor.for(debuggableFrame);

    pane.flavorChanged(flavor);

    await view.nextInput;
    // Wait for the scope chain update to trigger the view update.
    while (!view.input.scopeChain) {
      await view.nextInput;
    }

    const {scopeChain} = view.input;
    assert.exists(scopeChain);
    const localScope = scopeChain[0];
    assert.isFalse(localScope.objectTree.readOnly);
  });

  it('expands scope object tree recursively on recursive expand', async () => {
    const source = 'function f(a) { debugger } f(1)';
    const scopes = '          {              }';
    parseScopeChain(scopes);

    const functionScopeObject = backend.createSimpleRemoteObject([{name: 'a', value: 1}]);
    const callFrame = await backend.createCallFrame(target, {url: 'file:///tmp/example.js', content: source}, scopes,
                                                    null, [functionScopeObject]);

    const pane = new Sources.ScopeChainSidebarPane.ScopeChainSidebarPane();
    renderElementIntoDOM(pane);

    const debuggableFrame = stubFrame<StackTrace.StackTrace.DebuggableFrame>({
      sdkFrame: callFrame,
      line: 0,
      column: 0,
    });

    const flavor = StackTrace.StackTrace.DebuggableFrameFlavor.for(debuggableFrame);

    const sidebarUpdated = expectCall(sinon.stub(pane, 'sidebarPaneUpdatedForTest'));
    pane.flavorChanged(flavor);
    await sidebarUpdated;
    await UI.Widget.Widget.allUpdatesComplete;

    const tree = pane.contentElement.querySelector('devtools-tree');
    assert.exists(tree);
    const scopeElement = tree.getInternalTreeOutlineForTest().rootElement().firstChild();
    assert.exists(scopeElement);

    scopeElement.collapse();
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isFalse(scopeElement.expanded);

    const expandRecursivelySpy =
        sinon.spy(ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase.prototype, 'expandRecursively');
    const updateAfterExpand = spyCall(pane, 'performUpdate');
    await scopeElement.expandRecursively();
    await updateAfterExpand;
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    sinon.assert.calledOnce(expandRecursivelySpy);
    assert.isTrue(scopeElement.expanded);
    assert.strictEqual(scopeElement.childCount(), 2);
  });

  it('clears stale scope children when the scope chain updates while properties are loading', async () => {
    const source = 'function f(a) { debugger } f(1)';
    const scopes = '          {              }';
    parseScopeChain(scopes);

    const oldScopeObject = backend.createSimpleRemoteObject([{name: 'stack', value: 1}]);
    const callFrame = await backend.createCallFrame(target, {url: 'file:///tmp/example.js', content: source}, scopes,
                                                    null, [oldScopeObject]);

    const pane = new Sources.ScopeChainSidebarPane.ScopeChainSidebarPane();
    renderElementIntoDOM(pane);

    const debuggableFrame = stubFrame<StackTrace.StackTrace.DebuggableFrame>({
      sdkFrame: callFrame,
      line: 0,
      column: 0,
    });
    const flavor = StackTrace.StackTrace.DebuggableFrameFlavor.for(debuggableFrame);

    const initialUpdate = spyCall(pane, 'sidebarPaneUpdatedForTest');
    pane.flavorChanged(flavor);
    await initialUpdate;
    await UI.Widget.Widget.allUpdatesComplete;

    const tree = pane.contentElement.querySelector('devtools-tree');
    assert.exists(tree);
    const oldScopeElement = tree.getInternalTreeOutlineForTest().rootElement().firstChild();
    assert.exists(oldScopeElement);
    assert.strictEqual(oldScopeElement.listItemElement.getAttribute('aria-label'), 'Local');
    assert.isAbove(oldScopeElement.childCount(), 0);

    const pendingProperties = Promise.withResolvers<SDK.RemoteObject.GetPropertiesResult>();
    const pluginScope = new Bindings.DebuggerLanguagePlugins.SourceScope(callFrame, 0n, 'LOCAL', 'LOCAL', undefined,
                                                                         new TestPlugin('TestPlugin'));
    sinon.stub(pluginScope.object(), 'getAllProperties').returns(pendingProperties.promise);
    sinon.stub(backend.universe.debuggerWorkspaceBinding.pluginManager, 'resolveScopeChain').resolves([pluginScope]);

    try {
      const updated = spyCall(pane, 'sidebarPaneUpdatedForTest');
      callFrame.debuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.DebugInfoAttached, callFrame.script);
      await updated;
      tree.flushPendingUpdatesForTesting();

      const newScopeElement = tree.getInternalTreeOutlineForTest().rootElement().firstChild();
      assert.exists(newScopeElement);
      assert.notStrictEqual(newScopeElement, oldScopeElement);
      assert.strictEqual(newScopeElement.listItemElement.getAttribute('aria-label'), 'LOCAL');
      assert.strictEqual(newScopeElement.childCount(), 0);

      pendingProperties.resolve({
        properties: [new SDK.RemoteObject.RemoteObjectProperty(
            'localX0', new SDK.RemoteObject.LocalJSONObject(undefined), false, false, true, false)],
        internalProperties: [],
      });
      await UI.Widget.Widget.allUpdatesComplete;
      tree.flushPendingUpdatesForTesting();

      assert.strictEqual(newScopeElement.childCount(), 1);
      assert.strictEqual(
          newScopeElement.firstChild()?.listItemElement.getAttribute('data-object-property-name-for-test'), 'localX0');
    } finally {
      pendingProperties.resolve({properties: [], internalProperties: []});
    }
  });

  async function pauseWithHarmonyScopes(): Promise<SDK.DebuggerModel.CallFrame> {
    const script = await backend.addScript(target, {url: 'file:///tmp/harmony.js', content: 'debugger;'}, null);
    const scopeChain: Protocol.Debugger.Scope[] = [
      {
        type: Protocol.Debugger.ScopeType.Block,
        name: 'innerFunction',
        object: {
          ...backend.createSimpleRemoteObject([{name: 'block2', value: 2}]),
          className: 'Object',
          description: 'Object',
        },
      },
      {
        type: Protocol.Debugger.ScopeType.Catch,
        name: 'innerFunction',
        object: {
          ...backend.createSimpleRemoteObject([{name: 'e', value: 1}]),
          className: 'Object',
          description: 'Object',
        },
      },
      {
        type: Protocol.Debugger.ScopeType.Block,
        name: 'innerFunction',
        object: {
          ...backend.createSimpleRemoteObject([{name: 'block1', value: 1}]),
          className: 'Object',
          description: 'Object',
        },
      },
      {
        type: Protocol.Debugger.ScopeType.Local,
        name: 'innerFunction',
        object: {
          ...backend.createSimpleRemoteObject([{name: 'x', value: 2014}]),
          className: 'Object',
          description: 'Object',
        },
      },
      {
        type: Protocol.Debugger.ScopeType.Block,
        name: 'window.makeClosure',
        object: {
          ...backend.createSimpleRemoteObject([{name: 'makeClosureDeeperBlockVar', value: 3}]),
          className: 'Object',
          description: 'Object',
        },
      },
      {
        type: Protocol.Debugger.ScopeType.Closure,
        name: 'window.makeClosure',
        object: {
          ...backend.createSimpleRemoteObject([{name: 'n', value: 4}]),
          className: 'Object',
          description: 'Object',
        },
      },
      {
        type: Protocol.Debugger.ScopeType.Script,
        object: {
          ...backend.createSimpleRemoteObject([{name: 'globalScriptConst', value: 42}]),
          className: 'Object',
          description: 'Object',
        },
      },
      {
        type: Protocol.Debugger.ScopeType.Global,
        object: {
          type: Protocol.Runtime.RemoteObjectType.Object,
          className: 'Window',
          description: 'Window',
        },
      },
    ];
    backend.dispatchDebuggerPause(script, Protocol.Debugger.PausedEventReason.Other, 'innerFunction', scopeChain);
    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(debuggerModel);
    const callFrame = debuggerModel.debuggerPausedDetails()?.callFrames[0];
    assert.exists(callFrame);
    return callFrame;
  }

  it('auto-expands scopes through Local and keeps post-Local Block, Closure, Script, and Global collapsed',
     async () => {
       const callFrame = await pauseWithHarmonyScopes();
       const view = createViewFunctionStub(Sources.ScopeChainSidebarPane.ScopeChainSidebarPane);
       const pane = new Sources.ScopeChainSidebarPane.ScopeChainSidebarPane(undefined, view);
       renderElementIntoDOM(pane.contentElement);

       const debuggableFrame = stubFrame<StackTrace.StackTrace.DebuggableFrame>({
         sdkFrame: callFrame,
         line: 0,
         column: 0,
       });
       pane.flavorChanged(StackTrace.StackTrace.DebuggableFrameFlavor.for(debuggableFrame));

       await view.nextInput;
       while (!view.input.scopeChain) {
         await view.nextInput;
       }

       const {scopeChain} = view.input;
       assert.exists(scopeChain);
       assert.deepEqual(
           scopeChain.map(entry => ({
                            type: entry.scope.type(),
                            name: entry.scope.name(),
                            description: entry.scope.description(),
                            expanded: entry.objectTree.expanded,
                          })),
           [
             {type: Protocol.Debugger.ScopeType.Block, name: 'innerFunction', description: '', expanded: true},
             {type: Protocol.Debugger.ScopeType.Catch, name: 'innerFunction', description: '', expanded: true},
             {type: Protocol.Debugger.ScopeType.Block, name: 'innerFunction', description: '', expanded: true},
             {type: Protocol.Debugger.ScopeType.Local, name: 'innerFunction', description: '', expanded: true},
             {type: Protocol.Debugger.ScopeType.Block, name: 'window.makeClosure', description: '', expanded: false},
             {type: Protocol.Debugger.ScopeType.Closure, name: 'window.makeClosure', description: '', expanded: false},
             {type: Protocol.Debugger.ScopeType.Script, name: undefined, description: '', expanded: false},
             {type: Protocol.Debugger.ScopeType.Global, name: undefined, description: 'Window', expanded: false},
           ]);

       view.input.onToggle(scopeChain[5].objectTree, true);
       const afterToggle = await view.nextInput;
       assert.isTrue(afterToggle.scopeChain?.[5].objectTree.expanded);
     });

  it('renders Block, Catch, Local, Closure, Script, and Global section headers with Window subtitle only on Global',
     async () => {
       const callFrame = await pauseWithHarmonyScopes();
       const scopes = await backend.universe.scopeChainResolver.resolveScopeChain(callFrame);
       const scopeChain = scopes.map((scope, index) => {
         const objectTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(scope.object(), {
           propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.ALL,
           readOnly: false,
         });
         objectTree.expanded = index <= 3;
         return {scope, objectTree};
       });

       const container = renderElementIntoDOM(document.createElement('div'));
       linkifier = new Components.Linkifier.Linkifier();
       Sources.ScopeChainSidebarPane.DEFAULT_VIEW(
           {
             linkifier,
             isPaused: true,
             scopeChain,
             onToggle: () => {},
             onContextMenu: () => {},
           },
           undefined,
           container,
       );
       await UI.Widget.Widget.allUpdatesComplete;
       await raf();

       const tree = container.querySelector('devtools-tree');
       assert.exists(tree);
       tree.flushPendingUpdatesForTesting();
       const sections = tree.getInternalTreeOutlineForTest().rootElement().children();
       assert.deepEqual(
           sections.map(
               section => ({
                 ariaLabel: section.listItemElement.getAttribute('aria-label'),
                 title: section.listItemElement.querySelector('.scope-chain-sidebar-pane-section-title')?.textContent,
                 subtitle:
                     section.listItemElement.querySelector('.scope-chain-sidebar-pane-section-subtitle')?.textContent,
                 expanded: section.expanded,
               })),
           [
             {ariaLabel: 'Block', title: 'Block', subtitle: '', expanded: true},
             {ariaLabel: 'Catch block', title: 'Catch block', subtitle: '', expanded: true},
             {ariaLabel: 'Block', title: 'Block', subtitle: '', expanded: true},
             {ariaLabel: 'Local', title: 'Local', subtitle: '', expanded: true},
             {ariaLabel: 'Block', title: 'Block', subtitle: '', expanded: false},
             {
               ariaLabel: 'Closure (window.makeClosure)',
               title: 'Closure (window.makeClosure)',
               subtitle: '',
               expanded: false,
             },
             {ariaLabel: 'Script', title: 'Script', subtitle: '', expanded: false},
             {ariaLabel: 'Global', title: 'Global', subtitle: 'Window', expanded: false},
           ]);
     });

  it('updates Return value on inline edit and preserves it on empty edit', async () => {
    const script = await backend.addScript(
        target, {url: 'file:///tmp/set-return-value.js', content: 'Promise.resolve(42).then(x => x);'}, null);
    const localScopeObject = {
      ...backend.createSimpleRemoteObject([{name: 'x', value: 42}]),
      className: 'Object',
      description: 'Object',
    };
    const updatedObject = {...backend.createSimpleRemoteObject([{name: 'a', value: 1}]), description: 'Object'};

    const evaluateRequests: Array<{callFrameId: Protocol.Debugger.CallFrameId, expression: string}> = [];
    const setReturnValueRequests: Array<{newValue: Protocol.Runtime.CallArgument}> = [];
    backend.cdpConnection.setSuccessHandler('Debugger.evaluateOnCallFrame', request => {
      evaluateRequests.push({callFrameId: request.callFrameId, expression: request.expression});
      if (request.expression === '({a:1})') {
        return {result: updatedObject};
      }
      if (request.expression === '{a:1}') {
        return {result: {type: Protocol.Runtime.RemoteObjectType.Number, value: 1, description: '1'}};
      }
      if (request.expression === '239') {
        return {result: {type: Protocol.Runtime.RemoteObjectType.Number, value: 239, description: '239'}};
      }
      if (request.expression === '') {
        return {result: {type: Protocol.Runtime.RemoteObjectType.Undefined}};
      }
      throw new Error(`Unexpected evaluateOnCallFrame expression: ${request.expression}`);
    });
    backend.cdpConnection.setSuccessHandler('Debugger.setReturnValue', request => {
      setReturnValueRequests.push({newValue: request.newValue});
      return {};
    });

    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(debuggerModel);
    const paused = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
    backend.cdpConnection.dispatchEvent('Debugger.paused', {
      callFrames: [{
        callFrameId: '1' as Protocol.Debugger.CallFrameId,
        functionName: '',
        url: script.sourceURL,
        location: {scriptId: script.scriptId, lineNumber: 0},
        scopeChain: [
          {type: Protocol.Debugger.ScopeType.Local, object: localScopeObject},
          {
            type: Protocol.Debugger.ScopeType.Global,
            object: {type: Protocol.Runtime.RemoteObjectType.Object, className: 'Window', description: 'Window'},
          },
        ],
        this: {type: Protocol.Runtime.RemoteObjectType.Undefined, description: 'undefined'},
        returnValue: {type: Protocol.Runtime.RemoteObjectType.Number, value: 42, description: '42'},
      }],
      reason: Protocol.Debugger.PausedEventReason.Other,
    },
                                        target.sessionId);
    await paused;

    const callFrame = debuggerModel.debuggerPausedDetails()?.callFrames[0];
    assert.exists(callFrame);

    const pane = new Sources.ScopeChainSidebarPane.ScopeChainSidebarPane();
    renderElementIntoDOM(pane);

    const debuggableFrame = stubFrame<StackTrace.StackTrace.DebuggableFrame>({
      sdkFrame: callFrame,
      line: 0,
      column: 0,
    });
    const initialUpdate = spyCall(pane, 'sidebarPaneUpdatedForTest');
    pane.flavorChanged(StackTrace.StackTrace.DebuggableFrameFlavor.for(debuggableFrame));
    await initialUpdate;
    await UI.Widget.Widget.allUpdatesComplete;

    const getSections = () => {
      const tree = pane.contentElement.querySelector('devtools-tree');
      assert.exists(tree);
      tree.flushPendingUpdatesForTesting();
      return {
        tree,
        sections: tree.getInternalTreeOutlineForTest().rootElement().children(),
      };
    };

    const readLocalRows = () => {
      const {sections} = getSections();
      assert.lengthOf(sections, 2);
      assert.strictEqual(sections[0].listItemElement.getAttribute('aria-label'), 'Local');
      assert.isTrue(sections[0].expanded);
      assert.strictEqual(sections[1].listItemElement.getAttribute('aria-label'), 'Global');
      assert.isFalse(sections[1].expanded);
      return sections[0].children().map(row => ({
                                          row,
                                          name: row.listItemElement.getAttribute('data-object-property-name-for-test'),
                                          value: row.listItemElement.querySelector('.value')?.textContent,
                                        }));
    };

    const commitReturnValueEdit = async (newExpression: string, expectScopeChainUpdate: boolean) => {
      const returnRow = readLocalRows().find(entry => entry.name === 'Return value')?.row;
      assert.exists(returnRow);
      const prompt = returnRow.listItemElement.querySelector('devtools-prompt');
      assert.exists(prompt);
      const valueElement = prompt.querySelector('.value');
      assert.exists(valueElement);
      valueElement.dispatchEvent(new MouseEvent('dblclick', {bubbles: true, cancelable: true}));
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isTrue(prompt.hasAttribute('editing'));

      const paneUpdated = expectScopeChainUpdate ? spyCall(pane, 'sidebarPaneUpdatedForTest') : null;
      prompt.dispatchEvent(new UI.TextPrompt.TextPromptElement.CommitEvent(newExpression));
      if (paneUpdated) {
        await paneUpdated;
      }
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isFalse(prompt.hasAttribute('editing'));
    };

    assert.deepEqual(readLocalRows().map(({name, value}) => ({name, value})), [
      {name: 'Return value', value: '42'},
      {name: 'this', value: 'undefined'},
      {name: 'x', value: '42'},
    ]);

    await commitReturnValueEdit('{a:1}', true);
    assert.deepEqual(evaluateRequests, [{callFrameId: '1' as Protocol.Debugger.CallFrameId, expression: '({a:1})'}]);
    assert.deepEqual(setReturnValueRequests, [{newValue: updatedObject}]);
    assert.deepEqual(readLocalRows().map(({name, value}) => ({name, value})), [
      {name: 'Return value', value: 'Object'},
      {name: 'this', value: 'undefined'},
      {name: 'x', value: '42'},
    ]);

    const objectReturnRow = readLocalRows().find(entry => entry.name === 'Return value')?.row;
    assert.exists(objectReturnRow);
    objectReturnRow.expand();
    await UI.Widget.Widget.allUpdatesComplete;
    getSections().tree.flushPendingUpdatesForTesting();
    assert.deepEqual(
        objectReturnRow.children().map(child => ({
                                         name: child.listItemElement.getAttribute('data-object-property-name-for-test'),
                                         value: child.listItemElement.querySelector('.value')?.textContent,
                                       })),
        [{name: 'a', value: '1'}],
    );

    await commitReturnValueEdit('', false);
    assert.deepEqual(evaluateRequests, [{callFrameId: '1' as Protocol.Debugger.CallFrameId, expression: '({a:1})'}]);
    assert.deepEqual(setReturnValueRequests, [{newValue: updatedObject}]);
    assert.isTrue(objectReturnRow.expanded);
    assert.strictEqual(objectReturnRow.listItemElement.querySelector('.value')?.getAttribute('title'), 'Object');
    assert.deepEqual(
        objectReturnRow.children().map(child => ({
                                         name: child.listItemElement.getAttribute('data-object-property-name-for-test'),
                                         value: child.listItemElement.querySelector('.value')?.textContent,
                                       })),
        [{name: 'a', value: '1'}],
    );
    objectReturnRow.collapse();
    await UI.Widget.Widget.allUpdatesComplete;
    assert.deepEqual(readLocalRows().map(({name, value}) => ({name, value})), [
      {name: 'Return value', value: 'Object'},
      {name: 'this', value: 'undefined'},
      {name: 'x', value: '42'},
    ]);

    await commitReturnValueEdit('239', true);
    assert.deepEqual(evaluateRequests, [
      {callFrameId: '1' as Protocol.Debugger.CallFrameId, expression: '({a:1})'},
      {callFrameId: '1' as Protocol.Debugger.CallFrameId, expression: '239'},
    ]);
    assert.deepEqual(setReturnValueRequests, [
      {newValue: updatedObject},
      {newValue: {type: Protocol.Runtime.RemoteObjectType.Number, value: 239, description: '239'}},
    ]);
    assert.deepEqual(readLocalRows().map(({name, value}) => ({name, value})), [
      {name: 'Return value', value: '239'},
      {name: 'this', value: 'undefined'},
      {name: 'x', value: '42'},
    ]);
  });

  it('has no accessibility violations across collapsed and expanded closure scopes', async () => {
    const source = [
      'function makeClosure() {',
      '  let x = 5;',
      '  function logX() {',
      '    console.log(x);',
      '    debugger;',
      '  }',
      '  return logX;',
      '}',
      'makeClosure()();',
    ].join('\n');
    const script = await backend.addScript(target, {url: 'file:///tmp/closure.js', content: source}, null);
    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(debuggerModel);

    const paused = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
    backend.cdpConnection.dispatchEvent('Debugger.paused', {
      callFrames: [{
        callFrameId: '1' as Protocol.Debugger.CallFrameId,
        functionName: 'logX',
        url: script.sourceURL,
        location: {scriptId: script.scriptId, lineNumber: 4},
        scopeChain: [
          {
            type: Protocol.Debugger.ScopeType.Local,
            name: 'logX',
            object: {
              ...backend.createSimpleRemoteObject([]),
              className: 'Object',
              description: 'Object',
            },
          },
          {
            type: Protocol.Debugger.ScopeType.Closure,
            name: 'makeClosure',
            object: {
              ...backend.createSimpleRemoteObject([{name: 'x', value: 5}]),
              className: 'Object',
              description: 'Object',
            },
          },
          {
            type: Protocol.Debugger.ScopeType.Global,
            object: {type: Protocol.Runtime.RemoteObjectType.Object, className: 'Window', description: 'Window'},
          },
        ],
        this: {type: Protocol.Runtime.RemoteObjectType.Object, className: 'Window', description: 'Window'},
      }],
      reason: Protocol.Debugger.PausedEventReason.Other,
    },
                                        target.sessionId);
    await paused;

    const callFrame = debuggerModel.debuggerPausedDetails()?.callFrames[0];
    assert.exists(callFrame);

    const pane = new Sources.ScopeChainSidebarPane.ScopeChainSidebarPane();
    renderElementIntoDOM(pane, {includeCommonStyles: true, width: 800, height: 600});
    try {
      await UI.Widget.Widget.allUpdatesComplete;
      const unpausedMessage = pane.contentElement.querySelector('.gray-info-message');
      assert.strictEqual(unpausedMessage?.textContent, 'Not paused');
      assert.deepEqual(await getAxeViolations(pane.contentElement), []);

      const debuggableFrame = stubFrame<StackTrace.StackTrace.DebuggableFrame>({
        sdkFrame: callFrame,
        line: 4,
        column: 0,
      });
      pane.flavorChanged(StackTrace.StackTrace.DebuggableFrameFlavor.for(debuggableFrame));
      while (!pane.contentElement.querySelector('devtools-tree')) {
        await spyCall(pane, 'performUpdate');
      }
      await UI.Widget.Widget.allUpdatesComplete;

      const tree = pane.contentElement.querySelector('devtools-tree');
      assert.exists(tree);
      tree.flushPendingUpdatesForTesting();
      await raf();

      const bounds = tree.getBoundingClientRect();
      assert.isAbove(bounds.width, 0);
      assert.isAbove(bounds.height, 0);

      const sections = tree.getInternalTreeOutlineForTest().rootElement().children();
      assert.deepEqual(
          sections.map(section => ({
                         role: section.listItemElement.getAttribute('role'),
                         ariaLabel: section.listItemElement.getAttribute('aria-label'),
                         expanded: section.expanded,
                       })),
          [
            {role: 'treeitem', ariaLabel: 'Local', expanded: true},
            {role: 'treeitem', ariaLabel: 'Closure (makeClosure)', expanded: false},
            {role: 'treeitem', ariaLabel: 'Global', expanded: false},
          ],
      );
      assert.strictEqual(pane.contentElement.deepTextContent(), 'Localthis: WindowClosure (makeClosure)GlobalWindow');
      assert.deepEqual(await getAxeViolations(pane.contentElement), []);

      const updateAfterExpand = spyCall(pane, 'performUpdate');
      sections[1].expand();
      await updateAfterExpand;
      await UI.Widget.Widget.allUpdatesComplete;
      tree.flushPendingUpdatesForTesting();
      await raf();

      assert.isTrue(sections[1].expanded);
      assert.strictEqual(
          pane.contentElement.deepTextContent(),
          'Localthis: WindowClosure (makeClosure)x: 5GlobalWindow',
      );
      assert.deepEqual(await getAxeViolations(pane.contentElement), []);

      pane.flavorChanged(null);
      await UI.Widget.Widget.allUpdatesComplete;
      assert.strictEqual(pane.contentElement.querySelector('.gray-info-message')?.textContent, 'Not paused');
    } finally {
      pane.detach(true);
    }
  });
});
