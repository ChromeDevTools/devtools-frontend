// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import * as path from 'node:path';

import {checkGnRules} from '../../checks/gn_rules.ts';
import type {AstTargetInfo} from '../../gn_ast/gn_ast_types.ts';

const ROOT_DIR = path.resolve('/repo');

function makeTarget(
    label: string,
    overrides: Partial<Omit<AstTargetInfo, 'label'|'buildFile'>> = {},
    ): AstTargetInfo {
  const dirPath = label.slice(2, label.indexOf(':'));
  return {
    label,
    templateName: 'devtools_module',
    buildFile: path.join(ROOT_DIR, dirPath, 'BUILD.gn'),
    sources: [],
    deps: [],
    ts_deps: [],
    testonly: false,
    ...overrides,
  };
}

describe('checkGnRules', () => {
  it('rejects upward layer dependencies and allows downward and same-layer dependencies', () => {
    const violations = checkGnRules(
        [
          makeTarget('//front_end/core/foo:foo', {deps: ['../../models/bar:bundle']}),
          makeTarget('//front_end/ui/foo:foo', {deps: ['../../panels/bar:bundle']}),
          makeTarget('//front_end/panels/foo:foo', {
            deps: ['../../ui/legacy:bundle', '../../models/bar:bundle', '../../core/common:bundle'],
          }),
          makeTarget('//front_end/models/a:a', {deps: ['../b:bundle']}),
        ],
        ROOT_DIR,
    );

    assert.lengthOf(violations, 2);
    assert.strictEqual(violations[0].file, 'front_end/core/foo/BUILD.gn');
    assert.include(violations[0].message, '//front_end/models/bar:bundle');
    assert.include(violations[0].message, 'core -> models');
    assert.strictEqual(violations[1].file, 'front_end/ui/foo/BUILD.gn');
    assert.include(violations[1].message, '//front_end/panels/bar:bundle');
    assert.include(violations[1].message, 'ui -> panels');
  });

  it('allows burndown upward layer entries and flags stale entries when removed', () => {
    const allowedViolations = checkGnRules(
        [makeTarget('//front_end/core/sdk:sdk', {deps: ['../../models/formatter:bundle']})],
        ROOT_DIR,
    );
    assert.deepEqual(allowedViolations, []);

    const staleViolations = checkGnRules(
        [makeTarget('//front_end/core/sdk:sdk', {deps: []})],
        ROOT_DIR,
    );
    assert.lengthOf(staleViolations, 1);
    assert.strictEqual(staleViolations[0].file, 'front_end/core/sdk/BUILD.gn');
    assert.include(staleViolations[0].message, 'Stale UPWARD_LAYER_BURNDOWN entry');
    assert.include(staleViolations[0].message, '//front_end/models/formatter:bundle');
  });

  it('allows foundation dependencies on core and models and rejects ui and panels', () => {
    const violations = checkGnRules(
        [
          makeTarget('//front_end/foundation:foundation', {
            deps: [
              '../core/platform:bundle',
              '../models/issues_manager:bundle',
              '../ui/lit:bundle',
              '../panels/elements:bundle',
            ],
          }),
        ],
        ROOT_DIR,
    );

    assert.lengthOf(violations, 2);
    assert.strictEqual(violations[0].file, 'front_end/foundation/BUILD.gn');
    assert.include(violations[0].message, '//front_end/panels/elements:bundle');
    assert.include(violations[0].message, 'foundation must not depend on panels');
    assert.strictEqual(violations[1].file, 'front_end/foundation/BUILD.gn');
    assert.include(violations[1].message, '//front_end/ui/lit:bundle');
    assert.include(violations[1].message, 'foundation must not depend on ui');
  });

  it('rejects unrestricted wildcard visibility and allows scoped visibility', () => {
    const violations = checkGnRules(
        [
          makeTarget('//front_end/models/demo:star', {visibility: ['*']}),
          makeTarget('//front_end/models/demo:slash_star', {visibility: ['//*']}),
          makeTarget('//front_end/models/demo:relative_root', {visibility: ['../../../*']}),
          makeTarget('//front_end/models/demo:scoped', {visibility: [':*', '../b/*', '../../*']}),
        ],
        ROOT_DIR,
    );

    assert.lengthOf(violations, 3);
    assert.strictEqual(violations[0].file, 'front_end/models/demo/BUILD.gn');
    assert.include(violations[0].message, '//front_end/models/demo:relative_root');
    assert.strictEqual(violations[1].file, 'front_end/models/demo/BUILD.gn');
    assert.include(violations[1].message, '//front_end/models/demo:slash_star');
    assert.strictEqual(violations[2].file, 'front_end/models/demo/BUILD.gn');
    assert.include(violations[2].message, '//front_end/models/demo:star');
  });

  it('rejects omitted visibility on entrypoint templates and allows explicit empty or module defaults', () => {
    const violations = checkGnRules(
        [
          makeTarget('//front_end/models/demo:bundle', {templateName: 'devtools_entrypoint'}),
          makeTarget('//front_end/models/demo:foundation_bundle', {templateName: 'devtools_foundation_entrypoint'}),
          makeTarget('//front_end/ui/demo:ui_bundle', {templateName: 'devtools_ui_entrypoint'}),
          makeTarget('//front_end/models/demo:explicit_empty', {
            templateName: 'devtools_entrypoint',
            visibility: [],
          }),
          makeTarget('//front_end/models/demo:module_default', {templateName: 'devtools_module'}),
        ],
        ROOT_DIR,
    );

    assert.lengthOf(violations, 3);
    assert.strictEqual(violations[0].file, 'front_end/models/demo/BUILD.gn');
    assert.include(violations[0].message, '//front_end/models/demo:bundle');
    assert.include(violations[0].message, 'omits visibility');
    assert.strictEqual(violations[1].file, 'front_end/models/demo/BUILD.gn');
    assert.include(violations[1].message, '//front_end/models/demo:foundation_bundle');
    assert.strictEqual(violations[2].file, 'front_end/ui/demo/BUILD.gn');
    assert.include(violations[2].message, '//front_end/ui/demo:ui_bundle');
  });

  it('allows allowlisted global visibility bundles and flags stale entries when narrowed', () => {
    const allowedViolations = checkGnRules(
        [
          makeTarget('//front_end/core/common:bundle', {templateName: 'devtools_entrypoint', visibility: ['*']}),
          makeTarget('//front_end/core/host:bundle', {templateName: 'devtools_entrypoint'}),
        ],
        ROOT_DIR,
    );
    assert.deepEqual(allowedViolations, []);

    const staleViolations = checkGnRules(
        [
          makeTarget('//front_end/core/common:bundle', {templateName: 'devtools_entrypoint', visibility: [':*']}),
          makeTarget('//front_end/core/host:bundle', {templateName: 'devtools_entrypoint', visibility: []}),
        ],
        ROOT_DIR,
    );
    assert.lengthOf(staleViolations, 2);
    assert.strictEqual(staleViolations[0].file, 'front_end/core/common/BUILD.gn');
    assert.include(staleViolations[0].message, 'Stale GLOBAL_VISIBILITY_ALLOWLIST entry');
    assert.include(staleViolations[0].message, '//front_end/core/common:bundle');
    assert.strictEqual(staleViolations[1].file, 'front_end/core/host/BUILD.gn');
    assert.include(staleViolations[1].message, 'Stale GLOBAL_VISIBILITY_ALLOWLIST entry');
    assert.include(staleViolations[1].message, '//front_end/core/host:bundle');
  });

  it('ignores testonly targets, testing and fixtures directories, and data_deps', () => {
    const violations = checkGnRules(
        [
          makeTarget('//front_end/core/foo:unittests', {
            testonly: true,
            deps: ['../../panels/bar:bundle'],
            visibility: ['*'],
          }),
          makeTarget('//front_end/testing:helpers', {
            deps: ['../panels/bar:bundle'],
            visibility: ['*'],
          }),
          makeTarget('//front_end/models/a/fixtures:fixtures', {
            deps: ['../../../panels/bar:bundle'],
            visibility: ['*'],
          }),
          makeTarget('//front_end/core/bar:bar', {
            data_deps: ['../../panels/baz:bundle'],
          }),
        ],
        ROOT_DIR,
    );

    assert.deepEqual(violations, []);
  });
});
