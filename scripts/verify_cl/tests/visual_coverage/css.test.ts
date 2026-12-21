// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {classifyCssBlock, inlineDeadVarFallbacks, stripCssComments} from '../../checks/visual_coverage/css.ts';

import {block} from './helpers.ts';

describe('visual-coverage', () => {
  describe('classifyCssBlock', () => {
    it('keeps universal selectors while stripping comment continuation lines', async () => {
      assert.strictEqual(stripCssComments('* {\n  box-sizing: border-box;\n}').trim(),
                         '* {\n  box-sizing: border-box;\n}');
      assert.strictEqual(stripCssComments('  * explains the rule\n.a {').trim(), '.a {');
      assert.strictEqual(stripCssComments('.a { /* start').trim(), '.a {');
      assert.strictEqual(stripCssComments('end */ .b {').trim(), '.b {');
      assert.strictEqual(await classifyCssBlock(block([], ['* {', '  margin: 0;', '}'])), 'visual');
      assert.strictEqual(await classifyCssBlock(block(['.a {'], ['.a,', '*::before {'])), 'visual');
    });

    it('treats removing a layer of a multi-line value as visual', async () => {
      assert.strictEqual(
          await classifyCssBlock(block(['  box-shadow: 0 0 1px red,', '    0 0 2px blue,', '    0 0 3px green;'],
                                       ['  box-shadow: 0 0 1px red,', '    0 0 3px green;'])),
          'visual');
    });

    it('treats text that parses to nothing, such as one line of a multi-line value, as visual', async () => {
      assert.strictEqual(await classifyCssBlock(block(['    0 0 2px blue,'], [])), 'visual');
    });

    it('treats unparsed text next to a parsed declaration as visual', async () => {
      assert.strictEqual(await classifyCssBlock(block(['    0 2px 6px var(--sys-color-shadow);', '  padding:4px;'],
                                                      ['    0 2px 6px red;', '  padding: 4px;'])),
                         'visual');
      assert.strictEqual(await classifyCssBlock(block(['  padding:4px;', '    0 2px 6px blue;'],
                                                      ['  padding: 4px;', '    0 2px 6px red;'])),
                         'visual');
      assert.strictEqual(await classifyCssBlock(block(['    0 2px 6px blue,', '  padding:4px;'],
                                                      ['    0 2px 6px red,', '  padding: 4px;'])),
                         'visual');
      assert.strictEqual(await classifyCssBlock(block(['  color:red;'], ['  color: red;'])), 'whitespace-only');
    });

    it('treats blocks with a brace whose partner is outside the block as visual', async () => {
      // Removing an `@media` wrapper, moving a `}`, merging two rules.
      assert.strictEqual(await classifyCssBlock(block(['@media (width < 300px) {'], [])), 'visual');
      assert.strictEqual(await classifyCssBlock(block(['}'], [])), 'visual');
      assert.strictEqual(await classifyCssBlock(block([], ['}'])), 'visual');
      assert.strictEqual(await classifyCssBlock(block(['}', '.b {'], [])), 'visual');
      assert.strictEqual(await classifyCssBlock(block(['  .b { margin: 0; }', '}'], ['}', '.b { margin: 0; }'])),
                         'visual');
      assert.strictEqual(
          await classifyCssBlock(block(['.a {', '  color: red;', '}', '.b {'], ['.a {', '  color: red;'])), 'visual');
      assert.strictEqual(await classifyCssBlock(block(['.a {'], [])), 'visual');
      assert.strictEqual(await classifyCssBlock(block(['.a,', '.b {'], ['.a {', '  color: red;'])), 'visual');
      // Erring on the side of a notice: even a whitespace fix on a `}` line counts.
      assert.strictEqual(await classifyCssBlock(block(['  }'], ['}'])), 'visual');
    });

    it('allows editing the selector list right before a kept `{`', async () => {
      assert.strictEqual(await classifyCssBlock(block(['.a,', '.b {'], ['.b {'])), 'subtractive');
      assert.strictEqual(await classifyCssBlock(block(['.a {'], ['.b {'])), 'visual');
    });

    it('ignores braces inside strings', async () => {
      assert.strictEqual(await classifyCssBlock(block(['  content:"}";'], ['  content: "}";'])), 'whitespace-only');
      assert.strictEqual(await classifyCssBlock(block(['.a::after { content: "}"; }'], [])), 'deletion-only');
      assert.strictEqual(await classifyCssBlock(block(['.a::after { content: "{"; }'], [])), 'deletion-only');
    });

    it('treats removing whole rules as non-visual', async () => {
      assert.strictEqual(await classifyCssBlock(block(['@keyframes x {', '  from { opacity: 0%; }', '}'], [])),
                         'deletion-only');
    });

    it('treats removing declarations from a rule that stays as visual', async () => {
      assert.strictEqual(await classifyCssBlock(block(['  height: 20px;'], [])), 'visual');
      assert.strictEqual(await classifyCssBlock(block(['  color: red;', '  height: 20px;'], ['  color: red;'])),
                         'visual');
      assert.strictEqual(await classifyCssBlock(block(['.a { color: red; height: 20px; }'], ['.a { color: red; }'])),
                         'visual');
      assert.strictEqual(
          await classifyCssBlock(block(['.a, .b { color: red; height: 20px; }'], ['.a { color: red; }'])), 'visual');
    });

    it('binds every selector of a multi-line selector list to its block', async () => {
      assert.strictEqual(
          await classifyCssBlock(block(['.a,', '.x { color: red; }', '.b { margin: 0; }'], ['.a { margin: 0; }'])),
          'visual');
    });

    it('treats comment-only additions and whitespace edits as non-visual', async () => {
      assert.strictEqual(await classifyCssBlock(block([], ['/* explain */'])), 'whitespace-only');
      assert.strictEqual(await classifyCssBlock(block(['  color:red;'], ['  color: red;'])), 'whitespace-only');
    });

    it('treats selector-list removals as non-visual', async () => {
      assert.strictEqual(await classifyCssBlock(block(['.affected-resources-label,', '.resolutions-label {'],
                                                      ['.affected-resources-label {'])),
                         'subtractive');
    });

    it('treats fallback inlining as visual by default, when nothing says the property is unset', async () => {
      assert.strictEqual(await classifyCssBlock(block(['  color: var(--maybe-set, red);'], ['  color: red;'])),
                         'visual');
    });

    it('treats inlining fallbacks of unset custom properties as non-visual', async () => {
      assert.strictEqual(
          await classifyCssBlock(block(['  padding: var(--issue-link-padding, var(--sys-size-3) 0 0 0);'],
                                       ['  padding: var(--sys-size-3) 0 0 0;']),
                                 async () => true),
          'dead-custom-property-fallback');
    });

    it('treats fallback inlining as visual when the custom property is still assigned', async () => {
      const isDead = async (name: string) => name !== '--override-menu-background-color';
      assert.strictEqual(
          await classifyCssBlock(
              block(['  background-color: var(--override-menu-background-color, var(--sys-color-base));'],
                    ['  background-color: var(--sys-color-base);']),
              isDead),
          'visual');
    });

    it('treats comment-only edits as whitespace-only', async () => {
      assert.strictEqual(await classifyCssBlock(block(['/* old */'], ['/* new */'])), 'whitespace-only');
    });

    it('treats reformatting a declaration with an unset custom property as whitespace-only', async () => {
      assert.strictEqual(
          await classifyCssBlock(block(['  color:var(--dead, red);'], ['  color: var(--dead, red); /* note */']),
                                 async () => true),
          'whitespace-only');
    });

    it('does not inline a var() whose closing parenthesis is outside the block', async () => {
      assert.strictEqual(await inlineDeadVarFallbacks('padding: var(--x, 4px', async () => true),
                         'padding: var(--x, 4px');
    });

    it('treats moving declarations between rules as visual', async () => {
      assert.strictEqual(await classifyCssBlock(block(['.a { color: red; }', '.b { margin: 0; }'],
                                                      ['.a { margin: 0; }', '.b { color: red; }'])),
                         'visual');
    });

    it('treats reordering declarations as visual', async () => {
      assert.strictEqual(await classifyCssBlock(block(['  padding: 0;', '  padding-left: 4px;'],
                                                      ['  padding-left: 4px;', '  padding: 0;'])),
                         'visual');
    });

    it('treats moving a declaration into another rule at the same depth as visual', async () => {
      assert.strictEqual(
          await classifyCssBlock(block(['.a { color: red; }', '.b { margin: 0; }'], ['.a { color: red; margin: 0; }'])),
          'visual');
    });

    it('treats replacing a rule body with a deleted rule\'s declaration as visual', async () => {
      assert.strictEqual(
          await classifyCssBlock(block(['.a { color: red; }', '.b { margin: 0; }'], ['.a { margin: 0; }'])), 'visual');
    });

    it('treats removing a selector inside :not() as visual', async () => {
      assert.strictEqual(await classifyCssBlock(block([':not(.a, .b, .c) {'], [':not(.a, .c) {'])), 'visual');
    });

    it('does not inline a nested var() whose outer parenthesis is outside the block', async () => {
      assert.strictEqual(await inlineDeadVarFallbacks('padding: var(--x, var(--y)', async () => true),
                         'padding: var(--x, var(--y)');
    });

    it('treats moving a declaration out of an @media block as visual', async () => {
      assert.strictEqual(
          await classifyCssBlock(block(['.a { color: red; }', '@media (width < 300px) {', '  .b { margin: 0; }', '}'],
                                       ['.a { color: red; margin: 0; }'])),
          'visual');
    });

    it('flags changed values, new declarations, and new selectors as visual', async () => {
      assert.strictEqual(await classifyCssBlock(block(['  margin: 0 4px;'], ['  margin: 0;'])), 'visual');
      assert.strictEqual(await classifyCssBlock(block([], ['  line-height: var(--sys-typescale-body4-line-height);'])),
                         'visual');
      assert.strictEqual(await classifyCssBlock(block(['.a {'], ['.a,', '.b {'])), 'visual');
      assert.strictEqual(await classifyCssBlock(block(['  color: var(--a, red);'], ['  color: var(--b, red);'])),
                         'visual');
    });
  });
});
