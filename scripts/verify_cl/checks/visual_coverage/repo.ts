// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as fs from 'node:fs';
import * as path from 'node:path';

import {isNotFoundError} from '../../../gn_deps_verifier/utils/error.ts';
import {normalizeRepoRelPath} from '../../../gn_deps_verifier/utils/gn_label.ts';

import type {VisualCoverageRepo} from './types.ts';

const CORPUS_READ_BATCH_SIZE = 64;

export async function readFileOrNull(absPath: string): Promise<string|null> {
  try {
    return await fs.promises.readFile(absPath, 'utf-8');
  } catch (error) {
    if (isNotFoundError(error) || (error as NodeJS.ErrnoException).code === 'EISDIR') {
      return null;
    }
    throw error;
  }
}

function customPropertyAssignmentPatterns(name: string): string[] {
  return [`${name}:`, `'${name}'`, `"${name}"`];
}

/** Collects `.css` and `.ts` files under `dir`, including tests, skipping `third_party` and `node_modules`. */
async function walkSourceFiles(dir: string, out: string[]): Promise<void> {
  let entries: fs.Dirent[];
  try {
    entries = await fs.promises.readdir(dir, {withFileTypes: true});
  } catch (error) {
    // Other errors (such as EACCES or EMFILE) would silently hide files, so they propagate.
    if (isNotFoundError(error)) {
      return;
    }
    throw error;
  }
  for (const entry of entries) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'third_party' && entry.name !== 'node_modules') {
        await walkSourceFiles(abs, out);
      }
    } else if (/\.(css|ts)$/.test(entry.name)) {
      out.push(abs);
    }
  }
}

/** Creates a repository adapter that reads the working tree under `rootDir`. */
export function createFileSystemRepo(rootDir: string,
                                     readBaseFile?: (relPath: string) => Promise<string|null>): VisualCoverageRepo {
  let corpus: Promise<Array<{relPath: string, content: string}>>|null = null;
  const loadCorpus = async(): Promise<Array<{relPath: string, content: string}>> => {
    const files: string[] = [];
    await walkSourceFiles(path.join(rootDir, 'front_end'), files);
    // Read in bounded batches to stay within open file descriptor limits.
    const entries: Array<{relPath: string, content: string}> = [];
    for (let i = 0; i < files.length; i += CORPUS_READ_BATCH_SIZE) {
      const batch = files.slice(i, i + CORPUS_READ_BATCH_SIZE);
      entries.push(...await Promise.all(batch.map(async file => ({
                                                    relPath: normalizeRepoRelPath(path.relative(rootDir, file)),
                                                    content: (await readFileOrNull(file)) ?? '',
                                                  }))));
    }
    return entries;
  };
  return {
    readFile: relPath => readFileOrNull(path.join(rootDir, relPath)),
    readBaseFile,
    async listDir(relDir) {
      try {
        const entries = await fs.promises.readdir(path.join(rootDir, relDir), {withFileTypes: true});
        return entries.filter(entry => entry.isFile()).map(entry => entry.name);
      } catch (error) {
        if (isNotFoundError(error)) {
          return [];
        }
        throw error;
      }
    },
    async isCustomPropertyDefined(name) {
      corpus ??= loadCorpus();
      const patterns = customPropertyAssignmentPatterns(name);
      return (await corpus)
          .some(({relPath, content}) => !relPath.endsWith('.test.ts') && patterns.some(p => content.includes(p)));
    },
    async findFilesContaining(needles) {
      corpus ??= loadCorpus();
      return (await corpus)
          .filter(({content}) => needles.some(needle => content.includes(needle)))
          .map(({relPath}) => relPath)
          .sort();
    },
  };
}
