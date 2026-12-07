// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/**
 * Single-trial Chrome/DevTools launcher, local test-page server, and profile
 * preference seeder for the DevTools startup benchmark harness.
 */

import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';

import {FeatureSet} from '../devtools_build.mjs';

import {CdpClient} from './cdp_client.mjs';
import {extractStartupMetrics} from './metrics.mjs';
import {buildObserverScript} from './observer.mjs';

export const TRACE_CATEGORIES = [
  'blink.console',
  'blink.user_timing',
  'browser',
  'content',
  'devtools.timeline',
  'loading',
  'navigation',
  'v8',
  'v8.execute',
];

export const MINIMAL_TRACE_CATEGORIES = [
  'blink.console',
  'blink.user_timing',
  'content',
  'navigation',
];

/**
 * Starts a local HTTP server serving a synthetic inspected page with a
 * configurable number of styled DOM rows.
 *
 * @param {number} elementCount Number of `.row` elements to render.
 * @returns {Promise<{url: string, close: () => Promise<void>}>} Server handle.
 */
export async function startTestPageServer(elementCount) {
  const css = `
    :root { --bg: #f8f9fa; --fg: #202124; --accent: #1a73e8; --border: #dadce0; }
    body { margin: 0; padding: 16px; display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; font: 14px/1.4 system-ui, sans-serif; background: var(--bg); color: var(--fg); }
    .row { display: flex; align-items: center; justify-content: space-between; padding: 6px 10px; border: 1px solid var(--border); border-radius: 4px; background: #fff; }
    .row:nth-child(even) { background: #f1f3f4; }
    .row .label { font-weight: 500; }
    .row .badge { color: var(--accent); font-size: 12px; }
    @media (max-width: 600px) { body { grid-template-columns: 1fr; } }
  `;
  const rows = Array.from(
      {length: elementCount},
      (_, i) => `<div class="row" data-idx="${i}"><span class="label">Item ${i}</span><span class="badge">#${i}</span></div>`);
  const script = `window.__benchPageReady = true; console.log('Benchmark page loaded:', ${elementCount});`;
  const html = `<!doctype html><html><head><title>Startup Benchmark (${elementCount} elements)</title><style>${css}</style></head><body>${rows.join('')}<script>${script}</script></body></html>`;
  const server = http.createServer((_req, res) => {
    res.writeHead(200, {'content-type': 'text/html; charset=utf-8'});
    res.end(html);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject);
      resolve();
    });
  });
  const address = server.address();
  return {
    url: `http://127.0.0.1:${address.port}/`,
    close: () => {
      server.closeAllConnections?.();
      return new Promise(resolve => server.close(resolve));
    },
  };
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Seeds the Chrome profile Preferences file with the selected DevTools panel
 * before launching Chrome so DevTools boots directly into that panel.
 *
 * @param {string} userDataDir Chrome user data directory.
 * @param {string} panel DevTools panel id (e.g. `elements`, `console`, `network`).
 */
export async function seedPanelPreference(userDataDir, panel) {
  const defaultDir = path.join(userDataDir, 'Default');
  const prefsPath = path.join(defaultDir, 'Preferences');
  await fs.mkdir(defaultDir, {recursive: true});
  let prefs = {};
  try {
    const parsed = JSON.parse(await fs.readFile(prefsPath, 'utf8'));
    if (isPlainObject(parsed)) {
      prefs = parsed;
    }
  } catch {
    // Fresh or unreadable profile without a valid Preferences file.
  }
  if (!isPlainObject(prefs.devtools)) {
    prefs.devtools = {};
  }
  if (!isPlainObject(prefs.devtools.preferences)) {
    prefs.devtools.preferences = {};
  }
  prefs.devtools.preferences['panel-selected-tab'] = JSON.stringify(panel);
  await fs.writeFile(prefsPath, JSON.stringify(prefs));
}

/**
 * Launches Chrome with a custom DevTools frontend, records a startup trace,
 * waits for all expected DevTools readiness marks, and extracts metrics.
 *
 * @param {{
 *   binary: string,
 *   frontendDir: string,
 *   testUrl: string,
 *   userDataDir: string,
 *   headless: boolean,
 *   sandbox?: boolean,
 *   cpuThrottle: number,
 *   minElementRows: number,
 *   panel?: string,
 *   minimalTrace: boolean,
 *   timeoutMs: number,
 *   signal?: AbortSignal,
 *   spawnProcess?: typeof spawn,
 *   connectCdp?: typeof CdpClient.connect,
 * }} options Trial execution options.
 * @returns {Promise<{metrics: Record<string, number|null>, events: Array<Record<string, any>>}>}
 */
export async function runSingleTrial(options) {
  const {
    binary,
    frontendDir,
    testUrl,
    userDataDir,
    headless,
    sandbox = true,
    cpuThrottle,
    minElementRows,
    panel = 'elements',
    minimalTrace,
    timeoutMs,
    signal,
    spawnProcess = spawn,
    connectCdp = CdpClient.connect,
  } = options;

  if (signal?.aborted) {
    throw new Error('Trial aborted.');
  }

  const prefsPath = path.join(userDataDir, 'Default', 'Preferences');
  let hasExistingPrefs = false;
  if (panel === 'elements') {
    try {
      await fs.access(prefsPath);
      hasExistingPrefs = true;
    } catch {
      // Leave fresh cold-start elements profiles without a pre-seeded Preferences file.
    }
  }
  if (panel !== 'elements' || hasExistingPrefs) {
    await seedPanelPreference(userDataDir, panel);
  }

  const featureSet = new FeatureSet();
  if (process.platform === 'darwin') {
    featureSet.disable('MediaRouter');
  }
  const chromeArgs = [
    ...(headless ? ['--headless=new'] : []),
    ...(sandbox ? [] : ['--no-sandbox']),
    '--no-first-run',
    '--disable-infobars',
    '--no-startup-window',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    `--custom-devtools-frontend=file://${frontendDir}`,
    '--auto-open-devtools-for-tabs',
    ...featureSet,
  ];
  if (process.platform === 'darwin') {
    chromeArgs.push('--use-mock-keychain');
  }

  const proc = spawnProcess(binary, chromeArgs, {stdio: ['ignore', 'ignore', 'pipe']});
  let client = null;
  let onAbort = null;
  const abortPromise = signal ? new Promise((_, reject) => {
    if (signal.aborted) {
      reject(new Error('Trial aborted.'));
      return;
    }
    onAbort = () => reject(new Error('Trial aborted.'));
    signal.addEventListener('abort', onAbort, {once: true});
  }) : null;
  abortPromise?.catch(() => {});
  const raceAbort = promise => (abortPromise ? Promise.race([promise, abortPromise]) : promise);

  try {
    const wsUrl = await new Promise((resolve, reject) => {
      let stderrBuf = '';
      const cleanup = () => {
        clearTimeout(timer);
        proc.stderr.off('data', onData);
        proc.off('error', onError);
        proc.off('exit', onExit);
        signal?.removeEventListener('abort', onWsAbort);
      };
      const onData = chunk => {
        stderrBuf += chunk.toString();
        const match = stderrBuf.match(/DevTools listening on (ws:\/\/\S+)\r?\n/);
        if (match) {
          cleanup();
          // Drain stderr after startup so Chrome never blocks on a full pipe buffer.
          proc.stderr.resume();
          resolve(match[1]);
        }
      };
      const onError = err => {
        cleanup();
        reject(err);
      };
      const onExit = (code, exitSignal) => {
        cleanup();
        reject(new Error(`Chrome exited prematurely (code=${code}, signal=${exitSignal}): ${stderrBuf}`));
      };
      const onWsAbort = () => {
        cleanup();
        reject(new Error('Trial aborted.'));
      };
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error('Timed out waiting for Chrome DevTools WS URL.'));
      }, 15000);
      if (signal?.aborted) {
        onWsAbort();
        return;
      }
      signal?.addEventListener('abort', onWsAbort, {once: true});
      proc.stderr.on('data', onData);
      proc.once('error', onError);
      proc.once('exit', onExit);
    });

    const connectPromise = connectCdp(wsUrl);
    connectPromise.then(c => {
      if (signal?.aborted) {
        c.close();
      }
    }, () => {});
    client = await raceAbort(connectPromise);
    const dtSessions = new Set();
    const observerCode = buildObserverScript({minElementRows, panel});
    const expectedMarks = panel === 'elements' ? 3 : 2;
    const seenMarks = new Set();
    let resolveMarks;
    const allMarked = new Promise(resolve => {
      resolveMarks = resolve;
    });

    // Only pause targets on start when CPU throttling must apply before module
    // loading; unthrottled runs avoid waitForDebuggerOnStart IPC pause overhead.
    const waitForDebuggerOnStart = cpuThrottle > 1;

    client.on('Target.attachedToTarget', async ({sessionId, targetInfo, waitingForDebugger}) => {
      try {
        if (targetInfo.url.startsWith('devtools://')) {
          dtSessions.add(sessionId);
          await client.send('Runtime.enable', {}, sessionId);
          if (cpuThrottle > 1) {
            await client.send('Emulation.setCPUThrottlingRate', {rate: cpuThrottle}, sessionId);
          }
        }
        if (waitingForDebugger) {
          await client.send('Runtime.runIfWaitingForDebugger', {}, sessionId);
        }
      } catch {
        // Ignore transient target detachment during shutdown.
      }
    });

    client.on('Runtime.executionContextCreated', async ({context}, sessionId) => {
      if (!dtSessions.has(sessionId)) {
        return;
      }
      if (context.origin?.startsWith('devtools://') && context.auxData?.isDefault) {
        await client.send('Runtime.evaluate', {expression: observerCode}, sessionId).catch(() => {});
      }
    });

    client.on('Runtime.consoleAPICalled', ({args}) => {
      const value = args?.[0]?.value;
      if (typeof value === 'string' && value.startsWith('__DT_BENCH_MARK__:')) {
        seenMarks.add(value);
        if (seenMarks.size >= expectedMarks) {
          resolveMarks();
        }
      }
    });

    await raceAbort(client.send('Target.setAutoAttach', {autoAttach: true, waitForDebuggerOnStart, flatten: true}));
    await raceAbort(client.send('Tracing.start', {
      traceConfig: {
        includedCategories: minimalTrace ? MINIMAL_TRACE_CATEGORIES : TRACE_CATEGORIES,
        recordingMode: 'recordUntilFull',
      },
    }));

    await raceAbort(client.send('Target.createTarget', {url: testUrl}));

    let timedOut = false;
    let trialTimer = null;
    let onTrialProcExit = null;
    const trialExit = new Promise((_, reject) => {
      if (proc.exitCode !== null || proc.signalCode !== null) {
        reject(new Error(
            `Chrome exited while waiting for startup marks (code=${proc.exitCode}, signal=${proc.signalCode}).`));
        return;
      }
      onTrialProcExit = (code, exitSignal) => {
        reject(new Error(`Chrome exited while waiting for startup marks (code=${code}, signal=${exitSignal}).`));
      };
      proc.once('exit', onTrialProcExit);
    });
    trialExit.catch(() => {});
    try {
      await Promise.race([
        allMarked,
        client.closed,
        trialExit,
        ...(abortPromise ? [abortPromise] : []),
        new Promise(resolve => {
          trialTimer = setTimeout(() => {
            timedOut = true;
            resolve();
          }, timeoutMs);
        }),
      ]);
    } finally {
      if (trialTimer) {
        clearTimeout(trialTimer);
      }
      if (onTrialProcExit) {
        proc.off('exit', onTrialProcExit);
      }
    }

    if (timedOut) {
      const missing = panel === 'elements' ?
          'f12-tabs-ready/f12-elements-ready/f12-styles-ready' :
          `f12-tabs-ready/f12-panel-ready (${panel})`;
      throw new Error(`Timed out after ${timeoutMs} ms waiting for ${missing}.`);
    }

    const events = [];
    client.on('Tracing.dataCollected', ({value}) => {
      for (const event of value) {
        events.push(event);
      }
    });
    let traceTimer = null;
    let onProcExit = null;
    const traceDone = new Promise((resolve, reject) => {
      if (proc.exitCode !== null || proc.signalCode !== null) {
        reject(new Error(`Chrome exited while collecting trace (code=${proc.exitCode}, signal=${proc.signalCode}).`));
        return;
      }
      client.once('Tracing.tracingComplete', params => resolve(params));
      onProcExit = (code, signal) => {
        reject(new Error(`Chrome exited while collecting trace (code=${code}, signal=${signal}).`));
      };
      proc.once('exit', onProcExit);
      traceTimer = setTimeout(() => {
        reject(new Error(`Timed out after ${timeoutMs} ms waiting for Tracing.tracingComplete.`));
      }, timeoutMs);
    });
    // Prevent unhandled rejections if Tracing.end fails before traceDone is awaited.
    traceDone.catch(() => {});

    let traceComplete;
    try {
      await raceAbort(client.send('Tracing.end'));
      traceComplete = await Promise.race([traceDone, client.closed, ...(abortPromise ? [abortPromise] : [])]);
    } finally {
      if (traceTimer) {
        clearTimeout(traceTimer);
      }
      if (onProcExit) {
        proc.off('exit', onProcExit);
      }
    }

    if (traceComplete?.dataLossOccurred) {
      throw new Error(
          'Chrome tracing buffer overflowed (dataLossOccurred=true). Re-run with --minimal-trace.');
    }

    return {
      metrics: extractStartupMetrics(events, {minimalTrace}),
      events,
    };
  } finally {
    if (signal && onAbort) {
      signal.removeEventListener('abort', onAbort);
    }
    const hasExited = () => proc.exitCode !== null || proc.signalCode !== null || !proc.pid;
    const shouldGracefullyClose = Boolean(client && !signal?.aborted);
    // Ask Chrome to close gracefully without blocking before arming
    // gracefulTimer, so V8 code caches and Preferences flush in --warm mode
    // while a closed/hung WS cannot stall cleanup. On abort, terminate Chrome
    // immediately so callers can delete userDataDir after Chrome exits.
    if (shouldGracefullyClose && !hasExited()) {
      client.send('Browser.close').catch(() => {});
    }
    await new Promise(resolve => {
      if (hasExited()) {
        resolve();
        return;
      }
      const gracefulDelayMs = shouldGracefullyClose ? 3000 : 0;
      let killTimer = null;
      const gracefulTimer = setTimeout(() => {
        client?.close();
        if (!proc.killed) {
          proc.kill('SIGTERM');
        }
        if (hasExited()) {
          return;
        }
        killTimer = setTimeout(() => {
          if (!hasExited()) {
            proc.kill('SIGKILL');
          }
          resolve();
        }, 2000);
      }, gracefulDelayMs);
      proc.once('exit', () => {
        clearTimeout(gracefulTimer);
        if (killTimer) {
          clearTimeout(killTimer);
        }
        resolve();
      });
    });
    client?.close();
  }
}
