// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

// Run these tests with:
//   vpython3 third_party/node/node.py --output node_modules/mocha/bin/mocha.js scripts/benchmark_startup/cdp_client.test.mjs

import {assert} from 'chai';

import {CdpClient} from './cdp_client.mjs';

function createFakeWs() {
  const sent = [];
  const ws = {
    readyState: WebSocket.OPEN,
    send: data => sent.push(JSON.parse(data)),
    close: () => {
      ws.readyState = WebSocket.CLOSED;
    },
    onmessage: null,
    onclose: null,
    onerror: null,
  };
  return {ws, sent};
}

describe('benchmark_startup/cdp_client', () => {
  it('routes command results, protocol errors, and flattened session events', async () => {
    const {ws, sent} = createFakeWs();
    const client = new CdpClient(ws);

    const okPromise = client.send('Runtime.evaluate', {expression: '1'}, 'sess-1');
    const errPromise = client.send('Bad.method');
    assert.deepStrictEqual(sent[0], {id: 1, method: 'Runtime.evaluate', params: {expression: '1'}, sessionId: 'sess-1'});
    assert.deepStrictEqual(sent[1], {id: 2, method: 'Bad.method', params: {}});

    ws.onmessage({data: JSON.stringify({id: 1, result: {value: 1}})});
    ws.onmessage({data: JSON.stringify({id: 2, error: {code: -32601, message: 'Not found'}})});

    assert.deepStrictEqual(await okPromise, {value: 1});
    let protocolErr = null;
    try {
      await errPromise;
    } catch (err) {
      protocolErr = err;
    }
    assert.match(protocolErr?.message ?? '', /Not found \(-32601\)/);

    const received = [];
    const onceCalls = [];
    // Register once() before on() to verify removing the once() listener does not skip later listeners.
    client.once('Runtime.consoleAPICalled', (params, sessionId) => onceCalls.push({params, sessionId}));
    client.on('Runtime.consoleAPICalled', (params, sessionId) => received.push({params, sessionId}));

    ws.onmessage({data: JSON.stringify({method: 'Runtime.consoleAPICalled', params: {n: 1}, sessionId: 'sess-1'})});
    ws.onmessage({data: JSON.stringify({method: 'Runtime.consoleAPICalled', params: {n: 2}, sessionId: 'sess-1'})});

    assert.lengthOf(received, 2);
    assert.deepStrictEqual(onceCalls, [{params: {n: 1}, sessionId: 'sess-1'}]);
    client.close();
  });

  it('rejects cleanly when serialization or ws.send throws synchronously', async () => {
    const {ws} = createFakeWs();
    const client = new CdpClient(ws);

    let bigintErr = null;
    try {
      await client.send('Bad.bigint', {val: 1n});
    } catch (err) {
      bigintErr = err;
    }
    assert.instanceOf(bigintErr, TypeError);

    ws.send = () => {
      throw new Error('sync send failure');
    };
    let sendErr = null;
    try {
      await client.send('Runtime.evaluate', {expression: '1'});
    } catch (err) {
      sendErr = err;
    }
    assert.match(sendErr?.message ?? '', /sync send failure/);

    // Subsequent valid sends still work after synchronous send failures.
    const sent = [];
    ws.send = data => sent.push(JSON.parse(data));
    const ok = client.send('Browser.getVersion');
    assert.lengthOf(sent, 1);
    ws.onmessage({data: JSON.stringify({id: sent[0].id, result: {product: 'Chrome'}})});
    assert.deepStrictEqual(await ok, {product: 'Chrome'});
  });

  it('rejects pending send() calls and closed promise on WebSocket error events', async () => {
    const first = createFakeWs();
    const client1 = new CdpClient(first.ws);
    const pending1 = client1.send('Tracing.end');
    first.ws.onerror({error: new Error('boom')});

    let err1 = null;
    try {
      await pending1;
    } catch (err) {
      err1 = err;
    }
    assert.strictEqual(err1?.message, 'boom');

    let closedErr1 = null;
    try {
      await client1.closed;
    } catch (err) {
      closedErr1 = err;
    }
    assert.strictEqual(closedErr1?.message, 'boom');

    // Falls back to a default message when the error event has no nested error object.
    const second = createFakeWs();
    const client2 = new CdpClient(second.ws);
    const pending2 = client2.send('Tracing.end');
    second.ws.onerror({});

    let err2 = null;
    try {
      await pending2;
    } catch (err) {
      err2 = err;
    }
    assert.match(err2?.message ?? '', /CDP WebSocket error/);

    let closedErr2 = null;
    try {
      await client2.closed;
    } catch (err) {
      closedErr2 = err;
    }
    assert.match(closedErr2?.message ?? '', /CDP WebSocket error/);
  });

  it('rejects pending send() calls and closed promise on unexpected WebSocket close', async () => {
    const {ws, sent} = createFakeWs();
    const client = new CdpClient(ws);
    const pending = client.send('Tracing.end');
    assert.lengthOf(sent, 1);

    // Racing an event-driven wait against client.closed settles on disconnect.
    const eventWait = new Promise(resolve => client.once('Tracing.tracingComplete', resolve));
    ws.readyState = WebSocket.CLOSED;
    ws.onclose();

    let pendingErr = null;
    try {
      await pending;
    } catch (err) {
      pendingErr = err;
    }
    assert.match(pendingErr?.message ?? '', /CDP WebSocket closed/);

    let raceErr = null;
    try {
      await Promise.race([eventWait, client.closed]);
    } catch (err) {
      raceErr = err;
    }
    assert.match(raceErr?.message ?? '', /CDP WebSocket closed/);

    let sendAfterCloseErr = null;
    try {
      await client.send('Browser.close');
    } catch (err) {
      sendAfterCloseErr = err;
    }
    assert.match(sendAfterCloseErr?.message ?? '', /not open/);
  });
});
