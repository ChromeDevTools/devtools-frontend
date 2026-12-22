// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import {assertScreenshot, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';

import * as UI from './legacy.js';

describe('TargetCrashedScreen', () => {
  setupLocaleHooks();

  it('renders messages with expected spacing', () => {
    const screen = new UI.TargetCrashedScreen.TargetCrashedScreen(() => {});
    renderElementIntoDOM(screen, {includeCommonStyles: true});

    const messages = screen.contentElement.querySelectorAll('.message');
    assert.lengthOf(messages, 2);
    assert.strictEqual(messages[0].textContent, 'DevTools was disconnected from the page');
    assert.strictEqual(messages[1].textContent, 'Once page is reloaded, DevTools will automatically reconnect');
    assert.strictEqual(getComputedStyle(screen.contentElement).padding, '24px');
    assert.strictEqual(getComputedStyle(messages[0]).margin, '6px');
  });

  it('invokes hideCallback when detached', () => {
    const hideCallback = sinon.stub();
    const screen = new UI.TargetCrashedScreen.TargetCrashedScreen(hideCallback);
    renderElementIntoDOM(screen);

    sinon.assert.notCalled(hideCallback);
    screen.detach();
    sinon.assert.calledOnce(hideCallback);
  });

  it('renders crashed screen layout', async () => {
    const screen = new UI.TargetCrashedScreen.TargetCrashedScreen(() => {});
    renderElementIntoDOM(screen, {includeCommonStyles: true});

    await assertScreenshot('ui/legacy/target_crashed_screen.png');
  });
});
