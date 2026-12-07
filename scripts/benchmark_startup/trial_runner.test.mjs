// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

// Run these tests with:
//   vpython3 third_party/node/node.py --output node_modules/mocha/bin/mocha.js scripts/benchmark_startup/trial_runner.test.mjs

import {assert} from 'chai';
import {EventEmitter} from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {runSingleTrial, seedPanelPreference, startTestPageServer} from './trial_runner.mjs';

function createFakeProcess() {
  const proc = new EventEmitter();
  proc.pid = 12345;
  proc.exitCode = null;
  proc.signalCode = null;
  proc.killed = false;
  proc.stderr = new EventEmitter();
  proc.stderr.resumed = false;
  proc.stderr.resume = () => {
    proc.stderr.resumed = true;
  };
  proc.kill = signal => {
    proc.killed = true;
    proc.signalCode = signal;
    proc.emit('exit', null, signal);
  };
  proc.finish = (code = 0, signal = null) => {
    proc.exitCode = code;
    proc.signalCode = signal;
    proc.emit('exit', code, signal);
  };
  return proc;
}

function createFakeCdp(onSend) {
  const handlers = new Map();
  const calls = [];
  const client = {
    closed: new Promise(() => {}),
    calls,
    send: async (method, params = {}, sessionId = undefined) => {
      calls.push({method, params, sessionId});
      return await onSend?.(method, params, sessionId, client);
    },
    on: (method, handler) => {
      if (!handlers.has(method)) {
        handlers.set(method, new Set());
      }
      handlers.get(method).add(handler);
    },
    once: (method, handler) => {
      const wrapper = (params, sessionId) => {
        handlers.get(method)?.delete(wrapper);
        handler(params, sessionId);
      };
      client.on(method, wrapper);
    },
    emitEvent: (method, params, sessionId) => {
      for (const handler of [...(handlers.get(method) || [])]) {
        handler(params, sessionId);
      }
    },
    close: () => {},
  };
  return client;
}

const SAMPLE_TRACE_EVENTS = [
  {name: 'WebContentsImpl::Init', ph: 'X', ts: 1_000_000},
  {
    name: 'navigationStart',
    pid: 42,
    tid: 42,
    ts: 1_002_000,
    args: {data: {documentLoaderURL: 'devtools://devtools/bundled/devtools_app.html'}},
  },
  {name: 'f12-tabs-ready', pid: 42, tid: 42, ts: 1_200_000},
  {name: 'f12-elements-ready', pid: 42, tid: 42, ts: 1_500_000},
  {name: 'f12-styles-ready', pid: 42, tid: 42, ts: 1_700_000},
  {name: 'f12-panel-ready', pid: 42, tid: 42, ts: 1_400_000},
];

describe('benchmark_startup/trial_runner', () => {
  describe('seedPanelPreference', () => {
    it('writes panel-selected-tab while preserving existing Preferences', async () => {
      const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dt-bench-prefs-test-'));
      try {
        const defaultDir = path.join(dir, 'Default');
        const prefsPath = path.join(defaultDir, 'Preferences');
        await fs.mkdir(defaultDir, {recursive: true});
        await fs.writeFile(prefsPath, JSON.stringify({existing: true, devtools: {preferences: {theme: '"dark"'}}}));

        await seedPanelPreference(dir, 'network');

        const parsed = JSON.parse(await fs.readFile(prefsPath, 'utf8'));
        assert.isTrue(parsed.existing);
        assert.strictEqual(parsed.devtools.preferences.theme, '"dark"');
        assert.strictEqual(parsed.devtools.preferences['panel-selected-tab'], '"network"');
      } finally {
        await fs.rm(dir, {recursive: true, force: true});
      }
    });

    it('recovers cleanly when Preferences contains non-object JSON', async () => {
      const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dt-bench-prefs-null-'));
      try {
        const defaultDir = path.join(dir, 'Default');
        const prefsPath = path.join(defaultDir, 'Preferences');
        await fs.mkdir(defaultDir, {recursive: true});
        await fs.writeFile(prefsPath, 'null');

        await seedPanelPreference(dir, 'console');

        const parsed = JSON.parse(await fs.readFile(prefsPath, 'utf8'));
        assert.strictEqual(parsed.devtools.preferences['panel-selected-tab'], '"console"');
      } finally {
        await fs.rm(dir, {recursive: true, force: true});
      }
    });
  });

  describe('startTestPageServer', () => {
    it('serves an HTML page with the requested number of rows on localhost', async () => {
      const server = await startTestPageServer(5);
      try {
        assert.match(server.url, /^http:\/\/127\.0\.0\.1:\d+\/$/);
        const response = await fetch(server.url);
        assert.strictEqual(response.status, 200);
        const body = await response.text();
        assert.include(body, 'Startup Benchmark (5 elements)');
        assert.lengthOf(body.match(/class="row"/g) ?? [], 5);
      } finally {
        await server.close();
      }
    });
  });

  describe('runSingleTrial', () => {
    async function withTempProfile(fn) {
      const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dt-bench-trial-test-'));
      try {
        await fn(dir);
      } finally {
        await fs.rm(dir, {recursive: true, force: true});
      }
    }

    it('parses chunked stderr WS URL, runs elements trial, and closes Chrome gracefully', async () => {
      await withTempProfile(async userDataDir => {
        const proc = createFakeProcess();
        let connectedUrl = null;
        const cdp = createFakeCdp((method, _params, _sessionId, client) => {
          if (method === 'Target.createTarget') {
            client.emitEvent('Target.attachedToTarget', {
              sessionId: 'dt-1',
              targetInfo: {url: 'devtools://devtools/bundled/devtools_app.html'},
              waitingForDebugger: false,
            });
            client.emitEvent(
                'Runtime.executionContextCreated',
                {context: {origin: 'devtools://devtools', auxData: {isDefault: true}}}, 'dt-1');
            for (const label of ['tabs', 'elements', 'styles']) {
              client.emitEvent('Runtime.consoleAPICalled', {args: [{value: `__DT_BENCH_MARK__:${label}`}]});
            }
          } else if (method === 'Tracing.end') {
            client.emitEvent('Tracing.dataCollected', {value: SAMPLE_TRACE_EVENTS});
            client.emitEvent('Tracing.tracingComplete', {dataLossOccurred: false});
          } else if (method === 'Browser.close') {
            proc.finish(0);
          }
        });

        const result = await runSingleTrial({
          binary: '/fake/chrome',
          frontendDir: '/fake/front_end',
          testUrl: 'http://127.0.0.1:9999/',
          userDataDir,
          headless: true,
          cpuThrottle: 1,
          minElementRows: 10,
          panel: 'elements',
          minimalTrace: false,
          timeoutMs: 5000,
          spawnProcess: () => {
            queueMicrotask(() => {
              // Split the DevTools listening line across two pipe chunks.
              proc.stderr.emit('data', Buffer.from('DevTools listening on ws://127.0.0.1:9222'));
              proc.stderr.emit('data', Buffer.from('/devtools/browser/abc\n'));
            });
            return proc;
          },
          connectCdp: async url => {
            connectedUrl = url;
            return cdp;
          },
        });

        assert.strictEqual(connectedUrl, 'ws://127.0.0.1:9222/devtools/browser/abc');
        assert.isTrue(proc.stderr.resumed);
        assert.strictEqual(proc.stderr.listenerCount('data'), 0);
        assert.strictEqual(result.metrics.tabsMs, 200);
        assert.strictEqual(result.metrics.elementsMs, 500);
        assert.strictEqual(result.metrics.stylesMs, 700);
        const autoAttach = cdp.calls.find(c => c.method === 'Target.setAutoAttach');
        assert.isFalse(autoAttach.params.waitForDebuggerOnStart);
        assert.isUndefined(cdp.calls.find(c => c.method === 'Emulation.setCPUThrottlingRate'));
        // Fresh cold-start elements runs should not create Default/Preferences.
        let prefsExists = true;
        try {
          await fs.access(path.join(userDataDir, 'Default', 'Preferences'));
        } catch {
          prefsExists = false;
        }
        assert.isFalse(prefsExists);
      });
    });

    it('applies CPU throttling with waitForDebuggerOnStart and seeds non-elements or reused profiles', async () => {
      await withTempProfile(async userDataDir => {
        const runWithPanel = async panel => {
          const proc = createFakeProcess();
          const cdp = createFakeCdp((method, _params, _sessionId, client) => {
            if (method === 'Target.createTarget') {
              client.emitEvent('Target.attachedToTarget', {
                sessionId: 'dt-1',
                targetInfo: {url: 'devtools://devtools/bundled/devtools_app.html'},
                waitingForDebugger: true,
              });
              const marks = panel === 'elements' ? ['tabs', 'elements', 'styles'] : ['tabs', 'panel'];
              for (const label of marks) {
                client.emitEvent('Runtime.consoleAPICalled', {args: [{value: `__DT_BENCH_MARK__:${label}`}]});
              }
            } else if (method === 'Tracing.end') {
              client.emitEvent('Tracing.dataCollected', {value: SAMPLE_TRACE_EVENTS});
              client.emitEvent('Tracing.tracingComplete', {dataLossOccurred: false});
            } else if (method === 'Browser.close') {
              proc.finish(0);
            }
          });
          await runSingleTrial({
            binary: '/fake/chrome',
            frontendDir: '/fake/front_end',
            testUrl: 'http://127.0.0.1:9999/',
            userDataDir,
            headless: true,
            cpuThrottle: 4,
            minElementRows: 10,
            panel,
            minimalTrace: true,
            timeoutMs: 5000,
            spawnProcess: () => {
              queueMicrotask(() => {
                proc.stderr.emit('data', Buffer.from('DevTools listening on ws://127.0.0.1:9222/devtools/browser/1\n'));
              });
              return proc;
            },
            connectCdp: async () => cdp,
          });
          return cdp;
        };

        const consoleCdp = await runWithPanel('console');
        assert.isTrue(consoleCdp.calls.find(c => c.method === 'Target.setAutoAttach').params.waitForDebuggerOnStart);
        assert.strictEqual(
            consoleCdp.calls.find(c => c.method === 'Emulation.setCPUThrottlingRate')?.params.rate, 4);
        assert.isDefined(consoleCdp.calls.find(c => c.method === 'Runtime.runIfWaitingForDebugger'));
        const prefsPath = path.join(userDataDir, 'Default', 'Preferences');
        assert.strictEqual(JSON.parse(await fs.readFile(prefsPath, 'utf8')).devtools.preferences['panel-selected-tab'], '"console"');

        // Reusing the same profile for elements must overwrite the stale console tab preference.
        await runWithPanel('elements');
        assert.strictEqual(
            JSON.parse(await fs.readFile(prefsPath, 'utf8')).devtools.preferences['panel-selected-tab'], '"elements"');
      });
    });

    it('throws on trace dataLossOccurred, premature exit during mark wait, and timeout without Tracing.end', async () => {
      await withTempProfile(async userDataDir => {
        // 1. dataLossOccurred.
        const proc1 = createFakeProcess();
        const cdp1 = createFakeCdp((method, _params, _sessionId, client) => {
          if (method === 'Target.createTarget') {
            client.emitEvent('Runtime.consoleAPICalled', {args: [{value: '__DT_BENCH_MARK__:tabs'}]});
            client.emitEvent('Runtime.consoleAPICalled', {args: [{value: '__DT_BENCH_MARK__:panel'}]});
          } else if (method === 'Tracing.end') {
            client.emitEvent('Tracing.tracingComplete', {dataLossOccurred: true});
          } else if (method === 'Browser.close') {
            proc1.finish(0);
          }
        });
        let overflowErr = null;
        try {
          await runSingleTrial({
            binary: '/fake/chrome',
            frontendDir: '/fake/front_end',
            testUrl: 'http://127.0.0.1:9999/',
            userDataDir,
            headless: true,
            cpuThrottle: 1,
            minElementRows: 1,
            panel: 'console',
            minimalTrace: false,
            timeoutMs: 5000,
            spawnProcess: () => {
              queueMicrotask(() => {
                proc1.stderr.emit('data', Buffer.from('DevTools listening on ws://127.0.0.1:9222/devtools/browser/2\n'));
              });
              return proc1;
            },
            connectCdp: async () => cdp1,
          });
        } catch (err) {
          overflowErr = err;
        }
        assert.match(overflowErr?.message ?? '', /dataLossOccurred=true/);

        // 2. Premature Chrome exit fails fast without waiting for timeoutMs.
        const proc2 = createFakeProcess();
        const cdp2 = createFakeCdp(method => {
          if (method === 'Target.createTarget') {
            queueMicrotask(() => proc2.finish(1));
          }
        });
        let exitErr = null;
        try {
          await runSingleTrial({
            binary: '/fake/chrome',
            frontendDir: '/fake/front_end',
            testUrl: 'http://127.0.0.1:9999/',
            userDataDir,
            headless: true,
            cpuThrottle: 1,
            minElementRows: 1,
            panel: 'console',
            minimalTrace: false,
            timeoutMs: 60_000,
            spawnProcess: () => {
              queueMicrotask(() => {
                proc2.stderr.emit('data', Buffer.from('DevTools listening on ws://127.0.0.1:9222/devtools/browser/3\n'));
              });
              return proc2;
            },
            connectCdp: async () => cdp2,
          });
        } catch (err) {
          exitErr = err;
        }
        assert.match(exitErr?.message ?? '', /Chrome exited while waiting for startup marks/);

        // 3. Timeout throws immediately without calling Tracing.end.
        const proc3 = createFakeProcess();
        const cdp3 = createFakeCdp(method => {
          if (method === 'Browser.close') {
            proc3.finish(0);
          }
        });
        let timeoutErr = null;
        try {
          await runSingleTrial({
            binary: '/fake/chrome',
            frontendDir: '/fake/front_end',
            testUrl: 'http://127.0.0.1:9999/',
            userDataDir,
            headless: true,
            cpuThrottle: 1,
            minElementRows: 1,
            panel: 'console',
            minimalTrace: false,
            timeoutMs: 25,
            spawnProcess: () => {
              queueMicrotask(() => {
                proc3.stderr.emit('data', Buffer.from('DevTools listening on ws://127.0.0.1:9222/devtools/browser/4\n'));
              });
              return proc3;
            },
            connectCdp: async () => cdp3,
          });
        } catch (err) {
          timeoutErr = err;
        }
        assert.match(timeoutErr?.message ?? '', /Timed out after 25 ms waiting for f12-tabs-ready\/f12-panel-ready/);
        assert.isUndefined(cdp3.calls.find(c => c.method === 'Tracing.end'));
      });
    });

    it('sends SIGTERM immediately without timer leak when connectCdp fails before client attaches', async () => {
      await withTempProfile(async userDataDir => {
        const proc = createFakeProcess();
        const signals = [];
        const origKill = proc.kill;
        proc.kill = signal => {
          signals.push(signal);
          origKill(signal);
        };

        let connectErr = null;
        try {
          await runSingleTrial({
            binary: '/fake/chrome',
            frontendDir: '/fake/front_end',
            testUrl: 'http://127.0.0.1:9999/',
            userDataDir,
            headless: true,
            cpuThrottle: 1,
            minElementRows: 1,
            panel: 'console',
            minimalTrace: false,
            timeoutMs: 5000,
            spawnProcess: () => {
              queueMicrotask(() => {
                proc.stderr.emit('data', Buffer.from('DevTools listening on ws://127.0.0.1:9222/devtools/browser/5\n'));
              });
              return proc;
            },
            connectCdp: async () => {
              throw new Error('connect refused');
            },
          });
        } catch (err) {
          connectErr = err;
        }
        assert.match(connectErr?.message ?? '', /connect refused/);
        assert.deepStrictEqual(signals, ['SIGTERM']);
      });
    });

    it('terminates Chrome immediately via SIGTERM before rejecting when AbortSignal fires', async () => {
      await withTempProfile(async userDataDir => {
        const proc = createFakeProcess();
        const signals = [];
        const origKill = proc.kill;
        proc.kill = signal => {
          signals.push(signal);
          origKill(signal);
        };
        const abortController = new AbortController();
        const cdp = createFakeCdp(method => {
          if (method === 'Target.createTarget') {
            queueMicrotask(() => abortController.abort());
          }
        });

        let abortErr = null;
        try {
          await runSingleTrial({
            binary: '/fake/chrome',
            frontendDir: '/fake/front_end',
            testUrl: 'http://127.0.0.1:9999/',
            userDataDir,
            headless: true,
            cpuThrottle: 1,
            minElementRows: 1,
            panel: 'console',
            minimalTrace: false,
            timeoutMs: 60_000,
            signal: abortController.signal,
            spawnProcess: () => {
              queueMicrotask(() => {
                proc.stderr.emit('data', Buffer.from('DevTools listening on ws://127.0.0.1:9222/devtools/browser/6\n'));
              });
              return proc;
            },
            connectCdp: async () => cdp,
          });
        } catch (err) {
          abortErr = err;
        }
        assert.match(abortErr?.message ?? '', /Trial aborted/);
        assert.deepStrictEqual(signals, ['SIGTERM']);
        assert.isUndefined(cdp.calls.find(c => c.method === 'Browser.close'));
        assert.isUndefined(cdp.calls.find(c => c.method === 'Tracing.end'));
      });
    });
  });
});
