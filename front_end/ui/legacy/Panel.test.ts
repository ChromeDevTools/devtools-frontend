// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';

import {html, render} from '../lit/lit.js';

import * as UI from './legacy.js';

const PANEL_NAME = 'test-panel';

describe('Panel', () => {
  afterEach(() => {
    // The `Panel` constructor registers itself in the legacy `UI.panels` global.
    const legacyUI = Reflect.get(globalThis, 'UI') as {panels?: Record<string, unknown>} | undefined;
    delete legacyUI?.panels?.[PANEL_NAME];
  });

  describe('Panel', () => {
    it('configures the panel element', () => {
      const panel = new UI.Panel.Panel(PANEL_NAME);

      assert.strictEqual(panel.name, PANEL_NAME);
      assert.isTrue(panel.element.classList.contains('panel'));
      assert.isTrue(panel.element.classList.contains(PANEL_NAME));
      assert.strictEqual(panel.element.getAttribute('aria-label'), PANEL_NAME);
      assert.strictEqual(panel.element.getAttribute('jslog'), 'Panel; context: test-panel; track: resize');
    });

    it('keeps the panel configuration when a subclass renders into its content element', () => {
      const panel = new UI.Panel.Panel(PANEL_NAME);

      render(html`<span>Content</span>`, panel.contentElement);

      assert.strictEqual(panel.contentElement.textContent, 'Content');
      assert.isTrue(panel.element.classList.contains('panel'));
      assert.isTrue(panel.element.classList.contains(PANEL_NAME));
      assert.strictEqual(panel.element.getAttribute('aria-label'), PANEL_NAME);
      assert.strictEqual(panel.element.getAttribute('jslog'), 'Panel; context: test-panel; track: resize');
    });

    it('puts the content into the shadow DOM if requested', () => {
      const panel = new UI.Panel.Panel(PANEL_NAME, /* useShadowDom=*/ true);

      assert.exists(panel.element.shadowRoot);
      assert.notStrictEqual(panel.contentElement, panel.element);
      assert.isTrue(panel.element.classList.contains('panel'));
      assert.strictEqual(panel.element.getAttribute('aria-label'), PANEL_NAME);
    });
  });
});
