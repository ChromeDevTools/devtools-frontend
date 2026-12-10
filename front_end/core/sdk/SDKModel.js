// Copyright 2019 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../common/common.js';
const registeredModels = new Map();
// TODO(crbug.com/1228674) Remove defaults for generic type parameters once
//                         all event emitters and sinks have been migrated.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export class SDKModel extends Common.ObjectWrapper.ObjectWrapper {
    #target;
    #disposables = new DisposableStack();
    #isDisposed = false;
    constructor(target) {
        super();
        this.#target = target;
    }
    target() {
        return this.#target;
    }
    registerDisposable(disposable) {
        return this.#disposables.use(disposable);
    }
    registerDeferred(onDispose) {
        this.#disposables.defer(onDispose);
    }
    /**
     * Override this method to perform tasks that are required to suspend the
     * model and that still need other models in an unsuspended state.
     */
    async preSuspendModel(_reason) {
    }
    async suspendModel(_reason) {
    }
    async resumeModel() {
    }
    /**
     * Override this method to perform tasks that are required to after resuming
     * the model and that require all models already in an unsuspended state.
     */
    async postResumeModel() { }
    // TODO(crbug.com/542394587): Once all SDKModel subclasses migrate from
    // overriding `dispose()` to using `registerDisposable()` / `registerDeferred()` / `[Symbol.dispose]()`,
    // remove `dispose()` (or have it simply delegate to `this[Symbol.dispose]()`).
    // Until then, `[Symbol.dispose]()` must still invoke `this.dispose()` for
    // unmigrated subclasses, while `dispose()` disposes `#disposables` directly
    // so subclasses calling `super.dispose()` do not recurse back into `this.dispose()`.
    [Symbol.dispose]() {
        if (this.#isDisposed) {
            return;
        }
        this.#isDisposed = true;
        try {
            this.dispose();
        }
        finally {
            this.#disposables.dispose();
        }
    }
    dispose() {
        this.#isDisposed = true;
        this.#disposables.dispose();
    }
    static register(modelClass, registrationInfo) {
        if (registrationInfo.early && !registrationInfo.autostart) {
            throw new Error(`Error registering model ${modelClass.name}: early models must be autostarted.`);
        }
        registeredModels.set(modelClass, registrationInfo);
    }
    static get registeredModels() {
        return registeredModels;
    }
}
//# sourceMappingURL=SDKModel.js.map