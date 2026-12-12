import '../../ui/components/issue_counter/issue_counter.js';
import '../../ui/components/request_link_icon/request_link_icon.js';
import '../../ui/kit/kit.js';
import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';
import type * as IssuesManager from '../../models/issues_manager/issues_manager.js';
import * as Logs from '../../models/logs/logs.js';
import * as Workspace from '../../models/workspace/workspace.js';
import * as DataGrid from '../../ui/legacy/components/data_grid/data_grid.js';
import * as ObjectUI from '../../ui/legacy/components/object_ui/object_ui.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import { type LitTemplate } from '../../ui/lit/lit.js';
import * as Elements from '../elements/elements.js';
import { type ConsoleInsightTeaserContext } from './ConsoleInsightTeaser.js';
import type { ConsoleViewportElement } from './ConsoleViewport.js';
export declare const getMessageForElement: (element: Element) => ConsoleViewMessage | undefined;
interface NodeParamViewInput {
    node: SDK.DOMModel.DOMNode | null;
    /** Rendered instead of the DOM tree once the node turns out to be unresolvable. */
    fallback: LitTemplate | null;
    onTreeResized: () => void;
    onDOMTreeCreated: (domTree: Elements.DOMTreeWidget.DOMTreeWidget) => void;
}
type NodeParamView = (input: NodeParamViewInput, output: undefined, target: HTMLElement) => void;
export declare const NODE_PARAM_VIEW: NodeParamView;
/**
 * A logged DOM node. Resolves the node itself and shows it as a DOM tree, or
 * falls back to `renderFallback` if the node can't be resolved.
 */
export declare class ConsoleNodeParam extends UI.Widget.Widget {
    #private;
    renderFallback: (object: SDK.RemoteObject.RemoteObject) => LitTemplate;
    onDimensionChange: (element: HTMLElement) => void;
    onNodeResolved: () => void;
    constructor(element?: HTMLElement, view?: NodeParamView);
    set remoteObject(remoteObject: SDK.RemoteObject.RemoteObject);
    /**
     * Whether the message is visible. The DOM tree registers global listeners
     * while it is shown, so it only stays shown while the message is visible.
     */
    set visible(visible: boolean);
    performUpdate(): void;
}
interface ErrorParamViewInput {
    error: Bindings.SymbolizedError.SymbolizedError | null;
    ignoreListManager: Workspace.IgnoreListManager.IgnoreListManager;
}
type ErrorParamView = (input: ErrorParamViewInput, output: undefined, target: HTMLElement) => void;
export declare const ERROR_PARAM_VIEW: ErrorParamView;
/** A logged error, symbolized against its source maps before it is shown. */
export declare class ConsoleErrorParam extends UI.Widget.Widget {
    #private;
    constructor(element?: HTMLElement, view?: ErrorParamView);
    set remoteObject(remoteObject: SDK.RemoteObject.RemoteObject);
    set exceptionDetails(exceptionDetails: Protocol.Runtime.ExceptionDetails | undefined);
    /** Resolves once the error is symbolized and rendered. */
    get symbolizedForTest(): Promise<void>;
    performUpdate(): void;
}
interface AccessorParamViewInput {
    /** The getter's value, once the user invoked it. */
    result: LitTemplate | null;
    /** Invokes the getter; null when there is no object to invoke it on. */
    onInvoke: (() => void) | null;
}
type AccessorParamView = (input: AccessorParamViewInput, output: undefined, target: HTMLElement) => void;
export declare const ACCESSOR_PARAM_VIEW: AccessorParamView;
/** An accessor property whose value is shown once the user invokes its getter. */
export declare class ConsoleAccessorParam extends UI.Widget.Widget {
    #private;
    constructor(element?: HTMLElement, view?: AccessorParamView);
    set object(object: SDK.RemoteObject.RemoteObject | null);
    set propertyPath(propertyPath: string[]);
    /** Renders the getter's result, or returns null to keep showing the invoke button. */
    set renderResult(renderResult: (result: SDK.RemoteObject.CallFunctionResult) => LitTemplate | null);
    set onContentChanged(callback: (() => void) | undefined);
    performUpdate(): void;
}
type ResolvedStackTrace = Awaited<ReturnType<Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding['createStackTraceFromProtocolRuntime']>>;
interface StackTraceToggleViewInput {
    messageBody: LitTemplate;
    /** Whether the message has a stack trace that the user can expand. */
    hasStackTrace: boolean;
    /** The stack trace resolved against source maps, once it is. */
    stackTrace: ResolvedStackTrace | null;
    expanded: boolean;
    stackTableState: string;
    onToggle: () => boolean;
    onPreviewCreated: (preview: Components.JSPresentationUtils.StackTracePreviewContent) => void;
}
interface TimestampInput {
    text: string;
    tooltip: string;
}
interface TableContent {
    kind: 'table';
    body: LitTemplate;
}
interface MessageContent {
    kind: 'message';
    isCommandResult: boolean;
    showCommandResultIcon: boolean;
    contentTabIndex?: number;
    toggle: StackTraceToggleViewInput;
    /** Set on the toggle element for web tests; null if there is no stack trace. */
    expandStackTraceForTest: (() => void) | null;
}
interface CommandContent {
    kind: 'command';
    commandText: string;
    /** The highlighted command, once the highlighter is done. */
    commandTokens: Array<{
        text: string;
        style: string;
    }> | null;
}
export type MessageContentVariant = CommandContent | TableContent | MessageContent;
interface MessageContentBoxInput {
    repeatCount: number;
    timestamp?: TimestampInput;
    messageIcon?: {
        name: string;
        accessibleName: string;
    };
    content: MessageContentVariant;
}
interface HoverButtonInput {
    label: string;
    ariaLabel: string;
    onClick: () => void;
}
interface RowWrapperViewInput extends MessageContentBoxInput {
    inSimilarGroup: boolean;
    lastInSimilarGroup: boolean;
    /** One entry per nesting level, true if the group at that level is closed below this message. */
    nestingLevels: boolean[];
    repeatCountBubbleType: string;
    repeatCountAriaLabel?: string;
    expandGroupIconName?: string;
    hoverButton?: HoverButtonInput;
}
export interface ViewInput extends RowWrapperViewInput {
    wrapperClasses: string[];
    ariaLabel?: string;
    role?: string;
    teaserUuid?: string;
    teaserContext?: ConsoleInsightTeaserContext;
    teaserInactive?: boolean;
    onKeyDown: (key: string) => boolean;
    onMouseEnter: () => void;
    onFocusIn: () => void;
    onMouseLeave: () => void;
    onFocusOut: () => void;
    onCloseInsight: () => void;
    onGroupClick?: () => void;
    insight: LitTemplate | null;
}
export interface ViewOutput {
    maybeGenerateTeaser?: () => void;
    abortTeaserGeneration?: () => {
        okToRemove: boolean;
    };
}
export declare const DEFAULT_VIEW: (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;
export type View = typeof DEFAULT_VIEW;
interface TableCellViewInput {
    columnId: string;
    content: LitTemplate;
    isRawText?: boolean;
    hasValue?: boolean;
}
export interface TableRowViewInput {
    cells: readonly TableCellViewInput[];
}
export declare const TABLE_ROW_VIEW: (input: TableRowViewInput, _output: undefined, target: HTMLElement) => void;
export type TableRowView = typeof TABLE_ROW_VIEW;
export declare class ConsoleViewMessage implements ConsoleViewportElement {
    #private;
    protected message: SDK.ConsoleModel.ConsoleMessage;
    private readonly linkifier;
    private repeatCountInternal;
    private closeGroupDecorationCount;
    private consoleGroupInternal;
    private readonly messageResized;
    protected elementInternal: HTMLElement | null;
    protected consoleRowWrapper: HTMLElement | null;
    protected readonly previewFormatter: ObjectUI.RemoteObjectPreviewFormatter.RemoteObjectPreviewFormatter;
    private searchRegexInternal;
    private traceExpanded;
    private expandTrace;
    private hasStackTrace;
    protected anchorElement: HTMLElement | null;
    protected contentElementInternal: HTMLElement | null;
    private searchHighlightNodes;
    private searchHighlightNodeChanges;
    private isVisibleInternal;
    private cachedHeight;
    private messagePrefix;
    private inSimilarGroup;
    private lastInSimilarGroup;
    private groupKeyInternal;
    private requestResolver;
    private issueResolver;
    constructor(consoleMessage: SDK.ConsoleModel.ConsoleMessage, linkifier: Components.Linkifier.Linkifier, requestResolver: Logs.RequestResolver.RequestResolver, issueResolver: IssuesManager.IssueResolver.IssueResolver, onResize: (arg0: Common.EventTarget.EventTargetEvent<HTMLElement | UI.TreeOutline.TreeElement>) => void, view?: View);
    setInsight(insight: LitTemplate): void;
    element(): HTMLElement;
    wasShown(): void;
    onResize(): void;
    willHide(): void;
    isVisible(): boolean;
    fastHeight(): number;
    approximateFastHeight(): number;
    consoleMessage(): SDK.ConsoleModel.ConsoleMessage;
    formatErrorStackPromiseForTest(): Promise<void>;
    protected buildMessage(): LitTemplate;
    private formatAsNetworkRequest;
    private createAffectedResourceLinks;
    protected buildMessageAnchor(): LitTemplate | null;
    protected isCommandResultMessage(): boolean;
    protected getContentTabIndex(): number | undefined;
    protected getExpandGroupIconName(): string | undefined;
    protected getOnGroupClick(): (() => void) | undefined;
    /** Builds the parts of the content that don't change when it re-renders. Called once. */
    protected prepareContent(): void;
    protected buildMessageContentVariant(stackTraceAriaLabel: string): MessageContentVariant;
    protected timestampInput(): TimestampInput | undefined;
    protected performMessageUpdate(): void;
    protected afterMessageRender(): void;
    private format;
    protected formatParameter(output: SDK.RemoteObject.RemoteObject, forceObjectFormat?: boolean, includePreview?: boolean): LitTemplate;
    private formatParameterAsValue;
    private formatParameterAsTrustedType;
    private formatParameterAsObject;
    private formatParameterAsFunction;
    private formattedParameterAsFunctionForTest;
    private contextMenuEventFired;
    protected renderPropertyPreviewOrAccessor(object: SDK.RemoteObject.RemoteObject | null, property: Protocol.Runtime.PropertyPreview, propertyPath: Array<{
        name: (string | symbol);
    }>, onUpdate?: () => void): LitTemplate;
    private formatParameterAsNode;
    private formattedParameterAsNodeForTest;
    private formatParameterAsString;
    private renderSymbolizedError;
    private renderPropertyPreview;
    private formatAsAccessorProperty;
    private formatWithSubstitutionString;
    matchesFilterRegex(regexObject: RegExp): boolean;
    matchesFilterText(filter: string): boolean;
    updateTimestamp(): void;
    nestingLevel(): number;
    setConsoleGroup(group: ConsoleGroupViewMessage): void;
    clearConsoleGroup(): void;
    consoleGroup(): ConsoleGroupViewMessage | null;
    isTraceExpanded(): boolean;
    isExpandableTrace(): boolean;
    setTraceExpanded(expanded: boolean): void;
    setInSimilarGroup(inSimilarGroup: boolean, isLast?: boolean): void;
    isLastInSimilarGroup(): boolean;
    resetCloseGroupDecorationCount(): void;
    incrementCloseGroupDecorationCount(): void;
    private get selectableChildren();
    protected focusedChildIndex(): number;
    maybeHandleOnKeyDown(event: KeyboardEvent): boolean;
    private selectNearestVisibleChild;
    private nearestVisibleChild;
    focusLastChildOrSelf(): void;
    setContentElement(element: HTMLElement): void;
    getContentElement(): HTMLElement | null;
    contentElement(): HTMLElement;
    toMessageElement(): HTMLElement;
    updateMessageElement(): void;
    shouldShowInsights(): boolean;
    shouldShowTeaser(): boolean;
    getExplainLabel(): string;
    getExplainActionId(): string;
    private shouldRenderAsWarning;
    setAdjacentUserCommandResult(adjacentUserCommandResult: boolean): void;
    repeatCount(): number;
    resetIncrementRepeatCount(): void;
    incrementRepeatCount(): void;
    setRepeatCount(repeatCount: number): void;
    showRepeatCountElement(): void;
    get text(): string;
    toString(): string;
    toExportString(): string;
    toMessageTextString(): string;
    setSearchRegex(regex: RegExp | null): void;
    searchRegex(): RegExp | null;
    searchCount(): number;
    searchHighlightNode(index: number): Element;
    static linkifyWithCustomLinkifier(string: string, linkifier: (arg0: string, arg1: Platform.DevToolsPath.UrlString, arg2?: number, arg3?: number) => Node): DocumentFragment | UI.Widget.Widget;
    /**
     * The frame or worker that this message came from, which the browser attributes opening one of the message's
     * URLs in a new tab to; see {@link Components.Linkifier.openInNewTabInitiatorId}. That is the frame of the
     * request for messages about a request, and the frame of the execution context otherwise, as long as that
     * context still exists. Messages whose context is gone (e.g. from a document that has since been navigated
     * away from, kept with "Preserve log") are not attributed to anything. Determined when a link is opened rather
     * than when the message is rendered, as the context may be destroyed in between.
     */
    private initiatorId;
    private linkifyStringAsFragment;
    groupKey(): string;
    groupTitle(): string;
}
export declare class ConsoleGroupViewMessage extends ConsoleViewMessage {
    private collapsedInternal;
    private readonly onToggle;
    private groupEndMessageInternal;
    constructor(consoleMessage: SDK.ConsoleModel.ConsoleMessage, linkifier: Components.Linkifier.Linkifier, requestResolver: Logs.RequestResolver.RequestResolver, issueResolver: IssuesManager.IssueResolver.IssueResolver, onToggle: () => void, onResize: (arg0: Common.EventTarget.EventTargetEvent<HTMLElement | UI.TreeOutline.TreeElement>) => void, view?: View);
    setCollapsed(collapsed: boolean): void;
    setCollapsedSilent(collapsed: boolean): void;
    collapsed(): boolean;
    protected getContentTabIndex(): number | undefined;
    maybeHandleOnKeyDown(event: KeyboardEvent): boolean;
    protected getExpandGroupIconName(): string;
    protected getOnGroupClick(): () => void;
    messagesHidden(): boolean;
    setGroupEnd(viewMessage: ConsoleViewMessage): void;
    groupEnd(): ConsoleViewMessage | null;
}
export declare class ConsoleCommand extends ConsoleViewMessage {
    #private;
    protected prepareContent(): void;
    protected buildMessageContentVariant(): MessageContentVariant;
    protected afterMessageRender(): void;
}
export declare class ConsoleCommandResult extends ConsoleViewMessage {
    protected isCommandResultMessage(): boolean;
}
export declare class ConsoleTableMessageView extends ConsoleViewMessage {
    #private;
    private dataGrid;
    constructor(consoleMessage: SDK.ConsoleModel.ConsoleMessage, linkifier: Components.Linkifier.Linkifier, requestResolver: Logs.RequestResolver.RequestResolver, issueResolver: IssuesManager.IssueResolver.IssueResolver, onResize: (arg0: Common.EventTarget.EventTargetEvent<HTMLElement | UI.TreeOutline.TreeElement>) => void, view?: View);
    wasShown(): void;
    onResize(): void;
    protected prepareContent(): void;
    protected buildMessageContentVariant(): MessageContentVariant;
    private buildTableMessage;
    approximateFastHeight(): number;
    private populateTableContextMenu;
    private copyTableAsMarkdown;
    private copyTableAsCSV;
    getDataGridForTest(): DataGrid.SortableDataGrid.SortableDataGrid<unknown> | null;
    populateTableContextMenuForTest(contextMenu: UI.ContextMenu.ContextMenu): void;
}
export declare const getMaxTokenizableStringLength: () => number;
export declare const setMaxTokenizableStringLength: (length: number) => void;
export declare const getLongStringVisibleLength: () => number;
export declare const setLongStringVisibleLength: (length: number) => void;
export {};
