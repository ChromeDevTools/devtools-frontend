// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-lit-render-outside-of-view */
import '../../../../ui/kit/kit.js';
import '../../../../ui/components/tooltips/tooltips.js';
import '../../../../ui/components/spinners/spinners.js';
import * as Common from '../../../../core/common/common.js';
import * as Host from '../../../../core/host/host.js';
import * as i18n from '../../../../core/i18n/i18n.js';
import * as Platform from '../../../../core/platform/platform.js';
import * as Root from '../../../../core/root/root.js';
import * as AiAssistanceModels from '../../../../models/ai_assistance/ai_assistance.js';
import * as Buttons from '../../../../ui/components/buttons/buttons.js';
import * as Dialogs from '../../../../ui/components/dialogs/dialogs.js';
import * as UIHelpers from '../../../../ui/helpers/helpers.js';
import * as UI from '../../../../ui/legacy/legacy.js';
import * as ThemeSupport from '../../../../ui/legacy/theme_support/theme_support.js';
import { Directives, html, nothing, render } from '../../../../ui/lit/lit.js';
import * as VisualLogging from '../../../../ui/visual_logging/visual_logging.js';
import entryLabelOverlayStyles from './entryLabelOverlay.css.js';
const UIStrings = {
    /**
     * @description Accessible label for the entry label overlay in the Performance panel.
     */
    entryLabel: 'Entry label',
    /**
     * @description Accessible label prompting the user to enter text in an empty entry label field in the Performance panel.
     */
    inputTextPrompt: 'Enter an annotation label',
    /**
     * @description Button label for generating an AI-powered entry label in the Performance panel.
     */
    generateLabelButton: 'Generate label',
    /**
     * @description Accessible label for the first-run consent dialog for AI annotation suggestions in the Performance panel.
     */
    freDialog: 'Get AI-powered annotation suggestions dialog',
    /**
     * @description Accessible label for the tooltip link that opens AI settings in the Performance panel.
     */
    learnMoreAriaLabel: 'Learn more about auto annotations in settings',
    /**
     * @description Tooltip text and accessible label for the information button of the AI entry label feature in the Performance panel.
     */
    moreInfoAriaLabel: 'More information about this feature',
};
/*
* Strings that don't need to be translated at this time.
*/
const UIStringsNotTranslate = {
    /**
     * @description Tooltip link for the navigating to "AI innovations" page in settings.
     */
    learnMore: 'Learn more in settings',
    /**
     * @description Security disclaimer text displayed when the information icon on a button that generates an AI label is hovered.
     */
    generateLabelSecurityDisclaimer: 'The selected call stack is sent to Google. This data may be seen by human reviewers to improve this feature. This is an experimental AI feature and won’t always get it right.',
    /**
     * @description Enterprise users with logging off - Security disclaimer text displayed when the information icon on a button that generates an AI label is hovered.
     */
    generateLabelSecurityDisclaimerLoggingOff: 'The selected call stack is sent to Google. This data won’t be used to improve Google’s AI models. Your organization may change these settings at any time. This is an experimental AI feature and won’t always get it right.',
    /**
     * @description The `Generate AI label button` tooltip disclaimer for when the feature is not available and the reason can be checked in settings.
     */
    // eslint-disable-next-line @devtools/l10n-uistrings-sentence-punctuation -- Concatenated with learnMore in the UI to form a multi-sentence message.
    autoAnnotationNotAvailableDisclaimer: 'Auto annotations aren’t available.',
    /**
     * @description The `Generate AI label button` tooltip disclaimer for when the feature is not available because the user is offline.
     */
    autoAnnotationNotAvailableOfflineDisclaimer: 'Auto annotations aren’t available because you are offline',
    /**
     * @description Header text for the AI-powered annotations suggestions disclaimer dialog.
     */
    freDisclaimerHeader: 'Get AI-powered annotation suggestions',
    /**
     * @description Text shown when the AI-powered annotation is being generated.
     */
    generatingLabel: 'Generating label',
    /**
     * @description Text shown when the generation of the AI-powered annotation failed.
     */
    generationFailed: 'Generation failed',
    /**
     * @description First disclaimer item text for the fre dialog - AI won't always get it right.
     */
    freDisclaimerAiWontAlwaysGetItRight: 'This feature uses AI and won’t always get it right',
    /**
     * @description Second disclaimer item text for the fre dialog - trace data is sent to Google.
     */
    freDisclaimerPrivacyDataSentToGoogle: 'To generate annotation suggestions, your performance trace is sent to Google. This data may be seen by human reviewers to improve this feature.',
    /**
     * @description Second disclaimer item text for the fre dialog - trace data is sent to Google.
     */
    freDisclaimerPrivacyDataSentToGoogleNoLogging: 'To generate annotation suggestions, your performance trace is sent to Google. This data won’t be used to improve Google’s AI models. Your organization may change these settings at any time.',
    /**
     * @description Text for the 'learn more' button displayed in fre.
     */
    learnMoreButton: 'Learn more',
};
export var AIButtonState;
(function (AIButtonState) {
    AIButtonState["ENABLED"] = "enabled";
    AIButtonState["DISABLED"] = "disabled";
    AIButtonState["HIDDEN"] = "hidden";
    AIButtonState["GENERATION_FAILED"] = "generation_failed";
    AIButtonState["GENERATING_LABEL"] = "generating_label";
})(AIButtonState || (AIButtonState = {}));
const str_ = i18n.i18n.registerUIStrings('panels/timeline/overlays/components/EntryLabelOverlay.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const lockedString = i18n.i18n.lockedString;
function isAiAssistanceServerSideLoggingEnabled() {
    return !Root.Runtime.hostConfig.aidaAvailability?.disallowLogging;
}
// The label is angled on the left from the centre of the entry it belongs to.
// `LABEL_AND_CONNECTOR_SHIFT_LENGTH` specifies how many pixels to the left it is shifted.
const LABEL_AND_CONNECTOR_SHIFT_LENGTH = 8;
// Length of the line that connects the label to the entry.
const LABEL_CONNECTOR_HEIGHT = 7;
// Set the max label length to avoid labels that could signicantly increase the file size.
const MAX_LABEL_LENGTH = 100;
/**
 * Places the cursor at the end of the text in `element`.
 */
function placeCursorAtEnd(element) {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(element);
    range.collapse(false);
    selection?.removeAllRanges();
    selection?.addRange(range);
}
/**
 * Returns the CSS transform that moves the label box into place.
 */
function labelTransform(shouldDrawBelowEntry, visibleHeight) {
    // PART 1: draw the label box
    // If the label is drawn below, it is moved slightly to the right. If the
    // label is drawn above, the connector goes up and to the left, so we pull
    // the label back slightly to align it nicely.
    const xTranslation = shouldDrawBelowEntry ? LABEL_AND_CONNECTOR_SHIFT_LENGTH : -LABEL_AND_CONNECTOR_SHIFT_LENGTH;
    let transform = `translateX(${xTranslation}px)`;
    if (shouldDrawBelowEntry && visibleHeight) {
        // Move the label down from above the entry to below it. The label is positioned by default quite far above
        // the entry, hence why we add:
        // 1. the height of the entry + of the label (inc its padding). `100%` is the height of the label.
        // 2. the height of the connector (*2), so we have room to draw it
        transform += ` translateY(calc(${visibleHeight + LABEL_CONNECTOR_HEIGHT * 2}px + 100%))`;
    }
    return transform;
}
function renderAITooltip(input, opts) {
    const onLearnMoreClick = (event) => {
        // Close the tooltip before the settings open.
        if (event.target instanceof HTMLElement) {
            event.target.closest('devtools-tooltip')?.hidePopover();
        }
        input.onLearnMoreClick();
    };
    // clang-format off
    return html `<devtools-tooltip
    variant="rich"
    id=${input.tooltipId}>
      <div class="info-tooltip-container">
        ${opts.textContent} ${opts.includeSettingsButton ? html `
          <button
            class="link tooltip-link"
            role="link"
            jslog=${VisualLogging.link('open-ai-settings').track({
        click: true,
    })}
            @click=${onLearnMoreClick}
            aria-label=${i18nString(UIStrings.learnMoreAriaLabel)}
          >${lockedString(UIStringsNotTranslate.learnMore)}</button>
        ` : nothing}
      </div>
    </devtools-tooltip>`;
    // clang-format on
}
function renderGeneratingLabelAiButton() {
    // clang-format off
    return html `
    <span
      class="ai-label-loading">
      <devtools-spinner></devtools-spinner>
      <span class="generate-label-text">${lockedString(UIStringsNotTranslate.generatingLabel)}</span>
    </span>
  `;
    // clang-format on
}
function renderAiButton(input) {
    if (input.aiButtonState === "generation_failed" /* AIButtonState.GENERATION_FAILED */) {
        // Only show the error message on the first component render render after the failure.
        // clang-format off
        return html `
      <span
        class="ai-label-error">
        <devtools-icon
          class="warning extra-large"
          name="warning"
          style="color: var(--ref-palette-error50)">
        </devtools-icon>
        <span class="generate-label-text">${lockedString(UIStringsNotTranslate.generationFailed)}</span>
      </span>
    `;
        // clang-format on
    }
    const disclaimer = input.noLogging ? lockedString(UIStringsNotTranslate.generateLabelSecurityDisclaimerLoggingOff) :
        lockedString(UIStringsNotTranslate.generateLabelSecurityDisclaimer);
    // clang-format off
    return html `
    <!-- 'preventDefault' on the AI label button to prevent the label removal on blur  -->
    <span
      class="ai-label-button-wrapper only-pen-wrapper"
      @mousedown=${(e) => e.preventDefault()}>
      <button
        class="ai-label-button enabled"
        @click=${input.onAIButtonClick}
        jslog=${VisualLogging.link('timeline.annotations.ai-generate-label').track({
        click: true,
    })}>
        <devtools-icon
          class="pen-icon extra-large"
          name="pen-spark"
          style="color: var(--icon-primary);">
        </devtools-icon>
        <span class="generate-label-text">${i18nString(UIStrings.generateLabelButton)}</span>
      </button>
      <devtools-button
        aria-details=${input.tooltipId}
        class="pen-icon"
        .title=${i18nString(UIStrings.moreInfoAriaLabel)}
        .accessibleLabel=${i18nString(UIStrings.moreInfoAriaLabel)}
        .iconName=${'info'}
        .variant=${"icon" /* Buttons.Button.Variant.ICON */}
        ></devtools-button>
      ${renderAITooltip(input, {
        textContent: disclaimer,
        includeSettingsButton: true,
    })}
    </span>
  `;
    // clang-format on
}
// The disabled button rendered when the `generate AI label` feature is not available
// because of the geolocation, age or if they are not logged in into the google account.
//
// If the user is offline, display the same button with a different tooltip.
function renderDisabledAiButton(input) {
    const disclaimer = input.isOffline ? lockedString(UIStringsNotTranslate.autoAnnotationNotAvailableOfflineDisclaimer) :
        lockedString(UIStringsNotTranslate.autoAnnotationNotAvailableDisclaimer);
    // clang-format off
    return html `
    <!-- 'preventDefault' on the AI label button to prevent the label removal on blur  -->
    <span
      class="ai-label-disabled-button-wrapper only-pen-wrapper"
      @mousedown=${(e) => e.preventDefault()}>
      <button
        class="ai-label-button disabled"
        ?disabled=${true}
        @click=${input.onAIButtonClick}>
        <devtools-icon
          aria-details=${input.tooltipId}
          class="pen-icon extra-large"
          name="pen-spark"
          style="color: var(--sys-color-state-disabled);">
        </devtools-icon>
      </button>
      ${renderAITooltip(input, {
        textContent: disclaimer,
        includeSettingsButton: !input.isOffline,
    })}
    </span>
  `;
    // clang-format on
}
function renderAiButtonForState(input) {
    switch (input.aiButtonState) {
        case "hidden" /* AIButtonState.HIDDEN */:
            return nothing;
        case "enabled" /* AIButtonState.ENABLED */:
            return renderAiButton(input);
        case "generating_label" /* AIButtonState.GENERATING_LABEL */:
            return renderGeneratingLabelAiButton();
        case "generation_failed" /* AIButtonState.GENERATION_FAILED */:
            return renderAiButton(input);
        case "disabled" /* AIButtonState.DISABLED */:
            return renderDisabledAiButton(input);
        default:
            Platform.TypeScriptUtilities.assertNever(input.aiButtonState, `Unknown AI button state: ${input.aiButtonState}`);
    }
}
function handleLabelKeyDown(event, isLabelEditable, onEditComplete) {
    if (!(event.target instanceof HTMLElement)) {
        return;
    }
    const inputField = event.target;
    const allowedKeysAfterReachingLenLimit = [
        'Backspace',
        'Delete',
        'ArrowLeft',
        'ArrowRight',
    ];
    // We do not want to create multi-line labels.
    // Therefore, if the new key is `Enter` key, treat it
    // as the end of the label input and blur the input field.
    if ((event.key === Platform.KeyboardUtilities.ENTER_KEY || event.key === Platform.KeyboardUtilities.ESCAPE_KEY) &&
        !event.isComposing && isLabelEditable) {
        inputField.blur();
        onEditComplete();
        return;
    }
    // If the max limit is not reached, allow the key.
    if (inputField.textContent !== null && inputField.textContent.length <= MAX_LABEL_LENGTH) {
        return;
    }
    if (allowedKeysAfterReachingLenLimit.includes(event.key)) {
        return;
    }
    if (event.key.length === 1 && (event.ctrlKey || event.metaKey) /* Ctrl/Cmd + A for selecting all */) {
        return;
    }
    event.preventDefault();
}
function handleLabelPaste(event, onLabelPaste) {
    event.preventDefault();
    const clipboardData = event.clipboardData;
    if (!clipboardData || !(event.target instanceof HTMLElement)) {
        return;
    }
    // Remove newline characters to ensure single-line paste.
    const pastedText = clipboardData.getData('text').replace(/(\r\n|\n|\r)/gm, '');
    const newText = (event.target.textContent ?? '') + pastedText;
    onLabelPaste(newText.slice(0, MAX_LABEL_LENGTH + 1));
}
function handleLabelFocusOut(event, onFocusOut) {
    const relatedTarget = event.relatedTarget;
    if (relatedTarget instanceof Node && event.currentTarget instanceof Node &&
        event.currentTarget.contains(relatedTarget)) {
        return;
    }
    onFocusOut();
}
function entryHighlightsEqual(a, b) {
    if (a === null || b === null) {
        return a === b;
    }
    return a.width === b.width && a.height === b.height && a.cutOffTop === b.cutOffTop &&
        a.cutOffBottom === b.cutOffBottom && a.cutOffRight === b.cutOffRight;
}
export class EntryLabelRemoveEvent extends Event {
    static eventName = 'entrylabelremoveevent';
    constructor() {
        super(EntryLabelRemoveEvent.eventName);
    }
}
export class EntryLabelChangeEvent extends Event {
    newLabel;
    static eventName = 'entrylabelchangeevent';
    constructor(newLabel) {
        super(EntryLabelChangeEvent.eventName);
        this.newLabel = newLabel;
    }
}
export class LabelAnnotationsConsentDialogVisibilityChange extends Event {
    isVisible;
    static eventName = 'labelannotationsconsentdialogvisiblitychange';
    constructor(isVisible) {
        super(LabelAnnotationsConsentDialogVisibilityChange.eventName, { bubbles: true, composed: true });
        this.isVisible = isVisible;
    }
}
export class EntryLabelOverlay extends HTMLElement {
    // The label is angled on the left from the centre of the entry it belongs to.
    // `LABEL_AND_CONNECTOR_SHIFT_LENGTH` specifies how many pixels to the left it is shifted.
    static LABEL_AND_CONNECTOR_SHIFT_LENGTH = LABEL_AND_CONNECTOR_SHIFT_LENGTH;
    // Length of the line that connects the label to the entry.
    static LABEL_CONNECTOR_HEIGHT = LABEL_CONNECTOR_HEIGHT;
    // Set the max label length to avoid labels that could signicantly increase the file size.
    static MAX_LABEL_LENGTH = MAX_LABEL_LENGTH;
    #shadow = this.attachShadow({ mode: 'open' });
    // Once a label is bound for deletion, we remove it from the DOM via events
    // that are dispatched. But in the meantime the blur event of the input box
    // can fire, and that triggers a second removal. So we set this flag after
    // the first removal to avoid a duplicate event firing which is a no-op but
    // causes errors when we try to delete an already deleted annotation.
    #isPendingRemoval = false;
    // The label is set to editable when it is double clicked. If the user clicks away from the label box
    // element, the label is set to not editable until it double clicked.s
    #isLabelEditable = true;
    #entryHighlight = null;
    #labelPartsWrapper = null;
    #inputField = null;
    #inputText;
    #label;
    #shouldDrawBelowEntry;
    #noLogging;
    #tooltipId = UI.ARIAUtils.nextId('entry-label-info-tooltip-');
    /**
     * Required to generate a label with AI.
     */
    #callTree = null;
    // Creates or gets the setting if it exists.
    #aiAnnotationsEnabledSetting = Common.Settings.Settings.instance().createSetting('ai-annotations-enabled', false);
    #performanceAnnotations = new AiAssistanceModels.PerformanceAnnotations.PerformanceAnnotations({
        aidaClient: new Host.AidaClient.AidaClient(),
        serverSideLoggingEnabled: isAiAssistanceServerSideLoggingEnabled(),
    });
    /**
     * We track this because when the user is in this flow we don't want the
     * empty annotation label to be removed on blur, as we take them to the flow &
     * want to keep the label there for when they come back from the flow having
     * consented, hopefully!
     */
    #inAIConsentDialogFlow = false;
    #currAIButtonState = "hidden" /* AIButtonState.HIDDEN */;
    constructor(label, shouldDrawBelowEntry = false) {
        super();
        this.#shouldDrawBelowEntry = shouldDrawBelowEntry;
        this.#inputText = label;
        this.#label = label.trim();
        this.#noLogging = Root.Runtime.hostConfig.aidaAvailability?.enterprisePolicyValue ===
            Root.Runtime.GenAiEnterprisePolicyValue.ALLOW_WITHOUT_LOGGING;
        this.#render();
        this.#labelPartsWrapper = this.#shadow.querySelector('.label-parts-wrapper');
        this.#inputField = this.#labelPartsWrapper?.querySelector('.input-field') ?? null;
        // If the label is not empty, it was loaded from the trace file.
        // In that case, do not auto-focus it as if the user were creating it for the first time
        if (label !== '') {
            this.setLabelEditabilityAndRemoveEmptyLabel(false);
        }
    }
    /**
     * So we can provide a mocked agent in tests. Do not call this method outside of a test!
     */
    overridePerformanceAnnotationsForTest(performanceAnnotations) {
        this.#performanceAnnotations = performanceAnnotations;
    }
    /**
     * Returns the rendered height of the label input, or `null` if it has not
     * been rendered yet. `Overlays` uses this to position the overlay.
     */
    inputFieldHeight() {
        return this.#inputField?.offsetHeight || null;
    }
    #handleLabelInputKeyUp() {
        const rawText = this.#inputField?.textContent ?? '';
        this.#inputText = rawText;
        // If the label changed on key up, dispatch label changed event.
        const labelBoxTextContent = rawText.trim();
        if (labelBoxTextContent !== this.#label) {
            this.#label = labelBoxTextContent;
            this.dispatchEvent(new EntryLabelChangeEvent(this.#label));
            // Dispatch a fake change event; because we use contenteditable rather than an input, this event does not fire.
            // But we want to listen to the change event in the VE logs, so we dispatch it here.
            this.#inputField?.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
        }
        this.#setAIButtonRenderState();
        // Rerender the label component when the label text changes because we need to
        // make sure the 'auto annotation' button is only shown when the label is empty.
        this.#render();
    }
    #handleLabelPaste(text) {
        this.#inputText = text;
        const nextLabel = text.trim();
        if (nextLabel !== this.#label) {
            this.#label = nextLabel;
            this.dispatchEvent(new EntryLabelChangeEvent(this.#label));
            this.#inputField?.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
        }
        this.#setAIButtonRenderState();
        this.#render();
        if (this.#inputField) {
            placeCursorAtEnd(this.#inputField);
        }
    }
    /**
     * Sets the size of the visible part of the entry. `Overlays` sets this
     * every time it positions the overlay.
     */
    set entryHighlight(entryHighlight) {
        if (entryHighlightsEqual(entryHighlight, this.#entryHighlight)) {
            return;
        }
        this.#entryHighlight = entryHighlight;
        this.#render();
        // If the label is editable, focus cursor on it.
        // This method needs to be called after rendering the wrapper because it is the last label overlay element to render.
        // By doing this, the cursor focuses when the label is created.
        if (this.#isLabelEditable) {
            this.#focusInputBox();
        }
    }
    #focusInputBox() {
        if (!this.#inputField) {
            return;
        }
        this.#inputField.focus();
    }
    setLabelEditabilityAndRemoveEmptyLabel(editable) {
        // We skip this if we have taken the user to the AI FRE flow, because we want the label still there when they come back.
        if (this.#inAIConsentDialogFlow && editable === false) {
            return;
        }
        // Set an attribute on the host; this is used in the overlays CSS to bring
        // the focused, editable label to the top above any others.
        if (editable) {
            this.setAttribute('data-user-editing-label', 'true');
        }
        else {
            this.removeAttribute('data-user-editing-label');
        }
        this.#isLabelEditable = editable;
        this.#render();
        // If the label is editable, focus cursor on it & put the cursor at the end
        if (editable && this.#inputField) {
            placeCursorAtEnd(this.#inputField);
            this.#focusInputBox();
        }
        // If the label is empty when it is being navigated away from, dispatch an event to remove this entry overlay
        if (!editable && this.#label.length === 0 && !this.#isPendingRemoval) {
            this.#isPendingRemoval = true;
            this.dispatchEvent(new EntryLabelRemoveEvent());
        }
    }
    set callTree(callTree) {
        this.#callTree = callTree;
        // If the entry has a calltree, we need to check if we need to show the 'generate label' button.
        this.#setAIButtonRenderState();
    }
    // Generate the AI label suggestion if:
    // 1. the user has already already seen the fre dialog and confirmed the feature usage
    // or
    // 2. turned on the `generate AI labels` setting through the AI settings panel
    //
    // Otherwise, show the fre dialog with a 'Got it' button that turns the setting on.
    async #handleAiButtonClick() {
        if (this.#aiAnnotationsEnabledSetting.get()) {
            if (!this.#callTree || !this.#inputField) {
                // Shouldn't happen as we only show the Generate UI when we have this, but this satisfies TS.
                return;
            }
            try {
                // Trigger a re-render to display the loading component in the place of the button when the label is being generated.
                this.#currAIButtonState = "generating_label" /* AIButtonState.GENERATING_LABEL */;
                UI.ARIAUtils.LiveAnnouncer.alert(UIStringsNotTranslate.generatingLabel);
                // Trigger a re-render to put focus back on the input box, otherwise
                // when the button changes to a loading spinner, it loses focus and the
                // editing state is reset because the component loses focus.
                this.#render();
                this.#focusInputBox();
                const generated = await this.#performanceAnnotations.generateAIEntryLabel(this.#callTree);
                this.#inputText = generated;
                this.#label = generated;
                this.dispatchEvent(new EntryLabelChangeEvent(this.#label));
                // Reset the button state because we want to hide it if the label is not empty.
                this.#setAIButtonRenderState();
                // Trigger a re-render to hide the AI Button and display the generated label.
                this.#render();
                placeCursorAtEnd(this.#inputField);
            }
            catch {
                this.#currAIButtonState = "generation_failed" /* AIButtonState.GENERATION_FAILED */;
                this.#render();
            }
        }
        else {
            this.#inAIConsentDialogFlow = true;
            this.#render();
            const hasConsented = await this.#showUserAiFirstRunDialog();
            this.#inAIConsentDialogFlow = false;
            // This makes sure we put the user back in the editable state.
            this.setLabelEditabilityAndRemoveEmptyLabel(true);
            // If the user has consented, we now want to call this function again so
            // the label generation happens without them having to click the button
            // again.
            if (hasConsented) {
                await this.#handleAiButtonClick();
            }
        }
    }
    /**
     * @returns `true` if the user has now consented, and `false` otherwise.
     */
    async #showUserAiFirstRunDialog() {
        this.dispatchEvent(new LabelAnnotationsConsentDialogVisibilityChange(true));
        const userConsented = await Dialogs.FreDialog.FreDialog.show({
            ariaLabel: i18nString(UIStrings.freDialog),
            header: { iconName: 'pen-spark', text: lockedString(UIStringsNotTranslate.freDisclaimerHeader) },
            reminderItems: [
                {
                    iconName: 'psychiatry',
                    content: lockedString(UIStringsNotTranslate.freDisclaimerAiWontAlwaysGetItRight),
                },
                {
                    iconName: 'google',
                    content: this.#noLogging ? lockedString(UIStringsNotTranslate.freDisclaimerPrivacyDataSentToGoogleNoLogging) :
                        lockedString(UIStringsNotTranslate.freDisclaimerPrivacyDataSentToGoogle),
                },
            ],
            onLearnMoreClick: () => {
                UIHelpers.openInNewTab('https://developer.chrome.com/docs/devtools/performance/annotations#auto-annotations');
            },
            learnMoreButtonText: UIStringsNotTranslate.learnMoreButton,
        });
        this.dispatchEvent(new LabelAnnotationsConsentDialogVisibilityChange(false));
        if (userConsented) {
            this.#aiAnnotationsEnabledSetting.set(true);
        }
        return this.#aiAnnotationsEnabledSetting.get();
    }
    #setAIButtonRenderState() {
        const hasAiExperiment = Boolean(Root.Runtime.hostConfig.devToolsAiGeneratedTimelineLabels?.enabled);
        const aiDisabledByEnterprisePolicy = Root.Runtime.hostConfig.aidaAvailability?.enterprisePolicyValue ===
            Root.Runtime.GenAiEnterprisePolicyValue.DISABLE;
        // If the call tree is not available, the entry is in a track other than the main track.
        // Therefore, hide the button because, at the moment, the label can only be generated for main tracks
        const dataToGenerateLabelAvailable = this.#callTree !== null;
        /**
         * Right now if the user "retries" the AI label generation the result will
         * be almost identical because we don't change the input data or prompt. So
         * we only show the generate button if the label is empty.
         */
        const labelIsEmpty = this.#label?.length <= 0;
        if (!hasAiExperiment || aiDisabledByEnterprisePolicy || !dataToGenerateLabelAvailable || !labelIsEmpty) {
            this.#currAIButtonState = "hidden" /* AIButtonState.HIDDEN */;
        }
        else {
            // To verify whether AI can be used, check if aida is available, the user is logged in, over 18, in a supported
            // location and offline.
            const aiAvailable = Root.Runtime.hostConfig.aidaAvailability?.enabled &&
                !Root.Runtime.hostConfig.aidaAvailability?.blockedByAge &&
                !Root.Runtime.hostConfig.aidaAvailability?.blockedByGeo && navigator.onLine;
            if (aiAvailable) {
                this.#currAIButtonState = "enabled" /* AIButtonState.ENABLED */;
            }
            else {
                // If AI features are not available, we show a disabled button.
                this.#currAIButtonState = "disabled" /* AIButtonState.DISABLED */;
            }
        }
    }
    #onTooltipLearnMoreClick() {
        void UI.ViewManager.ViewManager.instance().showView('chrome-ai');
    }
    #handleFocusOut() {
        this.setLabelEditabilityAndRemoveEmptyLabel(false);
    }
    #render() {
        const inputFieldClasses = Directives.classMap({
            'input-field': true,
            // When the consent modal pops up, we want the input to look like it has focus so it visually doesn't change.
            // Once the consent flow is closed, we restore focus and maintain the appearance.
            'fake-focus-state': this.#inAIConsentDialogFlow,
        });
        const visibleHeight = this.#entryHighlight?.height;
        const connectorColor = ThemeSupport.ThemeSupport.instance().getComputedValue('--color-text-primary');
        const connectorTransform = this.#shouldDrawBelowEntry && visibleHeight ?
            `translateY(${visibleHeight + LABEL_CONNECTOR_HEIGHT}px) rotate(180deg)` :
            undefined;
        const entryHighlightClasses = Directives.classMap({
            'entry-highlight-wrapper': true,
            'cut-off-top': Boolean(this.#entryHighlight?.cutOffTop),
            'cut-off-bottom': Boolean(this.#entryHighlight?.cutOffBottom),
            'cut-off-right': Boolean(this.#entryHighlight?.cutOffRight),
        });
        const entryHighlightStyles = Directives.styleMap({
            width: this.#entryHighlight ? `${this.#entryHighlight.width}px` : undefined,
            height: this.#entryHighlight ? `${this.#entryHighlight.height}px` : undefined,
        });
        // clang-format off
        render(html `
        <style>${entryLabelOverlayStyles}</style>
        <span class="label-parts-wrapper" role="region" aria-label=${i18nString(UIStrings.entryLabel)}
          @focusout=${(e) => handleLabelFocusOut(e, () => this.#handleFocusOut())}
        >
          <span
            class="label-button-input-wrapper">
            <span
              class=${inputFieldClasses}
              role="textbox"
              style=${Directives.styleMap({ transform: labelTransform(this.#shouldDrawBelowEntry, visibleHeight) })}
              @focus=${() => {
            this.setLabelEditabilityAndRemoveEmptyLabel(true);
        }}
              @dblclick=${() => {
            this.setLabelEditabilityAndRemoveEmptyLabel(true);
        }}
              @keydown=${(e) => handleLabelKeyDown(e, this.#isLabelEditable, () => this.setLabelEditabilityAndRemoveEmptyLabel(false))}
              @paste=${(e) => handleLabelPaste(e, text => this.#handleLabelPaste(text))}
              @input=${this.#handleLabelInputKeyUp}
              contenteditable=${this.#isLabelEditable ? 'plaintext-only' : false}
              aria-label=${this.#label === '' ? i18nString(UIStrings.inputTextPrompt) : this.#label}
              .textContent=${Directives.live(this.#inputText)}
              jslog=${VisualLogging.textField('timeline.annotations.entry-label-input').track({
            keydown: true,
            click: true,
            change: true,
        })}
              tabindex="0"
            ></span>
            ${this.#isLabelEditable && this.#inputText !== '' ? html `
              <button
                class="delete-button"
                @click=${() => this.dispatchEvent(new EntryLabelRemoveEvent())}
                jslog=${VisualLogging.action('timeline.annotations.delete-entry-label').track({ click: true })}>
              <devtools-icon name="cross" class="small" style="color: var(--color-background);"
              ></devtools-icon>
              </button>
            ` : nothing}
            ${renderAiButtonForState({
            aiButtonState: this.#currAIButtonState,
            noLogging: this.#noLogging,
            isOffline: navigator.onLine === false,
            tooltipId: this.#tooltipId,
            onAIButtonClick: () => void this.#handleAiButtonClick(),
            onLearnMoreClick: this.#onTooltipLearnMoreClick.bind(this),
        })}
          </span>
          <svg
            class="connectorContainer"
            width=${LABEL_AND_CONNECTOR_SHIFT_LENGTH * 2}
            height=${LABEL_CONNECTOR_HEIGHT}
            style=${Directives.styleMap({ transform: connectorTransform })}>
            <line
              x1="0"
              y1="0"
              x2=${LABEL_AND_CONNECTOR_SHIFT_LENGTH}
              y2=${LABEL_CONNECTOR_HEIGHT}
              stroke=${connectorColor}
              stroke-width="2"></line>
            <circle
              cx=${LABEL_AND_CONNECTOR_SHIFT_LENGTH}
              cy=${LABEL_CONNECTOR_HEIGHT + 1}
              r="3"
              fill=${connectorColor}></circle>
          </svg>
          <div class=${entryHighlightClasses} style=${entryHighlightStyles}></div>
        </span>`, this.#shadow, { host: this });
        // clang-format on
    }
}
customElements.define('devtools-entry-label-overlay', EntryLabelOverlay);
//# sourceMappingURL=EntryLabelOverlay.js.map