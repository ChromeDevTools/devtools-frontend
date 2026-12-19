// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../../core/common/common.js';
import * as Host from '../../../core/host/host.js';
import * as i18n from '../../../core/i18n/i18n.js';
import * as Root from '../../../core/root/root.js';
import * as AiCodeCompletion from '../../../models/ai_code_completion/ai_code_completion.js';
import * as AiCodeGeneration from '../../../models/ai_code_generation/ai_code_generation.js';
import * as CodeMirror from '../../../third_party/codemirror.next/codemirror.next.js';
import * as UI from '../../legacy/legacy.js';
import * as VisualLogging from '../../visual_logging/visual_logging.js';
import { AccessiblePlaceholder } from './AccessiblePlaceholder.js';
import { AiCodeCompletionTeaser } from './AiCodeCompletionTeaser.js';
import { AiCodeGenerationProvider } from './AiCodeGenerationProvider.js';
import { acceptAiAutoCompleteSuggestion, aiAutoCompleteSuggestion, aiAutoCompleteSuggestionState, hasActiveAiSuggestion, setAiAutoCompleteSuggestion, showCompletionHint, } from './config.js';
export var AiCodeCompletionTeaserMode;
(function (AiCodeCompletionTeaserMode) {
    AiCodeCompletionTeaserMode["OFF"] = "off";
    AiCodeCompletionTeaserMode["ON"] = "on";
    AiCodeCompletionTeaserMode["ONLY_SHOW_ON_EMPTY"] = "onlyShowOnEmpty";
})(AiCodeCompletionTeaserMode || (AiCodeCompletionTeaserMode = {}));
export const setAiCodeCompletionTeaserMode = CodeMirror.StateEffect.define();
export const aiCodeCompletionTeaserModeState = CodeMirror.StateField.define({
    create: () => AiCodeCompletionTeaserMode.OFF,
    update(value, tr) {
        return tr.effects.find(effect => effect.is(setAiCodeCompletionTeaserMode))?.value ?? value;
    },
});
export const DELAY_BEFORE_SHOWING_RESPONSE_MS = 500;
export const AIDA_REQUEST_DEBOUNCE_TIMEOUT_MS = 200;
export const MAX_PREFIX_SUFFIX_LENGTH = 20_000;
export class AiCodeCompletionProvider {
    #aidaClient = new Host.AidaClient.AidaClient();
    #aiCodeCompletion;
    #aiCodeCompletionSetting = Common.Settings.Settings.instance().createSetting('ai-code-completion-enabled', false);
    #aiCodeCompletionTeaserDismissedSetting = Common.Settings.Settings.instance().createSetting('ai-code-completion-teaser-dismissed', false);
    #teaserCompartment = new CodeMirror.Compartment();
    #teaser;
    #suggestionRenderingTimeout;
    #editor;
    #aiCodeCompletionCitations = [];
    #aiCodeCompletionConfig;
    #aiCodeGenerationConfig;
    #aiCodeGenerationProvider;
    #boundOnAidaAvailabilityChange = (ev) => {
        this.#updateAiCodeCompletionStateWithAvailability(ev.data);
    };
    #boundOnSettingChange = () => {
        const aidaAvailability = Host.AidaClient.HostConfigTracker.instance().aidaAvailability;
        if (aidaAvailability !== undefined) {
            this.#updateAiCodeCompletionStateWithAvailability(aidaAvailability);
        }
    };
    constructor(aiCodeCompletionConfig) {
        if (!AiCodeCompletion.AiCodeCompletion.AiCodeCompletion.isAiCodeCompletionAvailable()) {
            throw new Error('AI code completion feature is not available.');
        }
        this.#aiCodeCompletionConfig = aiCodeCompletionConfig;
        if (AiCodeGeneration.AiCodeGeneration.AiCodeGeneration.isAiCodeGenerationAvailable()) {
            this.#aiCodeGenerationConfig = {
                generationContext: {
                    inferenceLanguage: this.#aiCodeCompletionConfig.completionContext.inferenceLanguage,
                    additionalPreambleContext: this.#aiCodeCompletionConfig.generationContext.additionalPreambleContext,
                },
                onSuggestionAccepted: this.#aiCodeCompletionConfig.onSuggestionAccepted.bind(this),
                onRequestTriggered: this.#aiCodeCompletionConfig.onRequestTriggered.bind(this),
                onResponseReceived: this.#aiCodeCompletionConfig.onResponseReceived.bind(this),
                disclaimerTooltipId: this.#aiCodeCompletionConfig.disclaimerTooltipId,
                disclaimerTextVariant: this.#aiCodeCompletionConfig.disclaimerTextVariant,
            };
            this.#aiCodeGenerationProvider = AiCodeGenerationProvider.createInstance(this.#aiCodeGenerationConfig);
        }
    }
    static createInstance(aiCodeCompletionConfig) {
        return new AiCodeCompletionProvider(aiCodeCompletionConfig);
    }
    extension() {
        const extensions = [
            CodeMirror.EditorView.updateListener.of(update => this.#triggerAiCodeCompletion(update)),
            this.#teaserCompartment.of([]),
            aiAutoCompleteSuggestion,
            aiCodeCompletionTeaserModeState,
            aiAutoCompleteSuggestionState,
            CodeMirror.Prec.highest(CodeMirror.keymap.of(this.#editorKeymap())),
        ];
        if (this.#aiCodeGenerationProvider) {
            extensions.push(this.#aiCodeGenerationProvider.extension());
        }
        return extensions;
    }
    dispose() {
        this.#detachTeaser();
        this.#teaser = undefined;
        this.#aiCodeCompletionSetting.removeChangeListener(this.#boundOnSettingChange);
        Host.AidaClient.HostConfigTracker.instance().removeEventListener("aidaAvailabilityChanged" /* Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED */, this.#boundOnAidaAvailabilityChange);
        this.#cleanupAiCodeCompletion();
        this.#aiCodeGenerationProvider?.dispose();
    }
    editorInitialized(editor) {
        this.#editor = editor;
        if (!this.#aiCodeCompletionSetting.get() && !this.#aiCodeCompletionTeaserDismissedSetting.get()) {
            this.#teaser = new AiCodeCompletionTeaser({
                onDetach: () => this.#detachTeaser.bind(this),
                disclaimerTextVariant: this.#aiCodeCompletionConfig?.disclaimerTextVariant,
            });
            this.#editor.editor.dispatch({ effects: this.#teaserCompartment.reconfigure([aiCodeCompletionTeaserExtension(this.#teaser)]) });
        }
        Host.AidaClient.HostConfigTracker.instance().addEventListener("aidaAvailabilityChanged" /* Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED */, this.#boundOnAidaAvailabilityChange);
        this.#aiCodeCompletionSetting.addChangeListener(this.#boundOnSettingChange);
        const initialAvailability = Host.AidaClient.HostConfigTracker.instance().aidaAvailability;
        if (initialAvailability !== undefined) {
            this.#updateAiCodeCompletionStateWithAvailability(initialAvailability);
        }
        this.#aiCodeGenerationProvider?.editorInitialized(editor);
    }
    clearCache() {
        this.#aiCodeCompletion?.clearCachedRequest();
    }
    #setupAiCodeCompletion() {
        if (!this.#editor || !this.#aiCodeCompletionConfig) {
            return;
        }
        if (this.#aiCodeCompletion) {
            // early return as this means that code completion was previously setup
            return;
        }
        this.#aiCodeCompletion = new AiCodeCompletion.AiCodeCompletion.AiCodeCompletion({
            aidaClient: this.#aidaClient,
            serverSideLoggingEnabled: !Root.Runtime.hostConfig.aidaAvailability?.disallowLogging,
        }, undefined, this.#aiCodeCompletionConfig.completionContext.stopSequences);
        this.#aiCodeCompletionConfig.onFeatureEnabled();
    }
    #cleanupAiCodeCompletion() {
        if (!this.#aiCodeCompletion) {
            // early return as this means there is no code completion to clean up
            return;
        }
        if (this.#suggestionRenderingTimeout) {
            clearTimeout(this.#suggestionRenderingTimeout);
            this.#suggestionRenderingTimeout = undefined;
        }
        this.#editor?.dispatch({
            effects: setAiAutoCompleteSuggestion.of(null),
        });
        this.#aiCodeCompletion = undefined;
        this.#aiCodeCompletionConfig?.onFeatureDisabled();
    }
    #updateAiCodeCompletionStateWithAvailability(aidaAvailability) {
        const isAvailable = aidaAvailability === "available" /* Host.AidaClient.AidaAccessPreconditions.AVAILABLE */;
        const devtoolsLocale = i18n.DevToolsLocale.DevToolsLocale.instance().locale;
        const aiCodeCompletionEnabled = AiCodeCompletion.AiCodeCompletion.AiCodeCompletion.isAiCodeCompletionEnabled(devtoolsLocale);
        const isSettingEnabled = this.#aiCodeCompletionSetting.get();
        if (isAvailable && aiCodeCompletionEnabled) {
            if (isSettingEnabled) {
                this.#detachTeaser();
                this.#setupAiCodeCompletion();
            }
            else {
                if (this.#teaser && !this.#aiCodeCompletionTeaserDismissedSetting.get()) {
                    this.#editor?.editor.dispatch({ effects: this.#teaserCompartment.reconfigure([aiCodeCompletionTeaserExtension(this.#teaser)]) });
                }
                this.#cleanupAiCodeCompletion();
            }
        }
        else {
            this.#detachTeaser();
            this.#cleanupAiCodeCompletion();
        }
    }
    #editorKeymap() {
        return [
            {
                key: 'Escape',
                run: () => {
                    if (!this.#aiCodeCompletion || !this.#editor || !hasActiveAiSuggestion(this.#editor.state)) {
                        return false;
                    }
                    if (this.#editor.state.field(aiAutoCompleteSuggestionState)?.source === "generation" /* AiSuggestionSource.GENERATION */) {
                        // If the suggestion is from code generation, we don't want to
                        // dismiss it here. The user should use the code generation
                        // provider's keymap to dismiss the suggestion.
                        return false;
                    }
                    this.#editor.dispatch({
                        effects: setAiAutoCompleteSuggestion.of(null),
                    });
                    return true;
                },
            },
            {
                key: 'Tab',
                run: this.#acceptAiSuggestion.bind(this),
            },
            {
                key: 'Enter',
                run: this.#acceptAiSuggestion.bind(this),
            },
        ];
    }
    #acceptAiSuggestion() {
        if (!this.#aiCodeCompletion || !this.#editor || !hasActiveAiSuggestion(this.#editor.state)) {
            return false;
        }
        if (this.#editor.state.field(aiAutoCompleteSuggestionState)?.source !== "completion" /* AiSuggestionSource.COMPLETION */) {
            return false;
        }
        const { accepted, suggestion } = acceptAiAutoCompleteSuggestion(this.#editor.editor);
        if (!accepted) {
            return false;
        }
        if (suggestion?.rpcGlobalId) {
            this.#aiCodeCompletion?.registerUserAcceptance(suggestion.rpcGlobalId, suggestion.sampleId);
        }
        this.#aiCodeCompletionConfig?.onSuggestionAccepted(this.#aiCodeCompletionCitations);
        return true;
    }
    #detachTeaser() {
        if (!this.#teaser) {
            return;
        }
        this.#editor?.editor.dispatch({ effects: this.#teaserCompartment.reconfigure([]) });
    }
    /**
     * This method is responsible for fetching code completion suggestions and
     * displaying them in the text editor.
     *
     * 1. **Debouncing requests:** As the user types, we don't want to send a request
     *    for every keystroke. Instead, we use debouncing to schedule a request
     *    only after the user has paused typing for a short period
     *    (AIDA_REQUEST_THROTTLER_TIMEOUT_MS). This prevents spamming the backend with
     *    requests for intermediate typing states.
     *
     * 2. **Delaying suggestions:** When a suggestion is received from the AIDA
     *    backend, we don't show it immediately. There is a minimum delay
     *    (DELAY_BEFORE_SHOWING_RESPONSE_MS) from when the request was sent to when
     *    the suggestion is displayed.
     */
    #triggerAiCodeCompletion(update) {
        if (!update.docChanged || !this.#editor || !this.#aiCodeCompletion) {
            return;
        }
        const { doc, selection } = update.state;
        const query = doc.toString();
        const cursor = selection.main.head;
        let prefix = query.substring(0, cursor);
        if (prefix.trim().length === 0) {
            return;
        }
        const completionContextPrefix = this.#aiCodeCompletionConfig?.completionContext.getPrefix?.();
        if (completionContextPrefix) {
            prefix = completionContextPrefix + prefix;
        }
        if (prefix.length > MAX_PREFIX_SUFFIX_LENGTH) {
            prefix = prefix.substring(prefix.length - MAX_PREFIX_SUFFIX_LENGTH);
        }
        const suffix = query.substring(cursor, cursor + MAX_PREFIX_SUFFIX_LENGTH);
        this.#debouncedRequestAidaSuggestion(prefix, suffix, cursor, this.#aiCodeCompletionConfig?.completionContext.inferenceLanguage, this.#aiCodeCompletionConfig?.completionContext.additionalFiles);
    }
    #debouncedRequestAidaSuggestion = Common.Debouncer.debounce((prefix, suffix, cursorPositionAtRequest, inferenceLanguage, additionalFiles) => {
        void this.#requestAidaSuggestion(prefix, suffix, cursorPositionAtRequest, inferenceLanguage, additionalFiles);
    }, AIDA_REQUEST_DEBOUNCE_TIMEOUT_MS);
    async #requestAidaSuggestion(prefix, suffix, cursorPositionAtRequest, inferenceLanguage, additionalFiles) {
        // Bail before onRequestTriggered() and UMA so debounced keystrokes during backoff do not inflate request counts.
        if (this.#aiCodeCompletion?.isValidationBackedOff()) {
            return;
        }
        this.#aiCodeCompletionCitations = [];
        if (!this.#aiCodeCompletion) {
            AiCodeCompletion.debugLog('Ai Code Completion is not initialized');
            this.#aiCodeCompletionConfig?.onResponseReceived();
            Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiCodeCompletionError);
            return;
        }
        const startTime = performance.now();
        this.#aiCodeCompletionConfig?.onRequestTriggered();
        // Registering AiCodeCompletionRequestTriggered metric even if the request is served from cache
        const disclaimerTextVariant = this.#aiCodeCompletionConfig?.disclaimerTextVariant;
        if (disclaimerTextVariant === 'console') {
            Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiCodeCompletionRequestTriggeredFromConsole);
        }
        else if (disclaimerTextVariant === 'sources') {
            Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiCodeCompletionRequestTriggeredFromSources);
        }
        try {
            const completionResponse = await this.#aiCodeCompletion.completeCode(prefix, suffix, cursorPositionAtRequest, inferenceLanguage, additionalFiles);
            if (!completionResponse) {
                this.#aiCodeCompletionConfig?.onResponseReceived();
                return;
            }
            const { response, fromCache } = completionResponse;
            if (!response) {
                this.#aiCodeCompletionConfig?.onResponseReceived();
                return;
            }
            const sampleResponse = await this.#generateSampleForRequest(response, prefix, suffix);
            if (!sampleResponse) {
                this.#aiCodeCompletionConfig?.onResponseReceived();
                return;
            }
            const { suggestionText, sampleId, citations, rpcGlobalId, } = sampleResponse;
            const remainingDelay = Math.max(DELAY_BEFORE_SHOWING_RESPONSE_MS - (performance.now() - startTime), 0);
            this.#suggestionRenderingTimeout = window.setTimeout(() => {
                const currentCursorPosition = this.#editor?.editor.state.selection.main.head;
                if (currentCursorPosition !== cursorPositionAtRequest) {
                    this.#aiCodeCompletionConfig?.onResponseReceived();
                    return;
                }
                if (this.#aiCodeCompletion) {
                    this.#editor?.dispatch({
                        effects: setAiAutoCompleteSuggestion.of({
                            text: suggestionText,
                            from: cursorPositionAtRequest,
                            rpcGlobalId,
                            sampleId,
                            startTime,
                            clearCachedRequest: this.clearCache.bind(this),
                            onImpression: this.#aiCodeCompletion?.registerUserImpression.bind(this.#aiCodeCompletion),
                            source: "completion" /* AiSuggestionSource.COMPLETION */,
                        }),
                    });
                }
                if (fromCache) {
                    Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiCodeCompletionResponseServedFromCache);
                }
                AiCodeCompletion.debugLog('Suggestion dispatched to the editor', suggestionText, 'at cursor position', cursorPositionAtRequest);
                this.#aiCodeCompletionCitations = citations;
                this.#aiCodeCompletionConfig?.onResponseReceived();
            }, remainingDelay);
        }
        catch (e) {
            AiCodeCompletion.debugLog('Error while fetching code completion suggestions from AIDA', e);
            this.#aiCodeCompletionConfig?.onResponseReceived();
            Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiCodeCompletionError);
        }
    }
    async #generateSampleForRequest(response, prefix, suffix) {
        const suggestionSample = this.#pickSampleFromResponse(response);
        if (!suggestionSample) {
            return null;
        }
        const shouldBlock = suggestionSample.attributionMetadata?.attributionAction === Host.AidaClient.RecitationAction.BLOCK;
        if (shouldBlock) {
            return null;
        }
        const isRepetitive = this.#checkIfSuggestionRepeatsExistingText(suggestionSample.generationString, prefix, suffix);
        if (isRepetitive) {
            return null;
        }
        const suggestionText = AiCodeCompletionProvider.trimSuggestionOverlap(suggestionSample.generationString, suffix);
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
    #pickSampleFromResponse(response) {
        if (!response.generatedSamples.length) {
            return null;
        }
        // `currentHint` is the portion of a standard autocomplete suggestion that the user has not yet typed.
        // For example, if the user types `document.queryS` and the autocomplete suggests `document.querySelector`,
        // the `currentHint` is `elector`.
        const currentHintInMenu = this.#editor?.editor.plugin(showCompletionHint)?.currentHint;
        if (!currentHintInMenu) {
            return response.generatedSamples[0];
        }
        // TODO(ergunsh): This does not handle looking for `selectedCompletion`. The `currentHint` is `null`
        // for the Sources panel case.
        // Even though there is no match, we still return the first suggestion which will be displayed
        // when the traditional autocomplete menu is closed.
        return response.generatedSamples.find(sample => sample.generationString.startsWith(currentHintInMenu)) ??
            response.generatedSamples[0];
    }
    #checkIfSuggestionRepeatsExistingText(generationString, prefix, suffix) {
        return Boolean(prefix.includes(generationString.trim()) || suffix?.includes(generationString.trim()));
    }
    /**
     * Removes the end of a suggestion if it overlaps with the start of the suffix.
     */
    static trimSuggestionOverlap(generationString, suffix) {
        if (!suffix) {
            return generationString;
        }
        // Iterate from the longest possible overlap down to the shortest
        for (let i = Math.min(generationString.length, suffix.length); i > 0; i--) {
            const overlapCandidate = suffix.substring(0, i);
            if (generationString.endsWith(overlapCandidate)) {
                return generationString.slice(0, -i);
            }
        }
        return generationString;
    }
}
function aiCodeCompletionTeaserExtension(teaser) {
    return CodeMirror.ViewPlugin.fromClass(class {
        view;
        teaser;
        #teaserDecoration = CodeMirror.Decoration.none;
        #teaserMode;
        #teaserDisplayTimeout;
        constructor(view) {
            this.view = view;
            this.teaser = teaser;
            this.#teaserMode = view.state.field(aiCodeCompletionTeaserModeState);
            this.#setupDecoration();
        }
        destroy() {
            window.clearTimeout(this.#teaserDisplayTimeout);
        }
        update(update) {
            const currentTeaserMode = update.state.field(aiCodeCompletionTeaserModeState);
            if (currentTeaserMode !== this.#teaserMode) {
                this.#teaserMode = currentTeaserMode;
                this.#setupDecoration();
                return;
            }
            if (this.#teaserMode === AiCodeCompletionTeaserMode.ONLY_SHOW_ON_EMPTY && update.docChanged) {
                this.#updateTeaserDecorationForOnlyShowOnEmptyMode();
            }
            else if (this.#teaserMode === AiCodeCompletionTeaserMode.ON) {
                if (update.docChanged) {
                    this.#teaserDecoration = CodeMirror.Decoration.none;
                    window.clearTimeout(this.#teaserDisplayTimeout);
                    this.#updateTeaserDecorationForOnMode();
                }
                else if (update.selectionSet && update.state.doc.length > 0) {
                    this.#teaserDecoration = CodeMirror.Decoration.none;
                }
            }
        }
        get decorations() {
            return this.#teaserDecoration;
        }
        #setupDecoration() {
            switch (this.#teaserMode) {
                case AiCodeCompletionTeaserMode.ON:
                    this.#updateTeaserDecorationForOnModeImmediately();
                    return;
                case AiCodeCompletionTeaserMode.ONLY_SHOW_ON_EMPTY:
                    this.#updateTeaserDecorationForOnlyShowOnEmptyMode();
                    return;
                case AiCodeCompletionTeaserMode.OFF:
                    this.#teaserDecoration = CodeMirror.Decoration.none;
                    return;
            }
        }
        #updateTeaserDecorationForOnlyShowOnEmptyMode() {
            if (this.view.state.doc.length === 0) {
                this.#addTeaserWidget(0);
            }
            else {
                this.#teaserDecoration = CodeMirror.Decoration.none;
            }
        }
        #updateTeaserDecorationForOnMode = Common.Debouncer.debounce(() => {
            this.#teaserDisplayTimeout = window.setTimeout(() => {
                this.#updateTeaserDecorationForOnModeImmediately();
                this.view.dispatch({});
            }, DELAY_BEFORE_SHOWING_RESPONSE_MS);
        }, AIDA_REQUEST_DEBOUNCE_TIMEOUT_MS);
        #updateTeaserDecorationForOnModeImmediately() {
            const cursorPosition = this.view.state.selection.main.head;
            const line = this.view.state.doc.lineAt(cursorPosition);
            if (cursorPosition >= line.to) {
                this.#addTeaserWidget(cursorPosition);
            }
        }
        #addTeaserWidget(pos) {
            this.#teaserDecoration = CodeMirror.Decoration.set([
                CodeMirror.Decoration.widget({ widget: new AccessiblePlaceholder(this.teaser), side: 1 }).range(pos),
            ]);
        }
    }, {
        decorations: v => v.decorations,
        eventHandlers: {
            mousedown(event) {
                // Required for mouse click to propagate to the "Don't show again" span in teaser.
                return (event.target instanceof Node && teaser.contentElement.contains(event.target));
            },
            keydown(event) {
                if (!UI.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event) || teaser.isHidden()) {
                    return false;
                }
                if (event.key === 'i') {
                    event.consume(true);
                    void VisualLogging.logKeyDown(event.currentTarget, event, 'ai-code-completion-teaser.fre');
                    void this.teaser.onAction(event);
                    return true;
                }
                if (event.key === 'x') {
                    event.consume(true);
                    void VisualLogging.logKeyDown(event.currentTarget, event, 'ai-code-completion-teaser.dismiss');
                    this.teaser.onDismiss(event);
                    return true;
                }
                return false;
            },
        },
    });
}
//# sourceMappingURL=AiCodeCompletionProvider.js.map