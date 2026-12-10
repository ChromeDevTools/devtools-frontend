// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {codeOnly, scanTypeScript} from '../../checks/visual_coverage/ts_scanner.ts';

/** Returns the code of `source` with comments and literals removed, one entry per line. */
function codeLines(source: string): string[] {
  return codeOnly(source, scanTypeScript(source)).split('\n').map(line => line.replace(/\s+/g, ' ').trim());
}

describe('visual-coverage', () => {
  describe('scanTypeScript', () => {
    it('separates code from comments and string literals', () => {
      assert.deepEqual(codeLines('a = \'x\'; // c\nb = "y" /* d */ + 1;'), ['a = ;', 'b = + 1;']);
    });

    it('does not let quotes in regex literals open strings', () => {
      assert.deepEqual(codeLines('s.replace(/\'/g, x);\nf(1);'), ['s.replace( g, x);', 'f(1);']);
    });

    it('ends unterminated strings at the end of the line', () => {
      assert.deepEqual(codeLines('a = \'oops\nf(1);'), ['a =', 'f(1);']);
    });

    it('keeps code inside ${...} and ignores backticks in its strings', () => {
      assert.deepEqual(codeLines('t = `a ${x.replace(\'`\', \'\')} b`;\nf(1);'), ['t = ${x.replace( , )} ;', 'f(1);']);
    });

    it('handles apostrophes in nested templates', () => {
      const source = 'html`${cond ? html`<p>Don\'t</p>` : \'\'}`;\nf(1);';
      assert.deepEqual(codeLines(source), ['html ${cond ? html : } ;', 'f(1);']);
    });

    it('does not read template tags or regex context from comments', () => {
      const source = '// Render html\n`plain`;\nreturn /* c */ /\'/.test(s);\nf(1);';
      assert.deepEqual(scanTypeScript(source).templates.map(t => t.tag), ['']);
      assert.deepEqual(codeLines(source).slice(2), ['return .test(s);', 'f(1);']);
    });

    it('does not report keywords before untagged templates as tags', () => {
      assert.deepEqual(scanTypeScript('return `a`;\nthrow `b`;').templates.map(t => t.tag), ['', '']);
    });

    it('does not end a regex at a slash inside a character class', () => {
      assert.deepEqual(codeLines('r = /[/\']/g;\nf(1);'), ['r = g;', 'f(1);']);
    });

    it('tracks nested braces inside ${...} expressions', () => {
      const source = 'x = html`<p class=${classMap({a: {b: \'}\'}})}>`;\nf(1);';
      assert.deepEqual(codeLines(source), ['x = html ${classMap({a: {b: }})} ;', 'f(1);']);
      assert.deepEqual(scanTypeScript(source).templates, [{tag: 'html', startLine: 1, endLine: 1}]);
    });

    it('reads a slash after keywords such as case or yield as a regex', () => {
      assert.deepEqual(codeLines('case /\'/:\nyield /"/;\nf(1);'), ['case :', 'yield ;', 'f(1);']);
    });

    it('handles escaped quotes inside strings', () => {
      assert.deepEqual(codeLines('a = \'it\\\'s\' + "say \\"hi\\"";\nf(1);'), ['a = + ;', 'f(1);']);
    });

    it('treats a slash after an identifier as division', () => {
      assert.deepEqual(codeLines('b = c / d / e;'), ['b = c / d / e;']);
    });

    it('reports templates with their tags and lines, nested ones first', () => {
      const source = 'x = html`\n  ${items.map(i => svg`<g></g>`)}\n`;\ny = `plain`;';
      assert.deepEqual(scanTypeScript(source).templates, [
        {tag: 'svg', startLine: 2, endLine: 2},
        {tag: 'html', startLine: 1, endLine: 3},
        {tag: '', startLine: 4, endLine: 4},
      ]);
    });
  });
});
