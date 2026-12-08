// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {before, describe, it} from 'mocha';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {pathToFileURL} from 'node:url';

import {
  GEN_DIR,
  isFixturePath,
  loadManifestBuildPaths,
  matchesManifest,
  resolveBuildTestId,
  SOURCE_ROOT,
} from './paths.js';

describe('paths', () => {
  describe('resolveBuildTestId', () => {
    it('keeps script tests under SOURCE_ROOT with their original extension', () => {
      assert.strictEqual(
          resolveBuildTestId('scripts/build/tests/plugins.test.js:suite:case'),
          `${path.join(SOURCE_ROOT, 'scripts', 'build', 'tests', 'plugins.test.js')}:suite:case`,
      );
      assert.strictEqual(
          resolveBuildTestId('test/ai_evals/report/report-helpers.test.ts:suite:case'),
          `${path.join(SOURCE_ROOT, 'test', 'ai_evals', 'report', 'report-helpers.test.ts')}:suite:case`,
      );
      assert.strictEqual(
          resolveBuildTestId('test/conductor/test_config.test.ts:suite:case'),
          `${path.join(SOURCE_ROOT, 'test', 'conductor', 'test_config.test.ts')}:suite:case`,
      );
      assert.strictEqual(
          resolveBuildTestId('test/conductor/test_config.test.ts'),
          path.join(SOURCE_ROOT, 'test', 'conductor', 'test_config.test.ts'),
      );
    });

    it('maps compiled tests to GEN_DIR with a .js extension', () => {
      assert.strictEqual(
          resolveBuildTestId('front_end/core/common/Color.test.ts:suite:case'),
          `${path.join(GEN_DIR, 'front_end', 'core', 'common', 'Color.test.js')}:suite:case`,
      );
      assert.strictEqual(
          resolveBuildTestId('test/e2e/console/console-errors.test.ts'),
          path.join(GEN_DIR, 'test', 'e2e', 'console', 'console-errors.test.js'),
      );
    });
  });

  describe('isFixturePath', () => {
    it('matches POSIX /fixtures/ segments', () => {
      assert.isTrue(isFixturePath('scripts/eslint_rules/tests/fixtures/foo.test.ts'));
    });

    it('matches Windows \\fixtures\\ segments', () => {
      assert.isTrue(isFixturePath('scripts\\eslint_rules\\tests\\fixtures\\foo.test.ts'));
    });

    it('matches leading fixtures/ segments', () => {
      assert.isTrue(isFixturePath('fixtures/foo.test.ts'));
    });

    it('rejects non-fixture test filenames', () => {
      assert.isFalse(isFixturePath('scripts/eslint_rules/tests/fixture_helper.test.ts'));
    });
  });

  describe('loadManifestBuildPaths', () => {
    it('reads and normalizes non-empty manifest entries against the manifest directory', () => {
      const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'paths-manifest-'));
      try {
        const manifestPath = path.join(tempDir, 'tests.txt');
        fs.writeFileSync(manifestPath, ' core/Color.test.js \n\npanels/../panels/Timeline.test.js\n', 'utf-8');
        assert.deepEqual(loadManifestBuildPaths(manifestPath), [
          path.join(tempDir, 'core', 'Color.test.js'),
          path.join(tempDir, 'panels', 'Timeline.test.js'),
        ]);
      } finally {
        fs.rmSync(tempDir, {recursive: true, force: true});
      }
    });

    it('throws an actionable error mentioning --skip-ninja when the manifest is missing', () => {
      const missingPath = path.join(os.tmpdir(), 'nonexistent-manifest-dir', 'tests.txt');
      assert.throws(() => loadManifestBuildPaths(missingPath), /--skip-ninja/);
    });
  });

  describe('matchesManifest', () => {
    const manifestEntries = [
      path.join('/gen', 'front_end', 'foo', 'a.test.js'),
      path.join('/gen', 'front_end', 'foobar', 'b.test.js'),
    ];

    it('matches an exact file in the manifest', () => {
      assert.isTrue(matchesManifest(path.join('/gen', 'front_end', 'foo', 'a.test.js'), manifestEntries));
    });

    it('matches a containing directory in the manifest', () => {
      assert.isTrue(matchesManifest(path.join('/gen', 'front_end', 'foo'), manifestEntries));
    });

    it('rejects an unwired file', () => {
      assert.isFalse(matchesManifest(path.join('/gen', 'front_end', 'foo', 'unwired.test.js'), manifestEntries));
    });

    it('rejects a sibling directory prefix', () => {
      assert.isFalse(matchesManifest(path.join('/gen', 'front_end', 'foo'),
                                     [path.join('/gen', 'front_end', 'foobar', 'a.test.js')]));
    });
  });

  describe('run_on_target.mjs', () => {
    type ParseArgsFn = (rawArgs: string[]) => {
      target: string, script: string|undefined, skipNinja: boolean, debug: boolean, forwardedArgs: string[],
    };
    let parseArgs: ParseArgsFn;

    before(async () => {
      const moduleUrl = pathToFileURL(path.join(SOURCE_ROOT, 'scripts', 'run_on_target.mjs')).href;
      const loaded = await import(moduleUrl) as {parseArgs: ParseArgsFn};
      parseArgs = loaded.parseArgs;
    });

    it('forwards --node-unit-tests before a positional file verbatim', () => {
      const parsed = parseArgs(
          ['--skip-ninja', '-t', 'CustomTarget', 'gen/test/run.js', '--node-unit-tests', 'front_end/foo.test.ts']);
      assert.strictEqual(parsed.target, 'CustomTarget');
      assert.strictEqual(parsed.script, 'gen/test/run.js');
      assert.deepEqual(parsed.forwardedArgs,
                       ['--node-unit-tests', 'front_end/foo.test.ts', '--skip-ninja', '--no-debug']);
    });

    it('strips --target=<name>', () => {
      const parsed = parseArgs(['--skip-ninja', '--target=CustomTarget', 'gen/test/run.js', '--foo']);
      assert.strictEqual(parsed.target, 'CustomTarget');
      assert.deepEqual(parsed.forwardedArgs, ['--foo', '--skip-ninja', '--no-debug']);
    });

    it('strips -t <name>', () => {
      const parsed = parseArgs(['--skip-ninja', '-t', 'CustomTarget', 'gen/test/run.js', '--foo']);
      assert.strictEqual(parsed.target, 'CustomTarget');
      assert.deepEqual(parsed.forwardedArgs, ['--foo', '--skip-ninja', '--no-debug']);
    });

    it('preserves --target=not-consumed verbatim after -- without re-emitting --', () => {
      const parsed =
          parseArgs(['--skip-ninja', '-t', 'CustomTarget', 'gen/test/run.js', '--', '--target=not-consumed']);
      assert.strictEqual(parsed.target, 'CustomTarget');
      assert.deepEqual(parsed.forwardedArgs, ['--target=not-consumed', '--skip-ninja', '--no-debug']);
    });
  });
});
