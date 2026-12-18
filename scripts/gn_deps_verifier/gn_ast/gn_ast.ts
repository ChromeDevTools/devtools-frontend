// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {execFile, spawn} from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {promisify} from 'node:util';

import {isNotFoundError} from '../utils/error.ts';
import {GnLabel} from '../utils/gn_label.ts';

import {createAstNode, unquoteFromGn} from './gn_ast_factory.ts';
import type {AstTargetInfo, GnAstNode, UpdateTargetDepsOptions} from './gn_ast_types.ts';
import {
  applyAssignment,
  extractTargetFromFunctionNode,
  findAssignments,
  findFirstListNode,
  findTargetNode,
  walkListNodes,
} from './gn_ast_visitor.ts';

const execFileAsync = promisify(execFile);

const gnBinaryCache = new Map<string, string>();

/**
 * Resolves the GN binary checked out via DEPS under `buildtools/`.
 * Invoking `gn` from PATH resolves to the depot_tools wrapper, which
 * requires an initialized depot_tools (e.g. `python3_bin_reldir.txt`) and
 * fails on bots where depot_tools has not been bootstrapped.
 *
 * The result is cached per root directory.
 */
export function getGnBinary(rootDir: string): string {
  const key = path.resolve(rootDir);
  const cached = gnBinaryCache.get(key);
  if (cached) {
    return cached;
  }
  const gnBinary = resolveGnBinary(key);
  gnBinaryCache.set(key, gnBinary);
  return gnBinary;
}

export type TargetDepAttr = 'deps'|'ts_deps'|'public_deps'|'data_deps';

export const COMPILE_DEP_ATTRS = ['deps', 'ts_deps', 'public_deps'] as const;

/**
 * Resolves and deduplicates declared dependency labels on `target` across the requested attributes.
 */
export function resolveTargetDeps(
    target: AstTargetInfo,
    rootDir: string,
    attrs: readonly TargetDepAttr[] = COMPILE_DEP_ATTRS,
    ): Set<string> {
  const currentDir = path.dirname(path.resolve(rootDir, target.buildFile));
  const resolved = new Set<string>();
  for (const attr of attrs) {
    for (const rawDep of target[attr] ?? []) {
      if (!rawDep) {
        continue;
      }
      resolved.add(GnLabel.resolveDeclaredDep(rawDep, currentDir, rootDir));
    }
  }
  return resolved;
}

function resolveGnBinary(rootDir: string): string {
  let platformDir: string;
  let binaryName = 'gn';
  switch (process.platform) {
    case 'linux':
      platformDir = 'linux64';
      break;
    case 'darwin':
      platformDir = 'mac';
      break;
    case 'win32':
      platformDir = 'win';
      binaryName = 'gn.exe';
      break;
    default:
      throw new Error(`Unsupported platform for GN binary: ${process.platform}`);
  }
  for (const startDir of [rootDir, import.meta.dirname]) {
    let currentDir = startDir;
    while (true) {
      const gnPath = path.join(currentDir, 'buildtools', platformDir, binaryName);
      if (fs.existsSync(gnPath)) {
        return gnPath;
      }
      const parentDir = path.dirname(currentDir);
      if (parentDir === currentDir) {
        break;
      }
      currentDir = parentDir;
    }
  }
  throw new Error(`Could not find GN binary starting from ${rootDir}`);
}

export function compareAssignmentPriority(a: GnAstNode, b: GnAstNode): number {
  const getPriority = (node: GnAstNode): number => {
    const hasList = findFirstListNode(node.child?.[1]) !== undefined;
    const isEquals = node.value === '=';
    return (hasList ? 2 : 0) + (isEquals ? 1 : 0);
  };
  return getPriority(b) - getPriority(a);
}

function isEmptyListAssignment(node: GnAstNode): boolean {
  const rhs = node.child?.[1];
  return rhs?.type === 'LIST' && (rhs.child?.length ?? 0) === 0;
}

/**
 * Removes top-level `targetProperty` assignments within a target block whose value is an
 * empty list literal (e.g. `deps = []` or `deps += []`).
 *
 * A `=` assignment is only removed when it is the sole remaining assignment to
 * `targetProperty`, because subsequent `+=`/`-=` assignments require the variable to be defined.
 */
function removeEmptyTopLevelAssignments(block: GnAstNode, targetProperty: string): void {
  if (!block.child) {
    return;
  }
  block.child = block.child.filter(node => {
    const isEmptyAppend = node.type === 'BINARY' && node.value === '+=' && node.child?.[0]?.value === targetProperty &&
        isEmptyListAssignment(node);
    return !isEmptyAppend;
  });

  const remainingAssigns = findAssignments(block.child, targetProperty);
  if (remainingAssigns.length === 1 && remainingAssigns[0].value === '=' &&
      isEmptyListAssignment(remainingAssigns[0])) {
    block.child = block.child.filter(node => node !== remainingAssigns[0]);
  }
}

export class GnBuildFile {
  static #cache = new Map<string, Promise<GnBuildFile>>();

  readonly filePath: string;
  readonly rootDir: string;
  readonly ast: GnAstNode;
  readonly targets = new Map<string, AstTargetInfo>();

  static async #dumpGnAst(
      absPath: string,
      rootDir: string,
      displayPath: string,
      ): Promise<GnAstNode> {
    try {
      const {stdout} = await execFileAsync(
          getGnBinary(rootDir),
          ['format', '--dump-tree=json', absPath],
          {
            encoding: 'utf-8',
            maxBuffer: 1024 * 1024 * 50,
          },
      );
      return JSON.parse(stdout) as GnAstNode;
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      throw new Error(`Failed to parse ${displayPath}: ${message}`, {cause: e});
    }
  }

  static async #getGnAstFromFile(
      absPath: string,
      rootDir: string,
      ): Promise<GnBuildFile> {
    try {
      await fs.promises.access(absPath);
    } catch (e) {
      if (!isNotFoundError(e)) {
        throw e;
      }
      throw new Error(`BUILD.gn file not found: ${absPath}`);
    }
    const ast = await GnBuildFile.#dumpGnAst(absPath, rootDir, absPath);
    return new GnBuildFile(absPath, ast, rootDir);
  }

  static async from(filePath: string, rootDir: string): Promise<GnBuildFile> {
    const absPath = path.resolve(rootDir, filePath);
    const cached = GnBuildFile.#cache.get(absPath);
    if (cached) {
      return await cached;
    }

    const promise = GnBuildFile.#getGnAstFromFile(absPath, rootDir);
    GnBuildFile.#cache.set(absPath, promise);
    return await promise;
  }

  /**
   * Parses in-memory `BUILD.gn` content, using `filePath` to resolve relative labels.
   */
  static async fromContent(filePath: string, content: string, rootDir: string): Promise<GnBuildFile> {
    const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'gn-ast-'));
    try {
      const tmpFile = path.join(tmpDir, 'BUILD.gn');
      await fs.promises.writeFile(tmpFile, content, 'utf-8');
      const ast = await GnBuildFile.#dumpGnAst(tmpFile, rootDir, filePath);
      return new GnBuildFile(path.resolve(rootDir, filePath), ast, rootDir);
    } finally {
      await fs.promises.rm(tmpDir, {recursive: true, force: true});
    }
  }

  static clearCache(): void {
    GnBuildFile.#cache.clear();
  }

  /**
   * @param filePath Path to a valid BUILD.gn file.
   * @param ast pre-parsed AST node.
   * @param rootDir Workspace root directory.
   */
  private constructor(filePath: string, ast: GnAstNode, rootDir: string) {
    this.filePath = path.resolve(rootDir, filePath);
    this.ast = ast;
    this.rootDir = path.resolve(rootDir);
    this.init();
  }

  /**
   * Initializes and populates target metadata extracted from AST nodes.
   */
  init(): void {
    this.targets.clear();
    const relBuildDir = path.relative(this.rootDir, path.dirname(this.filePath)).split(path.sep).join(path.posix.sep);
    const baseLabel = `//${relBuildDir}`;

    const variables = new Map<string, string[]>([
      ['devtools_location_prepend', ['//']],
    ]);

    const visitNode = (node: GnAstNode) => {
      if (applyAssignment(variables, node)) {
        return;
      }
      if (node.type === 'FUNCTION') {
        const target = extractTargetFromFunctionNode(
            node,
            baseLabel,
            this.filePath,
            variables,
        );
        if (target) {
          this.targets.set(target.label, target);
        }
        // Do not recurse into FUNCTION bodies
        // so local assignments don't leak to file-level variables.
        return;
      }

      if (node.child) {
        for (const child of node.child) {
          visitNode(child);
        }
      }
    };

    visitNode(this.ast);
  }

  /**
   * Updates dependencies for a specified target in the AST.
   *
   * @returns true if the target dependencies were modified in the AST, and false otherwise.
   */
  updateTargetDeps(
      targetName: string,
      options: UpdateTargetDepsOptions,
      ): boolean {
    const targetFn = findTargetNode(this.ast, targetName);
    const block = targetFn?.child?.[1];
    if (!block || block.type !== 'BLOCK') {
      return false;
    }

    const currentDir = path.dirname(this.filePath);
    const resolveDep = (dep: string) => GnLabel.resolveDeclaredDep(unquoteFromGn(dep), currentDir, this.rootDir);

    const unusedDepsSet = new Set(options.unusedDeps.map(resolveDep));
    const targetProperty = options.targetProperty;

    const depsAssigns = findAssignments(block.child || [], targetProperty);
    const additiveAssigns = depsAssigns.filter(
        a => a.value === '=' || a.value === '+=',
    );

    let modified = false;
    const existingDeps = new Set<string>();

    // 1 pass: filter unused deps and collect existing deps from additive assignments.
    for (const assign of additiveAssigns) {
      walkListNodes(assign.child?.[1], lNode => {
        const initialCount = lNode.child?.length || 0;
        lNode.child = (lNode.child || []).filter(item => {
          if (item.type !== 'LITERAL' || !item.value) {
            return true;
          }
          const resolved = resolveDep(item.value);
          if (unusedDepsSet.has(resolved)) {
            return false;
          }
          existingDeps.add(resolved);
          return true;
        });
        if (lNode.child.length !== initialCount) {
          modified = true;
        }
      });
    }

    if (modified && options.missingDeps.length === 0) {
      removeEmptyTopLevelAssignments(block, targetProperty);
    }

    // Append missing deps to a top-level target assignment.
    if (options.missingDeps.length > 0) {
      const topLevelDepsAssigns = findAssignments(
          block.child || [],
          targetProperty,
          /* recursive= */ false,
      );
      const topLevelAdditiveAssigns = topLevelDepsAssigns.filter(
          a => a.value === '=' || a.value === '+=',
      );
      let targetAssign = [...topLevelAdditiveAssigns].sort(
          compareAssignmentPriority,
          )[0];
      let listNode = targetAssign ? findFirstListNode(targetAssign.child?.[1]) : undefined;

      if (!listNode) {
        const op = topLevelDepsAssigns.length > 0 ? '+=' : '=';
        targetAssign = createAstNode.assignment(
            targetProperty,
            createAstNode.list(),
            op,
        );
        block.child = block.child || [];
        block.child.push(targetAssign);
        listNode = findFirstListNode(targetAssign.child?.[1]) as GnAstNode;
      }

      for (const rawDep of options.missingDeps) {
        const dep = unquoteFromGn(rawDep);
        if (!dep) {
          continue;
        }
        const resolved = resolveDep(dep);
        if (!resolved || existingDeps.has(resolved)) {
          continue;
        }
        existingDeps.add(resolved);

        const relDep = GnLabel.formatRelativeDep(dep, currentDir, this.rootDir);
        listNode.child = listNode.child || [];
        listNode.child.push(createAstNode.stringLiteral(relDep));
        modified = true;
      }
    }

    if (modified) {
      this.init();
    }
    return modified;
  }

  /**
   * Rebuilds and writes formatted GN content from AST using `gn format --read-tree=json`.
   */
  async writeGnFile(): Promise<boolean> {
    return await new Promise(resolve => {
      const child = spawn(getGnBinary(this.rootDir), [
        'format',
        '--read-tree=json',
        this.filePath,
      ]);
      let stdout = '';

      child.on('error', () => {
        resolve(false);
      });

      child.stdin.on('error', () => {
        resolve(false);
      });

      child.stdout.on('data', (data: Buffer) => {
        stdout += data.toString();
      });

      child.on('close', (code: number) => {
        if (code !== 0) {
          resolve(false);
        } else {
          resolve(stdout.includes('Wrote rebuilt from json to'));
        }
      });

      child.stdin.write(JSON.stringify(this.ast));
      child.stdin.end();
    });
  }
}
