// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import {assertScreenshot, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as CSSOverview from './css_overview.js';

describe('CSSOverviewProcessingView', () => {
  it('passes onCancel handler to the view', async () => {
    const view = createViewFunctionStub(CSSOverview.CSSOverviewProcessingView.CSSOverviewProcessingView);
    const widget = new CSSOverview.CSSOverviewProcessingView.CSSOverviewProcessingView(undefined, view);
    const onCancel = sinon.stub();
    widget.onCancel = onCancel;
    const input = await view.nextInput;
    input.onCancel();
    sinon.assert.calledOnce(onCancel);
  });
});

describe('CSSOverviewProcessingView.DEFAULT_VIEW', () => {
  setupLocaleHooks();

  it('renders processing view', async () => {
    const widget = renderElementIntoDOM(new UI.Widget.VBox(), {
      includeCommonStyles: true,
      width: 600,
      height: 400,
    });
    CSSOverview.CSSOverviewProcessingView.DEFAULT_VIEW({onCancel: () => {}}, undefined, widget.contentElement);
    await UI.Widget.Widget.allUpdatesComplete;
    await assertScreenshot('css_overview/css_overview_processing_view.png');
  });

  it('invokes onCancel when clicking the cancel button', async () => {
    const onCancel = sinon.stub();
    const widget = renderElementIntoDOM(new UI.Widget.VBox(), {includeCommonStyles: true});
    CSSOverview.CSSOverviewProcessingView.DEFAULT_VIEW({onCancel}, undefined, widget.contentElement);
    await UI.Widget.Widget.allUpdatesComplete;

    const button = widget.contentElement.querySelector('devtools-button');
    assert.exists(button);
    button.click();

    sinon.assert.calledOnce(onCancel);
  });
});
