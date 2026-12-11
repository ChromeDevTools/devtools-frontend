// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import {execFile} from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import {checkOrphanTestManifest} from '../checks/orphan_test_manifest.ts';

const CLI_PATH = path.resolve(import.meta.dirname, '../cli.ts');

interface CliRunResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

function runCli(args: readonly string[]): Promise<CliRunResult> {
  return new Promise((resolve, reject) => {
    execFile(process.execPath, [CLI_PATH, ...args], {encoding: 'utf-8'}, (error, stdout, stderr) => {
      if (!error) {
        resolve({exitCode: 0, stdout, stderr});
        return;
      }
      if (typeof error.code === 'number') {
        resolve({exitCode: error.code, stdout, stderr});
        return;
      }
      reject(error);
    });
  });
}

describe('orphan-test-manifest', () => {
  const tempDirs: string[] = [];

  async function createWorkspace(files: Record<string, string>): Promise<string> {
    const rootDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'verify-cl-orphan-test-'));
    tempDirs.push(rootDir);
    await Promise.all(Object.entries(files).map(async ([relPath, content]) => {
      const absPath = path.join(rootDir, relPath);
      await fs.promises.mkdir(path.dirname(absPath), {recursive: true});
      await fs.promises.writeFile(absPath, content, 'utf-8');
    }));
    return rootDir;
  }

  afterEach(async () => {
    await Promise.all(tempDirs.splice(0).map(dir => fs.promises.rm(dir, {recursive: true, force: true})));
  });

  it('passes when unit, api, and foundation tests are wired into their manifest roots', async () => {
    const rootDir = await createWorkspace({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = [ ":unittests" ]
}
group("unittests") {
  testonly = true
  deps = [
    ":foundation_unittests",
    "panels/demo:unittests",
  ]
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = [ ":foundation_unittests" ]
}
group("foundation_unittests") {
  testonly = true
  deps = [ "models/demo:foundation_unittests" ]
}
generated_file("api_test_inputs") {
  testonly = true
  deps = [ "models/demo:api_tests" ]
}
`,
      'front_end/panels/demo/BUILD.gn': `
devtools_ui_module("unittests") {
  testonly = true
  sources = [ "Demo.test.ts" ]
}
`,
      'front_end/panels/demo/Demo.test.ts': '',
      'front_end/models/demo/BUILD.gn': `
devtools_foundation_module("foundation_unittests") {
  testonly = true
  sources = [ "Model.test.ts" ]
}
devtools_api_test_module("api_tests") {
  sources = [ "Model.test.api.ts" ]
}
`,
      'front_end/models/demo/Model.test.ts': '',
      'front_end/models/demo/Model.test.api.ts': '',
    });

    const report = await checkOrphanTestManifest(rootDir);
    assert.deepEqual(report, {findings: [], warnings: []});
  });

  it('flags an unwired test file missing from BUILD.gn', async () => {
    const rootDir = await createWorkspace({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = [ "panels/demo:unittests" ]
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = []
}
`,
      'front_end/panels/demo/BUILD.gn': `
devtools_ui_module("unittests") {
  testonly = true
  sources = [ "Wired.test.ts" ]
}
`,
      'front_end/panels/demo/Wired.test.ts': '',
      'front_end/panels/demo/Unwired.test.ts': '',
    });

    const {findings, warnings} = await checkOrphanTestManifest(rootDir);
    assert.deepEqual(warnings, []);
    assert.lengthOf(findings, 1);
    assert.strictEqual(findings[0].code, 'unwired-test-file');
    assert.strictEqual(findings[0].file, 'front_end/panels/demo/Unwired.test.ts');
    assert.include(findings[0].message, '//front_end:test_inputs');
  });

  it('flags an unwired .test.api.ts file missing from api_test_inputs', async () => {
    const rootDir = await createWorkspace({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = []
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = []
}
generated_file("api_test_inputs") {
  testonly = true
  deps = []
}
`,
      'front_end/models/demo/Unwired.test.api.ts': '',
    });

    const {findings, warnings} = await checkOrphanTestManifest(rootDir);
    assert.deepEqual(warnings, []);
    assert.lengthOf(findings, 1);
    assert.strictEqual(findings[0].code, 'unwired-test-file');
    assert.strictEqual(findings[0].file, 'front_end/models/demo/Unwired.test.api.ts');
    assert.include(findings[0].message, '//front_end:api_test_inputs');
  });

  it('flags a test file whose BUILD.gn target is disconnected from front_end:test_inputs', async () => {
    const rootDir = await createWorkspace({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = []
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = []
}
`,
      'front_end/panels/demo/BUILD.gn': `
devtools_ui_module("unittests") {
  testonly = true
  sources = [ "Disconnected.test.ts" ]
}
`,
      'front_end/panels/demo/Disconnected.test.ts': '',
    });

    const {findings, warnings} = await checkOrphanTestManifest(rootDir);
    assert.deepEqual(warnings, []);
    assert.lengthOf(findings, 1);
    assert.strictEqual(findings[0].code, 'unwired-test-file');
    assert.strictEqual(findings[0].file, 'front_end/panels/demo/Disconnected.test.ts');
    assert.include(findings[0].message, '//front_end:test_inputs');
  });

  it('flags a test file listed only in a ts_type_check or non-testonly target', async () => {
    const rootDir = await createWorkspace({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = [
    "panels/demo:typecheck_only",
    "panels/demo:prod_target",
  ]
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = []
}
`,
      'front_end/panels/demo/BUILD.gn': `
ts_type_check("typecheck_only") {
  testonly = true
  sources = [ "TypeCheckOnly.test.ts" ]
}
devtools_ui_module("prod_target") {
  sources = [ "ProdOnly.test.ts" ]
}
`,
      'front_end/panels/demo/TypeCheckOnly.test.ts': '',
      'front_end/panels/demo/ProdOnly.test.ts': '',
    });

    const {findings, warnings} = await checkOrphanTestManifest(rootDir);
    assert.deepEqual(warnings, []);
    assert.sameMembers(findings.map(finding => finding.file), [
      'front_end/panels/demo/ProdOnly.test.ts',
      'front_end/panels/demo/TypeCheckOnly.test.ts',
    ]);
  });

  it('flags a devtools_foundation_module test target missing from foundation_test_inputs', async () => {
    const rootDir = await createWorkspace({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = [
    "models/demo:unittests",
    "models/other:unittests",
  ]
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = [ "models/other:unittests" ]
}
`,
      'front_end/models/other/BUILD.gn': `
devtools_foundation_module("unittests") {
  testonly = true
  sources = [ "Other.test.ts" ]
}
`,
      'front_end/models/other/Other.test.ts': '',
      'front_end/models/demo/BUILD.gn': `
devtools_foundation_module("unittests") {
  testonly = true
  sources = [ "MissingFoundation.test.ts" ]
}
`,
      'front_end/models/demo/MissingFoundation.test.ts': '',
    });

    const {findings, warnings} = await checkOrphanTestManifest(rootDir);
    assert.deepEqual(warnings, []);
    assert.lengthOf(findings, 1);
    assert.strictEqual(findings[0].code, 'unreachable-foundation-test-target');
    assert.strictEqual(findings[0].file, 'front_end/models/demo/BUILD.gn');
    assert.include(findings[0].message, '//front_end/models/demo:unittests');
  });

  it('flags a test/harness/unit file wired into unit_test_inputs but not foundation_test_inputs', async () => {
    const rootDir = await createWorkspace({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = []
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = []
}
`,
      'test/harness/BUILD.gn': `
devtools_ui_module("unit_fixtures") {
  testonly = true
  sources = [ "unit/Sample.test.ts" ]
}
generated_file("unit_test_inputs") {
  testonly = true
  deps = [ ":unit_fixtures" ]
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = []
}
`,
      'test/harness/unit/Sample.test.ts': '',
    });

    const {findings, warnings} = await checkOrphanTestManifest(rootDir);
    assert.deepEqual(warnings, []);
    assert.lengthOf(findings, 1);
    assert.strictEqual(findings[0].code, 'unwired-test-file');
    assert.strictEqual(findings[0].file, 'test/harness/unit/Sample.test.ts');
    assert.include(findings[0].message, '//test/harness:foundation_test_inputs');
  });

  it('flags missing configured manifest roots as blocking errors', async () => {
    const rootDir = await createWorkspace({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = [ "panels/demo:unittests" ]
}
`,
      'front_end/panels/demo/BUILD.gn': `
devtools_ui_module("unittests") {
  testonly = true
  sources = [ "Wired.test.ts" ]
}
`,
      'front_end/panels/demo/Wired.test.ts': '',
      'test/perf/Sample.test.ts': '',
    });

    const {findings, warnings} = await checkOrphanTestManifest(rootDir);
    assert.deepEqual(warnings, []);
    assert.sameMembers(
        findings.map(finding => `${finding.code}:${finding.file}`),
        [
          'missing-manifest-root:front_end/BUILD.gn',
          'missing-manifest-root:test/perf/BUILD.gn',
        ],
    );
  });

  it('does not skip domain orphan checks when an unresolved label is at the top level of the domain', async () => {
    const rootDir = await createWorkspace({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = [
    ":missing_top_level_group",
    "panels/demo:unittests",
  ]
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = []
}
`,
      'front_end/panels/demo/BUILD.gn': `
devtools_ui_module("unittests") {
  testonly = true
  sources = [ "Wired.test.ts" ]
}
`,
      'front_end/panels/demo/Wired.test.ts': '',
      'front_end/panels/other/Orphan.test.ts': '',
    });

    const {findings, warnings} = await checkOrphanTestManifest(rootDir);
    assert.lengthOf(warnings, 1);
    assert.strictEqual(warnings[0].code, 'unresolved-gn-target');
    assert.include(warnings[0].message, '//front_end:missing_top_level_group');

    assert.lengthOf(findings, 1);
    assert.strictEqual(findings[0].code, 'unwired-test-file');
    assert.strictEqual(findings[0].file, 'front_end/panels/other/Orphan.test.ts');
  });

  it('warns on an unresolved GN label, skips only its directory, and still flags unrelated orphans', async () => {
    const rootDir = await createWorkspace({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = [
    "panels/demo:unittests",
    "panels/missing:unittests",
  ]
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = []
}
`,
      'front_end/panels/demo/BUILD.gn': `
devtools_ui_module("unittests") {
  testonly = true
  sources = [ "Wired.test.ts" ]
}
`,
      'front_end/panels/demo/Wired.test.ts': '',
      'front_end/panels/missing/Hidden.test.ts': '',
      'front_end/panels/other/UnrelatedOrphan.test.ts': '',
    });

    const {findings, warnings} = await checkOrphanTestManifest(rootDir);
    assert.lengthOf(warnings, 1);
    assert.strictEqual(warnings[0].code, 'unresolved-gn-target');
    assert.strictEqual(warnings[0].file, 'front_end/BUILD.gn');
    assert.include(warnings[0].message, '//front_end/panels/missing:unittests');

    assert.lengthOf(findings, 1);
    assert.strictEqual(findings[0].code, 'unwired-test-file');
    assert.strictEqual(findings[0].file, 'front_end/panels/other/UnrelatedOrphan.test.ts');
  });

  it('deduplicates an unresolved GN label reached from multiple roots', async () => {
    const rootDir = await createWorkspace({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = [
    "panels/demo:unittests",
    "models/missing:unittests",
  ]
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = [ "models/missing:unittests" ]
}
`,
      'front_end/panels/demo/BUILD.gn': `
devtools_ui_module("unittests") {
  testonly = true
  sources = [ "Wired.test.ts" ]
}
`,
      'front_end/panels/demo/Wired.test.ts': '',
    });

    const {findings, warnings} = await checkOrphanTestManifest(rootDir);
    assert.deepEqual(findings, []);
    assert.lengthOf(warnings, 1);
    assert.strictEqual(warnings[0].code, 'unresolved-gn-target');
    assert.include(warnings[0].message, '//front_end/models/missing:unittests');
    assert.include(warnings[0].message, '//front_end:foundation_test_inputs');
    assert.include(warnings[0].message, '//front_end:test_inputs');
  });

  it('ignores fixtures and vendored third_party package test files', async () => {
    const rootDir = await createWorkspace({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = []
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = []
}
`,
      'front_end/panels/demo/fixtures/Sample.test.ts': '',
      'front_end/third_party/lit/package/Internal.test.ts': '',
      'front_end/legacy_test_runner/Legacy.test.ts': '',
      'test/e2e/resources/Fixture.test.ts': '',
    });

    const report = await checkOrphanTestManifest(rootDir);
    assert.deepEqual(report, {findings: [], warnings: []});
  });

  it('passes when a .property.test.ts file is wired only into foundation_test_inputs', async () => {
    const rootDir = await createWorkspace({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = []
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = [ ":property_unittests" ]
}
group("property_unittests") {
  testonly = true
  deps = [ "core/common:property_unittests" ]
}
`,
      'front_end/core/common/BUILD.gn': `
devtools_property_test_module("property_unittests") {
  sources = [ "Demo.property.test.ts" ]
}
`,
      'front_end/core/common/Demo.property.test.ts': '',
    });

    const report = await checkOrphanTestManifest(rootDir);
    assert.deepEqual(report, {findings: [], warnings: []});
  });

  it('flags an unwired .property.test.ts file missing from foundation_test_inputs', async () => {
    const rootDir = await createWorkspace({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = []
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = []
}
`,
      'front_end/core/common/Unwired.property.test.ts': '',
    });

    const {findings, warnings} = await checkOrphanTestManifest(rootDir);
    assert.deepEqual(warnings, []);
    assert.lengthOf(findings, 1);
    assert.strictEqual(findings[0].code, 'unwired-test-file');
    assert.strictEqual(findings[0].file, 'front_end/core/common/Unwired.property.test.ts');
    assert.strictEqual(findings[0].message, 'Not reachable from manifest root "//front_end:foundation_test_inputs".');
  });

  it('flags a .property.test.ts file reachable from Karma test_inputs', async () => {
    const rootDir = await createWorkspace({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = [ ":foundation_unittests" ]
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = [ ":foundation_unittests" ]
}
group("foundation_unittests") {
  testonly = true
  deps = [ "core/common:foundation_unittests" ]
}
`,
      'front_end/core/common/BUILD.gn': `
devtools_foundation_module("foundation_unittests") {
  testonly = true
  sources = [ "Leaked.property.test.ts" ]
}
`,
      'front_end/core/common/Leaked.property.test.ts': '',
    });

    const {findings, warnings} = await checkOrphanTestManifest(rootDir);
    assert.deepEqual(warnings, []);
    assert.lengthOf(findings, 1);
    assert.strictEqual(findings[0].code, 'unwired-test-file');
    assert.strictEqual(findings[0].file, 'front_end/core/common/Leaked.property.test.ts');
    assert.strictEqual(
        findings[0].message,
        'Property test must not be reachable from Karma manifest root "//front_end:test_inputs".',
    );
  });

  describe('cli', () => {
    it('exits 0 and emits JSON with ok true when only warnings exist', async () => {
      const rootDir = await createWorkspace({
        'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = [
    "panels/demo:unittests",
    "panels/missing:unittests",
  ]
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = []
}
`,
        'front_end/panels/demo/BUILD.gn': `
devtools_ui_module("unittests") {
  testonly = true
  sources = [ "Wired.test.ts" ]
}
`,
        'front_end/panels/demo/Wired.test.ts': '',
      });

      const result = await runCli(['--root', rootDir, '--json']);
      assert.strictEqual(result.exitCode, 0);
      const parsed = JSON.parse(result.stdout) as {ok: boolean, findings: unknown[], warnings: Array<{code: string}>};
      assert.isTrue(parsed.ok);
      assert.deepEqual(parsed.findings, []);
      assert.lengthOf(parsed.warnings, 1);
      assert.strictEqual(parsed.warnings[0].code, 'unresolved-gn-target');
    });

    it('exits 1 and emits JSON with ok false when an unwired test file exists', async () => {
      const rootDir = await createWorkspace({
        'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = []
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = []
}
`,
        'front_end/panels/demo/Orphan.test.ts': '',
      });

      const result = await runCli(['--root', rootDir, '--json']);
      assert.strictEqual(result.exitCode, 1);
      const parsed = JSON.parse(result.stdout) as {
        ok: boolean,
        findings: Array<{code: string, file: string}>,
        warnings: unknown[],
      };
      assert.isFalse(parsed.ok);
      assert.lengthOf(parsed.findings, 1);
      assert.strictEqual(parsed.findings[0].code, 'unwired-test-file');
      assert.strictEqual(parsed.findings[0].file, 'front_end/panels/demo/Orphan.test.ts');
      assert.deepEqual(parsed.warnings, []);
    });

    it('exits 2 on invalid CLI flags', async () => {
      const result = await runCli(['--unknown-flag']);
      assert.strictEqual(result.exitCode, 2);
      assert.include(result.stderr, 'Unknown argument');
    });
  });
});
