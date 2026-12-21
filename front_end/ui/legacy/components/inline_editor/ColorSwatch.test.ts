// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../../core/common/common.js';
import {
  findMenuItemWithLabel,
  getMenu,
  getMenuForShiftClick,
  getMenuItemLabels,
} from '../../../../testing/ContextMenuHelpers.js';
import {
  dispatchClickEvent,
  dispatchKeyDownEvent,
  renderElementIntoDOM,
} from '../../../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../../../testing/ViewFunctionHelpers.js';
import type * as UI from '../../legacy.js';

import * as InlineEditor from './inline_editor.js';

const {ColorSwatch, ClickEvent, DEFAULT_VIEW} = InlineEditor.ColorSwatch;

function assertSwatch(
    swatch: InlineEditor.ColorSwatch.ColorSwatch, expected: {backgroundColor?: string, tooltip?: string}) {
  const swatchEl = swatch.shadowRoot!.querySelector('.color-swatch');
  assert.instanceOf(swatchEl, HTMLElement);
  const swatchInnerEl = swatch.shadowRoot!.querySelector('.color-swatch-inner');
  assert.instanceOf(swatchInnerEl, HTMLElement);

  if (expected.backgroundColor) {
    assert.strictEqual(
        swatchInnerEl.style.backgroundColor, expected.backgroundColor, 'The swatch has the correct color');
  }
  if (expected.tooltip) {
    assert.strictEqual(swatchEl.getAttribute('title'), expected.tooltip, 'The tooltip is correct');
  }
}

function createSwatch(color: Common.Color.Color|string, tooltip?: string) {
  const parsedColor = typeof color === 'string' ? Common.Color.parse(color) : color;
  assert.isOk(parsedColor);
  const swatch = new InlineEditor.ColorSwatch.ColorSwatch(tooltip);
  renderElementIntoDOM(swatch);
  swatch.renderColor(parsedColor);
  return swatch;
}

function getClickTarget(swatch: InlineEditor.ColorSwatch.ColorSwatch) {
  return swatch.shadowRoot!.querySelector('.color-swatch-inner')!;
}

function parseColor(text: string): Common.Color.Color {
  const color = Common.Color.parse(text);
  assert.exists(color);
  return color;
}

function renderView(input: Partial<InlineEditor.ColorSwatch.ViewInput> = {}) {
  const target = renderElementIntoDOM(document.createElement('div'));
  const output: InlineEditor.ColorSwatch.ViewOutput = {};
  const onClick = sinon.stub<[], void>();
  const onColorFormatChanged = sinon.stub<[Common.Color.Color], void>();
  const viewInput: InlineEditor.ColorSwatch.ViewInput = {
    color: parseColor('red'),
    backgroundColor: 'red',
    tooltip: 'Tooltip',
    readonly: false,
    onClick,
    onColorFormatChanged,
    ...input,
  };
  DEFAULT_VIEW(viewInput, output, target);
  return {target, output, onClick, onColorFormatChanged};
}

describe('ColorSwatch', () => {
  setupLocaleHooks();
  it('accepts colors as color objects', () => {
    const swatch = createSwatch(Common.Color.parse('red') as Common.Color.Color);

    assertSwatch(swatch, {
      backgroundColor: 'red',
    });

    swatch.renderColor(new Common.Color.Legacy([1, .5, .2, .5], Common.Color.Format.RGBA));

    assertSwatch(swatch, {
      backgroundColor: 'rgba(255, 128, 51, 0.5)',
    });
  });

  it('displays a default tooltip', () => {
    const swatch = createSwatch('red');

    assertSwatch(swatch, {tooltip: 'Shift-click to change color format'});
  });

  it('can display a custom tooltip', () => {
    const swatch = createSwatch('red', 'This is a custom tooltip');

    assertSwatch(swatch, {tooltip: 'This is a custom tooltip'});
  });

  it('dispatches an event on clicks', () => {
    const swatch = createSwatch('red');
    const target = getClickTarget(swatch);

    const swatchClickEventsReceived: Event[] = [];
    const onClick = (e: Event) => {
      swatchClickEventsReceived.push(e);
    };
    swatch.addEventListener(InlineEditor.ColorSwatch.ClickEvent.eventName, onClick);

    dispatchClickEvent(target);
    dispatchClickEvent(target);
    dispatchClickEvent(target);
    assert.lengthOf(swatchClickEventsReceived, 3, 'The right click events were received');

    swatch.removeEventListener(InlineEditor.ColorSwatch.ClickEvent.eventName, onClick);

    dispatchClickEvent(target);
    assert.lengthOf(swatchClickEventsReceived, 3, 'No more click events received after removing listener');
  });

  it('does not dispatch an event on click when it is readonly', () => {
    const swatch = createSwatch('red');
    swatch.setReadonly(true);
    const target = getClickTarget(swatch);

    const swatchClickEventsReceived: Event[] = [];
    const onClick = (e: Event) => {
      swatchClickEventsReceived.push(e);
    };
    swatch.addEventListener(InlineEditor.ColorSwatch.ClickEvent.eventName, onClick);

    dispatchClickEvent(target);
    dispatchClickEvent(target);
    dispatchClickEvent(target);
    assert.lengthOf(swatchClickEventsReceived, 0, 'No click events received for readonly color swatch');
  });

  it('does not dispatch a swatch-click event on shift-click', () => {
    const swatch = createSwatch('red');
    const target = getClickTarget(swatch);

    const swatchClickEventsReceived: Event[] = [];
    const onClick = (e: Event) => {
      swatchClickEventsReceived.push(e);
    };
    swatch.addEventListener(InlineEditor.ColorSwatch.ClickEvent.eventName, onClick);

    const contextMenu = getMenuForShiftClick(target);

    assert.lengthOf(swatchClickEventsReceived, 0, 'No swatch-click events are received on shift-click');

    swatch.removeEventListener(InlineEditor.ColorSwatch.ClickEvent.eventName, onClick);
    assert.exists(contextMenu);
  });

  it('does not dispatch a formatchanged event on click', () => {
    const swatch = createSwatch('red');
    const target = getClickTarget(swatch);

    const formatChangedEventsReceived: InlineEditor.ColorSwatch.ColorChangedEvent[] = [];
    const onClick = (e: InlineEditor.ColorSwatch.ColorChangedEvent) => {
      formatChangedEventsReceived.push(e);
    };
    swatch.addEventListener(InlineEditor.ColorSwatch.ColorChangedEvent.eventName, onClick);

    dispatchClickEvent(target);
    dispatchClickEvent(target);
    dispatchClickEvent(target);

    assert.lengthOf(formatChangedEventsReceived, 0, 'No formatchanged events are received on click');

    swatch.removeEventListener(InlineEditor.ColorSwatch.ColorChangedEvent.eventName, onClick);
  });

  it('produces a color conversion menu', () => {
    // Without alpha:
    const swatch = createSwatch('#ff0000');
    const target = getClickTarget(swatch);
    let menu = getMenuForShiftClick(target);

    assert.deepEqual(getMenuItemLabels(menu.section('legacy')), [
      'red',
      // HEX is skipped because it is the input format
      '#f00',
      'rgb(255 0 0)',
      'hsl(0deg 100% 50%)',
      'hwb(0deg 0% 0%)',
    ]);
    assert.deepEqual(getMenuItemLabels(menu.section('wide')), [
      'lch(54 106.85 40.86)',
      'oklch(0.63 0.26 29.23)',
      'lab(54 80.82 69.9)',
      'oklab(0.63 0.22 0.13)',
    ]);
    let colorFunction =
        (findMenuItemWithLabel(menu.section('color-function'), 'color()') as UI.ContextMenu.SubMenu).defaultSection();
    assert.exists(colorFunction);

    assert.deepEqual(getMenuItemLabels(colorFunction), [
      'color(srgb 1 0 0)',
      'color(srgb-linear 1 0 0)',
      'color(display-p3 0.92 0.2 0.14)',
      'color(display-p3-linear 0.82 0.03 0.02)',
      'color(a98-rgb 0.86 0 0)',
      'color(prophoto-rgb 0.7 0.28 0.1)',
      'color(rec2020 0.79 0.23 0.07)',
      'color(xyz 0.41 0.21 0.02)',
      'color(xyz-d50 0.44 0.22 0.01)',
      'color(xyz-d65 0.41 0.21 0.02)',
    ]);

    // With alpha:
    swatch.renderColor(Common.Color.parse('#ff000080') as Common.Color.Color);
    menu = getMenuForShiftClick(target);

    assert.deepEqual(getMenuItemLabels(menu.section('legacy')), [
      // HEXA is skipped because it's the input
      'rgb(255 0 0 / 50%)',
      'hsl(0deg 100% 50% / 50.2%)',
      'hwb(0deg 0% 0% / 50.2%)',
    ]);
    assert.deepEqual(getMenuItemLabels(menu.section('wide')), [
      'lch(54 106.85 40.86 / 0.5)',
      'oklch(0.63 0.26 29.23 / 0.5)',
      'lab(54 80.82 69.9 / 0.5)',
      'oklab(0.63 0.22 0.13 / 0.5)',
    ]);
    colorFunction =
        (findMenuItemWithLabel(menu.section('color-function'), 'color()') as UI.ContextMenu.SubMenu).defaultSection();
    assert.exists(colorFunction);

    assert.deepEqual(getMenuItemLabels(colorFunction), [
      'color(srgb 1 0 0 / 0.5)',
      'color(srgb-linear 1 0 0 / 0.5)',
      'color(display-p3 0.92 0.2 0.14 / 0.5)',
      'color(display-p3-linear 0.82 0.03 0.02 / 0.5)',
      'color(a98-rgb 0.86 0 0 / 0.5)',
      'color(prophoto-rgb 0.7 0.28 0.1 / 0.5)',
      'color(rec2020 0.79 0.23 0.07 / 0.5)',
      'color(xyz 0.41 0.21 0.02 / 0.5)',
      'color(xyz-d50 0.44 0.22 0.01 / 0.5)',
      'color(xyz-d65 0.41 0.21 0.02 / 0.5)',
    ]);

    // With alpha:
    swatch.renderColor(Common.Color.parse('lab(54.29 80.82 69.9 / 0.5)') as Common.Color.Color);
    menu = getMenuForShiftClick(target);

    assert.deepEqual(getMenuItemLabels(menu.section('legacy')), [
      '#ff000080',
      'rgb(255 0 0 / 50%)',
      'hsl(360deg 100% 50% / 50%)',
      'hwb(360deg 0% 0% / 50%)',
    ]);
    assert.deepEqual(getMenuItemLabels(menu.section('wide')), [
      'lch(54 106.85 40.86 / 0.5)',
      'oklch(0.63 0.26 29.23 / 0.5)',
      //  'lab(54.29 80.82 69.9 / 0.5)',
      'oklab(0.63 0.22 0.13 / 0.5)',
    ]);
    colorFunction =
        (findMenuItemWithLabel(menu.section('color-function'), 'color()') as UI.ContextMenu.SubMenu).defaultSection();
    assert.exists(colorFunction);

    assert.deepEqual(getMenuItemLabels(colorFunction), [
      'color(srgb 1 0 0 / 0.5)',
      'color(srgb-linear 1 0 0 / 0.5)',
      'color(display-p3 0.92 0.2 0.14 / 0.5)',
      'color(display-p3-linear 0.82 0.03 0.02 / 0.5)',
      'color(a98-rgb 0.86 0 0 / 0.5)',
      'color(prophoto-rgb 0.7 0.28 0.1 / 0.5)',
      'color(rec2020 0.79 0.23 0.07 / 0.5)',
      'color(xyz 0.41 0.21 0.02 / 0.5)',
      'color(xyz-d50 0.44 0.22 0.01 / 0.5)',
      'color(xyz-d65 0.41 0.21 0.02 / 0.5)',
    ]);
  });

  it('does not produce a color conversion menu when it is readonly', () => {
    const swatch = createSwatch('#ff0000');
    swatch.setReadonly(true);
    const target = getClickTarget(swatch);
    const menu = getMenuForShiftClick(target);
    assert.notExists(menu);
  });

  it('dispatches an event when Enter is pressed on the swatch', () => {
    const swatch = createSwatch('red');
    const onClick = sinon.spy();
    swatch.addEventListener(ClickEvent.eventName, onClick);

    dispatchKeyDownEvent(swatch, {key: 'Enter'});
    dispatchKeyDownEvent(swatch, {key: 'a'});
    dispatchKeyDownEvent(swatch, {key: 'Enter', isComposing: true});

    sinon.assert.calledOnce(onClick);
  });

  it('returns the anchor box of the rendered swatch', () => {
    const swatch = new ColorSwatch();
    renderElementIntoDOM(swatch);
    assert.isNull(swatch.anchorBox);

    swatch.renderColor(parseColor('red'));

    assert.exists(swatch.anchorBox);
  });

  it('keeps the swatch on the same line as following sibling text when wrapping', () => {
    const line = document.createElement('div');
    line.style.width = '1000px';
    line.style.whiteSpace = 'normal';
    line.style.overflowWrap = 'break-word';
    const prefix = document.createElement('span');
    prefix.textContent = 'linear-gradient(90deg, ';
    const swatch = new ColorSwatch();
    swatch.renderColor(parseColor('#e91e63'));
    const label = document.createElement('span');
    label.textContent = '#e91e63';
    line.append(prefix, swatch, label);
    renderElementIntoDOM(line, {includeCommonStyles: true});

    // Leave enough room on the first line for the swatch box alone, but not for "#e91e63".
    const wideLineRect = line.getBoundingClientRect();
    const wideSwatchRect = swatch.getBoundingClientRect();
    assert.isAbove(wideSwatchRect.width, 0);
    line.style.width = `${Math.ceil(wideSwatchRect.right - wideLineRect.left) + 4}px`;

    const prefixRect = prefix.getBoundingClientRect();
    const swatchRect = swatch.getBoundingClientRect();
    const labelFirstLine = label.getClientRects()[0];
    assert.isOk(labelFirstLine);
    assert.isAbove(swatchRect.top, prefixRect.top + prefixRect.height / 2);
    const swatchMidY = swatchRect.top + swatchRect.height / 2;
    const labelMidY = labelFirstLine.top + labelFirstLine.height / 2;
    assert.isBelow(Math.abs(swatchMidY - labelMidY), labelFirstLine.height / 2);
    assert.strictEqual(line.textContent, 'linear-gradient(90deg, #e91e63');
    assert.notInclude(line.innerText, '\u2060');
  });

  describe('presenter', () => {
    it('passes the color, tooltip and readonly state to the view', () => {
      const view = createViewFunctionStub(ColorSwatch);
      const swatch = new ColorSwatch('Custom tooltip', view);
      const color = parseColor('#ff0000');

      swatch.renderColor(color);

      sinon.assert.calledOnce(view);
      assert.strictEqual(view.input.color, color);
      assert.strictEqual(view.input.backgroundColor, '#ff0000');
      assert.strictEqual(view.input.tooltip, 'Custom tooltip');
      assert.isFalse(view.input.readonly);
    });

    it('re-renders when the readonly state changes after a color is set', () => {
      const view = createViewFunctionStub(ColorSwatch);
      const swatch = new ColorSwatch(undefined, view);

      swatch.setReadonly(true);
      sinon.assert.notCalled(view);

      swatch.color = parseColor('red');
      assert.isTrue(view.input.readonly);
      swatch.setReadonly(true);
      swatch.setReadonly(false);

      sinon.assert.callCount(view, 2);
      assert.isFalse(view.input.readonly);
    });

    it('dispatches a click event when the view reports a click', () => {
      const view = createViewFunctionStub(ColorSwatch);
      const swatch = new ColorSwatch(undefined, view);
      swatch.renderColor(parseColor('red'));
      const onClick = sinon.spy();
      swatch.addEventListener(ClickEvent.eventName, onClick);

      view.input.onClick();

      sinon.assert.calledOnce(onClick);
    });

    it('ignores clicks reported by the view when it is readonly', () => {
      const view = createViewFunctionStub(ColorSwatch);
      const swatch = new ColorSwatch(undefined, view);
      swatch.renderColor(parseColor('red'));
      swatch.setReadonly(true);
      const onClick = sinon.spy();
      swatch.addEventListener(ClickEvent.eventName, onClick);

      view.input.onClick();

      sinon.assert.notCalled(onClick);
    });

    it('dispatches a color format changed event when the view reports a format change', () => {
      const view = createViewFunctionStub(ColorSwatch);
      const swatch = new ColorSwatch(undefined, view);
      swatch.renderColor(parseColor('red'));
      const onFormatChanged = sinon.spy();
      swatch.addEventListener(InlineEditor.ColorSwatch.ColorFormatChangedEvent.eventName, onFormatChanged);
      const newColor = parseColor('#ff0000');

      view.input.onColorFormatChanged(newColor);

      sinon.assert.calledOnce(onFormatChanged);
      assert.strictEqual(onFormatChanged.firstCall.args[0].data.color, newColor);
    });

    it('dispatches a color changed event from setColor', () => {
      const view = createViewFunctionStub(ColorSwatch);
      const swatch = new ColorSwatch(undefined, view);
      const onColorChanged = sinon.spy();
      swatch.addEventListener(InlineEditor.ColorSwatch.ColorChangedEvent.eventName, onColorChanged);
      const color = parseColor('blue');

      swatch.setColor(color);

      assert.strictEqual(swatch.color, color);
      assert.strictEqual(view.input.backgroundColor, 'blue');
      sinon.assert.calledOnce(onColorChanged);
    });

    it('reads the anchor box from the view output', () => {
      const anchorBox = new AnchorBox(1, 2, 3, 4);
      const view = createViewFunctionStub(ColorSwatch, {getAnchorBox: () => anchorBox});
      const swatch = new ColorSwatch(undefined, view);

      swatch.renderColor(parseColor('red'));

      assert.strictEqual(swatch.anchorBox, anchorBox);
    });
  });

  describe('view', () => {
    it('renders the swatch with the color and tooltip', () => {
      const {target} = renderView({backgroundColor: 'rgb(0, 0, 255)', tooltip: 'Pick a color'});

      const swatch = target.querySelector<HTMLElement>('.color-swatch');
      assert.exists(swatch);
      assert.strictEqual(swatch.title, 'Pick a color');
      assert.isFalse(swatch.classList.contains('readonly'));
      const inner = target.querySelector<HTMLElement>('.color-swatch-inner');
      assert.exists(inner);
      assert.strictEqual(inner.style.backgroundColor, 'rgb(0, 0, 255)');
    });

    it('adds the readonly class to readonly swatches', () => {
      const {target} = renderView({readonly: true});

      assert.isTrue(target.querySelector('.color-swatch')?.classList.contains('readonly'));
    });

    it('reports clicks on the swatch', () => {
      const {target, onClick} = renderView();
      const inner = target.querySelector('.color-swatch-inner');
      assert.exists(inner);

      dispatchClickEvent(inner);

      sinon.assert.calledOnce(onClick);
    });

    it('opens the format picker on shift-click and reports the selected color', () => {
      const {target, onClick, onColorFormatChanged} = renderView({color: parseColor('#ff0000')});
      const inner = target.querySelector('.color-swatch-inner');
      assert.exists(inner);

      const menu = getMenuForShiftClick(inner);

      sinon.assert.notCalled(onClick);
      assert.exists(menu);
      const item = findMenuItemWithLabel(menu.section('legacy'), 'red');
      assert.exists(item);
      menu.invokeHandler(item.id());
      sinon.assert.calledOnce(onColorFormatChanged);
      assert.strictEqual(onColorFormatChanged.firstCall.args[0].asString(), 'red');
    });

    it('ignores clicks on readonly swatches', () => {
      const {target, onClick} = renderView({readonly: true});
      const inner = target.querySelector('.color-swatch-inner');
      assert.exists(inner);

      dispatchClickEvent(inner);
      const menu = getMenuForShiftClick(inner);

      sinon.assert.notCalled(onClick);
      assert.notExists(menu);
    });

    it('activates on Enter and Space keys and ignores composition events', () => {
      const {target, onClick} = renderView({color: parseColor('#ff0000')});

      dispatchKeyDownEvent(target, {key: 'Enter'});
      dispatchKeyDownEvent(target, {key: ' '});
      dispatchKeyDownEvent(target, {key: 'a'});
      dispatchKeyDownEvent(target, {key: 'Enter', isComposing: true});

      sinon.assert.calledTwice(onClick);
    });

    it('opens the format picker when activated with the Shift key', () => {
      const {target, onClick} = renderView({color: parseColor('#ff0000')});

      const menu = getMenu(() => {
        dispatchKeyDownEvent(target, {key: 'Enter', shiftKey: true});
      });
      assert.exists(menu);
      sinon.assert.notCalled(onClick);
    });

    it('ignores key presses on readonly swatches', () => {
      const {target, onClick} = renderView({readonly: true});

      dispatchKeyDownEvent(target, {key: 'Enter'});
      const menu = getMenu(() => {
        dispatchKeyDownEvent(target, {key: ' ', shiftKey: true});
      });

      sinon.assert.notCalled(onClick);
      assert.notExists(menu);
    });

    it('ignores clicks with the secondary button', () => {
      const {target, onClick} = renderView();
      const inner = target.querySelector('.color-swatch-inner');
      assert.exists(inner);

      dispatchClickEvent(inner, {button: 2});

      sinon.assert.notCalled(onClick);
    });

    it('stops propagation of mousedown and dblclick events', () => {
      const {target} = renderView();
      const inner = target.querySelector('.color-swatch-inner');
      assert.exists(inner);
      const onTargetEvent = sinon.spy();
      target.addEventListener('mousedown', onTargetEvent);
      target.addEventListener('dblclick', onTargetEvent);

      inner.dispatchEvent(new MouseEvent('mousedown', {bubbles: true}));
      inner.dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));

      sinon.assert.notCalled(onTargetEvent);
    });

    it('exposes the anchor box of the swatch', () => {
      const {output} = renderView();

      assert.exists(output.getAnchorBox);
      assert.exists(output.getAnchorBox());
    });
  });
});
