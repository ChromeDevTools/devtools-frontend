// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import '../../ui/kit/kit.js';
import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtilsMarkdown from '../../core/text_utils/markdown/markdown.js';
import * as AiAssistanceModel from '../../models/ai_assistance/ai_assistance.js';
import * as Badges from '../../models/badges/badges.js';
import * as LHModel from '../../models/lighthouse/lighthouse.js';
import * as Workspace from '../../models/workspace/workspace.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as Dialogs from '../../ui/components/dialogs/dialogs.js';
import * as Snackbars from '../../ui/components/snackbars/snackbars.js';
import * as UIHelpers from '../../ui/helpers/helpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import * as LighthousePanel from '../lighthouse/lighthouse.js';
import * as NetworkForward from '../network/forward/forward.js';
import * as NetworkPanel from '../network/network.js';
import * as TimelinePanel from '../timeline/timeline.js';
import aiAssistancePanelStyles from './aiAssistancePanel.css.js';
import { AccessibilityAgentMarkdownRenderer } from './components/AccessibilityAgentMarkdownRenderer.js';
import { AIv2MarkdownRenderer, } from './components/AIv2MarkdownRenderer.js';
import { ChatView, } from './components/ChatView.js';
import { DisabledWidget } from './components/DisabledWidget.js';
import { ExploreWidget } from './components/ExploreWidget.js';
import { MarkdownRendererWithCodeBlock } from './components/MarkdownRendererWithCodeBlock.js';
import { OptInChangeDialog } from './components/OptInChangeDialog.js';
import { PerformanceAgentMarkdownRenderer } from './components/PerformanceAgentMarkdownRenderer.js';
import { WalkthroughView, } from './components/WalkthroughView.js';
import { saveToDisk } from './ExportConversation.js';
const { html } = Lit;
const { widget } = UI.Widget;
const AI_ASSISTANCE_SEND_FEEDBACK = 'https://crbug.com/364805393';
const AI_ASSISTANCE_HELP = 'https://developer.chrome.com/docs/devtools/ai-assistance';
const WALKTHROUGH_SIDEBAR_BREAKPOINT = 700;
const WALKTHROUGH_SIDEBAR_INITIAL_WIDTH = 400;
// Ignores approvals that arrive within this window after a permission prompt appears, so input meant for something
// else (such as the second click of a double-click on the previous prompt) cannot approve it. The value matches the
// 500 ms double-click interval that Chromium's InputEventActivationProtector uses for dialog buttons.
const PERMISSION_PROMPT_INPUT_PROTECTION_MS = 500;
const UIStrings = {
    /**
     * @description AI assistance UI text for creating a new chat.
     */
    newChat: 'New chat',
    /**
     * @description AI assistance UI tooltip text for the help button.
     */
    help: 'Help',
    /**
     * @description AI assistance UI tooltip text for the settings button (gear icon).
     */
    settings: 'Settings',
    /**
     * @description AI assistance UI tooltip for sending feedback.
     */
    sendFeedback: 'Send feedback',
    /**
     * @description Announcement text for screen readers when a new chat is created.
     */
    newChatCreated: 'New chat created',
    /**
     * @description Announcement text for screen readers when the chat is deleted.
     */
    chatDeleted: 'Chat deleted',
    /**
     * @description AI assistance UI text for selecting a history entry.
     */
    history: 'History',
    /**
     * @description AI assistance UI text for deleting the current chat session from local history.
     */
    deleteChat: 'Delete local chat',
    /**
     * @description AI assistance UI text for deleting all local history entries.
     */
    clearChatHistory: 'Clear local chats',
    /**
     * @description AI assistance UI text explaining that the user has no past conversations.
     */
    noPastConversations: 'No past conversations',
    /**
     * @description Placeholder text for an inactive text field. When active, it's used for the user's input to AI assistance.
     */
    followTheSteps: 'Follow the steps above to ask a question',
    /**
     * @description Disclaimer text right after the chat input.
     */
    inputDisclaimerForEmptyState: 'This is an experimental AI feature and won’t always get it right',
    /**
     * @description The message shown in a toast when the response is copied to the clipboard.
     */
    responseCopiedToClipboard: 'Response copied to clipboard',
    /**
     * @description Heading text and accessible label for the AI assistance consent dialog shown when sending a prompt before turning on AI assistance.
     */
    consentDialogHeader: 'Turn on AI assistance',
    /**
     * @description Secondary button label in the AI assistance consent dialog to open AI settings.
     */
    consentDialogManageSettingsButton: 'Manage in settings',
    /**
     * @description Reminder item in the AI assistance consent dialog explaining that generative AI features may be inaccurate.
     */
    consentExperimentalFeatures: 'These features use generative AI and may provide inaccurate or offensive information that doesn’t represent Google’s views',
    /**
     * @description Reminder item in the AI assistance consent dialog explaining what data is sent to Google and that human reviewers may see it.
     */
    consentSendsData: 'To generate explanations, chat messages, data accessible for this site via DevTools panels and Web APIs, and items you select such as network requests, files, and performance traces are sent to Google and may be seen by human reviewers to improve this feature. This is an experimental AI feature and won’t always get it right.',
    /**
     * @description Reminder item in the AI assistance consent dialog explaining what data is sent to Google when enterprise logging is disabled.
     */
    consentSendsDataNoLogging: 'To generate explanations, chat messages, data accessible for this site via DevTools panels and Web APIs, and items you select such as network requests, files, and performance traces are sent to Google. The content you submit and that is generated by this feature won’t be used to improve Google’s AI models. This is an experimental AI feature and won’t always get it right.',
    /**
     * @description Reminder item in the AI assistance consent dialog explaining regional limits on data collection.
     */
    consentDataCollection: 'Depending on your region, Google may refrain from data collection',
    /**
     * @description Reminder item in the AI assistance consent dialog explaining enterprise and regional limits on data collection.
     */
    consentDataCollectionNoLogging: 'Depending on your Google account management and/or region, Google may refrain from data collection',
    /**
     * @description Reminder item in the AI assistance consent dialog referencing the terms of service and privacy policy.
     * @example {Google Terms of Service} PH1
     * @example {Google Privacy Policy} PH2
     */
    consentTermsOfServicePrivacyNotice: 'Use of these features is subject to the {PH1} and {PH2}',
    /**
     * @description Link text for the Google Terms of Service, inserted into the terms-of-service reminder sentence in the AI assistance consent dialog.
     */
    termsOfService: 'Google Terms of Service',
    /**
     * @description Link text for the Google Privacy Policy, inserted into the terms-of-service reminder sentence in the AI assistance consent dialog.
     */
    privacyNotice: 'Google Privacy Policy',
    /**
     * @description Reminder item in the AI assistance consent dialog explaining that AI assistance can be turned off in DevTools settings.
     */
    consentDisableAnytime: 'You can turn off AI assistance at any time in DevTools settings',
};
/*
* Strings that don't need to be translated at this time.
*/
const UIStringsNotTranslate = {
    /**
     * @description Announcement text for screen readers when the conversation starts.
     */
    answerLoading: 'Answer loading',
    /**
     * @description Announcement text for screen readers when the answer comes.
     */
    answerReady: 'Answer ready',
    /**
     * @description Title for the first step of the walkthrough.
     */
    analyzingData: 'Analyzing data',
    /**
     * @description Placeholder text for the input shown when the conversation is blocked because a cross-origin context was selected.
     */
    crossOriginError: 'To talk about data from another origin, start a new chat',
    /**
     * @description Placeholder text for the chat UI input.
     */
    inputPlaceholderForStyling: 'Ask a question about the selected element',
    /**
     * @description Placeholder text for the chat UI input.
     */
    inputPlaceholderForNetwork: 'Ask a question about the selected network request',
    /**
     * @description Placeholder text for the chat UI input.
     */
    inputPlaceholderForFile: 'Ask a question about the selected file',
    /**
     * @description Placeholder text for the chat UI input.
     */
    inputPlaceholderForPerformanceWithNoRecording: 'Record a performance trace and select an item to ask a question',
    /**
     * @description Placeholder text for the chat UI input when there is no context selected.
     */
    inputPlaceholderForStylingNoContext: 'Select an element to ask a question',
    /**
     * @description Placeholder text for the chat UI input when there is no context selected.
     */
    inputPlaceholderForNetworkNoContext: 'Select a network request to ask a question',
    /**
     * @description Placeholder text for the chat UI input when there is no context selected.
     */
    inputPlaceholderForFileNoContext: 'Select a file to ask a question',
    /**
     * @description Placeholder text for the chat UI input.
     */
    inputPlaceholderForPerformanceTrace: 'Ask a question about the selected performance trace',
    /**
     *@description Placeholder text for the chat UI input.
     */
    inputPlaceholderForPerformanceTraceNoContext: 'Record or select a performance trace to ask a question',
    /**
     *@description Placeholder text for the chat UI input.
     */
    inputPlaceholderForNoContext: 'Ask AI Assistance',
    /**
     * @description Placeholder text for the chat UI input.
     */
    inputPlaceholderForAccessibility: 'Ask a question about the selected Lighthouse report',
    /**
     * @description Placeholder text for the chat UI input when there is no context selected.
     */
    inputPlaceholderForAccessibilityNoContext: 'Generate a Lighthouse report to ask a question',
    /**
     * @description Disclaimer text right after the chat input.
     */
    inputDisclaimer: 'Chat messages, data accessible for this site via DevTools panels and Web APIs, and items you select such as network requests, files, and performance traces are sent to Google and may be seen by human reviewers to improve this feature. This is an experimental AI feature and won’t always get it right.',
    /**
     * @description Disclaimer text right after the chat input when enterprise logging is off.
     */
    inputDisclaimerEnterpriseNoLogging: 'Chat messages, data accessible for this site via DevTools panels and Web APIs, and items you select such as network requests, files, and performance traces are sent to Google. The content submitted to and generated by this feature won’t be used to improve Google’s AI models. This is an experimental AI feature and won’t always get it right.',
};
const str_ = i18n.i18n.registerUIStrings('panels/ai_assistance/AiAssistancePanel.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const lockedString = i18n.i18n.lockedString;
function selectedElementFilter(maybeNode) {
    if (maybeNode) {
        return maybeNode.nodeType() === Node.ELEMENT_NODE ? maybeNode : null;
    }
    return null;
}
async function getEmptyStateSuggestions(conversation) {
    const context = conversation?.selectedContext;
    if (context) {
        const specialSuggestions = await context.getSuggestions();
        if (specialSuggestions) {
            return specialSuggestions;
        }
    }
    if (!conversation?.type || conversation.isReadOnly) {
        return [];
    }
    switch (conversation.type) {
        case "freestyler" /* AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING */:
            return [
                { title: 'What can you help me with?', jslogContext: 'styling-default' },
                { title: 'Why isn’t this element visible?', jslogContext: 'styling-default' },
                { title: 'How do I center this element?', jslogContext: 'styling-default' },
            ];
        case "drjones-file" /* AiAssistanceModel.AiHistoryStorage.ConversationType.FILE */:
            return [
                { title: 'What does this script do?', jslogContext: 'file-default' },
                { title: 'Is the script optimized for performance?', jslogContext: 'file-default' },
                { title: 'Does the script handle user input safely?', jslogContext: 'file-default' },
            ];
        case "accessibility" /* AiAssistanceModel.AiHistoryStorage.ConversationType.ACCESSIBILITY */:
            return [
                { title: 'How can I fix accessibility issues on my page?', jslogContext: 'accessibility-default' },
                { title: 'What accessibility issues exist on my page?', jslogContext: 'accessibility-default' },
            ];
        case "drjones-network-request" /* AiAssistanceModel.AiHistoryStorage.ConversationType.NETWORK */:
            return [
                { title: 'Why is this network request taking so long?', jslogContext: 'network-default' },
                { title: 'Are there any security headers present?', jslogContext: 'network-default' },
                { title: 'Why is the request failing?', jslogContext: 'network-default' },
            ];
        case "drjones-performance-full" /* AiAssistanceModel.AiHistoryStorage.ConversationType.PERFORMANCE */: {
            return [
                { title: 'What performance issues exist with my page?', jslogContext: 'performance-default' },
            ];
        }
        case "none" /* AiAssistanceModel.AiHistoryStorage.ConversationType.NONE */: {
            return [
                { title: 'What can you help me with?', jslogContext: 'empty' },
                { title: 'What performance issues exist on the page?', jslogContext: 'empty' },
                { title: 'What are the slowest network requests on this page?', jslogContext: 'empty' },
            ];
        }
        case "storage" /* AiAssistanceModel.AiHistoryStorage.ConversationType.STORAGE */: {
            return [
                { title: 'How is localStorage used on this page?', jslogContext: 'storage-default' },
                { title: 'How is sessionStorage used on this page?', jslogContext: 'storage-default' },
                { title: 'What cookies are stored for this page?', jslogContext: 'storage-default' },
            ];
        }
        default:
            Platform.assertNever(conversation.type, 'Unknown conversation type');
    }
}
function createV2MarkdownRenderer(conversation) {
    const options = {
        getOriginLock: () => conversation.getOriginLock(),
    };
    const primaryTarget = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
    const domModel = primaryTarget?.model(SDK.DOMModel.DOMModel);
    const resourceTreeModel = primaryTarget?.model(SDK.ResourceTreeModel.ResourceTreeModel);
    const context = conversation?.selectedContext;
    if (context instanceof AiAssistanceModel.PerformanceTraceContext.PerformanceTraceContext) {
        const focus = context.getItem();
        options.mainFrameId = focus.parsedTrace.data.Meta.mainFrameId;
        options.lookupTraceEvent = focus.lookupEvent.bind(focus);
    }
    else {
        if (domModel) {
            options.mainDocumentURL = domModel.existingDocument()?.documentURL;
        }
        if (resourceTreeModel) {
            options.mainFrameId = resourceTreeModel.mainFrame?.id;
        }
    }
    return new AIv2MarkdownRenderer(options);
}
function getMarkdownRenderer(conversation) {
    if (conversation?.type === "drjones-performance-full" /* AiAssistanceModel.AiHistoryStorage.ConversationType.PERFORMANCE */ &&
        conversation.isReadOnly) {
        // Handle historical conversations (can't linkify anything).
        return new PerformanceAgentMarkdownRenderer();
    }
    if (Root.Runtime.hostConfig.devToolsAiV2Architecture?.enabled && conversation && !conversation.isReadOnly) {
        return createV2MarkdownRenderer(conversation);
    }
    const context = conversation?.selectedContext;
    if (context instanceof AiAssistanceModel.PerformanceTraceContext.PerformanceTraceContext) {
        const focus = context.getItem();
        return new PerformanceAgentMarkdownRenderer(focus.parsedTrace.data.Meta.mainFrameId, focus.lookupEvent.bind(focus));
    }
    if (conversation?.type === "drjones-performance-full" /* AiAssistanceModel.AiHistoryStorage.ConversationType.PERFORMANCE */) {
        // Handle historical conversations (can't linkify anything).
        return new PerformanceAgentMarkdownRenderer();
    }
    if (conversation?.type === "accessibility" /* AiAssistanceModel.AiHistoryStorage.ConversationType.ACCESSIBILITY */) {
        const domModel = SDK.TargetManager.TargetManager.instance().primaryPageTarget()?.model(SDK.DOMModel.DOMModel);
        const mainDocumentURL = domModel?.existingDocument()?.documentURL;
        return new AccessibilityAgentMarkdownRenderer(mainDocumentURL);
    }
    return new MarkdownRendererWithCodeBlock({
        getEstablishedOrigin: () => conversation?.origin,
    });
}
export var ViewState;
(function (ViewState) {
    ViewState["DISABLED_VIEW"] = "disabled-view";
    ViewState["CHAT_VIEW"] = "chat-view";
    ViewState["EXPLORE_VIEW"] = "explore-view";
})(ViewState || (ViewState = {}));
function toolbarView(input) {
    // clang-format off
    return html `
    <div class="toolbar-container" role="toolbar" jslog=${VisualLogging.toolbar()}>
      <devtools-toolbar class="freestyler-left-toolbar" role="presentation">
      ${input.showChatActions
        ? html `<devtools-button
          title=${i18nString(UIStrings.newChat)}
          aria-label=${i18nString(UIStrings.newChat)}
          .iconName=${'plus'}
          .jslogContext=${'freestyler.new-chat'}
          .variant=${"toolbar" /* Buttons.Button.Variant.TOOLBAR */}
          @click=${input.onNewChatClick}></devtools-button>
        <div class="toolbar-divider"></div>
        <devtools-menu-button
          .iconName=${'history'}
          .accessibleLabel=${i18nString(UIStrings.history)}
          .jslogContext=${'freestyler.history'}
          .populateMenuCall=${input.populateHistoryMenu}
        ></devtools-menu-button>`
        : Lit.nothing}
        ${input.showActiveConversationActions ? html `
          <devtools-button
              title=${i18nString(UIStrings.deleteChat)}
              aria-label=${i18nString(UIStrings.deleteChat)}
              .iconName=${'bin'}
              .jslogContext=${'freestyler.delete'}
              .variant=${"toolbar" /* Buttons.Button.Variant.TOOLBAR */}
              @click=${input.onDeleteClick}>
          </devtools-button>` : Lit.nothing}
      </devtools-toolbar>
      <devtools-toolbar class="freestyler-right-toolbar" role="presentation">
        <devtools-link
          class="toolbar-feedback-link"
          title=${i18nString(UIStrings.sendFeedback)}
          href=${AI_ASSISTANCE_SEND_FEEDBACK}
          jslogcontext=${'freestyler.send-feedback'}
        >${i18nString(UIStrings.sendFeedback)}</devtools-link>
        <div class="toolbar-divider"></div>
        <devtools-button
          title=${i18nString(UIStrings.help)}
          aria-label=${i18nString(UIStrings.help)}
          .iconName=${'help'}
          .jslogContext=${'freestyler.help'}
          .variant=${"toolbar" /* Buttons.Button.Variant.TOOLBAR */}
          @click=${input.onHelpClick}></devtools-button>
        <devtools-button
          title=${i18nString(UIStrings.settings)}
          aria-label=${i18nString(UIStrings.settings)}
          .iconName=${'gear'}
          .jslogContext=${'freestyler.settings'}
          .variant=${"toolbar" /* Buttons.Button.Variant.TOOLBAR */}
          @click=${input.onSettingsClick}></devtools-button>
      </devtools-toolbar>
    </div>
  `;
    // clang-format on
}
export function defaultView(input, output, target) {
    // clang-format off
    function renderState() {
        switch (input.state) {
            case "chat-view" /* ViewState.CHAT_VIEW */: {
                return html `<devtools-ai-chat-view
          .props=${input.props}
          ${Lit.Directives.ref(el => {
                    if (!el || !(el instanceof ChatView)) {
                        return;
                    }
                    output.chatView = el;
                })}
        ></devtools-ai-chat-view>`;
            }
            case "explore-view" /* ViewState.EXPLORE_VIEW */:
                return html `<devtools-widget class="fill-panel" ${widget(ExploreWidget)}>
                    </devtools-widget>`;
            case "disabled-view" /* ViewState.DISABLED_VIEW */:
                return html `<devtools-widget class="fill-panel" ${widget(DisabledWidget, input.props)}>
                    </devtools-widget>`;
        }
    }
    const shouldShowWalkthrough = input.state === "chat-view" /* ViewState.CHAT_VIEW */ && input.props.walkthrough.isExpanded;
    /**
     * We want to mark the walkthrough as loading only if it's showing the last
     * message. Otherwise, a previous walkthrough will show as loading if we
     * rely only on the isLoading flag.
     */
    let walkthroughIsForLastMessage = false;
    if (input.state === "chat-view" /* ViewState.CHAT_VIEW */) {
        const lastMessage = input.props.messages.at(-1);
        if (lastMessage && input.props.walkthrough.activeSidebarMessage?.id === lastMessage.id) {
            walkthroughIsForLastMessage = true;
        }
    }
    Lit.render(html `
    <style>${aiAssistancePanelStyles}</style>
    ${toolbarView(input)}
    <div class="ai-assistance-view-container">
      <devtools-split-view
        name="ai-assistance-split-view-state"
        direction="column"
        sidebar-position="second"
        show=${shouldShowWalkthrough && !input.props.walkthrough.isInlined ? 'both' : 'main'}
        sidebar-initial-size=${WALKTHROUGH_SIDEBAR_INITIAL_WIDTH}
      >
        <div slot="main" class="main-view">
          ${renderState()}
        </div>
        ${shouldShowWalkthrough ? html `
          <devtools-widget slot="sidebar" ${widget(WalkthroughView, {
        message: input.props.walkthrough.activeSidebarMessage,
        isLoading: input.props.isLoading && walkthroughIsForLastMessage,
        markdownRenderer: input.props.markdownRenderer,
        onToggle: input.props.walkthrough.onToggle,
    })}></devtools-widget>` : Lit.nothing}
      </devtools-split-view>
    </div>
  `, target);
    // clang-format on
}
function createDOMNodeContext(node) {
    if (!node) {
        return null;
    }
    return new AiAssistanceModel.DOMNodeContext.DOMNodeContext(node);
}
function createFileContext(file) {
    if (!file) {
        return null;
    }
    return new AiAssistanceModel.FileContext.FileContext(file);
}
function createLighthouseContext(report) {
    if (!report) {
        return null;
    }
    return new AiAssistanceModel.LighthouseContext.LighthouseContext(report.report);
}
function createRequestContext(request) {
    if (!request) {
        return null;
    }
    const calculator = NetworkPanel.NetworkPanel.NetworkPanel.instance().networkLogView.timeCalculator();
    return new AiAssistanceModel.RequestContext.RequestContext(request, calculator);
}
function createPerformanceTraceContext(focus) {
    if (!focus) {
        return null;
    }
    return new AiAssistanceModel.PerformanceTraceContext.PerformanceTraceContext(focus);
}
function createStorageContext(item) {
    if (!item) {
        return null;
    }
    return new AiAssistanceModel.StorageContext.StorageContext(item);
}
let panelInstance;
export class AiAssistancePanel extends UI.Panel.Panel {
    static panelName = 'freestyler';
    // NodeJS debugging does not have Elements panel, thus this action might not exist.
    #toggleSearchElementAction;
    #aidaClient;
    #conversationSummary;
    #viewOutput = {};
    #aiAssistanceEnabledSetting;
    #changeManager = new AiAssistanceModel.ChangeManager.ChangeManager(SDK.TargetManager.TargetManager.instance());
    #alwaysAllowedTools = new AiAssistanceModel.AlwaysAllowedTools.AlwaysAllowedTools(Common.Settings.Settings.instance());
    #mutex = new Common.Mutex.Mutex();
    #conversation;
    #selectedFile = null;
    #selectedElement = null;
    #selectedPerformanceTrace = null;
    #selectedRequest = null;
    #selectedLighthouse = null;
    #selectedStorage = null;
    // Messages displayed in the `ChatView` component.
    #messages = [];
    // Stores the availability status of the `AidaClient` and the reason for unavailability, if any.
    #aidaAvailability;
    #timelinePanelInstance = null;
    #runAbortController = null;
    #walkthrough = {
        isInlined: false,
        isExpanded: false,
        activeSidebarMessage: null,
        inlineExpandedMessages: [],
    };
    #textInputValue = '';
    #isShowingConsentDialog = false;
    view;
    constructor(view = defaultView, { aidaClient, aidaAvailability }) {
        super(AiAssistancePanel.panelName);
        this.view = view;
        this.#aiAssistanceEnabledSetting = this.#getAiAssistanceEnabledSetting();
        this.#aidaClient = aidaClient;
        this.#aidaAvailability = aidaAvailability;
        if (UI.ActionRegistry.ActionRegistry.instance().hasAction('elements.toggle-element-search')) {
            this.#toggleSearchElementAction =
                UI.ActionRegistry.ActionRegistry.instance().getAction('elements.toggle-element-search');
        }
    }
    get #isLoading() {
        return this.#runAbortController !== null;
    }
    #getToolbarInput() {
        const showChatActions = this.#shouldShowChatActions();
        return {
            isLoading: this.#isLoading,
            showChatActions,
            showActiveConversationActions: showChatActions && Boolean(this.#conversation && !this.#conversation.isEmpty),
            onNewChatClick: this.#handleNewChatRequest.bind(this),
            populateHistoryMenu: this.#populateHistoryMenu.bind(this),
            onDeleteClick: this.#onDeleteClicked.bind(this),
            onExportConversationClick: this.#onExportConversationClick.bind(this),
            onHelpClick: () => {
                UIHelpers.openInNewTab(AI_ASSISTANCE_HELP);
            },
            onSettingsClick: () => {
                void UI.ViewManager.ViewManager.instance().showView('chrome-ai');
            },
        };
    }
    /**
     * Checks whether multimodal input is enabled for the active conversation.
     *
     * Requires the shared `devToolsFreestyler.multimodal` flag and a supported
     * conversation (any conversation type in V2, or `ConversationType.STYLING`
     * in V1). When `inputType` is `MultimodalInputType.UPLOADED_IMAGE`,
     * `devToolsFreestyler.multimodalUploadInput` must also be enabled.
     */
    #isMultimodalInputEnabled(inputType) {
        if (!this.#conversation || !Root.Runtime.hostConfig.devToolsFreestyler?.multimodal) {
            return false;
        }
        const conversationSupported = AiAssistanceModel.AiUtils.isAiV2Enabled() ||
            this.#conversation.type === "freestyler" /* AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING */;
        if (!conversationSupported) {
            return false;
        }
        if (inputType === "uploaded-image" /* AiAssistanceModel.AiAgent.MultimodalInputType.UPLOADED_IMAGE */) {
            return Boolean(Root.Runtime.hostConfig.devToolsFreestyler?.multimodalUploadInput);
        }
        return true;
    }
    async #getPanelViewInput() {
        const hasDisabledReasons = AiAssistanceModel.AiUtils.getDisabledReasons(this.#aidaAvailability).length > 0;
        const isOptedIn = Boolean(this.#aiAssistanceEnabledSetting.getIfNotDisabled());
        // Un-opted-in users eligible for inline first-prompt consent fall back to
        // DISABLED_VIEW when there is no conversation because EXPLORE_VIEW has no prompt input.
        const canShowInlineConsentChat = this.#isEligibleForInlineConsent() && Boolean(this.#conversation);
        if (hasDisabledReasons || (!isOptedIn && !canShowInlineConsentChat)) {
            return {
                state: "disabled-view" /* ViewState.DISABLED_VIEW */,
                props: {
                    aidaAvailability: this.#aidaAvailability,
                },
            };
        }
        if (this.#conversation) {
            const emptyStateSuggestions = await getEmptyStateSuggestions(this.#conversation);
            const markdownRenderer = getMarkdownRenderer(this.#conversation);
            let onContextAdd = null;
            if (AiAssistanceModel.AiUtils.isContextSelectionEnabled() &&
                // Only add it the button if can have anything already selected
                this.#getConversationContext(this.#getDefaultConversationType())) {
                onContextAdd = this.#handleContextAdd.bind(this);
            }
            // Capture the rendered conversation so summary and feedback callbacks
            // keep reading its logging state if the user switches chats before re-render.
            const conversation = this.#conversation;
            return {
                state: "chat-view" /* ViewState.CHAT_VIEW */,
                props: {
                    blockedByCrossOrigin: this.#conversation.isBlockedByOrigin,
                    isLoading: this.#isLoading,
                    messages: this.#messages,
                    /**
                     * We pass either the selected context with isContextSelected=true
                     * to make sure the pill is show with normal styling and a remove button.
                     * Or we pass the panels default context with isContextSelected=false
                     * to display a placeholder pill with neutral styling and an add button.
                     */
                    context: this.#conversation.selectedContext ?? this.#getConversationContext(this.#getDefaultConversationType()),
                    isContextSelected: Boolean(this.#conversation.selectedContext),
                    conversationType: this.#conversation.type,
                    isReadOnly: this.#conversation.isReadOnly ?? false,
                    inspectElementToggled: this.#toggleSearchElementAction?.toggled() ?? false,
                    // TODO(b/587704208): Re-enable the written feedback form once supported.
                    canShowFreeFormFeedback: false,
                    multimodalInputEnabled: this.#isMultimodalInputEnabled(),
                    isTextInputDisabled: this.#isTextInputDisabled(),
                    emptyStateSuggestions,
                    inputPlaceholder: this.#getChatInputPlaceholder(),
                    disclaimerText: this.#getDisclaimerText(),
                    textInputValue: this.#textInputValue,
                    onTextChange: (text) => {
                        this.#textInputValue = text;
                    },
                    onExportConversation: this.#onExportConversationClick.bind(this),
                    uploadImageInputEnabled: this.#isMultimodalInputEnabled("uploaded-image" /* AiAssistanceModel.AiAgent.MultimodalInputType.UPLOADED_IMAGE */),
                    markdownRenderer,
                    conversationMarkdown: conversation.getConversationMarkdown(),
                    generateConversationSummary: async (markdown) => {
                        // Block stale callbacks from sending AIDA summary requests before the opt-out re-render completes.
                        if (!this.#aiAssistanceEnabledSetting.getIfNotDisabled()) {
                            throw new Error('AI assistance is disabled');
                        }
                        if (!this.#conversationSummary) {
                            this.#conversationSummary = new AiAssistanceModel.ConversationSummary.ConversationSummary({
                                aidaClient: this.#aidaClient,
                            });
                        }
                        return await this.#conversationSummary.summarizeConversation(markdown, conversation.serverSideLoggingAllowed);
                    },
                    onTextSubmit: (text, imageInput, multimodalInputType) => {
                        const submit = () => {
                            void this.#submitQuery(text, imageInput, multimodalInputType);
                        };
                        if (!this.#aiAssistanceEnabledSetting.getIfNotDisabled()) {
                            return this.#requestInlineConsent().then(accepted => {
                                if (!accepted) {
                                    return false;
                                }
                                submit();
                                return true;
                            });
                        }
                        const seenSetting = Common.Settings.Settings.instance().resolve(AiAssistanceModel.AiUtils.aiAssistanceV2OptInChangeDialogSeenSettingDescriptor);
                        if (!seenSetting.get()) {
                            return new Promise(resolve => {
                                OptInChangeDialog.show({
                                    onGotIt: () => {
                                        seenSetting.set(true);
                                        submit();
                                        resolve(true);
                                    },
                                    onManageSettings: () => {
                                        seenSetting.set(true);
                                        void UI.ViewManager.ViewManager.instance().showView('chrome-ai');
                                        resolve(false);
                                    },
                                });
                            });
                        }
                        submit();
                        return true;
                    },
                    onInspectElementClick: this.#handleSelectElementClick.bind(this),
                    onFeedbackSubmit: this.#handleFeedbackSubmit.bind(this, conversation),
                    onCancelClick: this.#cancel.bind(this),
                    onContextClick: this.#handleContextClick.bind(this),
                    onNewConversation: this.#handleNewChatRequest.bind(this),
                    onCopyResponseClick: this.#onCopyResponseClick.bind(this),
                    onContextRemoved: AiAssistanceModel.AiUtils.isContextSelectionEnabled() ? this.#handleContextRemoved.bind(this) : null,
                    onContextAdd,
                    walkthrough: {
                        onToggle: this.#toggleWalkthrough.bind(this),
                        onOpen: this.#openWalkthrough.bind(this),
                        isExpanded: this.#walkthrough.isExpanded,
                        isInlined: this.#walkthrough.isInlined,
                        activeSidebarMessage: this.#walkthrough.activeSidebarMessage,
                        inlineExpandedMessages: this.#walkthrough.inlineExpandedMessages,
                    },
                },
            };
        }
        return {
            state: "explore-view" /* ViewState.EXPLORE_VIEW */,
        };
    }
    // Responsive logic for Walkthrough
    onResize() {
        super.onResize();
        this.#updateWalkthroughResponsiveness();
    }
    #updateWalkthroughResponsiveness() {
        const isNarrow = this.contentElement.offsetWidth < WALKTHROUGH_SIDEBAR_BREAKPOINT;
        if (isNarrow === this.#walkthrough.isInlined) {
            return;
        }
        this.#walkthrough.isInlined = isNarrow;
        if (!this.#walkthrough.isExpanded) {
            // If nothing was expanded, we just ensure the state is clean.
            this.#walkthrough.activeSidebarMessage = null;
            this.#walkthrough.inlineExpandedMessages = [];
            this.requestUpdate();
            return;
        }
        if (isNarrow) {
            // Wide -> Inline: the walkthrough that was open stays expanded
            this.#walkthrough.inlineExpandedMessages =
                this.#walkthrough.activeSidebarMessage ? [this.#walkthrough.activeSidebarMessage] : [];
        }
        else {
            // Inline -> Wide: the last walkthrough that the user opened stays expanded
            this.#walkthrough.activeSidebarMessage = this.#walkthrough.inlineExpandedMessages.at(-1) ?? null;
        }
        this.requestUpdate();
    }
    #openWalkthrough(message) {
        if (!this.#walkthrough.inlineExpandedMessages.some(m => m.id === message.id)) {
            this.#walkthrough.inlineExpandedMessages.push(message);
        }
        this.#walkthrough.activeSidebarMessage = message;
        this.#walkthrough.isExpanded = true;
        this.requestUpdate();
    }
    /**
     * Toggles the expanded state of a walkthrough.
     *
     * In Wide (sidebar) mode:
     * - Opening a message's walkthrough shows the sidebar for that message.
     * - Closing the sidebar hides the walkthrough for the currently active message.
     *
     * In Narrow (inline) mode:
     * - Any number of walkthroughs can be open at once.
     * - Opening/closing a message's walkthrough only affects that message's inline display.
     */
    #toggleWalkthrough(isOpen, message) {
        if (isOpen) { // If we are opening a walkthrough, ensure it's in our list of expanded messages.
            this.#openWalkthrough(message);
            return;
        }
        // If we are closing a walkthrough, remove it from the list of expanded messages.
        this.#walkthrough.inlineExpandedMessages =
            this.#walkthrough.inlineExpandedMessages.filter(m => m.id !== message.id);
        if (this.#walkthrough.isInlined) {
            // In Narrow mode, the global expanded state tracks if at least one walkthrough is open.
            this.#walkthrough.isExpanded = this.#walkthrough.inlineExpandedMessages.length > 0;
            // If the message we just closed was the active one, we pick a new active message
            // from the remaining open ones (if any). This ensures that if the user
            // re-opens the sidebar later, it shows the most recently opened walkthrough.
            if (this.#walkthrough.activeSidebarMessage?.id === message.id) {
                this.#walkthrough.activeSidebarMessage = this.#walkthrough.inlineExpandedMessages.at(-1) ?? null;
            }
        }
        else {
            // In Wide mode, closing the sidebar means we are no longer expanded globally.
            this.#walkthrough.isExpanded = false;
            this.#walkthrough.activeSidebarMessage = null;
        }
        this.requestUpdate();
    }
    #getAiAssistanceEnabledSetting() {
        return new AiAssistanceModel.AiSetting.AiSetting(AiAssistanceModel.AiUtils.aiAssistanceEnabledSettingDescriptor, Host.AidaClient.HostConfigTracker.instance(), Common.Settings.Settings.instance());
    }
    static async instance(opts = { forceNew: null }) {
        const { forceNew } = opts;
        if (!panelInstance || forceNew) {
            const aidaClient = new Host.AidaClient.AidaClient();
            const aidaAvailability = Host.AidaClient.HostConfigTracker.instance().aidaAvailability ??
                await Host.AidaClient.AidaClient.checkAccessPreconditions();
            panelInstance = new AiAssistancePanel(defaultView, { aidaClient, aidaAvailability });
        }
        return panelInstance;
    }
    /**
     * Called when the TimelinePanel instance changes. We use this to listen to
     * the status of if the user is viewing a trace or not, and update the
     * placeholder text in the panel accordingly. We do this because if the user
     * has an active trace, we show different text than if they are viewing
     * the performance panel but have no trace imported.
     */
    #bindTimelineTraceListener() {
        const timelinePanel = UI.Context.Context.instance().flavor(TimelinePanel.TimelinePanel.TimelinePanel);
        // Avoid binding multiple times.
        if (timelinePanel === this.#timelinePanelInstance) {
            return;
        }
        // Ensure we clear up any listener from the old TimelinePanel instance.
        this.#timelinePanelInstance?.removeEventListener("IsViewingTrace" /* TimelinePanel.TimelinePanel.Events.IS_VIEWING_TRACE */, this.requestUpdate, this);
        this.#timelinePanelInstance = timelinePanel;
        if (this.#timelinePanelInstance) {
            this.#timelinePanelInstance.addEventListener("IsViewingTrace" /* TimelinePanel.TimelinePanel.Events.IS_VIEWING_TRACE */, this.requestUpdate, this);
        }
    }
    async #handlePerformanceRecordAndReload() {
        return await TimelinePanel.TimelinePanel.TimelinePanel.executeRecordAndReload({
            signal: this.#runAbortController?.signal,
        });
    }
    async #handleLighthouseRun(overrides) {
        return await LighthousePanel.LighthousePanel.LighthousePanel.executeLighthouseRecording({
            isAIControlled: true,
            ...overrides,
        }, {
            signal: this.#runAbortController?.signal,
        });
    }
    /**
     * Returns true when `defaultType` is NONE only because AI Assistance is in the
     * main tab bar. The main tab bar shows one tab at a time, so while AI
     * Assistance is selected there, no domain panel (Elements, Network, ...) can be
     * visible. In that case NONE does not mean that the user moved away, and
     * callers must keep the current conversation and its context.
     */
    #isDomainPanelHiddenByMainTabBar(defaultType) {
        return AiAssistanceModel.AiUtils.isContextSelectionEnabled() &&
            defaultType === "none" /* AiAssistanceModel.AiHistoryStorage.ConversationType.NONE */ &&
            UI.ViewManager.ViewManager.instance().locationNameForViewId(AiAssistancePanel.panelName) === 'panel';
    }
    #getDefaultConversationType() {
        const { hostConfig } = Root.Runtime;
        const viewManager = UI.ViewManager.ViewManager.instance();
        const isElementsPanelVisible = viewManager.isViewVisible('elements');
        const isNetworkPanelVisible = viewManager.isViewVisible('network');
        const isSourcesPanelVisible = viewManager.isViewVisible('sources');
        const isPerformancePanelVisible = viewManager.isViewVisible('timeline');
        const isLighthousePanelVisible = viewManager.isViewVisible('lighthouse');
        const isApplicationPanelVisible = viewManager.isViewVisible('resources');
        let targetConversationType;
        if (isElementsPanelVisible && hostConfig.devToolsFreestyler?.enabled) {
            targetConversationType = "freestyler" /* AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING */;
        }
        else if (isNetworkPanelVisible && hostConfig.devToolsAiAssistanceNetworkAgent?.enabled) {
            targetConversationType = "drjones-network-request" /* AiAssistanceModel.AiHistoryStorage.ConversationType.NETWORK */;
        }
        else if (isSourcesPanelVisible && hostConfig.devToolsAiAssistanceFileAgent?.enabled) {
            targetConversationType = "drjones-file" /* AiAssistanceModel.AiHistoryStorage.ConversationType.FILE */;
        }
        else if (isPerformancePanelVisible && hostConfig.devToolsAiAssistancePerformanceAgent?.enabled) {
            targetConversationType = "drjones-performance-full" /* AiAssistanceModel.AiHistoryStorage.ConversationType.PERFORMANCE */;
        }
        else if (isLighthousePanelVisible && hostConfig.devToolsAiAssistanceAccessibilityAgent?.enabled) {
            targetConversationType = "accessibility" /* AiAssistanceModel.AiHistoryStorage.ConversationType.ACCESSIBILITY */;
        }
        else if (isApplicationPanelVisible && hostConfig.devToolsAiAssistanceStorageAgent?.enabled) {
            targetConversationType = "storage" /* AiAssistanceModel.AiHistoryStorage.ConversationType.STORAGE */;
        }
        if (AiAssistanceModel.AiUtils.isContextSelectionEnabled() && !targetConversationType) {
            return "none" /* AiAssistanceModel.AiHistoryStorage.ConversationType.NONE */;
        }
        return targetConversationType;
    }
    // We select the default agent based on the open panels if
    // there isn't any active conversation.
    #selectDefaultAgentIfNeeded() {
        // We don't change the current agent when there is a message in flight.
        if (this.#isLoading) {
            this.requestUpdate();
            return;
        }
        // If there already is an agent and if it is not empty,
        // we don't automatically change the agent.
        if (this.#conversation && !this.#conversation.isEmpty) {
            this.requestUpdate();
            return;
        }
        const targetConversationType = this.#getDefaultConversationType();
        if (this.#conversation && this.#isDomainPanelHiddenByMainTabBar(targetConversationType)) {
            // Keep the existing empty conversation instead of replacing it with a NONE conversation.
            this.requestUpdate();
            return;
        }
        if (this.#conversation?.type === targetConversationType) {
            this.requestUpdate();
            // The above if makes sure even if we have an active agent it's empty
            // So we can just reuse it
            return;
        }
        const conversation = targetConversationType ? new AiAssistanceModel.AiConversation.AiConversation({
            type: targetConversationType,
            data: [],
            isReadOnly: false,
            aidaClient: this.#aidaClient,
            changeManager: this.#changeManager,
            alwaysAllowedTools: this.#alwaysAllowedTools,
            performanceRecordAndReload: this.#handlePerformanceRecordAndReload.bind(this),
            onInspectElement: this.#handleInspectElement.bind(this),
            networkTimeCalculator: NetworkPanel.NetworkPanel.NetworkPanel.instance().networkLogView.timeCalculator(),
            lighthouseRecording: this.#handleLighthouseRun.bind(this),
        }) :
            undefined;
        this.#updateConversationState(conversation);
    }
    #updateConversationState(conversation) {
        const isNewConversation = this.#conversation !== conversation;
        if (isNewConversation) {
            // Cancel any previous conversation.
            this.#cancel();
            this.#messages = [];
            this.#resetWalkthrough();
            this.#conversation?.archiveConversation();
            if (!conversation) {
                const conversationType = this.#getDefaultConversationType();
                if (conversationType) {
                    conversation = new AiAssistanceModel.AiConversation.AiConversation({
                        type: conversationType,
                        data: [],
                        isReadOnly: false,
                        aidaClient: this.#aidaClient,
                        changeManager: this.#changeManager,
                        alwaysAllowedTools: this.#alwaysAllowedTools,
                        performanceRecordAndReload: this.#handlePerformanceRecordAndReload.bind(this),
                        onInspectElement: this.#handleInspectElement.bind(this),
                        networkTimeCalculator: NetworkPanel.NetworkPanel.NetworkPanel.instance().networkLogView.timeCalculator(),
                        lighthouseRecording: this.#handleLighthouseRun.bind(this),
                    });
                }
            }
            this.#conversation = conversation;
        }
        if (this.#conversation) {
            if (this.#conversation.isEmpty && AiAssistanceModel.AiUtils.isContextSelectionEnabled()) {
                const defaultType = this.#getDefaultConversationType();
                const lookupType = this.#isDomainPanelHiddenByMainTabBar(defaultType) ? this.#conversation.type : defaultType;
                this.#conversation.setContext(this.#getConversationContext(lookupType));
            }
            else {
                const previousContext = this.#conversation.selectedContext;
                const previousItem = previousContext?.getItem();
                const context = this.#getConversationContext(this.#conversation.type);
                const newItem = context?.getItem();
                // Don't reset to the context selection agent if
                // we remove context automatically.
                // Require explicit user action.
                if (context || !AiAssistanceModel.AiUtils.isContextSelectionEnabled()) {
                    this.#conversation.setContext(context);
                }
                // Log when the user selects a different target mid-conversation (ContextA -> ContextB).
                if (AiAssistanceModel.AiUtils.isContextSelectionEnabled() && !this.#conversation.isReadOnly &&
                    previousItem !== newItem && previousContext && context) {
                    void VisualLogging.logFunctionCall('ai-v2-context-user-change', getContextTypeString(context));
                }
            }
        }
        this.requestUpdate();
    }
    wasShown() {
        super.wasShown();
        this.#viewOutput.chatView?.restoreScrollPosition();
        this.#viewOutput.chatView?.focusTextInput();
        this.#selectedElement =
            createDOMNodeContext(selectedElementFilter(UI.Context.Context.instance().flavor(SDK.DOMModel.DOMNode)));
        this.#selectedRequest =
            createRequestContext(UI.Context.Context.instance().flavor(SDK.NetworkRequest.NetworkRequest));
        this.#selectedPerformanceTrace =
            createPerformanceTraceContext(UI.Context.Context.instance().flavor(AiAssistanceModel.AIContext.AgentFocus));
        this.#selectedFile = createFileContext(UI.Context.Context.instance().flavor(Workspace.UISourceCode.UISourceCode));
        this.#selectedLighthouse =
            createLighthouseContext(UI.Context.Context.instance().flavor(LHModel.ReporterTypes.ActiveLighthouseReport));
        this.#selectedStorage =
            createStorageContext(UI.Context.Context.instance().flavor(AiAssistanceModel.StorageItem.StorageItem));
        // Reconcile opt-outs that happened while hidden, since `willHide()` detaches the setting listener.
        if (!this.#resetConversationIfOptedOut()) {
            this.#updateConversationState(this.#conversation);
        }
        AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance().addEventListener("AiHistoryDeleted" /* AiAssistanceModel.AiHistoryStorage.Events.HISTORY_DELETED */, this.#onHistoryDeleted, this);
        this.#aiAssistanceEnabledSetting.addEventListener("Changed" /* AiAssistanceModel.AiSetting.Events.CHANGED */, this.#handleAiAssistanceSettingChanged);
        Host.AidaClient.HostConfigTracker.instance().addEventListener("aidaAvailabilityChanged" /* Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED */, this.#handleAidaAvailabilityChange);
        const initialAvailability = Host.AidaClient.HostConfigTracker.instance().aidaAvailability;
        if (initialAvailability !== undefined) {
            this.#updateAidaAvailability(initialAvailability);
        }
        this.#toggleSearchElementAction?.addEventListener("Toggled" /* UI.ActionRegistration.Events.TOGGLED */, this.requestUpdate, this);
        UI.Context.Context.instance().addFlavorChangeListener(SDK.DOMModel.DOMNode, this.#handleDOMNodeFlavorChange);
        UI.Context.Context.instance().addFlavorChangeListener(SDK.NetworkRequest.NetworkRequest, this.#handleNetworkRequestFlavorChange);
        UI.Context.Context.instance().addFlavorChangeListener(AiAssistanceModel.AIContext.AgentFocus, this.#handlePerformanceTraceFlavorChange);
        UI.Context.Context.instance().addFlavorChangeListener(AiAssistanceModel.StorageItem.StorageItem, this.#handleStorageItemFlavorChange);
        UI.Context.Context.instance().addFlavorChangeListener(Workspace.UISourceCode.UISourceCode, this.#handleUISourceCodeFlavorChange);
        UI.Context.Context.instance().addFlavorChangeListener(LHModel.ReporterTypes.ActiveLighthouseReport, this.#handleLighthouseReportFlavorChange);
        UI.ViewManager.ViewManager.instance().addEventListener("ViewVisibilityChanged" /* UI.ViewManager.Events.VIEW_VISIBILITY_CHANGED */, this.#selectDefaultAgentIfNeeded, this);
        SDK.TargetManager.TargetManager.instance().addModelListener(SDK.DOMModel.DOMModel, SDK.DOMModel.Events.AttrModified, this.#handleDOMNodeAttrChange, this);
        SDK.TargetManager.TargetManager.instance().addModelListener(SDK.DOMModel.DOMModel, SDK.DOMModel.Events.AttrRemoved, this.#handleDOMNodeAttrChange, this);
        // Listen to changes in the Timeline Panel state. We also call the
        // function immediately in case the Performance panel is already shown
        // when AI Assistance is loaded.
        UI.Context.Context.instance().addFlavorChangeListener(TimelinePanel.TimelinePanel.TimelinePanel, this.#bindTimelineTraceListener, this);
        this.#bindTimelineTraceListener();
        this.#selectDefaultAgentIfNeeded();
        if (AiAssistanceModel.AiUtils.isNaturalLanguageInterfaceEnabled()) {
            void VisualLogging.logFunctionCall('ai-allowed-tools-count', String(this.#alwaysAllowedTools.list().length));
        }
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiAssistancePanelOpened);
    }
    willHide() {
        super.willHide();
        AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance().removeEventListener("AiHistoryDeleted" /* AiAssistanceModel.AiHistoryStorage.Events.HISTORY_DELETED */, this.#onHistoryDeleted, this);
        this.#aiAssistanceEnabledSetting.removeEventListener("Changed" /* AiAssistanceModel.AiSetting.Events.CHANGED */, this.#handleAiAssistanceSettingChanged);
        Host.AidaClient.HostConfigTracker.instance().removeEventListener("aidaAvailabilityChanged" /* Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED */, this.#handleAidaAvailabilityChange);
        this.#toggleSearchElementAction?.removeEventListener("Toggled" /* UI.ActionRegistration.Events.TOGGLED */, this.requestUpdate, this);
        UI.Context.Context.instance().removeFlavorChangeListener(SDK.DOMModel.DOMNode, this.#handleDOMNodeFlavorChange);
        UI.Context.Context.instance().removeFlavorChangeListener(SDK.NetworkRequest.NetworkRequest, this.#handleNetworkRequestFlavorChange);
        UI.Context.Context.instance().removeFlavorChangeListener(AiAssistanceModel.AIContext.AgentFocus, this.#handlePerformanceTraceFlavorChange);
        UI.Context.Context.instance().removeFlavorChangeListener(AiAssistanceModel.StorageItem.StorageItem, this.#handleStorageItemFlavorChange);
        UI.Context.Context.instance().removeFlavorChangeListener(Workspace.UISourceCode.UISourceCode, this.#handleUISourceCodeFlavorChange);
        UI.Context.Context.instance().removeFlavorChangeListener(LHModel.ReporterTypes.ActiveLighthouseReport, this.#handleLighthouseReportFlavorChange);
        UI.ViewManager.ViewManager.instance().removeEventListener("ViewVisibilityChanged" /* UI.ViewManager.Events.VIEW_VISIBILITY_CHANGED */, this.#selectDefaultAgentIfNeeded, this);
        UI.Context.Context.instance().removeFlavorChangeListener(TimelinePanel.TimelinePanel.TimelinePanel, this.#bindTimelineTraceListener, this);
        SDK.TargetManager.TargetManager.instance().removeModelListener(SDK.DOMModel.DOMModel, SDK.DOMModel.Events.AttrModified, this.#handleDOMNodeAttrChange, this);
        SDK.TargetManager.TargetManager.instance().removeModelListener(SDK.DOMModel.DOMModel, SDK.DOMModel.Events.AttrRemoved, this.#handleDOMNodeAttrChange, this);
        if (this.#timelinePanelInstance) {
            this.#timelinePanelInstance.removeEventListener("IsViewingTrace" /* TimelinePanel.TimelinePanel.Events.IS_VIEWING_TRACE */, this.requestUpdate, this);
            this.#timelinePanelInstance = null;
        }
    }
    /**
     * Clears any active or in-flight conversation and walkthrough when AI assistance is opted out.
     *
     * Inline first-prompt consent keeps the panel in `CHAT_VIEW` after opt-out instead of switching to
     * `DISABLED_VIEW`. Checking `#isLoading` aborts an in-flight first turn before messages are recorded,
     * while idle empty conversations are left untouched. Returns `true` when state was reset and an update
     * was already scheduled.
     */
    #resetConversationIfOptedOut() {
        if (this.#aiAssistanceEnabledSetting.getIfNotDisabled()) {
            return false;
        }
        if (!this.#isLoading && (!this.#conversation || this.#conversation.isEmpty)) {
            return false;
        }
        this.#updateConversationState();
        return true;
    }
    #handleAiAssistanceSettingChanged = () => {
        if (!this.#resetConversationIfOptedOut()) {
            this.requestUpdate();
        }
    };
    #updateAidaAvailability(aidaAvailability) {
        if (aidaAvailability !== this.#aidaAvailability) {
            this.#aidaAvailability = aidaAvailability;
            this.requestUpdate();
        }
    }
    #handleAidaAvailabilityChange = (ev) => {
        this.#updateAidaAvailability(ev.data);
    };
    #handleDOMNodeFlavorChange = (ev) => {
        if (this.#selectedElement?.getItem() === ev.data) {
            return;
        }
        this.#selectedElement = createDOMNodeContext(selectedElementFilter(ev.data));
        this.#updateConversationState(this.#conversation);
    };
    #handleStorageItemFlavorChange = (ev) => {
        if (this.#selectedStorage?.getItem() === ev.data) {
            return;
        }
        this.#selectedStorage = createStorageContext(ev.data);
        this.#updateConversationState(this.#conversation);
    };
    #handleDOMNodeAttrChange = (ev) => {
        if (this.#selectedElement?.getItem() === ev.data.node) {
            if (ev.data.name === 'class' || ev.data.name === 'id') {
                this.requestUpdate();
            }
        }
    };
    #handleNetworkRequestFlavorChange = (ev) => {
        if (this.#selectedRequest?.getItem() === ev.data) {
            return;
        }
        if (ev.data) {
            const calculator = NetworkPanel.NetworkPanel.NetworkPanel.instance().networkLogView.timeCalculator();
            this.#selectedRequest = new AiAssistanceModel.RequestContext.RequestContext(ev.data, calculator);
        }
        else {
            this.#selectedRequest = null;
        }
        this.#updateConversationState(this.#conversation);
    };
    #handlePerformanceTraceFlavorChange = (ev) => {
        if (this.#selectedPerformanceTrace?.getItem() === ev.data) {
            return;
        }
        this.#selectedPerformanceTrace =
            Boolean(ev.data) ? new AiAssistanceModel.PerformanceTraceContext.PerformanceTraceContext(ev.data) : null;
        this.#updateConversationState(this.#conversation);
    };
    #handleUISourceCodeFlavorChange = (ev) => {
        const newFile = ev.data;
        if (!newFile || this.#selectedFile?.getItem() === newFile) {
            return;
        }
        this.#selectedFile = new AiAssistanceModel.FileContext.FileContext(ev.data);
        this.#updateConversationState(this.#conversation);
    };
    #handleLighthouseReportFlavorChange = (ev) => {
        const newReport = ev.data;
        if (this.#selectedLighthouse?.getItem() === newReport?.report) {
            return;
        }
        this.#selectedLighthouse = createLighthouseContext(newReport);
        this.#updateConversationState(this.#conversation);
    };
    async performUpdate() {
        const viewInput = {
            ...this.#getToolbarInput(),
            ...await this.#getPanelViewInput(),
        };
        this.view(viewInput, this.#viewOutput, this.contentElement);
    }
    #onCopyResponseClick(message) {
        const markdown = getResponseMarkdown(message);
        if (markdown) {
            Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(markdown);
            Snackbars.Snackbar.Snackbar.show({
                message: i18nString(UIStrings.responseCopiedToClipboard),
            });
        }
    }
    #handleSelectElementClick() {
        UI.Context.Context.instance().setFlavor(Common.ReturnToPanel.ReturnToPanelFlavor, new Common.ReturnToPanel.ReturnToPanelFlavor(this.panelName));
        void this.#toggleSearchElementAction?.execute();
    }
    #isTextInputDisabled() {
        // If sending a new message is blocked by cross origin context
        // the text input is disabled.
        if (this.#conversation && this.#conversation.isBlockedByOrigin) {
            return true;
        }
        if (!this.#conversation) {
            return true;
        }
        if (!this.#conversation.selectedContext && !AiAssistanceModel.AiUtils.isContextSelectionEnabled()) {
            return true;
        }
        return false;
    }
    #shouldShowChatActions() {
        return Boolean(this.#aiAssistanceEnabledSetting.getIfNotDisabled()) &&
            AiAssistanceModel.AiUtils.getDisabledReasons(this.#aidaAvailability).length === 0;
    }
    #getContextlessPlaceholder() {
        return lockedString(UIStringsNotTranslate.inputPlaceholderForNoContext);
    }
    #getChatInputPlaceholder() {
        if (!this.#conversation) {
            return i18nString(UIStrings.followTheSteps);
        }
        if (this.#conversation && this.#conversation.isBlockedByOrigin) {
            return lockedString(UIStringsNotTranslate.crossOriginError);
        }
        // The unified V2 agent answers questions across every domain, but the
        // conversation type still tracks whichever context happens to be attached.
        // Falling through to the switch below would therefore describe that single
        // context, for example 'Ask a question about the selected element'.
        if (Root.Runtime.hostConfig.devToolsAiV2Architecture?.enabled) {
            return this.#getContextlessPlaceholder();
        }
        switch (this.#conversation.type) {
            case "freestyler" /* AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING */:
                return this.#conversation.selectedContext ?
                    lockedString(UIStringsNotTranslate.inputPlaceholderForStyling) :
                    lockedString(UIStringsNotTranslate.inputPlaceholderForStylingNoContext);
            case "drjones-file" /* AiAssistanceModel.AiHistoryStorage.ConversationType.FILE */:
                return this.#conversation.selectedContext ?
                    lockedString(UIStringsNotTranslate.inputPlaceholderForFile) :
                    lockedString(UIStringsNotTranslate.inputPlaceholderForFileNoContext);
            case "drjones-network-request" /* AiAssistanceModel.AiHistoryStorage.ConversationType.NETWORK */:
                return this.#conversation.selectedContext ?
                    lockedString(UIStringsNotTranslate.inputPlaceholderForNetwork) :
                    lockedString(UIStringsNotTranslate.inputPlaceholderForNetworkNoContext);
            case "drjones-performance-full" /* AiAssistanceModel.AiHistoryStorage.ConversationType.PERFORMANCE */: {
                const perfPanel = UI.Context.Context.instance().flavor(TimelinePanel.TimelinePanel.TimelinePanel);
                if (perfPanel?.hasActiveTrace()) {
                    return this.#conversation.selectedContext ?
                        lockedString(UIStringsNotTranslate.inputPlaceholderForPerformanceTrace) :
                        lockedString(UIStringsNotTranslate.inputPlaceholderForPerformanceTraceNoContext);
                }
                return lockedString(UIStringsNotTranslate.inputPlaceholderForPerformanceWithNoRecording);
            }
            case "accessibility" /* AiAssistanceModel.AiHistoryStorage.ConversationType.ACCESSIBILITY */:
                return this.#conversation.selectedContext ?
                    lockedString(UIStringsNotTranslate.inputPlaceholderForAccessibility) :
                    lockedString(UIStringsNotTranslate.inputPlaceholderForAccessibilityNoContext);
            case "storage" /* AiAssistanceModel.AiHistoryStorage.ConversationType.STORAGE */:
                return lockedString(UIStringsNotTranslate.inputPlaceholderForNoContext);
            case "none" /* AiAssistanceModel.AiHistoryStorage.ConversationType.NONE */:
                return this.#getContextlessPlaceholder();
        }
    }
    #getDisclaimerText() {
        if (!this.#conversation || this.#conversation.isReadOnly) {
            return i18nString(UIStrings.inputDisclaimerForEmptyState);
        }
        const loggingEnabled = Root.Runtime.hostConfig.aidaAvailability?.enterprisePolicyValue !==
            Root.Runtime.GenAiEnterprisePolicyValue.ALLOW_WITHOUT_LOGGING;
        if (loggingEnabled) {
            return lockedString(UIStringsNotTranslate.inputDisclaimer);
        }
        return lockedString(UIStringsNotTranslate.inputDisclaimerEnterpriseNoLogging);
    }
    #handleFeedbackSubmit(conversation, rpcId, rating, feedback) {
        // Block stale callbacks from sending AIDA feedback events before the opt-out re-render completes.
        if (!this.#aiAssistanceEnabledSetting.getIfNotDisabled()) {
            return;
        }
        void this.#aidaClient.registerClientEvent({
            corresponding_aida_rpc_global_id: rpcId,
            disable_user_content_logging: !conversation.serverSideLoggingAllowed,
            do_conversation_client_event: {
                user_feedback: {
                    sentiment: rating,
                    user_input: {
                        comment: feedback,
                    },
                },
            },
        });
    }
    #handleContextClick() {
        if (!this.#conversation) {
            return;
        }
        const context = this.#conversation.selectedContext;
        if (context instanceof AiAssistanceModel.RequestContext.RequestContext) {
            const requestLocation = NetworkForward.UIRequestLocation.UIRequestLocation.tab(context.getItem(), "headers-component" /* NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT */);
            return Common.Revealer.reveal(requestLocation);
        }
        if (context instanceof AiAssistanceModel.FileContext.FileContext) {
            return Common.Revealer.reveal(context.getItem().uiLocation(0, 0));
        }
        if (context instanceof AiAssistanceModel.PerformanceTraceContext.PerformanceTraceContext) {
            const focus = context.getItem();
            if (focus.callTree) {
                const event = focus.callTree.selectedNode?.event ?? focus.callTree.rootNode.event;
                const revealable = new SDK.TraceObject.RevealableEvent(event);
                return Common.Revealer.reveal(revealable);
            }
            if (focus.insight) {
                return Common.Revealer.reveal(focus.insight);
            }
        }
        // Node picker is using linkifier.
    }
    #handleContextRemoved() {
        const previousContext = this.#conversation?.selectedContext;
        this.#conversation?.setContext(null);
        // Log when the user removes the active context (ContextA -> null).
        if (AiAssistanceModel.AiUtils.isContextSelectionEnabled() && previousContext) {
            void VisualLogging.logFunctionCall('ai-v2-context-user-removal', getContextTypeString(previousContext));
        }
        this.requestUpdate();
    }
    #handleContextAdd() {
        const context = this.#getConversationContext(this.#getDefaultConversationType());
        this.#conversation?.setContext(context);
        // Log when the user adds context (null -> ContextB).
        if (AiAssistanceModel.AiUtils.isContextSelectionEnabled() && context) {
            void VisualLogging.logFunctionCall('ai-v2-context-user-add', getContextTypeString(context));
        }
        this.requestUpdate();
    }
    /**
     * Checks whether inline first-prompt consent can be shown for the current session.
     */
    #isEligibleForInlineConsent() {
        if (!Root.Runtime.hostConfig.devToolsAiAssistanceFirstPromptConsent?.enabled) {
            return false;
        }
        // Account, network, age, or Incognito restrictions block the inline consent flow.
        if (AiAssistanceModel.AiUtils.getDisabledReasons(this.#aidaAvailability).length > 0) {
            return false;
        }
        // Inline consent cannot opt the user in when enterprise policy or build config locks the setting.
        if (this.#aiAssistanceEnabledSetting.disabled || this.#aiAssistanceEnabledSetting.unavailable) {
            return false;
        }
        return true;
    }
    /**
     * Shows the modal inline consent dialog when eligible and enables AI assistance on acceptance.
     * Uses `#isShowingConsentDialog` to drop re-entrant submissions while the dialog is open,
     * and re-checks eligibility after awaiting because availability or policy state can change
     * before the user responds.
     */
    async #requestInlineConsent() {
        if (this.#isShowingConsentDialog || !this.#isEligibleForInlineConsent()) {
            return false;
        }
        this.#isShowingConsentDialog = true;
        try {
            const noLogging = Root.Runtime.hostConfig.aidaAvailability?.enterprisePolicyValue ===
                Root.Runtime.GenAiEnterprisePolicyValue.ALLOW_WITHOUT_LOGGING;
            const headerText = i18nString(UIStrings.consentDialogHeader);
            // clang-format off
            const tosLink = html `<devtools-link
        href="https://policies.google.com/terms"
        class="link"
        jslogcontext="terms-of-service"
      >${i18nString(UIStrings.termsOfService)}</devtools-link>`;
            const privacyNoticeLink = html `<devtools-link
        href="https://policies.google.com/privacy"
        class="link"
        jslogcontext="privacy-notice"
      >${i18nString(UIStrings.privacyNotice)}</devtools-link>`;
            // clang-format on
            const accepted = await Dialogs.FreDialog.FreDialog.show({
                header: {
                    iconName: AiAssistanceModel.AiUtils.getIconName(),
                    text: headerText,
                },
                ariaLabel: headerText,
                jslogContext: 'ai-assistance-first-prompt-consent',
                learnMoreButtonText: i18nString(UIStrings.consentDialogManageSettingsButton),
                closeOnLearnMore: true,
                onLearnMoreClick: () => {
                    void UI.ViewManager.ViewManager.instance().showView('chrome-ai');
                },
                reminderItems: [
                    {
                        iconName: 'psychiatry',
                        content: i18nString(UIStrings.consentExperimentalFeatures),
                    },
                    {
                        iconName: 'google',
                        content: noLogging ? i18nString(UIStrings.consentSendsDataNoLogging) :
                            i18nString(UIStrings.consentSendsData),
                    },
                    {
                        iconName: 'corporate-fare',
                        content: noLogging ? i18nString(UIStrings.consentDataCollectionNoLogging) :
                            i18nString(UIStrings.consentDataCollection),
                    },
                    {
                        iconName: 'policy',
                        content: Lit.i18nTemplate(str_, UIStrings.consentTermsOfServicePrivacyNotice, {
                            PH1: tosLink,
                            PH2: privacyNoticeLink,
                        }),
                    },
                    {
                        iconName: 'gear',
                        content: i18nString(UIStrings.consentDisableAnytime),
                    },
                ],
            });
            // Re-check eligibility because account, network, or policy state can change while the modal is open.
            if (!accepted || !this.#isEligibleForInlineConsent()) {
                return false;
            }
            // Only opt in and record UMA if the user did not already enable the setting concurrently (e.g. in Settings).
            if (this.#aiAssistanceEnabledSetting.getIfNotDisabled() === false) {
                this.#aiAssistanceEnabledSetting.set(true);
                // Users opting in here have already acknowledged the current V2
                // disclosures, so skip the redundant `OptInChangeDialog` notice.
                Common.Settings.Settings.instance()
                    .resolve(AiAssistanceModel.AiUtils.aiAssistanceV2OptInChangeDialogSeenSettingDescriptor)
                    .set(true);
                Host.userMetrics.aiAssistanceOptIn(Host.UserMetrics.AiAssistanceOptIn.FIRST_PROMPT_DIALOG);
            }
            return true;
        }
        finally {
            this.#isShowingConsentDialog = false;
        }
    }
    async handleAction(actionId, opts) {
        if (this.#isShowingConsentDialog) {
            return;
        }
        if (this.#isLoading && !opts?.['prompt']) {
            // If running some queries already, and this action doesn't contain a predefined prompt, focus the input with the abort
            // button and do nothing.
            this.#viewOutput.chatView?.focusTextInput();
            return;
        }
        let targetConversationType;
        switch (actionId) {
            case 'freestyler.elements-floating-button': {
                Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiAssistanceOpenedFromElementsPanelFloatingButton);
                targetConversationType = "freestyler" /* AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING */;
                break;
            }
            case 'freestyler.element-panel-context': {
                Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiAssistanceOpenedFromElementsPanel);
                targetConversationType = "freestyler" /* AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING */;
                break;
            }
            case 'drjones.network-floating-button': {
                Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiAssistanceOpenedFromNetworkPanelFloatingButton);
                targetConversationType = "drjones-network-request" /* AiAssistanceModel.AiHistoryStorage.ConversationType.NETWORK */;
                break;
            }
            case 'drjones.network-panel-context': {
                Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiAssistanceOpenedFromNetworkPanel);
                targetConversationType = "drjones-network-request" /* AiAssistanceModel.AiHistoryStorage.ConversationType.NETWORK */;
                break;
            }
            case 'drjones.performance-panel-context': {
                Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiAssistanceOpenedFromPerformancePanelCallTree);
                targetConversationType = "drjones-performance-full" /* AiAssistanceModel.AiHistoryStorage.ConversationType.PERFORMANCE */;
                break;
            }
            case 'drjones.sources-floating-button': {
                Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiAssistanceOpenedFromSourcesPanelFloatingButton);
                targetConversationType = "drjones-file" /* AiAssistanceModel.AiHistoryStorage.ConversationType.FILE */;
                break;
            }
            case 'drjones.sources-panel-context': {
                Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiAssistanceOpenedFromSourcesPanel);
                targetConversationType = "drjones-file" /* AiAssistanceModel.AiHistoryStorage.ConversationType.FILE */;
                break;
            }
            case 'ai-assistance.storage-floating-button': {
                Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiAssistanceOpenedFromApplicationPanelFloatingButton);
                targetConversationType = "storage" /* AiAssistanceModel.AiHistoryStorage.ConversationType.STORAGE */;
                break;
            }
            case 'ai-assistance.application-panel-context': {
                Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiAssistanceOpenedFromApplicationPanel);
                targetConversationType = "storage" /* AiAssistanceModel.AiHistoryStorage.ConversationType.STORAGE */;
                break;
            }
        }
        if (!targetConversationType) {
            return;
        }
        let conversation = this.#conversation;
        const shouldCreateConversation = !this.#conversation || this.#conversation.type !== targetConversationType || this.#conversation.isEmpty;
        if (shouldCreateConversation) {
            conversation = new AiAssistanceModel.AiConversation.AiConversation({
                type: targetConversationType,
                data: [],
                isReadOnly: false,
                aidaClient: this.#aidaClient,
                changeManager: this.#changeManager,
                alwaysAllowedTools: this.#alwaysAllowedTools,
                performanceRecordAndReload: this.#handlePerformanceRecordAndReload.bind(this),
                onInspectElement: this.#handleInspectElement.bind(this),
                networkTimeCalculator: NetworkPanel.NetworkPanel.NetworkPanel.instance().networkLogView.timeCalculator(),
                lighthouseRecording: this.#handleLighthouseRun.bind(this),
            });
        }
        this.#updateConversationState(conversation);
        const predefinedPrompt = opts?.['prompt'];
        if (predefinedPrompt && typeof predefinedPrompt === 'string') {
            if (AiAssistanceModel.AiUtils.getDisabledReasons(this.#aidaAvailability).length > 0) {
                return;
            }
            if (this.#aiAssistanceEnabledSetting.getIfNotDisabled() !== true) {
                if (!await this.#requestInlineConsent()) {
                    return;
                }
            }
            if (this.#conversation && this.#conversation.isBlockedByOrigin) {
                this.#handleNewChatRequest();
            }
            await this.#submitQuery(predefinedPrompt);
        }
        else {
            this.#viewOutput.chatView?.focusTextInput();
        }
    }
    #populateHistoryMenu(contextMenu) {
        const history = AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance().getHistory();
        const activeId = this.#conversation?.id;
        for (const serialized of [...history].reverse()) {
            const isConversationEmpty = serialized.history.length === 0;
            if (isConversationEmpty) {
                continue;
            }
            const title = AiAssistanceModel.AiConversation.AiConversation.titleForSerialized(serialized);
            if (!title) {
                continue;
            }
            contextMenu.defaultSection().appendCheckboxItem(title, () => {
                const conversation = AiAssistanceModel.AiConversation.AiConversation.fromSerializedConversation(serialized);
                void this.#openHistoricConversation(conversation);
            }, { checked: activeId === serialized.id, jslogContext: 'freestyler.history-item' });
        }
        const historyEmpty = contextMenu.defaultSection().items.length === 0;
        if (historyEmpty) {
            contextMenu.defaultSection().appendItem(i18nString(UIStrings.noPastConversations), () => { }, {
                disabled: true,
            });
        }
        contextMenu.footerSection().appendItem(i18nString(UIStrings.clearChatHistory), () => {
            void AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance().deleteAll();
        }, {
            disabled: historyEmpty,
        });
    }
    #onHistoryDeleted() {
        this.#updateConversationState();
    }
    #resetWalkthrough() {
        this.#walkthrough.isExpanded = false;
        this.#walkthrough.activeSidebarMessage = null;
        this.#walkthrough.inlineExpandedMessages = [];
    }
    #onDeleteClicked() {
        if (!this.#conversation) {
            return;
        }
        void AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance().deleteHistoryEntry(this.#conversation.id);
        this.#updateConversationState();
        UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.chatDeleted));
    }
    async #onExportConversationClick() {
        if (!this.#conversation) {
            return;
        }
        return await saveToDisk(this.#conversation);
    }
    async #openHistoricConversation(conversation) {
        if (this.#conversation?.id === conversation.id) {
            return;
        }
        this.#updateConversationState(conversation);
        await this.#consumeResponseStream(conversation.history);
    }
    #handleNewChatRequest() {
        this.#textInputValue = '';
        this.#updateConversationState();
        UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.newChatCreated));
    }
    #cancel() {
        const abortController = this.#runAbortController;
        if (!abortController) {
            return;
        }
        this.#runAbortController = null;
        abortController.abort();
        this.requestUpdate();
    }
    #getConversationContext(type) {
        switch (type) {
            case "freestyler" /* AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING */:
                return this.#selectedElement;
            case "drjones-file" /* AiAssistanceModel.AiHistoryStorage.ConversationType.FILE */:
                return this.#selectedFile;
            case "drjones-network-request" /* AiAssistanceModel.AiHistoryStorage.ConversationType.NETWORK */:
                return this.#selectedRequest;
            case "drjones-performance-full" /* AiAssistanceModel.AiHistoryStorage.ConversationType.PERFORMANCE */:
                return this.#selectedPerformanceTrace;
            case "accessibility" /* AiAssistanceModel.AiHistoryStorage.ConversationType.ACCESSIBILITY */:
                return this.#selectedLighthouse;
            case "storage" /* AiAssistanceModel.AiHistoryStorage.ConversationType.STORAGE */:
                return this.#selectedStorage;
            case "none" /* AiAssistanceModel.AiHistoryStorage.ConversationType.NONE */:
            case undefined:
                return null;
        }
    }
    #handleConversationContextChange = (data) => {
        if (data instanceof AiAssistanceModel.FileContext.FileContext) {
            this.#selectedFile = data;
        }
        else if (data instanceof AiAssistanceModel.DOMNodeContext.DOMNodeContext) {
            this.#selectedElement = data;
        }
        else if (data instanceof AiAssistanceModel.RequestContext.RequestContext) {
            this.#selectedRequest = data;
        }
        else if (data instanceof AiAssistanceModel.PerformanceTraceContext.PerformanceTraceContext) {
            this.#selectedPerformanceTrace = data;
        }
        else if (data instanceof AiAssistanceModel.LighthouseContext.LighthouseContext) {
            this.#selectedLighthouse = data;
        }
        else if (data instanceof AiAssistanceModel.StorageContext.StorageContext) {
            this.#selectedStorage = data;
        }
        if (this.#conversation) {
            void VisualLogging.logFunctionCall(`context-change-${this.#conversation.type}`);
            // Log when the agent selects context (* -> ContextB).
            if (AiAssistanceModel.AiUtils.isContextSelectionEnabled() &&
                data instanceof AiAssistanceModel.AiAgent.ConversationContext) {
                void VisualLogging.logFunctionCall('ai-v2-context-agent-change', getContextTypeString(data));
            }
        }
    };
    async #handleInspectElement() {
        if (!this.#toggleSearchElementAction) {
            return null;
        }
        const signal = this.#runAbortController?.signal;
        const result = new Promise(resolve => {
            // Track the new flavor change for dom node.
            const handleDOMNodeFlavorChange = (ev) => {
                if (!ev.data) {
                    return;
                }
                resolve(selectedElementFilter(ev.data));
                removeListeners();
            };
            // If the inspect mode is toggled, we want to resolve null.
            const handleInspectModeToggled = (ev) => {
                if (!ev.data) {
                    // The inspect element is toggled off
                    // before the flavor change event fires
                    // so we need to wait a bit to see if the flavor changed.
                    window.setTimeout(() => {
                        resolve((selectedElementFilter(UI.Context.Context.instance().flavor(SDK.DOMModel.DOMNode))));
                        removeListeners();
                    }, 50);
                }
            };
            const handleAbort = () => {
                resolve(null);
                removeListeners();
            };
            const removeListeners = () => {
                UI.Context.Context.instance().removeFlavorChangeListener(SDK.DOMModel.DOMNode, handleDOMNodeFlavorChange);
                this.#toggleSearchElementAction?.removeEventListener("Toggled" /* UI.ActionRegistration.Events.TOGGLED */, handleInspectModeToggled);
                signal?.removeEventListener('abort', handleAbort);
            };
            UI.Context.Context.instance().addFlavorChangeListener(SDK.DOMModel.DOMNode, handleDOMNodeFlavorChange);
            this.#toggleSearchElementAction?.addEventListener("Toggled" /* UI.ActionRegistration.Events.TOGGLED */, handleInspectModeToggled);
            // Clean-up listeners in case of abort.
            signal?.addEventListener('abort', handleAbort, { once: true });
        });
        void this.#toggleSearchElementAction.execute();
        try {
            return await result;
        }
        finally {
            if (this.#toggleSearchElementAction.toggled()) {
                void this.#toggleSearchElementAction.execute();
            }
        }
    }
    /**
     * Submits a user query turn to the active conversation and streams the response.
     * Executes on every turn (both initial prompt and follow-up turns).
     */
    async #submitQuery(text, imageInput, multimodalInputType) {
        if (!this.#conversation || !this.#aiAssistanceEnabledSetting.getIfNotDisabled()) {
            return;
        }
        // Cancel any previous in-flight query.
        this.#cancel();
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiAssistanceQuerySubmitted);
        if (AiAssistanceModel.AiUtils.isAiV2Enabled()) {
            void VisualLogging.logFunctionCall('ai-v2-query-submitted', getContextTypeString(this.#conversation.selectedContext));
        }
        // Initial conversation boundary (turn 1 only).
        if (this.#conversation.isEmpty) {
            Badges.UserBadges.instance().recordAction(Badges.BadgeAction.STARTED_AI_CONVERSATION);
            // Note: Prior to September 2026 (crrev.com/c/8366147), this event erroneously logged on every query
            // turn because this method was named #startConversation. It is now correctly
            // restricted to conversation initialization.
            void VisualLogging.logFunctionCall(`start-conversation-${this.#conversation.type}`, 'ui');
        }
        let multimodalInput;
        if (imageInput && multimodalInputType && this.#isMultimodalInputEnabled(multimodalInputType)) {
            multimodalInput = {
                input: imageInput,
                id: crypto.randomUUID(),
                type: multimodalInputType,
            };
        }
        const abortController = new AbortController();
        this.#runAbortController = abortController;
        // Keep an opt-out listener attached for the duration of the run so opting out while the panel is
        // hidden aborts in-flight tool execution and follow-up AIDA calls immediately.
        const handleOptOutDuringRun = () => {
            this.#resetConversationIfOptedOut();
        };
        this.#aiAssistanceEnabledSetting.addEventListener("Changed" /* AiAssistanceModel.AiSetting.Events.CHANGED */, handleOptOutDuringRun);
        try {
            await this.#consumeResponseStream(this.#conversation.run(text, {
                signal: abortController.signal,
                multimodalInput,
            }));
        }
        finally {
            this.#aiAssistanceEnabledSetting.removeEventListener("Changed" /* AiAssistanceModel.AiSetting.Events.CHANGED */, handleOptOutDuringRun);
            if (this.#runAbortController === abortController) {
                this.#runAbortController = null;
                this.requestUpdate();
            }
        }
    }
    /**
     * Consumes response items (live generator or historic array) and drives UI updates.
     */
    async #consumeResponseStream(items) {
        const release = await this.#mutex.acquire();
        try {
            let systemMessage = {
                entity: "model" /* ChatMessageEntity.MODEL */,
                parts: [],
                id: crypto.randomUUID(),
            };
            let step = { state: { type: 'in_progress' } };
            /**
             * The step for each tool call in this stream, keyed by `callId`.
             */
            const stepsByCallId = new Map();
            /**
             * Commits the step to props only if necessary.
             */
            function commitStep() {
                const lastPart = systemMessage.parts.at(-1);
                if (lastPart?.type === 'step' && lastPart.step === step) {
                    return;
                }
                systemMessage.parts.push({
                    type: 'step',
                    step,
                });
            }
            /**
             * Returns the step for `callId`.
             *
             * The first call after `QUERYING` takes over the step that `QUERYING`
             * created. A further call before the next `QUERYING` gets a new step.
             * Events in conversations saved before `callId` existed have no
             * `callId`, and keep updating the current step.
             */
            function stepForCall(callId) {
                if (callId === undefined) {
                    return step;
                }
                const callStep = stepsByCallId.get(callId);
                if (callStep) {
                    return callStep;
                }
                const newStep = [...stepsByCallId.values()].includes(step) ? { state: { type: 'in_progress' } } : step;
                stepsByCallId.set(callId, newStep);
                return newStep;
            }
            let announcedAnswerLoading = false;
            let announcedAnswerReady = false;
            for await (const data of items) {
                const toolNameForLogging = 'toolName' in data && data.toolName !== undefined ?
                    Platform.StringUtilities.toKebabCase(data.toolName) :
                    undefined;
                switch (data.type) {
                    case "user-query" /* AiAssistanceModel.AiAgent.ResponseType.USER_QUERY */: {
                        this.#messages.push({
                            entity: "user" /* ChatMessageEntity.USER */,
                            text: data.query,
                            imageInput: data.imageInput,
                            id: crypto.randomUUID(),
                        });
                        systemMessage = {
                            entity: "model" /* ChatMessageEntity.MODEL */,
                            parts: [],
                            id: crypto.randomUUID(),
                        };
                        this.#messages.push(systemMessage);
                        // If the walkthrough is currently expanded in the sidebar, we want to
                        // automatically swap it to the newly created message's walkthrough.
                        // This ensures that when a user asks a new question, the sidebar updates
                        // immediately to show the "loading" state of the new walkthrough.
                        const isSidebarWalkthroughOpen = this.#walkthrough.isExpanded && !this.#walkthrough.isInlined;
                        if (isSidebarWalkthroughOpen) {
                            this.#openWalkthrough(systemMessage);
                        }
                        break;
                    }
                    case "querying" /* AiAssistanceModel.AiAgent.ResponseType.QUERYING */: {
                        step = { state: { type: 'in_progress' } };
                        if (!systemMessage.parts.length) {
                            commitStep();
                        }
                        break;
                    }
                    case "context" /* AiAssistanceModel.AiAgent.ResponseType.CONTEXT */: {
                        // Supersede stale context widgets of the same type (such as an older Lighthouse report)
                        // within the current turn. Filter by widget name rather than clearing all widgets so
                        // cross-domain context changes (such as starting on a performance trace and running
                        // Lighthouse) preserve the earlier context's widgets.
                        if (data.widgets?.length) {
                            const newWidgetNames = new Set(data.widgets.map(widget => widget.name));
                            for (const part of systemMessage.parts) {
                                if (part.type === 'step' && part.step.contextDetails && part.step.widgets) {
                                    const remainingWidgets = part.step.widgets.filter(widget => !newWidgetNames.has(widget.name));
                                    part.step.widgets = remainingWidgets.length > 0 ? remainingWidgets : undefined;
                                }
                            }
                        }
                        step.title = lockedString(UIStringsNotTranslate.analyzingData);
                        step.contextDetails = data.details;
                        step.widgets = data.widgets;
                        step.state = { type: 'completed' };
                        commitStep();
                        // Auto-loaded skills are logged for telemetry on the CONTEXT event without
                        // creating a user-facing walkthrough step, because the selected context may
                        // not be relevant to the user's question.
                        if (!this.#conversation?.isReadOnly && AiAssistanceModel.AiUtils.isAiV2Enabled() &&
                            data.autoLearnedSkills) {
                            for (const skill of data.autoLearnedSkills) {
                                void VisualLogging.logFunctionCall('ai-v2-auto-learn-skill', skill);
                            }
                        }
                        break;
                    }
                    case "title" /* AiAssistanceModel.AiAgent.ResponseType.TITLE */: {
                        step = stepForCall(data.callId);
                        step.title = data.title;
                        commitStep();
                        break;
                    }
                    case "thought" /* AiAssistanceModel.AiAgent.ResponseType.THOUGHT */: {
                        step = stepForCall(data.callId);
                        step.state = { type: 'completed' };
                        step.thought = data.thought;
                        commitStep();
                        break;
                    }
                    case "suggestions" /* AiAssistanceModel.AiAgent.ResponseType.SUGGESTIONS */: {
                        const lastPart = systemMessage.parts.at(-1);
                        if (lastPart?.type === 'answer') {
                            lastPart.suggestions = data.suggestions;
                        }
                        else {
                            systemMessage.parts.push({
                                type: 'answer',
                                text: '',
                                suggestions: data.suggestions,
                            });
                        }
                        break;
                    }
                    case "side-effect" /* AiAssistanceModel.AiAgent.ResponseType.SIDE_EFFECT */: {
                        step = stepForCall(data.callId);
                        const approvalStep = step;
                        const promptShownAt = performance.now();
                        approvalStep.state = {
                            type: 'needs_approval',
                            sideEffectDialog: {
                                description: data.description,
                                permissionPrompt: data.permissionPrompt,
                                permissionTitle: data.permissionTitle,
                                onAnswer: (decision) => {
                                    if (decision !== "reject" /* AiAssistanceModel.Tool.PermissionDecision.REJECT */ &&
                                        performance.now() - promptShownAt < PERMISSION_PROMPT_INPUT_PROTECTION_MS) {
                                        return;
                                    }
                                    if (AiAssistanceModel.AiUtils.isNaturalLanguageInterfaceEnabled() &&
                                        !this.#conversation?.isReadOnly) {
                                        switch (decision) {
                                            case "reject" /* AiAssistanceModel.Tool.PermissionDecision.REJECT */:
                                                void VisualLogging.logFunctionCall('ai-permission-rejected', toolNameForLogging);
                                                break;
                                            case "allow-once" /* AiAssistanceModel.Tool.PermissionDecision.ALLOW_ONCE */:
                                                void VisualLogging.logFunctionCall('ai-permission-allowed-once', toolNameForLogging);
                                                break;
                                            case "allow-always" /* AiAssistanceModel.Tool.PermissionDecision.ALLOW_ALWAYS */:
                                                void VisualLogging.logFunctionCall('ai-permission-allowed-always', toolNameForLogging);
                                                break;
                                        }
                                    }
                                    data.confirm(decision);
                                    approvalStep.state = { type: 'completed' };
                                    this.requestUpdate();
                                },
                            },
                        };
                        commitStep();
                        if (AiAssistanceModel.AiUtils.isNaturalLanguageInterfaceEnabled() && !this.#conversation?.isReadOnly) {
                            void VisualLogging.logFunctionCall('ai-permission-prompt-shown', toolNameForLogging);
                        }
                        break;
                    }
                    case "action" /* AiAssistanceModel.AiAgent.ResponseType.ACTION */: {
                        step = stepForCall(data.callId);
                        step.state = data.canceled ? { type: 'canceled' } : { type: 'completed' };
                        step.action ??= data.action;
                        step.output ??= data.output;
                        step.widgets ??= data.widgets;
                        commitStep();
                        if (!this.#conversation?.isReadOnly) {
                            if (AiAssistanceModel.AiUtils.isAiV2Enabled()) {
                                if (data.toolName === 'learnSkills') {
                                    for (const skill of data.loadedSkills ?? []) {
                                        void VisualLogging.logFunctionCall('ai-v2-learn-skill', skill);
                                    }
                                }
                                else if (toolNameForLogging) {
                                    void VisualLogging.logFunctionCall('ai-v2-tool-call', toolNameForLogging);
                                }
                            }
                            if (AiAssistanceModel.AiUtils.isNaturalLanguageInterfaceEnabled() && data.autoApproved) {
                                void VisualLogging.logFunctionCall('ai-permission-auto-allowed', toolNameForLogging);
                            }
                        }
                        break;
                    }
                    case "answer" /* AiAssistanceModel.AiAgent.ResponseType.ANSWER */: {
                        systemMessage.rpcId = data.rpcId;
                        const lastPart = systemMessage.parts.at(-1);
                        if (lastPart?.type === 'answer') {
                            lastPart.text = data.text;
                            if (data.suggestions) {
                                lastPart.suggestions = data.suggestions;
                            }
                        }
                        else {
                            const newPart = {
                                type: 'answer',
                                text: data.text,
                            };
                            if (data.suggestions) {
                                newPart.suggestions = data.suggestions;
                            }
                            systemMessage.parts.push(newPart);
                        }
                        if (data.widgets) {
                            systemMessage.parts.push({
                                type: 'widget',
                                widgets: data.widgets,
                            });
                        }
                        // When there is an answer without any thinking steps, we don't want to show the thinking step.
                        if (systemMessage.parts.length > 1) {
                            const firstPart = systemMessage.parts[0];
                            if (firstPart.type === 'step' && firstPart.step.state.type === 'in_progress' && !firstPart.step.thought &&
                                !firstPart.step.action && !firstPart.step.contextDetails) {
                                systemMessage.parts.shift();
                            }
                        }
                        step.state = { type: 'completed' };
                        break;
                    }
                    case "error" /* AiAssistanceModel.AiAgent.ResponseType.ERROR */: {
                        systemMessage.error = data.error;
                        // Verification URLs are short-lived session challenges; skip rendering them as stale links in read-only chats.
                        if (data.validationUrl && !this.#conversation?.isReadOnly) {
                            systemMessage.validationUrl = data.validationUrl;
                        }
                        if (AiAssistanceModel.AiUtils.isAiV2Enabled() && !this.#conversation?.isReadOnly &&
                            data.error !== "abort" /* AiAssistanceModel.AiAgent.ErrorType.ABORT */) {
                            void VisualLogging.logFunctionCall('ai-v2-error', data.error);
                        }
                        const lastPart = systemMessage.parts.at(-1);
                        if (lastPart?.type === 'step') {
                            const lastStep = lastPart.step;
                            // Mark the last step as cancelled to make the UI feel better.
                            if (data.error === "abort" /* AiAssistanceModel.AiAgent.ErrorType.ABORT */) {
                                lastStep.state = { type: 'canceled' };
                                // If error happens while the step is still loading remove it.
                            }
                            else if (lastStep.state.type === 'in_progress') {
                                systemMessage.parts.pop();
                            }
                        }
                        if (data.error === "block" /* AiAssistanceModel.AiAgent.ErrorType.BLOCK */) {
                            const lastPart = systemMessage.parts.at(-1);
                            if (lastPart?.type === 'answer') {
                                systemMessage.parts.pop();
                            }
                        }
                        break;
                    }
                    case "context-change" /* AiAssistanceModel.AiAgent.ResponseType.CONTEXT_CHANGE */: {
                        if (!this.#conversation?.isReadOnly) {
                            if (AiAssistanceModel.AiUtils.isAiV2Enabled() && toolNameForLogging) {
                                void VisualLogging.logFunctionCall('ai-v2-tool-call', toolNameForLogging);
                            }
                            if (AiAssistanceModel.AiUtils.isNaturalLanguageInterfaceEnabled() && data.autoApproved) {
                                void VisualLogging.logFunctionCall('ai-permission-auto-allowed', toolNameForLogging);
                            }
                        }
                        this.#handleConversationContextChange(data.context);
                        step.state = { type: 'completed' };
                        step.widgets = data.widgets;
                        commitStep();
                        step = { state: { type: 'in_progress' } };
                        break;
                    }
                }
                // Commit update intermediate step when not
                // in read only mode.
                if (!this.#conversation?.isReadOnly) {
                    this.requestUpdate();
                    // This handles scrolling to the bottom for live conversations when:
                    // * User submits a query.
                    // * There is a side effect dialog shown.
                    if (data.type === "user-query" /* AiAssistanceModel.AiAgent.ResponseType.USER_QUERY */ ||
                        data.type === "side-effect" /* AiAssistanceModel.AiAgent.ResponseType.SIDE_EFFECT */) {
                        this.#viewOutput.chatView?.scrollToBottom();
                    }
                    // Announce as status update to screen readers when:
                    // * Context is received (e.g. Analyzing data)
                    // * Answer started streaming
                    // * Answer finished streaming
                    switch (data.type) {
                        case "context" /* AiAssistanceModel.AiAgent.ResponseType.CONTEXT */:
                            UI.ARIAUtils.LiveAnnouncer.status(lockedString(UIStringsNotTranslate.analyzingData));
                            break;
                        case "answer" /* AiAssistanceModel.AiAgent.ResponseType.ANSWER */: {
                            if (!data.complete && !announcedAnswerLoading) {
                                announcedAnswerLoading = true;
                                UI.ARIAUtils.LiveAnnouncer.status(lockedString(UIStringsNotTranslate.answerLoading));
                            }
                            else if (data.complete && !announcedAnswerReady) {
                                announcedAnswerReady = true;
                                UI.ARIAUtils.LiveAnnouncer.status(lockedString(UIStringsNotTranslate.answerReady));
                            }
                        }
                    }
                }
            }
            this.requestUpdate();
        }
        finally {
            release();
        }
    }
}
export function getResponseMarkdown(message) {
    const contentParts = ['## AI'];
    for (const part of message.parts) {
        if (part.type === 'answer') {
            const normalizedText = TextUtilsMarkdown.normalizeOverIndentedClosingFences(part.text);
            contentParts.push(`### Answer\n\n${normalizedText}`);
        }
        else if (part.type === 'step') {
            const step = part.step;
            if (step.title) {
                contentParts.push(`### ${step.title}`);
            }
            if (step.contextDetails) {
                contentParts.push(AiAssistanceModel.AiConversation.generateContextDetailsMarkdown(step.contextDetails));
            }
            if (step.thought) {
                contentParts.push(TextUtilsMarkdown.normalizeOverIndentedClosingFences(step.thought));
            }
            if (step.action) {
                contentParts.push(AiAssistanceModel.AiConversation.formatStepActionForMarkdown(step.action));
            }
            if (step.output) {
                contentParts.push(`**Data returned:**\n\`\`\`\n${step.output}\n\`\`\``);
            }
        }
    }
    return contentParts.join('\n\n');
}
/**
 * Resolves the visual logging context identifier for a given conversation context.
 */
export function getContextTypeString(context) {
    if (!context) {
        return 'ai-context-none';
    }
    return context.jslogContext ?? 'ai-context-unknown';
}
export class ActionDelegate {
    handleAction(_context, actionId, opts) {
        switch (actionId) {
            case 'freestyler.elements-floating-button':
            case 'freestyler.element-panel-context':
            case 'freestyler.main-menu':
            case 'drjones.network-floating-button':
            case 'drjones.network-panel-context':
            case 'drjones.performance-panel-context':
            case 'drjones.sources-floating-button':
            case 'drjones.sources-panel-context':
            case 'ai-assistance.storage-floating-button':
            case 'ai-assistance.application-panel-context': {
                void (async () => {
                    const view = UI.ViewManager.ViewManager.instance().view(AiAssistancePanel.panelName);
                    if (!view) {
                        return;
                    }
                    await UI.ViewManager.ViewManager.instance().showView(AiAssistancePanel.panelName);
                    const minDrawerSize = UI.InspectorView.InspectorView.instance().totalSize() / 4;
                    if (UI.InspectorView.InspectorView.instance().drawerSize() < minDrawerSize) {
                        // If the drawer is too small, resize it to the quarter of the total size.
                        // This ensures the AI Assistance panel has enough space to be usable when opened via an action.
                        UI.InspectorView.InspectorView.instance().setDrawerSize(minDrawerSize);
                    }
                    const widget = (await view.widget());
                    void widget.handleAction(actionId, opts);
                })();
                return true;
            }
        }
        return false;
    }
}
//# sourceMappingURL=AiAssistancePanel.js.map