import '../../ui/legacy/legacy.js';
import '../../ui/kit/kit.js';
import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as IssueCounter from '../../ui/components/issue_counter/issue_counter.js';
import type * as TextEditor from '../../ui/components/text_editor/text_editor.js';
import * as UI from '../../ui/legacy/legacy.js';
import { type LitTemplate } from '../../ui/lit/lit.js';
import { ConsoleFilter, type LevelsMask } from './ConsoleFilter.js';
import { ConsolePrompt } from './ConsolePrompt.js';
import { ConsoleViewMessage } from './ConsoleViewMessage.js';
import { type ConsoleViewportElement, type ConsoleViewportProvider } from './ConsoleViewport.js';
export interface SettingsPaneInput {
    showSettingsPane: boolean;
    networkMessagesSetting: Common.Settings.Setting<boolean>;
    monitoringXHREnabledSetting: Common.Settings.Setting<boolean>;
    preserveConsoleLogSetting: Common.Settings.Setting<boolean>;
    consoleEagerEvalSetting: Common.Settings.Setting<boolean>;
    filterByExecutionContextSetting: Common.Settings.Setting<boolean>;
    consoleHistoryAutocompleteSetting: Common.Settings.Setting<boolean>;
    groupSimilarSetting: Common.Settings.Setting<boolean>;
    userActivationEvalSetting: Common.Settings.Setting<boolean>;
    showCorsErrorsSetting: Common.Settings.Setting<boolean>;
    showFetchAndXhr4xxErrorsSetting: Common.Settings.Setting<boolean>;
}
export interface ProgressViewInput {
    title: string;
    worked: number;
    totalWork: number;
    onCancel: () => void;
}
/**
 * Renders the progress of a long-running search or export. The stop button of
 * `devtools-progress` invokes `onCancel`.
 */
export declare function renderProgress(progressInput: ProgressViewInput | null): LitTemplate;
export interface ToolbarViewInput {
    isSidebarOpen: boolean;
    onToggleSidebar: () => void;
    allCollapsed: boolean;
    onToggleCollapseAll: () => void;
    contextSelectorToolbarItem: UI.Toolbar.ToolbarItem;
    textFilterUI: UI.Toolbar.ToolbarInput;
    levelMenuButton: UI.Toolbar.ToolbarMenuButton;
    progress: ProgressViewInput | null;
    issueCounterData: IssueCounter.IssueCounter.IssueCounterData;
    issueCounterTitle: string;
    hiddenByFilterCount: number;
    showSettingsPaneSetting: Common.Settings.Setting<boolean>;
    filteredMessagesCount: number;
}
export interface AiCodeCompletionSummaryState {
    loading: boolean;
    citations: ReadonlySet<string>;
}
export interface ViewInput extends ToolbarViewInput, SettingsPaneInput {
    onSplitChange: (showMode: UI.SplitWidget.ShowMode) => void;
    onSidebarFilterSelected: () => void;
    onPinFocusOut: () => void;
    searchable: UI.SearchableView.Searchable;
    messagesElement: HTMLElement;
    aiCodeCompletionSummary: AiCodeCompletionSummaryState | null;
}
export interface ViewOutput {
    addSidebarMessage?: (message: ConsoleViewMessage) => void;
    shouldSidebarShowMessage?: (message: ConsoleViewMessage) => boolean;
    clearSidebar?: () => void;
    rebuildSidebar?: (messages: ConsoleViewMessage[]) => void;
    addPin?: (expression: string, userGesture?: boolean) => void;
    searchableView?: UI.SearchableView.SearchableView;
}
export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
export interface ViewportFooterInput {
    aiCodeCompletionConfig?: TextEditor.AiCodeCompletionProvider.AiCodeCompletionConfig;
    addCompletionsFromHistory: boolean;
    onPromptPageUp: () => void;
    onPromptShortcut: (shortcut: number) => boolean;
    onPromptFocusIn: () => void;
    onPromptTextChanged: () => void;
}
export interface ViewportFooterOutput {
    focusPrompt?: () => void;
    hasPromptFocus?: () => boolean;
    insertPromptText?: (text: string) => void;
    clearPrompt?: () => void;
    clearPromptAutocomplete?: () => void;
    clearPromptHistory?: () => void;
    pushPromptHistoryItem?: (item: string) => void;
    getPromptHistoryLength?: () => number;
    clearAiCodeCompletionCache?: () => void;
    moveCaretToEndOfPrompt?: () => void;
    showSelfXssWarning?: () => void;
    getBelowEditorHeight?: () => number;
    scrollPromptIntoView?: () => void;
    isTargetInPrompt?: (node: Node) => boolean;
}
export type ViewportFooterView = (input: ViewportFooterInput, output: ViewportFooterOutput, target: HTMLElement) => void;
export declare const VIEWPORT_FOOTER_VIEW: ViewportFooterView;
export declare class ConsoleView extends UI.Widget.VBox implements UI.SearchableView.Searchable, ConsoleViewportProvider, SDK.TargetManager.SDKModelObserver<SDK.ConsoleModel.ConsoleModel> {
    #private;
    private isSidebarOpen;
    private filter;
    private visibleViewMessages;
    private hiddenByFilterCount;
    private shouldBeHiddenCache;
    private lastShownHiddenByFilterCount;
    private currentMatchRangeIndex;
    private searchRegex;
    private groupableMessages;
    private readonly groupableMessageTitle;
    private readonly shortcuts;
    private regexMatchRanges;
    private readonly consoleContextSelector;
    private readonly showSettingsPaneSetting;
    private readonly groupSimilarSetting;
    private readonly showCorsErrorsSetting;
    private readonly timestampsSetting;
    private readonly consoleHistoryAutocompleteSetting;
    private selfXssWarningDisabledSetting;
    private viewport;
    private messagesElement;
    private viewportThrottler;
    private pendingBatchResize;
    private readonly onMessageResizedBound;
    private readonly linkifier;
    private consoleMessages;
    private consoleGroupStarts;
    private immediatelyFilterMessagesForTest?;
    private maybeDirtyWhileMuted?;
    private scheduledRefreshPromiseForTest?;
    private needsFullUpdate?;
    private buildHiddenCacheTimeout?;
    private searchShouldJumpBackwards?;
    private searchProgressIndicator?;
    private muteViewportUpdates?;
    private waitForScrollTimeout?;
    private pendingSidebarMessages;
    private userHasOpenedSidebarAtLeastOnce;
    private issueToolbarThrottle;
    private requestResolver;
    private issueResolver;
    aiCodeCompletionConfig?: TextEditor.AiCodeCompletionProvider.AiCodeCompletionConfig;
    constructor(element?: HTMLElement, viewportThrottlerTimeout?: number, view?: View, viewportFooterView?: ViewportFooterView);
    performUpdate(): void;
    static clearConsoleViewInstanceForTest(): void;
    static instance(opts?: {
        forceNew: boolean;
        viewportThrottlerTimeout?: number;
    }): ConsoleView;
    addPin(expression: string, userGesture?: boolean): void;
    createAiCodeCompletionSummaryToolbar(): void;
    clearConsole(): void;
    collapseAll(): void;
    expandAll(): void;
    getScheduledIssueToolbarUpdatePromiseForTest(): Promise<void> | undefined;
    issuesCountUpdatedForTest(): void;
    modelAdded(model: SDK.ConsoleModel.ConsoleModel): void;
    modelRemoved(model: SDK.ConsoleModel.ConsoleModel): void;
    private onFilterChanged;
    protected setImmediatelyFilterMessagesForTest(): void;
    get prompt(): ConsolePrompt;
    searchableView(): UI.SearchableView.SearchableView | null;
    clearHistory(): void;
    private consoleHistoryAutocompleteChanged;
    itemCount(): number;
    itemElement(index: number): ConsoleViewportElement | null;
    fastHeight(index: number): number;
    minimumRowHeight(): number;
    private registerWithMessageSink;
    private addSinkMessage;
    private consoleTimestampsSettingChanged;
    private executionContextChanged;
    willHide(): void;
    dispose(): void;
    wasShown(): void;
    focus(): void;
    focusPrompt(): void;
    /**
     * Inserts text into the console prompt (replacing any existing content)
     * and focuses the prompt. Used by cross-panel features such as
     * "Edit and resend as fetch".
     */
    insertIntoPrompt(text: string): void;
    restoreScrollPositions(): void;
    onResize(): void;
    private hidePromptSuggestBox;
    private invalidateViewport;
    onDetach(): void;
    private updateIssuesToolbarItem;
    private scheduleViewportRefresh;
    getScheduledRefreshPromiseForTest(): Promise<void> | undefined;
    private immediatelyScrollToBottom;
    private updateFilterStatus;
    private onConsoleMessageAdded;
    private addConsoleMessage;
    private onConsoleMessageUpdated;
    private consoleMessageAddedForTest;
    private shouldMessageBeVisible;
    private computeShouldMessageBeVisible;
    private appendMessageToEnd;
    private messageAppendedForTests;
    private createViewMessage;
    private onMessageResized;
    getConsoleMessageHistory(): string;
    private consoleCleared;
    private handleContextMenuEvent;
    private saveConsole;
    private copyConsole;
    private tryToCollapseMessages;
    private buildHiddenCache;
    private cancelBuildHiddenCache;
    private updateMessageList;
    private addGroupableMessagesToEnd;
    private messagesClicked;
    private messagesKeyDown;
    private messagesPasted;
    private registerShortcuts;
    private clearPromptBackwards;
    private printResult;
    private commandEvaluated;
    elementsToRestoreScrollPositionsFor(): Element[];
    onSearchCanceled(): void;
    performSearch(searchConfig: UI.SearchableView.SearchConfig, shouldJump: boolean, jumpBackwards?: boolean): void;
    private cleanupAfterSearch;
    private searchFinishedForTests;
    private searchMessage;
    jumpToNextSearchResult(): void;
    jumpToPreviousSearchResult(): void;
    supportsCaseSensitiveSearch(): boolean;
    supportsWholeWordSearch(): boolean;
    supportsRegexSearch(): boolean;
    private highlightMatch;
    private updateStickToBottomOnPointerDown;
    private updateStickToBottomOnPointerUp;
    private updateViewportStickinessForTest;
    private updateStickToBottomOnWheel;
    private promptTextChanged;
    private promptTextChangedForTest;
    private isScrolledToBottom;
    private setupAiCodeCompletion;
    private cleanupAiCodeCompletion;
}
export declare class ConsoleViewFilter {
    private readonly filterChanged;
    messageLevelFiltersSetting: Common.Settings.Setting<LevelsMask>;
    networkMessagesSetting: Common.Settings.Setting<boolean>;
    filterByExecutionContextSetting: Common.Settings.Setting<boolean>;
    private readonly suggestionBuilder;
    readonly textFilterUI: UI.Toolbar.ToolbarInput;
    private readonly textFilterSetting;
    private readonly filterParser;
    currentFilter: ConsoleFilter;
    private levelLabels;
    readonly levelMenuButton: UI.Toolbar.ToolbarMenuButton;
    constructor(filterChangedCallback: () => void);
    onMessageAdded(message: SDK.ConsoleModel.ConsoleMessage): void;
    setLevelMenuOverridden(overridden: boolean): void;
    static levelFilterSetting(): Common.Settings.Setting<LevelsMask>;
    private updateCurrentFilter;
    private onFilterChanged;
    private updateLevelMenuButtonText;
    private appendLevelMenuItems;
    addMessageURLFilter(url: Platform.DevToolsPath.UrlString): void;
    shouldBeVisible(viewMessage: ConsoleViewMessage): boolean;
    clear(): void;
    reset(): void;
    dispose(): void;
}
export declare class ActionDelegate implements UI.ActionRegistration.ActionDelegate {
    handleAction(_context: UI.Context.Context, actionId: string): boolean;
}
export interface RegexMatchRange {
    messageIndex: number;
    matchIndex: number;
}
