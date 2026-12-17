// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {createRequire} from 'node:module';
import type ts from 'typescript';

export type OperatorKind = 'logical'|'comparison'|'nullish-coalescing'|'statement-removal'|'unary';

export interface Mutant {
  file: string;
  line: number;
  column: number;
  operator: OperatorKind;
  description: string;
  start: number;
  end: number;
  original: string;
  replacement: string;
}

interface MutationContext {
  tsModule: typeof ts;
  sourceFile: ts.SourceFile;
  textOf: (node: ts.Node) => string;
  emit: (
      target: ts.Node,
      operator: OperatorKind,
      description: string,
      replacement: string,
      scope?: {start: number, end: number},
      ) => void;
}

const ARID_CALL_NAME_PATTERN = /^(?:assert|checkExhaustive|debugLog)/;

let typescript: typeof ts|undefined;

function loadTypeScript(): typeof ts {
  typescript ??= createRequire(import.meta.url)('typescript') as typeof ts;
  return typescript;
}

function isTypeOnlyNode(tsModule: typeof ts, node: ts.Node): boolean {
  if (tsModule.isTypeNode(node) || tsModule.isInterfaceDeclaration(node) || tsModule.isTypeAliasDeclaration(node) ||
      tsModule.isImportDeclaration(node) || tsModule.isExportDeclaration(node)) {
    return true;
  }
  return tsModule.canHaveModifiers(node) &&
      (tsModule.getModifiers(node)?.some(modifier => modifier.kind === tsModule.SyntaxKind.DeclareKeyword) ?? false);
}

/**
 * Skips calls whose arguments belong to logging, runtime assertions, exhaustiveness checks,
 * or UMA metrics so non-behavioral diagnostic code does not produce noisy surviving mutants.
 */
function isAridCall(tsModule: typeof ts, node: ts.CallExpression): boolean {
  const callee = node.expression;
  if (tsModule.isIdentifier(callee)) {
    return ARID_CALL_NAME_PATTERN.test(callee.text);
  }
  if (!tsModule.isPropertyAccessExpression(callee)) {
    return false;
  }
  if (ARID_CALL_NAME_PATTERN.test(callee.name.text)) {
    return true;
  }
  const receiver = callee.expression;
  if (tsModule.isIdentifier(receiver) && receiver.text === 'console') {
    return true;
  }
  return tsModule.isPropertyAccessExpression(receiver) && tsModule.isIdentifier(receiver.expression) &&
      receiver.expression.text === 'Host' && receiver.name.text === 'userMetrics';
}

/**
 * Wraps a branch replacement in parentheses when replacing a concise arrow body or
 * expression statement with an expression starting with `{` (for example,
 * `() => ok ? {a: 1} : {b: 2}` to `() => ({a: 1})`), avoiding syntax errors and silent
 * labeled-block misparsing.
 */
function formatBranchReplacement(ctx: MutationContext, expr: ts.Expression, replacedNode: ts.Node): string {
  const {tsModule, sourceFile, textOf} = ctx;
  const text = textOf(expr);
  if (!text.startsWith('{')) {
    return text;
  }
  const replacedStart = replacedNode.getStart(sourceFile);
  for (let current: ts.Node = replacedNode; current.parent; current = current.parent) {
    const ancestor = current.parent;
    if ((tsModule.isArrowFunction(ancestor) && ancestor.body === current && !tsModule.isBlock(current)) ||
        tsModule.isExpressionStatement(ancestor)) {
      return `(${text})`;
    }
    if (ancestor.getStart(sourceFile) !== replacedStart) {
      break;
    }
  }
  return text;
}

function hasAnyLineInRange(lines: ReadonlySet<number>, startLine: number, endLine: number): boolean {
  for (let line = startLine; line <= endLine; line++) {
    if (lines.has(line)) {
      return true;
    }
  }
  return false;
}

function collectLogicalMutants(ctx: MutationContext, node: ts.Node): void {
  const {tsModule, sourceFile, emit} = ctx;
  const {SyntaxKind: SK} = tsModule;

  if (tsModule.isBinaryExpression(node)) {
    const kind = node.operatorToken.kind;
    if (kind === SK.AmpersandAmpersandToken || kind === SK.BarBarToken) {
      const [from, to] = kind === SK.AmpersandAmpersandToken ? ['&&', '||'] : ['||', '&&'];
      const scope = {start: node.getStart(sourceFile), end: node.getEnd()};
      emit(node.operatorToken, 'logical', `Replace "${from}" with "${to}"`, to, scope);
      emit(node, 'logical', `Replace "${from}" with left operand`, formatBranchReplacement(ctx, node.left, node),
           scope);
      emit(node, 'logical', `Replace "${from}" with right operand`, formatBranchReplacement(ctx, node.right, node),
           scope);
    }
    return;
  }

  if (tsModule.isIfStatement(node)) {
    if (node.expression.kind !== SK.TrueKeyword && node.expression.kind !== SK.FalseKeyword) {
      const scope = {start: node.getStart(sourceFile), end: node.expression.getEnd()};
      emit(node.expression, 'logical', 'Replace if condition with true', 'true', scope);
      emit(node.expression, 'logical', 'Replace if condition with false', 'false', scope);
    }
    return;
  }

  if (tsModule.isConditionalExpression(node)) {
    emit(node, 'logical', 'Replace ternary with consequent branch', formatBranchReplacement(ctx, node.whenTrue, node));
    emit(node, 'logical', 'Replace ternary with alternate branch', formatBranchReplacement(ctx, node.whenFalse, node));
  }
}

const COMPARISON_REPLACEMENTS: ReadonlyMap<string, readonly string[]> = new Map([
  ['===', ['!==']],
  ['!==', ['===']],
  ['==', ['!=']],
  ['!=', ['==']],
  ['<', ['<=', '>']],
  ['<=', ['<', '>=']],
  ['>', ['>=', '<']],
  ['>=', ['>', '<=']],
]);

function collectComparisonMutants(ctx: MutationContext, node: ts.Node): void {
  const {tsModule, sourceFile, textOf, emit} = ctx;
  if (!tsModule.isBinaryExpression(node)) {
    return;
  }
  const from = textOf(node.operatorToken);
  const replacements = COMPARISON_REPLACEMENTS.get(from);
  if (!replacements) {
    return;
  }
  const scope = {start: node.getStart(sourceFile), end: node.getEnd()};
  for (const replacement of replacements) {
    emit(node.operatorToken, 'comparison', `Replace "${from}" with "${replacement}"`, replacement, scope);
  }
}

function collectNullishCoalescingMutants(ctx: MutationContext, node: ts.Node): void {
  const {tsModule, sourceFile, emit} = ctx;
  if (!tsModule.isBinaryExpression(node)) {
    return;
  }
  const {SyntaxKind: SK} = tsModule;
  const kind = node.operatorToken.kind;
  if (kind === SK.QuestionQuestionToken) {
    emit(node, 'nullish-coalescing', 'Replace "??" with left operand', formatBranchReplacement(ctx, node.left, node));
    emit(node, 'nullish-coalescing', 'Replace "??" with right operand', formatBranchReplacement(ctx, node.right, node));
  } else if (kind === SK.QuestionQuestionEqualsToken) {
    emit(node.operatorToken, 'nullish-coalescing', 'Replace "??=" with "="', '=',
         {start: node.getStart(sourceFile), end: node.getEnd()});
  }
}

function containsBlock(tsModule: typeof ts, node: ts.Node): boolean {
  if (tsModule.isBlock(node)) {
    return true;
  }
  return tsModule.forEachChild(node, child => containsBlock(tsModule, child) ? true : undefined) === true;
}

/**
 * Removes side-effect expression statements inside blocks and switch clauses.
 *
 * Restricts removal to `Block`, `CaseClause`, and `DefaultClause` parents so an empty
 * replacement stays syntactically valid and skips module-level registrations. Skips
 * statements containing nested blocks so edits inside multi-line callbacks mutate the
 * inner statements rather than deleting the enclosing call. Checks `isAridCall`
 * explicitly because traversal runs operators on `ExpressionStatement` before recursing
 * into its child `CallExpression`.
 */
function collectStatementRemovalMutants(ctx: MutationContext, node: ts.Node): void {
  const {tsModule, emit} = ctx;
  if (!tsModule.isExpressionStatement(node)) {
    return;
  }
  if (!tsModule.isBlock(node.parent) && !tsModule.isCaseOrDefaultClause(node.parent)) {
    return;
  }
  if (tsModule.isStringLiteral(node.expression) || containsBlock(tsModule, node.expression)) {
    return;
  }
  let expr: ts.Expression = node.expression;
  while (tsModule.isAwaitExpression(expr) || tsModule.isVoidExpression(expr)) {
    expr = expr.expression;
  }
  if (tsModule.isCallExpression(expr) &&
      (expr.expression.kind === tsModule.SyntaxKind.SuperKeyword || isAridCall(tsModule, expr))) {
    return;
  }
  emit(node, 'statement-removal', 'Remove expression statement', '');
}

/**
 * Removes logical negation (`!`) outside direct branch and loop conditions.
 */
function collectUnaryMutants(ctx: MutationContext, node: ts.Node): void {
  const {tsModule, emit} = ctx;
  const {SyntaxKind: SK} = tsModule;
  if (!tsModule.isPrefixUnaryExpression(node) || node.operator !== SK.ExclamationToken) {
    return;
  }
  const {parent} = node;
  // Skip the inner `!` of `!!x` so `!!x => !x` is emitted once rather than producing two identical `!x` mutants.
  if (tsModule.isPrefixUnaryExpression(parent) && parent.operator === SK.ExclamationToken) {
    return;
  }
  // Skip direct `if (!x)` conditions because `logical` already covers them with `if (true)` and `if (false)`.
  if (tsModule.isIfStatement(parent) && parent.expression === node) {
    return;
  }
  // Skip direct `!x ? a : b` conditions because `logical` already covers them with consequent and alternate drops.
  if (tsModule.isConditionalExpression(parent) && parent.condition === node) {
    return;
  }
  // Skip direct loop conditions because inverting a loop guard risks a synchronous infinite loop.
  if ((tsModule.isWhileStatement(parent) && parent.expression === node) ||
      (tsModule.isDoStatement(parent) && parent.expression === node) ||
      (tsModule.isForStatement(parent) && parent.condition === node)) {
    return;
  }
  // Skip `!(a === b)` / `!(a == b)` because `comparison` already emits the equivalent inner equality flip.
  if (tsModule.isParenthesizedExpression(node.operand) && tsModule.isBinaryExpression(node.operand.expression)) {
    const opKind = node.operand.expression.operatorToken.kind;
    if (opKind === SK.EqualsEqualsEqualsToken || opKind === SK.ExclamationEqualsEqualsToken ||
        opKind === SK.EqualsEqualsToken || opKind === SK.ExclamationEqualsToken) {
      return;
    }
  }
  emit(node, 'unary', 'Remove "!"', formatBranchReplacement(ctx, node.operand, node));
}

const OPERATORS: ReadonlyArray<(ctx: MutationContext, node: ts.Node) => void> = [
  collectLogicalMutants,
  collectComparisonMutants,
  collectNullishCoalescingMutants,
  collectStatementRemovalMutants,
  collectUnaryMutants,
];

/**
 * Generates Tier 1 AST mutants scoped to `changedLines`, excluding type-only subtrees
 * and arid logging, assertion, exhaustiveness, and metrics calls.
 */
export function generateMutants(options: {
  file: string,
  sourceText: string,
  changedLines: ReadonlySet<number>,
}): Mutant[] {
  const {file, sourceText, changedLines} = options;
  if (changedLines.size === 0) {
    return [];
  }

  const tsModule = loadTypeScript();
  const sourceFile = tsModule.createSourceFile(file, sourceText, tsModule.ScriptTarget.Latest, true);
  const mutants: Mutant[] = [];

  const ctx: MutationContext = {
    tsModule,
    sourceFile,
    textOf: node => sourceText.slice(node.getStart(sourceFile), node.getEnd()),
    emit(target, operator, description, replacement, scope) {
      const start = target.getStart(sourceFile);
      const end = target.getEnd();
      const scopeStart = scope?.start ?? start;
      const scopeEnd = scope?.end ?? end;
      const scopeStartLine = sourceFile.getLineAndCharacterOfPosition(scopeStart).line + 1;
      const scopeEndLine = sourceFile.getLineAndCharacterOfPosition(Math.max(scopeStart, scopeEnd - 1)).line + 1;
      if (!hasAnyLineInRange(changedLines, scopeStartLine, scopeEndLine)) {
        return;
      }
      const {line, character} = sourceFile.getLineAndCharacterOfPosition(start);
      mutants.push({
        file,
        line: line + 1,
        column: character + 1,
        operator,
        description,
        start,
        end,
        original: sourceText.slice(start, end),
        replacement,
      });
    },
  };

  function visit(node: ts.Node): void {
    if (isTypeOnlyNode(tsModule, node)) {
      return;
    }
    if (tsModule.isCallExpression(node) && isAridCall(tsModule, node)) {
      return;
    }
    for (const collect of OPERATORS) {
      collect(ctx, node);
    }
    tsModule.forEachChild(node, visit);
  }

  visit(sourceFile);
  return mutants;
}

/**
 * Applies a single mutant's UTF-16 span replacement to `sourceText`.
 */
export function applyMutant(sourceText: string, mutant: Pick<Mutant, 'start'|'end'|'replacement'>): string {
  return `${sourceText.slice(0, mutant.start)}${mutant.replacement}${sourceText.slice(mutant.end)}`;
}
