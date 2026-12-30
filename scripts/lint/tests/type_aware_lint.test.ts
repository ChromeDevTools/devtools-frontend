// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import {
  computeDefaultJobs,
  getTypeAwareRules,
  isLitAnalyzerFile,
  loadLitAnalyzerRules,
  loadTsconfigPaths,
  normalizeJobs,
  planProjects,
  referencesLit,
  runTypeAwareLint,
  suppressFixableCounts,
  writeIsolatedScriptTestOutput,
} from '../type_aware_lint.mjs';
import {createProgramLoader, mergeLintResults} from '../type_aware_lint_worker.mjs';

const GiB = 1024 ** 3;

describe('type_aware_lint', () => {
  describe('getTypeAwareRules', () => {
    it('collects plugin rules marked with requiresTypeChecking and excludes naming-convention', () => {
      const configs = [
        {
          plugins: {
            '@typescript-eslint': {
              rules: {
                'no-floating-promises': {meta: {docs: {requiresTypeChecking: true}}},
                'naming-convention': {meta: {docs: {requiresTypeChecking: true}}},
                'no-explicit-any': {meta: {docs: {requiresTypeChecking: false}}},
              },
            },
            '@devtools': {
              rules: {
                'validate-timing-types': {meta: {docs: {requiresTypeChecking: true}}},
                'no-var': {meta: {docs: {}}},
              },
            },
          },
        },
        {
          // Config entry without plugins should be ignored safely.
          rules: {'no-console': 'error'},
        },
      ];

      const result = getTypeAwareRules(configs);

      assert.deepEqual([...result].sort(), [
        '@devtools/validate-timing-types',
        '@typescript-eslint/no-floating-promises',
      ]);
    });
  });

  describe('computeDefaultJobs', () => {
    it('caps by CPU count when memory is plentiful', () => {
      assert.strictEqual(computeDefaultJobs({cpus: 4, totalMemBytes: 64 * GiB}), 4);
    });

    it('caps at 8 on high-core, high-memory hosts', () => {
      assert.strictEqual(computeDefaultJobs({cpus: 128, totalMemBytes: 256 * GiB}), 8);
    });

    it('caps by total memory (~3 GiB per worker) on constrained bots', () => {
      assert.strictEqual(computeDefaultJobs({cpus: 8, totalMemBytes: 16 * GiB}), 5);
      assert.strictEqual(computeDefaultJobs({cpus: 8, totalMemBytes: 12 * GiB}), 4);
      assert.strictEqual(computeDefaultJobs({cpus: 8, totalMemBytes: 8 * GiB}), 2);
    });

    it('returns at least 1 worker even on low-memory hosts', () => {
      assert.strictEqual(computeDefaultJobs({cpus: 4, totalMemBytes: GiB}), 1);
    });
  });

  describe('normalizeJobs', () => {
    const system = {cpus: 8, totalMemBytes: 16 * GiB};

    it('floors positive finite values', () => {
      assert.strictEqual(normalizeJobs(3, system), 3);
      assert.strictEqual(normalizeJobs(2.5, system), 2);
    });

    it('falls back to default on invalid inputs', () => {
      assert.strictEqual(normalizeJobs(undefined, system), 5);
      assert.strictEqual(normalizeJobs(Number.NaN, system), 5);
      assert.strictEqual(normalizeJobs(Number.POSITIVE_INFINITY, system), 5);
      assert.strictEqual(normalizeJobs(0, system), 5);
      assert.strictEqual(normalizeJobs(-2, system), 5);
    });
  });

  describe('planProjects', () => {
    function createTempWorkspace() {
      const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'devtools-type-aware-lint-'));
      const repoRoot = path.join(tmpRoot, 'repo');
      const genDir = path.join(repoRoot, 'out', 'Default', 'gen');
      fs.mkdirSync(path.join(genDir, 'a'), {recursive: true});
      fs.mkdirSync(path.join(genDir, 'b'), {recursive: true});

      const tsconfigA = path.join(genDir, 'a', 'a-tsconfig.json');
      const tsconfigB = path.join(genDir, 'b', 'b-tsconfig.json');
      fs.writeFileSync(
          tsconfigA,
          JSON.stringify({
            files: [
              '../../../../front_end/a/foo.ts',
              '../../../../front_end/a/bar.ts',
              '../../../../front_end/global.d.ts',
              '../../../../front_end/third_party/ignored.ts',
              '../../../../../outside.ts',
            ],
          }),
      );
      fs.writeFileSync(
          tsconfigB,
          JSON.stringify({
            files: [
              '../../../../front_end/b/baz.ts',
              '../../../../front_end/global.d.ts',
            ],
          }),
      );

      return {
        tmpRoot,
        repoRoot,
        tsconfigA,
        tsconfigB,
        cleanup: () => fs.rmSync(tmpRoot, {recursive: true, force: true}),
      };
    }

    describe('filtering and target selection', () => {
      let ws: ReturnType<typeof createTempWorkspace>;

      beforeEach(() => {
        ws = createTempWorkspace();
      });

      afterEach(() => {
        ws.cleanup();
      });

      it('deduplicates shared files, skips outside-root and ignored files', async () => {
        const plan = await planProjects({
          tsconfigPaths: [ws.tsconfigA, ws.tsconfigB],
          rootDir: ws.repoRoot,
          isIgnored: filePath => filePath.includes(`${path.sep}third_party${path.sep}`),
          targetPaths: [],
        });

        assert.strictEqual(plan.totalFiles, 4);
        assert.strictEqual(plan.totalLitFiles, 0);
        assert.deepEqual(plan.projects, [
          {
            tsconfigPath: ws.tsconfigA,
            files: [
              path.join(ws.repoRoot, 'front_end', 'a', 'foo.ts'),
              path.join(ws.repoRoot, 'front_end', 'a', 'bar.ts'),
              path.join(ws.repoRoot, 'front_end', 'global.d.ts'),
            ],
            litFiles: [],
          },
          {
            tsconfigPath: ws.tsconfigB,
            files: [
              path.join(ws.repoRoot, 'front_end', 'b', 'baz.ts'),
            ],
            litFiles: [],
          },
        ]);
      });

      it('restricts projects and linted files to a requested file target', async () => {
        const fooFile = path.join(ws.repoRoot, 'front_end', 'a', 'foo.ts');
        const plan = await planProjects({
          tsconfigPaths: [ws.tsconfigA, ws.tsconfigB],
          rootDir: ws.repoRoot,
          isIgnored: () => false,
          targetPaths: [fooFile],
        });

        assert.strictEqual(plan.totalFiles, 1);
        assert.deepEqual(plan.projects, [
          {
            tsconfigPath: ws.tsconfigA,
            files: [fooFile],
            litFiles: [],
          },
        ]);
      });

      it('restricts projects and linted files to a requested directory target', async () => {
        const plan = await planProjects({
          tsconfigPaths: [ws.tsconfigA, ws.tsconfigB],
          rootDir: ws.repoRoot,
          isIgnored: () => false,
          targetPaths: [path.join(ws.repoRoot, 'front_end', 'b')],
        });

        assert.strictEqual(plan.totalFiles, 1);
        assert.deepEqual(plan.projects, [
          {
            tsconfigPath: ws.tsconfigB,
            files: [path.join(ws.repoRoot, 'front_end', 'b', 'baz.ts')],
            litFiles: [],
          },
        ]);
      });

      it('returns no projects when target paths match nothing', async () => {
        const plan = await planProjects({
          tsconfigPaths: [ws.tsconfigA, ws.tsconfigB],
          rootDir: ws.repoRoot,
          isIgnored: () => false,
          targetPaths: [path.join(ws.repoRoot, 'front_end', 'styles.css')],
        });

        assert.strictEqual(plan.totalFiles, 0);
        assert.deepEqual(plan.projects, []);
      });
    });

    describe('non-out build directories', () => {
      let tmpRoot: string;
      let repoRoot: string;
      let genDir: string;

      beforeEach(() => {
        tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'devtools-type-aware-lint-gendir-'));
        repoRoot = path.join(tmpRoot, 'repo');
        genDir = path.join(repoRoot, 'out_debug', 'gen');
      });

      afterEach(() => {
        fs.rmSync(tmpRoot, {recursive: true, force: true});
      });

      it('skips generated files via inferred GN rootDirs', async () => {
        const modGenDir = path.join(genDir, 'front_end', 'mod');
        fs.mkdirSync(modGenDir, {recursive: true});
        const gnTsconfig = path.join(modGenDir, 'mod-tsconfig.json');
        fs.writeFileSync(
            gnTsconfig,
            JSON.stringify({
              compilerOptions: {
                rootDirs: ['../../../..', '../..'],
              },
              files: [
                '../../../../front_end/mod/app.ts',
                '../generated/protocol.d.ts',
                './generated_helper.ts',
              ],
            }),
        );

        // Even with isIgnored returning false (as happens for non-out/ build dir names),
        // generated files must be excluded via inferred GN rootDirs.
        const plan = await planProjects({
          tsconfigPaths: [gnTsconfig],
          rootDir: repoRoot,
          isIgnored: () => false,
        });

        assert.strictEqual(plan.totalFiles, 1);
        assert.deepEqual(plan.projects, [
          {
            tsconfigPath: gnTsconfig,
            files: [path.join(repoRoot, 'front_end', 'mod', 'app.ts')],
            litFiles: [],
          },
        ]);
      });

      it('skips generated files via explicit genDir without rootDirs', async () => {
        const modGenDir = path.join(genDir, 'front_end', 'mod');
        fs.mkdirSync(modGenDir, {recursive: true});
        const noRootDirsTsconfig = path.join(modGenDir, 'plain-tsconfig.json');
        fs.writeFileSync(
            noRootDirsTsconfig,
            JSON.stringify({
              files: [
                '../../../../front_end/mod/app.ts',
                '../generated/protocol.d.ts',
              ],
            }),
        );

        const plan = await planProjects({
          tsconfigPaths: [noRootDirsTsconfig],
          rootDir: repoRoot,
          genDir,
          isIgnored: () => false,
        });

        assert.strictEqual(plan.totalFiles, 1);
        assert.deepEqual(plan.projects, [
          {
            tsconfigPath: noRootDirsTsconfig,
            files: [path.join(repoRoot, 'front_end', 'mod', 'app.ts')],
            litFiles: [],
          },
        ]);
      });

      it('keeps front_end source files for hand-written tsconfigs without rootDir in rootDirs', async () => {
        fs.mkdirSync(path.join(repoRoot, 'scripts'), {recursive: true});
        // Hand-written tsconfigs extending tsconfig.base.json list front_end/ in rootDirs
        // without listing repoRoot; verify front_end/ source files are NOT mistakenly excluded.
        const handwrittenTsconfig = path.join(repoRoot, 'scripts', 'tsconfig.json');
        fs.writeFileSync(
            handwrittenTsconfig,
            JSON.stringify({
              compilerOptions: {
                rootDirs: ['../front_end', '../out/Default/gen/front_end'],
              },
              files: ['../front_end/mod/app.ts'],
            }),
        );

        const plan = await planProjects({
          tsconfigPaths: [handwrittenTsconfig],
          rootDir: repoRoot,
          genDir,
          isIgnored: () => false,
        });

        assert.strictEqual(plan.totalFiles, 1);
        assert.deepEqual(plan.projects, [
          {
            tsconfigPath: handwrittenTsconfig,
            files: [path.join(repoRoot, 'front_end', 'mod', 'app.ts')],
            litFiles: [],
          },
        ]);
      });
    });

    describe('lit-analyzer selection', () => {
      it('identifies eligible front_end source files and excludes tests, docs, d.ts, and excluded folders', () => {
        const root = path.resolve('/repo');
        assert.isTrue(isLitAnalyzerFile(path.join(root, 'front_end', 'panels', 'changes', 'View.ts'), root));
        assert.isTrue(isLitAnalyzerFile(path.join(root, 'front_end', 'ui', 'kit', 'Icon.ts'), root));
        assert.isFalse(isLitAnalyzerFile(path.join(root, 'front_end', 'panels', 'changes', 'View.test.ts'), root));
        assert.isFalse(isLitAnalyzerFile(path.join(root, 'front_end', 'panels', 'changes', 'View.test.api.ts'), root));
        assert.isFalse(isLitAnalyzerFile(path.join(root, 'front_end', 'panels', 'changes', 'View.docs.ts'), root));
        assert.isFalse(isLitAnalyzerFile(path.join(root, 'front_end', 'panels', 'changes', 'types.d.ts'), root));
        assert.isFalse(isLitAnalyzerFile(path.join(root, 'front_end', 'core', 'common', 'Color.ts'), root));
        assert.isFalse(isLitAnalyzerFile(path.join(root, 'front_end', 'models', 'trace', 'Trace.ts'), root));
        assert.isFalse(isLitAnalyzerFile(path.join(root, 'front_end', 'testing', 'Helpers.ts'), root));
        assert.isFalse(isLitAnalyzerFile(path.join(root, 'test', 'e2e', 'foo.ts'), root));
      });

      it('detects direct Lit references in standalone and Chromium-nested gen directories', () => {
        const genDir = path.resolve('/chromium/out/Default/gen/third_party/devtools-frontend/src');
        const panelTsconfig = path.join(genDir, 'front_end', 'panels', 'foo', 'foo-tsconfig.json');

        assert.isTrue(referencesLit(
            {references: [{path: '../../ui/lit/bundle-tsconfig.ref.json'}]},
            panelTsconfig,
            [genDir],
            ));
        assert.isTrue(referencesLit(
            {references: [{path: '../../third_party/lit/bundle-tsconfig.ref.json'}]},
            panelTsconfig,
            [genDir],
            ));
        assert.isFalse(referencesLit(
            {references: [{path: '../../core/common/common-tsconfig.ref.json'}]},
            panelTsconfig,
            [genDir],
            ));
        assert.isFalse(referencesLit({}, panelTsconfig, [genDir]));
      });

      it('populates litFiles only for Lit-referencing projects and eligible files', async () => {
        const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'devtools-type-aware-lint-litplan-'));
        try {
          const repoRoot = path.join(tmpRoot, 'repo');
          const genDir = path.join(repoRoot, 'out', 'Default', 'gen');
          const panelGenDir = path.join(genDir, 'front_end', 'panels', 'demo');
          fs.mkdirSync(panelGenDir, {recursive: true});

          const litTsconfig = path.join(panelGenDir, 'demo-tsconfig.json');
          fs.writeFileSync(
              litTsconfig,
              JSON.stringify({
                references: [{path: '../../ui/lit/bundle-tsconfig.ref.json'}],
                files: [
                  '../../../../../../front_end/panels/demo/DemoView.ts',
                  '../../../../../../front_end/panels/demo/DemoView.test.ts',
                  '../../../../../../front_end/core/common/Color.ts',
                ],
              }),
          );
          const nonLitTsconfig = path.join(panelGenDir, 'plain-tsconfig.json');
          fs.writeFileSync(
              nonLitTsconfig,
              JSON.stringify({
                references: [{path: '../../core/common/common-tsconfig.ref.json'}],
                files: ['../../../../../../front_end/panels/demo/PlainHelper.ts'],
              }),
          );

          const plan = await planProjects({
            tsconfigPaths: [litTsconfig, nonLitTsconfig],
            rootDir: repoRoot,
            genDir,
            isIgnored: () => false,
          });

          assert.strictEqual(plan.totalFiles, 4);
          assert.strictEqual(plan.totalLitFiles, 1);
          assert.deepEqual(plan.projects[0].litFiles, [
            path.join(repoRoot, 'front_end', 'panels', 'demo', 'DemoView.ts'),
          ]);
          assert.deepEqual(plan.projects[1].litFiles, []);
        } finally {
          fs.rmSync(tmpRoot, {recursive: true, force: true});
        }
      });
    });
  });

  describe('loadLitAnalyzerRules', () => {
    let tmpRoot: string;
    let cfgPath: string;

    beforeEach(() => {
      tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'devtools-type-aware-lint-litcfg-'));
      fs.mkdirSync(path.join(tmpRoot, 'front_end'), {recursive: true});
      cfgPath = path.join(tmpRoot, 'front_end', 'tsconfig.json');
    });

    afterEach(() => {
      fs.rmSync(tmpRoot, {recursive: true, force: true});
    });

    it('loads ts-lit-plugin rules from front_end/tsconfig.json', () => {
      fs.writeFileSync(
          cfgPath,
          JSON.stringify({
            compilerOptions: {
              plugins: [{name: 'ts-lit-plugin', rules: {'no-unknown-tag-name': 'error'}}],
            },
          }),
      );
      assert.deepEqual(loadLitAnalyzerRules(tmpRoot), {'no-unknown-tag-name': 'error'});
    });

    it('throws when ts-lit-plugin is missing from front_end/tsconfig.json', () => {
      fs.writeFileSync(cfgPath, JSON.stringify({compilerOptions: {plugins: []}}));
      assert.throws(() => loadLitAnalyzerRules(tmpRoot), /ts-lit-plugin/);
    });
  });

  describe('mergeLintResults', () => {
    it('merges ESLint and lit-analyzer messages for the same file in position order', () => {
      const merged = mergeLintResults(
          [
            {
              filePath: '/repo/front_end/a.ts',
              messages: [{ruleId: '@test/rule', severity: 2, message: 'eslint msg', line: 10, column: 1}],
              errorCount: 1,
              warningCount: 0,
              usedDeprecatedRules: [],
            },
          ],
          [
            {
              filePath: '/repo/front_end/a.ts',
              messages:
                  [{ruleId: 'lit-analyzer/no-unknown-tag-name', severity: 2, message: 'lit msg', line: 3, column: 5}],
              errorCount: 1,
              warningCount: 0,
              usedDeprecatedRules: [],
            },
            {
              filePath: '/repo/front_end/b.ts',
              messages:
                  [{ruleId: 'lit-analyzer/no-unclosed-tag', severity: 1, message: 'warn msg', line: 2, column: 1}],
              errorCount: 0,
              warningCount: 1,
              usedDeprecatedRules: [],
            },
          ],
      );

      assert.lengthOf(merged, 2);
      assert.strictEqual(merged[0].errorCount, 2);
      assert.deepEqual(merged[0].messages.map(m => m.line), [3, 10]);
      assert.strictEqual(merged[1].filePath, '/repo/front_end/b.ts');
      assert.strictEqual(merged[1].warningCount, 1);
    });

    it('sorts file-level ESLint messages without line or column before positioned messages', () => {
      const merged = mergeLintResults(
          [
            {
              filePath: '/repo/front_end/a.ts',
              messages: [
                {ruleId: '@test/rule', severity: 2, message: 'positioned msg', line: 5, column: 2},
                {ruleId: null, severity: 2, message: 'file-level msg'},
              ],
              errorCount: 2,
              warningCount: 0,
              usedDeprecatedRules: [],
            },
          ],
          [
            {
              filePath: '/repo/front_end/a.ts',
              messages:
                  [{ruleId: 'lit-analyzer/no-unknown-tag-name', severity: 2, message: 'lit msg', line: 2, column: 1}],
              errorCount: 1,
              warningCount: 0,
              usedDeprecatedRules: [],
            },
          ],
      );

      assert.deepEqual(
          merged[0].messages.map(m => m.message),
          ['file-level msg', 'lit msg', 'positioned msg'],
      );
    });
  });

  describe('writeIsolatedScriptTestOutput', () => {
    it('writes minimal JSON Test Results Format v3 summary and creates parent dirs', () => {
      const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'devtools-type-aware-lint-iso-'));
      try {
        const outPath = path.join(tmpRoot, 'nested', 'output.json');
        writeIsolatedScriptTestOutput(outPath, {numFailures: 2, interrupted: true});

        const parsed = JSON.parse(fs.readFileSync(outPath, 'utf-8'));
        assert.strictEqual(parsed.version, 3);
        assert.isTrue(parsed.interrupted);
        assert.strictEqual(parsed.path_delimiter, '/');
        assert.isNumber(parsed.seconds_since_epoch);
        assert.deepEqual(parsed.num_failures_by_type, {FAIL: 2});
        assert.deepEqual(parsed.tests, {});
      } finally {
        fs.rmSync(tmpRoot, {recursive: true, force: true});
      }
    });
  });

  describe('suppressFixableCounts', () => {
    it('zeroes fixable counts while preserving errors and warnings', () => {
      const results = [
        {
          filePath: '/a.ts',
          messages: [{ruleId: '@typescript-eslint/return-await', severity: 2, message: 'err'}],
          errorCount: 1,
          warningCount: 0,
          fixableErrorCount: 1,
          fixableWarningCount: 2,
        },
      ];

      const cleaned = suppressFixableCounts(results);

      assert.strictEqual(cleaned[0].errorCount, 1);
      assert.strictEqual(cleaned[0].fixableErrorCount, 0);
      assert.strictEqual(cleaned[0].fixableWarningCount, 0);
      assert.lengthOf(cleaned[0].messages, 1);
    });
  });

  describe('loadTsconfigPaths', () => {
    it('resolves tsconfig entries relative to the manifest file directory', () => {
      const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'devtools-type-aware-lint-manifest-'));
      try {
        const manifestDir = path.join(tmpRoot, 'gen', 'test', 'lint');
        fs.mkdirSync(manifestDir, {recursive: true});
        const manifestPath = path.join(manifestDir, 'tsconfigs.json');
        fs.writeFileSync(
            manifestPath,
            JSON.stringify(['../../front_end/a/a-tsconfig.json', '../../front_end/b/b-tsconfig.json']),
        );

        assert.deepEqual(loadTsconfigPaths(manifestPath), [
          path.join(tmpRoot, 'gen', 'front_end', 'a', 'a-tsconfig.json'),
          path.join(tmpRoot, 'gen', 'front_end', 'b', 'b-tsconfig.json'),
        ]);
      } finally {
        fs.rmSync(tmpRoot, {recursive: true, force: true});
      }
    });
  });

  describe('runTypeAwareLint', function() {
    this.timeout(15_000);

    function createLintWorkspace() {
      const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'devtools-type-aware-lint-e2e-'));
      const repoRoot = path.join(tmpRoot, 'repo');
      const genDir = path.join(repoRoot, 'out', 'Default', 'gen');
      fs.mkdirSync(path.join(repoRoot, 'src', 'a'), {recursive: true});
      fs.mkdirSync(path.join(repoRoot, 'src', 'b'), {recursive: true});
      fs.mkdirSync(path.join(genDir, 'a'), {recursive: true});
      fs.mkdirSync(path.join(genDir, 'b'), {recursive: true});
      fs.mkdirSync(path.join(genDir, 'lint'), {recursive: true});

      const parserUrl = import.meta.resolve('@typescript-eslint/parser');
      fs.writeFileSync(
          path.join(repoRoot, 'eslint.config.mjs'),
          [
            `import tsParser from ${JSON.stringify(parserUrl)};`,
            'const testPlugin = {',
            '  rules: {',
            '    "no-number-var": {',
            '      meta: {type: "problem", fixable: "code", docs: {requiresTypeChecking: true}, schema: []},',
            '      create(context) {',
            '        const services = context.sourceCode.parserServices;',
            '        const checker = services.program.getTypeChecker();',
            '        return {',
            '          VariableDeclarator(node) {',
            '            const tsNode = services.esTreeNodeToTSNodeMap.get(node.id);',
            '            const type = checker.getTypeAtLocation(tsNode);',
            '            if (checker.typeToString(type) === "number") {',
            '              context.report({',
            '                node: node.id,',
            '                message: "number variable disallowed",',
            '                fix: fixer => fixer.replaceText(node.id, "fixed"),',
            '              });',
            '            }',
            '          },',
            '        };',
            '      },',
            '    },',
            '    "tier-a-always-fail": {',
            '      meta: {type: "problem", docs: {requiresTypeChecking: false}, schema: []},',
            '      create(context) {',
            '        return {',
            '          Program(node) {',
            '            context.report({node, message: "tier A rule must be filtered out"});',
            '          },',
            '        };',
            '      },',
            '    },',
            '  },',
            '};',
            'export default [',
            '  {',
            '    files: ["**/*.ts"],',
            '    plugins: {"@test": testPlugin},',
            '    languageOptions: {parser: tsParser},',
            '    rules: {"@test/no-number-var": "error", "@test/tier-a-always-fail": "error"},',
            '  },',
            '];',
          ].join('\n'),
      );

      fs.writeFileSync(path.join(repoRoot, 'src', 'a', 'clean.ts'), 'export const ok: string = "hello";\n');
      fs.writeFileSync(path.join(repoRoot, 'src', 'a', 'bad_a.ts'), 'export const badA: number = 1;\n');
      fs.writeFileSync(path.join(repoRoot, 'src', 'b', 'bad_b.ts'), 'export const badB: number = 2;\n');

      const tsconfigA = path.join(genDir, 'a', 'a-tsconfig.json');
      const tsconfigB = path.join(genDir, 'b', 'b-tsconfig.json');
      fs.writeFileSync(
          tsconfigA,
          JSON.stringify({
            compilerOptions: {noLib: true, target: 'ES2023', module: 'esnext'},
            files: ['../../../../src/a/clean.ts', '../../../../src/a/bad_a.ts'],
          }),
      );
      fs.writeFileSync(
          tsconfigB,
          JSON.stringify({
            compilerOptions: {noLib: true, target: 'ES2023', module: 'esnext'},
            files: ['../../../../src/b/bad_b.ts'],
          }),
      );

      const manifestPath = path.join(genDir, 'lint', 'tsconfigs.json');
      fs.writeFileSync(manifestPath, JSON.stringify(['../b/b-tsconfig.json', '../a/a-tsconfig.json']));

      return {
        repoRoot,
        genDir,
        tsconfigA,
        tsconfigB,
        manifestPath,
        cleanup: () => fs.rmSync(tmpRoot, {recursive: true, force: true}),
      };
    }

    it('runs only type-aware rules across workers, sorts findings, and suppresses --fix hints', async () => {
      const ws = createLintWorkspace();
      try {
        const result = await runTypeAwareLint([], {
          tsconfigs: ws.manifestPath,
          jobs: 2,
          rootDir: ws.repoRoot,
        });

        assert.isFalse(result.status);
        assert.strictEqual(result.totalFiles, 3);
        assert.strictEqual(result.projectCount, 2);
        assert.include(result.output, 'number variable disallowed');
        assert.notInclude(result.output, 'tier A rule must be filtered out');
        assert.notInclude(result.output, '--fix');
        assert.isBelow(result.output.indexOf('bad_a.ts'), result.output.indexOf('bad_b.ts'));
      } finally {
        ws.cleanup();
      }
    });

    it('succeeds when targeted files have no type-aware findings', async () => {
      const ws = createLintWorkspace();
      try {
        const result = await runTypeAwareLint([path.join(ws.repoRoot, 'src', 'a', 'clean.ts')], {
          tsconfigs: ws.manifestPath,
          jobs: 1,
          rootDir: ws.repoRoot,
        });

        assert.isTrue(result.status);
        assert.strictEqual(result.totalFiles, 1);
        assert.strictEqual(result.projectCount, 1);
      } finally {
        ws.cleanup();
      }
    });

    it('reports project errors when a tsconfig fails to parse', async () => {
      const ws = createLintWorkspace();
      try {
        const brokenTsconfig = path.join(ws.genDir, 'b', 'broken-tsconfig.json');
        fs.writeFileSync(
            brokenTsconfig,
            JSON.stringify({
              compilerOptions: {strict: 'not-a-boolean'},
              files: ['../../../../src/b/bad_b.ts'],
            }),
        );

        const result = await runTypeAwareLint([], {
          tsconfigs: [brokenTsconfig],
          jobs: 1,
          rootDir: ws.repoRoot,
        });

        assert.isFalse(result.status);
        assert.include(result.output, 'Failed to lint');
        assert.include(result.output, brokenTsconfig);
      } finally {
        ws.cleanup();
      }
    });

    it('fails loudly when a root file in parsed.fileNames is missing on disk', async () => {
      const ws = createLintWorkspace();
      try {
        const missingTsconfig = path.join(ws.genDir, 'b', 'missing-root-tsconfig.json');
        fs.writeFileSync(
            missingTsconfig,
            JSON.stringify({
              compilerOptions: {noLib: true, target: 'ES2023', module: 'esnext'},
              files: ['../../../../src/b/bad_b.ts', '../generated/missing.d.ts'],
            }),
        );

        const result = await runTypeAwareLint([], {
          tsconfigs: [missingTsconfig],
          genDir: ws.genDir,
          jobs: 1,
          rootDir: ws.repoRoot,
        });

        assert.isFalse(result.status);
        assert.include(result.output, 'Missing file(s)');
        assert.include(result.output, 'missing.d.ts');
      } finally {
        ws.cleanup();
      }
    });

    it('fails loudly when a referenced project .d.ts output has not been built', async () => {
      const ws = createLintWorkspace();
      try {
        fs.mkdirSync(path.join(ws.repoRoot, 'src', 'base'), {recursive: true});
        fs.mkdirSync(path.join(ws.genDir, 'base'), {recursive: true});
        fs.writeFileSync(path.join(ws.repoRoot, 'src', 'base', 'util.ts'),
                         'export function count(): number { return 1; }\n');
        // Reference tsconfig exists (as written by gn gen), but gen/base/util.d.ts was never built.
        fs.writeFileSync(
            path.join(ws.genDir, 'base', 'base-tsconfig.ref.json'),
            JSON.stringify({
              compilerOptions: {
                composite: true,
                declaration: true,
                emitDeclarationOnly: true,
                rootDir: '../../../../src/base',
                outDir: '.',
                declarationDir: '.',
              },
              files: ['../../../../src/base/util.ts'],
            }),
        );
        const consumerTs = path.join(ws.repoRoot, 'src', 'b', 'consumer.ts');
        fs.writeFileSync(consumerTs, `import {count} from '../base/util.js';\nexport const n = count();\n`);
        const consumerTsconfig = path.join(ws.genDir, 'b', 'consumer-tsconfig.json');
        fs.writeFileSync(
            consumerTsconfig,
            JSON.stringify({
              compilerOptions: {
                noLib: true,
                target: 'ES2023',
                module: 'esnext',
                moduleResolution: 'bundler',
                disableSourceOfProjectReferenceRedirect: true,
                rootDirs: ['../../../..', '..'],
              },
              files: ['../../../../src/b/consumer.ts'],
              references: [{path: '../base/base-tsconfig.ref.json'}],
            }),
        );

        const result = await runTypeAwareLint([], {
          tsconfigs: [consumerTsconfig],
          genDir: ws.genDir,
          jobs: 1,
          rootDir: ws.repoRoot,
        });

        assert.isFalse(result.status);
        assert.include(result.output, 'Missing build output(s)');
        assert.include(result.output, 'util.d.ts');
      } finally {
        ws.cleanup();
      }
    });

    it('does not cache a mid-tier reference when its transitive dependency .d.ts is missing', async () => {
      const ws = createLintWorkspace();
      try {
        fs.mkdirSync(path.join(ws.repoRoot, 'src', 'base'), {recursive: true});
        fs.mkdirSync(path.join(ws.genDir, 'base'), {recursive: true});
        fs.writeFileSync(
            path.join(ws.repoRoot, 'src', 'base', 'util.ts'),
            'export function label(): string { return "ok"; }\n',
        );
        // base-tsconfig.ref.json exists, but gen/base/util.d.ts was never built.
        fs.writeFileSync(
            path.join(ws.genDir, 'base', 'base-tsconfig.ref.json'),
            JSON.stringify({
              compilerOptions: {
                composite: true,
                declaration: true,
                emitDeclarationOnly: true,
                rootDir: '../../../../src/base',
                outDir: '.',
                declarationDir: '.',
              },
              files: ['../../../../src/base/util.ts'],
            }),
        );

        // mid has its own mid.d.ts present on disk, referencing unbuilt base.
        fs.mkdirSync(path.join(ws.repoRoot, 'src', 'mid'), {recursive: true});
        fs.mkdirSync(path.join(ws.genDir, 'mid'), {recursive: true});
        fs.writeFileSync(
            path.join(ws.repoRoot, 'src', 'mid', 'mid.ts'),
            'export {label} from "../base/util.js";\n',
        );
        fs.writeFileSync(
            path.join(ws.genDir, 'mid', 'mid.d.ts'),
            'export {label} from "../base/util.js";\n',
        );
        fs.writeFileSync(
            path.join(ws.genDir, 'mid', 'mid-tsconfig.ref.json'),
            JSON.stringify({
              compilerOptions: {
                composite: true,
                declaration: true,
                emitDeclarationOnly: true,
                rootDir: '../../../../src/mid',
                outDir: '.',
                declarationDir: '.',
              },
              files: ['../../../../src/mid/mid.ts'],
              references: [{path: '../base/base-tsconfig.ref.json'}],
            }),
        );

        const consumer1Ts = path.join(ws.repoRoot, 'src', 'a', 'consumer1.ts');
        const consumer2Ts = path.join(ws.repoRoot, 'src', 'b', 'consumer2.ts');
        fs.writeFileSync(consumer1Ts, 'import {label} from "../mid/mid.js";\nexport const s1 = label();\n');
        fs.writeFileSync(consumer2Ts, 'import {label} from "../mid/mid.js";\nexport const s2 = label();\n');

        const commonOptions = {
          noLib: true,
          target: 'ES2023',
          module: 'esnext',
          moduleResolution: 'bundler',
          disableSourceOfProjectReferenceRedirect: true,
          rootDirs: ['../../../..', '..'],
        };
        const consumer1Tsconfig = path.join(ws.genDir, 'a', 'consumer1-tsconfig.json');
        const consumer2Tsconfig = path.join(ws.genDir, 'b', 'consumer2-tsconfig.json');
        fs.writeFileSync(
            consumer1Tsconfig,
            JSON.stringify({
              compilerOptions: commonOptions,
              files: ['../../../../src/a/consumer1.ts'],
              references: [{path: '../mid/mid-tsconfig.ref.json'}],
            }),
        );
        fs.writeFileSync(
            consumer2Tsconfig,
            JSON.stringify({
              compilerOptions: commonOptions,
              files: ['../../../../src/b/consumer2.ts'],
              references: [{path: '../mid/mid-tsconfig.ref.json'}],
            }),
        );

        const result = await runTypeAwareLint([], {
          tsconfigs: [consumer1Tsconfig, consumer2Tsconfig],
          genDir: ws.genDir,
          jobs: 1,
          rootDir: ws.repoRoot,
        });

        assert.isFalse(result.status);
        assert.strictEqual(result.failureCount, 2);
        assert.include(result.output, consumer1Tsconfig);
        assert.include(result.output, consumer2Tsconfig);
        assert.include(result.output, 'util.d.ts');
      } finally {
        ws.cleanup();
      }
    });

    it('reuses a single worker across multiple projects sharing referenced .d.ts files', async () => {
      const ws = createLintWorkspace();
      try {
        fs.mkdirSync(path.join(ws.repoRoot, 'src', 'shared'), {recursive: true});
        fs.mkdirSync(path.join(ws.genDir, 'shared'), {recursive: true});
        fs.writeFileSync(
            path.join(ws.repoRoot, 'src', 'shared', 'shared.ts'),
            'export function getCount(): number { return 1; }\nexport function getLabel(): string { return "ok"; }\n',
        );
        const sharedDtsPath = path.join(ws.genDir, 'shared', 'shared.d.ts');
        fs.writeFileSync(
            sharedDtsPath,
            'export declare function getCount(): number;\nexport declare function getLabel(): string;\n',
        );
        const sharedRefPath = path.join(ws.genDir, 'shared', 'shared-tsconfig.ref.json');
        fs.writeFileSync(
            sharedRefPath,
            JSON.stringify({
              compilerOptions: {
                composite: true,
                declaration: true,
                emitDeclarationOnly: true,
                rootDir: '../../../../src/shared',
                outDir: '.',
                declarationDir: '.',
              },
              files: ['../../../../src/shared/shared.ts'],
            }),
        );

        const consumerA = path.join(ws.repoRoot, 'src', 'a', 'consumer_a.ts');
        const consumerB = path.join(ws.repoRoot, 'src', 'b', 'consumer_b.ts');
        fs.writeFileSync(
            consumerA,
            `import {getCount, getLabel} from '../shared/shared.js';\nexport const aNum = getCount();\nexport const aStr = getLabel();\n`,
        );
        fs.writeFileSync(
            consumerB,
            `import {getCount, getLabel} from '../shared/shared.js';\nexport const bNum = getCount();\nexport const bStr = getLabel();\n`,
        );

        const tsconfigRefA = path.join(ws.genDir, 'a', 'ref-a-tsconfig.json');
        const tsconfigRefB = path.join(ws.genDir, 'b', 'ref-b-tsconfig.json');
        const commonOptions = {
          noLib: true,
          target: 'ES2023',
          module: 'esnext',
          moduleResolution: 'bundler',
          disableSourceOfProjectReferenceRedirect: true,
          rootDirs: ['../../../..', '..'],
        };
        fs.writeFileSync(
            tsconfigRefA,
            JSON.stringify({
              compilerOptions: commonOptions,
              files: ['../../../../src/a/consumer_a.ts'],
              references: [{path: '../shared/shared-tsconfig.ref.json'}],
            }),
        );
        fs.writeFileSync(
            tsconfigRefB,
            JSON.stringify({
              compilerOptions: commonOptions,
              files: ['../../../../src/b/consumer_b.ts'],
              references: [{path: '../shared/shared-tsconfig.ref.json'}],
            }),
        );

        // Verify cache hits directly via the worker's program loader.
        const loader = createProgramLoader();
        const programA = loader.createProgramForTsconfig(tsconfigRefA);
        const programB = loader.createProgramForTsconfig(tsconfigRefB);
        assert.isDefined(programA.getSourceFile(sharedDtsPath));
        assert.strictEqual(programA.getSourceFile(sharedDtsPath), programB.getSourceFile(sharedDtsPath));
        assert.isAtLeast(loader.stats.dtsCacheHits, 1);
        assert.isAtLeast(loader.stats.parsedConfigCacheHits, 1);
        assert.isTrue(loader.validatedRefs.has(path.resolve(sharedRefPath)));

        // Verify end-to-end single-worker reuse across both projects (jobs: 1 < 2 projects).
        const result = await runTypeAwareLint([], {
          tsconfigs: [tsconfigRefB, tsconfigRefA],
          genDir: ws.genDir,
          jobs: 1,
          rootDir: ws.repoRoot,
        });

        assert.isFalse(result.status);
        assert.strictEqual(result.totalFiles, 2);
        assert.strictEqual(result.projectCount, 2);
        assert.strictEqual(result.failureCount, 2);
        assert.include(result.output, 'consumer_a.ts');
        assert.include(result.output, 'consumer_b.ts');
        assert.isBelow(result.output.indexOf('consumer_a.ts'), result.output.indexOf('consumer_b.ts'));
      } finally {
        ws.cleanup();
      }
    });

    it('CLI writes v3 isolated-script-test-output JSON when linting positional files after --', () => {
      const ws = createLintWorkspace();
      try {
        const cliScript = path.resolve(import.meta.dirname, '..', 'run_type_aware_lint.mjs');
        const passOut = path.join(ws.genDir, 'out-pass.json');
        const cleanFile = path.join(ws.repoRoot, 'src', 'a', 'clean.ts');

        // Pass --isolated-script-test-output and positional file after --.
        // Because ws.manifestPath's files are outside devtoolsRootPath(), an empty
        // file list would exit 1 ("No TypeScript projects found to lint"); exiting 0
        // verifies that the file after -- was parsed into targetPaths.
        execFileSync(
            process.execPath,
            [
              cliScript,
              '--tsconfigs',
              ws.manifestPath,
              '--gen-dir',
              ws.genDir,
              '--isolated-script-test-output',
              passOut,
              '--',
              cleanFile,
            ],
            {encoding: 'utf-8'},
        );
        const passJson = JSON.parse(fs.readFileSync(passOut, 'utf-8'));
        assert.strictEqual(passJson.version, 3);
        assert.isFalse(passJson.interrupted);
        assert.deepEqual(passJson.num_failures_by_type, {FAIL: 0});
      } finally {
        ws.cleanup();
      }
    });

    it('CLI reports an interrupted v3 isolated-script-test-output failure when the manifest is missing', () => {
      const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'devtools-type-aware-lint-cli-err-'));
      try {
        const cliScript = path.resolve(import.meta.dirname, '..', 'run_type_aware_lint.mjs');
        const errOut = path.join(tmpRoot, 'out-err.json');
        let exitCode = 0;
        try {
          execFileSync(
              process.execPath,
              [
                cliScript,
                '--tsconfigs',
                path.join(tmpRoot, 'does-not-exist.json'),
                '--isolated-script-test-output',
                errOut,
              ],
              {encoding: 'utf-8', stdio: 'pipe'},
          );
        } catch (err) {
          exitCode = (err as {status?: number}).status ?? 1;
        }
        assert.strictEqual(exitCode, 1);
        const errJson = JSON.parse(fs.readFileSync(errOut, 'utf-8'));
        assert.strictEqual(errJson.version, 3);
        assert.isTrue(errJson.interrupted);
        assert.deepEqual(errJson.num_failures_by_type, {FAIL: 1});
      } finally {
        fs.rmSync(tmpRoot, {recursive: true, force: true});
      }
    });

    it('fails with diagnostic context if a worker exits prematurely with code 0', async () => {
      const ws = createLintWorkspace();
      try {
        const parserUrl = import.meta.resolve('@typescript-eslint/parser');
        fs.writeFileSync(
            path.join(ws.repoRoot, 'eslint.config.mjs'),
            [
              `import tsParser from ${JSON.stringify(parserUrl)};`,
              'export default [',
              '  {',
              '    files: ["**/*.ts"],',
              '    plugins: {',
              '      "@test": {',
              '        rules: {',
              '          "exit-early": {',
              '            meta: {type: "problem", docs: {requiresTypeChecking: true}, schema: []},',
              '            create() {',
              '              return {Program() { process.exit(0); }};',
              '            },',
              '          },',
              '        },',
              '      },',
              '    },',
              '    languageOptions: {parser: tsParser},',
              '    rules: {"@test/exit-early": "error"},',
              '  },',
              '];',
            ].join('\n'),
        );

        const result = await runTypeAwareLint([], {
          tsconfigs: ws.manifestPath,
          jobs: 1,
          rootDir: ws.repoRoot,
        });

        assert.isFalse(result.status);
        assert.include(result.output, 'Worker exited unexpectedly with code 0 while linting');
        assert.include(result.output, 'unfinished');
      } finally {
        ws.cleanup();
      }
    });

    describe('lit-analyzer integration', () => {
      let ws: ReturnType<typeof createLintWorkspace>;
      let feRoot: string;
      let alphaTsconfig: string;
      let betaTsconfig: string;

      beforeEach(() => {
        ws = createLintWorkspace();
        feRoot = path.join(ws.repoRoot, 'front_end');
        fs.mkdirSync(path.join(feRoot, 'ui', 'lit'), {recursive: true});
        fs.mkdirSync(path.join(feRoot, 'ui', 'widgets'), {recursive: true});
        fs.mkdirSync(path.join(feRoot, 'panels', 'alpha'), {recursive: true});
        fs.mkdirSync(path.join(feRoot, 'panels', 'beta'), {recursive: true});

        fs.mkdirSync(path.join(ws.genDir, 'front_end', 'ui', 'lit'), {recursive: true});
        fs.mkdirSync(path.join(ws.genDir, 'front_end', 'ui', 'widgets'), {recursive: true});
        fs.mkdirSync(path.join(ws.genDir, 'front_end', 'panels', 'alpha'), {recursive: true});
        fs.mkdirSync(path.join(ws.genDir, 'front_end', 'panels', 'beta'), {recursive: true});

        fs.writeFileSync(
            path.join(feRoot, 'tsconfig.json'),
            JSON.stringify({
              compilerOptions: {
                plugins: [
                  {
                    name: 'ts-lit-plugin',
                    rules: {
                      'no-missing-import': 'error',
                      'no-unknown-tag-name': 'error',
                      'no-unclosed-tag': 'error',
                      'no-incompatible-type-binding': 'error',
                    },
                  },
                ],
              },
            }),
        );

        // Minimal Lit helper library referenced as front_end/ui/lit.
        fs.writeFileSync(
            path.join(feRoot, 'ui', 'lit', 'lit.ts'),
            'export function html(_s: TemplateStringsArray, ..._v: unknown[]): unknown { return null; }\n',
        );
        fs.writeFileSync(
            path.join(ws.genDir, 'front_end', 'ui', 'lit', 'lit.d.ts'),
            'export declare function html(s: TemplateStringsArray, ...v: unknown[]): unknown;\n',
        );
        fs.writeFileSync(
            path.join(ws.genDir, 'front_end', 'ui', 'lit', 'bundle-tsconfig.ref.json'),
            JSON.stringify({
              compilerOptions: {
                composite: true,
                declaration: true,
                emitDeclarationOnly: true,
                rootDir: '../../../../../../front_end/ui/lit',
                outDir: '.',
                declarationDir: '.',
              },
              files: ['../../../../../../front_end/ui/lit/lit.ts'],
            }),
        );

        // Cross-library custom element .d.ts with a branded nominal property type.
        fs.writeFileSync(
            path.join(feRoot, 'ui', 'widgets', 'Widget.ts'),
            'declare const brand: unique symbol;\n' +
                'export type BrandedUrl = string & {[brand]: true};\n' +
                'export interface WidgetData { url: BrandedUrl; count: number; }\n' +
                'export class DemoWidget extends HTMLElement { data?: WidgetData; }\n' +
                'export class UnusedWidget extends HTMLElement { label?: string; }\n' +
                'declare global { interface HTMLElementTagNameMap {\n' +
                '  \'devtools-demo-widget\': DemoWidget;\n' +
                '  \'devtools-unused-widget\': UnusedWidget;\n' +
                '} }\n',
        );
        fs.writeFileSync(
            path.join(ws.genDir, 'front_end', 'ui', 'widgets', 'Widget.d.ts'),
            'declare const brand: unique symbol;\n' +
                'export type BrandedUrl = string & {[brand]: true};\n' +
                'export interface WidgetData { url: BrandedUrl; count: number; }\n' +
                'export declare class DemoWidget extends HTMLElement { data?: WidgetData; }\n' +
                'export declare class UnusedWidget extends HTMLElement { label?: string; }\n' +
                'declare global { interface HTMLElementTagNameMap {\n' +
                '  \'devtools-demo-widget\': DemoWidget;\n' +
                '  \'devtools-unused-widget\': UnusedWidget;\n' +
                '} }\n',
        );
        fs.writeFileSync(
            path.join(ws.genDir, 'front_end', 'ui', 'widgets', 'widgets-tsconfig.ref.json'),
            JSON.stringify({
              compilerOptions: {
                composite: true,
                declaration: true,
                emitDeclarationOnly: true,
                rootDir: '../../../../../../front_end/ui/widgets',
                outDir: '.',
                declarationDir: '.',
              },
              files: ['../../../../../../front_end/ui/widgets/Widget.ts'],
            }),
        );

        const commonOptions = {
          target: 'ES2023',
          module: 'esnext',
          moduleResolution: 'bundler',
          strict: true,
          lib: ['es2023', 'dom'],
          disableSourceOfProjectReferenceRedirect: true,
          rootDirs: ['../../../../../..', '../../..'],
        };
        alphaTsconfig = path.join(ws.genDir, 'front_end', 'panels', 'alpha', 'alpha-tsconfig.json');
        betaTsconfig = path.join(ws.genDir, 'front_end', 'panels', 'beta', 'beta-tsconfig.json');
        fs.writeFileSync(
            alphaTsconfig,
            JSON.stringify({
              compilerOptions: commonOptions,
              files: ['../../../../../../front_end/panels/alpha/AlphaView.ts'],
              references: [
                {path: '../../ui/lit/bundle-tsconfig.ref.json'},
                {path: '../../ui/widgets/widgets-tsconfig.ref.json'},
              ],
            }),
        );
        fs.writeFileSync(
            betaTsconfig,
            JSON.stringify({
              compilerOptions: commonOptions,
              files: ['../../../../../../front_end/panels/beta/BetaView.ts'],
              references: [
                {path: '../../ui/lit/bundle-tsconfig.ref.json'},
                {path: '../../ui/widgets/widgets-tsconfig.ref.json'},
              ],
            }),
        );
      });

      afterEach(() => {
        ws.cleanup();
      });

      it('isolates cross-library .d.ts nominal types across Lit projects on a single worker', async () => {
        const cleanViewCode = [
          `import {html} from '../../ui/lit/lit.js';`,
          `import '../../ui/widgets/Widget.js';`,
          `import type {WidgetData} from '../../ui/widgets/Widget.js';`,
          `export function renderClean(data: WidgetData) {`,
          `  return html\`<devtools-demo-widget .data=\${data}></devtools-demo-widget>\`;`,
          `}`,
        ].join('\n');
        fs.writeFileSync(path.join(feRoot, 'panels', 'alpha', 'AlphaView.ts'), cleanViewCode);
        fs.writeFileSync(path.join(feRoot, 'panels', 'beta', 'BetaView.ts'), cleanViewCode);

        const result = await runTypeAwareLint([], {
          tsconfigs: [alphaTsconfig, betaTsconfig],
          genDir: ws.genDir,
          jobs: 1,
          rootDir: ws.repoRoot,
        });

        assert.isTrue(result.status, `Expected clean Lit run, got:\n${result.output}`);
        assert.strictEqual(result.totalLitFiles, 2);
      });

      it('reports Lit template violations and missing imports alongside ESLint findings', async () => {
        fs.writeFileSync(
            path.join(feRoot, 'panels', 'alpha', 'AlphaView.ts'),
            [
              `import {html} from '../../ui/lit/lit.js';`,
              `import type {DemoWidget} from '../../ui/widgets/Widget.js';`,
              `export function renderMissingImport(_w?: DemoWidget) {`,
              `  return html\`<devtools-demo-widget></devtools-demo-widget>\`;`,
              `}`,
            ].join('\n'),
        );
        fs.writeFileSync(
            path.join(feRoot, 'panels', 'beta', 'BetaView.ts'),
            [
              `import {html} from '../../ui/lit/lit.js';`,
              `import '../../ui/widgets/Widget.js';`,
              `import type {UnusedWidget} from '../../ui/widgets/Widget.js';`,
              `export const badNum: number = 1;`,
              `export function renderBroken(_u?: UnusedWidget) {`,
              `  return html\``,
              `    <devtools-unknown-tag></devtools-unknown-tag>`,
              `    <div>`,
              `    <devtools-demo-widget .data=\${'wrong'}></devtools-demo-widget>`,
              `  \`;`,
              `}`,
            ].join('\n'),
        );

        const result = await runTypeAwareLint([], {
          tsconfigs: [alphaTsconfig, betaTsconfig],
          genDir: ws.genDir,
          jobs: 1,
          rootDir: ws.repoRoot,
        });

        assert.isFalse(result.status);
        assert.include(result.output, 'lit-analyzer/no-unknown-tag-name');
        assert.include(result.output, 'lit-analyzer/no-unclosed-tag');
        assert.include(result.output, 'lit-analyzer/no-incompatible-type-binding');
        assert.include(result.output, 'lit-analyzer/no-missing-import');
        assert.include(result.output, 'side-effect import');
        assert.include(result.output, 'number variable disallowed');
      });

      it('reports zero totalLitFiles and skips lit-analyzer when litAnalyzerRules is null', async () => {
        fs.writeFileSync(
            path.join(feRoot, 'panels', 'alpha', 'AlphaView.ts'),
            [
              `import {html} from '../../ui/lit/lit.js';`,
              `export function renderUnknown() {`,
              `  return html\`<devtools-unknown-tag></devtools-unknown-tag>\`;`,
              `}`,
            ].join('\n'),
        );

        const result = await runTypeAwareLint([], {
          tsconfigs: [alphaTsconfig],
          genDir: ws.genDir,
          jobs: 1,
          rootDir: ws.repoRoot,
          litAnalyzerRules: null,
        });

        assert.isTrue(result.status);
        assert.strictEqual(result.totalLitFiles, 0);
        assert.notInclude(result.output, 'with lit-analyzer');
      });
    });
  });
});
