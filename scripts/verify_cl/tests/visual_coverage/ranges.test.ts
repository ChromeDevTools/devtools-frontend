// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {
  findCssInTsRanges,
  findLitTemplateRanges,
  normalizeCode,
  skipBalanced,
} from '../../checks/visual_coverage/ranges.ts';

describe('visual-coverage', () => {
  describe('findLitTemplateRanges', () => {
    it('finds html and svg tagged templates, ignoring plain template strings and comments', () => {
      const source = [
        'const a = `not ${html} a template`;',             // 1
        '// html`commented`',                              // 2
        'render(html`',                                    // 3
        '  <div class=${cls}>',                            // 4
        '    ${items.map(i => html`<span>${i}</span>`)}',  // 5
        '  </div>`, target);',                             // 6
        'const re = /`/;',                                 // 7
        'const icon = Lit.svg`<path d="M0"/>`;',           // 8
        'const s = \'html`\';',                            // 9
      ].join('\n');
      assert.deepEqual(findLitTemplateRanges(source), [{start: 3, end: 6}, {start: 8, end: 8}]);
    });

    it('handles object literals and nested braces inside expressions', () => {
      const source = [
        'return html`',
        '  <div style=${styleMap({width: `${w}px`, height: {a: 1}.a})}',
        '  ></div>',
        '`;',
        'const x = 1;',
      ].join('\n');
      assert.deepEqual(findLitTemplateRanges(source), [{start: 1, end: 4}]);
    });
  });

  describe('findCssInTsRanges', () => {
    it('finds theme calls after regex literals with quotes', () => {
      const source = [
        'const q = s.replace(/\'/g, \'\');',    // 1
        'const t = EditorView.theme({a: 1});',  // 2
      ].join('\n');
      assert.deepEqual(findCssInTsRanges(source), [{start: 2, end: 2}]);
    });

    it('ignores theme calls in comments and strings', () => {
      const source = [
        '// EditorView.theme({ is used below',  // 1
        'const s = \'EditorView.theme(\';',     // 2
        'const t = EditorView.theme({a: 1});',  // 3
      ].join('\n');
      assert.deepEqual(findCssInTsRanges(source), [{start: 3, end: 3}]);
    });

    it('skips comments with apostrophes and escaped quotes inside theme arguments', () => {
      const source = [
        'const t = EditorView.baseTheme({',               // 1
        '  // Make sure text doesn\'t move (down.',       // 2
        '  /* a ( b */',                                  // 3
        '  \'.cm-x\': {content: \'\\\')\', margin: 0},',  // 4
        '});',                                            // 5
        'const x = f(1);',                                // 6
      ].join('\n');
      assert.deepEqual(findCssInTsRanges(source), [{start: 1, end: 5}]);
    });

    it('finds CodeMirror theme and highlight style arguments', () => {
      const source = [
        'const a = 1;',                            // 1
        'export const t = CM.EditorView.theme({',  // 2
        '  \'&.cm-editor\': {color: \'red\'},',    // 3
        '});',                                     // 4
        'const b = HighlightStyle.define([',       // 5
        '  {tag: t.keyword, color: "blue"},',      // 6
        ']);',                                     // 7
      ].join('\n');
      assert.deepEqual(findCssInTsRanges(source), [{start: 2, end: 4}, {start: 5, end: 7}]);
    });
  });

  describe('normalizeCode', () => {
    it('drops comments and whitespace but keeps // inside strings', () => {
      assert.strictEqual(normalizeCode(['a: \'http://x\', // note', '  b: 1 /* c */']), 'a:\'http://x\',b:1');
    });

    it('keeps whitespace inside strings', () => {
      assert.notStrictEqual(normalizeCode(['border: \'1px solid red\',']), normalizeCode(['border: \'1pxsolidred\',']));
    });
  });

  describe('skipBalanced', () => {
    it('skips nested brackets, block comments and quoted strings with escapes', () => {
      const source = 'f(a(b), /* ) */ \')\\\'\', ")") + x';
      assert.strictEqual(skipBalanced(source, 1, '(', ')'), source.indexOf(' + x'));
    });

    it('returns the source length for unclosed brackets, comments and strings', () => {
      for (const source of ['f(a', 'f(/* )', 'f(\')']) {
        assert.strictEqual(skipBalanced(source, 1, '(', ')'), source.length);
      }
    });
  });
});
