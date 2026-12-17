// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import {createRequire} from 'node:module';
import type ts from 'typescript';

import {applyMutant, generateMutants, type Mutant} from '../mutation/mutator.ts';

const tsModule = createRequire(import.meta.url)('typescript') as typeof ts;

function allLines(sourceText: string): Set<number> {
  return new Set(sourceText.split('\n').map((_, index) => index + 1));
}

function mutate(sourceText: string, changedLines: ReadonlySet<number> = allLines(sourceText)): Mutant[] {
  const mutants = generateMutants({file: 'sample.ts', sourceText, changedLines});
  const syntaxErrors = mutants.flatMap(mutant => {
    const mutatedSource = applyMutant(sourceText, mutant);
    const result = tsModule.transpileModule(mutatedSource, {
      reportDiagnostics: true,
      compilerOptions: {target: tsModule.ScriptTarget.ESNext},
    });
    return (result.diagnostics ?? [])
        .map(
            diagnostic =>
                `${mutant.description}: ${tsModule.flattenDiagnosticMessageText(diagnostic.messageText, '\n')}`,
        );
  });
  assert.deepEqual(syntaxErrors, []);
  return mutants;
}

function summarize(mutants: readonly Mutant[]): string[] {
  return mutants.map(m => {
    const change = m.replacement ? `${m.original} => ${m.replacement}` : m.original;
    return `${m.line} [${m.operator}]: ${m.description} | ${change}`;
  });
}

describe('mutator', () => {
  it('mutates && and || connectors and drops operands', () => {
    const source = [
      'const first = a && b;',
      'const second = a || b;',
    ].join('\n');

    assert.deepEqual(summarize(mutate(source)), [
      '1 [logical]: Replace "&&" with "||" | && => ||',
      '1 [logical]: Replace "&&" with left operand | a && b => a',
      '1 [logical]: Replace "&&" with right operand | a && b => b',
      '2 [logical]: Replace "||" with "&&" | || => &&',
      '2 [logical]: Replace "||" with left operand | a || b => a',
      '2 [logical]: Replace "||" with right operand | a || b => b',
    ]);
  });

  it('mutates if conditions to true and false while skipping boolean literals', () => {
    const source = [
      'if (ready) {}',
      'if (true) {}',
      'if (false) {}',
    ].join('\n');

    assert.deepEqual(summarize(mutate(source)), [
      '1 [logical]: Replace if condition with true | ready => true',
      '1 [logical]: Replace if condition with false | ready => false',
    ]);
  });

  it('mutates ternary expressions to each branch', () => {
    const source = 'const value = ok ? first : second;';

    assert.deepEqual(summarize(mutate(source)), [
      '1 [logical]: Replace ternary with consequent branch | ok ? first : second => first',
      '1 [logical]: Replace ternary with alternate branch | ok ? first : second => second',
    ]);
  });

  it('parenthesizes object-literal replacements in concise arrow bodies and expression statements', () => {
    const source = [
      'const fn = (ok: boolean) => ok ? {a: 1, b: 2} : {c: 3, d: 4};',
      'const single = (ok: boolean) => ok ? {a: 1} : {b: 2};',
      'const guard = (x: boolean) => x && {a: 1, b: 2};',
      'ok ? {a: 1, b: 2} : run();',
    ].join('\n');

    assert.deepEqual(summarize(mutate(source)), [
      '1 [logical]: Replace ternary with consequent branch | ok ? {a: 1, b: 2} : {c: 3, d: 4} => ({a: 1, b: 2})',
      '1 [logical]: Replace ternary with alternate branch | ok ? {a: 1, b: 2} : {c: 3, d: 4} => ({c: 3, d: 4})',
      '2 [logical]: Replace ternary with consequent branch | ok ? {a: 1} : {b: 2} => ({a: 1})',
      '2 [logical]: Replace ternary with alternate branch | ok ? {a: 1} : {b: 2} => ({b: 2})',
      '3 [logical]: Replace "&&" with "||" | && => ||',
      '3 [logical]: Replace "&&" with left operand | x && {a: 1, b: 2} => x',
      '3 [logical]: Replace "&&" with right operand | x && {a: 1, b: 2} => ({a: 1, b: 2})',
      '4 [logical]: Replace ternary with consequent branch | ok ? {a: 1, b: 2} : run() => ({a: 1, b: 2})',
      '4 [logical]: Replace ternary with alternate branch | ok ? {a: 1, b: 2} : run() => run()',
    ]);
  });

  it('emits mutants when changedLines only touches a continuation line of a multi-line expression', () => {
    const source = [
      'if (existing &&',
      '    added) {}',
      'const chain = a &&',
      '    b &&',
      '    c;',
    ].join('\n');

    assert.deepEqual(summarize(mutate(source, new Set([2, 5]))), [
      '1 [logical]: Replace if condition with true | existing &&\n    added => true',
      '1 [logical]: Replace if condition with false | existing &&\n    added => false',
      '1 [logical]: Replace "&&" with "||" | && => ||',
      '1 [logical]: Replace "&&" with left operand | existing &&\n    added => existing',
      '1 [logical]: Replace "&&" with right operand | existing &&\n    added => added',
      '4 [logical]: Replace "&&" with "||" | && => ||',
      '3 [logical]: Replace "&&" with left operand | a &&\n    b &&\n    c => a &&\n    b',
      '3 [logical]: Replace "&&" with right operand | a &&\n    b &&\n    c => c',
    ]);
  });

  it('excludes arid logging, assertion, exhaustiveness, and userMetrics calls', () => {
    const excludedSource = [
      'console.warn(a || b);',
      'Platform.assertNotNullOrUndefined(a && b);',
      'checkExhaustive(a || b);',
      'Host.userMetrics.actionTaken(ok ? 1 : 2);',
    ].join('\n');

    assert.deepEqual(mutate(excludedSource), []);

    const nonAridSource = [
      'notify(a && b);',
      'service.notify(a || b);',
    ].join('\n');

    assert.deepEqual(summarize(mutate(nonAridSource)), [
      '1 [logical]: Replace "&&" with "||" | && => ||',
      '1 [logical]: Replace "&&" with left operand | a && b => a',
      '1 [logical]: Replace "&&" with right operand | a && b => b',
      '2 [logical]: Replace "||" with "&&" | || => &&',
      '2 [logical]: Replace "||" with left operand | a || b => a',
      '2 [logical]: Replace "||" with right operand | a || b => b',
    ]);
  });

  it('ignores type-only subtrees with logical operators and unchanged lines', () => {
    const source = [
      'type T = { [a && b]: number };',
      'interface Shape { [ok ? \'a\' : \'b\']: number; }',
      'import {x} from \'./x.js\';',
      'declare const flag: { [a || b]: boolean };',
      'const typed: { [a && b]: number } = {};',
      'const runtime = x && y;',
    ].join('\n');

    assert.deepEqual(mutate(source, new Set([1, 2, 3, 4, 5])), []);
    assert.deepEqual(summarize(mutate(source, new Set([6]))), [
      '6 [logical]: Replace "&&" with "||" | && => ||',
      '6 [logical]: Replace "&&" with left operand | x && y => x',
      '6 [logical]: Replace "&&" with right operand | x && y => y',
    ]);
  });

  it('returns empty list when changedLines is empty', () => {
    assert.deepEqual(mutate('const r = a && b;', new Set()), []);
  });

  it('applies mutants via UTF-16 spans without shifting surrounding lines', () => {
    const source = [
      'const label = \'🚀 prefix\';',
      'const result = \'🎉\' && ready;',
      'const footer = \'done\';',
    ].join('\n');

    const mutants = mutate(source, new Set([2]));
    const operatorSwap = mutants.find(mutant => mutant.description === 'Replace "&&" with "||"');

    assert.isDefined(operatorSwap);
    assert.strictEqual(operatorSwap.line, 2);
    assert.strictEqual(operatorSwap.column, 21);
    assert.strictEqual(
        applyMutant(source, operatorSwap),
        [
          'const label = \'🚀 prefix\';',
          'const result = \'🎉\' || ready;',
          'const footer = \'done\';',
        ].join('\n'),
    );
  });

  it('mutates equality comparison operators', () => {
    const source = [
      'const strictEq = a === b;',
      'const strictNeq = a !== b;',
      'const looseEq = a == b;',
      'const looseNeq = a != b;',
    ].join('\n');

    assert.deepEqual(summarize(mutate(source)), [
      '1 [comparison]: Replace "===" with "!==" | === => !==',
      '2 [comparison]: Replace "!==" with "===" | !== => ===',
      '3 [comparison]: Replace "==" with "!=" | == => !=',
      '4 [comparison]: Replace "!=" with "==" | != => ==',
    ]);
  });

  it('mutates relational comparison operators with boundary and direction shifts', () => {
    const source = [
      'const lt = a < b;',
      'const lte = a <= b;',
      'const gt = a > b;',
      'const gte = a >= b;',
    ].join('\n');

    assert.deepEqual(summarize(mutate(source)), [
      '1 [comparison]: Replace "<" with "<=" | < => <=',
      '1 [comparison]: Replace "<" with ">" | < => >',
      '2 [comparison]: Replace "<=" with "<" | <= => <',
      '2 [comparison]: Replace "<=" with ">=" | <= => >=',
      '3 [comparison]: Replace ">" with ">=" | > => >=',
      '3 [comparison]: Replace ">" with "<" | > => <',
      '4 [comparison]: Replace ">=" with ">" | >= => >',
      '4 [comparison]: Replace ">=" with "<=" | >= => <=',
    ]);
  });

  it('scopes multi-line comparison expressions to any changed line', () => {
    const source = [
      'const ok = a <',
      '    b;',
      'const untouched = c === d;',
    ].join('\n');

    assert.deepEqual(summarize(mutate(source, new Set([2]))), [
      '1 [comparison]: Replace "<" with "<=" | < => <=',
      '1 [comparison]: Replace "<" with ">" | < => >',
    ]);
  });

  it('mutates nullish coalescing expressions and ignores optional chaining', () => {
    const source = [
      'const value = a ?? b;',
      'const fn = () => a ?? {x: 1};',
      'const prop = a?.b?.[0]?.();',
    ].join('\n');

    assert.deepEqual(summarize(mutate(source)), [
      '1 [nullish-coalescing]: Replace "??" with left operand | a ?? b => a',
      '1 [nullish-coalescing]: Replace "??" with right operand | a ?? b => b',
      '2 [nullish-coalescing]: Replace "??" with left operand | a ?? {x: 1} => a',
      '2 [nullish-coalescing]: Replace "??" with right operand | a ?? {x: 1} => ({x: 1})',
    ]);
  });

  it('mutates nullish coalescing assignment and scopes multi-line spans to any changed line', () => {
    const source = [
      'a ??=',
      '    b;',
      'const untouched = c ?? d;',
      'e ??= f;',
    ].join('\n');

    assert.deepEqual(summarize(mutate(source, new Set([2]))), [
      '1 [nullish-coalescing]: Replace "??=" with "=" | ??= => =',
    ]);
  });

  it('removes side-effect expression statements in blocks and switch cases', () => {
    const source = [
      'class Sub extends Base {',
      '  async run(kind: number): Promise<void> {',
      '    cache.clear();',
      '    this.flag = true;',
      '    await save();',
      '    void refresh();',
      '    super.dispose();',
      '    switch (kind) {',
      '      case 1:',
      '        handle();',
      '        break;',
      '      default:',
      '        fallback();',
      '    }',
      '  }',
      '}',
    ].join('\n');

    assert.deepEqual(summarize(mutate(source)), [
      '3 [statement-removal]: Remove expression statement | cache.clear();',
      '4 [statement-removal]: Remove expression statement | this.flag = true;',
      '5 [statement-removal]: Remove expression statement | await save();',
      '6 [statement-removal]: Remove expression statement | void refresh();',
      '7 [statement-removal]: Remove expression statement | super.dispose();',
      '10 [statement-removal]: Remove expression statement | handle();',
      '13 [statement-removal]: Remove expression statement | fallback();',
    ]);
  });

  it('skips super() constructor calls, directives, arid calls, and top-level statements', () => {
    const source = [
      'register();',
      'class Sub extends Base {',
      '  constructor(x: number) {',
      '    super(x);',
      '  }',
      '  async run(x: number): Promise<void> {',
      '    \'use strict\';',
      '    console.log(x);',
      '    debugLog(x);',
      '    await debugLog(x);',
      '    void console.warn(x);',
      '    Platform.assertNotNullOrUndefined(x);',
      '    Host.userMetrics.actionTaken(x);',
      '    return;',
      '  }',
      '}',
    ].join('\n');

    assert.deepEqual(mutate(source), []);
  });

  it('scopes multi-line expression statements to any changed line', () => {
    const source = [
      'function run() {',
      '  this.dispatch(',
      '      event);',
      '  cache.clear();',
      '}',
    ].join('\n');

    assert.deepEqual(summarize(mutate(source, new Set([3]))), [
      '2 [statement-removal]: Remove expression statement | this.dispatch(\n      event);',
    ]);
  });

  it('skips outer statement removal when an expression statement contains a block callback', () => {
    const source = [
      'function setup() {',
      '  this.register(\'save\', {',
      '    handler: () => {',
      '      this.flush();',
      '    },',
      '  });',
      '  items.forEach(item => add(item));',
      '}',
    ].join('\n');

    assert.deepEqual(summarize(mutate(source)), [
      '4 [statement-removal]: Remove expression statement | this.flush();',
      '7 [statement-removal]: Remove expression statement | items.forEach(item => add(item));',
    ]);
  });

  it('removes logical negation outside direct branch conditions', () => {
    const source = [
      'function isPending() {',
      '  return !ready;',
      '}',
      'const visible = !hidden;',
      'const filtered = items.filter(x => !x.ignored);',
      'const both = a && !b;',
      'const coerced = !!value;',
      'const grouped = x || !(a && b);',
    ].join('\n');

    assert.deepEqual(summarize(mutate(source).filter(m => m.operator === 'unary')), [
      '2 [unary]: Remove "!" | !ready => ready',
      '4 [unary]: Remove "!" | !hidden => hidden',
      '5 [unary]: Remove "!" | !x.ignored => x.ignored',
      '6 [unary]: Remove "!" | !b => b',
      '7 [unary]: Remove "!" | !!value => !value',
      '8 [unary]: Remove "!" | !(a && b) => (a && b)',
    ]);
  });

  it('skips unary negation on direct branch or loop conditions, equality comparisons, and non-null assertions', () => {
    const source = [
      'if (!ready) {}',
      'const v = !ok ? a : b;',
      'while (!done) {}',
      'do {} while (!done);',
      'for (; !done;) {}',
      'const eq = !(a === b);',
      'const loose = !(a != b);',
      'const len = value!.length;',
    ].join('\n');

    assert.deepEqual(summarize(mutate(source)), [
      '1 [logical]: Replace if condition with true | !ready => true',
      '1 [logical]: Replace if condition with false | !ready => false',
      '2 [logical]: Replace ternary with consequent branch | !ok ? a : b => a',
      '2 [logical]: Replace ternary with alternate branch | !ok ? a : b => b',
      '6 [comparison]: Replace "===" with "!==" | === => !==',
      '7 [comparison]: Replace "!=" with "==" | != => ==',
    ]);
  });

  it('scopes multi-line unary negation to any changed line', () => {
    const source = [
      'const ok = !',
      '    ready;',
      'const other = !flag;',
    ].join('\n');

    assert.deepEqual(summarize(mutate(source, new Set([2]))), [
      '1 [unary]: Remove "!" | !\n    ready => ready',
    ]);
  });
});
