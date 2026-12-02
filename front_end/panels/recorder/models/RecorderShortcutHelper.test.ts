// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Host from '../../../core/host/host.js';

import * as Models from './models.js';

describe('RecorderShortcutHelper', () => {
  function dispatchShortcut() {
    const event = new KeyboardEvent('keyup', {
      key: 'E',
      ctrlKey: Host.Platform.isMac() ? false : true,
      metaKey: Host.Platform.isMac() ? true : false,
      bubbles: true,
      composed: true,
    });

    document.dispatchEvent(event);
  }

  it('should wait for timeout', async () => {
    const clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
    const time = 10;
    const helper = new Models.RecorderShortcutHelper.RecorderShortcutHelper(
        time,
    );
    const stub = sinon.stub();

    helper.handleShortcut(stub);
    await clock.tickAsync(time + 10);

    sinon.assert.callCount(stub, 1);

    dispatchShortcut();

    sinon.assert.callCount(stub, 1);
  });

  it('should stop on click', async () => {
    const clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
    const time = 100;
    const helper = new Models.RecorderShortcutHelper.RecorderShortcutHelper(
        time,
    );
    const stub = sinon.stub();

    helper.handleShortcut(stub);
    dispatchShortcut();

    await clock.tickAsync(time / 2);
    sinon.assert.callCount(stub, 1);

    await clock.tickAsync(time);
    sinon.assert.callCount(stub, 1);
  });
});
