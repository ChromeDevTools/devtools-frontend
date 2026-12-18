// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import * as fs from 'node:fs';
import * as path from 'node:path';

import {GnAstExtractor} from '../extractors/gn_ast_extractor.ts';
import {TypeScriptAnalyzer} from '../extractors/typescript_analyzer.ts';
import {checkDepsGn} from '../validator.ts';

const FIXTURES_DIR = path.join(import.meta.dirname, 'fixtures');

async function writeTempWorkspace(files: Record<string, string>): Promise<string> {
  const tempDir = await fs.promises.mkdtemp(path.join(import.meta.dirname, 'gn-test-'));
  for (const [relPath, content] of Object.entries(files)) {
    const absPath = path.join(tempDir, relPath);
    await fs.promises.mkdir(path.dirname(absPath), {recursive: true});
    await fs.promises.writeFile(absPath, content);
  }
  return tempDir;
}

describe('validator', () => {
  afterEach(async () => {
    GnAstExtractor.clearCacheForTesting();
    TypeScriptAnalyzer.clearCacheForTesting();

    // Clean up any remaining temp dirs
    const files = await fs.promises.readdir(import.meta.dirname);
    for (const file of files) {
      if (file.startsWith('gn-test-')) {
        await fs.promises.rm(path.join(import.meta.dirname, file), {recursive: true, force: true});
      }
    }
  });

  it('warns correctly for missing targets even when files are relative and cwd is different', async () => {
    const tempDir = await fs.promises.mkdtemp(
        path.join(import.meta.dirname, 'gn-test-'),
    );
    await fs.promises.cp(FIXTURES_DIR, tempDir, {recursive: true});

    const relFile = 'missing_target_file.ts';
    const absPathInFixtures = path.join(tempDir, relFile);
    await fs.promises.writeFile(absPathInFixtures, 'console.log("hello");');

    const originalCwd = process.cwd();
    const originalConsoleWarn = console.warn;
    const warnings: string[] = [];
    console.warn = (msg: string) => {
      warnings.push(msg);
    };

    try {
      process.chdir(path.join(import.meta.dirname, 'utils'));

      await checkDepsGn(tempDir, [relFile]);

      assert.isNotEmpty(
          warnings,
          'Validator warned correctly about missing target',
      );
    } finally {
      process.chdir(originalCwd);
      console.warn = originalConsoleWarn;
      await fs.promises.rm(tempDir, {recursive: true, force: true});
    }
  });

  it('throws on first missing target when dryRun is true', async () => {
    const tempDir = await fs.promises.mkdtemp(
        path.join(import.meta.dirname, 'gn-test-'),
    );
    await fs.promises.cp(FIXTURES_DIR, tempDir, {recursive: true});

    const relFile = 'missing_target_file.ts';
    const absPathInFixtures = path.join(tempDir, relFile);
    await fs.promises.writeFile(absPathInFixtures, 'console.log("hello");');

    try {
      let thrownError: Error|undefined;
      try {
        await checkDepsGn(tempDir, [relFile], true);
      } catch (e) {
        thrownError = e as Error;
      }
      assert.isDefined(thrownError);
      assert.include(
          thrownError.message,
          'Could not find target for file missing_target_file.ts in project BUILD.gn ASTs',
      );
    } finally {
      await fs.promises.rm(tempDir, {recursive: true, force: true});
    }
  });

  it('does not warn for BUILD.gn files and throws on dependency mismatch in dryRun mode', async () => {
    const tempDir = await fs.promises.mkdtemp(
        path.join(import.meta.dirname, 'gn-test-'),
    );
    await fs.promises.cp(FIXTURES_DIR, tempDir, {recursive: true});

    const originalConsoleWarn = console.warn;
    const warnings: string[] = [];
    console.warn = (msg: string) => {
      warnings.push(msg);
    };

    try {
      let thrownError: Error|undefined;
      try {
        await checkDepsGn(tempDir, [path.join(tempDir, 'BUILD.gn')], true);
      } catch (e) {
        thrownError = e as Error;
      }
      assert.isFalse(
          warnings.some(w => w.includes('Could not find target for file')),
      );
      assert.isDefined(thrownError);
      assert.include(thrownError.message, 'Mismatch in //:animation');
    } finally {
      console.warn = originalConsoleWarn;
      await fs.promises.rm(tempDir, {recursive: true, force: true});
    }
  });

  it('succeeds in targeted dry-run mode when source is declared in ancestor BUILD.gn', async () => {
    const tempDir = await fs.promises.mkdtemp(
        path.join(import.meta.dirname, 'gn-test-'),
    );
    try {
      const subDir = path.join(tempDir, 'sub');
      await fs.promises.mkdir(subDir, {recursive: true});

      await fs.promises.writeFile(path.join(subDir, 'child.ts'), 'export const x = 1;\n');
      await fs.promises.writeFile(path.join(subDir, 'other.ts'), 'export const y = 2;\n');

      await fs.promises.writeFile(
          path.join(tempDir, 'BUILD.gn'),
          'group("ancestor_target") {\n  sources = [ "sub/child.ts" ]\n}\n',
      );
      await fs.promises.writeFile(
          path.join(subDir, 'BUILD.gn'),
          'group("child_target") {\n  sources = [ "other.ts" ]\n}\n',
      );

      await checkDepsGn(tempDir, [path.join(subDir, 'child.ts')], true);
    } finally {
      await fs.promises.rm(tempDir, {recursive: true, force: true});
    }
  });

  async function createOrphanTestWorkspace(): Promise<string> {
    return await writeTempWorkspace({
      'front_end/BUILD.gn': 'generated_file("test_inputs") {\n  testonly = true\n  deps = []\n}\n' +
          'generated_file("foundation_test_inputs") {\n  testonly = true\n  deps = []\n}\n',
      'front_end/panels/demo/BUILD.gn': 'devtools_ui_module("demo") {\n  sources = [ "Prod.ts" ]\n}\n' +
          'devtools_ui_module("unittests") {\n  testonly = true\n  sources = [ "Orphan.test.ts" ]\n}\n',
      'front_end/panels/demo/Prod.ts': 'export const value = 1;\n',
      'front_end/panels/demo/Orphan.test.ts': 'export const testValue = 1;\n',
    });
  }

  it('skips orphan test manifest check on production .ts files', async () => {
    const tempDir = await createOrphanTestWorkspace();
    await checkDepsGn(tempDir, ['front_end/panels/demo/Prod.ts'], true);
  });

  it('runs orphan test manifest check on .test.ts inputs and points to remediation docs', async () => {
    const tempDir = await createOrphanTestWorkspace();
    let testFileError: Error|undefined;
    try {
      await checkDepsGn(tempDir, ['front_end/panels/demo/Orphan.test.ts'], true);
    } catch (e) {
      testFileError = e as Error;
    }
    assert.isDefined(testFileError);
    assert.include(testFileError.message, 'unwired-test-file');
    assert.include(testFileError.message, 'front_end/panels/demo/Orphan.test.ts');
    assert.include(testFileError.message, 'scripts/gn_deps_verifier/README.md#orphan-test-manifest');
  });

  it('runs orphan test manifest check on BUILD.gn inputs', async () => {
    const tempDir = await createOrphanTestWorkspace();
    let buildFileError: Error|undefined;
    try {
      await checkDepsGn(tempDir, ['front_end/panels/demo/BUILD.gn'], true);
    } catch (e) {
      buildFileError = e as Error;
    }
    assert.isDefined(buildFileError);
    assert.include(buildFileError.message, 'unwired-test-file');
  });

  it('skips orphan test manifest check when skipOrphanCheck is true', async () => {
    const tempDir = await createOrphanTestWorkspace();
    await checkDepsGn(tempDir, ['front_end/panels/demo/Orphan.test.ts'], true, {skipOrphanCheck: true});
  });

  it('warns via console.warn and succeeds on unresolved-gn-target during orphan manifest check', async () => {
    const tempDir = await writeTempWorkspace({
      'front_end/BUILD.gn': 'generated_file("test_inputs") {\n  testonly = true\n  deps = [\n' +
          '    "panels/demo:unittests",\n    "panels/missing:unittests",\n  ]\n}\n' +
          'generated_file("foundation_test_inputs") {\n  testonly = true\n  deps = []\n}\n',
      'front_end/panels/demo/BUILD.gn':
          'devtools_ui_module("unittests") {\n  testonly = true\n  sources = [ "Wired.test.ts" ]\n}\n',
      'front_end/panels/demo/Wired.test.ts': 'export const testValue = 1;\n',
    });
    const originalConsoleWarn = console.warn;
    const warnings: string[] = [];
    console.warn = (msg: string) => {
      warnings.push(msg);
    };

    try {
      await checkDepsGn(tempDir, ['front_end/panels/demo/Wired.test.ts'], true);

      assert.isTrue(
          warnings.some(
              w => w.includes('unresolved-gn-target') && w.includes('//front_end/panels/missing:unittests'),
              ),
          `Expected unresolved-gn-target warning, got: ${JSON.stringify(warnings)}`,
      );
    } finally {
      console.warn = originalConsoleWarn;
    }
  });

  it('throws on upward layer rule violation added to an ancestor BUILD.gn during update', async () => {
    const tempDir = await fs.promises.mkdtemp(
        path.join(import.meta.dirname, 'gn-test-'),
    );
    const demoDir = path.join(tempDir, 'front_end', 'core', 'demo');
    const subDir = path.join(demoDir, 'sub');
    const otherDir = path.join(tempDir, 'front_end', 'models', 'other');
    await fs.promises.mkdir(subDir, {recursive: true});
    await fs.promises.mkdir(otherDir, {recursive: true});

    await fs.promises.writeFile(
        path.join(otherDir, 'BUILD.gn'),
        'devtools_module("other") {\n  sources = [ "Other.ts" ]\n}\n' +
            'devtools_entrypoint("bundle") {\n  entrypoint = "other.ts"\n  ts_deps = [ ":other" ]\n}\n',
    );
    await fs.promises.writeFile(path.join(otherDir, 'Other.ts'), 'export const value = 1;\n');
    await fs.promises.writeFile(path.join(otherDir, 'other.ts'), 'export {value} from \'./Other.js\';\n');

    await fs.promises.writeFile(
        path.join(demoDir, 'BUILD.gn'),
        'devtools_module("demo") {\n  sources = [ "sub/child.ts" ]\n}\n',
    );
    await fs.promises.writeFile(
        path.join(subDir, 'BUILD.gn'),
        'devtools_module("sub") {\n  sources = [ "other.ts" ]\n}\n',
    );
    await fs.promises.writeFile(
        path.join(subDir, 'child.ts'),
        'import {value} from \'../../../models/other/other.js\';\nexport const child = value;\n',
    );
    await fs.promises.writeFile(path.join(subDir, 'other.ts'), 'export const other = 1;\n');

    let thrownError: Error|undefined;
    try {
      await checkDepsGn(tempDir, ['front_end/core/demo/sub/child.ts'], false);
    } catch (e) {
      if (e instanceof Error) {
        thrownError = e;
      }
    }
    assert.isDefined(thrownError);
    assert.include(thrownError.message, 'upward layer dependency: core -> models');
    assert.include(thrownError.message, '//front_end/core/demo:demo');
  });
});
