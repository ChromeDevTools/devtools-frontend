// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as AiCodeCompletion from '../../models/ai_code_completion/ai_code_completion.js';
import {createTarget, updateHostConfig} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import * as TextEditor from '../../ui/components/text_editor/text_editor.js';

import * as Elements from './elements.js';

function createProvider(): {
  provider: Elements.StylesAiCodeCompletionProvider.StylesAiCodeCompletionProvider,
  config: TextEditor.AiCodeCompletionProvider.AiCodeCompletionConfig,
} {
  const config: TextEditor.AiCodeCompletionProvider.AiCodeCompletionConfig = {
    disclaimerTooltipId: 'styles-disclaimer-tooltip',
    disclaimerTextVariant: 'styles',
    completionContext: {},
    generationContext: {},
    onFeatureEnabled: () => {},
    onFeatureDisabled: () => {},
    onSuggestionAccepted: () => {},
    onRequestTriggered: () => {},
    onResponseReceived: () => {},
  };
  const provider = Elements.StylesAiCodeCompletionProvider.StylesAiCodeCompletionProvider.createInstance(config);
  provider.getCompletionHint = () => null;
  provider.setAiAutoCompletion = () => {};
  return {provider, config};
}

function createCssModelAndProperty(): {cssModel: SDK.CSSModel.CSSModel, cssProperty: SDK.CSSProperty.CSSProperty} {
  const cssContent = 'body { color: red; }';
  const header = sinon.createStubInstance(SDK.CSSStyleSheetHeader.CSSStyleSheetHeader);
  header.requestContentData.resolves(
      new TextUtils.ContentData.ContentData(cssContent, /* isBase64=*/ false, 'text/css'));
  const target = createTarget();
  const cssModel = new SDK.CSSModel.CSSModel(target);
  sinon.stub(cssModel, 'styleSheetHeaderForId').returns(header);
  const cssProperty = new SDK.CSSProperty.CSSProperty(
      {styleSheetId: 'test-sheet-id'} as SDK.CSSStyleDeclaration.CSSStyleDeclaration,
      0,
      'color',
      'red',
      true,
      false,
      true,
      false,
      'color: red;',
      new TextUtils.TextRange.TextRange(0, 7, 0, 18),
  );
  return {cssModel, cssProperty};
}

describe('StylesAiCodeCompletionProvider', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  let clock: sinon.SinonFakeTimers;

  beforeEach(() => {
    clock = sinon.useFakeTimers();
    updateHostConfig({
      devToolsAiCodeCompletionStyles: {
        enabled: true,
      },
      aidaAvailability: {
        enabled: true,
        blockedByAge: false,
        blockedByGeo: false,
        blockedByEnterprisePolicy: false,
      },
    });

    sinon.stub(Host.AidaClient.HostConfigTracker.instance(), 'pollAidaAvailability').resolves();
    sinon.stub(Host.AidaClient.HostConfigTracker.instance(), 'aidaAvailability')
        .get(() => Host.AidaClient.AidaAccessPreconditions.AVAILABLE);
    Common.Settings.Settings.instance().createSetting('ai-code-completion-enabled', false).set(true);
  });

  it('does not create a provider when the feature is disabled', () => {
    updateHostConfig({
      devToolsAiCodeCompletionStyles: {
        enabled: false,
      },
    });
    assert.throws(() => createProvider(), 'AI code completion feature in Styles is not available.');
  });

  describe('Triggers code completion', () => {
    it('when property name is being edited', async () => {
      const completeCodeStub = sinon.stub(AiCodeCompletion.AiCodeCompletion.AiCodeCompletion.prototype, 'completeCode');
      const {provider} = createProvider();
      const {cssModel, cssProperty} = createCssModelAndProperty();
      await clock.tickAsync(0);  // for the initial onAidaAvailabilityChange call

      await provider.triggerAiCodeCompletion('backgro', 7, true, cssProperty, cssModel);

      sinon.assert.calledOnce(completeCodeStub);
      const [prefix, suffix, cursorPosition, language] = completeCodeStub.firstCall.args;
      assert.deepEqual(prefix, 'body { backgro');
      assert.deepEqual(suffix, ' }');
      assert.deepEqual(cursorPosition, 7);
      assert.deepEqual(language, Host.AidaClient.AidaInferenceLanguage.CSS);
    });

    it('when property value is being edited', async () => {
      const completeCodeStub = sinon.stub(AiCodeCompletion.AiCodeCompletion.AiCodeCompletion.prototype, 'completeCode');
      const {provider} = createProvider();
      const {cssModel, cssProperty} = createCssModelAndProperty();
      await clock.tickAsync(0);  // for the initial onAidaAvailabilityChange call

      await provider.triggerAiCodeCompletion('pur', 3, false, cssProperty, cssModel);

      sinon.assert.calledOnce(completeCodeStub);
      const [prefix, suffix, cursorPosition, language] = completeCodeStub.firstCall.args;
      assert.deepEqual(prefix, 'body { color: pur');
      assert.deepEqual(suffix, ' }');
      assert.deepEqual(cursorPosition, 3);
      assert.deepEqual(language, Host.AidaClient.AidaInferenceLanguage.CSS);
    });

    it('caps prefix and suffix to MAX_PREFIX_SUFFIX_LENGTH', async () => {
      const completeCodeStub = sinon.stub(AiCodeCompletion.AiCodeCompletion.AiCodeCompletion.prototype, 'completeCode');
      const {provider} = createProvider();

      const maxLength = TextEditor.AiCodeCompletionProvider.MAX_PREFIX_SUFFIX_LENGTH;
      const largePrefix = 'a'.repeat(maxLength + 10);
      const largeSuffix = 'b'.repeat(maxLength + 10);
      const cssContent = `${largePrefix}body { color: red; }${largeSuffix}`;

      const header = sinon.createStubInstance(SDK.CSSStyleSheetHeader.CSSStyleSheetHeader);
      header.requestContentData.resolves(
          new TextUtils.ContentData.ContentData(cssContent, /* isBase64=*/ false, 'text/css'));
      const target = createTarget();
      const cssModel = new SDK.CSSModel.CSSModel(target);
      sinon.stub(cssModel, 'styleSheetHeaderForId').returns(header);

      const cssProperty = new SDK.CSSProperty.CSSProperty(
          {styleSheetId: 'test-sheet-id'} as SDK.CSSStyleDeclaration.CSSStyleDeclaration,
          0,
          'color',
          'red',
          true,
          false,
          true,
          false,
          'color: red;',
          new TextUtils.TextRange.TextRange(0, largePrefix.length + 7, 0, largePrefix.length + 18),
      );

      await clock.tickAsync(0);

      await provider.triggerAiCodeCompletion('pur', 3, false, cssProperty, cssModel);

      sinon.assert.calledOnce(completeCodeStub);
      const [prefix, suffix] = completeCodeStub.firstCall.args;
      assert.strictEqual(prefix.length, maxLength);
      assert.isTrue(prefix.endsWith('body { color: pur'));
      assert.strictEqual(suffix.length, maxLength);
      assert.isTrue(suffix.startsWith(' }bbbb'));
    });
  });

  it('makes a callback when AIDA returns a suggestion', async () => {
    const completeCodeStub =
        sinon.stub(AiCodeCompletion.AiCodeCompletion.AiCodeCompletion.prototype, 'completeCode').resolves({
          response: {
            generatedSamples: [{
              generationString: 'suggestion',
              score: 1,
            }],
            metadata: {rpcGlobalId: 1},
          },
          fromCache: false,
        });
    const {provider, config} = createProvider();
    const setAiAutoCompletionSpy = sinon.spy(provider, 'setAiAutoCompletion');
    const onRequestTriggeredSpy = sinon.spy(config, 'onRequestTriggered');
    const onResponseReceivedSpy = sinon.spy(config, 'onResponseReceived');
    const {cssModel, cssProperty} = createCssModelAndProperty();
    await clock.tickAsync(0);

    await provider.triggerAiCodeCompletion('bl', 2, false, cssProperty, cssModel);

    sinon.assert.calledOnce(onRequestTriggeredSpy);
    sinon.assert.calledOnce(completeCodeStub);
    const [prefix, suffix] = completeCodeStub.firstCall.args;
    assert.strictEqual(prefix, 'body { color: bl');
    assert.strictEqual(suffix, ' }');
    sinon.assert.calledOnce(onResponseReceivedSpy);
    sinon.assert.calledOnce(setAiAutoCompletionSpy);
    const completionArgs = (setAiAutoCompletionSpy).firstCall.args[0];
    assert.isNotNull(completionArgs);
    assert.strictEqual(completionArgs.text, 'color: blsuggestion');
  });

  it('skips requests and UMA during validation backoff', async () => {
    const completeCodeStub =
        sinon.stub(Host.AidaClient.AidaClient.prototype, 'completeCode')
            .rejects(new Host.AidaClient.AidaValidationRequiredError(
                'permission denied', Platform.DevToolsPath.urlString`https://accounts.google.com/v`));
    const actionTakenStub = sinon.stub(Host.userMetrics, 'actionTaken');
    const {provider, config} = createProvider();
    const onRequestTriggeredSpy = sinon.spy(config, 'onRequestTriggered');
    const {cssModel, cssProperty} = createCssModelAndProperty();
    await clock.tickAsync(0);

    await provider.triggerAiCodeCompletion('bl', 2, false, cssProperty, cssModel);
    await provider.triggerAiCodeCompletion('blu', 3, false, cssProperty, cssModel);

    sinon.assert.calledOnce(completeCodeStub);
    sinon.assert.calledOnce(onRequestTriggeredSpy);
    sinon.assert.callCount(actionTakenStub.withArgs(Host.UserMetrics.Action.AiCodeCompletionRequestTriggeredFromStyles),
                           1);
  });
});
