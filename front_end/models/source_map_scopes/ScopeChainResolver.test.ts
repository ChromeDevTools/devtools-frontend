// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../core/sdk/sdk.js';
import * as Bindings from '../../models/bindings/bindings.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';

import * as SourceMapScopes from './source_map_scopes.js';

describe('ScopeChainResolver', () => {
  setupRuntimeHooks();

  let universe: TestUniverse;
  let stubPluginManager: sinon.SinonStubbedInstance<Bindings.DebuggerLanguagePlugins.DebuggerLanguagePluginManager>;

  beforeEach(() => {
    universe = new TestUniverse();

    stubPluginManager = sinon.createStubInstance(Bindings.DebuggerLanguagePlugins.DebuggerLanguagePluginManager,
                                                 {resolveScopeChain: Promise.resolve(null)});
    sinon.stub(universe.debuggerWorkspaceBinding, 'pluginManager').value(stubPluginManager);
  });

  afterEach(() => {
    universe.dispose();
  });

  function createFakeCallFrame(debuggerModel: SDK.DebuggerModel.DebuggerModel,
                               script = sinon.createStubInstance(SDK.Script.Script, {
                                 isWasm: false,
                                 isContentScript: false,
                                 target: debuggerModel.target(),
                                 securityOrigin: SDK.SecurityOrigin.SecurityOrigin.create('http://example.com'),
                               })): sinon.SinonStubbedInstance<SDK.DebuggerModel.CallFrame> {
    const fakeFrame = sinon.createStubInstance(SDK.DebuggerModel.CallFrame);
    fakeFrame.debuggerModel = debuggerModel;
    // @ts-expect-error readonly for test.
    fakeFrame.script = script;
    fakeFrame.scopeChain.resolves([]);
    return fakeFrame;
  }

  it('returns the same scope chain promise for repeated calls with the same call frame', async () => {
    const debuggerModel = universe.createTarget().model(SDK.DebuggerModel.DebuggerModel)!;
    const fakeFrame = createFakeCallFrame(debuggerModel);
    const resolver = universe.scopeChainResolver;

    const promise1 = resolver.resolveScopeChain(fakeFrame);
    const promise2 = resolver.resolveScopeChain(fakeFrame);

    assert.strictEqual(promise1, promise2);
    assert.strictEqual(await promise1, await promise2);
    sinon.assert.calledOnce(stubPluginManager.resolveScopeChain);
  });

  it('resolves call frames of the same script separately', async () => {
    const debuggerModel = universe.createTarget().model(SDK.DebuggerModel.DebuggerModel)!;
    const script = sinon.createStubInstance(SDK.Script.Script, {isWasm: false});
    const fakeFrame1 = createFakeCallFrame(debuggerModel, script);
    const fakeFrame2 = createFakeCallFrame(debuggerModel, script);
    const resolver = universe.scopeChainResolver;

    const promise1 = resolver.resolveScopeChain(fakeFrame1);
    const promise2 = resolver.resolveScopeChain(fakeFrame2);

    assert.notStrictEqual(promise1, promise2);
    await Promise.all([promise1, promise2]);
    sinon.assert.calledTwice(stubPluginManager.resolveScopeChain);
  });

  describe('invalidates the cache for a script', () => {
    it('when a source map is attached', () => {
      const debuggerModel = universe.createTarget().model(SDK.DebuggerModel.DebuggerModel)!;
      const fakeFrame = createFakeCallFrame(debuggerModel);
      const resolver = universe.scopeChainResolver;
      const promise1 = resolver.resolveScopeChain(fakeFrame);

      const sourceMap = sinon.createStubInstance(SDK.SourceMap.SourceMap, {sourceURLs: []});
      debuggerModel.sourceMapManager().dispatchEventToListeners(SDK.SourceMapManager.Events.SourceMapAttached,
                                                                {client: fakeFrame.script, sourceMap});

      assert.notStrictEqual(resolver.resolveScopeChain(fakeFrame), promise1);
    });

    it('when a source map is detached', () => {
      const debuggerModel = universe.createTarget().model(SDK.DebuggerModel.DebuggerModel)!;
      const fakeFrame = createFakeCallFrame(debuggerModel);
      const resolver = universe.scopeChainResolver;
      const promise1 = resolver.resolveScopeChain(fakeFrame);

      const sourceMap = sinon.createStubInstance(SDK.SourceMap.SourceMap, {sourceURLs: []});
      debuggerModel.sourceMapManager().dispatchEventToListeners(SDK.SourceMapManager.Events.SourceMapDetached,
                                                                {client: fakeFrame.script, sourceMap});

      assert.notStrictEqual(resolver.resolveScopeChain(fakeFrame), promise1);
    });

    it('when debug info is attached', () => {
      const debuggerModel = universe.createTarget().model(SDK.DebuggerModel.DebuggerModel)!;
      const fakeFrame = createFakeCallFrame(debuggerModel);
      const resolver = universe.scopeChainResolver;
      const promise1 = resolver.resolveScopeChain(fakeFrame);

      debuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.DebugInfoAttached, fakeFrame.script);

      assert.notStrictEqual(resolver.resolveScopeChain(fakeFrame), promise1);
    });

    it('for targets that were created before the resolver', () => {
      const debuggerModel = universe.createTarget().model(SDK.DebuggerModel.DebuggerModel)!;
      const resolver = universe.scopeChainResolver;
      const fakeFrame = createFakeCallFrame(debuggerModel);
      const promise1 = resolver.resolveScopeChain(fakeFrame);

      debuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.DebugInfoAttached, fakeFrame.script);

      assert.notStrictEqual(resolver.resolveScopeChain(fakeFrame), promise1);
    });

    it('for targets that were created after the resolver', () => {
      const resolver = universe.scopeChainResolver;
      const debuggerModel = universe.createTarget().model(SDK.DebuggerModel.DebuggerModel)!;
      const fakeFrame = createFakeCallFrame(debuggerModel);
      const promise1 = resolver.resolveScopeChain(fakeFrame);

      debuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.DebugInfoAttached, fakeFrame.script);

      assert.notStrictEqual(resolver.resolveScopeChain(fakeFrame), promise1);
    });
  });

  it('invalidates the cache for all scripts on the call stack when the scope chains are invalidated', () => {
    const debuggerModel = universe.createTarget().model(SDK.DebuggerModel.DebuggerModel)!;
    const script = sinon.createStubInstance(SDK.Script.Script, {isWasm: false});
    const fakeFrame1 = createFakeCallFrame(debuggerModel, script);
    const fakeFrame2 = createFakeCallFrame(debuggerModel, script);
    const fakeFrame3 = createFakeCallFrame(debuggerModel);
    const unrelatedFrame = createFakeCallFrame(debuggerModel);
    const pausedDetails = sinon.createStubInstance(SDK.DebuggerModel.DebuggerPausedDetails);
    pausedDetails.callFrames = [fakeFrame1, fakeFrame2, fakeFrame3];
    sinon.stub(debuggerModel, 'debuggerPausedDetails').returns(pausedDetails);
    const resolver = universe.scopeChainResolver;
    const promises = pausedDetails.callFrames.map(frame => resolver.resolveScopeChain(frame));
    const unrelatedPromise = resolver.resolveScopeChain(unrelatedFrame);
    const listenerStub = sinon.stub();
    resolver.addEventListener(SourceMapScopes.ScopeChainResolver.Events.SCOPE_CHAIN_INVALIDATED, listenerStub);

    debuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.ScopeChainsInvalidated, debuggerModel);

    for (const [index, frame] of pausedDetails.callFrames.entries()) {
      assert.notStrictEqual(resolver.resolveScopeChain(frame), promises[index]);
    }
    assert.strictEqual(resolver.resolveScopeChain(unrelatedFrame), unrelatedPromise);
    // Once per script, not once per call frame.
    assert.deepEqual(listenerStub.getCalls().map(call => call.args[0].data), [script, fakeFrame3.script]);
  });

  it('does not invalidate the cache of unrelated scripts', () => {
    const debuggerModel = universe.createTarget().model(SDK.DebuggerModel.DebuggerModel)!;
    const fakeFrame = createFakeCallFrame(debuggerModel);
    const resolver = universe.scopeChainResolver;
    const promise1 = resolver.resolveScopeChain(fakeFrame);

    const otherScript = sinon.createStubInstance(SDK.Script.Script);
    debuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.DebugInfoAttached, otherScript);

    assert.strictEqual(resolver.resolveScopeChain(fakeFrame), promise1);
  });

  it('dispatches SCOPE_CHAIN_INVALIDATED with the affected script', () => {
    const debuggerModel = universe.createTarget().model(SDK.DebuggerModel.DebuggerModel)!;
    const script = sinon.createStubInstance(SDK.Script.Script, {
      isWasm: false,
      isContentScript: false,
      target: debuggerModel.target(),
      securityOrigin: SDK.SecurityOrigin.SecurityOrigin.create('http://example.com'),
    });
    const resolver = universe.scopeChainResolver;
    const listenerStub = sinon.stub();
    resolver.addEventListener(SourceMapScopes.ScopeChainResolver.Events.SCOPE_CHAIN_INVALIDATED, listenerStub);

    const sourceMap = sinon.createStubInstance(SDK.SourceMap.SourceMap, {sourceURLs: []});
    debuggerModel.sourceMapManager().dispatchEventToListeners(SDK.SourceMapManager.Events.SourceMapAttached,
                                                              {client: script, sourceMap});
    debuggerModel.sourceMapManager().dispatchEventToListeners(SDK.SourceMapManager.Events.SourceMapDetached,
                                                              {client: script, sourceMap});
    debuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.DebugInfoAttached, script);

    sinon.assert.calledThrice(listenerStub);
    for (const call of listenerStub.getCalls()) {
      assert.strictEqual(call.args[0].data, script);
    }
  });

  it('stops listening to debugger models that are removed', () => {
    const target = universe.createTarget();
    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel)!;
    const resolver = universe.scopeChainResolver;
    const listenerStub = sinon.stub();
    resolver.addEventListener(SourceMapScopes.ScopeChainResolver.Events.SCOPE_CHAIN_INVALIDATED, listenerStub);

    universe.targetManager.removeTarget(target);
    debuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.DebugInfoAttached,
                                           sinon.createStubInstance(SDK.Script.Script));

    sinon.assert.notCalled(listenerStub);
  });

  it('stops observing existing and new debugger models when disposed', () => {
    const existingModel = universe.createTarget().model(SDK.DebuggerModel.DebuggerModel)!;
    const resolver = universe.scopeChainResolver;
    const listenerStub = sinon.stub();
    resolver.addEventListener(SourceMapScopes.ScopeChainResolver.Events.SCOPE_CHAIN_INVALIDATED, listenerStub);

    resolver[Symbol.dispose]();

    const script = sinon.createStubInstance(SDK.Script.Script, {
      isWasm: false,
      isContentScript: false,
      target: existingModel.target(),
      securityOrigin: SDK.SecurityOrigin.SecurityOrigin.create('http://example.com'),
    });
    const sourceMap = sinon.createStubInstance(SDK.SourceMap.SourceMap, {sourceURLs: []});
    existingModel.dispatchEventToListeners(SDK.DebuggerModel.Events.DebugInfoAttached, script);
    existingModel.sourceMapManager().dispatchEventToListeners(SDK.SourceMapManager.Events.SourceMapAttached,
                                                              {client: script, sourceMap});

    const newModel = universe.createTarget().model(SDK.DebuggerModel.DebuggerModel)!;
    newModel.dispatchEventToListeners(SDK.DebuggerModel.Events.DebugInfoAttached, script);

    sinon.assert.notCalled(listenerStub);
  });
});
