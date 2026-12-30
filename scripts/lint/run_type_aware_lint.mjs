// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import yargs from 'yargs';
import {hideBin} from 'yargs/helpers';

import {runTypeAwareLint, writeIsolatedScriptTestOutput} from './type_aware_lint.mjs';

const flags = yargs(hideBin(process.argv))
    .option('tsconfigs', {
      type: 'string',
      demandOption: true,
      describe: 'Path to JSON file listing build tsconfigs.',
    })
    .option('gen-dir', {
      type: 'string',
      describe: 'Path to the build gen directory whose generated files should be excluded from linting.',
    })
    .option('isolated-script-test-output', {
      type: 'string',
      describe: 'Path to write JSON Test Results Format v3 summary for Swarming.',
    })
    .option('jobs', {
      alias: 'j',
      type: 'number',
      describe: 'Number of worker threads.',
    })
    .option('verbose', {
      alias: 'v',
      type: 'boolean',
      default: false,
      describe: 'Print progress and per-project timings.',
    })
    .usage('$0 [<files...>]', 'Run type-aware ESLint rules and lit-analyzer against build tsconfigs', yargs => {
      return yargs.positional('files', {
        describe: 'Optional file(s) or directories to restrict linting.',
        type: 'string',
        array: true,
        default: [],
      });
    })
    .check(argv => {
      if (argv.jobs !== undefined && (!Number.isFinite(argv.jobs) || argv.jobs < 1)) {
        throw new Error('--jobs must be a positive number.');
      }
      return true;
    })
    // Intentionally omit .strict() so CQ test runners can pass standard bot flags.
    .parseSync();

const positionalFiles = Array.isArray(flags.files) ? flags.files : (flags.files ? [flags.files] : []);
const extraFiles = Array.isArray(flags._) ? flags._.map(String) : [];
const files = [...positionalFiles, ...extraFiles];

function maybeWriteIsolatedOutput(numFailures, interrupted) {
  if (!flags.isolatedScriptTestOutput) {
    return;
  }
  try {
    writeIsolatedScriptTestOutput(flags.isolatedScriptTestOutput, {numFailures, interrupted});
  } catch (writeErr) {
    console.error(`[type-aware-lint]: Failed to write isolated-script-test-output: ${writeErr.message}`);
  }
}

runTypeAwareLint(files, {
  tsconfigs: flags.tsconfigs,
  genDir: flags.genDir,
  jobs: flags.jobs,
  verbose: flags.verbose,
})
    .then(({status, output, failureCount}) => {
      if (output) {
        console.log(output);
      }
      maybeWriteIsolatedOutput(status ? 0 : Math.max(1, failureCount), false);
      process.exit(status ? 0 : 1);
    })
    .catch(err => {
      console.error(`[type-aware-lint]: ${err.message}`, err.stack);
      maybeWriteIsolatedOutput(1, true);
      process.exit(1);
    });
