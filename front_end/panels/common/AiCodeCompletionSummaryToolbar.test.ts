// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Host from '../../core/host/host.js';
import {assertScreenshot, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';

import * as Common from './common.js';

describe('AiCodeCompletionSummaryToolbar', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let aidaAvailabilityStub: sinon.SinonStub;

  beforeEach(() => {
    sinon.stub(Host.AidaClient.HostConfigTracker.instance(), 'pollAidaAvailability').callsFake(async () => {});
    aidaAvailabilityStub = sinon.stub(Host.AidaClient.HostConfigTracker.instance(), 'aidaAvailability')
                               .get(() => Host.AidaClient.AidaAccessPreconditions.AVAILABLE);
  });

  async function createToolbar() {
    const view = createViewFunctionStub(Common.AiCodeCompletionSummaryToolbar.AiCodeCompletionSummaryToolbar);
    const widget = new Common.AiCodeCompletionSummaryToolbar.AiCodeCompletionSummaryToolbar({
      citationsTooltipId: 'citations-tooltip',
      disclaimerTooltipId: 'disclaimer-tooltip',
      spinnerTooltipId: 'spinner-tooltip',
      hasTopBorder: false,
      disclaimerTextVariant: 'sources',
    },
                                                                                            view);
    widget.markAsRoot();
    renderElementIntoDOM(widget);
    await view.nextInput;
    return {view, widget};
  }

  it('should update citations', async () => {
    const {view, widget} = await createToolbar();
    const expectedCitations = new Set();

    assert.deepEqual(view.input.citations, expectedCitations);

    widget.updateCitations(['https://example.com/1']);
    await view.nextInput;

    expectedCitations.add('https://example.com/1');
    assert.deepEqual(view.input.citations, expectedCitations);

    widget.updateCitations(['https://example.com/2']);
    await view.nextInput;

    expectedCitations.add('https://example.com/2');
    assert.deepEqual(view.input.citations, expectedCitations);

    widget.detach();
  });

  it('should not add duplicate citations', async () => {
    const {view, widget} = await createToolbar();
    const expectedCitations = new Set();

    assert.deepEqual(view.input.citations, expectedCitations);

    widget.updateCitations(['https://example.com/1']);
    await view.nextInput;

    expectedCitations.add('https://example.com/1');
    assert.deepEqual(view.input.citations, expectedCitations);

    widget.updateCitations(['https://example.com/1']);
    await view.nextInput;

    assert.deepEqual(view.input.citations, expectedCitations);

    widget.detach();
  });

  it('should clear citations', async () => {
    const {view, widget} = await createToolbar();
    const expectedCitations = new Set();
    expectedCitations.add('https://example.com/1');
    widget.updateCitations(['https://example.com/1']);
    await view.nextInput;

    assert.deepEqual(view.input.citations, expectedCitations);

    widget.clearCitations();
    await view.nextInput;

    expectedCitations.clear();
    assert.deepEqual(view.input.citations, expectedCitations);

    widget.detach();
  });

  it('replaces and clears citations via the citations setter', async () => {
    const {view, widget} = await createToolbar();

    widget.citations = new Set(['https://example.com/1', 'https://example.com/2']);
    await view.nextInput;
    assert.deepEqual(view.input.citations, new Set(['https://example.com/1', 'https://example.com/2']));

    widget.citations = new Set(['https://example.com/2', 'https://example.com/3']);
    await view.nextInput;
    assert.deepEqual(view.input.citations, new Set(['https://example.com/2', 'https://example.com/3']));

    widget.citations = new Set();
    await view.nextInput;
    assert.deepEqual(view.input.citations, new Set());

    widget.detach();
  });

  it('renders when AIDA becomes available', async () => {
    aidaAvailabilityStub.get(() => Host.AidaClient.AidaAccessPreconditions.NO_ACCOUNT_EMAIL);

    const {view, widget} = await createToolbar();

    assert.strictEqual(view.input.aidaAvailability, Host.AidaClient.AidaAccessPreconditions.NO_ACCOUNT_EMAIL);

    Host.AidaClient.HostConfigTracker.instance().dispatchEventToListeners(
        Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED, Host.AidaClient.AidaAccessPreconditions.AVAILABLE);

    await view.nextInput;

    assert.strictEqual(view.input.aidaAvailability, Host.AidaClient.AidaAccessPreconditions.AVAILABLE);
    widget.detach();
  });

  it('does not render when AIDA becomes unavailable', async () => {
    aidaAvailabilityStub.get(() => Host.AidaClient.AidaAccessPreconditions.AVAILABLE);

    const {view, widget} = await createToolbar();

    assert.strictEqual(view.input.aidaAvailability, Host.AidaClient.AidaAccessPreconditions.AVAILABLE);

    Host.AidaClient.HostConfigTracker.instance().dispatchEventToListeners(
        Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED, Host.AidaClient.AidaAccessPreconditions.NO_ACCOUNT_EMAIL);

    await view.nextInput;

    assert.strictEqual(view.input.aidaAvailability, Host.AidaClient.AidaAccessPreconditions.NO_ACCOUNT_EMAIL);
    widget.detach();
  });

  it('ignores non-http(s) and invalid citation URLs', async () => {
    const {view, widget} = await createToolbar();
    widget.updateCitations([
      'devtools://devtools/bundled/devtools_app.html',
      'file:///etc/passwd',
      'data:text/plain,hi',
      'blob:https://example.com/id',
      'javascript:void(0)',
      'not-a-url',
      'http://example.com/http',
      'https://example.com/https',
    ]);
    await view.nextInput;

    assert.deepEqual(view.input.citations, new Set(['http://example.com/http', 'https://example.com/https']));

    widget.detach();
  });

  it('renders nothing when both disclaimer and citations are absent', () => {
    const target = document.createElement('div');
    renderElementIntoDOM(target);
    Common.AiCodeCompletionSummaryToolbar.DEFAULT_SUMMARY_TOOLBAR_VIEW({
      citationsTooltipId: 'citations-tooltip',
      disclaimerTooltipId: undefined,
      spinnerTooltipId: undefined,
      hasTopBorder: false,
      citations: new Set(),
      loading: false,
      aidaAvailability: Host.AidaClient.AidaAccessPreconditions.AVAILABLE,
    },
                                                                       undefined, target);

    assert.isNull(target.querySelector('.ai-code-completion-summary-toolbar'));
  });

  describe('screenshots', () => {
    function createTarget(width: string) {
      const container = document.createElement('div');
      container.style.containerType = 'inline-size';
      container.style.width = width;

      const target = document.createElement('div');
      target.style.width = width;
      target.style.height = '200px';

      container.appendChild(target);
      renderElementIntoDOM(container, {includeCommonStyles: true});

      return target;
    }

    it('renders correct wide layout', async () => {
      const target = createTarget('700px');
      const citations = new Set<string>(['https://example.com/1']);
      Common.AiCodeCompletionSummaryToolbar.DEFAULT_SUMMARY_TOOLBAR_VIEW({
        citationsTooltipId: 'citations-tooltip',
        disclaimerTooltipId: 'disclaimer-tooltip',
        spinnerTooltipId: 'spinner-tooltip',
        hasTopBorder: false,
        disclaimerTextVariant: 'sources',
        citations,
        loading: false,
        aidaAvailability: Host.AidaClient.AidaAccessPreconditions.AVAILABLE,
      },
                                                                         undefined, target);

      await assertScreenshot('panels/common/ai-code-completion-summary-toolbar-wide.png');
    });

    it('renders correct narrow layout', async () => {
      const target = createTarget('400px');
      const citations = new Set<string>(['https://example.com/1']);
      Common.AiCodeCompletionSummaryToolbar.DEFAULT_SUMMARY_TOOLBAR_VIEW({
        citationsTooltipId: 'citations-tooltip',
        disclaimerTooltipId: 'disclaimer-tooltip',
        spinnerTooltipId: 'spinner-tooltip',
        hasTopBorder: false,
        disclaimerTextVariant: 'sources',
        citations,
        loading: false,
        aidaAvailability: Host.AidaClient.AidaAccessPreconditions.AVAILABLE,
      },
                                                                         undefined, target);

      await assertScreenshot('panels/common/ai-code-completion-summary-toolbar-narrow.png');
    });
  });
});
