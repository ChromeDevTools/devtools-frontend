// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import {GnBuildReader, normalizeRepoRelPath} from '../gn_reader.ts';

describe('GnBuildReader', () => {
  const tempDirs: string[] = [];

  async function createReader(buildFiles: Record<string, string> = {}): Promise<GnBuildReader> {
    const rootDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'verify-cl-gn-reader-test-'));
    tempDirs.push(rootDir);
    await Promise.all(Object.entries(buildFiles).map(async ([relBuildPath, content]) => {
      const absPath = path.join(rootDir, relBuildPath);
      await fs.promises.mkdir(path.dirname(absPath), {recursive: true});
      await fs.promises.writeFile(absPath, content, 'utf-8');
    }));
    return new GnBuildReader(rootDir);
  }

  afterEach(async () => {
    await Promise.all(tempDirs.splice(0).map(dir => fs.promises.rm(dir, {recursive: true, force: true})));
  });

  it('normalizes repository-relative POSIX paths', () => {
    assert.strictEqual(normalizeRepoRelPath(''), '.');
    assert.strictEqual(normalizeRepoRelPath('/'), '.');
    assert.strictEqual(normalizeRepoRelPath('.'), '.');
    assert.strictEqual(normalizeRepoRelPath('./'), '.');
    assert.strictEqual(normalizeRepoRelPath('\\front_end\\panels\\..\\core\\BUILD.gn/'), 'front_end/core/BUILD.gn');
  });

  it('extracts resolvedSources and excludes inputs and entrypoint', async () => {
    const gn = await createReader({
      'front_end/panels/demo/BUILD.gn': `
devtools_entrypoint("bundle") {
  entrypoint = "demo.ts"
  inputs = [ "helper.ts" ]
  sources = [ "DemoView.ts" ]
}
`,
    });

    const target = await gn.getTarget('//front_end/panels/demo:bundle');
    assert.isDefined(target);
    assert.deepEqual(target.resolvedSources, ['front_end/panels/demo/DemoView.ts']);
    assert.isFalse(target.testonly);
  });

  it('resolves deps across deps, ts_deps, public_deps, and data_deps', async () => {
    const gn = await createReader({
      'front_end/panels/demo/BUILD.gn': `
devtools_ui_module("unittests") {
  testonly = true
  deps = [ ":css_files" ]
  ts_deps = [ "../shared:bundle" ]
  public_deps = [ "sub:helpers" ]
  data_deps = [ "//front_end/testing" ]
}
`,
    });

    const target = await gn.getTarget('//front_end/panels/demo:unittests');
    assert.isDefined(target);
    assert.isTrue(target.testonly);
    assert.sameMembers(target.allDeps, [
      '//front_end/panels/demo:css_files',
      '//front_end/panels/shared:bundle',
      '//front_end/panels/demo/sub:helpers',
      '//front_end/testing:testing',
    ]);
  });

  it('applies testonly defaults for test templates and respects explicit false', async () => {
    const gn = await createReader({
      'scripts/demo/BUILD.gn': `
devtools_api_test_module("api_tests") {
  sources = [ "demo.test.api.ts" ]
}
devtools_property_test_module("property_unittests") {
  sources = [ "demo.property.test.ts" ]
}
node_ts_library("default_test") {
  sources = [ "demo.test.ts" ]
}
script_test("script_runner") {
  data_deps = [ ":default_test" ]
}
node_script_test("node_runner") {
  data_deps = [ ":default_test" ]
}
node_ts_library("explicit_prod") {
  testonly = false
  sources = [ "lib.ts" ]
}
`,
    });

    assert.isTrue((await gn.getTarget('//scripts/demo:api_tests'))?.testonly);
    assert.isTrue((await gn.getTarget('//scripts/demo:property_unittests'))?.testonly);
    assert.isTrue((await gn.getTarget('//scripts/demo:default_test'))?.testonly);
    assert.isTrue((await gn.getTarget('//scripts/demo:script_runner'))?.testonly);
    assert.isTrue((await gn.getTarget('//scripts/demo:node_runner'))?.testonly);
    assert.isFalse((await gn.getTarget('//scripts/demo:explicit_prod'))?.testonly);
  });

  it('applies +=, -=, and additive conditional assignments', async () => {
    const gn = await createReader({
      'front_end/panels/demo/BUILD.gn': `
devtools_ui_module("unittests") {
  testonly = true
  sources = [
    "Keep.test.ts",
    "Drop.test.ts",
  ]
  sources -= [ "Drop.test.ts" ]
  sources += [ "Added.test.ts" ]
  data_deps = [ ":base" ]
  if (build_with_chromium) {
    data_deps += [ ":chromium_dep" ]
  } else {
    data_deps += [ ":standalone_dep" ]
  }
}
`,
    });

    const target = await gn.getTarget('//front_end/panels/demo:unittests');
    assert.isDefined(target);
    assert.sameMembers(target.resolvedSources, [
      'front_end/panels/demo/Keep.test.ts',
      'front_end/panels/demo/Added.test.ts',
    ]);
    assert.sameMembers(target.allDeps, [
      '//front_end/panels/demo:base',
      '//front_end/panels/demo:chromium_dep',
      '//front_end/panels/demo:standalone_dep',
    ]);
  });

  it('collects multi-hop reachable targets across testonly targets', async () => {
    const gn = await createReader({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = [ ":unittests" ]
}
group("unittests") {
  testonly = true
  deps = [ "panels/e:unittests" ]
}
`,
      'front_end/panels/e/BUILD.gn': `
devtools_ui_module("unittests") {
  testonly = true
  ts_deps = [ "components:unittests" ]
}
`,
      'front_end/panels/e/components/BUILD.gn': `
devtools_ui_module("unittests") {
  testonly = true
  sources = [ "Widget.test.ts" ]
}
`,
    });

    const {targets, unresolved} = await gn.getReachableTargets('//front_end:test_inputs');
    assert.sameMembers(Array.from(targets.keys()), [
      '//front_end:test_inputs',
      '//front_end:unittests',
      '//front_end/panels/e:unittests',
      '//front_end/panels/e/components:unittests',
    ]);
    assert.strictEqual(unresolved.size, 0);
  });

  it('prunes traversal at non-testonly production targets including groups', async () => {
    const gn = await createReader({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = [
    "prod:bundle",
    "prod:prod_group",
  ]
}
`,
      'front_end/prod/BUILD.gn': `
devtools_entrypoint("bundle") {
  entrypoint = "prod.ts"
  ts_deps = [ "../prod_dep:target" ]
}
group("prod_group") {
  deps = [ "../prod_dep:target" ]
}
`,
      // Invalid GN syntax ensures parsing prod_dep/BUILD.gn would throw if pruning failed.
      'front_end/prod_dep/BUILD.gn': 'this is intentionally invalid GN syntax {{{\n',
    });

    const {targets, unresolved} = await gn.getReachableTargets('//front_end:test_inputs');
    assert.isTrue(targets.has('//front_end/prod:bundle'));
    assert.isTrue(targets.has('//front_end/prod:prod_group'));
    assert.isFalse(targets.has('//front_end/prod_dep:target'));
    assert.strictEqual(unresolved.size, 0);
  });

  it('strips toolchain suffixes when resolving dependencies and targets', async () => {
    const gn = await createReader({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = [
    "panels/a:unittests(//build/toolchain:host)",
    "panels/b(//build/toolchain:host)",
  ]
}
`,
      'front_end/panels/a/BUILD.gn': `
devtools_ui_module("unittests") {
  testonly = true
  sources = [ "A.test.ts" ]
}
`,
      'front_end/panels/b/BUILD.gn': `
devtools_ui_module("b") {
  testonly = true
  sources = [ "B.test.ts" ]
}
`,
    });

    const direct = await gn.getTarget('//front_end/panels/a:unittests(//build/toolchain:host)');
    assert.strictEqual(direct?.label, '//front_end/panels/a:unittests');

    const {targets, unresolved} = await gn.getReachableTargets('//front_end:test_inputs(//build/toolchain:host)');
    assert.sameMembers(Array.from(targets.keys()), [
      '//front_end:test_inputs',
      '//front_end/panels/a:unittests',
      '//front_end/panels/b:b',
    ]);
    assert.strictEqual(unresolved.size, 0);
  });

  it('records unresolved dependency labels during reachability traversal', async () => {
    const gn = await createReader({
      'front_end/BUILD.gn': `
generated_file("test_inputs") {
  testonly = true
  deps = [
    ":unittests",
    "missing:target",
  ]
}
group("unittests") {
  testonly = true
  deps = [ ":nonexistent" ]
}
`,
    });

    const {targets, unresolved} = await gn.getReachableTargets('//front_end:test_inputs');
    assert.sameMembers(Array.from(targets.keys()), [
      '//front_end:test_inputs',
      '//front_end:unittests',
    ]);
    assert.sameMembers(Array.from(unresolved), [
      '//front_end/missing:target',
      '//front_end:nonexistent',
    ]);
  });

  it('returns empty targets when root target is missing or invalid', async () => {
    const gn = await createReader();

    const missing = await gn.getReachableTargets('//front_end/missing:unittests');
    assert.strictEqual(missing.targets.size, 0);
    assert.sameMembers(Array.from(missing.unresolved), ['//front_end/missing:unittests']);

    const invalid = await gn.getReachableTargets('invalid-label');
    assert.strictEqual(invalid.targets.size, 0);
    assert.strictEqual(invalid.unresolved.size, 0);
  });

  it('parses BUILD.gn from in-memory content and separates compileDeps from allDeps', async () => {
    const gn = await createReader();
    const targets = await gn.parseBuildContent(
        'front_end/panels/a/BUILD.gn',
        `
devtools_ui_module("a") {
  deps = [ ":css_files" ]
  ts_deps = [ "../shared:bundle" ]
  public_deps = [ "sub:helpers" ]
  data_deps = [ "//front_end/testing" ]
}
`,
    );

    const target = targets.get('//front_end/panels/a:a');
    assert.isDefined(target);
    assert.sameMembers(target.compileDeps, [
      '//front_end/panels/a:css_files',
      '//front_end/panels/shared:bundle',
      '//front_end/panels/a/sub:helpers',
    ]);
    assert.sameMembers(target.allDeps, [
      '//front_end/panels/a:css_files',
      '//front_end/panels/shared:bundle',
      '//front_end/panels/a/sub:helpers',
      '//front_end/testing:testing',
    ]);
  });

  it('extracts raw visibility entries and defaults to an empty array when unset', async () => {
    const gn = await createReader();
    const targets = await gn.parseBuildContent(
        'front_end/panels/a/BUILD.gn',
        `
devtools_module("unset_vis") {
  sources = [ "a.ts" ]
}
devtools_module("explicit_vis") {
  visibility = [
    ":*",
    "../b/*",
  ]
}
devtools_entrypoint("wildcard_vis") {
  visibility = [ "*" ]
}
`,
    );

    assert.deepEqual(targets.get('//front_end/panels/a:unset_vis')?.visibility, []);
    assert.deepEqual(targets.get('//front_end/panels/a:explicit_vis')?.visibility, [':*', '../b/*']);
    assert.deepEqual(targets.get('//front_end/panels/a:wildcard_vis')?.visibility, ['*']);
  });

  it('rejects with file path on invalid GN content', async () => {
    const gn = await createReader();
    let caught: unknown;
    try {
      await gn.parseBuildContent('front_end/bad/BUILD.gn', '{{{');
    } catch (error) {
      caught = error;
    }

    assert.instanceOf(caught, Error);
    assert.include(caught.message, 'front_end/bad/BUILD.gn');
  });
});
