// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../core/common/common.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import { resolveScopeChain } from './NamesResolver.js';
/**
 * Resolves and caches the scope chain for {@link SDK.DebuggerModel.CallFrame}s.
 *
 * There is one instance per `Universe`. Caching the resolved scope chain allows different consumers
 * (e.g. the Scope view and the inline values in the editor) to share the exact same
 * {@link SDK.DebuggerModel.ScopeChainEntry} and {@link SDK.RemoteObject.RemoteObject} instances for a
 * given pause, without redundant CDP evaluations.
 *
 * The cache for a script is invalidated whenever debugging info (e.g. from a debugger language plugin)
 * or a source map is attached to or detached from that script. The cache for all the scripts on the call
 * stack is invalidated when the debugger invalidates the scope chains of the paused call frames. The
 * {@link Events.SCOPE_CHAIN_INVALIDATED} event is dispatched afterwards, so consumers can re-resolve the
 * scope chain.
 */
export class ScopeChainResolver extends Common.ObjectWrapper.ObjectWrapper {
    #debuggerWorkspaceBinding;
    #cache = new WeakMap();
    #disposables = new DisposableStack();
    #modelDisposables = new Map();
    constructor(targetManager, debuggerWorkspaceBinding) {
        super();
        this.#debuggerWorkspaceBinding = debuggerWorkspaceBinding;
        this.#disposables.use(targetManager.observeModels(SDK.DebuggerModel.DebuggerModel, this));
        this.#disposables.defer(() => {
            for (const stack of this.#modelDisposables.values()) {
                stack.dispose();
            }
            this.#modelDisposables.clear();
        });
    }
    [Symbol.dispose]() {
        this.#disposables.dispose();
    }
    /**
     * @deprecated Pass the `ScopeChainResolver` of the `Universe` via constructor instead.
     */
    static instance() {
        // TODO(crbug.com/458180550): Remove once all callers receive the instance via constructor.
        return Root.DevToolsContext.globalInstance().get(ScopeChainResolver);
    }
    modelAdded(debuggerModel) {
        const stack = new DisposableStack();
        stack.use(debuggerModel.addEventListener(SDK.DebuggerModel.Events.DebugInfoAttached, this.#debugInfoAttached, this));
        stack.use(debuggerModel.addEventListener(SDK.DebuggerModel.Events.ScopeChainsInvalidated, this.#scopeChainsInvalidated, this));
        stack.use(debuggerModel.sourceMapManager().addEventListener(SDK.SourceMapManager.Events.SourceMapAttached, this.#sourceMapChanged, this));
        stack.use(debuggerModel.sourceMapManager().addEventListener(SDK.SourceMapManager.Events.SourceMapDetached, this.#sourceMapChanged, this));
        this.#modelDisposables.set(debuggerModel, stack);
    }
    modelRemoved(debuggerModel) {
        this.#modelDisposables.get(debuggerModel)?.dispose();
        this.#modelDisposables.delete(debuggerModel);
    }
    /**
     * Returns the (cached) resolved scope chain for `callFrame`. Repeated calls return the same promise
     * until the cache for the call frame's script is invalidated.
     */
    resolveScopeChain(callFrame) {
        let cacheForScript = this.#cache.get(callFrame.script);
        if (!cacheForScript) {
            cacheForScript = new WeakMap();
            this.#cache.set(callFrame.script, cacheForScript);
        }
        let cachedPromise = cacheForScript.get(callFrame);
        if (!cachedPromise) {
            cachedPromise = resolveScopeChain(callFrame, this.#debuggerWorkspaceBinding);
            cacheForScript.set(callFrame, cachedPromise);
        }
        return cachedPromise;
    }
    #invalidate(script) {
        this.#cache.delete(script);
        this.dispatchEventToListeners("ScopeChainInvalidated" /* Events.SCOPE_CHAIN_INVALIDATED */, script);
    }
    #scopeChainsInvalidated(event) {
        const callFrames = event.data.debuggerPausedDetails()?.callFrames ?? [];
        for (const script of new Set(callFrames.map(callFrame => callFrame.script))) {
            this.#invalidate(script);
        }
    }
    #debugInfoAttached(event) {
        this.#invalidate(event.data);
    }
    #sourceMapChanged(event) {
        this.#invalidate(event.data.client);
    }
}
export var Events;
(function (Events) {
    Events["SCOPE_CHAIN_INVALIDATED"] = "ScopeChainInvalidated";
})(Events || (Events = {}));
//# sourceMappingURL=ScopeChainResolver.js.map