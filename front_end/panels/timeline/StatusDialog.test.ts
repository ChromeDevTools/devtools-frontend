// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';

import * as Timeline from './timeline.js';

describe('StatusDialog', () => {
  setupLocaleHooks();

  function createDialog() {
    const view = createViewFunctionStub(Timeline.StatusDialog.StatusDialog);
    const dialog = new Timeline.StatusDialog.StatusDialog(undefined, view);
    return {dialog, view};
  }

  const baseConfig: Timeline.StatusDialog.StatusDialogConfig = {
    statusText: 'Status',
    hideStopButton: true,
    onButtonClick: () => {},
  };

  it('shows the download button when the config has raw events', async () => {
    const {dialog, view} = createDialog();
    dialog.config = {...baseConfig, rawEvents: []};
    await dialog.updateComplete;
    assert.isTrue(view.input.showDownloadButton);
  });

  it('hides the download button when a later config has no raw events', async () => {
    const {dialog, view} = createDialog();
    dialog.config = {...baseConfig, rawEvents: []};
    await dialog.updateComplete;
    dialog.config = baseConfig;
    await dialog.updateComplete;
    assert.isFalse(view.input.showDownloadButton);
  });
});
