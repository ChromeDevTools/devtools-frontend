// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as fs from 'node:fs';
import * as path from 'node:path';

import {isNotFoundError} from '../../gn_deps_verifier/utils/error.ts';
import {GnLabel} from '../../gn_deps_verifier/utils/gn_label.ts';
import {GnBuildReader, type GnTarget, normalizeRepoRelPath} from '../gn_reader.ts';

export type OrphanFindingCode =
    'missing-manifest-root'|'unwired-test-file'|'unreachable-foundation-test-target'|'unresolved-gn-target';

export interface OrphanFinding {
  code: OrphanFindingCode;
  file: string;
  message: string;
  reference: string;
}

export interface OrphanManifestReport {
  /** Blocking errors (`missing-manifest-root`, `unwired-test-file`, `unreachable-foundation-test-target`). */
  findings: OrphanFinding[];
  /** Non-blocking static-resolution warnings (`unresolved-gn-target`). */
  warnings: OrphanFinding[];
}

const REFERENCE = 'scripts/verify_cl/README.md#orphan-test-manifest';
const FRONT_END_TEST_ROOT = '//front_end:test_inputs';
const FRONT_END_FOUNDATION_ROOT = '//front_end:foundation_test_inputs';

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

/**
 * Identifies `devtools_foundation_module` targets that declare foundation unit tests.
 *
 * Matches non-excluded `.test.ts` sources rather than `testonly` alone because
 * `frontEndReachable.targets` also includes production boundary targets and `testonly` helper
 * libraries.
 */
function isFoundationTestTarget(target: GnTarget): boolean {
  if (target.templateName !== 'devtools_foundation_module') {
    return false;
  }
  return target.resolvedSources.some(source => source.endsWith('.test.ts') && !isExcludedTestFile(source));
}

interface UnresolvedRecord {
  file: string;
  roots: Set<string>;
}

/**
 * Deduplicates unresolved dependency labels across manifest roots, attributing each warning to the
 * referring target's `BUILD.gn` first (falling back to the label's own `BUILD.gn`, then
 * `fallbackFile`) so diagnostics point where the unresolvable dependency is declared.
 */
function recordUnresolvedTargets(
    unresolvedByLabel: Map<string, UnresolvedRecord>,
    rootLabel: string,
    targets: Map<string, GnTarget>,
    unresolved: Set<string>,
    fallbackFile: string,
    ): void {
  for (const label of unresolved) {
    let record = unresolvedByLabel.get(label);
    if (!record) {
      const referrer = Array.from(targets.values()).find(target => target.allDeps.includes(label));
      const parsed = GnLabel.parse(label);
      const file = referrer?.buildFile ??
          (parsed ? normalizeRepoRelPath(path.posix.join(parsed.dirPath, 'BUILD.gn')) : fallbackFile);
      record = {file, roots: new Set()};
      unresolvedByLabel.set(label, record);
    }
    record.roots.add(rootLabel);
  }
}

function createMissingRootFinding(rootLabel: string, fallbackFile: string): OrphanFinding {
  const parsed = GnLabel.parse(rootLabel);
  const file = parsed ? normalizeRepoRelPath(path.posix.join(parsed.dirPath, 'BUILD.gn')) : fallbackFile;
  return {
    code: 'missing-manifest-root',
    file,
    message: `Configured manifest root "${rootLabel}" could not be resolved.`,
    reference: REFERENCE,
  };
}

/**
 * Collects directories of unresolved labels so orphan and foundation checks can skip files
 * potentially wired behind an unresolvable target instead of emitting false-positive errors.
 *
 * Excludes `.`, `domainDir` itself, and ancestors of `domainDir` so a single top-level unresolved
 * label cannot disable checking for an entire domain.
 */
function getUnresolvedSubdirs(unresolved: Set<string>, domainDir: string): string[] {
  const normalizedDomain = normalizeRepoRelPath(domainDir);
  const dirs: string[] = [];
  for (const label of unresolved) {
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
  return dirs.some(dir => dir === '.' || relPath === dir || relPath.startsWith(`${dir}/`));
}

function collectWiredFiles(targets: Map<string, GnTarget>): Set<string> {
  const wiredFiles = new Set<string>();
  for (const target of targets.values()) {
    if (!target.testonly || !TEST_EMITTING_TEMPLATES.has(target.templateName)) {
      continue;
    }
    for (const source of target.resolvedSources) {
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
 * - Domains in `MANIFEST_DOMAINS` with zero matching disk files skip root lookup, whereas
 *   `//front_end:foundation_test_inputs` is always resolved.
 * - Unresolved transitive dependencies emit deduplicated non-blocking `unresolved-gn-target`
 *   warnings and suppress orphan/foundation errors only for paths under non-ancestor unresolved
 *   label directories.
 */
export async function checkOrphanTestManifest(rootDir: string): Promise<OrphanManifestReport> {
  const resolvedRoot = path.resolve(rootDir);
  const gn = new GnBuildReader(resolvedRoot);
  const findings: OrphanFinding[] = [];
  const unresolvedByLabel = new Map<string, UnresolvedRecord>();

  const domainFiles = await Promise.all(
      MANIFEST_DOMAINS.map(domain => listTestFiles(resolvedRoot, domain.dir, domain.suffix, domain.excludeSuffix)),
  );

  for (let i = 0; i < MANIFEST_DOMAINS.length; i++) {
    const domain = MANIFEST_DOMAINS[i];
    const diskFiles = domainFiles[i];
    if (diskFiles.length === 0) {
      continue;
    }

    const {targets, unresolved} = await gn.getReachableTargets(domain.root);
    if (unresolved.has(domain.root)) {
      if (domain.root !== FRONT_END_FOUNDATION_ROOT) {
        findings.push(createMissingRootFinding(domain.root, domain.dir));
      }
      continue;
    }
    recordUnresolvedTargets(unresolvedByLabel, domain.root, targets, unresolved, domain.dir);
    const unresolvedDirs = getUnresolvedSubdirs(unresolved, domain.dir);
    const wiredFiles = collectWiredFiles(targets);

    for (const file of diskFiles) {
      if (isUnderAnyDirectory(file, unresolvedDirs)) {
        continue;
      }
      if (!wiredFiles.has(file)) {
        findings.push({
          code: 'unwired-test-file',
          file,
          message: `Not reachable from manifest root "${domain.root}".`,
          reference: REFERENCE,
        });
      }
    }
  }

  const [frontEndReachable, foundationReachable] = await Promise.all([
    gn.getReachableTargets(FRONT_END_TEST_ROOT),
    gn.getReachableTargets(FRONT_END_FOUNDATION_ROOT),
  ]);
  if (foundationReachable.unresolved.has(FRONT_END_FOUNDATION_ROOT)) {
    findings.push(createMissingRootFinding(FRONT_END_FOUNDATION_ROOT, 'front_end/BUILD.gn'));
  } else {
    recordUnresolvedTargets(
        unresolvedByLabel,
        FRONT_END_FOUNDATION_ROOT,
        foundationReachable.targets,
        foundationReachable.unresolved,
        'front_end/BUILD.gn',
    );
    const foundationUnresolvedDirs = getUnresolvedSubdirs(foundationReachable.unresolved, 'front_end');
    for (const target of frontEndReachable.targets.values()) {
      if (!isFoundationTestTarget(target) || foundationReachable.targets.has(target.label)) {
        continue;
      }
      if (isUnderAnyDirectory(target.buildFile, foundationUnresolvedDirs)) {
        continue;
      }
      findings.push({
        code: 'unreachable-foundation-test-target',
        file: target.buildFile,
        message: `Foundation test target "${target.label}" is not reachable from "${FRONT_END_FOUNDATION_ROOT}".`,
        reference: REFERENCE,
      });
    }
  }

  for (const file of collectWiredFiles(frontEndReachable.targets)) {
    if (file.startsWith('front_end/') && file.endsWith('.property.test.ts') && !isExcludedTestFile(file)) {
      findings.push({
        code: 'unwired-test-file',
        file,
        message: `Property test must not be reachable from Karma manifest root "${FRONT_END_TEST_ROOT}".`,
        reference: REFERENCE,
      });
    }
  }

  const warnings: OrphanFinding[] = [];
  for (const [label, record] of unresolvedByLabel) {
    const sortedRoots = Array.from(record.roots).sort().map(root => `"${root}"`).join(', ');
    warnings.push({
      code: 'unresolved-gn-target',
      file: record.file,
      message: `Could not resolve GN target "${label}" while traversing ${sortedRoots}.`,
      reference: REFERENCE,
    });
  }

  findings.sort(compareFindings);
  warnings.sort(compareFindings);
  return {findings, warnings};
}
