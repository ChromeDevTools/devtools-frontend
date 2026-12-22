// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Host from '../../../core/host/host.js';
import * as Root from '../../../core/root/root.js';
import {assertScreenshot, renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {updateHostConfig} from '../../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../../testing/RuntimeHelpers.js';
import {createViewFunctionStub} from '../../../testing/ViewFunctionHelpers.js';
import * as UI from '../../legacy/legacy.js';

import * as TextEditor from './text_editor.js';

describe('AiCodeCompletionDisclaimer', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  async function createDisclaimer() {
    const view = createViewFunctionStub(TextEditor.AiCodeCompletionDisclaimer.AiCodeCompletionDisclaimer);
    const widget = new TextEditor.AiCodeCompletionDisclaimer.AiCodeCompletionDisclaimer(undefined, view);
    widget.disclaimerTooltipId = 'disclaimer-tooltip';
    widget.spinnerTooltipId = 'spinner-tooltip';
    widget.markAsRoot();
    renderElementIntoDOM(widget);
    await view.nextInput;
    return {view, widget};
  }

  it('should show disclaimer with no logging text when enterprise policy value is ALLOW_WITHOUT_LOGGING', async () => {
    updateHostConfig({
      aidaAvailability: {enterprisePolicyValue: Root.Runtime.GenAiEnterprisePolicyValue.ALLOW_WITHOUT_LOGGING},
    });

    const {view, widget} = await createDisclaimer();

    assert.isTrue(view.input.noLogging);
    widget.detach();
  });

  it('should show disclaimer without no logging text when enterprise policy value is ALLOW', async () => {
    updateHostConfig({aidaAvailability: {enterprisePolicyValue: Root.Runtime.GenAiEnterprisePolicyValue.ALLOW}});

    const {view, widget} = await createDisclaimer();

    assert.isFalse(view.input.noLogging);
    widget.detach();
  });

  it('should open settings on manage in settings tooltip click', async () => {
    const {view, widget} = await createDisclaimer();
    const showViewStub = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView');

    view.input.onManageInSettingsTooltipClick();

    assert.isTrue(showViewStub.calledOnceWith('chrome-ai'));
    widget.detach();
  });

  it('renders when AIDA becomes available', async () => {
    const checkAccessPreconditionsStub = sinon.stub(Host.AidaClient.AidaClient, 'checkAccessPreconditions');
    checkAccessPreconditionsStub.resolves(Host.AidaClient.AidaAccessPreconditions.NO_ACCOUNT_EMAIL);

    const {view, widget} = await createDisclaimer();

    assert.strictEqual(view.input.aidaAvailability, Host.AidaClient.AidaAccessPreconditions.NO_ACCOUNT_EMAIL);

    Host.AidaClient.HostConfigTracker.instance().dispatchEventToListeners(
        Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED, Host.AidaClient.AidaAccessPreconditions.AVAILABLE);

    await view.nextInput;

    assert.strictEqual(view.input.aidaAvailability, Host.AidaClient.AidaAccessPreconditions.AVAILABLE);
    widget.detach();
  });

  it('does not render when AIDA becomes unavailable', async () => {
    const checkAccessPreconditionsStub = sinon.stub(Host.AidaClient.AidaClient, 'checkAccessPreconditions');
    checkAccessPreconditionsStub.resolves(Host.AidaClient.AidaAccessPreconditions.AVAILABLE);

    const {view, widget} = await createDisclaimer();

    assert.strictEqual(view.input.aidaAvailability, Host.AidaClient.AidaAccessPreconditions.AVAILABLE);

    Host.AidaClient.HostConfigTracker.instance().dispatchEventToListeners(
        Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED, Host.AidaClient.AidaAccessPreconditions.NO_ACCOUNT_EMAIL);

    await view.nextInput;

    assert.strictEqual(view.input.aidaAvailability, Host.AidaClient.AidaAccessPreconditions.NO_ACCOUNT_EMAIL);
    widget.detach();
  });

  describe('screenshots', () => {
    it('renders disclaimer bar', async () => {
      const target = document.createElement('div');
      target.style.width = '420px';
      target.style.height = '40px';
      target.style.padding = '8px';
      renderElementIntoDOM(target, {includeCommonStyles: true});

      TextEditor.AiCodeCompletionDisclaimer.DEFAULT_SUMMARY_TOOLBAR_VIEW({
        disclaimerTooltipId: 'disclaimer-tooltip',
        spinnerTooltipId: 'spinner-tooltip',
        noLogging: false,
        aidaAvailability: Host.AidaClient.AidaAccessPreconditions.AVAILABLE,
        onManageInSettingsTooltipClick() {},
        disclaimerTextVariant: 'console',
      },
                                                                         {}, target);

      await assertScreenshot('text_editor/ai_code_completion_disclaimer.png');
    });
  });
});
