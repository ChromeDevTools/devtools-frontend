// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../core/sdk/sdk.js';
import {assertScreenshot, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createViewFunctionStub, type ViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as BrowserDebugger from './browser_debugger.js';

class TestSidebarPane extends BrowserDebugger.CategorizedBreakpointsSidebarPane.CategorizedBreakpointsSidebarPane {
  readonly view:
      ViewFunctionStub<typeof BrowserDebugger.CategorizedBreakpointsSidebarPane.CategorizedBreakpointsSidebarPane>;
  readonly breakpoints: SDK.CategorizedBreakpoint.CategorizedBreakpoint[];
  breakpointFromPausedDetails: SDK.CategorizedBreakpoint.CategorizedBreakpoint|null = null;

  constructor() {
    const breakpoints: SDK.CategorizedBreakpoint.CategorizedBreakpoint[] = [
      new SDK.CategorizedBreakpoint.CategorizedBreakpoint(SDK.CategorizedBreakpoint.Category.LOAD, 'different'),
      new SDK.CategorizedBreakpoint.CategorizedBreakpoint(SDK.CategorizedBreakpoint.Category.ANIMATION, 'bnimation'),
      new SDK.CategorizedBreakpoint.CategorizedBreakpoint(SDK.CategorizedBreakpoint.Category.CANVAS, 'also_animation'),
      new SDK.CategorizedBreakpoint.CategorizedBreakpoint(SDK.CategorizedBreakpoint.Category.ANIMATION, 'animation'),
    ];
    const view =
        createViewFunctionStub(BrowserDebugger.CategorizedBreakpointsSidebarPane.CategorizedBreakpointsSidebarPane);
    super(breakpoints, 'view', 'view', view);
    this.view = view;
    this.breakpoints = breakpoints;
  }

  override getBreakpointFromPausedDetails(): SDK.CategorizedBreakpoint.CategorizedBreakpoint|null {
    return this.breakpointFromPausedDetails;
  }
}

describe('CategorizedBreakpointsSidebarPane', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('sorts and groups the breakpoint', async () => {
    const pane = new TestSidebarPane();
    pane.update();
    const input = await pane.view.nextInput;
    assert.deepEqual(input.sortedCategoryNames, [
      SDK.CategorizedBreakpoint.Category.ANIMATION,
      SDK.CategorizedBreakpoint.Category.CANVAS,
      SDK.CategorizedBreakpoint.Category.LOAD,
    ]);

    assert.deepEqual(
        input.categories.get(SDK.CategorizedBreakpoint.Category.ANIMATION), [pane.breakpoints[1], pane.breakpoints[3]]);
    assert.deepEqual(input.categories.get(SDK.CategorizedBreakpoint.Category.CANVAS), [pane.breakpoints[2]]);
    assert.deepEqual(input.categories.get(SDK.CategorizedBreakpoint.Category.LOAD), [pane.breakpoints[0]]);
  });

  it('passes filterText', async () => {
    const pane = new TestSidebarPane();
    pane.update();
    const input = await pane.view.nextInput;
    assert.isNull(input.filterText);
    input.onFilterChanged('filter');
    const postInput = await pane.view.nextInput;
    assert.strictEqual(postInput.filterText, 'filter');
  });

  it('enables breakpoints', async () => {
    const pane = new TestSidebarPane();
    pane.update();
    const input = await pane.view.nextInput;
    assert.isFalse(pane.breakpoints[1].enabled());
    input.onBreakpointChange(pane.breakpoints[1], true);
    assert.isTrue(pane.breakpoints[1].enabled());
  });

  it('highlights the hit breakpoint from debugger paused details', async () => {
    const pane = new TestSidebarPane();
    pane.update();
    const input = await pane.view.nextInput;
    assert.isNull(input.highlightedItem);

    pane.breakpointFromPausedDetails = pane.breakpoints[0];

    const target = createTarget();
    UI.Context.Context.instance().setFlavor(SDK.Target.Target, target);

    const model = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(model);
    sinon.stub(model, 'debuggerPausedDetails')
        .returns(sinon.createStubInstance(SDK.DebuggerModel.DebuggerPausedDetails));

    sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView');
    pane.update();

    const postInput = await pane.view.nextInput;
    assert.strictEqual(postInput.highlightedItem, pane.breakpoints[0]);
  });

  it('toggles a single breakpoint on Space key', async () => {
    const pane = new TestSidebarPane();
    pane.update();
    const input = await pane.view.nextInput;

    // Simulate selecting a breakpoint
    input.onItemSelected(pane.breakpoints[1]);
    assert.isFalse(pane.breakpoints[1].enabled());

    // Press Space
    input.onSpaceKeyDown();
    assert.isTrue(pane.breakpoints[1].enabled());

    // Press Space again to disable
    const input2 = await pane.view.nextInput;
    input2.onItemSelected(pane.breakpoints[1]);
    input2.onSpaceKeyDown();
    assert.isFalse(pane.breakpoints[1].enabled());
  });

  it('toggles all breakpoints in a category on Space key', async () => {
    const pane = new TestSidebarPane();
    pane.update();
    const input = await pane.view.nextInput;

    // Simulate selecting a category
    input.onItemSelected(SDK.CategorizedBreakpoint.Category.ANIMATION);
    assert.isFalse(pane.breakpoints[1].enabled());
    assert.isFalse(pane.breakpoints[3].enabled());

    // Press Space — enables all breakpoints in the category
    input.onSpaceKeyDown();
    assert.isTrue(pane.breakpoints[1].enabled());
    assert.isTrue(pane.breakpoints[3].enabled());
  });

  describe('View', () => {
    const categories = new Map([
      [
        SDK.CategorizedBreakpoint.Category.ANIMATION,
        [
          new SDK.CategorizedBreakpoint.CategorizedBreakpoint(SDK.CategorizedBreakpoint.Category.ANIMATION,
                                                              'animation'),
          new SDK.CategorizedBreakpoint.CategorizedBreakpoint(SDK.CategorizedBreakpoint.Category.ANIMATION,
                                                              'bnimation'),
        ],
      ],
      [
        SDK.CategorizedBreakpoint.Category.CANVAS,
        [new SDK.CategorizedBreakpoint.CategorizedBreakpoint(SDK.CategorizedBreakpoint.Category.CANVAS,
                                                             'also_animation')],
      ],
      [
        SDK.CategorizedBreakpoint.Category.LOAD,
        [new SDK.CategorizedBreakpoint.CategorizedBreakpoint(SDK.CategorizedBreakpoint.Category.LOAD, 'different')],
      ],
    ]);

    function renderView(
        inputOverrides:
            Partial<Parameters<typeof BrowserDebugger.CategorizedBreakpointsSidebarPane.DEFAULT_VIEW>[0]> = {}):
        HTMLElement {
      const input = {
        onFilterChanged: (): void => {},
        onBreakpointChange: (): void => {},
        onItemSelected: (): void => {},
        onSpaceKeyDown: (): void => {},
        filterText: null,
        highlightedItem: null,
        categories,
        sortedCategoryNames: categories.keys().toArray().toSorted(),
        onExpandCollapse: (): void => {},
        ...inputOverrides,
      };

      const target = document.createElement('div');
      BrowserDebugger.CategorizedBreakpointsSidebarPane.DEFAULT_VIEW(input, undefined, target);
      const tree = target.querySelector('devtools-tree');
      if (tree) {
        tree.removeAttribute('autofocus');
      }
      renderElementIntoDOM(target, {includeCommonStyles: true});
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      document.body.focus();
      return target;
    }

    it('renders the breakpoints view', async () => {
      renderView();
      await assertScreenshot('browser_debugger/categorized_breakpoint_sidebar_pane.png');
    });

    it('highlights and expands the current breakpoint', async () => {
      renderView({
        highlightedItem: categories.get(SDK.CategorizedBreakpoint.Category.CANVAS)![0],
      });
      await assertScreenshot('browser_debugger/categorized_breakpoint_sidebar_pane_highlight.png');
    });

    it('expands selected breakpoints', async () => {
      categories.get(SDK.CategorizedBreakpoint.Category.CANVAS)?.[0].setEnabled(true);
      renderView();
      await assertScreenshot('browser_debugger/categorized_breakpoint_sidebar_pane_expand.png');
    });

    it('filters breakpoints case-insensitively on both category and breakpoint names', async () => {
      renderView({
        filterText: 'AnImAtIoN',
      });
      await assertScreenshot('browser_debugger/categorized_breakpoint_sidebar_pane_filter_animation.png');
    });

    it('filters on category name case-insensitively and shows all breakpoints in it', async () => {
      renderView({
        filterText: 'cAnVaS',
      });
      await assertScreenshot('browser_debugger/categorized_breakpoint_sidebar_pane_filter_category.png');
    });

    it('filters breakpoints by name when category name does not match', async () => {
      renderView({
        filterText: 'bnim',
      });
      await assertScreenshot('browser_debugger/categorized_breakpoint_sidebar_pane_filter_breakpoint_only.png');
    });
  });
});
