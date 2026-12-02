// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Common from './common.js';

describe('Mutex', () => {
  it('should acquire the lock immediately if no one is holding it', async () => {
    const mutex = new Common.Mutex.Mutex();
    const release = await mutex.acquire();
    release();
  });

  it('should acquire the lock once another holder releases it', async () => {
    const mutex = new Common.Mutex.Mutex();
    const lock1 = mutex.acquire();
    let lock2Acquired = false;
    const lock2 = mutex.acquire().then(release => {
      lock2Acquired = true;
      return release;
    });
    const release = await lock1;
    // lock2 should not be resolved yet. Had `acquire` resolved it right away,
    // its `then` callback would already have run before `await lock1` resumed.
    assert.isFalse(lock2Acquired);
    release();
    assert.instanceOf(await lock2, Function);
    assert.isTrue(lock2Acquired);
  });

  it('should throw when release is called more than once', async () => {
    const mutex = new Common.Mutex.Mutex();
    const release = await mutex.acquire();
    release();
    assert.throws(() => release());
  });

  it('should work with run', async () => {
    const mutex = new Common.Mutex.Mutex();
    const lock1 = mutex.acquire();
    let actionStarted = false;
    const action = mutex.run(async () => {
      actionStarted = true;
      return true;
    });
    const release = await lock1;
    // The action should not run yet. Had `run` acquired the lock right away,
    // the action would already have started before `await lock1` resumed.
    assert.isFalse(actionStarted);
    release();
    assert.isTrue(await action);
    assert.isTrue(actionStarted);
  });

  it('should work for two async functions accessing shared state', async () => {
    const mutex = new Common.Mutex.Mutex();
    const shared: string[] = [];
    let action1Resolver = () => {};
    const action1ReadyPromise = new Promise<void>(resolve => {
      action1Resolver = resolve;
    });
    let action2Resolver = () => {};
    const action2ReadyPromise = new Promise<void>(resolve => {
      action2Resolver = resolve;
    });

    async function action1() {
      const release = await mutex.acquire();
      try {
        await action1ReadyPromise;
        shared.push('action1');
      } finally {
        release();
      }
    }

    async function action2() {
      const release = await mutex.acquire();
      try {
        await action2ReadyPromise;
        shared.push('action2');
      } finally {
        release();
      }
    }
    const promises = Promise.all([action1(), action2()]);
    action2Resolver();
    action1Resolver();
    await promises;
    assert.deepEqual(shared, ['action1', 'action2']);
  });
});
