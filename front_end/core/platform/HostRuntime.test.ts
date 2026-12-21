// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';

import * as Platform from './platform.js';

/**
 * A Node.js worker that announces on a `BroadcastChannel` that it has started.
 * Like the DevTools workers, it posts 'workerReady' as the last step of that.
 */
function workerUrl(channelName: string): string {
  const source = `
    import {parentPort} from 'node:worker_threads';
    new BroadcastChannel(${JSON.stringify(channelName)}).postMessage('started');
    parentPort.postMessage('workerReady');
  `;
  return `data:text/javascript,${encodeURIComponent(source)}`;
}

describe('HostRuntime', () => {
  // The tests are for the worker of node/HostRuntime.ts, and the worker script
  // imports `node:worker_threads`, so they run in Node.js only.
  if (Platform.HostRuntime.IS_BROWSER) {
    return;
  }

  describe('createWorker', () => {
    // The Node.js types only declare the `BroadcastChannel` value.
    let channel: InstanceType<typeof BroadcastChannel>;

    beforeEach(() => {
      channel = new BroadcastChannel('HostRuntime.test.ts');
    });

    afterEach(() => {
      // An open channel keeps the process alive.
      channel.close();
    });

    it('terminates the thread of a worker only after the worker has started', async () => {
      const {promise: message, resolve} = Promise.withResolvers<unknown>();
      channel.onmessage = (event: unknown) => resolve((event as {data: unknown}).data);

      const worker = Platform.HostRuntime.HOST_RUNTIME.createWorker(workerUrl(channel.name));
      worker.terminate(/* immediately= */ true);

      assert.strictEqual(await message, 'started');
    });
  });
});
