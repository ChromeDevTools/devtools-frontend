// Copyright 2016 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Platform from '../../core/platform/platform.js';
export { DefinitionKind, ScopeKind, } from '../../entrypoints/formatter_actions/formatter_actions.js';
let formatterWorkerPoolInstance;
export class FormatterWorkerPool {
    #taskQueue;
    #workerTasks;
    #entrypointURL;
    constructor(entrypointURL) {
        this.#taskQueue = [];
        this.#workerTasks = new Map();
        this.#entrypointURL =
            entrypointURL ?? import.meta.resolve('../../entrypoints/formatter_worker/formatter_worker-entrypoint.js');
    }
    static instance(opts) {
        if (!formatterWorkerPoolInstance || opts?.forceNew) {
            formatterWorkerPoolInstance = new FormatterWorkerPool(opts?.entrypointURL);
        }
        return formatterWorkerPoolInstance;
    }
    [Symbol.dispose]() {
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
    static removeInstance() {
        formatterWorkerPoolInstance?.[Symbol.dispose]();
        formatterWorkerPoolInstance = undefined;
    }
    #createWorker() {
        const worker = Platform.HostRuntime.HOST_RUNTIME.createWorker(this.#entrypointURL);
        worker.onmessage = this.#onWorkerMessage.bind(this, worker);
        worker.onerror = this.#onWorkerError.bind(this, worker);
        return worker;
    }
    #processNextTask() {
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
            freeWorker.postMessage({ method: task.method, params: task.params });
        }
    }
    #onWorkerMessage(worker, event) {
        const task = this.#workerTasks.get(worker);
        if (!task) {
            return;
        }
        this.#workerTasks.set(worker, null);
        this.#processNextTask();
        task.callback(event.data ? event.data : null);
    }
    #onWorkerError(worker, event) {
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
    #runTask(methodName, params) {
        return new Promise((resolve, reject) => {
            const task = new Task(methodName, params, resolve, reject);
            this.#taskQueue.push(task);
            this.#processNextTask();
        });
    }
    format(mimeType, content, indentString) {
        const parameters = { mimeType, content, indentString };
        return this.#runTask("format" /* FormatterActions.FormatterActions.FORMAT */, parameters);
    }
    javaScriptSubstitute(expression, mapping) {
        if (mapping.every(scope => scope.bindings.size === 0)) {
            return Promise.resolve(expression);
        }
        return this.#runTask("javaScriptSubstitute" /* FormatterActions.FormatterActions.JAVASCRIPT_SUBSTITUTE */, { content: expression, mapping })
            .then((result) => {
            if (result && typeof result === 'object') {
                throw new Error(result.error);
            }
            return result || '';
        });
    }
    javaScriptScopeTree(expression, sourceType = 'script') {
        return this.#runTask("javaScriptScopeTree" /* FormatterActions.FormatterActions.JAVASCRIPT_SCOPE_TREE */, { content: expression, sourceType })
            .then(result => result || null);
    }
}
class Task {
    method;
    params;
    callback;
    errorCallback;
    constructor(method, params, callback, errorCallback) {
        this.method = method;
        this.params = params;
        this.callback = callback;
        this.errorCallback = errorCallback;
    }
}
export function formatterWorkerPool() {
    return FormatterWorkerPool.instance();
}
//# sourceMappingURL=FormatterWorkerPool.js.map