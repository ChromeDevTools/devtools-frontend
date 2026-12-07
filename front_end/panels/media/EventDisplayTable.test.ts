// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {assertScreenshot, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';

import * as Media from './media.js';

describe('EventDisplayTable', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('correctly displays the timestamp for events', () => {
    let viewInput: Media.PlayerEventsView.PlayerEventsViewInput|undefined;
    const view = (input: Media.PlayerEventsView.PlayerEventsViewInput) => {
      viewInput = input;
    };
    const eventDisplayTable = new Media.PlayerEventsView.PlayerEventsView(view);
    const event1 = {
      timestamp: 1000,
      value: JSON.stringify({event: 'testEvent', data: 'data1'}),
    } as Media.MediaModel.PlayerEvent;

    eventDisplayTable.onEvent(event1);
    eventDisplayTable.performUpdate();

    assert.isDefined(viewInput);
    assert.lengthOf(viewInput!.parsedEvents, 1);

    const firstEvent = viewInput!.parsedEvents[0];

    // Verify the data property is set correctly
    assert.strictEqual(firstEvent.displayTimestamp, '0.000');
  });

  it('subtracts the first event time from subsequent events', () => {
    let viewInput: Media.PlayerEventsView.PlayerEventsViewInput|undefined;
    const view = (input: Media.PlayerEventsView.PlayerEventsViewInput) => {
      viewInput = input;
    };
    const eventDisplayTable = new Media.PlayerEventsView.PlayerEventsView(view);
    const event1 = {
      timestamp: 1000,
      value: JSON.stringify({event: 'testEvent', data: 'data1'}),
    } as Media.MediaModel.PlayerEvent;

    const event2 = {
      timestamp: 1234.5678,
      value: JSON.stringify({event: 'testEvent2', data: 'data2'}),
    } as Media.MediaModel.PlayerEvent;

    eventDisplayTable.onEvent(event1);
    eventDisplayTable.onEvent(event2);
    eventDisplayTable.performUpdate();

    assert.isDefined(viewInput);
    assert.lengthOf(viewInput!.parsedEvents, 2);

    const secondEvent = viewInput!.parsedEvents[1];

    assert.strictEqual(secondEvent.displayTimestamp, '234.568');
  });

  it('renders events correctly', async () => {
    const view = new Media.PlayerEventsView.PlayerEventsView();
    renderElementIntoDOM(view, {includeCommonStyles: true, width: '600px', height: '400px'});
    view.onEvent({
      timestamp: 1000,
      value: JSON.stringify({event: 'kPlay', extra: 'value'}),
    } as Media.MediaModel.PlayerEvent);
    view.onEvent({
      timestamp: 1234.5678,
      value: JSON.stringify({event: 'kPause', reason: 'user'}),
    } as Media.MediaModel.PlayerEvent);

    await assertScreenshot('media/EventDisplayTable.png');
  });
});
