// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import type * as Trace from '../../../models/trace/trace.js';
import {assertScreenshot, renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {TraceLoader} from '../../../testing/TraceLoader.js';

import * as TimelineComponents from './components.js';

describe('LayoutShiftDetails', function() {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  if (this.timeout() > 0) {
    this.timeout(20_000);
  }
  it('correctly renders main shift details', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'shift-attribution.json.gz');
    const shiftEvent =
        parsedTrace.data.LayoutShifts.clusters[0].worstShiftEvent as Trace.Types.Events.SyntheticLayoutShift;
    assert.isOk(shiftEvent);

    const details = new TimelineComponents.LayoutShiftDetails.LayoutShiftDetails();
    details.event = shiftEvent;
    details.parsedTrace = parsedTrace;
    details.isFreshRecording = false;
    renderElementIntoDOM(details);
    await details.updateComplete;

    const eventTitle = details.contentElement.querySelector('.layout-shift-details-title');
    assert.include(eventTitle?.textContent, 'Layout shift');

    const table = details.contentElement.querySelector('.layout-shift-details-table');

    // These headers should be included.
    const tableHeaders = ['Start time', 'Shift score'];
    const content = table?.textContent;
    for (const header of tableHeaders) {
      assert.include(content, header);
    }

    // This header should not be included. Since this is not a freshly recorded trace.
    assert.notInclude(content, 'Elements shifted');
  });

  it('correctly renders cluster details', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'shift-attribution.json.gz');
    const cluster = parsedTrace.data.LayoutShifts.clusters[0];
    assert.isNotNull(cluster);

    const details = new TimelineComponents.LayoutShiftDetails.LayoutShiftDetails();
    details.event = cluster;
    details.parsedTrace = parsedTrace;
    details.isFreshRecording = false;
    renderElementIntoDOM(details);
    await details.updateComplete;

    const eventTitle = details.contentElement.querySelector('.layout-shift-details-title');
    assert.include(eventTitle?.textContent, 'Layout shift cluster');

    const table = details.contentElement.querySelector('.layout-shift-details-table');
    const tableHeaders = ['Start time', 'Shift score'];
    const content = table?.textContent;
    for (const header of tableHeaders) {
      assert.include(content, header);
    }

    // Shift row should be "layout shift @".
    const shiftRow = details.contentElement.querySelector('.shift-row');
    assert.include(shiftRow?.textContent, 'Layout shift @ ');

    const lastRow = details.contentElement.querySelector('.total-row');
    assert.include(lastRow?.textContent, 'Total');
  });

  it('renders cluster details screenshot', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'shift-attribution.json.gz');
    const cluster = parsedTrace.data.LayoutShifts.clusters[0];
    assert.isOk(cluster);

    const details = new TimelineComponents.LayoutShiftDetails.LayoutShiftDetails();
    details.event = cluster;
    details.parsedTrace = parsedTrace;
    details.isFreshRecording = false;
    renderElementIntoDOM(details, {includeCommonStyles: true});
    await details.updateComplete;

    await assertScreenshot('timeline/layout_shift_details.png');
  });
});
