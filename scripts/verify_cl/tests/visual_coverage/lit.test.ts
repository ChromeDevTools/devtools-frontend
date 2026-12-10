// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {classifyLitBlock, isDirectiveWrapperOnly} from '../../checks/visual_coverage/lit.ts';

describe('visual-coverage', () => {
  describe('classifyLitBlock', () => {
    it('reports no template change when neither side touches a template', async () => {
      assert.strictEqual(await classifyLitBlock([], []), 'no-template-change');
    });

    it('treats jslog-only edits as non-visual', async () => {
      assert.strictEqual(
          await classifyLitBlock(['  <div class="row">'],
                                 ['  <div class="row" jslog=${VisualLogging.item(\'row\').track({click: true})}>']),
          'jslog-or-data-attribute');
    });

    it('treats data-* attribute-only edits as non-visual', async () => {
      assert.strictEqual(
          await classifyLitBlock(['  <span class="x" data-old=${a}>'], ['  <span class="x" data-anchor="b">']),
          'jslog-or-data-attribute');
    });

    it('treats UIStrings reference swaps as non-visual', async () => {
      assert.strictEqual(await classifyLitBlock(['  <span>${i18nString(UIStrings.oldLabel)}</span>'],
                                                ['  <span>${i18nString(UIStrings.newLabel)}</span>']),
                         'uistrings-reference');
    });

    it('treats inlined dead custom property fallbacks in inline styles as non-visual', async () => {
      assert.strictEqual(
          await classifyLitBlock(['<devtools-icon style="width: var(--issue-link-icon-size, 16px); height: 16px">'],
                                 ['<devtools-icon style="width: 16px; height: 16px">'], async () => true),
          'dead-custom-property-fallback');
    });

    it('treats fallback inlining in inline styles as visual by default', async () => {
      assert.strictEqual(await classifyLitBlock(['<span style="color: var(--sys-color-primary, black)">'],
                                                ['<span style="color: black">']),
                         'visual');
    });

    it('recognizes markup re-wrapped in a keyed Lit directive as non-visual', () => {
      assert.isTrue(isDirectiveWrapperOnly(
          ['        <button title=${t}', '                ?disabled=${d}>', '        </button>'], [
            '        ${repeat([this.#ctx], ctx => ctx, () => html`',
            '          <button title=${t}',
            '                  ?disabled=${d}>',
            '          </button>',
            '        `)}',
          ]));
      assert.isFalse(
          isDirectiveWrapperOnly(['<span>${x}</span>'], ['${repeat(xs, x => html`<span class="b">${x}</span>`)}']));
      assert.isFalse(isDirectiveWrapperOnly(['<span>${x}</span>'], ['<div>', '<span>${x}</span>', '</div>']));
      assert.isFalse(isDirectiveWrapperOnly([], ['${repeat(xs, x => html`<span>${x}</span>`)}']));
      // Inserting a brand-new directive call into an unchanged template is visual.
      assert.isFalse(
          isDirectiveWrapperOnly(['<div>', '<span>a</span>', '</div>'],
                                 ['<div>', '<span>a</span>', '${repeat(items, i => i, renderItem)}', '</div>']));
    });

    it('does not mistake a directive key argument for the wrapped markup', () => {
      assert.isFalse(
          isDirectiveWrapperOnly(['<div>${items}</div>'], ['<div>${repeat(items, i => i, renderItem)}</div>']));
      assert.isFalse(isDirectiveWrapperOnly(['<div>${id}</div>'], ['<div>${keyed(id, this.#renderNew())}</div>']));
    });

    it('treats a condition or text before the directive as visual', () => {
      assert.isFalse(isDirectiveWrapperOnly(['<div><span>a</span></div>'],
                                            ['<div>${cond && keyed(k, html`<span>a</span>`)}</div>']));
      assert.isFalse(isDirectiveWrapperOnly(['<div><span>a</span></div>'],
                                            ['<div>Warning: ${keyed(k, html`<span>a</span>`)}</div>']));
    });

    it('accepts a value passed straight to a directive', () => {
      assert.isTrue(isDirectiveWrapperOnly(['<div>${x}</div>'], ['<div>${keyed(k, x)}</div>']));
    });

    it('treats a value wrapped in another call inside the directive as visual', () => {
      for (const wrapped of ['${keyed(k, wrap(x))}', '${repeat(items, i => i, x => renderDifferent(x))}']) {
        assert.isFalse(isDirectiveWrapperOnly(['<div>${x}</div>'], [`<div>${wrapped}</div>`]), wrapped);
      }
    });

    it('treats text, interpolations or conditions inside the directive template as visual', () => {
      for (const wrapped
               of ['${keyed(k, html`Warning: <span>a</span>`)}', '${keyed(k, html`${this.#header()}<span>a</span>`)}',
                   '${keyed(k, cond && html`<span>a</span>`)}']) {
        assert.isFalse(isDirectiveWrapperOnly(['<div><span>a</span></div>'], [`<div>${wrapped}</div>`]), wrapped);
      }
    });

    it('treats a template literal wrapped in another call or expression inside the directive as visual', () => {
      for (const wrapped
               of ['${keyed(k, when(cond, () => html`<span>a</span>`))}',
                   '${cache(renderDialog(html`<span>a</span>`))}', '${keyed(k, prefix + html`<span>a</span>`)}']) {
        assert.isFalse(isDirectiveWrapperOnly(['<div><span>a</span></div>'], [`<div>${wrapped}</div>`]), wrapped);
      }
    });

    it('flags class, element, and structural edits as visual', async () => {
      assert.strictEqual(await classifyLitBlock(['<div class="a">'], ['<div class="b">']), 'visual');
      assert.strictEqual(await classifyLitBlock([], ['<devtools-icon name="info"></devtools-icon>']), 'visual');
      assert.strictEqual(await classifyLitBlock(['<span>${x}</span>'], []), 'visual');
    });
  });
});
