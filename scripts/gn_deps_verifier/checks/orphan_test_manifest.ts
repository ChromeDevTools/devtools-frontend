// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as fs from 'node:fs';
import * as path from 'node:path';

import {COMPILE_DEP_ATTRS, GnBuildFile, resolveTargetDeps} from '../gn_ast/gn_ast.ts';
import type {AstTargetInfo} from '../gn_ast/gn_ast_types.ts';
import {withConcurrencyLimit} from '../utils/concurrency.ts';
import {isNotFoundError} from '../utils/error.ts';
import {GnLabel, normalizeRepoRelPath} from '../utils/gn_label.ts';

export type OrphanFindingCode =
    'missing-manifest-root'|'unwired-test-file'|'unreachable-foundation-test-target'|'unresolved-gn-target';

export interface OrphanFinding {
  code: OrphanFindingCode;
  file: string;
  message: string;
}

export interface OrphanManifestReport {
  /** Blocking errors (`missing-manifest-root`, `unwired-test-file`, `unreachable-foundation-test-target`). */
  findings: OrphanFinding[];
  /** Non-blocking static-resolution warnings (`unresolved-gn-target`). */
  warnings: OrphanFinding[];
}

const FRONT_END_TEST_ROOT = '//front_end:test_inputs';
const FRONT_END_FOUNDATION_ROOT = '//front_end:foundation_test_inputs';
const ALL_DEP_ATTRS = [...COMPILE_DEP_ATTRS, 'data_deps'] as const;
const MAX_CONCURRENCY = 8;

// Templates wrapping `ts_library` that emit `metadata.tests` (consumed by `*_test_inputs` manifests).
const TEST_EMITTING_TEMPLATES = new Set([
  'devtools_api_test_module',
  'devtools_base_module',
  'devtools_foundation_module',
  'devtools_module',
  'devtools_property_test_module',
  'devtools_ui_module',
  'node_ts_library',
  'ts_library',
]);

interface ManifestDomain {
  dir: string;
  suffix: string;
  excludeSuffix?: string;
  root: string;
}

// `test/ai_evals/` is temporarily omitted while pre-existing unwired
// `test/ai_evals/network/failing-request.test.ts` is investigated.
const MANIFEST_DOMAINS: readonly ManifestDomain[] = [
  {dir: 'front_end', suffix: '.test.ts', excludeSuffix: '.property.test.ts', root: FRONT_END_TEST_ROOT},
  {dir: 'front_end', suffix: '.property.test.ts', root: FRONT_END_FOUNDATION_ROOT},
  {dir: 'front_end', suffix: '.test.api.ts', root: '//front_end:api_test_inputs'},
  {dir: 'inspector_overlay', suffix: '.test.ts', root: '//inspector_overlay:test_inputs'},
  {dir: 'test/e2e', suffix: '.test.ts', root: '//test/e2e:test_inputs'},
  {dir: 'test/perf', suffix: '.test.ts', root: '//test/perf:test_inputs'},
  {dir: 'test/harness/e2e', suffix: '.test.ts', root: '//test/harness:e2e_test_inputs'},
  // Every `test/harness/unit` test file must be reachable from both manifest roots.
  {dir: 'test/harness/unit', suffix: '.test.ts', root: '//test/harness:unit_test_inputs'},
  {dir: 'test/harness/unit', suffix: '.test.ts', root: '//test/harness:foundation_test_inputs'},
];

const EXCLUDED_SEGMENTS = ['/fixtures/', '/node_modules/'] as const;
const EXCLUDED_PREFIXES = ['front_end/legacy_test_runner/', 'test/e2e/resources/'] as const;
const VENDORED_THIRD_PARTY_RE = /^front_end\/third_party\/[^/]+\/package\//;

function isExcludedTestFile(relPath: string): boolean {
  if (EXCLUDED_SEGMENTS.some(segment => relPath.includes(segment))) {
    return true;
  }
  if (EXCLUDED_PREFIXES.some(prefix => relPath.startsWith(prefix))) {
    return true;
  }
  return VENDORED_THIRD_PARTY_RE.test(relPath);
}

/**
 * Lists normalized repository-relative test files under `dir` ending with `suffix`
 * (excluding `excludeSuffix` when set), returning an empty list when `dir` does not exist.
 */
async function listTestFiles(rootDir: string, dir: string, suffix: string, excludeSuffix?: string): Promise<string[]> {
  let entries: fs.Dirent[];
  try {
    entries = await fs.promises.readdir(path.join(rootDir, dir), {recursive: true, withFileTypes: true});
  } catch (error) {
    if (isNotFoundError(error)) {
      return [];
    }
    throw error;
  }

  const files: string[] = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(suffix) || (excludeSuffix && entry.name.endsWith(excludeSuffix))) {
      continue;
    }
    const relPath = normalizeRepoRelPath(path.relative(rootDir, path.join(entry.parentPath, entry.name)));
    if (!isExcludedTestFile(relPath)) {
      files.push(relPath);
    }
  }
  return files;
}

interface PendingTarget {
  label: string;
  absBuildPath: string;
  referrerFile: string|null;
}

interface ReachableTargetsResult {
  targets: Map<string, AstTargetInfo>;
  unresolved: Map<string, string>;
}

async function loadBuildFileIfPresent(absBuildPath: string, rootDir: string): Promise<GnBuildFile|null> {
  try {
    await fs.promises.access(absBuildPath);
  } catch (error) {
    if (isNotFoundError(error)) {
      return null;
    }
    throw error;
  }
  return await GnBuildFile.from(absBuildPath, rootDir);
}

/**
 * Traverses GN dependencies starting from `rootLabel` via BFS, pruning at non-`testonly`,
 * non-`generated_file` production targets while recording each unresolved transitive label's
 * referring `BUILD.gn` file. Parsed and missing `BUILD.gn` lookups are cached in `buildFiles`.
 */
async function getReachableTargets(
    rootLabel: string,
    rootDir: string,
    buildFiles: Map<string, GnBuildFile|null>,
    ): Promise<ReachableTargetsResult> {
  const targets = new Map<string, AstTargetInfo>();
  const unresolved = new Map<string, string>();
  const visited = new Set<string>();
  const parsedRoot = GnLabel.parse(rootLabel);
  if (!parsedRoot) {
    return {targets, unresolved};
  }
  const canonicalRoot = parsedRoot.toString();
  let pendingTargets: PendingTarget[] = [{
    label: canonicalRoot,
    absBuildPath: path.resolve(rootDir, parsedRoot.dirPath, 'BUILD.gn'),
    referrerFile: null,
  }];
  visited.add(canonicalRoot);

  while (pendingTargets.length > 0) {
    const pathsToLoad = new Set<string>();
    for (const entry of pendingTargets) {
      if (!buildFiles.has(entry.absBuildPath)) {
        pathsToLoad.add(entry.absBuildPath);
      }
    }

    if (pathsToLoad.size > 0) {
      await withConcurrencyLimit(
          Array.from(
              pathsToLoad,
              absBuildPath => async () => {
                buildFiles.set(absBuildPath, await loadBuildFileIfPresent(absBuildPath, rootDir));
              },
              ),
          MAX_CONCURRENCY,
      );
    }

    const nextTargets: PendingTarget[] = [];
    for (const entry of pendingTargets) {
      const target = buildFiles.get(entry.absBuildPath)?.targets.get(entry.label);
      if (!target) {
        if (entry.referrerFile) {
          unresolved.set(entry.label, entry.referrerFile);
        }
        continue;
      }
      targets.set(target.label, target);
      // Production (non-testonly) targets cannot depend on testonly targets in GN, so stop walking here.
      if (target.label !== canonicalRoot && !target.testonly && target.templateName !== 'generated_file') {
        continue;
      }
      const relBuildFile = normalizeRepoRelPath(path.relative(rootDir, target.buildFile));
      for (const dep of resolveTargetDeps(target, rootDir, ALL_DEP_ATTRS)) {
        const parsedDep = GnLabel.parse(dep);
        if (parsedDep && !visited.has(dep)) {
          visited.add(dep);
          nextTargets.push({
            label: dep,
            absBuildPath: path.resolve(rootDir, parsedDep.dirPath, 'BUILD.gn'),
            referrerFile: relBuildFile,
          });
        }
      }
    }
    pendingTargets = nextTargets;
  }

  return {targets, unresolved};
}

function resolveTargetSources(target: AstTargetInfo, rootDir: string): string[] {
  const buildDir = path.dirname(path.resolve(rootDir, target.buildFile));
  const resolved: string[] = [];
  for (const source of target.declaredSources ?? []) {
    if (!source) {
      continue;
    }
    if (source.startsWith('//')) {
      resolved.push(normalizeRepoRelPath(source.slice(2)));
    } else {
      resolved.push(normalizeRepoRelPath(path.relative(rootDir, path.resolve(buildDir, source))));
    }
  }
  return resolved;
}

/**
 * Identifies `devtools_foundation_module` targets that declare foundation unit tests.
 *
 * Matches non-excluded `.test.ts` sources rather than `testonly` alone because
 * `frontEndReachable.targets` also includes production boundary targets and `testonly` helper
 * libraries.
 */
function isFoundationTestTarget(target: AstTargetInfo, rootDir: string): boolean {
  if (target.templateName !== 'devtools_foundation_module') {
    return false;
  }
  return resolveTargetSources(target, rootDir)
      .some(source => source.endsWith('.test.ts') && !isExcludedTestFile(source));
}

interface UnresolvedRecord {
  file: string;
  roots: Set<string>;
}

/**
 * Deduplicates unresolved dependency labels across manifest roots, attributing each warning to the
 * referring target's `BUILD.gn` so diagnostics point where the unresolvable dependency is declared.
 */
function recordUnresolvedTargets(
    unresolvedByLabel: Map<string, UnresolvedRecord>,
    rootLabel: string,
    unresolved: ReadonlyMap<string, string>,
    ): void {
  for (const [label, referrerFile] of unresolved) {
    let record = unresolvedByLabel.get(label);
    if (!record) {
      record = {file: referrerFile, roots: new Set()};
      unresolvedByLabel.set(label, record);
    }
    record.roots.add(rootLabel);
  }
}

function createMissingRootFinding(rootLabel: string): OrphanFinding {
  const parsed = GnLabel.parse(rootLabel);
  const file = parsed ? normalizeRepoRelPath(path.posix.join(parsed.dirPath, 'BUILD.gn')) : rootLabel;
  return {
    code: 'missing-manifest-root',
    file,
    message: `Configured manifest root "${rootLabel}" could not be resolved.`,
  };
}

/**
 * Collects directories of unresolved labels so orphan and foundation checks can skip files
 * potentially wired behind an unresolvable target instead of emitting false-positive errors.
 *
 * Excludes `.`, `domainDir` itself, and ancestors of `domainDir` so a single top-level unresolved
 * label cannot disable checking for an entire domain.
 */
function getUnresolvedSubdirs(unresolved: ReadonlyMap<string, string>, domainDir: string): string[] {
  const normalizedDomain = normalizeRepoRelPath(domainDir);
  const dirs: string[] = [];
  for (const label of unresolved.keys()) {
    const parsed = GnLabel.parse(label);
    if (!parsed) {
      continue;
    }
    const dir = normalizeRepoRelPath(parsed.dirPath);
    if (dir === '.' || dir === normalizedDomain || normalizedDomain.startsWith(`${dir}/`)) {
      continue;
    }
    dirs.push(dir);
  }
  return dirs;
}

function isUnderAnyDirectory(relPath: string, dirs: readonly string[]): boolean {
  return dirs.some(dir => relPath === dir || relPath.startsWith(`${dir}/`));
}

function collectWiredFiles(targets: Map<string, AstTargetInfo>, rootDir: string): Set<string> {
  const wiredFiles = new Set<string>();
  for (const target of targets.values()) {
    if (!target.testonly || !TEST_EMITTING_TEMPLATES.has(target.templateName)) {
      continue;
    }
    for (const source of resolveTargetSources(target, rootDir)) {
      wiredFiles.add(source);
    }
  }
  return wiredFiles;
}

function compareFindings(a: OrphanFinding, b: OrphanFinding): number {
  return a.file.localeCompare(b.file) || a.code.localeCompare(b.code) || a.message.localeCompare(b.message);
}

/**
 * Verifies every test file on disk under the managed GN domains is reachable from its test
 * manifest root, that foundation test targets are reachable from `foundation_test_inputs`, and
 * that `front_end` `.property.test.ts` files are reachable only from `foundation_test_inputs`.
 *
 * Key invariants:
 * - Missing configured manifest roots emit a blocking `missing-manifest-root` error in `findings`,
 *   never a non-blocking warning.
 * - Domains in `MANIFEST_DOMAINS` with zero matching disk files skip root lookup, and the
 *   `front_end` foundation/property checks run only when `front_end` has matching `.test.ts` or
 *   `.property.test.ts` files on disk.
 * - Unresolved transitive dependencies emit deduplicated non-blocking `unresolved-gn-target`
 *   warnings and suppress orphan/foundation errors only for paths under non-ancestor unresolved
 *   label directories.
 */
export async function checkOrphanTestManifest(rootDir: string): Promise<OrphanManifestReport> {
  const resolvedRoot = path.resolve(rootDir);
  const buildFiles = new Map<string, GnBuildFile|null>();
  const reachableByRoot = new Map<string, ReachableTargetsResult>();
  const findings: OrphanFinding[] = [];
  const unresolvedByLabel = new Map<string, UnresolvedRecord>();
  let frontEndWiredFiles: Set<string>|undefined;

  const getCachedReachable = async(rootLabel: string): Promise<ReachableTargetsResult> => {
    let result = reachableByRoot.get(rootLabel);
    if (!result) {
      result = await getReachableTargets(rootLabel, resolvedRoot, buildFiles);
      reachableByRoot.set(rootLabel, result);
    }
    return result;
  };

  const domainFiles = await Promise.all(
      MANIFEST_DOMAINS.map(domain => listTestFiles(resolvedRoot, domain.dir, domain.suffix, domain.excludeSuffix)),
  );

  for (let i = 0; i < MANIFEST_DOMAINS.length; i++) {
    const domain = MANIFEST_DOMAINS[i];
    const diskFiles = domainFiles[i];
    if (diskFiles.length === 0) {
      continue;
    }

    const {targets, unresolved} = await getCachedReachable(domain.root);
    if (!targets.has(domain.root)) {
      if (domain.root !== FRONT_END_FOUNDATION_ROOT) {
        findings.push(createMissingRootFinding(domain.root));
      }
      continue;
    }
    recordUnresolvedTargets(unresolvedByLabel, domain.root, unresolved);
    const unresolvedDirs = getUnresolvedSubdirs(unresolved, domain.dir);
    const wiredFiles = collectWiredFiles(targets, resolvedRoot);
    if (domain.root === FRONT_END_TEST_ROOT) {
      frontEndWiredFiles = wiredFiles;
    }

    for (const file of diskFiles) {
      if (isUnderAnyDirectory(file, unresolvedDirs)) {
        continue;
      }
      if (!wiredFiles.has(file)) {
        findings.push({
          code: 'unwired-test-file',
          file,
          message: `Not reachable from manifest root "${domain.root}".`,
        });
      }
    }
  }

  const hasFrontEndTests = MANIFEST_DOMAINS.some(
      (domain, index) => domainFiles[index].length > 0 &&
          (domain.root === FRONT_END_TEST_ROOT || domain.root === FRONT_END_FOUNDATION_ROOT),
  );
  if (hasFrontEndTests) {
    const frontEndReachable = await getCachedReachable(FRONT_END_TEST_ROOT);
    const foundationReachable = await getCachedReachable(FRONT_END_FOUNDATION_ROOT);
    if (!foundationReachable.targets.has(FRONT_END_FOUNDATION_ROOT)) {
      findings.push(createMissingRootFinding(FRONT_END_FOUNDATION_ROOT));
    } else {
      recordUnresolvedTargets(unresolvedByLabel, FRONT_END_FOUNDATION_ROOT, foundationReachable.unresolved);
      const foundationUnresolvedDirs = getUnresolvedSubdirs(foundationReachable.unresolved, 'front_end');
      for (const target of frontEndReachable.targets.values()) {
        if (!isFoundationTestTarget(target, resolvedRoot) || foundationReachable.targets.has(target.label)) {
          continue;
        }
        const relBuildFile = normalizeRepoRelPath(path.relative(resolvedRoot, target.buildFile));
        if (isUnderAnyDirectory(relBuildFile, foundationUnresolvedDirs)) {
          continue;
        }
        findings.push({
          code: 'unreachable-foundation-test-target',
          file: relBuildFile,
          message: `Foundation test target "${target.label}" is not reachable from "${FRONT_END_FOUNDATION_ROOT}".`,
        });
      }
    }

    for (const file of frontEndWiredFiles ?? collectWiredFiles(frontEndReachable.targets, resolvedRoot)) {
      if (file.startsWith('front_end/') && file.endsWith('.property.test.ts') && !isExcludedTestFile(file)) {
        findings.push({
          code: 'unwired-test-file',
          file,
          message: `Property test must not be reachable from Karma manifest root "${FRONT_END_TEST_ROOT}".`,
        });
      }
    }
  }

  const warnings: OrphanFinding[] = [];
  for (const [label, record] of unresolvedByLabel) {
    const sortedRoots = Array.from(record.roots).sort().map(root => `"${root}"`).join(', ');
    warnings.push({
      code: 'unresolved-gn-target',
      file: record.file,
      message: `Could not resolve GN target "${label}" while traversing ${sortedRoots}.`,
    });
  }

  findings.sort(compareFindings);
  warnings.sort(compareFindings);
  return {findings, warnings};
}
