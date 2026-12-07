// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/**
 * Local Release startup benchmark harness measuring browser-anchored
 * `tabsMs` (`f12-tabs-ready`), `elementsMs` (`f12-elements-ready`),
 * `stylesMs` (`f12-styles-ready`), and `panelMs` (`f12-panel-ready`), plus
 * Chrome trace phase breakdowns (P0-P4) across single runs or interleaved A/B
 * comparisons.
 *
 * Run via:
 *   ./dt benchmark-startup [options]
 *   vpython3 third_party/node/node.py --output scripts/benchmark_startup/cli.mjs [options]
 */

import {computeSystemExecutablePath} from '@puppeteer/browsers';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import yargs from 'yargs';
import {hideBin} from 'yargs/helpers';

import {gnArgsForTarget} from '../devtools_build.mjs';
import {
  devtoolsPathRelativeToRoot,
  downloadedChromeBinaryPath,
  rootPath,
} from '../devtools_paths.js';

import {compareVariants, METRIC_KEYS, summarizeTrials} from './metrics.mjs';
import {runSingleTrial, startTestPageServer} from './trial_runner.mjs';

/**
 * Resolves the Chrome executable path from a channel name or explicit binary.
 *
 * @param {string} browser Chrome channel (`cft`, `stable`, `beta`, `dev`, `canary`) or binary path.
 * @returns {string} Path to the Chrome executable.
 */
export function resolveChromeBinary(browser) {
  if (browser === 'cft') {
    return downloadedChromeBinaryPath();
  }
  if (['stable', 'beta', 'dev', 'canary'].includes(browser)) {
    return computeSystemExecutablePath({browser: 'chrome', channel: browser});
  }
  return browser;
}

/**
 * Resolves an `out/<target>/gen/.../front_end` path relative to the checkout.
 *
 * @param {string} target Build subdirectory under `//out`.
 * @returns {string} Absolute path to `gen/front_end`.
 */
export function resolveFrontendDir(target) {
  return path.join(rootPath(), 'out', target, 'gen', devtoolsPathRelativeToRoot(), 'front_end');
}

export function formatMs(val) {
  return typeof val === 'number' && Number.isFinite(val) ? `${val.toFixed(1)} ms` : 'n/a';
}

function printHumanReport(variants, comparison, config) {
  const pageDesc = config.url ? config.url : `${config.elementCount} elements`;
  const traceDesc = config.minimalTrace ? ', minimal trace' : '';
  console.log(
      `\nDevTools Startup Benchmark (${config.warm ? 'warm' : 'cold'}, ${config.headless ? 'headless' : 'headful'}, panel=${config.panel}, ${config.rounds} rounds, ${pageDesc}, ${config.cpuThrottle}x CPU${traceDesc})`);
  for (const v of variants) {
    console.log(`\n=== ${v.label} (${v.frontendDir}) ===`);
    for (const key of METRIC_KEYS) {
      const s = v.summary[key];
      if (!s) {
        continue;
      }
      console.log(
          `  ${key.padEnd(20)} median=${formatMs(s.median).padStart(9)}  mean=${formatMs(s.mean).padStart(9)}  stdev=${formatMs(s.stdev).padStart(8)}  [${s.min.toFixed(1)}..${s.max.toFixed(1)}]`);
    }
  }
  if (comparison) {
    console.log(`\n=== Delta (${variants[1].label} vs ${variants[0].label}) ===`);
    for (const key of METRIC_KEYS) {
      const d = comparison[key];
      if (!d) {
        continue;
      }
      const sign = d.deltaMs >= 0 ? '+' : '';
      const pctSign = d.pct >= 0 ? '+' : '';
      console.log(`  ${key.padEnd(20)} ${sign}${d.deltaMs.toFixed(1)} ms (${pctSign}${d.pct.toFixed(1)}%)`);
    }
  }
}

async function warnIfNotReleaseTarget(target) {
  const args = await gnArgsForTarget(target);
  if (args.get('is_debug') !== 'false') {
    console.error(
        `Warning: out/${target} does not have is_debug=false (got is_debug=${args.get('is_debug')}). ` +
        'Unminified debug builds distort startup timings.');
  }
}

/**
 * Parses and validates CLI arguments for the startup benchmark harness.
 *
 * @param {string[]} rawArgs CLI arguments (without node and script path).
 * @param {{exitOnError?: boolean}} [options] Parser behavior overrides.
 * @returns {Record<string, any>} Validated yargs argument object.
 */
export function parseArgs(rawArgs, options = {}) {
  const {exitOnError = true} = options;
  let parser = yargs(rawArgs)
                   .option('target', {
                     alias: 't',
                     type: 'string',
                     default: 'Default',
                     description: 'GN out subdirectory to benchmark',
                   })
                   .option('frontend', {
                     type: 'string',
                     description: 'Explicit path to gen/front_end (overrides --target)',
                   })
                   .option('compare-target', {
                     type: 'string',
                     description: 'Second GN out subdirectory for interleaved A/B comparison',
                   })
                   .option('compare-frontend', {
                     type: 'string',
                     description: 'Explicit second gen/front_end directory for A/B comparison',
                   })
                   .option('rounds', {
                     alias: 'n',
                     type: 'number',
                     default: 5,
                     description: 'Number of benchmark rounds per variant',
                   })
                   .option('elements', {
                     type: 'number',
                     default: 300,
                     description: 'Number of DOM elements in the generated test page',
                   })
                   .option('url', {
                     type: 'string',
                     description: 'Inspected page URL (overrides the generated local test page)',
                   })
                   .option('panel', {
                     type: 'string',
                     default: 'elements',
                     description: 'Initial DevTools panel to open (e.g. elements, console, network, sources)',
                   })
                   .option('warm', {
                     type: 'boolean',
                     default: false,
                     description: 'Reuse profile per variant after 1 warmup run (tests V8 code cache)',
                   })
                   .option('headless', {
                     type: 'boolean',
                     default: true,
                     description: 'Run Chrome with --headless=new (pass --no-headless for headful)',
                   })
                   .option('sandbox', {
                     type: 'boolean',
                     default: true,
                     description: 'Keep Chrome OS sandbox enabled (pass --no-sandbox only in restricted containers)',
                   })
                   .option('cpu-throttle', {
                     type: 'number',
                     default: 1,
                     description: 'DevTools CPU throttling rate via CDP Emulation.setCPUThrottlingRate',
                   })
                   .option('minimal-trace', {
                     type: 'boolean',
                     default: false,
                     description:
                         'Record only minimal trace categories (blink.user_timing, blink.console, navigation, content)',
                   })
                   .option('browser', {
                     type: 'string',
                     default: 'cft',
                     description: 'Chrome channel (cft, stable, beta, dev, canary) or executable path',
                   })
                   .option('timeout', {
                     type: 'number',
                     default: 15000,
                     description: 'Per-trial timeout in milliseconds',
                   })
                   .option('save-trace', {
                     type: 'string',
                     description: 'Save last trial Chrome trace JSON to this file path',
                   })
                   .option('json', {
                     type: 'boolean',
                     default: false,
                     description: 'Print machine-readable JSON summary',
                   })
                   .strict()
                   .check(args => {
                     if (!Number.isInteger(args.rounds) || args.rounds < 1) {
                       throw new Error('--rounds must be a positive integer.');
                     }
                     if (typeof args.panel !== 'string' || args.panel.length === 0) {
                       throw new Error('--panel must be a non-empty string.');
                     }
                     if (args.url !== undefined) {
                       if (typeof args.url !== 'string' || args.url.length === 0) {
                         throw new Error('--url must be a non-empty URL.');
                       }
                       try {
                         new URL(args.url);
                       } catch {
                         throw new Error(`--url must be a valid URL (got "${args.url}").`);
                       }
                     }
                     const minElements = args.panel === 'elements' && !args.url ? 1 : 0;
                     if (!Number.isInteger(args.elements) || args.elements < minElements) {
                       throw new Error(
                           minElements === 1 ?
                               '--elements must be a positive integer when panel=elements without --url.' :
                               '--elements must be a non-negative integer.');
                     }
                     if (!Number.isFinite(args.cpuThrottle) || args.cpuThrottle < 1) {
                       throw new Error('--cpu-throttle must be a finite number >= 1.');
                     }
                     if (!Number.isFinite(args.timeout) || args.timeout <= 0) {
                       throw new Error('--timeout must be a positive finite number.');
                     }
                     if (args.saveTrace !== undefined &&
                         (typeof args.saveTrace !== 'string' || args.saveTrace.length === 0)) {
                       throw new Error('--save-trace must be a non-empty file path.');
                     }
                     return true;
                   })
                   .help('help')
                   .version(false);

  if (!exitOnError) {
    parser = parser.exitProcess(false).fail((msg, err) => {
      throw err ?? new Error(msg);
    });
  }
  return parser.parseSync();
}

async function main() {
  const argv = parseArgs(hideBin(process.argv));

  const binary = resolveChromeBinary(argv.browser);
  const baseFrontendDir = argv.frontend ? path.resolve(argv.frontend) : resolveFrontendDir(argv.target);
  await fs.access(path.join(baseFrontendDir, 'devtools_app.html'));

  if (!argv.frontend) {
    await warnIfNotReleaseTarget(argv.target);
  }

  const variants = [{
    label: argv.frontend ? 'baseline' : argv.target,
    frontendDir: baseFrontendDir,
    trials: [],
  }];
  if (argv.compareFrontend || argv.compareTarget) {
    const cmpDir =
        argv.compareFrontend ? path.resolve(argv.compareFrontend) : resolveFrontendDir(argv.compareTarget);
    await fs.access(path.join(cmpDir, 'devtools_app.html'));
    if (!argv.compareFrontend && argv.compareTarget) {
      await warnIfNotReleaseTarget(argv.compareTarget);
    }
    variants.push({
      label: argv.compareFrontend ? 'candidate' : argv.compareTarget,
      frontendDir: cmpDir,
      trials: [],
    });
    if (variants[1].label === variants[0].label) {
      variants[0].label = `${variants[0].label} (A)`;
      variants[1].label = `${variants[1].label} (B)`;
    }
  }

  const server = argv.url ? null : await startTestPageServer(argv.elements);
  const testUrl = argv.url ?? server.url;
  const minElementRows = argv.url ? 1 : Math.min(50, argv.elements);
  const warmDirs = new Map();
  const abortController = new AbortController();
  let receivedSignal = null;
  const onSignal = signal => {
    receivedSignal = signal;
    abortController.abort();
  };
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);
  try {
    if (argv.warm) {
      for (const v of variants) {
        if (abortController.signal.aborted) {
          break;
        }
        const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dt-bench-warm-'));
        warmDirs.set(v, dir);
        await runSingleTrial({
          binary,
          frontendDir: v.frontendDir,
          testUrl,
          userDataDir: dir,
          headless: argv.headless,
          sandbox: argv.sandbox,
          cpuThrottle: argv.cpuThrottle,
          minElementRows,
          panel: argv.panel,
          minimalTrace: argv.minimalTrace,
          timeoutMs: argv.timeout,
          signal: abortController.signal,
        });
      }
    }

    let lastEvents = null;
    for (let round = 0; round < argv.rounds && !abortController.signal.aborted; round++) {
      // Alternate order across rounds to reduce thermal and OS cache bias.
      const ordered = variants.length === 2 && round % 2 === 1 ? [variants[1], variants[0]] : variants;
      for (const v of ordered) {
        if (abortController.signal.aborted) {
          break;
        }
        const profileDir =
            argv.warm ? warmDirs.get(v) : await fs.mkdtemp(path.join(os.tmpdir(), 'dt-bench-cold-'));
        try {
          const {metrics, events} = await runSingleTrial({
            binary,
            frontendDir: v.frontendDir,
            testUrl,
            userDataDir: profileDir,
            headless: argv.headless,
            sandbox: argv.sandbox,
            cpuThrottle: argv.cpuThrottle,
            minElementRows,
            panel: argv.panel,
            minimalTrace: argv.minimalTrace,
            timeoutMs: argv.timeout,
            signal: abortController.signal,
          });
          v.trials.push(metrics);
          lastEvents = events;
          if (!argv.json) {
            const detail = argv.panel === 'elements' ?
                `elementsMs=${formatMs(metrics.elementsMs)}, stylesMs=${formatMs(metrics.stylesMs)}` :
                `panelMs=${formatMs(metrics.panelMs)}`;
            console.error(
                `Round ${round + 1}/${argv.rounds} [${v.label}]: tabsMs=${formatMs(metrics.tabsMs)}, ${detail}`);
          }
        } finally {
          if (!argv.warm) {
            await fs.rm(profileDir, {recursive: true, force: true});
          }
        }
      }
    }

    if (receivedSignal) {
      return;
    }

    for (const v of variants) {
      v.summary = summarizeTrials(v.trials);
    }
    const comparison = variants.length === 2 ? compareVariants(variants[0].summary, variants[1].summary) : null;

    if (argv.json) {
      console.log(JSON.stringify({
        config: {
          rounds: argv.rounds,
          warm: argv.warm,
          headless: argv.headless,
          cpuThrottle: argv.cpuThrottle,
          elementCount: argv.elements,
          url: argv.url ?? null,
          panel: argv.panel,
          minimalTrace: argv.minimalTrace,
        },
        variants: variants.map(({label, frontendDir, trials, summary}) => ({label, frontendDir, trials, summary})),
        comparison,
      }, null, 2));
    } else {
      printHumanReport(variants, comparison, {
        warm: argv.warm,
        headless: argv.headless,
        rounds: argv.rounds,
        elementCount: argv.elements,
        url: argv.url ?? null,
        panel: argv.panel,
        cpuThrottle: argv.cpuThrottle,
        minimalTrace: argv.minimalTrace,
      });
    }

    if (argv.saveTrace && lastEvents) {
      const tracePath = path.resolve(argv.saveTrace);
      await fs.mkdir(path.dirname(tracePath), {recursive: true});
      await fs.writeFile(tracePath, JSON.stringify({traceEvents: lastEvents}));
    }
  } catch (err) {
    if (!receivedSignal) {
      throw err;
    }
  } finally {
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
    await server?.close();
    for (const dir of warmDirs.values()) {
      await fs.rm(dir, {recursive: true, force: true});
    }
    if (receivedSignal) {
      process.exitCode = receivedSignal === 'SIGINT' ? 130 : 143;
    }
  }
}

if (import.meta.main) {
  main().catch(err => {
    console.error(err);
    process.exit(1);
  });
}
