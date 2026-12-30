// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/*
 * Copyright (C) 2007, 2008 Apple Inc.  All rights reserved.
 * Copyright (C) 2009 Joseph Pecoraro
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 *
 * 1.  Redistributions of source code must retain the above copyright
 *     notice, this list of conditions and the following disclaimer.
 * 2.  Redistributions in binary form must reproduce the above copyright
 *     notice, this list of conditions and the following disclaimer in the
 *     documentation and/or other materials provided with the distribution.
 * 3.  Neither the name of Apple Computer, Inc. ("Apple") nor the names of
 *     its contributors may be used to endorse or promote products derived
 *     from this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY APPLE AND ITS CONTRIBUTORS "AS IS" AND ANY
 * EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL APPLE OR ITS CONTRIBUTORS BE LIABLE FOR ANY
 * DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
 * (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
 * LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
 * ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF
 * THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

import '../../ui/legacy/legacy.js';
import '../../ui/kit/kit.js';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import * as AiCodeCompletion from '../../models/ai_code_completion/ai_code_completion.js';
import * as AiCodeGeneration from '../../models/ai_code_generation/ai_code_generation.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as IssuesManager from '../../models/issues_manager/issues_manager.js';
import * as Logs from '../../models/logs/logs.js';
import * as Workspace from '../../models/workspace/workspace.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as CodeHighlighter from '../../ui/components/code_highlighter/code_highlighter.js';
import * as Highlighting from '../../ui/components/highlighting/highlighting.js';
import * as IssueCounter from '../../ui/components/issue_counter/issue_counter.js';
import type * as TextEditor from '../../ui/components/text_editor/text_editor.js';
import objectValueStyles from '../../ui/legacy/components/object_ui/objectValue.css.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directives, html, type LitTemplate, nothing, render} from '../../ui/lit/lit.js';
import * as Settings from '../../ui/settings/settings.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import {AiCodeCompletionSummaryToolbar} from '../common/common.js';

import {ConsoleContextSelector} from './ConsoleContextSelector.js';
import {ConsoleFilter, FilterType, type LevelsMask} from './ConsoleFilter.js';
import {ConsolePinPane} from './ConsolePinPane.js';
import {ConsolePrompt} from './ConsolePrompt.js';
import {ConsoleSidebar} from './ConsoleSidebar.js';
import consoleViewStyles from './consoleView.css.js';
import {
  ConsoleCommand,
  ConsoleCommandResult,
  ConsoleGroupViewMessage,
  ConsoleTableMessageView,
  ConsoleViewMessage,
  getMessageForElement,
} from './ConsoleViewMessage.js';
import {ConsoleViewport, type ConsoleViewportElement, type ConsoleViewportProvider} from './ConsoleViewport.js';

const UIStrings = {
  /**
   * @description Label for button which links to Issues tab, specifying how many issues there are.
   */
  issuesWithColon: '{n, plural, =0 {No issues} =1 {# issue:} other {# issues:}}',
  /**
   * @description Text for the tooltip of the issue counter toolbar item.
   */
  issueToolbarTooltipGeneral: 'Some problems no longer generate console messages, but are surfaced in the Issues tab',
  /**
   * @description Text for the tooltip of the issue counter toolbar item. The placeholder indicates how many issues
   * there are in the Issues tab broken down by kind.
   * @example {1 page error, 2 breaking changes} issueEnumeration
   */
  issueToolbarClickToView: 'Click to view {issueEnumeration}',
  /**
   * @description Text for the tooltip of the issue counter toolbar item. The placeholder indicates how many issues
   * there are in the Issues tab broken down by kind.
   */
  issueToolbarClickToGoToTheIssuesTab: 'Click to go to the Issues tab',
  /**
   * @description Label for the search box input field in the Console view.
   */
  findStringInLogs: 'Find string in logs',
  /**
   * @description Tooltip text that appears when hovering over the largeicon settings gear in show settings pane setting in Console view of the Console panel.
   */
  consoleSettings: 'Console settings',
  /**
   * @description Title of a setting under the Console category that can be invoked through the command menu.
   */
  groupSimilarMessagesInConsole: 'Group similar messages',
  /**
   * @description Title of a setting under the Console category that can be invoked through the command menu.
   */
  showCorsErrorsInConsole: 'CORS errors in console',
  /**
   * @description Label for a checkbox in the Console settings section that shows fetch() and
   * XMLHttpRequest 4xx errors in the console.
   */
  showFetchAndXhr4xxErrorsInConsole: '`fetch()` and XHR 4xx errors in console',
  /**
   * @description Tooltip for the the Console sidebar toggle in the Console panel. Command to
   * open/show the sidebar.
   */
  showConsoleSidebar: 'Show Console sidebar',
  /**
   * @description Tooltip for the the Console sidebar toggle in the Console panel. Command to
   * open/show the sidebar.
   */
  hideConsoleSidebar: 'Hide Console sidebar',
  /**
   * @description Screen reader announcement when the sidebar is shown in the Console panel.
   */
  consoleSidebarShown: 'Console sidebar shown',
  /**
   * @description Screen reader announcement when the sidebar is hidden in the Console panel.
   */
  consoleSidebarHidden: 'Console sidebar hidden',
  /**
   * @description Tooltip text that appears on the setting to preserve log when hovering over the item.
   */
  doNotClearLogOnPageReload: 'Don’t clear log on page reload / navigation',
  /**
   * @description Text to preserve the log after refreshing.
   */
  preserveLog: 'Keep log',
  /**
   * @description Title of a setting under the Console category to show network requests in the console.
   */
  networkMessages: 'Network messages',
  /**
   * @description Tooltip text that appears on the setting when hovering over it in Console view of the Console panel.
   */
  onlyShowMessagesFromTheCurrentContext:
      'Only show messages from the current context (`top`, `iframe`, `worker`, extension)',
  /**
   * @description Alternative title text of a setting in Console view of the Console panel.
   */
  selectedContextOnly: 'Selected context only',
  /**
   * @description Description of a setting that controls whether XMLHttpRequests are logged in the console.
   */
  logXMLHttpRequests: 'Log XMLHttpRequests',
  /**
   * @description Tooltip text that appears on the setting when hovering over it in Console view of the Console panel.
   */
  eagerlyEvaluateTextInThePrompt: 'Eagerly evaluate text in the prompt',
  /**
   * @description Label for a checkbox in the Console settings section that enables evaluating expressions as you type
   * in the prompt.
   */
  eagerEvaluation: 'Eager evaluation',
  /**
   * @description Description of a setting that controls whether text typed in the console should be autocompleted from commands executed in the local console history.
   */
  autocompleteFromHistory: 'Autocomplete from history',
  /**
   * @description Description of a setting that controls whether user activation is triggered by evaluation'.
   */
  treatEvaluationAsUserActivation: 'Treat evaluation as user activation',
  /**
   * @description Label for a checkbox in the Console settings section that allows code executed in the Console to
   * trigger user activation.
   */
  evaluateTriggersUserActivation: 'Treat code evaluation as user action',
  /**
   * @description Text in Console view of the Console panel, indicating that a number of console
   * messages have been hidden.
   */
  sHidden: '{n, plural, =1 {# hidden} other {# hidden}}',
  /**
   * @description Alert message for screen readers when the console is cleared.
   */
  consoleCleared: 'Console cleared',
  /**
   * @description Context menu item to filter out console messages originating from a specific script or file.
   * @example {index.js} PH1
   */
  hideMessagesFromS: 'Hide messages from {PH1}',
  /**
   * @description Text to save content as a specific file type.
   */
  saveAs: 'Save as…',
  /**
   * @description A context menu item in the Console view of the Console panel. Copies the message
   * the user right-clicked to the clipboard.
   */
  copyMessage: 'Copy message',
  /**
   * @description Text to copy console log to clipboard.
   */
  copyConsole: 'Copy all messages',
  /**
   * @description A context menu item in the Console view of the Console panel.
   */
  copyVisibleStyledSelection: 'Copy visible styled selection',
  /**
   * @description Text to resend a network request.
   */
  resend: 'Resend',
  /**
   * @description Text to indicate DevTools is writing to a file.
   */
  writingFile: 'Writing file…',
  /**
   * @description Text to indicate the searching is in progress.
   */
  searching: 'Searching…',
  /**
   * @description Placeholder hint text inside the filter input box in the Console view.
   */
  egEventdCdnUrlacom: 'e.g. `/event\\d/ -cdn url:a.com`',
  /**
   * @description Label for the verbose log level option in the filter dropdown in the Console view.
   */
  verbose: 'Verbose',
  /**
   * @description Label for the info log level option in the filter dropdown in the Console view.
   */
  info: 'Info',
  /**
   * @description Label for the warning log level option in the filter dropdown in the Console view.
   */
  warnings: 'Warnings',
  /**
   * @description Label for the error log level option in the filter dropdown in the Console view.
   */
  errors: 'Errors',
  /**
   * @description Tooltip text of the info icon shown next to the filter drop down
   *              in the Console panels main toolbar when the sidebar is active.
   */
  overriddenByFilterSidebar: 'Log levels are controlled by the Console sidebar',
  /**
   * @description Label for the custom log levels option in the filter dropdown in the Console view.
   */
  customLevels: 'Custom levels',
  /**
   * @description Option in the log level filter menu to show only a specific log level.
   * @example {Warnings} PH1
   */
  sOnly: '{PH1} only',
  /**
   * @description Option in the log level filter menu to show all log levels.
   */
  allLevels: 'All levels',
  /**
   * @description Option in the log level filter menu to show default log levels.
   */
  defaultLevels: 'Default levels',
  /**
   * @description Option in the log level filter menu to hide all log levels.
   */
  hideAll: 'Hide all',
  /**
   * @description Title of level menu button in Console view of the Console panel.
   * @example {All levels} PH1
   */
  logLevelS: 'Log level: {PH1}',
  /**
   * @description A context menu item in the Console view of the Console panel.
   */
  default: 'Default',
  /**
   * @description Text summary to indicate total number of messages in console for accessibility/screen readers.
   * @example {5} PH1
   */
  filteredMessagesInConsole: '{PH1} messages in console',
  /**
   * @description Tooltip for the collapse all button in the Console panel toolbar.
   * Clicking this button will collapse all groups and stack traces.
   */
  collapseAll: 'Collapse all',
  /**
   * @description Tooltip for the expand all button in the Console panel toolbar.
   * Clicking this button will expand all groups and stack traces.
   */
  expandAll: 'Expand all',

} as const;
const str_ = i18n.i18n.registerUIStrings('panels/console/ConsoleView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
let consoleViewInstance: ConsoleView|null;

const MIN_HISTORY_LENGTH_FOR_DISABLING_SELF_XSS_WARNING = 5;

const {widget, widgetRef} = UI.Widget;
const {bindToAction, bindToSetting} = UI.UIUtils;
const {ref} = Directives;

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

function renderSettingsPane(input: SettingsPaneInput): LitTemplate {
  // clang-format off
  return html`<div
      class="console-settings-pane"
      ?hidden=${!input.showSettingsPane}
      role="group"
      aria-label=${i18nString(UIStrings.consoleSettings)}>
    <devtools-checkbox
        title=${i18nString(UIStrings.networkMessages)}
        ${bindToSetting(input.networkMessagesSetting)}>
      ${i18nString(UIStrings.networkMessages)}
    </devtools-checkbox>
    <devtools-checkbox
        title=${i18nString(UIStrings.logXMLHttpRequests)}
        ${bindToSetting(input.monitoringXHREnabledSetting)}>
      ${i18nString(UIStrings.logXMLHttpRequests)}
    </devtools-checkbox>
    <devtools-checkbox
        title=${i18nString(UIStrings.doNotClearLogOnPageReload)}
        ${bindToSetting(input.preserveConsoleLogSetting)}>
      ${i18nString(UIStrings.preserveLog)}
    </devtools-checkbox>
    <devtools-checkbox
        title=${i18nString(UIStrings.eagerlyEvaluateTextInThePrompt)}
        ${bindToSetting(input.consoleEagerEvalSetting)}>
      ${i18nString(UIStrings.eagerEvaluation)}
    </devtools-checkbox>
    <devtools-checkbox
        title=${i18nString(UIStrings.onlyShowMessagesFromTheCurrentContext)}
        ${bindToSetting(input.filterByExecutionContextSetting)}>
      ${i18nString(UIStrings.selectedContextOnly)}
    </devtools-checkbox>
    <devtools-checkbox
        title=${i18nString(UIStrings.autocompleteFromHistory)}
        ${bindToSetting(input.consoleHistoryAutocompleteSetting)}>
      ${i18nString(UIStrings.autocompleteFromHistory)}
    </devtools-checkbox>
    <devtools-checkbox
        title=${i18nString(UIStrings.groupSimilarMessagesInConsole)}
        ${bindToSetting(input.groupSimilarSetting)}>
      ${i18nString(UIStrings.groupSimilarMessagesInConsole)}
    </devtools-checkbox>
    <devtools-checkbox
        title=${i18nString(UIStrings.treatEvaluationAsUserActivation)}
        ${bindToSetting(input.userActivationEvalSetting)}>
      ${i18nString(UIStrings.evaluateTriggersUserActivation)}
    </devtools-checkbox>
    <devtools-checkbox
        title=${i18nString(UIStrings.showCorsErrorsInConsole)}
        ${bindToSetting(input.showCorsErrorsSetting)}>
      ${i18nString(UIStrings.showCorsErrorsInConsole)}
    </devtools-checkbox>
    <devtools-checkbox
        title=${i18nString(UIStrings.showFetchAndXhr4xxErrorsInConsole)}
        ${bindToSetting(input.showFetchAndXhr4xxErrorsSetting)}>
      ${i18nString(UIStrings.showFetchAndXhr4xxErrorsInConsole)}
    </devtools-checkbox>
  </div>`;
  // clang-format on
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
export function renderProgress(progressInput: ProgressViewInput|null): LitTemplate {
  // clang-format off
  return progressInput ? html`
    <devtools-progress
        .title=${progressInput.title}
        .worked=${progressInput.worked}
        .totalWork=${progressInput.totalWork}
        @canceled=${progressInput.onCancel}>
    </devtools-progress>` : nothing;
  // clang-format on
}

export interface ToolbarViewInput {
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  allCollapsed: boolean;
  onToggleCollapseAll: () => void;
  contextSelectorToolbarItem: UI.Toolbar.ToolbarItem;
  textFilterUI: UI.Toolbar.ToolbarInput;
  levelMenuButton: UI.Toolbar.ToolbarMenuButton;
  progress: ProgressViewInput|null;
  issueCounterData: IssueCounter.IssueCounter.IssueCounterData;
  issueCounterTitle: string;
  hiddenByFilterCount: number;
  showSettingsPaneSetting: Common.Settings.Setting<boolean>;
  filteredMessagesCount: number;
}

function renderToolbar(input: ToolbarViewInput): LitTemplate {
  // clang-format off
  return html`<div class="console-toolbar-container" role="toolbar">
    <devtools-toolbar class="console-main-toolbar" role="presentation" wrappable jslog=${VisualLogging.toolbar()}>
      <devtools-button
          class="toolbar-button"
          .iconName=${input.isSidebarOpen ? 'left-panel-close' : 'left-panel-open'}
          .variant=${Buttons.Button.Variant.ICON}
          .title=${input.isSidebarOpen ? i18nString(UIStrings.hideConsoleSidebar)
                                       : i18nString(UIStrings.showConsoleSidebar)}
          .accessibleLabel=${input.isSidebarOpen ? i18nString(UIStrings.hideConsoleSidebar)
                                                 : i18nString(UIStrings.showConsoleSidebar)}
          .accessibleExpanded=${input.isSidebarOpen}
          jslog=${VisualLogging.toggleSubpane('console-sidebar').track({click: true})}
          @click=${input.onToggleSidebar}>
      </devtools-button>
      <devtools-button class="toolbar-button" ${bindToAction('console.clear')}></devtools-button>
      <devtools-button
          class="toolbar-button"
          .iconName=${input.allCollapsed ? 'expand' : 'compress'}
          .variant=${Buttons.Button.Variant.ICON}
          .title=${input.allCollapsed ? i18nString(UIStrings.expandAll) : i18nString(UIStrings.collapseAll)}
          .accessibleLabel=${input.allCollapsed ? i18nString(UIStrings.expandAll) : i18nString(UIStrings.collapseAll)}
          .jslogContext=${'console.collapse-all'}
          @click=${input.onToggleCollapseAll}>
      </devtools-button>
      <div class="toolbar-divider"></div>
      ${input.contextSelectorToolbarItem.element}
      <div class="toolbar-divider"></div>
      <devtools-button class="toolbar-button" ${bindToAction('console.create-pin')}></devtools-button>
      <div class="toolbar-divider"></div>
      ${input.textFilterUI.element}
      ${input.levelMenuButton.element}
      <devtools-icon
          name="info"
          class="console-sidebar-levels-info"
          ?hidden=${!input.isSidebarOpen}
          title=${i18nString(UIStrings.overriddenByFilterSidebar)}>
      </devtools-icon>
      <div>
        ${renderProgress(input.progress)}
      </div>
      <div class="toolbar-divider"></div>
      <devtools-issue-counter
          id="console-issues-counter"
          title=${input.issueCounterTitle}
          jslog=${VisualLogging.counter('issues').track({click: true})}
          .data=${input.issueCounterData}>
      </devtools-issue-counter>
      <div class="toolbar-divider"></div>
      <div class="toolbar-text dimmed" ?hidden=${!input.hiddenByFilterCount}>
        ${i18nString(UIStrings.sHidden, {n: input.hiddenByFilterCount})}
      </div>
      <devtools-button
          class="toolbar-button"
          .iconName=${'gear'}
          .toggledIconName=${'gear-filled'}
          .toggleType=${Buttons.Button.ToggleType.PRIMARY}
          .variant=${Buttons.Button.Variant.ICON_TOGGLE}
          .title=${i18nString(UIStrings.consoleSettings)}
          .accessibleLabel=${i18nString(UIStrings.consoleSettings)}
          .accessibleExpanded=${input.showSettingsPaneSetting.get()}
          jslog=${VisualLogging.toggleSubpane('console-settings').track({click: true})}
          ${bindToSetting(input.showSettingsPaneSetting, {jslog: false})}>
      </devtools-button>
    </devtools-toolbar>
    <div
        class="message-count"
        aria-live="polite"
        aria-atomic="false"
        aria-label=${i18nString(UIStrings.filteredMessagesInConsole, {PH1: input.filteredMessagesCount})}>
    </div>
  </div>`;
  // clang-format on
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
  aiCodeCompletionSummary: AiCodeCompletionSummaryState|null;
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

export const DEFAULT_VIEW: View = (input, output, target) => {
  // clang-format off
  render(html`
    <style>${consoleViewStyles}</style>
    <style>@scope to (devtools-widget > *) { ${objectValueStyles} }</style>
    <style>@scope to (devtools-widget > *) { ${CodeHighlighter.codeHighlighterStyles} }</style>
    ${renderToolbar(input)}
    <devtools-split-view direction="column" sidebar-position="first" name="console.sidebar.width"
        sidebar-initial-size="100" show=${input.isSidebarOpen ? 'both' : 'main'}
        @change=${(event: Event) => {
          if (event.target === event.currentTarget && event instanceof CustomEvent) {
            input.onSplitChange(event.detail);
          }
        }}>
      <devtools-widget slot="sidebar"
          @FilterSelected=${input.onSidebarFilterSelected}
          ${widget(ConsoleSidebar)}
          ${widgetRef(ConsoleSidebar, sidebar => {
            output.addSidebarMessage = message => sidebar.onMessageAdded(message);
            output.shouldSidebarShowMessage = message => sidebar.shouldBeVisible(message);
            output.clearSidebar = () => sidebar.clear();
            output.rebuildSidebar = messages => sidebar.rebuild(messages);
          })}>
      </devtools-widget>
      <div slot="main" class="vbox flex-auto console-searchable-view"
          ${widget(UI.SearchableView.SearchableView, {
            searchProvider: input.searchable,
            placeholder: i18nString(UIStrings.findStringInLogs),
            minimalSearchQuerySize: 0,
          })}
          ${widgetRef(UI.SearchableView.SearchableView, sv => {
            output.searchableView = sv;
          })}>
        ${renderSettingsPane(input)}
        <devtools-widget
            class="console-view-pinpane"
            ${widget(ConsolePinPane, {focusOut: input.onPinFocusOut})}
            ${widgetRef(ConsolePinPane, pinPane => {
              output.addPin = (expression, userGesture) => pinPane.addPin(expression, userGesture);
            })}>
        </devtools-widget>
        ${input.messagesElement}
      </div>
    </devtools-split-view>
    ${input.aiCodeCompletionSummary ? html`
      <div class="ai-code-completion-summary-toolbar-container">
        ${widget(AiCodeCompletionSummaryToolbar.AiCodeCompletionSummaryToolbar, {
          citationsTooltipId: 'console-ai-code-completion-citations-tooltip',
          disclaimerTooltipId: 'console-ai-code-completion-disclaimer-tooltip',
          spinnerTooltipId: 'console-ai-code-completion-spinner-tooltip',
          disclaimerTextVariant: 'console',
          loading: input.aiCodeCompletionSummary.loading,
          citations: input.aiCodeCompletionSummary.citations,
        })}
      </div>` : nothing}`, target, {container: {classes: ['console-view']}});
  // clang-format on
};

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

export type ViewportFooterView = (input: ViewportFooterInput, output: ViewportFooterOutput, target: HTMLElement) =>
    void;

export const VIEWPORT_FOOTER_VIEW: ViewportFooterView =
    (input: ViewportFooterInput, output: ViewportFooterOutput, target: HTMLElement): void => {
      // clang-format off
      render(html`
        <div id="console-prompt" class="source-code" ${ref(el => {
          output.scrollPromptIntoView = el instanceof HTMLElement ? () => el.scrollIntoView(true) : undefined;
          output.isTargetInPrompt = el instanceof HTMLElement ? n => n.isSelfOrDescendant(el) : undefined;
        })}>
          <devtools-widget
              @keydown=${{
                handleEvent: (event: KeyboardEvent) => {
                  if (event.key === 'PageUp') {
                    input.onPromptPageUp();
                    return;
                  }
                  const shortcut = UI.KeyboardShortcut.KeyboardShortcut.makeKeyFromEvent(event);
                  if (input.onPromptShortcut(shortcut)) {
                    void VisualLogging.logKeyDown(event.currentTarget, event, 'clear-prompt');
                    event.preventDefault();
                  }
                },
                capture: true,
              }}
              @focusin=${input.onPromptFocusIn}
              @text-changed=${input.onPromptTextChanged}
              ${widget(ConsolePrompt, {
                aiCodeCompletionConfig: input.aiCodeCompletionConfig,
                addCompletionsFromHistoryEnabled: input.addCompletionsFromHistory,
              })}
              ${widgetRef(ConsolePrompt, prompt => {
                output.focusPrompt = () => prompt.focus();
                output.hasPromptFocus = () => prompt.hasFocus();
                output.insertPromptText = text => prompt.insertText(text);
                output.clearPrompt = () => prompt.clear();
                output.clearPromptAutocomplete = () => prompt.clearAutocomplete();
                output.clearPromptHistory = () => prompt.history().clear();
                output.pushPromptHistoryItem = item => prompt.history().pushHistoryItem(item);
                output.getPromptHistoryLength = () => prompt.history().length();
                output.clearAiCodeCompletionCache = () => prompt.clearAiCodeCompletionCache();
                output.moveCaretToEndOfPrompt = () => prompt.moveCaretToEndOfPrompt();
                output.showSelfXssWarning = () => prompt.showSelfXssWarning();
                output.getBelowEditorHeight = () => prompt.belowEditorHeight();
              })}>
          </devtools-widget>
        </div>
        <div class="console-view-fix-select-all" aria-hidden="true">.</div>`, target);
      // clang-format on
    };

export class ConsoleView extends UI.Widget.VBox implements
    UI.SearchableView.Searchable, ConsoleViewportProvider,
    SDK.TargetManager.SDKModelObserver<SDK.ConsoleModel.ConsoleModel> {
  readonly #view: View;
  readonly #viewportFooterView: ViewportFooterView;
  readonly #viewOutput: ViewOutput = {};
  readonly #footerOutput: ViewportFooterOutput = {};
  readonly #onPinFocusOut = (): void => this.focusPrompt();
  #hasRenderedOnce = false;
  readonly #sidebarSplitSetting: Common.Settings.Setting<{
    vertical?: UI.SplitWidget.SettingForOrientation,
    horizontal?: UI.SplitWidget.SettingForOrientation,
  }>;
  private isSidebarOpen = false;
  private filter: ConsoleViewFilter;
  private visibleViewMessages: ConsoleViewMessage[];
  private hiddenByFilterCount: number;
  private shouldBeHiddenCache: Set<ConsoleViewMessage>;
  private lastShownHiddenByFilterCount!: number;
  private currentMatchRangeIndex!: number;
  private searchRegex!: RegExp|null;
  private groupableMessages: Map<string, ConsoleViewMessage[]>;
  private readonly groupableMessageTitle: Map<string, ConsoleViewMessage>;
  private readonly shortcuts: Map<number, () => void>;
  private regexMatchRanges: RegexMatchRange[];
  private readonly consoleContextSelector: ConsoleContextSelector;
  private readonly showSettingsPaneSetting: Common.Settings.Setting<boolean>;
  private readonly groupSimilarSetting: Common.Settings.Setting<boolean>;
  private readonly showCorsErrorsSetting: Common.Settings.Setting<boolean>;
  readonly #showFetchAndXhr4xxErrorsSetting: Common.Settings.Setting<boolean>;
  private readonly timestampsSetting: Common.Settings.Setting<boolean>;
  private readonly consoleHistoryAutocompleteSetting: Common.Settings.Setting<boolean>;
  readonly #monitoringXHREnabledSetting: Common.Settings.Setting<boolean>;
  readonly #consoleEagerEvalSetting: Common.Settings.Setting<boolean>;
  readonly #preserveConsoleLogSetting: Common.Settings.Setting<boolean>;
  readonly #userActivationEvalSetting: Common.Settings.Setting<boolean>;
  private selfXssWarningDisabledSetting: Common.Settings.Setting<boolean>;
  private viewport: ConsoleViewport;
  private messagesElement: HTMLElement;
  private viewportThrottler: Common.Throttler.Throttler;
  private pendingBatchResize: boolean;
  private readonly onMessageResizedBound:
      (e: Common.EventTarget.EventTargetEvent<HTMLElement|UI.TreeOutline.TreeElement>) => void;
  private readonly linkifier: Components.Linkifier.Linkifier;
  private consoleMessages: ConsoleViewMessage[];
  private consoleGroupStarts: ConsoleGroupViewMessage[];
  private immediatelyFilterMessagesForTest?: boolean;
  private maybeDirtyWhileMuted?: boolean;
  private scheduledRefreshPromiseForTest?: Promise<void>;
  #scheduledIssueToolbarUpdatePromiseForTest?: Promise<void>;
  private needsFullUpdate?: boolean;
  private buildHiddenCacheTimeout?: number;
  private searchShouldJumpBackwards?: boolean;
  private searchProgressIndicator?: Common.Progress.Progress;
  #progress: Common.Progress.Progress|null = null;
  #searchTimeoutId?: number;
  private muteViewportUpdates?: boolean;
  private waitForScrollTimeout?: number;
  #issueCounterData: IssueCounter.IssueCounter.IssueCounterData;
  #issueCounterTitle = '';
  private pendingSidebarMessages: ConsoleViewMessage[] = [];
  #sidebarNeedsRebuild = false;
  #pendingPromptHistoryItems: string[] = [];
  #pendingClearHistory = false;
  #pendingPromptText: string|null = null;
  #pendingPins: Array<{expression: string, userGesture?: boolean}> = [];
  private userHasOpenedSidebarAtLeastOnce = false;
  private issueToolbarThrottle: Common.Throttler.Throttler;
  private requestResolver = new Logs.RequestResolver.RequestResolver(Logs.NetworkLog.NetworkLog.instance());
  private issueResolver =
      new IssuesManager.IssueResolver.IssueResolver(IssuesManager.IssuesManager.IssuesManager.instance());
  #isDetached = false;
  #disposed = false;
  #needsRefilterOnShow = false;
  readonly #refilterMessages: () => Promise<void>;
  #onIssuesCountUpdateBound = this.#onIssuesCountUpdate.bind(this);
  #onUpdateMessageListSettingChanged = (): void => this.updateMessageList();
  #onShowFetchAndXhr4xxErrorsChanged = (): void => {
    if (this.isSidebarOpen && this.#viewOutput.rebuildSidebar) {
      this.pendingSidebarMessages = [];
      this.#sidebarNeedsRebuild = false;
      this.#viewOutput.rebuildSidebar(this.consoleMessages);
    } else {
      this.#sidebarNeedsRebuild = true;
      this.pendingSidebarMessages = [];
    }
    this.onFilterChanged();
  };
  #onShowSettingsPaneChanged = (): void => this.requestUpdate();
  #onSinkMessageAdded = ({data: message}: Common.EventTarget.EventTargetEvent<Common.Console.Message>): void => {
    this.addSinkMessage(message);
  };
  #allCollapsed = false;
  aiCodeCompletionConfig?: TextEditor.AiCodeCompletionProvider.AiCodeCompletionConfig;
  #hasAiCodeCompletionSummaryToolbar = false;
  #aiCodeCompletionLoading = false;
  #aiCodeCompletionCitations = new Set<string>();

  constructor(element?: HTMLElement, viewportThrottlerTimeout = 50, view: View = DEFAULT_VIEW,
              viewportFooterView: ViewportFooterView = VIEWPORT_FOOTER_VIEW) {
    super(element);
    this.#view = view;
    this.#viewportFooterView = viewportFooterView;
    this.setMinimumSize(0, 35);

    this.filter = new ConsoleViewFilter(this.onFilterChanged.bind(this));
    this.#sidebarSplitSetting = Common.Settings.Settings.instance().createSetting<{
      vertical?: UI.SplitWidget.SettingForOrientation,
      horizontal?: UI.SplitWidget.SettingForOrientation,
    }>('console.sidebar.width', {});
    const sidebarSetting = this.#sidebarSplitSetting.get();
    this.isSidebarOpen =
        (sidebarSetting.vertical?.showMode ?? sidebarSetting.horizontal?.showMode) === UI.SplitWidget.ShowMode.BOTH;
    this.filter.setLevelMenuOverridden(this.isSidebarOpen);

    this.visibleViewMessages = [];
    this.hiddenByFilterCount = 0;
    this.shouldBeHiddenCache = new Set();

    this.groupableMessages = new Map();
    this.groupableMessageTitle = new Map();
    this.shortcuts = new Map();

    this.regexMatchRanges = [];

    this.consoleContextSelector = new ConsoleContextSelector();

    this.showSettingsPaneSetting =
        Common.Settings.Settings.instance().createSetting('console-show-settings-toolbar', false);
    this.groupSimilarSetting =
        Common.Settings.Settings.instance().resolve(Settings.ConsoleSettings.consoleGroupSimilarSettingDescriptor);
    this.groupSimilarSetting.addChangeListener(this.#onUpdateMessageListSettingChanged);

    this.showCorsErrorsSetting =
        Common.Settings.Settings.instance().resolve(Settings.ConsoleSettings.consoleShowsCorsErrorsSettingDescriptor);
    this.showCorsErrorsSetting.addChangeListener(this.#onUpdateMessageListSettingChanged);

    this.#showFetchAndXhr4xxErrorsSetting =
        Common.Settings.Settings.instance().resolve(SDK.SDKSettings.consoleShowsFetchAndXhr4xxErrorsSettingDescriptor);
    this.#showFetchAndXhr4xxErrorsSetting.addChangeListener(this.#onShowFetchAndXhr4xxErrorsChanged);

    this.#issueCounterData = {
      clickHandler: () => {
        Host.userMetrics.issuesPanelOpenedFrom(Host.UserMetrics.IssueOpener.STATUS_BAR_ISSUES_COUNTER);
        void UI.ViewManager.ViewManager.instance().showView('issues-pane');
      },
      issuesManager: IssuesManager.IssuesManager.IssuesManager.instance(),
      accessibleName: i18nString(UIStrings.issueToolbarTooltipGeneral),
      displayMode: IssueCounter.IssueCounter.DisplayMode.OMIT_EMPTY,
    };

    this.#monitoringXHREnabledSetting =
        Common.Settings.Settings.instance().resolve(SDK.SDKSettings.monitoringXHREnabledSettingDescriptor);
    this.timestampsSetting =
        Common.Settings.Settings.instance().resolve(Settings.ConsoleSettings.consoleTimestampsEnabledSettingDescriptor);
    this.consoleHistoryAutocompleteSetting = Common.Settings.Settings.instance().resolve(
        Settings.ConsoleSettings.consoleHistoryAutocompleteSettingDescriptor);
    this.selfXssWarningDisabledSetting = Common.Settings.Settings.instance().createSetting(
        'disable-self-xss-warning', false, Common.Settings.SettingStorageType.SYNCED);

    this.#consoleEagerEvalSetting =
        Common.Settings.Settings.instance().resolve(Settings.ConsoleSettings.consoleEagerEvalSettingDescriptor);
    this.#preserveConsoleLogSetting =
        Common.Settings.Settings.instance().resolve(SDK.SDKSettings.preserveConsoleLogSettingDescriptor);
    this.#userActivationEvalSetting =
        Common.Settings.Settings.instance().resolve(SDK.SDKSettings.consoleUserActivationEvalSettingDescriptor);
    this.showSettingsPaneSetting.addChangeListener(this.#onShowSettingsPaneChanged);

    this.viewport = new ConsoleViewport(this);
    this.viewport.setStickToBottom(true);
    this.viewport.contentElement().classList.add('console-group', 'console-group-messages');
    this.messagesElement = this.viewport.element;
    this.messagesElement.id = 'console-messages';
    this.messagesElement.classList.add('monospace');
    this.messagesElement.addEventListener('click', this.messagesClicked.bind(this), false);
    ['paste', 'clipboard-paste', 'drop'].forEach(type => {
      this.messagesElement.addEventListener(type, this.messagesPasted.bind(this), true);
    });

    this.viewportThrottler = new Common.Throttler.Throttler(viewportThrottlerTimeout);
    this.pendingBatchResize = false;
    this.onMessageResizedBound = (e: Common.EventTarget.EventTargetEvent<HTMLElement|UI.TreeOutline.TreeElement>) => {
      void this.onMessageResized(e);
    };

    this.registerShortcuts();

    this.messagesElement.addEventListener('contextmenu', this.handleContextMenuEvent.bind(this), false);

    // Filters need to be re-applied to a console message when the message's live location changes.
    // All relevant live locations are created by the same linkifier, so it is enough to subscribe to
    // the linkifiers live location change event.
    const throttler = new Common.Throttler.Throttler(100);
    this.#refilterMessages = (): Promise<void> => throttler.schedule(async () => {
      if (this.#disposed) {
        return;
      }
      if (this.#isDetached) {
        this.#needsRefilterOnShow = true;
        return;
      }
      this.onFilterChanged();
    });
    this.linkifier = new Components.Linkifier.Linkifier(UI.UIUtils.MaxLengthForDisplayedURLsInConsole);
    this.linkifier.addEventListener(Components.Linkifier.Events.LIVE_LOCATION_UPDATED, this.#refilterMessages);

    this.consoleMessages = [];
    this.consoleGroupStarts = [];

    this.aiCodeCompletionConfig = AiCodeCompletion.AiCodeCompletion.AiCodeCompletion.isAiCodeCompletionAvailable() ?
        {
          completionContext: {
            getPrefix: this.getConsoleMessageHistory.bind(this),
            additionalFiles: [{
              path: 'devtools-console-context.js',
              content: AiCodeCompletion.AiCodeCompletion.consoleAdditionalContextFileContent,
              included_reason: Host.AidaClient.Reason.RELATED_FILE,
            }],
            stopSequences: ['\n\n'],
          },
          generationContext: {
            additionalPreambleContext: AiCodeGeneration.AiCodeGeneration.additionalContextForConsole,
          },
          onFeatureEnabled: () => {
            this.setupAiCodeCompletion();
          },
          onFeatureDisabled: () => {
            this.cleanupAiCodeCompletion();
          },
          onSuggestionAccepted: this.#onAiCodeCompletionSuggestionAccepted.bind(this),
          onRequestTriggered: this.#onAiCodeCompletionRequestTriggered.bind(this),
          onResponseReceived: this.#onAiCodeCompletionResponseReceived.bind(this),
          disclaimerTooltipId: 'console-ai-code-generation-disclaimer-tooltip',
          disclaimerTextVariant: 'console',
        } :
        undefined;

    this.messagesElement.addEventListener('keydown', this.messagesKeyDown.bind(this), false);

    this.consoleHistoryAutocompleteSetting.addChangeListener(this.consoleHistoryAutocompleteChanged, this);

    this.updateFilterStatus();
    this.timestampsSetting.addChangeListener(this.consoleTimestampsSettingChanged, this);

    this.registerWithMessageSink();
    this.requestUpdate();

    UI.Context.Context.instance().addFlavorChangeListener(SDK.RuntimeModel.ExecutionContext,
                                                          this.executionContextChanged, this);

    this.messagesElement.addEventListener(
        'mousedown', (event: Event) => this.updateStickToBottomOnPointerDown((event as MouseEvent).button === 2),
        false);
    this.messagesElement.addEventListener('mouseup', this.updateStickToBottomOnPointerUp.bind(this), false);
    this.messagesElement.addEventListener('mouseleave', this.updateStickToBottomOnPointerUp.bind(this), false);
    this.messagesElement.addEventListener('wheel', this.updateStickToBottomOnWheel.bind(this), false);
    this.messagesElement.addEventListener('touchstart', this.updateStickToBottomOnPointerDown.bind(this, false), false);
    this.messagesElement.addEventListener('touchend', this.updateStickToBottomOnPointerUp.bind(this), false);
    this.messagesElement.addEventListener('touchcancel', this.updateStickToBottomOnPointerUp.bind(this), false);

    SDK.TargetManager.TargetManager.instance().addModelListener(SDK.ConsoleModel.ConsoleModel,
                                                                SDK.ConsoleModel.Events.ConsoleCleared,
                                                                this.consoleCleared, this, {scoped: true});
    SDK.TargetManager.TargetManager.instance().addModelListener(SDK.ConsoleModel.ConsoleModel,
                                                                SDK.ConsoleModel.Events.MessageAdded,
                                                                this.onConsoleMessageAdded, this, {scoped: true});
    SDK.TargetManager.TargetManager.instance().addModelListener(SDK.ConsoleModel.ConsoleModel,
                                                                SDK.ConsoleModel.Events.MessageUpdated,
                                                                this.onConsoleMessageUpdated, this, {scoped: true});
    SDK.TargetManager.TargetManager.instance().addModelListener(SDK.ConsoleModel.ConsoleModel,
                                                                SDK.ConsoleModel.Events.CommandEvaluated,
                                                                this.commandEvaluated, this, {scoped: true});
    SDK.TargetManager.TargetManager.instance().observeModels(SDK.ConsoleModel.ConsoleModel, this, {scoped: true});

    const issuesManager = IssuesManager.IssuesManager.IssuesManager.instance();
    this.issueToolbarThrottle = new Common.Throttler.Throttler(100);
    issuesManager.addEventListener(IssuesManager.IssuesManager.Events.ISSUES_COUNT_UPDATED,
                                   this.#onIssuesCountUpdateBound);
  }

  #createProgressViewInput(): ProgressViewInput|null {
    const progress = this.#progress;
    if (!progress) {
      return null;
    }
    return {
      title: progress.title ?? '',
      worked: progress.worked,
      totalWork: progress.totalWork,
      onCancel: () => {
        progress.canceled = true;
      },
    };
  }

  override performUpdate(): void {
    if (this.#disposed || this.#isDetached) {
      return;
    }
    this.#view({
      isSidebarOpen: this.isSidebarOpen,
      onToggleSidebar: this.#onToggleSidebar,
      onSplitChange: this.#onSplitChange,
      onSidebarFilterSelected: () => this.onFilterChanged(),
      onPinFocusOut: this.#onPinFocusOut,
      allCollapsed: this.#allCollapsed,
      onToggleCollapseAll: () => this.#toggleCollapseAll(),
      contextSelectorToolbarItem: this.consoleContextSelector.toolbarItem(),
      textFilterUI: this.filter.textFilterUI,
      levelMenuButton: this.filter.levelMenuButton,
      progress: this.#createProgressViewInput(),
      issueCounterData: this.#issueCounterData,
      issueCounterTitle: this.#issueCounterTitle,
      hiddenByFilterCount: this.hiddenByFilterCount,
      showSettingsPaneSetting: this.showSettingsPaneSetting,
      showSettingsPane: this.showSettingsPaneSetting.get(),
      networkMessagesSetting: this.filter.networkMessagesSetting,
      monitoringXHREnabledSetting: this.#monitoringXHREnabledSetting,
      preserveConsoleLogSetting: this.#preserveConsoleLogSetting,
      consoleEagerEvalSetting: this.#consoleEagerEvalSetting,
      filterByExecutionContextSetting: this.filter.filterByExecutionContextSetting,
      consoleHistoryAutocompleteSetting: this.consoleHistoryAutocompleteSetting,
      groupSimilarSetting: this.groupSimilarSetting,
      userActivationEvalSetting: this.#userActivationEvalSetting,
      showCorsErrorsSetting: this.showCorsErrorsSetting,
      showFetchAndXhr4xxErrorsSetting: this.#showFetchAndXhr4xxErrorsSetting,
      filteredMessagesCount: this.visibleViewMessages.length,
      searchable: this,
      messagesElement: this.messagesElement,
      aiCodeCompletionSummary: this.#hasAiCodeCompletionSummaryToolbar ?
          {loading: this.#aiCodeCompletionLoading, citations: this.#aiCodeCompletionCitations} :
          null,
    },
               this.#viewOutput, this.contentElement);
    if (this.#pendingPins.length > 0 && this.#viewOutput.addPin) {
      for (const {expression, userGesture} of this.#pendingPins) {
        this.#viewOutput.addPin(expression, userGesture);
      }
      this.#pendingPins = [];
    }
    this.#renderViewportFooter();
    this.#hasRenderedOnce = true;
    const hadPendingSidebarUpdates = this.pendingSidebarMessages.length > 0 || this.#sidebarNeedsRebuild;
    this.#flushPendingSidebarMessages();
    if (hadPendingSidebarUpdates && this.pendingSidebarMessages.length === 0 && !this.#sidebarNeedsRebuild) {
      queueMicrotask(() => {
        if (!this.#isDetached) {
          this.onFilterChanged();
        }
      });
    }
  }

  #renderViewportFooter(): void {
    this.#viewportFooterView({
      aiCodeCompletionConfig: this.aiCodeCompletionConfig,
      addCompletionsFromHistory: this.consoleHistoryAutocompleteSetting.get(),
      onPromptPageUp: () => this.updateStickToBottomOnWheel(),
      onPromptShortcut: shortcut => {
        const handler = this.shortcuts.get(shortcut);
        if (!handler) {
          return false;
        }
        handler();
        return true;
      },
      onPromptFocusIn: () => {
        if (this.isScrolledToBottom()) {
          this.viewport.setStickToBottom(true);
        }
      },
      onPromptTextChanged: () => this.promptTextChanged(),
    },
                             this.#footerOutput, this.viewport.footerElement());
    if (this.#pendingClearHistory && this.#footerOutput.clearPromptHistory) {
      this.#pendingClearHistory = false;
      this.#footerOutput.clearPromptHistory();
      this.#footerOutput.clearAiCodeCompletionCache?.();
    }
    if (this.#pendingPromptHistoryItems.length > 0 && this.#footerOutput.pushPromptHistoryItem) {
      for (const item of this.#pendingPromptHistoryItems) {
        this.#footerOutput.pushPromptHistoryItem(item);
      }
      this.#pendingPromptHistoryItems = [];
      if ((this.#footerOutput.getPromptHistoryLength?.() ?? 0) >= MIN_HISTORY_LENGTH_FOR_DISABLING_SELF_XSS_WARNING &&
          !this.selfXssWarningDisabledSetting.get()) {
        this.selfXssWarningDisabledSetting.set(true);
      }
    }
    if (this.#pendingPromptText !== null && this.#footerOutput.insertPromptText) {
      const text = this.#pendingPromptText;
      this.#pendingPromptText = null;
      this.#footerOutput.insertPromptText(text);
      this.focusPrompt();
    }
  }

  readonly #onToggleSidebar = (): void => {
    this.#setSidebarOpen(!this.isSidebarOpen);
    UI.ARIAUtils.LiveAnnouncer.alert(this.isSidebarOpen ? i18nString(UIStrings.consoleSidebarShown) :
                                                          i18nString(UIStrings.consoleSidebarHidden));
  };

  readonly #onSplitChange = (showMode: UI.SplitWidget.ShowMode): void => {
    if (this.#isDetached) {
      return;
    }
    this.#setSidebarOpen(showMode === UI.SplitWidget.ShowMode.BOTH);
  };

  #setSidebarOpen(isSidebarOpen: boolean): void {
    if (this.isSidebarOpen === isSidebarOpen) {
      return;
    }
    this.isSidebarOpen = isSidebarOpen;
    const state = this.#sidebarSplitSetting.get();
    const vertical: UI.SplitWidget.SettingForOrientation = {
      size: state.vertical?.size ?? 0,
      showMode: isSidebarOpen ? UI.SplitWidget.ShowMode.BOTH : UI.SplitWidget.ShowMode.ONLY_MAIN,
    };
    this.#sidebarSplitSetting.set({...state, vertical});
    if (isSidebarOpen) {
      if (!this.userHasOpenedSidebarAtLeastOnce) {
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.ConsoleSidebarOpened);
        this.userHasOpenedSidebarAtLeastOnce = true;
      }
      this.#flushPendingSidebarMessages();
    }
    this.filter.setLevelMenuOverridden(isSidebarOpen);
    this.onFilterChanged();
    this.requestUpdate();
  }

  #flushPendingSidebarMessages(): void {
    if (!this.isSidebarOpen || !this.#viewOutput.addSidebarMessage) {
      return;
    }
    if (this.#sidebarNeedsRebuild && this.#viewOutput.rebuildSidebar) {
      this.#sidebarNeedsRebuild = false;
      this.pendingSidebarMessages = [];
      this.#viewOutput.rebuildSidebar(this.consoleMessages);
      return;
    }
    if (this.pendingSidebarMessages.length === 0) {
      return;
    }
    for (const message of this.pendingSidebarMessages) {
      this.#viewOutput.addSidebarMessage(message);
    }
    this.pendingSidebarMessages = [];
  }

  static clearConsoleViewInstanceForTest(): void {
    consoleViewInstance = null;
  }

  static instance(opts?: {forceNew: boolean, viewportThrottlerTimeout?: number}): ConsoleView {
    if (!consoleViewInstance || opts?.forceNew) {
      consoleViewInstance = new ConsoleView(undefined, opts?.viewportThrottlerTimeout ?? 50);
    }
    return consoleViewInstance;
  }

  addPin(expression: string, userGesture?: boolean): void {
    if (this.#viewOutput.addPin) {
      this.#viewOutput.addPin(expression, userGesture);
    } else {
      this.#pendingPins.push({expression, userGesture});
      this.requestUpdate();
    }
  }

  createAiCodeCompletionSummaryToolbar(): void {
    if (this.#hasAiCodeCompletionSummaryToolbar) {
      return;
    }
    this.#hasAiCodeCompletionSummaryToolbar = true;
    this.#aiCodeCompletionLoading = false;
    this.#aiCodeCompletionCitations = new Set();
    this.requestUpdate();
  }

  #onAiCodeCompletionSuggestionAccepted(citations: Host.AidaClient.Citation[]): void {
    if (!this.#hasAiCodeCompletionSummaryToolbar || citations.length === 0) {
      return;
    }
    const citationsUri = citations.map(citation => citation.uri).filter((uri): uri is string => Boolean(uri));
    if (citationsUri.length === 0) {
      return;
    }
    this.#aiCodeCompletionCitations = new Set([...this.#aiCodeCompletionCitations, ...citationsUri]);
    this.requestUpdate();
  }

  #onAiCodeCompletionRequestTriggered(): void {
    if (!this.#hasAiCodeCompletionSummaryToolbar) {
      return;
    }
    this.#aiCodeCompletionLoading = true;
    this.requestUpdate();
  }

  #onAiCodeCompletionResponseReceived(): void {
    if (!this.#hasAiCodeCompletionSummaryToolbar) {
      return;
    }
    this.#aiCodeCompletionLoading = false;
    this.requestUpdate();
  }

  clearConsole(): void {
    SDK.ConsoleModel.ConsoleModel.requestClearMessages(SDK.TargetManager.TargetManager.instance());
    this.#footerOutput.clearAiCodeCompletionCache?.();
  }

  collapseAll(): void {
    for (const message of this.consoleMessages) {
      if (message instanceof ConsoleGroupViewMessage) {
        message.setCollapsedSilent(true);
      }
      message.setTraceExpanded(false);
    }
    this.updateMessageList();
  }

  expandAll(): void {
    for (const message of this.consoleMessages) {
      if (message instanceof ConsoleGroupViewMessage) {
        message.setCollapsedSilent(false);
      }
      message.setTraceExpanded(true);
    }
    this.updateMessageList();
  }

  #toggleCollapseAll(): void {
    if (this.#allCollapsed) {
      this.expandAll();
    } else {
      this.collapseAll();
    }
    this.#allCollapsed = !this.#allCollapsed;
    this.#updateCollapseAllButton();
    this.requestUpdate();
  }

  #updateCollapseAllButton(): void {
    let hasExpandedMessages = false;
    let hasCollapsedMessages = false;
    for (const message of this.visibleViewMessages) {
      if (message instanceof ConsoleGroupViewMessage) {
        hasExpandedMessages = hasExpandedMessages || !message.collapsed();
        hasCollapsedMessages = hasCollapsedMessages || message.collapsed();
      }
      if (message.isExpandableTrace()) {
        hasExpandedMessages = hasExpandedMessages || message.isTraceExpanded();
        hasCollapsedMessages = hasCollapsedMessages || !message.isTraceExpanded();
      }
      if (hasExpandedMessages && hasCollapsedMessages) {
        break;
      }
    }
    this.#allCollapsed = !hasExpandedMessages && hasCollapsedMessages;
  }

  #onIssuesCountUpdate(): void {
    this.#scheduledIssueToolbarUpdatePromiseForTest =
        this.issueToolbarThrottle.schedule(async () => this.updateIssuesToolbarItem());
    this.issuesCountUpdatedForTest();
  }

  getScheduledIssueToolbarUpdatePromiseForTest(): Promise<void>|undefined {
    return this.#scheduledIssueToolbarUpdatePromiseForTest;
  }

  issuesCountUpdatedForTest(): void {
  }

  modelAdded(model: SDK.ConsoleModel.ConsoleModel): void {
    model.messages().forEach(this.addConsoleMessage, this);
  }

  modelRemoved(model: SDK.ConsoleModel.ConsoleModel): void {
    if (!Common.Settings.Settings.instance().resolve(SDK.SDKSettings.preserveConsoleLogSettingDescriptor).get() &&
        model.target().outermostTarget() === model.target()) {
      this.consoleCleared();
    }
  }

  private onFilterChanged(): void {
    if (this.#disposed) {
      return;
    }
    this.filter.currentFilter.levelsMask =
        this.isSidebarOpen ? ConsoleFilter.allLevelsFilterValue() : this.filter.messageLevelFiltersSetting.get();
    this.cancelBuildHiddenCache();
    if (this.#isDetached) {
      this.#needsRefilterOnShow = true;
      return;
    }
    if (this.immediatelyFilterMessagesForTest) {
      for (const viewMessage of this.consoleMessages) {
        this.computeShouldMessageBeVisible(viewMessage);
      }
      this.updateMessageList();
      return;
    }
    this.buildHiddenCache(0, this.consoleMessages.slice());
  }

  protected setImmediatelyFilterMessagesForTest(): void {
    this.immediatelyFilterMessagesForTest = true;
  }

  // Accessed in web_tests and browser_tests (Tests.js), including before ConsoleView is shown.
  get prompt(): ConsolePrompt {
    const queryPrompt = (): ConsolePrompt|undefined =>
        this.viewport.footerElement()
            .querySelector<UI.Widget.WidgetElement<ConsolePrompt>>('#console-prompt > devtools-widget')
            ?.getWidget();
    let mounted = queryPrompt();
    if (!mounted) {
      this.#renderViewportFooter();
      mounted = queryPrompt();
    }
    if (!mounted) {
      throw new Error('ConsolePrompt widget is not mounted');
    }
    return mounted;
  }

  searchableView(): UI.SearchableView.SearchableView|null {
    return this.#viewOutput.searchableView ?? null;
  }

  clearHistory(): void {
    this.#pendingPromptHistoryItems = [];
    if (this.#footerOutput.clearPromptHistory) {
      this.#footerOutput.clearPromptHistory();
      this.#footerOutput.clearAiCodeCompletionCache?.();
    } else {
      this.#pendingClearHistory = true;
      this.requestUpdate();
    }
  }

  private consoleHistoryAutocompleteChanged(): void {
    this.requestUpdate();
  }

  itemCount(): number {
    return this.visibleViewMessages.length;
  }

  itemElement(index: number): ConsoleViewportElement|null {
    return this.visibleViewMessages[index];
  }

  fastHeight(index: number): number {
    return this.visibleViewMessages[index].fastHeight();
  }

  minimumRowHeight(): number {
    return 16;
  }

  private registerWithMessageSink(): void {
    Common.Console.Console.instance().messages().forEach(this.addSinkMessage, this);
    Common.Console.Console.instance().addEventListener(Common.Console.Events.MESSAGE_ADDED, this.#onSinkMessageAdded);
  }

  private addSinkMessage(message: Common.Console.Message): void {
    let level: Protocol.Log.LogEntryLevel = Protocol.Log.LogEntryLevel.Verbose;
    switch (message.level) {
      case Common.Console.MessageLevel.INFO:
        level = Protocol.Log.LogEntryLevel.Info;
        break;
      case Common.Console.MessageLevel.ERROR:
        level = Protocol.Log.LogEntryLevel.Error;
        break;
      case Common.Console.MessageLevel.WARNING:
        level = Protocol.Log.LogEntryLevel.Warning;
        break;
    }

    const source = message.source || Protocol.Log.LogEntrySource.Other;
    const consoleMessage = new SDK.ConsoleModel.ConsoleMessage(
        null, source, level, message.text,
        {type: SDK.ConsoleModel.FrontendMessageType.System, timestamp: message.timestamp});
    this.addConsoleMessage(consoleMessage);
  }

  private consoleTimestampsSettingChanged(): void {
    this.consoleMessages.forEach(viewMessage => viewMessage.updateTimestamp());
    this.groupableMessageTitle.forEach(viewMessage => viewMessage.updateTimestamp());
    this.updateMessageList();
  }

  private executionContextChanged(): void {
    this.#footerOutput.clearPromptAutocomplete?.();
  }

  override willHide(): void {
    super.willHide();
    this.hidePromptSuggestBox();
  }

  dispose(): void {
    this.#disposed = true;
    this.#needsRefilterOnShow = false;
    this.cancelBuildHiddenCache();
    this.linkifier.removeEventListener(Components.Linkifier.Events.LIVE_LOCATION_UPDATED, this.#refilterMessages);
    this.linkifier.dispose();
    this.filter.dispose();
    this.consoleContextSelector.dispose();
    this.groupSimilarSetting.removeChangeListener(this.#onUpdateMessageListSettingChanged);
    this.showCorsErrorsSetting.removeChangeListener(this.#onUpdateMessageListSettingChanged);
    this.#showFetchAndXhr4xxErrorsSetting.removeChangeListener(this.#onShowFetchAndXhr4xxErrorsChanged);
    this.showSettingsPaneSetting.removeChangeListener(this.#onShowSettingsPaneChanged);
    this.consoleHistoryAutocompleteSetting.removeChangeListener(this.consoleHistoryAutocompleteChanged, this);
    this.timestampsSetting.removeChangeListener(this.consoleTimestampsSettingChanged, this);
    Common.Console.Console.instance().removeEventListener(Common.Console.Events.MESSAGE_ADDED,
                                                          this.#onSinkMessageAdded);
    UI.Context.Context.instance().removeFlavorChangeListener(SDK.RuntimeModel.ExecutionContext,
                                                             this.executionContextChanged, this);
    SDK.TargetManager.TargetManager.instance().removeModelListener(
        SDK.ConsoleModel.ConsoleModel, SDK.ConsoleModel.Events.ConsoleCleared, this.consoleCleared, this);
    SDK.TargetManager.TargetManager.instance().removeModelListener(
        SDK.ConsoleModel.ConsoleModel, SDK.ConsoleModel.Events.MessageAdded, this.onConsoleMessageAdded, this);
    SDK.TargetManager.TargetManager.instance().removeModelListener(
        SDK.ConsoleModel.ConsoleModel, SDK.ConsoleModel.Events.MessageUpdated, this.onConsoleMessageUpdated, this);
    SDK.TargetManager.TargetManager.instance().removeModelListener(
        SDK.ConsoleModel.ConsoleModel, SDK.ConsoleModel.Events.CommandEvaluated, this.commandEvaluated, this);
    SDK.TargetManager.TargetManager.instance().unobserveModels(SDK.ConsoleModel.ConsoleModel, this);

    const issuesManager = IssuesManager.IssuesManager.IssuesManager.instance();
    issuesManager.removeEventListener(IssuesManager.IssuesManager.Events.ISSUES_COUNT_UPDATED,
                                      this.#onIssuesCountUpdateBound);
  }

  override wasShown(): void {
    super.wasShown();
    if (this.#isDetached) {
      const issuesManager = IssuesManager.IssuesManager.IssuesManager.instance();
      issuesManager.addEventListener(IssuesManager.IssuesManager.Events.ISSUES_COUNT_UPDATED,
                                     this.#onIssuesCountUpdateBound);
    }
    this.#isDetached = false;
    if (this.#needsRefilterOnShow) {
      this.#needsRefilterOnShow = false;
      this.onFilterChanged();
    }
    this.updateIssuesToolbarItem();
    this.viewport.refresh();
    if (!this.#hasRenderedOnce) {
      // Flush the initial render synchronously when first shown so callers such as
      // ActionDelegate ('console.toggle') and legacy web_tests can immediately call
      // focusPrompt(), searchableView(), and insertIntoPrompt() via #viewOutput/#footerOutput.
      this.performUpdate();
    } else {
      this.requestUpdate();
    }
  }

  override focus(): void {
    if (this.viewport.hasVirtualSelection()) {
      (this.viewport.contentElement() as HTMLElement).focus();
    } else {
      this.focusPrompt();
    }
  }

  focusPrompt(): void {
    if (!this.#footerOutput.hasPromptFocus?.()) {
      const oldStickToBottom = this.viewport.stickToBottom();
      const oldScrollTop = this.viewport.element.scrollTop;
      this.#footerOutput.focusPrompt?.();
      this.viewport.setStickToBottom(oldStickToBottom);
      this.viewport.element.scrollTop = oldScrollTop;
    }
  }

  /**
   * Inserts text into the console prompt (replacing any existing content)
   * and focuses the prompt. Used by cross-panel features such as
   * "Edit and resend as fetch".
   */
  insertIntoPrompt(text: string): void {
    if (this.#footerOutput.insertPromptText) {
      this.#footerOutput.insertPromptText(text);
      this.focusPrompt();
    } else {
      this.#pendingPromptText = text;
      this.requestUpdate();
    }
  }

  override restoreScrollPositions(): void {
    if (this.viewport.stickToBottom()) {
      this.immediatelyScrollToBottom();
    } else {
      super.restoreScrollPositions();
    }
  }

  override onResize(): void {
    this.scheduleViewportRefresh();
    this.hidePromptSuggestBox();
    if (this.viewport.stickToBottom()) {
      this.immediatelyScrollToBottom();
    }
    for (let i = 0; i < this.visibleViewMessages.length; ++i) {
      this.visibleViewMessages[i].onResize();
    }
  }

  private hidePromptSuggestBox(): void {
    this.#footerOutput.clearPromptAutocomplete?.();
  }

  private async invalidateViewport(): Promise<void> {
    this.updateIssuesToolbarItem();
    if (this.muteViewportUpdates) {
      this.maybeDirtyWhileMuted = true;
      return;
    }
    if (this.needsFullUpdate) {
      this.updateMessageList();
      delete this.needsFullUpdate;
    } else {
      this.viewport.invalidate();
    }
    return;
  }

  override onDetach(): void {
    this.#isDetached = true;
    if (this.buildHiddenCacheTimeout) {
      this.cancelBuildHiddenCache();
      this.#needsRefilterOnShow = true;
    }
    const issuesManager = IssuesManager.IssuesManager.IssuesManager.instance();
    issuesManager.removeEventListener(IssuesManager.IssuesManager.Events.ISSUES_COUNT_UPDATED,
                                      this.#onIssuesCountUpdateBound);
  }

  private updateIssuesToolbarItem(): void {
    if (this.#isDetached) {
      return;
    }
    const manager = IssuesManager.IssuesManager.IssuesManager.instance();
    const issueEnumeration = IssueCounter.IssueCounter.getIssueCountsEnumeration(manager);
    const issuesTitleGotoIssues = manager.numberOfIssues() === 0 ?
        i18nString(UIStrings.issueToolbarClickToGoToTheIssuesTab) :
        i18nString(UIStrings.issueToolbarClickToView, {issueEnumeration});
    const issuesTitleGeneral = i18nString(UIStrings.issueToolbarTooltipGeneral);
    const issuesTitle = `${issuesTitleGeneral} ${issuesTitleGotoIssues}`;
    const leadingText = i18nString(UIStrings.issuesWithColon, {n: manager.numberOfIssues()});
    if (this.#issueCounterTitle === issuesTitle && this.#issueCounterData.leadingText === leadingText) {
      return;
    }
    this.#issueCounterTitle = issuesTitle;
    this.#issueCounterData = {
      ...this.#issueCounterData,
      leadingText,
      accessibleName: issuesTitle,
    };
    this.requestUpdate();
  }

  private scheduleViewportRefresh(): void {
    if (this.muteViewportUpdates) {
      this.maybeDirtyWhileMuted = true;
      return;
    }

    this.scheduledRefreshPromiseForTest = this.viewportThrottler.schedule(this.invalidateViewport.bind(this));
  }

  getScheduledRefreshPromiseForTest(): Promise<void>|undefined {
    return this.scheduledRefreshPromiseForTest;
  }

  private immediatelyScrollToBottom(): void {
    // This will scroll viewport and trigger its refresh.
    this.viewport.setStickToBottom(true);
    this.#footerOutput.scrollPromptIntoView?.();
  }

  private updateFilterStatus(): void {
    if (this.hiddenByFilterCount === this.lastShownHiddenByFilterCount) {
      return;
    }
    this.lastShownHiddenByFilterCount = this.hiddenByFilterCount;
    this.requestUpdate();
  }

  private onConsoleMessageAdded(event: Common.EventTarget.EventTargetEvent<SDK.ConsoleModel.ConsoleMessage>): void {
    const message = event.data;
    this.addConsoleMessage(message);
  }

  private addConsoleMessage(message: SDK.ConsoleModel.ConsoleMessage): void {
    const viewMessage = this.createViewMessage(message);
    consoleMessageToViewMessage.set(message, viewMessage);
    if (message.type === SDK.ConsoleModel.FrontendMessageType.Command ||
        message.type === SDK.ConsoleModel.FrontendMessageType.Result) {
      const lastMessage = this.consoleMessages[this.consoleMessages.length - 1];
      const newTimestamp = lastMessage && messagesSortedBySymbol.get(lastMessage) || 0;
      messagesSortedBySymbol.set(viewMessage, newTimestamp);
    } else {
      messagesSortedBySymbol.set(viewMessage, viewMessage.consoleMessage().timestamp);
    }

    let insertAt;
    if (!this.consoleMessages.length ||
        timeComparator(viewMessage, this.consoleMessages[this.consoleMessages.length - 1]) > 0) {
      insertAt = this.consoleMessages.length;
    } else {
      insertAt = Platform.ArrayUtilities.upperBound(this.consoleMessages, viewMessage, timeComparator);
    }
    const insertedInMiddle = insertAt < this.consoleMessages.length;
    this.consoleMessages.splice(insertAt, 0, viewMessage);

    if (message.type === SDK.ConsoleModel.FrontendMessageType.Command) {
      if (this.#footerOutput.pushPromptHistoryItem) {
        this.#footerOutput.pushPromptHistoryItem(message.messageText);
        if ((this.#footerOutput.getPromptHistoryLength?.() ?? 0) >= MIN_HISTORY_LENGTH_FOR_DISABLING_SELF_XSS_WARNING &&
            !this.selfXssWarningDisabledSetting.get()) {
          this.selfXssWarningDisabledSetting.set(true);
        }
      } else {
        this.#pendingPromptHistoryItems.push(message.messageText);
      }
    } else if (message.type !== SDK.ConsoleModel.FrontendMessageType.Result) {
      // Maintain group tree.
      // Find parent group.
      const consoleGroupStartIndex =
          Platform.ArrayUtilities.upperBound(this.consoleGroupStarts, viewMessage, timeComparator) - 1;
      if (consoleGroupStartIndex >= 0) {
        const currentGroup = this.consoleGroupStarts[consoleGroupStartIndex];
        addToGroup(viewMessage, currentGroup);
      }
      // Add new group.
      if (message.isGroupStartMessage()) {
        insertAt = Platform.ArrayUtilities.upperBound(this.consoleGroupStarts, viewMessage, timeComparator);
        this.consoleGroupStarts.splice(insertAt, 0, viewMessage as ConsoleGroupViewMessage);
      }
    }

    this.filter.onMessageAdded(message);
    if (this.isSidebarOpen && this.#viewOutput.addSidebarMessage) {
      this.#viewOutput.addSidebarMessage(viewMessage);
    } else if (!this.#sidebarNeedsRebuild) {
      this.pendingSidebarMessages.push(viewMessage);
    }

    // If we already have similar messages, go slow path.
    let shouldGoIntoGroup = false;
    const shouldGroupSimilar = this.groupSimilarSetting.get();
    if (message.isGroupable()) {
      const groupKey = viewMessage.groupKey();
      shouldGoIntoGroup = shouldGroupSimilar && this.groupableMessages.has(groupKey);
      let list = this.groupableMessages.get(groupKey);
      if (!list) {
        list = [];
        this.groupableMessages.set(groupKey, list);
      }
      list.push(viewMessage);
    }

    this.computeShouldMessageBeVisible(viewMessage);
    if (!shouldGoIntoGroup && !insertedInMiddle) {
      this.appendMessageToEnd(
          viewMessage,
          !shouldGroupSimilar /* crbug.com/1082963: prevent collapse of same messages when "Group similar" is false */);
      this.updateFilterStatus();
      this.#viewOutput.searchableView?.updateSearchMatchesCount(this.regexMatchRanges.length);
    } else {
      this.needsFullUpdate = true;
    }

    this.scheduleViewportRefresh();
    this.consoleMessageAddedForTest(viewMessage);

    /** Figure out whether the message should belong into this group or the parent group based on group end timestamp. **/
    function addToGroup(viewMessage: ConsoleViewMessage, currentGroup: ConsoleGroupViewMessage): void {
      const currentEnd = currentGroup.groupEnd();
      if (currentEnd !== null) {
        // Exceeds this group's end. It should belong into parent group.
        if (timeComparator(viewMessage, currentEnd) > 0) {
          const parent = currentGroup.consoleGroup();
          // No parent group. We reached ungrouped messages. Don't establish group links.
          if (parent === null) {
            return;
          }  // Add to parent group.
          addToGroup(viewMessage, parent);
          return;
        }
      }
      // Add message to this group, and set group of the message.
      if (viewMessage.consoleMessage().type === Protocol.Runtime.ConsoleAPICalledEventType.EndGroup) {
        currentGroup.setGroupEnd(viewMessage);
      } else {
        viewMessage.setConsoleGroup(currentGroup);
      }
    }

    function timeComparator(viewMessage1: ConsoleViewMessage, viewMessage2: ConsoleViewMessage): number {
      return (messagesSortedBySymbol.get(viewMessage1) || 0) - (messagesSortedBySymbol.get(viewMessage2) || 0);
    }
  }

  private onConsoleMessageUpdated(event: Common.EventTarget.EventTargetEvent<SDK.ConsoleModel.ConsoleMessage>): void {
    const message = event.data;
    const viewMessage = consoleMessageToViewMessage.get(message);
    if (viewMessage) {
      viewMessage.updateMessageElement();
      this.computeShouldMessageBeVisible(viewMessage);
      this.updateMessageList();
    }
  }

  private consoleMessageAddedForTest(_viewMessage: ConsoleViewMessage): void {
  }

  private shouldMessageBeVisible(viewMessage: ConsoleViewMessage): boolean {
    return !this.shouldBeHiddenCache.has(viewMessage);
  }

  private computeShouldMessageBeVisible(viewMessage: ConsoleViewMessage): void {
    if (this.filter.shouldBeVisible(viewMessage) &&
        (!this.isSidebarOpen || (this.#viewOutput.shouldSidebarShowMessage?.(viewMessage) ?? true))) {
      this.shouldBeHiddenCache.delete(viewMessage);
    } else {
      this.shouldBeHiddenCache.add(viewMessage);
    }
  }

  private appendMessageToEnd(viewMessage: ConsoleViewMessage, preventCollapse?: boolean): void {
    if (viewMessage.consoleMessage().category === Protocol.Log.LogEntryCategory.Cors &&
        !this.showCorsErrorsSetting.get()) {
      return;
    }
    if (viewMessage.consoleMessage().isFetchOrXhr4xx() && !this.#showFetchAndXhr4xxErrorsSetting.get()) {
      return;
    }

    const lastMessage = this.visibleViewMessages[this.visibleViewMessages.length - 1];
    if (viewMessage.consoleMessage().type === Protocol.Runtime.ConsoleAPICalledEventType.EndGroup) {
      if (lastMessage) {
        const group = lastMessage.consoleGroup();
        if (group && !group.messagesHidden()) {
          lastMessage.incrementCloseGroupDecorationCount();
        }
      }
      return;
    }

    if (!this.shouldMessageBeVisible(viewMessage)) {
      this.hiddenByFilterCount++;
      return;
    }

    if (!preventCollapse &&
        this.tryToCollapseMessages(viewMessage, this.visibleViewMessages[this.visibleViewMessages.length - 1])) {
      return;
    }

    const currentGroup = viewMessage.consoleGroup();
    showGroup(currentGroup, this.visibleViewMessages);

    if (!currentGroup?.messagesHidden()) {
      const originatingMessage = viewMessage.consoleMessage().originatingMessage();
      const adjacent = Boolean(originatingMessage && lastMessage?.consoleMessage() === originatingMessage);
      viewMessage.setAdjacentUserCommandResult(adjacent);
      this.visibleViewMessages.push(viewMessage);
      if (!this.#searchTimeoutId) {
        this.searchMessage(this.visibleViewMessages.length - 1);
      }
    }

    this.messageAppendedForTests();

    /** Show the group the message belongs to, and also show parent groups. **/
    function showGroup(currentGroup: ConsoleGroupViewMessage|null, visibleViewMessages: ConsoleViewMessage[]): void {
      if (currentGroup === null) {
        return;
      }
      // Group is already being shown, no need to traverse to
      // parent groups since they are also already being shown.
      if (visibleViewMessages.includes(currentGroup)) {
        return;
      }
      const parentGroup = currentGroup.consoleGroup();
      if (parentGroup) {
        // If the parent group has its messages hidden, don't show this group.
        if (parentGroup.messagesHidden()) {
          return;
        }
        showGroup(parentGroup, visibleViewMessages);
      }
      visibleViewMessages.push(currentGroup);
    }
  }

  private messageAppendedForTests(): void {
    // This method is sniffed in tests.
  }

  private createViewMessage(message: SDK.ConsoleModel.ConsoleMessage): ConsoleViewMessage {
    switch (message.type) {
      case SDK.ConsoleModel.FrontendMessageType.Command:
        return new ConsoleCommand(message, this.linkifier, this.requestResolver, this.issueResolver,
                                  this.onMessageResizedBound);
      case SDK.ConsoleModel.FrontendMessageType.Result:
        return new ConsoleCommandResult(message, this.linkifier, this.requestResolver, this.issueResolver,
                                        this.onMessageResizedBound);
      case Protocol.Runtime.ConsoleAPICalledEventType.StartGroupCollapsed:
      case Protocol.Runtime.ConsoleAPICalledEventType.StartGroup:
        return new ConsoleGroupViewMessage(message, this.linkifier, this.requestResolver, this.issueResolver,
                                           this.updateMessageList.bind(this), this.onMessageResizedBound);
      case Protocol.Runtime.ConsoleAPICalledEventType.Table:
        return new ConsoleTableMessageView(message, this.linkifier, this.requestResolver, this.issueResolver,
                                           this.onMessageResizedBound);
      default:
        return new ConsoleViewMessage(message, this.linkifier, this.requestResolver, this.issueResolver,
                                      this.onMessageResizedBound);
    }
  }

  private async onMessageResized(event: Common.EventTarget.EventTargetEvent<HTMLElement|UI.TreeOutline.TreeElement>):
      Promise<void> {
    const treeElement = event.data instanceof UI.TreeOutline.TreeElement ? event.data.treeOutline?.element : event.data;
    if (this.pendingBatchResize || !treeElement) {
      return;
    }
    this.pendingBatchResize = true;
    await Promise.resolve();
    this.viewport.setStickToBottom(this.isScrolledToBottom());
    // Scroll, in case mutations moved the element below the visible area.
    if (treeElement.offsetHeight <= this.messagesElement.offsetHeight) {
      treeElement.scrollIntoViewIfNeeded();
    }

    this.pendingBatchResize = false;
  }

  getConsoleMessageHistory(): string {
    const currentExecutionContext = UI.Context.Context.instance().flavor(SDK.RuntimeModel.ExecutionContext);
    let consoleMessages = '';
    if (currentExecutionContext) {
      const consoleModel = currentExecutionContext.target().model(SDK.ConsoleModel.ConsoleModel);
      if (consoleModel) {
        let lastMessage = '';
        for (const message of consoleModel.messages()) {
          if (message.type !== SDK.ConsoleModel.FrontendMessageType.Command || message.messageText === lastMessage) {
            continue;
          }
          lastMessage = message.messageText;
          consoleMessages = consoleMessages + message.messageText + '\n\n';
        }
      }
    }
    return consoleMessages;
  }

  private consoleCleared(): void {
    const hadFocus = this.viewport.element.hasFocus();
    this.cancelBuildHiddenCache();
    this.currentMatchRangeIndex = -1;
    this.consoleMessages = [];
    this.groupableMessages.clear();
    this.groupableMessageTitle.clear();
    this.#viewOutput.clearSidebar?.();
    this.pendingSidebarMessages = [];
    this.#sidebarNeedsRebuild = false;
    this.updateMessageList();
    this.hidePromptSuggestBox();
    this.viewport.setStickToBottom(true);
    this.linkifier.reset();
    this.filter.clear();
    this.requestResolver.clear();
    this.consoleGroupStarts = [];
    if (this.#hasAiCodeCompletionSummaryToolbar && this.#aiCodeCompletionCitations.size > 0) {
      this.#aiCodeCompletionCitations = new Set();
      this.requestUpdate();
    }
    if (hadFocus) {
      this.#footerOutput.focusPrompt?.();
    }
    UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.consoleCleared));
  }

  private handleContextMenuEvent(event: Event): void {
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    const eventTarget = (event.target as Node);
    if (this.#footerOutput.isTargetInPrompt?.(eventTarget)) {
      void contextMenu.show();
      return;
    }

    const sourceElement = eventTarget.enclosingNodeOrSelfWithClass('console-message-wrapper');
    const consoleViewMessage = sourceElement && getMessageForElement(sourceElement);
    const consoleMessage = consoleViewMessage ? consoleViewMessage.consoleMessage() : null;

    if (consoleViewMessage) {
      UI.Context.Context.instance().setFlavor(ConsoleViewMessage, consoleViewMessage);
    }

    if (consoleMessage && !consoleViewMessage?.element()?.matches('.has-insight') &&
        consoleViewMessage?.shouldShowInsights()) {
      contextMenu.headerSection().appendAction(consoleViewMessage?.getExplainActionId(), undefined,
                                               /* optional=*/ true);
    }

    if (consoleMessage?.url) {
      const menuTitle = i18nString(UIStrings.hideMessagesFromS,
                                   {PH1: new Common.ParsedURL.ParsedURL(consoleMessage.url).displayName});
      contextMenu.headerSection().appendItem(menuTitle,
                                             this.filter.addMessageURLFilter.bind(this.filter, consoleMessage.url),
                                             {jslogContext: 'hide-messages-from'});
    }

    contextMenu.defaultSection().appendAction('console.clear');
    contextMenu.defaultSection().appendAction('main.clear-console-and-network', undefined, /* optional=*/ true);
    contextMenu.defaultSection().appendAction('console.clear.history');
    contextMenu.saveSection().appendItem(i18nString(UIStrings.copyConsole), this.copyConsole.bind(this),
                                         {jslogContext: 'copy-console'});
    contextMenu.saveSection().appendItem(i18nString(UIStrings.saveAs), this.saveConsole.bind(this),
                                         {jslogContext: 'save-as'});
    if (this.element.hasSelection()) {
      contextMenu.clipboardSection().appendItem(i18nString(UIStrings.copyVisibleStyledSelection),
                                                this.viewport.copyWithStyles.bind(this.viewport),
                                                {jslogContext: 'copy-visible-styled-selection'});
    }
    if (consoleViewMessage) {
      contextMenu.clipboardSection().appendItem(i18nString(UIStrings.copyMessage), () => {
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(consoleViewMessage.toString());
      }, {jslogContext: 'copy-message'});
    }

    if (consoleMessage) {
      const request = Logs.NetworkLog.NetworkLog.requestForConsoleMessage(consoleMessage);
      if (request && SDK.NetworkManager.NetworkManager.canResendRequest(request, true)) {
        contextMenu.debugSection().appendItem(i18nString(UIStrings.resend),
                                              SDK.NetworkManager.NetworkManager.replayRequest.bind(null, request),
                                              {jslogContext: 'resend'});
      }
    }

    void contextMenu.show();
  }

  private async saveConsole(): Promise<void> {
    const url = (SDK.TargetManager.TargetManager.instance().scopeTarget() as SDK.Target.Target).inspectedURL();
    const parsedURL = Common.ParsedURL.ParsedURL.fromString(url);
    const filename = Platform.StringUtilities.sprintf('%s-%d.log', parsedURL ? parsedURL.host : 'console',
                                                      Date.now()) as Platform.DevToolsPath.RawPathString;
    const stream = new Bindings.FileUtils.FileOutputStream(Workspace.FileManager.FileManager.instance());

    const progress = new Common.Progress.Progress();
    progress.title = i18nString(UIStrings.writingFile);
    progress.totalWork = this.itemCount();
    const progressIndicator = new Common.Progress.ProgressProxy(progress, () => {
      if (this.#progress === progress) {
        this.#progress = null;
      }
      this.requestUpdate();
    }, () => this.requestUpdate());

    const chunkSize = 350;

    if (!await stream.open(filename)) {
      return;
    }
    this.#progress = progress;
    this.requestUpdate();

    let messageIndex = 0;
    while (messageIndex < this.itemCount() && !progressIndicator.canceled) {
      const messageContents = [];
      let i;
      for (i = 0; i < chunkSize && i + messageIndex < this.itemCount(); ++i) {
        const message = (this.itemElement(messageIndex + i) as ConsoleViewMessage);
        messageContents.push(message.toExportString());
      }
      messageIndex += i;
      await stream.write(messageContents.join('\n') + '\n');
      progressIndicator.worked = messageIndex;
    }

    void stream.close();
    progressIndicator.done = true;
  }

  private async copyConsole(): Promise<void> {
    const messageContents: string[] = [];
    for (let i = 0; i < this.itemCount(); i++) {
      const message = (this.itemElement(i) as ConsoleViewMessage);
      messageContents.push(message.toExportString());
    }
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(messageContents.join('\n') + '\n');
  }

  private tryToCollapseMessages(viewMessage: ConsoleViewMessage, lastMessage?: ConsoleViewMessage): boolean {
    const timestampsShown = this.timestampsSetting.get();
    if (!timestampsShown && lastMessage && !viewMessage.consoleMessage().isGroupMessage() &&
        viewMessage.consoleMessage().type !== SDK.ConsoleModel.FrontendMessageType.Command &&
        viewMessage.consoleMessage().type !== SDK.ConsoleModel.FrontendMessageType.Result &&
        viewMessage.consoleMessage().isEqual(lastMessage.consoleMessage())) {
      lastMessage.incrementRepeatCount();
      if (viewMessage.isLastInSimilarGroup()) {
        lastMessage.setInSimilarGroup(true, true);
      }
      return true;
    }

    return false;
  }

  private buildHiddenCache(startIndex: number, viewMessages: ConsoleViewMessage[]): void {
    if (this.#disposed) {
      return;
    }
    const startTime = Date.now();
    let i;
    for (i = startIndex; i < viewMessages.length; ++i) {
      this.computeShouldMessageBeVisible(viewMessages[i]);
      if (i % 10 === 0 && Date.now() - startTime > 12) {
        break;
      }
    }

    if (i === viewMessages.length) {
      delete this.buildHiddenCacheTimeout;
      this.updateMessageList();
      return;
    }
    this.buildHiddenCacheTimeout =
        this.element.window().requestAnimationFrame(this.buildHiddenCache.bind(this, i + 1, viewMessages));
  }

  private cancelBuildHiddenCache(): void {
    this.shouldBeHiddenCache.clear();
    if (this.buildHiddenCacheTimeout) {
      this.element.window().cancelAnimationFrame(this.buildHiddenCacheTimeout);
      delete this.buildHiddenCacheTimeout;
    }
  }

  private updateMessageList(): void {
    const searchShouldJumpBackwards = this.searchShouldJumpBackwards;
    // Rebuilding the list searches every message, which completes a pending
    // chunked search.
    const completesPendingSearch = Boolean(this.#searchTimeoutId);
    this.cleanupAfterSearch();
    this.regexMatchRanges = [];
    this.hiddenByFilterCount = 0;
    for (const visibleViewMessage of this.visibleViewMessages) {
      visibleViewMessage.resetCloseGroupDecorationCount();
      visibleViewMessage.resetIncrementRepeatCount();
    }
    this.visibleViewMessages = [];
    if (this.groupSimilarSetting.get()) {
      this.addGroupableMessagesToEnd();
    } else {
      for (const consoleMessage of this.consoleMessages) {
        consoleMessage.setInSimilarGroup(false);
        if (consoleMessage.consoleMessage().isGroupable()) {
          // Since grouping similar messages is disabled, we need to clear the
          // reference to the artificial console group start, but preserve
          // references to real console groups (console.group()/console.groupCollapsed()).
          const group = consoleMessage.consoleGroup();
          if (group && !this.consoleGroupStarts.includes(group)) {
            consoleMessage.clearConsoleGroup();
          }
        }
        this.appendMessageToEnd(
            consoleMessage,
            true /* crbug.com/1082963: prevent collapse of same messages when "Group similar" is false */);
      }
    }
    this.updateFilterStatus();
    this.#updateCollapseAllButton();
    this.viewport.invalidate();
    this.#viewOutput.searchableView?.updateSearchMatchesCount(this.regexMatchRanges.length);
    if (typeof searchShouldJumpBackwards !== 'undefined') {
      this.highlightMatch(searchShouldJumpBackwards ? -1 : 0);
    } else if (this.currentMatchRangeIndex >= 0) {
      this.highlightMatch(this.currentMatchRangeIndex, false);  // Re-highlight current match without scrolling.
    }
    this.requestUpdate();
    if (completesPendingSearch) {
      window.setTimeout(this.searchFinishedForTests.bind(this), 0);
    }
  }

  private addGroupableMessagesToEnd(): void {
    const alreadyAdded = new Set<SDK.ConsoleModel.ConsoleMessage>();
    const processedGroupKeys = new Set<string>();
    for (const viewMessage of this.consoleMessages) {
      const message = viewMessage.consoleMessage();
      if (alreadyAdded.has(message)) {
        continue;
      }

      if (!message.isGroupable()) {
        this.appendMessageToEnd(viewMessage);
        alreadyAdded.add(message);
        continue;
      }

      const key = viewMessage.groupKey();
      const viewMessagesInGroup = this.groupableMessages.get(key);
      if (!viewMessagesInGroup || viewMessagesInGroup.length < 5) {
        viewMessage.setInSimilarGroup(false);
        this.appendMessageToEnd(viewMessage);
        alreadyAdded.add(message);
        continue;
      }

      if (processedGroupKeys.has(key)) {
        continue;
      }

      if (!viewMessagesInGroup.find(x => this.shouldMessageBeVisible(x))) {
        // Optimize for speed.
        for (const viewMessageInGroup of viewMessagesInGroup) {
          alreadyAdded.add(viewMessageInGroup.consoleMessage());
        }
        processedGroupKeys.add(key);
        continue;
      }

      // Create artificial group start and end messages.
      let startGroupViewMessage = this.groupableMessageTitle.get(key);
      if (!startGroupViewMessage) {
        const startGroupMessage =
            new SDK.ConsoleModel.ConsoleMessage(null, message.source, message.level, viewMessage.groupTitle(),
                                                {type: Protocol.Runtime.ConsoleAPICalledEventType.StartGroupCollapsed});
        startGroupViewMessage = this.createViewMessage(startGroupMessage);
        this.groupableMessageTitle.set(key, startGroupViewMessage);
      }
      startGroupViewMessage.setRepeatCount(viewMessagesInGroup.length);
      this.appendMessageToEnd(startGroupViewMessage);

      for (const viewMessageInGroup of viewMessagesInGroup) {
        viewMessageInGroup.setInSimilarGroup(
            true, viewMessagesInGroup[viewMessagesInGroup.length - 1] === viewMessageInGroup);
        viewMessageInGroup.setConsoleGroup(startGroupViewMessage as ConsoleGroupViewMessage);
        this.appendMessageToEnd(viewMessageInGroup, true);
        alreadyAdded.add(viewMessageInGroup.consoleMessage());
      }

      const endGroupMessage =
          new SDK.ConsoleModel.ConsoleMessage(null, message.source, message.level, message.messageText,
                                              {type: Protocol.Runtime.ConsoleAPICalledEventType.EndGroup});
      this.appendMessageToEnd(this.createViewMessage(endGroupMessage));
    }
  }

  private messagesClicked(event: Event): void {
    const target = (event.target as Node | null);
    // Do not focus prompt if messages have selection.
    if (!this.messagesElement.hasSelection()) {
      const clickedOutsideMessageList = target === this.messagesElement;
      if (clickedOutsideMessageList) {
        this.#footerOutput.moveCaretToEndOfPrompt?.();
        this.focusPrompt();
      }
    }
  }

  private messagesKeyDown(event: Event): void {
    const keyEvent = (event as KeyboardEvent);
    const hasActionModifier = keyEvent.ctrlKey || keyEvent.altKey || keyEvent.metaKey;
    if (hasActionModifier || keyEvent.key.length !== 1 || UI.UIUtils.isEditing() ||
        this.messagesElement.hasSelection()) {
      return;
    }
    this.#footerOutput.moveCaretToEndOfPrompt?.();
    this.focusPrompt();
  }

  private messagesPasted(event: Event): void {
    if (!Root.Runtime.Runtime.queryParam('isChromeForTesting') &&
        !Root.Runtime.Runtime.queryParam('disableSelfXssWarnings') && !this.selfXssWarningDisabledSetting.get()) {
      event.preventDefault();
      this.#footerOutput.showSelfXssWarning?.();
    }
    if (UI.UIUtils.isEditing()) {
      return;
    }
    this.#footerOutput.focusPrompt?.();
  }

  private registerShortcuts(): void {
    this.shortcuts.set(UI.KeyboardShortcut.KeyboardShortcut.makeKey('u', UI.KeyboardShortcut.Modifiers.Ctrl.value),
                       this.clearPromptBackwards.bind(this));
  }

  private clearPromptBackwards(): void {
    this.#footerOutput.clearPrompt?.();
  }

  private printResult(result: SDK.RemoteObject.RemoteObject|null,
                      originatingConsoleMessage: SDK.ConsoleModel.ConsoleMessage,
                      exceptionDetails?: Protocol.Runtime.ExceptionDetails): void {
    if (!result) {
      return;
    }

    const level = Boolean(exceptionDetails) ? Protocol.Log.LogEntryLevel.Error : Protocol.Log.LogEntryLevel.Info;
    let message;
    if (!exceptionDetails) {
      message = new SDK.ConsoleModel.ConsoleMessage(
          result.runtimeModel(), Protocol.Log.LogEntrySource.Javascript, level, '',
          {type: SDK.ConsoleModel.FrontendMessageType.Result, parameters: [result]});
    } else {
      message = SDK.ConsoleModel.ConsoleMessage.fromException(
          result.runtimeModel(), exceptionDetails, SDK.ConsoleModel.FrontendMessageType.Result, undefined, undefined);
    }
    message.setOriginatingMessage(originatingConsoleMessage);
    result.runtimeModel().target().model(SDK.ConsoleModel.ConsoleModel)?.addMessage(message);
  }

  private commandEvaluated(event: Common.EventTarget.EventTargetEvent<SDK.ConsoleModel.CommandEvaluatedEvent>): void {
    const {data} = event;
    this.printResult(data.result, data.commandMessage, data.exceptionDetails);
  }

  override elementsToRestoreScrollPositionsFor(): Element[] {
    return [this.messagesElement];
  }

  onSearchCanceled(): void {
    this.cleanupAfterSearch();
    for (const message of this.visibleViewMessages) {
      message.setSearchRegex(null);
    }
    this.currentMatchRangeIndex = -1;
    this.regexMatchRanges = [];
    this.searchRegex = null;
    this.viewport.refresh();
  }

  performSearch(searchConfig: UI.SearchableView.SearchConfig, shouldJump: boolean, jumpBackwards?: boolean): void {
    this.onSearchCanceled();
    this.#viewOutput.searchableView?.updateSearchMatchesCount(0);

    this.searchRegex = searchConfig.toSearchRegex(true).regex;

    this.regexMatchRanges = [];
    this.currentMatchRangeIndex = -1;

    if (shouldJump) {
      this.searchShouldJumpBackwards = Boolean(jumpBackwards);
    }

    const progress = new Common.Progress.Progress();
    progress.title = i18nString(UIStrings.searching);
    progress.totalWork = this.visibleViewMessages.length;
    this.searchProgressIndicator = new Common.Progress.ProgressProxy(progress, () => {
      if (this.#progress === progress) {
        this.#progress = null;
      }
      this.requestUpdate();
    }, () => this.requestUpdate());
    this.#progress = progress;
    this.requestUpdate();

    this.#search(0);
  }

  private cleanupAfterSearch(): void {
    delete this.searchShouldJumpBackwards;
    if (this.#searchTimeoutId) {
      clearTimeout(this.#searchTimeoutId);
      this.#searchTimeoutId = undefined;
    }
    if (this.searchProgressIndicator) {
      this.searchProgressIndicator.done = true;
      delete this.searchProgressIndicator;
    }
  }

  private searchFinishedForTests(): void {
    // This method is sniffed in tests.
  }

  #search(index: number): void {
    this.#searchTimeoutId = undefined;
    if (this.searchProgressIndicator?.canceled) {
      this.cleanupAfterSearch();
      return;
    }

    const startTime = Date.now();
    for (; index < this.visibleViewMessages.length && Date.now() - startTime < 100; ++index) {
      this.searchMessage(index);
    }

    this.#viewOutput.searchableView?.updateSearchMatchesCount(this.regexMatchRanges.length);
    if (typeof this.searchShouldJumpBackwards !== 'undefined' && this.regexMatchRanges.length) {
      this.highlightMatch(this.searchShouldJumpBackwards ? -1 : 0);
      delete this.searchShouldJumpBackwards;
    } else if (this.currentMatchRangeIndex >= 0 && this.currentMatchRangeIndex < this.regexMatchRanges.length) {
      this.#viewOutput.searchableView?.updateCurrentMatchIndex(this.currentMatchRangeIndex);
    }

    if (index === this.visibleViewMessages.length) {
      this.cleanupAfterSearch();
      window.setTimeout(this.searchFinishedForTests.bind(this), 0);
      return;
    }

    this.#searchTimeoutId = window.setTimeout(this.#search.bind(this, index), 100);
    if (this.searchProgressIndicator) {
      this.searchProgressIndicator.worked = index;
    }
  }

  private searchMessage(index: number): void {
    const message = this.visibleViewMessages[index];
    message.setSearchRegex(this.searchRegex);
    for (let i = 0; i < message.searchCount(); ++i) {
      this.regexMatchRanges.push({messageIndex: index, matchIndex: i});
    }
  }

  jumpToNextSearchResult(): void {
    this.highlightMatch(this.currentMatchRangeIndex + 1);
  }

  jumpToPreviousSearchResult(): void {
    this.highlightMatch(this.currentMatchRangeIndex - 1);
  }

  supportsCaseSensitiveSearch(): boolean {
    return true;
  }

  supportsWholeWordSearch(): boolean {
    return true;
  }

  supportsRegexSearch(): boolean {
    return true;
  }

  private highlightMatch(index: number, scrollIntoView = true): void {
    if (!this.regexMatchRanges.length) {
      return;
    }

    let matchRange;
    if (this.currentMatchRangeIndex >= 0 && this.currentMatchRangeIndex < this.regexMatchRanges.length) {
      matchRange = this.regexMatchRanges[this.currentMatchRangeIndex];
      const message = this.visibleViewMessages[matchRange.messageIndex];
      message.searchHighlightNode(matchRange.matchIndex)
          .classList.remove(Highlighting.highlightedCurrentSearchResultClassName);
    }

    index = Platform.NumberUtilities.mod(index, this.regexMatchRanges.length);
    this.currentMatchRangeIndex = index;
    this.#viewOutput.searchableView?.updateCurrentMatchIndex(index);
    matchRange = this.regexMatchRanges[index];
    const message = this.visibleViewMessages[matchRange.messageIndex];
    const highlightNode = message.searchHighlightNode(matchRange.matchIndex);
    highlightNode.classList.add(Highlighting.highlightedCurrentSearchResultClassName);
    if (scrollIntoView) {
      this.viewport.scrollItemIntoView(matchRange.messageIndex);
      highlightNode.scrollIntoViewIfNeeded();
    }
  }

  private updateStickToBottomOnPointerDown(isRightClick?: boolean): void {
    this.muteViewportUpdates = !isRightClick;
    this.viewport.setStickToBottom(false);
    if (this.waitForScrollTimeout) {
      clearTimeout(this.waitForScrollTimeout);
      delete this.waitForScrollTimeout;
    }
  }

  private updateStickToBottomOnPointerUp(): void {
    if (!this.muteViewportUpdates) {
      return;
    }

    // Delay querying isScrolledToBottom to give time for smooth scroll
    // events to arrive. The value for the longest timeout duration is
    // retrieved from crbug.com/575409.
    this.waitForScrollTimeout = window.setTimeout(updateViewportState.bind(this), 200);

    function updateViewportState(this: ConsoleView): void {
      this.muteViewportUpdates = false;
      if (this.isShowing()) {
        this.viewport.setStickToBottom(this.isScrolledToBottom());
      }
      if (this.maybeDirtyWhileMuted) {
        this.scheduleViewportRefresh();
        delete this.maybeDirtyWhileMuted;
      }
      delete this.waitForScrollTimeout;
      this.updateViewportStickinessForTest();
    }
  }

  private updateViewportStickinessForTest(): void {
    // This method is sniffed in tests.
  }

  private updateStickToBottomOnWheel(): void {
    this.updateStickToBottomOnPointerDown();
    this.updateStickToBottomOnPointerUp();
  }

  private promptTextChanged(): void {
    const oldStickToBottom = this.viewport.stickToBottom();
    const willStickToBottom = this.isScrolledToBottom();
    this.viewport.setStickToBottom(willStickToBottom);
    if (willStickToBottom && !oldStickToBottom) {
      this.scheduleViewportRefresh();
    }
    this.promptTextChangedForTest();
  }

  private promptTextChangedForTest(): void {
    // This method is sniffed in tests.
  }

  private isScrolledToBottom(): boolean {
    const distanceToPromptEditorBottom = this.messagesElement.scrollHeight - this.messagesElement.scrollTop -
        this.messagesElement.clientHeight - (this.#footerOutput.getBelowEditorHeight?.() ?? 0);
    return distanceToPromptEditorBottom <= 2;
  }

  private setupAiCodeCompletion(): void {
    this.createAiCodeCompletionSummaryToolbar();
  }

  private cleanupAiCodeCompletion(): void {
    if (!this.#hasAiCodeCompletionSummaryToolbar) {
      return;
    }
    this.#hasAiCodeCompletionSummaryToolbar = false;
    this.#aiCodeCompletionLoading = false;
    this.#aiCodeCompletionCitations = new Set();
    this.requestUpdate();
  }
}

// @ts-expect-error exported for Tests.js
globalThis.Console = globalThis.Console || {};
// @ts-expect-error exported for Tests.js
globalThis.Console.ConsoleView = ConsoleView;

/* eslint-disable @devtools/no-imperative-dom-api */
export class ConsoleViewFilter {
  private readonly filterChanged: () => void;
  messageLevelFiltersSetting: Common.Settings.Setting<LevelsMask>;
  networkMessagesSetting: Common.Settings.Setting<boolean>;
  filterByExecutionContextSetting: Common.Settings.Setting<boolean>;
  private readonly suggestionBuilder: UI.FilterSuggestionBuilder.FilterSuggestionBuilder;
  readonly textFilterUI: UI.Toolbar.ToolbarInput;
  private readonly textFilterSetting: Common.Settings.Setting<string>;
  private readonly filterParser: TextUtils.TextUtils.FilterParser;
  currentFilter: ConsoleFilter;
  private levelLabels: Map<Protocol.Log.LogEntryLevel, string>;
  readonly levelMenuButton: UI.Toolbar.ToolbarMenuButton;

  constructor(filterChangedCallback: () => void) {
    this.filterChanged = filterChangedCallback;

    this.messageLevelFiltersSetting = ConsoleViewFilter.levelFilterSetting();
    this.networkMessagesSetting =
        Common.Settings.Settings.instance().resolve(Settings.ConsoleSettings.networkMessagesSettingDescriptor);
    this.filterByExecutionContextSetting = Common.Settings.Settings.instance().resolve(
        Settings.ConsoleSettings.selectedContextFilterEnabledSettingDescriptor);

    this.messageLevelFiltersSetting.addChangeListener(this.onFilterChanged, this);
    this.networkMessagesSetting.addChangeListener(this.onFilterChanged, this);
    this.filterByExecutionContextSetting.addChangeListener(this.onFilterChanged, this);
    UI.Context.Context.instance().addFlavorChangeListener(SDK.RuntimeModel.ExecutionContext, this.onFilterChanged,
                                                          this);

    const filterKeys = Object.values(FilterType);
    this.suggestionBuilder = new UI.FilterSuggestionBuilder.FilterSuggestionBuilder(filterKeys);
    this.textFilterUI =
        new UI.Toolbar.ToolbarFilter(undefined, 1, 1, i18nString(UIStrings.egEventdCdnUrlacom),
                                     this.suggestionBuilder.completions.bind(this.suggestionBuilder), true);
    this.textFilterSetting = Common.Settings.Settings.instance().createSetting('console.text-filter', '');
    if (this.textFilterSetting.get()) {
      this.textFilterUI.setValue(this.textFilterSetting.get());
    }
    this.textFilterUI.addEventListener(UI.Toolbar.ToolbarInput.Event.TEXT_CHANGED, () => {
      this.textFilterSetting.set(this.textFilterUI.value());
      this.onFilterChanged();
    });
    this.filterParser = new TextUtils.TextUtils.FilterParser(filterKeys);
    this.currentFilter = new ConsoleFilter('', [], null, this.messageLevelFiltersSetting.get());
    this.updateCurrentFilter();
    this.levelLabels = new Map(([
      [Protocol.Log.LogEntryLevel.Verbose, i18nString(UIStrings.verbose)],
      [Protocol.Log.LogEntryLevel.Info, i18nString(UIStrings.info)],
      [Protocol.Log.LogEntryLevel.Warning, i18nString(UIStrings.warnings)],
      [Protocol.Log.LogEntryLevel.Error, i18nString(UIStrings.errors)],
    ]));

    this.levelMenuButton =
        new UI.Toolbar.ToolbarMenuButton(this.appendLevelMenuItems.bind(this), undefined, undefined, 'log-level');
    this.updateLevelMenuButtonText();
    this.messageLevelFiltersSetting.addChangeListener(this.updateLevelMenuButtonText, this);
  }

  onMessageAdded(message: SDK.ConsoleModel.ConsoleMessage): void {
    if (message.type === SDK.ConsoleModel.FrontendMessageType.Command ||
        message.type === SDK.ConsoleModel.FrontendMessageType.Result || message.isGroupMessage()) {
      return;
    }
    if (message.context) {
      this.suggestionBuilder.addItem(FilterType.Context, message.context);
    }
    if (message.source) {
      this.suggestionBuilder.addItem(FilterType.Source, message.source);
    }
    if (message.url) {
      this.suggestionBuilder.addItem(FilterType.Url, message.url);
    }
  }

  setLevelMenuOverridden(overridden: boolean): void {
    this.levelMenuButton.setEnabled(!overridden);
    if (overridden) {
      this.levelMenuButton.setText(i18nString(UIStrings.customLevels));
    } else {
      this.updateLevelMenuButtonText();
    }
  }

  static levelFilterSetting(): Common.Settings.Setting<LevelsMask> {
    return Common.Settings.Settings.instance().createSetting('message-level-filters',
                                                             ConsoleFilter.defaultLevelsFilterValue());
  }

  private updateCurrentFilter(): void {
    const parsedFilters = this.filterParser.parse(this.textFilterUI.value());
    for (const {key} of parsedFilters) {
      switch (key) {
        case FilterType.Context:
          Host.userMetrics.actionTaken(Host.UserMetrics.Action.ConsoleFilterByContext);
          break;
        case FilterType.Source:
          Host.userMetrics.actionTaken(Host.UserMetrics.Action.ConsoleFilterBySource);
          break;
        case FilterType.Url:
          Host.userMetrics.actionTaken(Host.UserMetrics.Action.ConsoleFilterByUrl);
          break;
      }
    }
    if (!this.networkMessagesSetting.get()) {
      parsedFilters.push(
          {key: FilterType.Source, text: Protocol.Log.LogEntrySource.Network, negative: true, regex: undefined});
    }

    this.currentFilter.executionContext = this.filterByExecutionContextSetting.get() ?
        UI.Context.Context.instance().flavor(SDK.RuntimeModel.ExecutionContext) :
        null;
    this.currentFilter.parsedFilters = parsedFilters;
    this.currentFilter.levelsMask = this.messageLevelFiltersSetting.get();
  }

  private onFilterChanged(): void {
    this.updateCurrentFilter();
    this.filterChanged();
  }

  private updateLevelMenuButtonText(): void {
    let isAll = true;
    let isDefault = true;
    const allValue = ConsoleFilter.allLevelsFilterValue();
    const defaultValue = ConsoleFilter.defaultLevelsFilterValue();

    let text: Common.UIString.LocalizedString|null = null;
    const levels = this.messageLevelFiltersSetting.get();
    const allLevels: Protocol.EnumerableEnum<typeof Protocol.Log.LogEntryLevel> = {
      Verbose: Protocol.Log.LogEntryLevel.Verbose,
      Info: Protocol.Log.LogEntryLevel.Info,
      Warning: Protocol.Log.LogEntryLevel.Warning,
      Error: Protocol.Log.LogEntryLevel.Error,
    };
    for (const name of Object.values(allLevels)) {
      isAll = isAll && levels[name] === allValue[name];
      isDefault = isDefault && levels[name] === defaultValue[name];
      if (levels[name]) {
        text = text ? i18nString(UIStrings.customLevels) :
                      i18nString(UIStrings.sOnly, {PH1: String(this.levelLabels.get(name))});
      }
    }
    if (isAll) {
      text = i18nString(UIStrings.allLevels);
    } else if (isDefault) {
      text = i18nString(UIStrings.defaultLevels);
    } else {
      text = text || i18nString(UIStrings.hideAll);
    }
    this.levelMenuButton.element.classList.toggle('warning', !isAll && !isDefault);
    this.levelMenuButton.setText(text);
    this.levelMenuButton.setTitle(i18nString(UIStrings.logLevelS, {PH1: text}));
  }

  private appendLevelMenuItems(contextMenu: UI.ContextMenu.ContextMenu): void {
    const setting = this.messageLevelFiltersSetting;
    const levels = setting.get();

    contextMenu.headerSection().appendItem(i18nString(UIStrings.default),
                                           () => setting.set(ConsoleFilter.defaultLevelsFilterValue()),
                                           {jslogContext: 'default'});
    for (const [level, levelText] of this.levelLabels.entries()) {
      contextMenu.defaultSection().appendCheckboxItem(levelText, toggleShowLevel.bind(null, level),
                                                      {checked: levels[level], jslogContext: level});
    }

    function toggleShowLevel(level: string): void {
      levels[level] = !levels[level];
      setting.set(levels);
    }
  }

  addMessageURLFilter(url: Platform.DevToolsPath.UrlString): void {
    if (!url) {
      return;
    }
    const suffix = this.textFilterUI.value() ? ` ${this.textFilterUI.value()}` : '';
    this.textFilterUI.setValue(`-url:${url}${suffix}`);
    this.textFilterSetting.set(this.textFilterUI.value());
    this.onFilterChanged();
  }

  shouldBeVisible(viewMessage: ConsoleViewMessage): boolean {
    return this.currentFilter.shouldBeVisible(viewMessage);
  }

  clear(): void {
    this.suggestionBuilder.clear();
  }

  reset(): void {
    this.messageLevelFiltersSetting.set(ConsoleFilter.defaultLevelsFilterValue());
    this.filterByExecutionContextSetting.set(false);
    this.networkMessagesSetting.set(true);
    this.textFilterUI.setValue('');
    this.onFilterChanged();
  }

  dispose(): void {
    this.messageLevelFiltersSetting.removeChangeListener(this.onFilterChanged, this);
    this.messageLevelFiltersSetting.removeChangeListener(this.updateLevelMenuButtonText, this);
    this.networkMessagesSetting.removeChangeListener(this.onFilterChanged, this);
    this.filterByExecutionContextSetting.removeChangeListener(this.onFilterChanged, this);
    UI.Context.Context.instance().removeFlavorChangeListener(SDK.RuntimeModel.ExecutionContext, this.onFilterChanged,
                                                             this);
  }
}

export class ActionDelegate implements UI.ActionRegistration.ActionDelegate {
  handleAction(_context: UI.Context.Context, actionId: string): boolean {
    switch (actionId) {
      case 'console.toggle': {
        const inspectorView = UI.InspectorView.InspectorView.instance();
        const consoleView = ConsoleView.instance();
        if (inspectorView.drawerVisible() && !inspectorView.isDrawerMinimized() && consoleView.isShowing() &&
            consoleView.hasFocus()) {
          inspectorView.minimizeDrawer();
          return true;
        }
        if (inspectorView.drawerVisible() && inspectorView.isDrawerMinimized()) {
          inspectorView.setDrawerMinimized(false);
        }
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.bringToFront();
        Common.Console.Console.instance().show();
        consoleView.focusPrompt();
        return true;
      }
      case 'console.clear':
        ConsoleView.instance().clearConsole();
        return true;
      case 'console.clear.history':
        ConsoleView.instance().clearHistory();
        return true;
      case 'console.create-pin':
        ConsoleView.instance().addPin('', true /* userGesture */);
        return true;
    }
    return false;
  }
}

const messagesSortedBySymbol = new WeakMap<ConsoleViewMessage, number>();
const consoleMessageToViewMessage = new WeakMap<SDK.ConsoleModel.ConsoleMessage, ConsoleViewMessage>();
export interface RegexMatchRange {
  messageIndex: number;
  matchIndex: number;
}
