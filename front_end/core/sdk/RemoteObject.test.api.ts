// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import sinon from 'sinon';

import {describe, it, type State} from '../../../test/api/mocha-interface.js';

import * as SDK from './sdk.js';

describe('ScopeRemoteObject API Test', () => {
  it('modifies local variables of a paused call frame', async ({inspectedPage, universe}) => {
    const primaryTarget = universe.targetManager.primaryPageTarget();
    assert.isNotNull(primaryTarget);
    const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
    assert.isNotNull(debuggerModel);

    await inspectedPage.goToHtml('<!DOCTYPE html><html><body></body></html>');
    const paused = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
    void inspectedPage.evaluate(() => {
      const script = document.createElement('script');
      script.textContent = `
        function callee(x) {
          var y = 20;
          debugger;
        }

        function testFunction() {
          var localObject1 = {a: 310};
          var localObject2 = 42;
          callee(4000);
        }
        setTimeout(testFunction, 0);`;
      document.body.appendChild(script);
    });
    await paused;

    try {
      // The variables live in the caller of the function we are paused in.
      const callerFrame = debuggerModel.debuggerPausedDetails()?.callFrames[1];
      assert.exists(callerFrame);
      debuggerModel.setSelectedCallFrame(callerFrame);
      const evaluate = async(expression: string): Promise<unknown> => {
        const result = await debuggerModel.evaluateOnSelectedCallFrame({expression});
        assert.notProperty(result, 'error');
        assert.property(result, 'object');
        return 'object' in result ? result.object.value : undefined;
      };
      assert.strictEqual(await evaluate('localObject1.a'), 310);
      assert.strictEqual(await evaluate('localObject2'), 42);

      const localScopeObject = (await callerFrame.scopeChain())[0].object();
      assert.isUndefined(await localScopeObject.setPropertyValue('localObject1', '({a: -290})'));
      assert.isUndefined(await localScopeObject.setPropertyValue({value: 'localObject2'}, '123'));

      assert.strictEqual(await evaluate('localObject1.a'), -290);
      assert.strictEqual(await evaluate('localObject2'), 123);
    } finally {
      if (debuggerModel.isPaused()) {
        await debuggerModel.resume();
      }
    }
  });
});

async function setupPropertyValueTarget({inspectedPage, universe}: State): Promise<{
  primaryTarget: SDK.Target.Target,
  object1: SDK.RemoteObject.RemoteObject,
  dumpObject1: () => Promise<string>,
  evaluateBoolean: (expression: string) => Promise<boolean>,
}> {
  const primaryTarget = universe.targetManager.primaryPageTarget();
  assert.isNotNull(primaryTarget);
  const runtimeModel = primaryTarget.model(SDK.RuntimeModel.RuntimeModel);
  assert.isNotNull(runtimeModel);

  await inspectedPage.goToHtml(`
    <!DOCTYPE html>
    <html>
      <body>
        <script>
          var object1 = {foo: 1};
          var object2 = {bar: 2};
        </script>
      </body>
    </html>
  `);

  const runtimeAgent = primaryTarget.runtimeAgent();
  const eval1 = await runtimeAgent.invoke_evaluate({expression: 'object1'});
  assert.isUndefined(eval1.getError());
  assert.isUndefined(eval1.exceptionDetails);
  const object1 = runtimeModel.createRemoteObject(eval1.result);

  const dumpObject1 = async(): Promise<string> => {
    const response = await runtimeAgent.invoke_evaluate({
      expression: `JSON.stringify(object1, function(key, value) {
        if (typeof value === 'number' && !isFinite(value)) {
          return String(value);
        }
        return value;
      })`,
    });
    assert.isUndefined(response.getError());
    assert.isUndefined(response.exceptionDetails);
    return response.result.value as string;
  };

  const evaluateBoolean = async(expression: string): Promise<boolean> => {
    const response = await runtimeAgent.invoke_evaluate({expression});
    assert.isUndefined(response.getError());
    assert.isUndefined(response.exceptionDetails);
    return Boolean(response.result.value);
  };

  return {primaryTarget, object1, dumpObject1, evaluateBoolean};
}

describe('RemoteObject.setPropertyValue API Test', () => {
  it('sets primitive, handle, undefined, zero, null, and empty string property values', async state => {
    const {object1, dumpObject1, evaluateBoolean} = await setupPropertyValueTarget(state);
    const nameFoo = SDK.RemoteObject.RemoteObject.toCallArgument('foo');
    assert.strictEqual(await dumpObject1(), '{"foo":1}');

    assert.isUndefined(await object1.setPropertyValue(nameFoo, '2'));
    assert.strictEqual(await dumpObject1(), '{"foo":2}');

    assert.isUndefined(await object1.setPropertyValue(nameFoo, 'object2'));
    assert.strictEqual(await dumpObject1(), '{"foo":{"bar":2}}');
    assert.isTrue(await evaluateBoolean('object1.foo === object2'));

    assert.isUndefined(await object1.setPropertyValue(nameFoo, 'undefined'));
    assert.strictEqual(await dumpObject1(), '{}');
    assert.isTrue(await evaluateBoolean('\'foo\' in object1 && object1.foo === undefined'));

    assert.isUndefined(await object1.setPropertyValue(nameFoo, '0'));
    assert.strictEqual(await dumpObject1(), '{"foo":0}');

    assert.isUndefined(await object1.setPropertyValue(nameFoo, 'null'));
    assert.strictEqual(await dumpObject1(), '{"foo":null}');

    assert.isUndefined(await object1.setPropertyValue(nameFoo, '""'));
    assert.strictEqual(await dumpObject1(), '{"foo":""}');
  });

  it('returns the thrown error and preserves the property when evaluation throws', async state => {
    const {object1, dumpObject1} = await setupPropertyValueTarget(state);
    const nameFoo = SDK.RemoteObject.RemoteObject.toCallArgument('foo');
    assert.isUndefined(await object1.setPropertyValue(nameFoo, '""'));
    assert.strictEqual(await dumpObject1(), '{"foo":""}');

    const error = await object1.setPropertyValue(nameFoo, 'throw \'exception\'');
    assert.strictEqual(error, 'exception');
    assert.strictEqual(await dumpObject1(), '{"foo":""}');
  });

  it('sets non-finite numbers and negative zero', async state => {
    const {object1, dumpObject1, evaluateBoolean} = await setupPropertyValueTarget(state);
    const nameFoo = SDK.RemoteObject.RemoteObject.toCallArgument('foo');

    assert.isUndefined(await object1.setPropertyValue(nameFoo, 'NaN'));
    assert.isUndefined(
        await object1.setPropertyValue(SDK.RemoteObject.RemoteObject.toCallArgument('foo1'), 'Infinity'));
    assert.isUndefined(
        await object1.setPropertyValue(SDK.RemoteObject.RemoteObject.toCallArgument('foo2'), '-Infinity'));
    assert.strictEqual(await dumpObject1(), '{"foo":"NaN","foo1":"Infinity","foo2":"-Infinity"}');

    assert.isUndefined(await object1.setPropertyValue(nameFoo, '1/-Infinity'));
    assert.isTrue(await evaluateBoolean('1 / object1.foo === -Infinity'));
  });

  it('releases the temporary object handle created when setting an object value', async state => {
    const {primaryTarget, object1, dumpObject1} = await setupPropertyValueTarget(state);
    const nameFoo = SDK.RemoteObject.RemoteObject.toCallArgument('foo');
    const releaseObjectSpy = sinon.spy(primaryTarget.runtimeAgent(), 'invoke_releaseObject');

    try {
      assert.isUndefined(await object1.setPropertyValue(nameFoo, '[1,2,3]'));
      sinon.assert.calledOnceWithMatch(releaseObjectSpy, {objectId: sinon.match.string});
      await Promise.all(releaseObjectSpy.returnValues);
      assert.strictEqual(await dumpObject1(), '{"foo":[1,2,3]}');
    } finally {
      releaseObjectSpy.restore();
    }
  });

  it('sets and deletes symbol property values', async state => {
    const {primaryTarget, object1, evaluateBoolean} = await setupPropertyValueTarget(state);
    const runtimeModel = primaryTarget.model(SDK.RuntimeModel.RuntimeModel);
    assert.isNotNull(runtimeModel);
    const runtimeAgent = primaryTarget.runtimeAgent();

    const initSymbol = await runtimeAgent.invoke_evaluate({
      expression: 'var symbol1 = Symbol("a"); object1[symbol1] = 2; symbol1',
    });
    assert.isUndefined(initSymbol.getError());
    assert.isUndefined(initSymbol.exceptionDetails);

    const symbolObject = runtimeModel.createRemoteObject(initSymbol.result);
    try {
      assert.strictEqual(symbolObject.type, 'symbol');
      assert.isUndefined(symbolObject.subtype);
      assert.strictEqual(symbolObject.description, 'Symbol(a)');
      assert.isFalse(symbolObject.hasChildren);
      const name = SDK.RemoteObject.RemoteObject.toCallArgument(symbolObject);
      assert.strictEqual(name.objectId, symbolObject.objectId);
      assert.isTrue(await evaluateBoolean('object1[symbol1] === 2'));

      assert.isUndefined(await object1.setPropertyValue(name, '3'));
      assert.isTrue(await evaluateBoolean('object1[symbol1] === 3'));

      assert.isUndefined(await object1.deleteProperty(name));
      assert.isTrue(await evaluateBoolean('!(symbol1 in object1) && object1[symbol1] === undefined'));
    } finally {
      symbolObject.release();
    }
  });
});
