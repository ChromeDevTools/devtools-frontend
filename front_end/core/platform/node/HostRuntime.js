// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Fs from 'node:fs';
import * as Url from 'node:url';
import * as WorkerThreads from 'node:worker_threads';
class NodeWorkerScope {
    postMessage(message, transfer) {
        WorkerThreads.parentPort?.postMessage(message, transfer);
    }
    set onmessage(listener) {
        WorkerThreads.parentPort?.addEventListener('message', msg => {
            listener(msg);
        });
    }
}
class NodeWorker {
    #worker;
    #workerPromise;
    /** Resolves once the thread is done starting: the worker is ready, has failed, or is gone. */
    #started;
    #disposed = false;
    #rejectWorkerPromise;
    constructor(url) {
        const worker = new WorkerThreads.Worker(new URL(url));
        this.#worker = worker;
        const { promise: started, resolve: markStarted } = Promise.withResolvers();
        this.#started = started;
        this.#workerPromise = new Promise((resolve, reject) => {
            this.#rejectWorkerPromise = reject;
            worker.once('message', (message) => {
                if (message === 'workerReady') {
                    resolve(worker);
                    markStarted();
                }
            });
            worker.on('error', reject);
        });
        // A worker that fails to start never becomes ready.
        worker.once('error', () => markStarted());
        worker.once('exit', () => markStarted());
        // Prevent unhandled promise rejections if the worker is terminated early.
        this.#workerPromise.catch(() => { });
    }
    postMessage(message, transfer) {
        void this.#workerPromise.then(worker => {
            if (!this.#disposed) {
                worker.postMessage(message, transfer);
            }
        });
    }
    dispose() {
        if (this.#disposed) {
            return;
        }
        this.#disposed = true;
        // Node.js aborts the whole process with "Check failed: !is_null()" if a thread is terminated
        // while V8 evaluates the modules that depend on a module with top-level await, and our workers
        // start that way: core/platform/HostRuntime.ts has one. https://crrev.com/c/7653802 fixed this
        // in V8 14.8, but Node.js 26 is on V8 14.6. So wait until the worker is done starting.
        void this.#started.then(() => this.#worker.terminate());
    }
    terminate(immediately) {
        if (immediately) {
            this.#rejectWorkerPromise?.(new Error('Worker terminated'));
        }
        this.dispose();
    }
    set onmessage(listener) {
        void this.#workerPromise.then(worker => {
            worker.on('message', (data) => {
                if (!this.#disposed) {
                    listener({ data, ports: [] });
                }
            });
        });
    }
    set onerror(listener) {
        void this.#workerPromise.then(worker => {
            worker.on('error', (error) => {
                if (!this.#disposed) {
                    listener({ type: 'error', ...error, message: error.message, error });
                }
            });
        }, (error) => {
            if (!this.#disposed) {
                listener({ type: 'error', ...error, message: error.message, error });
            }
        });
    }
}
class NodeCacheEntry {
    #entries = new Map();
    async put(url, response) {
        this.#entries.set(url, response.clone());
    }
    async match(url) {
        return this.#entries.get(url)?.clone();
    }
}
class NodeCacheStorage {
    #caches = new Map();
    async open(name) {
        let cache = this.#caches.get(name);
        if (!cache) {
            cache = new NodeCacheEntry();
            this.#caches.set(name, cache);
        }
        return cache;
    }
    async delete(name) {
        return this.#caches.delete(name);
    }
}
const nodeCacheStorage = new NodeCacheStorage();
export const HOST_RUNTIME = {
    createWorker(url) {
        return new NodeWorker(url);
    },
    workerScope: new NodeWorkerScope(),
    getOnLine() {
        return true;
    },
    getUserAgent() {
        return 'Node.js';
    },
    getLocalStorage() {
        return undefined;
    },
    getCacheStorage() {
        return nodeCacheStorage;
    },
    getDevicePixelRatio() {
        return 1;
    },
    async saveScreenshot(_options) { },
    async copyScreenshot(_options) { },
    revokeLastScreenshotUrl() { },
    async loadTextFile(url) {
        return await Fs.promises.readFile(Url.fileURLToPath(url), 'utf-8');
    },
    evaluateCSS(_dataValue, _customExpr) {
        return null;
    },
    removeCSSEvaluationElement() { },
};
//# sourceMappingURL=HostRuntime.js.map