// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Root from '../../core/root/root.js';
import type * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as AiCodeCompletion from '../../models/ai_code_completion/ai_code_completion.js';
import * as TextEditor from '../../ui/components/text_editor/text_editor.js';

export class StylesAiCodeCompletionProvider {
  #aidaClient: Host.AidaClient.AidaClient = new Host.AidaClient.AidaClient();
  #aiCodeCompletionSetting = Common.Settings.Settings.instance().createSetting('ai-code-completion-enabled', false);
  #aiCodeCompletion?: AiCodeCompletion.AiCodeCompletion.AiCodeCompletion;
  #aiCodeCompletionConfig?: TextEditor.AiCodeCompletionProvider.AiCodeCompletionConfig;

  getCompletionHint?: () => string | null;
  setAiAutoCompletion?: (args: {
    text: string,
    from: number,
    startTime: number,
    onImpression: (rpcGlobalId: Host.AidaClient.RpcGlobalId, latency: number, sampleId?: number) => void,
    clearCachedRequest: () => void,
    citations: Host.AidaClient.Citation[],
    rpcGlobalId?: Host.AidaClient.RpcGlobalId,
    sampleId?: number,
  }|null) => void;

  #boundOnAidaAvailabilityChange =
      (ev: Common.EventTarget.EventTargetEvent<Host.AidaClient.AidaAccessPreconditions>): void => {
        this.#updateAiCodeCompletionStateWithAvailability(ev.data);
      };
  #boundOnSettingChange = (): void => {
    const aidaAvailability = Host.AidaClient.HostConfigTracker.instance().aidaAvailability;
    if (aidaAvailability !== undefined) {
      this.#updateAiCodeCompletionStateWithAvailability(aidaAvailability);
    }
  };

  private constructor(aiCodeCompletionConfig: TextEditor.AiCodeCompletionProvider.AiCodeCompletionConfig) {
    if (!AiCodeCompletion.AiCodeCompletion.AiCodeCompletion.isAiCodeCompletionStylesAvailable()) {
      throw new Error('AI code completion feature in Styles is not available.');
    }
    this.#aiCodeCompletionConfig = aiCodeCompletionConfig;
    Host.AidaClient.HostConfigTracker.instance().addEventListener(Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED,
                                                                  this.#boundOnAidaAvailabilityChange);
    this.#aiCodeCompletionSetting.addChangeListener(this.#boundOnSettingChange);
    const initialAvailability = Host.AidaClient.HostConfigTracker.instance().aidaAvailability;
    if (initialAvailability !== undefined) {
      this.#updateAiCodeCompletionStateWithAvailability(initialAvailability);
    }
  }

  static createInstance(aiCodeCompletionConfig: TextEditor.AiCodeCompletionProvider.AiCodeCompletionConfig):
      StylesAiCodeCompletionProvider {
    return new StylesAiCodeCompletionProvider(aiCodeCompletionConfig);
  }

  #setupAiCodeCompletion(): void {
    if (!this.#aiCodeCompletionConfig) {
      return;
    }
    if (this.#aiCodeCompletion) {
      // early return as this means that code completion was previously setup
      return;
    }
    // Adding '}' as a stop sequence so that suggestion is limited to properties for a given style section
    const stopSequences = ['}'];
    if (this.#aiCodeCompletionConfig.completionContext.stopSequences) {
      stopSequences.push(...this.#aiCodeCompletionConfig.completionContext.stopSequences);
    }
    this.#aiCodeCompletion = new AiCodeCompletion.AiCodeCompletion.AiCodeCompletion({
      aidaClient: this.#aidaClient,
      serverSideLoggingEnabled: !Root.Runtime.hostConfig.aidaAvailability?.disallowLogging,
    },

                                                                                    undefined, stopSequences);
    this.#aiCodeCompletionConfig.onFeatureEnabled();
  }

  #cleanupAiCodeCompletion(): void {
    if (!this.#aiCodeCompletion) {
      // early return as this means there is no code completion to clean up
      return;
    }
    this.#aiCodeCompletion = undefined;
    this.#aiCodeCompletionConfig?.onFeatureDisabled();
  }

  #updateAiCodeCompletionStateWithAvailability(aidaAvailability: Host.AidaClient.AidaAccessPreconditions): void {
    const isAvailable = aidaAvailability === Host.AidaClient.AidaAccessPreconditions.AVAILABLE;
    const devtoolsLocale = i18n.DevToolsLocale.DevToolsLocale.instance().locale;
    const isEnabled =
        AiCodeCompletion.AiCodeCompletion.AiCodeCompletion.isAiCodeCompletionStylesEnabled(devtoolsLocale) &&
        this.#aiCodeCompletionSetting.get();
    if (isAvailable && isEnabled) {
      this.#setupAiCodeCompletion();
    } else {
      this.#cleanupAiCodeCompletion();
    }
  }

  async triggerAiCodeCompletion(
      text: string, cursorPosition: number, isEditingName: boolean, cssProperty: SDK.CSSProperty.CSSProperty,
      cssModel: SDK.CSSModel.CSSModel): Promise<void> {
    if (!this.#aiCodeCompletion) {
      AiCodeCompletion.debugLog('Ai Code Completion is not initialized');
      return;
    }
    // Bail before reading stylesheet content, onRequestTriggered(), and UMA during validation backoff.
    if (this.#aiCodeCompletion.isValidationBackedOff()) {
      return;
    }

    const styleSheetId = cssProperty.ownerStyle.styleSheetId;
    if (!styleSheetId) {
      return;
    }

    const header = cssModel.styleSheetHeaderForId(styleSheetId);
    if (!header) {
      return;
    }

    const contentData = await header.requestContentData();
    if (TextUtils.ContentData.ContentData.isError(contentData)) {
      AiCodeCompletion.debugLog('Error while fetching content from stylesheet', contentData.error);
      return;
    }

    const content = contentData.text;
    const propertyRange = cssProperty.range;
    if (!content || !propertyRange) {
      return;
    }

    const contentText = new TextUtils.Text.Text(content);
    let currentPropertyString = '';
    const propertyStartOffset = contentText.offsetFromPosition(propertyRange.startLine, propertyRange.startColumn);
    const propertyEndOffset = contentText.offsetFromPosition(propertyRange.endLine, propertyRange.endColumn);
    let prefix = content.substring(0, propertyStartOffset);
    if (!isEditingName) {
      const nameRange = cssProperty.nameRange();
      if (nameRange) {
        const nameEndOffset = contentText.offsetFromPosition(nameRange.endLine, nameRange.endColumn);
        prefix = prefix + content.substring(propertyStartOffset, nameEndOffset) + ': ';
        currentPropertyString = content.substring(propertyStartOffset, nameEndOffset) + ': ';
      }
    }
    currentPropertyString = currentPropertyString + text;
    prefix = prefix + text;
    let suffix = content.substring(propertyEndOffset);

    const maxLength = TextEditor.AiCodeCompletionProvider.MAX_PREFIX_SUFFIX_LENGTH;
    if (prefix.length > maxLength) {
      prefix = prefix.substring(prefix.length - maxLength);
    }
    if (suffix.length > maxLength) {
      suffix = suffix.substring(0, maxLength);
    }

    const startTime = performance.now();
    // TODO(b/476098133): Consider adjusting cursor position
    const aidaSuggestion = await this.#requestAidaSuggestion(prefix, suffix, cursorPosition);
    if (!aidaSuggestion) {
      return;
    }

    this.setAiAutoCompletion?.({
      text: currentPropertyString + aidaSuggestion.suggestionText,
      from: cursorPosition,
      rpcGlobalId: aidaSuggestion.rpcGlobalId,
      sampleId: aidaSuggestion.sampleId,
      startTime,
      clearCachedRequest: this.clearCache.bind(this),
      onImpression: this.#aiCodeCompletion.registerUserImpression.bind(this.#aiCodeCompletion),
      citations: aidaSuggestion.citations,
    });
  }

  async #requestAidaSuggestion(prefix: string, suffix: string, cursorPositionAtRequest: number): Promise<{
    suggestionText: string,
    citations: Host.AidaClient.Citation[],
    rpcGlobalId?: Host.AidaClient.RpcGlobalId,
    sampleId?: number,
  }|null> {
    this.#aiCodeCompletionConfig?.onRequestTriggered();
    // Registering AiCodeCompletionRequestTriggered metric even if the request is served from cache
    Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiCodeCompletionRequestTriggeredFromStyles);

    try {
      const completionResponse = await this.#aiCodeCompletion?.completeCode(
          prefix, suffix, cursorPositionAtRequest, Host.AidaClient.AidaInferenceLanguage.CSS);
      this.#aiCodeCompletionConfig?.onResponseReceived();
      if (!completionResponse) {
        return null;
      }

      const {response, fromCache} = completionResponse;
      if (!response) {
        return null;
      }

      const sampleResponse = await this.#generateSampleForRequest(response, suffix);
      if (sampleResponse && fromCache) {
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiCodeCompletionResponseServedFromCache);
      }
      return sampleResponse;
    } catch (e) {
      AiCodeCompletion.debugLog('Error while fetching code completion suggestions from AIDA', e);
      this.#aiCodeCompletionConfig?.onResponseReceived();
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiCodeCompletionError);
    }
    return null;
  }

  async #generateSampleForRequest(response: Host.AidaClient.CompletionResponse, suffix?: string): Promise<{
    suggestionText: string,
    citations: Host.AidaClient.Citation[],
    rpcGlobalId?: Host.AidaClient.RpcGlobalId,
    sampleId?: number,
  }|null> {
    const suggestionSample = this.#pickSampleFromResponse(response);
    if (!suggestionSample) {
      return null;
    }

    const shouldBlock =
        suggestionSample.attributionMetadata?.attributionAction === Host.AidaClient.RecitationAction.BLOCK;
    if (shouldBlock) {
      return null;
    }

    const suggestionText = TextEditor.AiCodeCompletionProvider.AiCodeCompletionProvider.trimSuggestionOverlap(
        suggestionSample.generationString, suffix);
    if (suggestionText.length === 0) {
      return null;
    }

    return {
      suggestionText,
      sampleId: suggestionSample.sampleId,
      citations: suggestionSample.attributionMetadata?.citations ?? [],
      rpcGlobalId: response.metadata.rpcGlobalId,
    };
  }

  #pickSampleFromResponse(response: Host.AidaClient.CompletionResponse): Host.AidaClient.GenerationSample|null {
    if (!response.generatedSamples.length) {
      return null;
    }

    const completionHint = this.getCompletionHint?.();
    if (!completionHint) {
      return response.generatedSamples[0];
    }
    return response.generatedSamples.find(sample => sample.generationString.startsWith(completionHint)) ?? null;
  }

  clearCache(): void {
    this.#aiCodeCompletion?.clearCachedRequest();
  }

  onSuggestionAccepted(
      citations: Host.AidaClient.Citation[], rpcGlobalId?: Host.AidaClient.RpcGlobalId, sampleId?: number): void {
    this.#aiCodeCompletionConfig?.onSuggestionAccepted(citations);
    if (rpcGlobalId) {
      this.#aiCodeCompletion?.registerUserAcceptance(rpcGlobalId, sampleId);
    }
  }
}
