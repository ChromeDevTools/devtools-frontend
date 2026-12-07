// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/**
 * Minimal flattened CDP WebSocket client without Puppeteer target-wait
 * overhead.
 */
export class CdpClient {
  #ws;
  #nextId = 1;
  #pending = new Map();
  #handlers = new Map();
  #closed;
  #rejectClosed;

  constructor(ws) {
    this.#ws = ws;
    const {promise, reject} = Promise.withResolvers();
    this.#closed = promise;
    this.#rejectClosed = reject;
    // Prevent unhandled rejections during normal shutdown when closed is not awaited.
    this.#closed.catch(() => {});
    ws.onmessage = event => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.#pending.has(msg.id)) {
        const {resolve, reject} = this.#pending.get(msg.id);
        this.#pending.delete(msg.id);
        if (msg.error) {
          reject(new Error(`${msg.error.message} (${msg.error.code})`));
        } else {
          resolve(msg.result);
        }
        return;
      }
      if (msg.method) {
        for (const handler of [...(this.#handlers.get(msg.method) || [])]) {
          handler(msg.params, msg.sessionId);
        }
      }
    };
    ws.onclose = () => this.#rejectPending(new Error('CDP WebSocket closed.'));
    ws.onerror = err => this.#rejectPending(err.error ?? new Error('CDP WebSocket error.'));
  }

  get closed() {
    return this.#closed;
  }

  #rejectPending(err) {
    this.#rejectClosed(err);
    for (const {reject} of this.#pending.values()) {
      reject(err);
    }
    this.#pending.clear();
  }

  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = err => reject(err.error ?? new Error('WebSocket connection error'));
    });
    return new CdpClient(ws);
  }

  send(method, params = {}, sessionId = undefined) {
    return new Promise((resolve, reject) => {
      if (this.#ws.readyState !== WebSocket.OPEN) {
        reject(new Error('CDP WebSocket is not open.'));
        return;
      }
      const id = this.#nextId++;
      const payload = sessionId ? {id, method, params, sessionId} : {id, method, params};
      const serialized = JSON.stringify(payload);
      this.#pending.set(id, {resolve, reject});
      try {
        this.#ws.send(serialized);
      } catch (err) {
        this.#pending.delete(id);
        reject(err);
      }
    });
  }

  on(method, handler) {
    if (!this.#handlers.has(method)) {
      this.#handlers.set(method, new Set());
    }
    this.#handlers.get(method).add(handler);
  }

  once(method, handler) {
    const wrapper = (params, sessionId) => {
      this.#handlers.get(method)?.delete(wrapper);
      handler(params, sessionId);
    };
    this.on(method, wrapper);
  }

  close() {
    this.#ws.close();
  }
}
