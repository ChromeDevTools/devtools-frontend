// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
var __addDisposableResource = (this && this.__addDisposableResource) || function (env, value, async) {
    if (value !== null && value !== void 0) {
        if (typeof value !== "object" && typeof value !== "function") throw new TypeError("Object expected.");
        var dispose, inner;
        if (async) {
            if (!Symbol.asyncDispose) throw new TypeError("Symbol.asyncDispose is not defined.");
            dispose = value[Symbol.asyncDispose];
        }
        if (dispose === void 0) {
            if (!Symbol.dispose) throw new TypeError("Symbol.dispose is not defined.");
            dispose = value[Symbol.dispose];
            if (async) inner = dispose;
        }
        if (typeof dispose !== "function") throw new TypeError("Object not disposable.");
        if (inner) dispose = function() { try { inner.call(this); } catch (e) { return Promise.reject(e); } };
        env.stack.push({ value: value, dispose: dispose, async: async });
    }
    else if (async) {
        env.stack.push({ async: true });
    }
    return value;
};
var __disposeResources = (this && this.__disposeResources) || (function (SuppressedError) {
    return function (env) {
        function fail(e) {
            env.error = env.hasError ? new SuppressedError(e, env.error, "An error was suppressed during disposal.") : e;
            env.hasError = true;
        }
        var r, s = 0;
        function next() {
            while (r = env.stack.pop()) {
                try {
                    if (!r.async && s === 1) return s = 0, env.stack.push(r), Promise.resolve().then(next);
                    if (r.dispose) {
                        var result = r.dispose.call(r.value);
                        if (r.async) return s |= 2, Promise.resolve(result).then(next, function(e) { fail(e); return next(); });
                    }
                    else s |= 1;
                }
                catch (e) {
                    fail(e);
                }
            }
            if (s === 1) return env.hasError ? Promise.reject(env.error) : Promise.resolve();
            if (env.hasError) throw env.error;
        }
        return next();
    };
})(typeof SuppressedError === "function" ? SuppressedError : function (error, suppressed, message) {
    var e = new Error(message);
    return e.name = "SuppressedError", e.error = error, e.suppressed = suppressed, e;
});
/**
 * The actual implementation. Should only be accessed by test-setup code or the bootstrapper.
 */
export class WritableDevToolsContext {
    #instances = new Map();
    #disposed = false;
    get(ctor) {
        const instance = this.#instances.get(ctor);
        if (!instance) {
            throw new Error(`No instance for ${ctor.name}. Ensure the bootstrapper creates it.`);
        }
        return instance;
    }
    /** @deprecated Should only be used by existing `instance` accessors. */
    has(ctor) {
        return this.#instances.has(ctor);
    }
    /**
     * Should only be used by existing `instance` accessors and the bootstrapper.
     */
    set(ctor, instance) {
        // TODO(crbug.com/458180550): We need to throw here if an instance was already set!
        this.#instances.set(ctor, instance);
    }
    /** @deprecated Should only be used by existing `removeInstance` static methods. */
    delete(ctor) {
        this.#instances.delete(ctor);
    }
    [Symbol.dispose]() {
        const env_1 = { stack: [], error: void 0, hasError: false };
        try {
            if (this.#disposed) {
                return;
            }
            this.#disposed = true;
            const stack = __addDisposableResource(env_1, new DisposableStack(), false);
            for (const instance of this.#instances.values()) {
                if (instance !== null && typeof instance === 'object' && Symbol.dispose in instance &&
                    typeof instance[Symbol.dispose] === 'function') {
                    stack.use(instance);
                }
            }
        }
        catch (e_1) {
            env_1.error = e_1;
            env_1.hasError = true;
        }
        finally {
            __disposeResources(env_1);
        }
    }
}
let gInstance = null;
/**
 * @deprecated Exists to migrate instance() methods.
 */
export function globalInstance() {
    if (!gInstance) {
        // TODO(crbug.com/458180550): This should really throw to prevent side-effects and globals
        //                            from leaking all over the place.
        gInstance = new WritableDevToolsContext();
    }
    return gInstance;
}
/**
 * @deprecated Should only be called by test setup and MainImpl
 */
export function setGlobalInstance(context) {
    gInstance = context;
}
//# sourceMappingURL=DevToolsContext.js.map