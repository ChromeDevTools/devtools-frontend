// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

// These tests adopt style sheets into the document to verify detection and restoration.
/* eslint-disable @devtools/no-adopted-style-sheets */

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import {setColorScheme} from './DOMHelpers.js';
import {restoreGlobalDOMStateAfterTest, snapshotGlobalDOMState} from './DOMHooks.js';

describe('DOMHooks', () => {
  describe('restoreGlobalDOMStateAfterTest', () => {
    /**
     * Runs what the root `afterEach` hook does, then re-captures the snapshot
     * that the root hook needs when this test finishes.
     */
    function restoreAndSnapshotAgain(): string[] {
      const leftBehind = restoreGlobalDOMStateAfterTest();
      snapshotGlobalDOMState();
      return leftBehind;
    }

    /**
     * Establishes temporary baseline state for a test, then restores the clean
     * document and snapshot even if an assertion throws.
     */
    function withBaseline(setup: () => void, cleanup: () => void, fn: () => void): void {
      setup();
      snapshotGlobalDOMState();
      try {
        fn();
      } finally {
        restoreGlobalDOMStateAfterTest();
        cleanup();
        snapshotGlobalDOMState();
      }
    }

    it('reports nothing for an untouched document', () => {
      assert.deepEqual(restoreAndSnapshotAgain(), []);
    });

    it('reports and restores added and removed classes', () => {
      withBaseline(
          () => document.documentElement.classList.add('initial-class'),
          () => document.documentElement.classList.remove('initial-class'),
          () => {
            document.body.classList.add('added-by-test');
            document.documentElement.classList.remove('initial-class');

            assert.deepEqual(restoreGlobalDOMStateAfterTest(), [
              '<body> has the new class "added-by-test"',
              '<html> lost the class "initial-class"',
            ]);
            assert.isFalse(document.body.classList.contains('added-by-test'));
            assert.isTrue(document.documentElement.classList.contains('initial-class'));
          },
      );
    });

    it('reports and restores added, removed, and changed attributes', () => {
      withBaseline(
          () => {
            document.body.setAttribute('data-removed', 'yes');
            document.body.setAttribute('data-changed', 'old');
          },
          () => {
            document.body.removeAttribute('data-removed');
            document.body.removeAttribute('data-changed');
          },
          () => {
            document.body.removeAttribute('data-removed');
            document.body.setAttribute('data-changed', 'new');
            document.body.style.cursor = 'wait';
            document.documentElement.setAttribute('data-added', 'yes');

            assert.deepEqual(restoreGlobalDOMStateAfterTest(), [
              '<body> lost the attribute data-removed="yes"',
              '<body> attribute data-changed changed from "old" to "new"',
              '<body> has the new attribute style="cursor: wait;"',
              '<html> has the new attribute data-added="yes"',
            ]);
            assert.strictEqual(document.body.getAttribute('data-removed'), 'yes');
            assert.strictEqual(document.body.getAttribute('data-changed'), 'old');
            assert.strictEqual(document.body.style.cursor, '');
            assert.isFalse(document.documentElement.hasAttribute('data-added'));
          },
      );
    });

    it('ignores the empty style attribute left after clearing an inline style', () => {
      document.body.style.cursor = 'wait';
      document.body.style.cursor = '';
      assert.strictEqual(document.body.getAttribute('style'), '');

      assert.deepEqual(restoreAndSnapshotAgain(), []);
      assert.isFalse(document.body.hasAttribute('style'));
    });

    it('resets the color scheme and inactive class without reporting them', () => {
      setColorScheme('dark');
      document.body.classList.add('inactive');

      assert.deepEqual(restoreAndSnapshotAgain(), []);
      assert.isFalse(document.documentElement.classList.contains('theme-with-dark-background'));
      assert.isFalse(document.body.classList.contains('inactive'));
    });

    it('does not report the color scheme and inactive class that were set before the snapshot', () => {
      setColorScheme('dark');
      document.body.classList.add('inactive');
      snapshotGlobalDOMState();

      assert.deepEqual(restoreAndSnapshotAgain(), []);
      assert.isFalse(document.documentElement.classList.contains('theme-with-dark-background'));
      assert.isFalse(document.body.classList.contains('inactive'));
    });

    it('reports and restores added and removed head elements in order', () => {
      const first = document.createElement('style');
      const second = document.createElement('style');
      const added = document.createElement('style');
      withBaseline(
          () => document.head.append(first, second),
          () => {
            first.remove();
            second.remove();
          },
          () => {
            first.remove();
            document.head.append(added);

            assert.deepEqual(restoreGlobalDOMStateAfterTest(), [
              '<head> has a new <style> element',
              '<head> lost a <style> element',
            ]);
            assert.isFalse(added.isConnected);
            assert.strictEqual(first.nextElementSibling, second);
          },
      );
    });

    it('reports and restores reordered head elements', () => {
      const first = document.createElement('style');
      const second = document.createElement('style');
      withBaseline(
          () => document.head.append(first, second),
          () => {
            first.remove();
            second.remove();
          },
          () => {
            document.head.append(first);

            assert.deepEqual(restoreGlobalDOMStateAfterTest(), ['<head> children changed order']);
            assert.strictEqual(first.nextElementSibling, second);
          },
      );
    });

    it('reports and restores added and removed adopted style sheets', () => {
      const initial = [new CSSStyleSheet(), new CSSStyleSheet()];
      const added = new CSSStyleSheet();
      withBaseline(
          () => {
            document.adoptedStyleSheets = [...document.adoptedStyleSheets, ...initial];
          },
          () => {
            document.adoptedStyleSheets = document.adoptedStyleSheets.filter(sheet => !initial.includes(sheet));
          },
          () => {
            document.adoptedStyleSheets =
                [...document.adoptedStyleSheets.filter(sheet => !initial.includes(sheet)), added];

            assert.deepEqual(restoreGlobalDOMStateAfterTest(), [
              'document.adoptedStyleSheets has 1 new style sheet',
              'document.adoptedStyleSheets lost 2 style sheets',
            ]);
            assert.notInclude(document.adoptedStyleSheets, added);
            assert.includeMembers(document.adoptedStyleSheets, initial);
          },
      );
    });

    it('reports and restores duplicated adopted style sheets', () => {
      const first = new CSSStyleSheet();
      const second = new CSSStyleSheet();
      withBaseline(
          () => {
            document.adoptedStyleSheets = [...document.adoptedStyleSheets, first, second];
          },
          () => {
            document.adoptedStyleSheets =
                document.adoptedStyleSheets.filter(sheet => sheet !== first && sheet !== second);
          },
          () => {
            document.adoptedStyleSheets = [...document.adoptedStyleSheets, first];

            assert.deepEqual(restoreGlobalDOMStateAfterTest(),
                             ['document.adoptedStyleSheets changed order or duplicates']);
            assert.deepEqual(document.adoptedStyleSheets.slice(-2), [first, second]);
          },
      );
    });

    it('reports and restores reordered adopted style sheets', () => {
      const first = new CSSStyleSheet();
      const second = new CSSStyleSheet();
      withBaseline(
          () => {
            document.adoptedStyleSheets = [...document.adoptedStyleSheets, first, second];
          },
          () => {
            document.adoptedStyleSheets =
                document.adoptedStyleSheets.filter(sheet => sheet !== first && sheet !== second);
          },
          () => {
            document.adoptedStyleSheets = [...document.adoptedStyleSheets.slice(0, -2), second, first];

            assert.deepEqual(restoreGlobalDOMStateAfterTest(),
                             ['document.adoptedStyleSheets changed order or duplicates']);
            assert.deepEqual(document.adoptedStyleSheets.slice(-2), [first, second]);
          },
      );
    });
  });

  describe('root afterEach hook', () => {
    it('restores the document after Sinon restores a stubbed DOM method', () => {
      // The hook removes `inactive` after this test. If it ran before `sinon.restore()`, it would call
      // the stub instead and then fail this test, because the class would still be on the body.
      document.body.classList.add('inactive');
      sinon.stub(document.body.classList, 'remove');
    });
  });
});
