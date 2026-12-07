// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

// Run these tests with:
//   vpython3 third_party/node/node.py --output node_modules/mocha/bin/mocha.js scripts/benchmark_startup/cli.test.mjs

import {assert} from 'chai';
import path from 'node:path';

import {devtoolsPathRelativeToRoot, downloadedChromeBinaryPath} from '../devtools_paths.js';

import {formatMs, parseArgs, resolveChromeBinary, resolveFrontendDir} from './cli.mjs';

describe('benchmark_startup/cli', () => {
  describe('resolveChromeBinary and resolveFrontendDir', () => {
    it('resolves cft to downloaded Chrome binary and passes explicit paths through', () => {
      assert.strictEqual(resolveChromeBinary('cft'), downloadedChromeBinaryPath());
      assert.strictEqual(resolveChromeBinary('/custom/chrome'), '/custom/chrome');
    });

    it('resolves target frontend directory under out/<target>/gen', () => {
      const dir = resolveFrontendDir('Release');
      assert.isTrue(path.isAbsolute(dir));
      assert.isTrue(dir.endsWith(path.join('out', 'Release', 'gen', devtoolsPathRelativeToRoot(), 'front_end')));
    });
  });

  describe('formatMs', () => {
    it('formats finite numbers and falls back to n/a for missing or non-finite values', () => {
      assert.strictEqual(formatMs(12.34), '12.3 ms');
      assert.strictEqual(formatMs(0), '0.0 ms');
      assert.strictEqual(formatMs(null), 'n/a');
      assert.strictEqual(formatMs(undefined), 'n/a');
      assert.strictEqual(formatMs(Number.NaN), 'n/a');
      assert.strictEqual(formatMs(Number.POSITIVE_INFINITY), 'n/a');
    });
  });

  describe('parseArgs', () => {
    const parse = args => parseArgs(args, {exitOnError: false});

    it('parses defaults and valid flag combinations including --no-* booleans', () => {
      const defaults = parse([]);
      assert.strictEqual(defaults.target, 'Default');
      assert.strictEqual(defaults.rounds, 5);
      assert.strictEqual(defaults.elements, 300);
      assert.strictEqual(defaults.panel, 'elements');
      assert.isTrue(defaults.headless);
      assert.isTrue(defaults.sandbox);

      const custom = parse([
        '--target',
        'Release',
        '--compare-target',
        'Default',
        '--rounds',
        '3',
        '--panel',
        'console',
        '--elements',
        '0',
        '--url',
        'http://127.0.0.1:8080/',
        '--warm',
        '--no-headless',
        '--no-sandbox',
        '--cpu-throttle',
        '4',
        '--minimal-trace',
        '--timeout',
        '30000',
        '--save-trace',
        '/tmp/trace.json',
        '--json',
      ]);
      assert.strictEqual(custom.rounds, 3);
      assert.strictEqual(custom.panel, 'console');
      assert.strictEqual(custom.elements, 0);
      assert.isFalse(custom.headless);
      assert.isFalse(custom.sandbox);
      assert.strictEqual(custom.cpuThrottle, 4);
    });

    it('rejects unknown flags and invalid option values', () => {
      assert.throws(() => parse(['--round', '1']), /Unknown argument/);
      assert.throws(() => parse(['--compare-targets', 'Release']), /Unknown argument/);
      assert.throws(() => parse(['--rounds', '0']), /--rounds must be a positive integer/);
      assert.throws(() => parse(['--rounds', 'abc']), /--rounds must be a positive integer/);
      assert.throws(() => parse(['--elements', '0']), /--elements must be a positive integer/);
      assert.throws(() => parse(['--panel', 'console', '--elements', '-1']), /--elements must be a non-negative integer/);
      assert.throws(() => parse(['--panel', '']), /--panel must be a non-empty string/);
      assert.throws(() => parse(['--url', '']), /--url must be a non-empty URL/);
      assert.throws(() => parse(['--url', 'not-a-url']), /--url must be a valid URL/);
      assert.throws(() => parse(['--cpu-throttle', '0.5']), /--cpu-throttle must be a finite number >= 1/);
      assert.throws(() => parse(['--timeout', '0']), /--timeout must be a positive finite number/);
      assert.throws(() => parse(['--save-trace', '']), /--save-trace must be a non-empty file path/);
    });
  });
});
