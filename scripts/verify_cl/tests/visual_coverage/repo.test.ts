// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import * as fs from 'node:fs';
import * as path from 'node:path';

import {createFileSystemRepo, readFileOrNull} from '../../checks/visual_coverage/repo.ts';

import {useTempWorkspaces} from './helpers.ts';

describe('visual-coverage', () => {
  describe('createFileSystemRepo', () => {
    const createWorkspace = useTempWorkspaces();

    const FILES = {
      'front_end/ui/x/x.css': '.a {}',
      'front_end/ui/x/X.ts': 'export {};',
    };

    it('reads files relative to the root and returns null for missing files and directories', async () => {
      const repo = createFileSystemRepo(await createWorkspace(FILES));
      assert.strictEqual(await repo.readFile('front_end/ui/x/x.css'), '.a {}');
      assert.isNull(await repo.readFile('front_end/ui/x/missing.css'));
      assert.isNull(await repo.readFile('front_end/ui/x'));
    });

    it('lists directories relative to the root and returns nothing for missing ones', async () => {
      const repo = createFileSystemRepo(await createWorkspace(FILES));
      assert.deepEqual((await repo.listDir('front_end/ui/x')).sort(), ['X.ts', 'x.css']);
      assert.deepEqual(await repo.listDir('front_end/ui/missing'), []);
    });

    it('propagates directory read errors other than a missing directory', async () => {
      if (process.platform === 'win32' || process.getuid?.() === 0) {
        return;  // chmod(0o000) does not block directory reads on Windows or for root
      }
      const rootDir = await createWorkspace(FILES);
      const dir = path.join(rootDir, 'front_end/ui/x');
      await fs.promises.chmod(dir, 0o000);
      try {
        const error = await createFileSystemRepo(rootDir).listDir('front_end/ui/x').then(() => null, e => e);
        assert.strictEqual(error?.code, 'EACCES');
      } finally {
        await fs.promises.chmod(dir, 0o755);
      }
    });

    it('reads missing absolute paths as null', async () => {
      const rootDir = await createWorkspace(FILES);
      assert.isNull(await readFileOrNull(`${rootDir}/nope`));
    });

    it('looks up custom properties in non-test sources only', async () => {
      const rootDir = await createWorkspace({
        'front_end/ui/x/x.css': '.a {\n  --set-in-css: 1px;\n}',
        'front_end/ui/y/Y.ts': 'el.style.setProperty(\'--set-in-ts\', \'1px\');',
        'front_end/ui/y/Y.test.ts': 'el.style.setProperty(\'--set-in-test\', \'1px\');',
      });
      const repo = createFileSystemRepo(rootDir);
      assert.isTrue(await repo.isCustomPropertyDefined?.('--set-in-css'));
      assert.isTrue(await repo.isCustomPropertyDefined?.('--set-in-ts'));
      assert.isFalse(await repo.isCustomPropertyDefined?.('--set-in-test'));
      assert.isFalse(await repo.isCustomPropertyDefined?.('--unset'));
    });

    it('finds files containing any needle, including tests', async () => {
      const rootDir = await createWorkspace({
        'front_end/ui/x/X.ts': 'import styles from \'./x.css.js\';',
        'front_end/ui/x/X.test.ts': 'includeCommonStyles: true',
        'front_end/third_party/lib/lib.ts': 'import styles from \'./x.css.js\';',
      });
      const repo = createFileSystemRepo(rootDir);
      assert.deepEqual(await repo.findFilesContaining?.(['/x.css.js', 'includeCommonStyles: true']),
                       ['front_end/ui/x/X.test.ts', 'front_end/ui/x/X.ts']);
    });
  });
});
