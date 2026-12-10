// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import {execFile} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {promisify} from 'node:util';

import {diffOf, useTempWorkspaces} from './helpers.ts';

const execFileAsync = promisify(execFile);
const CLI_PATH = path.resolve(import.meta.dirname, '../../cli.ts');

describe('visual-coverage', () => {
  describe('cli', () => {
    const createWorkspace = useTempWorkspaces();

    it('reports visual-coverage warnings through the CLI with --only and --visual-coverage-diff', async () => {
      const rootDir = await createWorkspace({
        'front_end/ui/x/x.css': '.a {\n  gap: 4px;\n}\n',
        'front_end/ui/x/X.test.ts': '',
      });
      const diffPath = path.join(rootDir, 'change.diff');
      await fs.promises.writeFile(
          diffPath, diffOf('front_end/ui/x/x.css', '.a {\n  gap: 2px;\n}\n', '.a {\n  gap: 4px;\n}\n'), 'utf-8');
      const {stdout} = await execFileAsync(
          process.execPath,
          [CLI_PATH, '--root', rootDir, '--json', '--only=visual-coverage', `--visual-coverage-diff=${diffPath}`],
          {encoding: 'utf-8'});
      const parsed = JSON.parse(stdout) as {ok: boolean, findings: unknown[], warnings: Array<{code: string}>};
      assert.isTrue(parsed.ok);
      assert.isEmpty(parsed.findings);
      assert.deepEqual(parsed.warnings.map(warning => warning.code), ['visual-change-without-screenshot']);
    });

    for (const flag of ['--run-tests', '--coverage', '--mutate']) {
      it(`rejects --only together with ${flag}`, async () => {
        try {
          await execFileAsync(process.execPath, [CLI_PATH, '--only=visual-coverage', flag], {encoding: 'utf-8'});
          assert.fail('expected exit code 2');
        } catch (error) {
          const {code, stderr} = error as {code: number, stderr: string};
          assert.strictEqual(code, 2);
          assert.include(stderr, '--only cannot be combined with --run-tests, --coverage or --mutate');
        }
      });
    }
  });
});
