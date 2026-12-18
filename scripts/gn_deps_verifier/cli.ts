// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {enableCompileCache} from 'node:module';
import * as path from 'node:path';
import yargs from 'yargs';
import {hideBin} from 'yargs/helpers';

import {devtoolsRootPath} from '../devtools_paths.js';

import {logger, setEnabled} from './utils/debug.ts';
import {checkDepsGn} from './validator.ts';

if (!import.meta.main) {
  throw new Error('This script is intended to be run as a command');
}

// Keeps compiled code on disk for the next run. Most of it is the TypeScript
// package, which the import extractor loads on first use.
enableCompileCache();

const argv = yargs(hideBin(process.argv))
                 .scriptName('gn_verifier')
                 .option('root', {
                   type: 'string',
                   description: 'Root directory of the project',
                   default: devtoolsRootPath(),
                 })
                 .option('verbose', {
                   type: 'boolean',
                   description: 'Enable verbose logging',
                   default: false,
                 })
                 .option('all', {
                   type: 'boolean',
                   description: 'Check all targets in front_end, inspector_overlay, test, and for_agents',
                   default: false,
                 })
                 .option('dry-run', {
                   type: 'boolean',
                   description: 'Fail on the first found issue without modifying BUILD.gn files',
                   default: false,
                 })
                 .option('skip-orphan-check', {
                   type: 'boolean',
                   description: 'Skip the orphan test manifest check',
                   default: false,
                 })
                 .positional('files', {
                   describe: 'Files to check',
                   type: 'string',
                   array: true,
                 })
                 .usage('$0 [files...]', 'Run GN-based dependency check')
                 .parseSync();

setEnabled(argv.verbose);

let files: string[] = argv.files ?? [];

logger(`Running GN-based dependency check on ${argv.root}`);

if (argv.all) {
  files = [
    path.join(argv.root, 'front_end'),
    path.join(argv.root, 'inspector_overlay'),
    path.join(argv.root, 'test'),
    path.join(argv.root, 'for_agents', 'src'),
    path.join(argv.root, 'for_agents', 'tests'),
  ];
}

if (files.length === 0) {
  console.error('Error: No files provided and --all not specified.');
  process.exit(1);
}

try {
  await checkDepsGn(
      argv.root,
      files.map(f => path.resolve(f)),
      argv.dryRun,
      {skipOrphanCheck: argv.skipOrphanCheck},
  );
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}
