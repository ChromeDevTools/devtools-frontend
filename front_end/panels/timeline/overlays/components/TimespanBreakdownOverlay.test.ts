// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import type * as Trace from '../../../../models/trace/trace.js';
import {
  assertScreenshot,
  getCleanTextContentFromElements,
  raf,
  renderElementIntoDOM,
} from '../../../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';
import {
  microsecondsTraceWindow,
} from '../../../../testing/TraceHelpers.js';
import * as Lit from '../../../../ui/lit/lit.js';

import * as Components from './components.js';

const {html} = Lit;

describe('TimespanBreakdownOverlay', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('renders the sections with the labels and time', async () => {
    const component = new Components.TimespanBreakdownOverlay.TimespanBreakdownOverlay();
    const sections: Trace.Types.Overlays.TimespanBreakdownEntryBreakdown[] = [
      {
        bounds: microsecondsTraceWindow(0, 1_000),
        label: 'section one',
        showDuration: true,
      },
      {
        bounds: microsecondsTraceWindow(1_000, 20_055),
        label: 'section two',
        showDuration: true,
      },
    ];

    component.sections = sections;
    await raf();

    const segmentContainer = Array.from(component.element.querySelectorAll<HTMLElement>('.timeline-segment-container'));

    const labels = segmentContainer.flatMap(elem => {
      return getCleanTextContentFromElements(elem, '.timespan-breakdown-overlay-label');
    });
    assert.deepEqual(labels, ['1 ms section one', '19 ms section two']);
  });

  it('sets the title/tooltip attribute on the sections correctly', async () => {
    const component = new Components.TimespanBreakdownOverlay.TimespanBreakdownOverlay();

    const labelEl = document.createElement('span');
    labelEl.textContent = 'element label';

    const sections: Trace.Types.Overlays.TimespanBreakdownEntryBreakdown[] = [
      {
        bounds: microsecondsTraceWindow(0, 1_000),
        label: 'section one',
        showDuration: true,
      },
      {
        bounds: microsecondsTraceWindow(1_000, 20_055),
        label: 'section two',
        showDuration: false,
      },
      {
        bounds: microsecondsTraceWindow(20_055, 30_055),
        label: labelEl,
        showDuration: true,
      },
      {
        bounds: microsecondsTraceWindow(30_055, 45_055),
        label: html`<span class="template-span">template</span> label`,
        showDuration: true,
      },
      {
        bounds: microsecondsTraceWindow(45_055, 55_055),
        label: html`<span class="template-span">template</span> two`,
        showDuration: false,
      },
    ];

    component.sections = sections;
    await raf();

    const sectionsElems =
        Array.from(component.element.querySelectorAll<HTMLElement>('.timespan-breakdown-overlay-section'));
    const titles = sectionsElems.map(elem => elem.getAttribute('title'));

    assert.deepEqual(titles, [
      '1 ms section one',
      'section two',
      '10 ms element label',
      '15 ms template label',
      'template two',
    ]);
  });

  it('renders the overlay', async function() {
    const testElem = document.createElement('div');
    testElem.style.width = '300px';
    testElem.style.height = '300px';
    testElem.style.position = 'relative';

    const component = new Components.TimespanBreakdownOverlay.TimespanBreakdownOverlay(testElem);
    const sections: Trace.Types.Overlays.TimespanBreakdownEntryBreakdown[] = [
      {
        bounds: microsecondsTraceWindow(0, 3_000),
        label: 'section one',
        showDuration: true,
      },
      {
        bounds: microsecondsTraceWindow(5_000, 50_055),
        label: 'section two',
        showDuration: true,

      },
    ];
    component.sections = sections;
    renderElementIntoDOM(component);

    await raf();

    await assertScreenshot('timeline/timespan-breakdown-overlay-rendered.png');
  });
});
