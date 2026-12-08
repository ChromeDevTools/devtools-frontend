// Copyright 2019 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../common/common.js';

import type {Target} from './Target.js';

export interface RegistrationInfo {
  capabilities: number;
  autostart: boolean;
  early?: boolean;
}

export type SDKModelConstructor<T extends SDKModel = SDKModel> = new (target: Target) => T;

const registeredModels: Map<SDKModelConstructor, RegistrationInfo> = new Map<SDKModelConstructor, RegistrationInfo>();

// TODO(crbug.com/1228674) Remove defaults for generic type parameters once
//                         all event emitters and sinks have been migrated.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export class SDKModel<Events = any> extends Common.ObjectWrapper.ObjectWrapper<Events> implements Disposable {
  readonly #target: Target;
  readonly #disposables = new DisposableStack();
  #isDisposed = false;

  constructor(target: Target) {
    super();
    this.#target = target;
  }

  target(): Target {
    return this.#target;
  }

  protected registerDisposable<T extends Disposable|null|undefined>(disposable: T): T {
    return this.#disposables.use(disposable);
  }

  protected registerDeferred(onDispose: () => void): void {
    this.#disposables.defer(onDispose);
  }

  /**
   * Override this method to perform tasks that are required to suspend the
   * model and that still need other models in an unsuspended state.
   */
  async preSuspendModel(_reason?: string): Promise<void> {
  }

  async suspendModel(_reason?: string): Promise<void> {
  }

  async resumeModel(): Promise<void> {
  }

  /**
   * Override this method to perform tasks that are required to after resuming
   * the model and that require all models already in an unsuspended state.
   */
  async postResumeModel(): Promise<void>{}

      // TODO(crbug.com/542394587): Once all SDKModel subclasses migrate from
      // overriding `dispose()` to using `registerDisposable()` / `registerDeferred()` / `[Symbol.dispose]()`,
      // remove `dispose()` (or have it simply delegate to `this[Symbol.dispose]()`).
      // Until then, `[Symbol.dispose]()` must still invoke `this.dispose()` for
      // unmigrated subclasses, while `dispose()` disposes `#disposables` directly
      // so subclasses calling `super.dispose()` do not recurse back into `this.dispose()`.
      [Symbol.dispose](): void {
    if (this.#isDisposed) {
      return;
    }
    this.#isDisposed = true;
    try {
      this.dispose();
    } finally {
      this.#disposables.dispose();
    }
  }

  dispose(): void {
    this.#isDisposed = true;
    this.#disposables.dispose();
  }

  static register(modelClass: SDKModelConstructor, registrationInfo: RegistrationInfo): void {
    if (registrationInfo.early && !registrationInfo.autostart) {
      throw new Error(`Error registering model ${modelClass.name}: early models must be autostarted.`);
    }
    registeredModels.set(modelClass, registrationInfo);
  }

  static get registeredModels(): typeof registeredModels {
    return registeredModels;
  }
}
