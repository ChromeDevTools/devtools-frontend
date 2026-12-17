// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import * as sinon from 'sinon';

import * as Trace from '../../../../models/trace/trace.js';
import {dispatchClickEvent, renderElementIntoDOM} from '../../../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../../../testing/ViewFunctionHelpers.js';

import * as Components from './components.js';

const {DEFAULT_VIEW, EntriesLinkOverlay} = Components.EntriesLinkOverlay;

function resolveSvgUrlReference(element: SVGElement, attribute: string): Element|null {
  const value = element.getAttribute(attribute);
  const match = value?.match(/^url\(#(.+)\)$/);
  if (!match) {
    return null;
  }
  const root = element.getRootNode() as Document | ShadowRoot;
  return root.getElementById(match[1]);
}

function createViewInput(overrides: Partial<Components.EntriesLinkOverlay.ViewInput> = {}):
    Components.EntriesLinkOverlay.ViewInput {
  return {
    id: 1,
    coordinateFrom: {x: 10, y: 20},
    fromEntryDimensions: {width: 40, height: 16},
    fromEntryCutOff: {cutOffTop: false, cutOffBottom: false, cutOffRight: false},
    coordinateTo: {x: 100, y: 60},
    toEntryDimensions: {width: 50, height: 20},
    toEntryCutOff: {cutOffTop: false, cutOffBottom: false, cutOffRight: false},
    entryFromVisible: true,
    entryToVisible: true,
    fromEntryIsSource: true,
    toEntryIsSource: true,
    arrowHidden: false,
    linkState: Trace.Types.File.EntriesLinkState.CONNECTED,
    partlyVisibleConnectionLinePercentage: 100,
    arrowColor: 'rgb(0, 0, 0)',
    onStartCreating: () => {},
    ...overrides,
  };
}

describe('EntriesLinkOverlay', () => {
  setupLocaleHooks();

  describe('presenter', () => {
    it('passes initial default state to the view on first render', async () => {
      const view = createViewFunctionStub(EntriesLinkOverlay);
      const overlay = new EntriesLinkOverlay(undefined, view);
      renderElementIntoDOM(overlay);

      const input = await view.nextInput;
      assert.deepEqual(input.coordinateFrom, {x: 0, y: 0});
      assert.deepEqual(input.fromEntryDimensions, {width: 0, height: 0});
      assert.deepEqual(input.fromEntryCutOff, {cutOffTop: false, cutOffBottom: false, cutOffRight: false});
      assert.deepEqual(input.coordinateTo, {x: 0, y: 0});
      assert.isNull(input.toEntryDimensions);
      assert.deepEqual(input.toEntryCutOff, {cutOffTop: false, cutOffBottom: false, cutOffRight: false});
      assert.isTrue(input.entryFromVisible);
      assert.isTrue(input.entryToVisible);
      assert.isTrue(input.fromEntryIsSource);
      assert.isTrue(input.toEntryIsSource);
      assert.isFalse(input.arrowHidden);
      assert.strictEqual(input.linkState, Trace.Types.File.EntriesLinkState.CREATION_NOT_STARTED);
      assert.strictEqual(input.partlyVisibleConnectionLinePercentage, 100);
    });

    it('updates fromEntryCoordinateAndDimensions and skips redundant updates when unchanged', async () => {
      const view = createViewFunctionStub(EntriesLinkOverlay);
      const overlay = new EntriesLinkOverlay(undefined, view);
      renderElementIntoDOM(overlay);
      await view.nextInput;

      overlay.fromEntryCoordinateAndDimensions = {
        x: 15,
        y: 25,
        length: 80,
        height: 18,
        cutOffTop: true,
        cutOffRight: true,
      };
      const input = await view.nextInput;
      assert.deepEqual(input.coordinateFrom, {x: 15, y: 25});
      assert.deepEqual(input.fromEntryDimensions, {width: 80, height: 18});
      assert.deepEqual(input.fromEntryCutOff, {cutOffTop: true, cutOffBottom: false, cutOffRight: true});

      const callCount = view.callCount;
      overlay.fromEntryCoordinateAndDimensions = {
        x: 15,
        y: 25,
        length: 80,
        height: 18,
        cutOffTop: true,
        cutOffRight: true,
      };
      await overlay.updateComplete;
      sinon.assert.callCount(view, callCount);
    });

    it('updates toEntryCoordinateAndDimensions for both an entry and empty space', async () => {
      const view = createViewFunctionStub(EntriesLinkOverlay);
      const overlay = new EntriesLinkOverlay(undefined, view);
      renderElementIntoDOM(overlay);
      await view.nextInput;

      overlay.toEntryCoordinateAndDimensions = {
        x: 120,
        y: 40,
        length: 60,
        height: 20,
        cutOffBottom: true,
      };
      let input = await view.nextInput;
      assert.deepEqual(input.coordinateTo, {x: 120, y: 40});
      assert.deepEqual(input.toEntryDimensions, {width: 60, height: 20});
      assert.deepEqual(input.toEntryCutOff, {cutOffTop: false, cutOffBottom: true, cutOffRight: false});

      overlay.toEntryCoordinateAndDimensions = {x: 200, y: 90};
      input = await view.nextInput;
      assert.deepEqual(input.coordinateTo, {x: 200, y: 90});
      assert.isNull(input.toEntryDimensions);
    });

    it('calculates partlyVisibleConnectionLinePercentage when canvasRect is set', async () => {
      const view = createViewFunctionStub(EntriesLinkOverlay);
      const overlay = new EntriesLinkOverlay(undefined, view);
      renderElementIntoDOM(overlay);
      await view.nextInput;

      overlay.fromEntryCoordinateAndDimensions = {x: 10, y: 20, length: 40, height: 16};
      overlay.toEntryCoordinateAndDimensions = {x: 150, y: 60, length: 50, height: 20};
      overlay.canvasRect = new DOMRect(0, 0, 1000, 500);

      const input = await view.nextInput;
      assert.strictEqual(input.partlyVisibleConnectionLinePercentage, 25);
    });

    it('updates visibility, source flags, and hideArrow', async () => {
      const view = createViewFunctionStub(EntriesLinkOverlay);
      const overlay = new EntriesLinkOverlay(undefined, view);
      renderElementIntoDOM(overlay);
      await view.nextInput;

      overlay.entriesVisibility = {fromEntryVisibility: false, toEntryVisibility: true};
      overlay.fromEntryIsSource = false;
      overlay.toEntryIsSource = false;
      overlay.hideArrow = true;

      const input = await view.nextInput;
      assert.isFalse(input.entryFromVisible);
      assert.isTrue(input.entryToVisible);
      assert.isFalse(input.fromEntryIsSource);
      assert.isFalse(input.toEntryIsSource);
      assert.isTrue(input.arrowHidden);
    });

    it('transitions linkState to PENDING_TO_EVENT and invokes onStartCreating when view triggers onStartCreating',
       async () => {
         const view = createViewFunctionStub(EntriesLinkOverlay);
         const overlay = new EntriesLinkOverlay(undefined, view);
         const onStartCreating = sinon.spy();
         overlay.onStartCreating = onStartCreating;
         renderElementIntoDOM(overlay);
         await view.nextInput;

         view.input.onStartCreating();
         const input = await view.nextInput;

         sinon.assert.calledOnce(onStartCreating);
         assert.strictEqual(input.linkState, Trace.Types.File.EntriesLinkState.PENDING_TO_EVENT);
       });
  });

  describe('view', () => {
    it('positions the create-link icon at the right edge of the from-entry and hides the connector line before creation starts',
       () => {
         const target = document.createElement('div');
         renderElementIntoDOM(target);
         const onStartCreating = sinon.spy();

         DEFAULT_VIEW(createViewInput({
                        linkState: Trace.Types.File.EntriesLinkState.CREATION_NOT_STARTED,
                        coordinateFrom: {x: 10, y: 20},
                        fromEntryDimensions: {width: 40, height: 16},
                        onStartCreating,
                      }),
                      undefined, target);

         const icon = target.querySelector<HTMLElement>('.create-link-icon');
         assert.isNotNull(icon);
         assert.strictEqual(icon.style.left, '50px');
         assert.strictEqual(icon.style.top, '20px');
         assert.strictEqual(icon.style.display, '');

         const line = target.querySelector<SVGLineElement>('line');
         assert.isNotNull(line);
         assert.strictEqual(line.style.display, 'none');

         const fromCircle = target.querySelector<SVGCircleElement>('.entryFromConnector');
         const toCircle = target.querySelector<SVGCircleElement>('.entryToConnector');
         assert.strictEqual(fromCircle?.getAttribute('visibility'), 'hidden');
         assert.strictEqual(toCircle?.getAttribute('visibility'), 'hidden');

         dispatchClickEvent(icon);
         sinon.assert.calledOnce(onStartCreating);
       });

    it('renders the connector line, connector circles, and highlight wrappers when two visible entries are connected',
       () => {
         const target = document.createElement('div');
         renderElementIntoDOM(target);

         DEFAULT_VIEW(createViewInput({
                        fromEntryCutOff: {cutOffTop: true, cutOffBottom: false, cutOffRight: false},
                        toEntryCutOff: {cutOffTop: false, cutOffBottom: true, cutOffRight: true},
                      }),
                      undefined, target);

         const icon = target.querySelector<HTMLElement>('.create-link-icon');
         assert.strictEqual(icon?.style.display, 'none');

         const line = target.querySelector<SVGLineElement>('line');
         assert.isNotNull(line);
         assert.strictEqual(line.getAttribute('x1'), '50');
         assert.strictEqual(line.getAttribute('y1'), '28');
         assert.strictEqual(line.getAttribute('x2'), '100');
         assert.strictEqual(line.getAttribute('y2'), '70');
         assert.strictEqual(line.getAttribute('stroke'), 'rgb(0, 0, 0)');
         assert.strictEqual(line.getAttribute('stroke-dasharray'), 'none');
         assert.strictEqual(line.getAttribute('visibility'), 'visible');
         assert.strictEqual(line.style.display, 'block');

         const fromCircle = target.querySelector<SVGCircleElement>('.entryFromConnector');
         assert.isNotNull(fromCircle);
         assert.strictEqual(fromCircle.getAttribute('cx'), '50');
         assert.strictEqual(fromCircle.getAttribute('cy'), '28');
         assert.strictEqual(fromCircle.getAttribute('visibility'), 'visible');

         const toCircle = target.querySelector<SVGCircleElement>('.entryToConnector');
         assert.isNotNull(toCircle);
         assert.strictEqual(toCircle.getAttribute('cx'), '100');
         assert.strictEqual(toCircle.getAttribute('cy'), '70');
         assert.strictEqual(toCircle.getAttribute('visibility'), 'visible');

         const fromWrapper = target.querySelector<HTMLElement>('.from-highlight-wrapper');
         assert.isNotNull(fromWrapper);
         assert.strictEqual(fromWrapper.style.visibility, 'visible');
         assert.strictEqual(fromWrapper.style.left, '10px');
         assert.strictEqual(fromWrapper.style.top, '20px');
         assert.strictEqual(fromWrapper.style.width, '40px');
         assert.strictEqual(fromWrapper.style.height, '16px');
         assert.isTrue(fromWrapper.classList.contains('cut-off-top'));
         assert.isFalse(fromWrapper.classList.contains('entry-is-not-source'));

         const toWrapper = target.querySelector<HTMLElement>('.to-highlight-wrapper');
         assert.isNotNull(toWrapper);
         assert.strictEqual(toWrapper.style.visibility, 'visible');
         assert.strictEqual(toWrapper.style.left, '100px');
         assert.strictEqual(toWrapper.style.top, '60px');
         assert.strictEqual(toWrapper.style.width, '50px');
         assert.strictEqual(toWrapper.style.height, '20px');
         assert.isTrue(toWrapper.classList.contains('cut-off-bottom'));
         assert.isTrue(toWrapper.classList.contains('cut-off-right'));
         assert.isFalse(toWrapper.classList.contains('entry-is-not-source'));
       });

    it('hides connector circles when entry widths are narrower than the minimum threshold', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);

      DEFAULT_VIEW(createViewInput({
                     fromEntryDimensions: {width: 4, height: 16},
                     toEntryDimensions: {width: 6, height: 20},
                   }),
                   undefined, target);

      const fromCircle = target.querySelector<SVGCircleElement>('.entryFromConnector');
      const toCircle = target.querySelector<SVGCircleElement>('.entryToConnector');
      assert.strictEqual(fromCircle?.getAttribute('visibility'), 'hidden');
      assert.strictEqual(toCircle?.getAttribute('visibility'), 'hidden');
    });

    it('renders dashed line and entry-is-not-source wrapper class when an entry is not the source', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);

      DEFAULT_VIEW(createViewInput({
                     fromEntryIsSource: false,
                     toEntryIsSource: true,
                   }),
                   undefined, target);

      const line = target.querySelector<SVGLineElement>('line');
      assert.strictEqual(line?.getAttribute('stroke-dasharray'), '4');

      const fromWrapper = target.querySelector<HTMLElement>('.from-highlight-wrapper');
      const toWrapper = target.querySelector<HTMLElement>('.to-highlight-wrapper');
      assert.isTrue(fromWrapper?.classList.contains('entry-is-not-source'));
      assert.isFalse(toWrapper?.classList.contains('entry-is-not-source'));

      const fromCircle = target.querySelector<SVGCircleElement>('.entryFromConnector');
      const toCircle = target.querySelector<SVGCircleElement>('.entryToConnector');
      assert.strictEqual(fromCircle?.getAttribute('visibility'), 'hidden');
      assert.strictEqual(toCircle?.getAttribute('visibility'), 'visible');
    });

    it('uses gradient strokes and updates arrow marker visibility when only one entry is visible', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);

      DEFAULT_VIEW(createViewInput({
                     entryFromVisible: true,
                     entryToVisible: false,
                     partlyVisibleConnectionLinePercentage: 25,
                   }),
                   undefined, target);

      const line = target.querySelector<SVGLineElement>('line');
      assert.strictEqual(line?.getAttribute('stroke'), 'url(#fromVisibleLineGradient-1)');
      const fromGradientStops = target.querySelectorAll('#fromVisibleLineGradient-1 stop');
      assert.strictEqual(fromGradientStops[1]?.getAttribute('offset'), '25%');
      const arrowMarker = target.querySelector('#arrow-1');
      assert.strictEqual(arrowMarker?.getAttribute('visibility'), 'hidden');

      const fromWrapper = target.querySelector<HTMLElement>('.from-highlight-wrapper');
      const toWrapper = target.querySelector<HTMLElement>('.to-highlight-wrapper');
      assert.strictEqual(fromWrapper?.style.visibility, 'visible');
      assert.strictEqual(toWrapper?.style.visibility, 'hidden');

      DEFAULT_VIEW(createViewInput({
                     entryFromVisible: false,
                     entryToVisible: true,
                     partlyVisibleConnectionLinePercentage: 25,
                   }),
                   undefined, target);

      assert.strictEqual(line?.getAttribute('stroke'), 'url(#toVisibleLineGradient-1)');
      const toGradientStops = target.querySelectorAll('#toVisibleLineGradient-1 stop');
      assert.strictEqual(toGradientStops[0]?.getAttribute('offset'), '75%');
      assert.strictEqual(arrowMarker?.getAttribute('visibility'), 'visible');
    });

    it('points the line directly at coordinateTo and hides the to-entry wrapper when toEntryDimensions is null', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);

      DEFAULT_VIEW(createViewInput({
                     linkState: Trace.Types.File.EntriesLinkState.PENDING_TO_EVENT,
                     toEntryDimensions: null,
                     coordinateTo: {x: 140, y: 85},
                   }),
                   undefined, target);

      const line = target.querySelector<SVGLineElement>('line');
      assert.strictEqual(line?.getAttribute('x2'), '140');
      assert.strictEqual(line?.getAttribute('y2'), '85');
      assert.strictEqual(line?.getAttribute('stroke'), 'rgb(0, 0, 0)');

      const toWrapper = target.querySelector<HTMLElement>('.to-highlight-wrapper');
      assert.strictEqual(toWrapper?.style.visibility, 'hidden');

      const fromCircle = target.querySelector<SVGCircleElement>('.entryFromConnector');
      const toCircle = target.querySelector<SVGCircleElement>('.entryToConnector');
      assert.strictEqual(fromCircle?.getAttribute('visibility'), 'hidden');
      assert.strictEqual(toCircle?.getAttribute('visibility'), 'hidden');
    });

    it('hides the connector line and circles when arrowHidden is true while keeping visible entry wrappers', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);

      DEFAULT_VIEW(createViewInput({
                     arrowHidden: true,
                   }),
                   undefined, target);

      const line = target.querySelector<SVGLineElement>('line');
      assert.strictEqual(line?.style.display, 'none');

      const fromCircle = target.querySelector<SVGCircleElement>('.entryFromConnector');
      const toCircle = target.querySelector<SVGCircleElement>('.entryToConnector');
      assert.strictEqual(fromCircle?.getAttribute('visibility'), 'hidden');
      assert.strictEqual(toCircle?.getAttribute('visibility'), 'hidden');

      const fromWrapper = target.querySelector<HTMLElement>('.from-highlight-wrapper');
      const toWrapper = target.querySelector<HTMLElement>('.to-highlight-wrapper');
      assert.strictEqual(fromWrapper?.style.visibility, 'visible');
      assert.strictEqual(toWrapper?.style.visibility, 'visible');
    });
  });

  it('resolves SVG marker and gradient references to each instance\'s own definitions', async () => {
    const firstOverlay = new EntriesLinkOverlay();
    firstOverlay.linkState = Trace.Types.File.EntriesLinkState.CONNECTED;
    firstOverlay.canvasRect = new DOMRect(0, 0, 500, 200);
    firstOverlay.fromEntryCoordinateAndDimensions = {x: 10, y: 20, length: 40, height: 16};
    firstOverlay.toEntryCoordinateAndDimensions = {x: 300, y: 60, length: 50, height: 20};
    firstOverlay.entriesVisibility = {fromEntryVisibility: true, toEntryVisibility: false};
    renderElementIntoDOM(firstOverlay, {allowMultipleChildren: true});
    await firstOverlay.updateComplete;

    const secondOverlay = new EntriesLinkOverlay();
    secondOverlay.linkState = Trace.Types.File.EntriesLinkState.CONNECTED;
    secondOverlay.canvasRect = new DOMRect(0, 0, 500, 200);
    secondOverlay.fromEntryCoordinateAndDimensions = {x: 20, y: 40, length: 30, height: 16};
    secondOverlay.toEntryCoordinateAndDimensions = {x: 150, y: 80, length: 50, height: 20};
    secondOverlay.entriesVisibility = {fromEntryVisibility: true, toEntryVisibility: true};
    renderElementIntoDOM(secondOverlay, {allowMultipleChildren: true});
    await secondOverlay.updateComplete;

    const secondLine = secondOverlay.contentElement.querySelector<SVGLineElement>('line');
    assert.isNotNull(secondLine);

    const resolvedMarker = resolveSvgUrlReference(secondLine, 'marker-end');
    assert.isTrue(secondOverlay.contentElement.contains(resolvedMarker));
    assert.strictEqual(resolvedMarker?.getAttribute('visibility'), 'visible');

    secondOverlay.entriesVisibility = {fromEntryVisibility: true, toEntryVisibility: false};
    await secondOverlay.updateComplete;
    const resolvedFromGradient = resolveSvgUrlReference(secondLine, 'stroke');
    assert.isTrue(secondOverlay.contentElement.contains(resolvedFromGradient));
    assert.strictEqual(resolvedFromGradient?.querySelectorAll('stop')[1]?.getAttribute('offset'), '25%');

    secondOverlay.entriesVisibility = {fromEntryVisibility: false, toEntryVisibility: true};
    await secondOverlay.updateComplete;
    const resolvedToGradient = resolveSvgUrlReference(secondLine, 'stroke');
    assert.isTrue(secondOverlay.contentElement.contains(resolvedToGradient));
    assert.strictEqual(resolvedToGradient?.querySelectorAll('stop')[0]?.getAttribute('offset'), '75%');
  });
});
