// Copyright 2016 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Platform from '../../core/platform/platform.js';
import * as FormatterActions from '../../entrypoints/formatter_actions/formatter_actions.js';

export {
  DefinitionKind,
  ScopeKind,
  type ScopeTreeNode,
  type ScopeVariableMapping,
} from '../../entrypoints/formatter_actions/formatter_actions.js';

let formatterWorkerPoolInstance: FormatterWorkerPool|undefined;

export class FormatterWorkerPool implements Disposable {
  #taskQueue: Task[];
  #workerTasks: Map<Platform.HostRuntime.Worker, Task|null>;
  #entrypointURL: string;

  constructor(entrypointURL?: string) {
    this.#taskQueue = [];
    this.#workerTasks = new Map();
    this.#entrypointURL =
        entrypointURL ?? import.meta.resolve('../../entrypoints/formatter_worker/formatter_worker-entrypoint.js');
  }

  static instance(opts?: {forceNew: true, entrypointURL: string}): FormatterWorkerPool {
    if (!formatterWorkerPoolInstance || opts?.forceNew) {
      formatterWorkerPoolInstance = new FormatterWorkerPool(opts?.entrypointURL);
    }

    return formatterWorkerPoolInstance;
  }

  [Symbol.dispose](): void {
    const taskQueue = this.#taskQueue.splice(0);
    const workerTasks = [...this.#workerTasks.entries()];
    this.#workerTasks.clear();
    for (const task of taskQueue) {
      console.error('rejecting task');
      task.errorCallback(new Event('Worker terminated'));
    }
    for (const [worker, task] of workerTasks) {
      task?.errorCallback(new Event('Worker terminated'));
      worker.terminate(/* immediately=*/ true);
    }
  }

  static removeInstance(): void {
    formatterWorkerPoolInstance?.[Symbol.dispose]();
    formatterWorkerPoolInstance = undefined;
  }

  #createWorker(): Platform.HostRuntime.Worker {
    const worker = Platform.HostRuntime.HOST_RUNTIME.createWorker(this.#entrypointURL);
    worker.onmessage = this.#onWorkerMessage.bind(this, worker);
    worker.onerror = this.#onWorkerError.bind(this, worker);
    return worker;
  }

  #processNextTask(): void {
    const maxWorkers = Math.max(2, navigator.hardwareConcurrency - 1);

    if (!this.#taskQueue.length) {
      return;
    }

    let freeWorker = [...this.#workerTasks.keys()].find(worker => !this.#workerTasks.get(worker));
    if (!freeWorker && this.#workerTasks.size < maxWorkers) {
      freeWorker = this.#createWorker();
    }
    if (!freeWorker) {
      return;
    }

    const task = this.#taskQueue.shift();
    if (task) {
      this.#workerTasks.set(freeWorker, task);
      freeWorker.postMessage({method: task.method, params: task.params});
    }
  }

  #onWorkerMessage(worker: Platform.HostRuntime.Worker, event: Platform.HostRuntime.WorkerMessageEvent): void {
    const task = this.#workerTasks.get(worker);
    if (!task) {
      return;
    }

    this.#workerTasks.set(worker, null);
    this.#processNextTask();
    task.callback(event.data ? event.data : null);
  }

  #onWorkerError(worker: Platform.HostRuntime.Worker, event: Event): void {
    console.error(event);
    const task = this.#workerTasks.get(worker);
    worker.terminate();
    this.#workerTasks.delete(worker);

    const newWorker = this.#createWorker();
    this.#workerTasks.set(newWorker, null);
    this.#processNextTask();
    if (task) {
      task.errorCallback(event);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  #runTask(methodName: FormatterActions.FormatterActions, params: Record<string, unknown>): Promise<any> {
    return new Promise((resolve, reject) => {
      const task = new Task(methodName, params, resolve, reject);
      this.#taskQueue.push(task);
      this.#processNextTask();
    });
  }

  format(mimeType: string, content: string, indentString: string): Promise<FormatterActions.FormatResult> {
    const parameters = {mimeType, content, indentString};
    return this.#runTask(FormatterActions.FormatterActions.FORMAT, parameters) as
        Promise<FormatterActions.FormatResult>;
  }

  javaScriptSubstitute(expression: string, mapping: FormatterActions.ScopeVariableMapping[]): Promise<string> {
    if (mapping.every(scope => scope.bindings.size === 0)) {
      return Promise.resolve(expression);
    }
    return this.#runTask(FormatterActions.FormatterActions.JAVASCRIPT_SUBSTITUTE, {content: expression, mapping})
        .then((result: string|{error: string}|null) => {
          if (result && typeof result === 'object') {
            throw new Error(result.error);
          }
          return result || '';
        });
  }

  javaScriptScopeTree(expression: string, sourceType: 'module'|'script' = 'script'):
      Promise<FormatterActions.ScopeTreeNode|null> {
    return this.#runTask(FormatterActions.FormatterActions.JAVASCRIPT_SCOPE_TREE, {content: expression, sourceType})
        .then(result => result || null);
  }
}

class Task {
  method: string;
  params: unknown;
  callback: (arg0: MessageEvent|null) => void;
  errorCallback: (arg0: Event) => void;
  constructor(method: string, params: unknown, callback: (arg0: MessageEvent|null) => void,
              errorCallback: (arg0: Event) => void) {
    this.method = method;
    this.params = params;
    this.callback = callback;
    this.errorCallback = errorCallback;
  }
}

export function formatterWorkerPool(): FormatterWorkerPool {
  return FormatterWorkerPool.instance();
}

export interface OutlineItem {
  line: number;
  column: number;
  title: string;
  subtitle?: string;
}
