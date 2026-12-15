// Copyright 2019 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import {renderElementIntoDOM} from '../../../testing/DOMHelpers.js';

import * as RenderCoordinator from './render_coordinator.js';

describe('RenderCoordinator', () => {
  it('groups interleaved reads and writes', async () => {
    const order: string[] = [];

    void RenderCoordinator.write('Write 1', () => order.push('Write 1'));
    void RenderCoordinator.read('Read 1', () => order.push('Read 1'));
    void RenderCoordinator.read('Read 2', () => order.push('Read 2'));
    void RenderCoordinator.write('Write 2', () => order.push('Write 2'));
    void RenderCoordinator.read('Read 3', () => order.push('Read 3'));

    await RenderCoordinator.done();
    assert.deepEqual(order, ['Read 1', 'Read 2', 'Read 3', 'Write 1', 'Write 2']);
  });

  it('deduplicates named tasks', async () => {
    const order: string[] = [];

    void RenderCoordinator.read('Named Read', () => order.push('Named Read'));
    void RenderCoordinator.write(() => order.push('Unnamed write 1'));
    void RenderCoordinator.write('Named Write', () => order.push('Named Write 1'));
    void RenderCoordinator.write(() => order.push('Unnamed write 2'));
    void RenderCoordinator.write('Named Write', () => order.push('Named Write 2'));

    await RenderCoordinator.done();
    assert.deepEqual(order, ['Named Read', 'Unnamed write 1', 'Named Write 2', 'Unnamed write 2']);
  });

  it('handles nested reads and writes', async () => {
    const order: string[] = [];

    void RenderCoordinator.read('Read 1', () => {
      order.push('Read 1');
      void RenderCoordinator.write('Write 1', () => order.push('Write 1'));
    });

    void RenderCoordinator.read('Read 2', () => {
      order.push('Read 2');
      void RenderCoordinator.write('Write 2', () => {
        order.push('Write 2');
        void RenderCoordinator.write('Write 3', () => order.push('Write 3'));
      });
      void RenderCoordinator.read('Read 3', () => order.push('Read 3'));
    });

    await RenderCoordinator.done();
    assert.deepEqual(order, ['Read 1', 'Read 2', 'Read 3', 'Write 1', 'Write 2', 'Write 3']);
  });

  it('completes work added while evaluating the last item in the queue', async () => {
    const order: string[] = [];
    void RenderCoordinator.read('Read', () => {
      order.push('Read');
      // This write is added when we are evaluating the last item in the queue,
      // and it should be enqueued correctly for the test to pass.
      void RenderCoordinator.write('Write at end', () => order.push('Write at end'));
    });

    await RenderCoordinator.done();
    assert.deepEqual(order, ['Read', 'Write at end']);
  });

  it('returns values', async () => {
    const element = document.createElement('div');
    element.style.height = '800px';
    renderElementIntoDOM(element);

    const height = await RenderCoordinator.read(() => element.clientHeight);
    await RenderCoordinator.done();

    element.remove();
    assert.strictEqual(height, 800);
  });

  it('awaits async callbacks', async () => {
    const expected = 100;
    let targetValue = 0;
    const delayedSet = (value: number, timeout: number): Promise<void> => {
      return new Promise(resolve => setTimeout(() => {
                           targetValue = value;
                           resolve();
                         }, timeout));
    };

    void RenderCoordinator.write(async () => await delayedSet(expected, 100));
    await RenderCoordinator.done();

    assert.strictEqual(targetValue, expected);
  });

  it('throws if there is a read-write deadlock (blocked on read)', async () => {
    const read = () => {};
    try {
      await RenderCoordinator.write(async () => {
        // Awaiting a read block within a write should block because
        // this write can't proceed until the read has completed, but
        // the read won't start until this write has completed.
        await RenderCoordinator.read(read);
      });
      assert.fail('Expected deadlock error');
    } catch (err) {
      assert.strictEqual(err.toString(), new Error('Writers took over 1500ms. Possible deadlock?').toString());
    }
    await RenderCoordinator.done();
  });

  it('throws if there is a write deadlock (blocked on write)', async () => {
    const write = () => {};
    try {
      await RenderCoordinator.read(async () => {
        // Awaiting a write block within a read should block because
        // this read can't proceed until the write has completed, but
        // the write won't start until this read has completed.
        await RenderCoordinator.write(write);
      });
      assert.fail('Expected deadlock error');
    } catch (err) {
      assert.strictEqual(err.toString(), new Error('Readers took over 1500ms. Possible deadlock?').toString());
    }
    await RenderCoordinator.done();
  });

  it('cleans up deadlock timeout promises when flushed with fake timers', () => {
    sinon.useFakeTimers();
    void RenderCoordinator.read('Pending Read', () => {});
    void RenderCoordinator.write('Pending Write', () => {});
    // Leave work queued so root afterEach exercises sinon.clock.runToLast() -> restore() -> checkForPendingActivity().
  });
});
