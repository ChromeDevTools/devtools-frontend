// Copyright 2019 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from './common.js';

describe('ObjectWrapper', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let obj: Common.ObjectWrapper.ObjectWrapper<any>;
  beforeEach(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    obj = new Common.ObjectWrapper.ObjectWrapper<any>();
  });

  describe('event listeners', () => {
    it('adds event listeners', done => {
      obj.addEventListener('foo', () => {
        done();
      });

      obj.dispatchEventToListeners('foo');
    });

    it('reports event listeners correctly', () => {
      const callback = () => {};

      obj.addEventListener('foo', callback);
      assert.isTrue(obj.hasEventListeners('foo'));

      obj.removeEventListener('foo', callback);
      assert.isFalse(obj.hasEventListeners('foo'));
    });

    it('fires event listeners once', async () => {
      const fireOnce = obj.once('foo');
      obj.dispatchEventToListeners('foo');
      await fireOnce;

      assert.isFalse(obj.hasEventListeners('foo'));
    });

    it('fires event listeners multiple times', () => {
      let count = 0;
      const callback = () => {
        count++;
      };

      obj.addEventListener('foo', callback);
      obj.dispatchEventToListeners('foo');
      obj.dispatchEventToListeners('foo');
      assert.strictEqual(count, 2);
    });

    it('fires event listeners with data', done => {
      const callback = (evt: {data: {bar: string}}) => {
        assert.strictEqual(evt.data.bar, 'baz');
        done();
      };

      obj.addEventListener('foo', callback);
      obj.dispatchEventToListeners('foo', {bar: 'baz'});
    });

    it('fires event listeners with source', done => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const callback = (evt: Common.EventTarget.EventTargetEvent<any, any>) => {
        assert.strictEqual(evt.source, obj);
        done();
      };

      obj.addEventListener('foo', callback);
      obj.dispatchEventToListeners('foo');
    });

    it('handles removal of non-existent listener', () => {
      assert.doesNotThrow(() => {
        obj.removeEventListener('foo', () => {});
      });
    });

    it('handles dispatch of events with zero listeners', () => {
      assert.doesNotThrow(() => {
        obj.dispatchEventToListeners('foo');
      });
    });

    it('handle errors in sync event handlers', () => {
      const consoleError = sinon.stub(console, 'error');
      const callback = sinon.stub();
      const throwCallback = sinon.stub().throws('Sync throw');
      const callbackTwo = sinon.stub();
      obj.addEventListener('foo', callback);
      obj.addEventListener('foo', throwCallback);
      obj.addEventListener('foo', callbackTwo);

      obj.dispatchEventToListeners('foo');

      sinon.assert.calledOnce(callback);
      sinon.assert.calledOnce(throwCallback);
      sinon.assert.calledOnce(callbackTwo);
      sinon.assert.calledOnce(consoleError);
    });

    it('removes listener on scope exit when bound with `using`', () => {
      const callback = sinon.stub();
      const thisObj = {};
      {
        using listener = obj.addEventListener('foo', callback, thisObj);
        assert.isTrue(obj.hasEventListeners('foo'));
        obj.dispatchEventToListeners('foo');
        sinon.assert.calledOnce(callback);
        sinon.assert.calledOn(callback, thisObj);
      }

      assert.isFalse(obj.hasEventListeners('foo'));
      obj.dispatchEventToListeners('foo');
      sinon.assert.calledOnce(callback);
    });

    it('removes listeners registered with `DisposableStack.prototype.use()`', () => {
      const callbackOne = sinon.stub();
      const callbackTwo = sinon.stub();
      const stack = new DisposableStack();
      stack.use(obj.addEventListener('foo', callbackOne));
      stack.use(obj.addEventListener('bar', callbackTwo));

      obj.dispatchEventToListeners('foo');
      obj.dispatchEventToListeners('bar');
      sinon.assert.calledOnce(callbackOne);
      sinon.assert.calledOnce(callbackTwo);

      stack.dispose();
      assert.isFalse(obj.hasEventListeners('foo'));
      assert.isFalse(obj.hasEventListeners('bar'));

      obj.dispatchEventToListeners('foo');
      obj.dispatchEventToListeners('bar');
      sinon.assert.calledOnce(callbackOne);
      sinon.assert.calledOnce(callbackTwo);
    });

    it('remains backward-compatible with `Common.EventTarget.removeEventListeners()`', () => {
      const callback = sinon.stub();
      const descriptors = [obj.addEventListener('foo', callback)];
      assert.isTrue(obj.hasEventListeners('foo'));

      Common.EventTarget.removeEventListeners(descriptors);

      assert.lengthOf(descriptors, 0);
      assert.isFalse(obj.hasEventListeners('foo'));
      obj.dispatchEventToListeners('foo');
      sinon.assert.notCalled(callback);
    });
  });
});
