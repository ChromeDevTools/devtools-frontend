// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';

import {assertScreenshot, doubleRaf, renderElementIntoDOM} from '../../../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';
import * as UI from '../../legacy.js';

import * as InlineEditor from './inline_editor.js';

describe('SwatchPopoverHelper', () => {
  setupLocaleHooks();

  let container: HTMLDivElement;
  let previousGlassPaneContainer: Element|undefined;
  let popoverHelper: InlineEditor.SwatchPopoverHelper.SwatchPopoverHelper|undefined;

  beforeEach(() => {
    previousGlassPaneContainer = UI.GlassPane.GlassPane.container(document);
    container = document.createElement('div');
    container.style.width = '100%';
    container.style.height = '100%';
    renderElementIntoDOM(container, {includeCommonStyles: true, width: 500, height: 400});
    UI.GlassPane.GlassPane.setContainer(container);
  });

  afterEach(() => {
    popoverHelper?.hide();
    popoverHelper = undefined;
    UI.GlassPane.GlassPane.setContainer(previousGlassPaneContainer ?? document.body);
  });

  it('renders an inline editor popover with design system typography', async () => {
    const anchor = document.createElement('div');
    anchor.style.width = '16px';
    anchor.style.height = '16px';
    container.appendChild(anchor);

    const editor = new InlineEditor.PositionAreaEditor.PositionAreaEditor();
    const area = InlineEditor.PositionAreaEditor.parsePositionArea('top span-left');
    assert.exists(area);
    editor.area = area;

    popoverHelper = new InlineEditor.SwatchPopoverHelper.SwatchPopoverHelper();
    popoverHelper.show(editor, anchor);
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();

    assert.isTrue(popoverHelper.isShowing(editor));
    await assertScreenshot('inline_editor/swatch_popover_helper.png');
  });
});
