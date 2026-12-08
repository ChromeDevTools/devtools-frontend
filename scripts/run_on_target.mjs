// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as childProcess from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import yargs from 'yargs';
import unparse from 'yargs-unparser';

import {
  devtoolsPathRelativeToRoot,
  isInChromiumDirectory,
} from './devtools_paths.js';
import { ENV, getEnvString } from './env-utils.mjs';

export function parseArgs(rawArgs) {
  const argv = yargs(rawArgs)
    .parserConfiguration({
      'strip-aliased': true,
      // Keep undeclared flags (such as --node-unit-tests or --shuffle) in `_` so
      // they do not consume following positional file paths as string values.
      'unknown-options-as-args': true,
    })
    .command('$0 [script]')
    .option('target', {
      alias: 't',
      type: 'string',
      default: getEnvString(ENV.TARGET, 'Default'),
    })
    .option('skip-ninja', {
      type: 'boolean',
      default: false,
    })
    .option('debug', {
      type: 'boolean',
      default: false,
    })
    .help(false)
    .version(false)
    .parseSync();

  const target = argv.target;
  const script = argv.script;
  const skipNinja = argv.skipNinja;
  const debug = argv.debug;
  const entryPath = argv['$0'];

  delete argv.target;
  delete argv.script;

  return {
    target,
    script,
    skipNinja,
    debug,
    entryPath,
    forwardedArgs: unparse(argv),
  };
}

function main() {
  const parsed = parseArgs(process.argv.slice(2));
  const target = parsed.target;
  let script = parsed.script;
  const skipNinja = parsed.skipNinja;
  const debug = parsed.debug;

  let sourceRoot = path.dirname(path.dirname(path.resolve(parsed.entryPath)));

  let cwd = path.join(sourceRoot, 'out', target);

  if (!fs.existsSync(cwd)) {
    // Check if we are in a Chromium checkout and look for the out folder there.
    const { isInChromium, chromiumDirectory } = isInChromiumDirectory();
    if (isInChromium) {
      sourceRoot = chromiumDirectory;
      cwd = path.join(sourceRoot, 'out', target);
      const pathParts = script.split(path.sep);
      if (pathParts[0] === 'gen') {
        pathParts.shift();
        pathParts.unshift('gen', devtoolsPathRelativeToRoot());
        script = pathParts.join(path.sep);
      }
    }
  }

  if (
    !fs.existsSync(cwd) ||
    !fs.statSync(cwd).isDirectory() ||
    !fs.existsSync(path.join(cwd, 'build.ninja'))
  ) {
    console.error(
      `Target path ${cwd} does not exist or is not a directory. Please run 'gn gen out/${target}' first.`,
    );
    process.exit(1);
  }

  if (!skipNinja) {
    const ninjaCommand = process.platform === 'win32' ? process.env.ComSpec ?? 'cmd.exe' : 'autoninja';
    const ninjaArgs = process.platform === 'win32' ? ['/c', 'autoninja', '-C', cwd, script] : ['-C', cwd, script];
    const { error, status, stdout, stderr } = childProcess.spawnSync(
      ninjaCommand,
      ninjaArgs,
      { stdio: debug ? 'inherit' : 'pipe', cwd: sourceRoot },
    );
    if (status !== 0 || error) {
      if (stdout) {
        console.log(stdout.toString());
      }
      if (stderr) {
        console.log(stderr.toString());
      }
      if (error) {
        console.error(error);
      }
      process.exit(status ?? 1);
    }
  }

  // Ensure that we can find the node_modules folder even if the out folder is
  // not a sibling of the node_modules folder.
  const devtoolsRoot = path.dirname(path.dirname(path.resolve(parsed.entryPath)));
  const hookPath = path.join(devtoolsRoot, 'scripts', 'node_modules_hook.mjs');
  const hookUrl = pathToFileURL(hookPath).href;

  const env = {...process.env};
  env.NODE_OPTIONS = `${env.NODE_OPTIONS ?? ''} --import ${hookUrl}`.trim();

  const scriptPath = path.resolve(cwd, script);
  const { argv0 } = process;
  const { status } = childProcess.spawnSync(
    argv0,
    [scriptPath, ...parsed.forwardedArgs],
    { stdio: 'inherit', env },
  );
  process.exit(status ?? 1);
}

if (import.meta.main) {
  main();
}
