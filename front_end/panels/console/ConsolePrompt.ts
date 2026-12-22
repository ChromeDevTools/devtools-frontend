// Copyright 2016 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import '../../ui/kit/kit.js';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Badges from '../../models/badges/badges.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Formatter from '../../models/formatter/formatter.js';
import * as SourceMapScopes from '../../models/source_map_scopes/source_map_scopes.js';
import * as CodeMirror from '../../third_party/codemirror.next/codemirror.next.js';
import * as Dialogs from '../../ui/components/dialogs/dialogs.js';
import * as TextEditor from '../../ui/components/text_editor/text_editor.js';
import * as ObjectUI from '../../ui/legacy/components/object_ui/object_ui.js';
import objectValueStyles from '../../ui/legacy/components/object_ui/objectValue.css.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directives, html, nothing, render} from '../../ui/lit/lit.js';
import * as Settings from '../../ui/settings/settings.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import {ConsolePanel} from './ConsolePanel.js';
import consolePromptStyles from './consolePrompt.css.js';

const {classMap, ref} = Directives;
const {Direction} = TextEditor.TextEditorHistory;

const UIStrings = {
  /**
   * @description Text in Console prompt of the Console panel.
   */
  consolePrompt: 'Console prompt',
  /**
   * @description Warning shown to users when pasting text into the DevTools
   * Console. IMPORTANT: keep double quotes around PH1 and do not use single
   * quotes.
   * @example {allow pasting} PH1
   */
  selfXssWarning:
      'Warning: Don’t paste code into the DevTools Console that you don’t understand or haven’t reviewed yourself. This could allow attackers to steal your identity or take control of your computer. Type "{PH1}" below and press Enter to allow pasting.',
  /**
   * @description Text a user needs to type in order to confirm that they are
   * aware of the danger of pasting code into the DevTools Console.
   */
  allowPasting: 'allow pasting',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/console/ConsolePrompt.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

const ConsolePromptBase: Common.ObjectWrapper.EventMixin<EventTypes, typeof UI.Widget.Widget> =
    Common.ObjectWrapper.eventMixin(
        UI.Widget.Widget,
    );

export interface ViewInput {
  editorState: CodeMirror.EditorState;
  eagerEvalEnabled: boolean;
  preview: DocumentFragment|null;
  isIncomplete: boolean;
  onBelowEditorClick: () => void;
}

export interface ViewOutput {
  editor?: TextEditor.TextEditor.TextEditor;
  getBelowEditorHeight?: () => number;
}

export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;

export const DEFAULT_VIEW: View = (input, output, target) => {
  // clang-format off
  render(html`
    <style>${consolePromptStyles}</style>
    <style>@scope to (devtools-widget > *) { ${objectValueStyles} }</style>
    <div class="console-prompt-editor-container">
      <devtools-text-editor
        .state=${input.editorState}
        @keydown=${(event: Event) => {
          if (event.defaultPrevented) {
            event.stopPropagation();
          }
        }}
        ${ref(e => {
          output.editor = e instanceof TextEditor.TextEditor.TextEditor ? e : undefined;
        })}
      ></devtools-text-editor>
    </div>
    <div
      class=${classMap({'console-eager-preview': true, hidden: !input.eagerEvalEnabled})}
      @click=${input.onBelowEditorClick}
      ${ref(e => {
        output.getBelowEditorHeight = e instanceof HTMLElement ? () => e.offsetHeight : undefined;
      })}
    >
      <div class="console-eager-inner-preview">${input.preview ?? nothing}</div>
      <devtools-icon name="chevron-left-dot" class="preview-result-icon medium"></devtools-icon>
    </div>
    <devtools-icon
      name="chevron-right"
      style="color: var(--icon-action)"
      class=${classMap({'console-prompt-icon': true, medium: true, 'console-prompt-incomplete': input.isIncomplete})}
    ></devtools-icon>
  `, target, {container: {attributes: {jslog: `${VisualLogging.textField('console-prompt').track({
        change: true,
        keydown: 'Enter|ArrowUp|ArrowDown|PageUp',
      })}`}}});
  // clang-format on
};

export class ConsolePrompt extends ConsolePromptBase {
  readonly #view: View;
  readonly #viewOutput: ViewOutput = {};
  private addCompletionsFromHistory: boolean;
  #history: TextEditor.AutocompleteHistory.AutocompleteHistory;
  private initialText: string;
  #editorState: CodeMirror.EditorState;
  private editor?: TextEditor.TextEditor.TextEditor;
  private textChangeThrottler: Common.Throttler.Throttler;
  private requestPreviewBound: () => Promise<void>;
  private requestPreviewCurrent = 0;
  #preview: DocumentFragment|null = null;
  #isIncomplete = false;
  private readonly iconThrottler: Common.Throttler.Throttler;
  private readonly eagerEvalSetting: Common.Settings.Setting<boolean>;
  protected previewRequestForTest: Promise<void>|null;
  private highlightingNode: boolean;
  // The CodeMirror state field that controls whether the argument hints are
  // showing. If they are, the escape key will clear them. However, if they
  // aren't, then the console drawer should be hidden as a whole.
  #argumentHintsState: CodeMirror.StateField<CodeMirror.Tooltip|null>;

  #editorHistory?: TextEditor.TextEditorHistory.TextEditorHistory;
  #selfXssWarningShown = false;
  #javaScriptCompletionCompartment: CodeMirror.Compartment = new CodeMirror.Compartment();
  #aiCodeCompletionCompartment: CodeMirror.Compartment = new CodeMirror.Compartment();

  #aiCodeCompletionConfig?: TextEditor.AiCodeCompletionProvider.AiCodeCompletionConfig;
  private aiCodeCompletionProvider?: TextEditor.AiCodeCompletionProvider.AiCodeCompletionProvider;

  #getJavaScriptCompletionExtensions(): CodeMirror.Extension {
    if (this.#selfXssWarningShown) {
      // No (JavaScript) completions at all while showing the self-XSS warning.
      return [];
    }
    if (Root.Runtime.Runtime.queryParam('noJavaScriptCompletion') !== 'true') {
      return [
        CodeMirror.javascript.javascript(),
        TextEditor.JavaScript.completion(),
      ];
    }
    return [CodeMirror.javascript.javascriptLanguage];
  }

  #updateJavaScriptCompletionCompartment(): void {
    const extensions = this.#getJavaScriptCompletionExtensions();
    const effects = this.#javaScriptCompletionCompartment.reconfigure(extensions);
    this.editor?.dispatch({effects});
  }

  constructor(configOrElement?: TextEditor.AiCodeCompletionProvider.AiCodeCompletionConfig|HTMLElement,
              view: View = DEFAULT_VIEW) {
    super(configOrElement instanceof HTMLElement ? configOrElement : undefined);
    const aiCodeCompletionConfig = configOrElement instanceof HTMLElement ? undefined : configOrElement;
    this.#view = view;
    this.addCompletionsFromHistory = true;
    this.#history = new TextEditor.AutocompleteHistory.AutocompleteHistory(
        Common.Settings.Settings.instance().createLocalSetting('console-history', []));

    this.initialText = '';
    this.textChangeThrottler = new Common.Throttler.Throttler(150);
    this.requestPreviewBound = this.requestPreview.bind(this);
    this.iconThrottler = new Common.Throttler.Throttler(0);

    this.eagerEvalSetting =
        Common.Settings.Settings.instance().resolve(Settings.ConsoleSettings.consoleEagerEvalSettingDescriptor);
    this.eagerEvalSetting.addChangeListener(this.eagerSettingChanged.bind(this));

    this.previewRequestForTest = null;
    this.highlightingNode = false;
    const argumentHints = TextEditor.JavaScript.argumentHints();
    this.#argumentHintsState = argumentHints[0];

    const autocompleteOnEnter =
        TextEditor.Config.DynamicSetting.bool(Settings.ConsoleSettings.consoleAutocompleteOnEnterSettingDescriptor, [],
                                              TextEditor.Config.conservativeCompletion);

    this.#aiCodeCompletionConfig = aiCodeCompletionConfig;
    if (this.#aiCodeCompletionConfig) {
      this.aiCodeCompletionProvider =
          TextEditor.AiCodeCompletionProvider.AiCodeCompletionProvider.createInstance(this.#aiCodeCompletionConfig);
    }

    const extensions = [
      CodeMirror.keymap.of(this.editorKeymap()),
      CodeMirror.EditorView.updateListener.of(update => this.editorUpdate(update)),
      argumentHints,
      autocompleteOnEnter.instance(),
      TextEditor.Config.showCompletionHint,
      TextEditor.Config.baseConfiguration(this.initialText),
      TextEditor.Config.autocompletion.instance(),
      CodeMirror.javascript.javascriptLanguage.data.of({
        autocomplete: (context: CodeMirror.CompletionContext) =>
            this.addCompletionsFromHistory ? (this.#editorHistory?.historyCompletions(context) ?? null) : null,
      }),
      CodeMirror.EditorView.contentAttributes.of({'aria-label': i18nString(UIStrings.consolePrompt)}),
      CodeMirror.EditorView.lineWrapping,
      CodeMirror.autocompletion({aboveCursor: true}),
      this.#javaScriptCompletionCompartment.of(this.#getJavaScriptCompletionExtensions()),
      this.#aiCodeCompletionCompartment.of(this.aiCodeCompletionProvider ? this.aiCodeCompletionProvider.extension() :
                                                                           []),
    ];

    const doc = this.initialText;
    this.#editorState = CodeMirror.EditorState.create({doc, extensions});

    this.performUpdate();

    if (this.hasFocus()) {
      this.focus();
    }

    // Record the console tool load time after the console prompt constructor is
    // complete.
    UI.UIUserMetrics.UIUserMetrics.instance().panelLoaded('console', 'DevTools.Launch.Console');
  }

  set aiCodeCompletionConfig(config: TextEditor.AiCodeCompletionProvider.AiCodeCompletionConfig|undefined) {
    if (this.#aiCodeCompletionConfig === config) {
      return;
    }
    this.#aiCodeCompletionConfig = config;
    this.aiCodeCompletionProvider?.dispose();
    this.aiCodeCompletionProvider =
        config ? TextEditor.AiCodeCompletionProvider.AiCodeCompletionProvider.createInstance(config) : undefined;
    const extension = this.aiCodeCompletionProvider ? this.aiCodeCompletionProvider.extension() : [];
    const effects = this.#aiCodeCompletionCompartment.reconfigure(extension);
    if (this.editor) {
      this.editor.dispatch({effects});
      if (this.aiCodeCompletionProvider) {
        this.aiCodeCompletionProvider.editorInitialized(this.editor);
        this.editor.editor.dispatch({
          effects: TextEditor.AiCodeCompletionProvider.setAiCodeCompletionTeaserMode.of(
              TextEditor.AiCodeCompletionProvider.AiCodeCompletionTeaserMode.ONLY_SHOW_ON_EMPTY),
        });
      }
    } else {
      this.#editorState = this.#editorState.update({effects}).state;
    }
  }

  set addCompletionsFromHistoryEnabled(value: boolean) {
    this.setAddCompletionsFromHistory(value);
  }

  override performUpdate(): void {
    this.#view({
      editorState: this.editor?.state ?? this.#editorState,
      eagerEvalEnabled: this.eagerEvalSetting.get(),
      preview: this.#preview,
      isIncomplete: this.#isIncomplete,
      onBelowEditorClick: () => {
        if (!this.element.hasSelection()) {
          this.moveCaretToEndOfPrompt();
          this.focus();
        }
      },
    },
               this.#viewOutput, this.contentElement);
    if (this.#viewOutput.editor && this.editor !== this.#viewOutput.editor) {
      this.editor = this.#viewOutput.editor;
      this.#editorHistory = new TextEditor.TextEditorHistory.TextEditorHistory(this.editor, this.#history);
      if (this.aiCodeCompletionProvider) {
        this.aiCodeCompletionProvider.editorInitialized(this.editor);
        this.editor.editor.dispatch({
          effects: TextEditor.AiCodeCompletionProvider.setAiCodeCompletionTeaserMode.of(
              TextEditor.AiCodeCompletionProvider.AiCodeCompletionTeaserMode.ONLY_SHOW_ON_EMPTY),
        });
      }
      this.editorSetForTest();
    }
  }

  private eagerSettingChanged(): void {
    const enabled = this.eagerEvalSetting.get();
    this.requestUpdate();
    if (enabled) {
      void this.requestPreview();
    }
  }

  belowEditorHeight(): number {
    return this.#viewOutput.getBelowEditorHeight?.() ?? 0;
  }

  private onTextChanged(): void {
    // ConsoleView and prompt both use a throttler, so we clear the preview
    // ASAP to avoid inconsistency between a fresh viewport and stale preview.
    if (this.eagerEvalSetting.get() && this.editor) {
      const asSoonAsPossible = !TextEditor.Config.contentIncludingHint(this.editor.editor);
      this.previewRequestForTest = this.textChangeThrottler.schedule(
          this.requestPreviewBound,
          asSoonAsPossible ? Common.Throttler.Scheduling.AS_SOON_AS_POSSIBLE : Common.Throttler.Scheduling.DEFAULT);
    }
    this.updatePromptIcon();
    this.dispatchEventToListeners(Events.TEXT_CHANGED);
  }

  private async requestPreview(): Promise<void> {
    if (!this.editor) {
      return;
    }
    const id = ++this.requestPreviewCurrent;
    const text = TextEditor.Config.contentIncludingHint(this.editor.editor).trim();
    const executionContext = UI.Context.Context.instance().flavor(SDK.RuntimeModel.ExecutionContext);
    const {preview, result} = await ObjectUI.JavaScriptREPL.JavaScriptREPL.evaluateAndBuildPreview(
        text, true /* throwOnSideEffect */, true /* replMode */, 500 /* timeout */);
    if (this.requestPreviewCurrent !== id || !this.editor) {
      return;
    }
    if (preview.deepTextContent() !== TextEditor.Config.contentIncludingHint(this.editor.editor).trim()) {
      this.#preview = preview;
    } else {
      this.#preview = null;
    }
    this.requestUpdate();
    if (result && 'object' in result && result.object?.subtype === 'node') {
      this.highlightingNode = true;
      SDK.OverlayModel.OverlayModel.highlightObjectAsDOMNode(result.object);
    } else if (this.highlightingNode) {
      this.highlightingNode = false;
      SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());
    }
    if (result && executionContext) {
      executionContext.runtimeModel.releaseEvaluationResult(result);
    }
  }

  override willHide(): void {
    super.willHide();
    if (this.highlightingNode) {
      this.highlightingNode = false;
      SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());
    }
  }

  history(): TextEditor.AutocompleteHistory.AutocompleteHistory {
    return this.#history;
  }

  clearAutocomplete(): void {
    if (this.editor) {
      CodeMirror.closeCompletion(this.editor.editor);
    }
  }

  clearAiCodeCompletionCache(): void {
    this.aiCodeCompletionProvider?.clearCache();
  }

  moveCaretToEndOfPrompt(): void {
    if (this.editor) {
      this.editor.dispatch({
        selection: CodeMirror.EditorSelection.cursor(this.editor.state.doc.length),
      });
    }
  }

  clear(): void {
    if (this.editor) {
      this.editor.dispatch({
        changes: {from: 0, to: this.editor.state.doc.length},
      });
    }
  }

  /**
   * Replaces the full prompt content with the given text, places the caret
   * at the end, and scrolls the editor into view.
   */
  insertText(text: string): void {
    if (this.editor) {
      this.editor.dispatch({
        changes: {from: 0, to: this.editor.state.doc.length, insert: text},
        selection: {anchor: text.length},
        scrollIntoView: true,
      });
    }
  }

  text(): string {
    return this.editor?.state.doc.toString() ?? '';
  }

  setAddCompletionsFromHistory(value: boolean): void {
    this.addCompletionsFromHistory = value;
  }

  private editorKeymap(): readonly CodeMirror.KeyBinding[] {
    return [
      {
        // Handle the KeyboardEvent manually.
        any: (_view, event) => {
          // Events with `repeat=true` are excluded from altering the history
          // state because they are often not intended as such. Example:
          // Scrolling through long snippets.
          if (event.repeat) {
            return false;
          }

          if (event.key === 'ArrowUp') {
            return this.#editorHistory?.moveHistory(Direction.BACKWARD) ?? false;
          }

          if (event.key === 'ArrowDown') {
            return this.#editorHistory?.moveHistory(Direction.FORWARD) ?? false;
          }

          return false;
        },
      },

      {
        mac: 'Ctrl-p',
        run: () => this.#editorHistory?.moveHistory(Direction.BACKWARD, true) ?? false,
      },
      {
        mac: 'Ctrl-n',
        run: () => this.#editorHistory?.moveHistory(Direction.FORWARD, true) ?? false,
      },
      {
        key: 'Escape',
        run: () => {
          return this.editor ?
              TextEditor.JavaScript.closeArgumentsHintsTooltip(this.editor.editor, this.#argumentHintsState) :
              false;
        },
      },
      {
        key: 'Ctrl-Enter',
        run: () => {
          void this.handleEnter(/* forceEvaluate */ true);
          return true;
        },
      },
      {
        key: 'Enter',
        run: () => {
          void this.handleEnter();
          return true;
        },
        shift: CodeMirror.insertNewlineAndIndent,
      },
    ];
  }

  private async enterWillEvaluate(forceEvaluate?: boolean): Promise<boolean> {
    if (!this.editor) {
      return false;
    }
    const {doc, selection} = this.editor.state;
    if (!doc.length) {
      return false;
    }
    if (forceEvaluate || selection.main.head < doc.length) {
      return true;
    }
    const currentExecutionContext = UI.Context.Context.instance().flavor(SDK.RuntimeModel.ExecutionContext);
    const isExpressionComplete = await TextEditor.JavaScript.isExpressionComplete(doc.toString());
    if (currentExecutionContext !== UI.Context.Context.instance().flavor(SDK.RuntimeModel.ExecutionContext)) {
      // We should not evaluate if the current context has changed since user
      // action
      return false;
    }
    return isExpressionComplete;
  }

  showSelfXssWarning(): void {
    Common.Console.Console.instance().warn(
        i18nString(UIStrings.selfXssWarning, {PH1: i18nString(UIStrings.allowPasting)}),
        Common.Console.FrontendMessageSource.SELF_XSS);
    this.#selfXssWarningShown = true;
    Host.userMetrics.actionTaken(Host.UserMetrics.Action.SelfXssWarningConsoleMessageShown);
    this.#updateJavaScriptCompletionCompartment();
  }

  private async handleEnter(forceEvaluate?: boolean): Promise<void> {
    if (!this.editor) {
      return;
    }
    if (this.#selfXssWarningShown &&
        Dialogs.TypeToAllowDialog.TypeToAllowDialog.matchesPhrase(this.text(), i18nString(UIStrings.allowPasting))) {
      Common.Console.Console.instance().log(this.text());
      this.editor.dispatch({
        changes: {from: 0, to: this.editor.state.doc.length},
        scrollIntoView: true,
      });
      Common.Settings.Settings.instance()
          .createSetting('disable-self-xss-warning', false, Common.Settings.SettingStorageType.SYNCED)
          .set(true);
      this.#selfXssWarningShown = false;
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.SelfXssAllowPastingInConsole);
      this.#updateJavaScriptCompletionCompartment();
      return;
    }

    if (await this.enterWillEvaluate(forceEvaluate)) {
      this.appendCommand(this.text(), true);
      TextEditor.JavaScript.closeArgumentsHintsTooltip(this.editor.editor, this.#argumentHintsState);
      this.editor.dispatch({
        changes: {from: 0, to: this.editor.state.doc.length},
        scrollIntoView: true,
      });
      if (this.aiCodeCompletionProvider) {
        const teaserMode =
            this.editor.editor.state.field(TextEditor.AiCodeCompletionProvider.aiCodeCompletionTeaserModeState);
        if (teaserMode !== TextEditor.AiCodeCompletionProvider.AiCodeCompletionTeaserMode.OFF) {
          this.editor.editor.dispatch({
            effects: TextEditor.AiCodeCompletionProvider.setAiCodeCompletionTeaserMode.of(
                TextEditor.AiCodeCompletionProvider.AiCodeCompletionTeaserMode.OFF),
          });
        }
      }
    } else if (this.editor.state.doc.length) {
      CodeMirror.insertNewlineAndIndent(this.editor.editor);
    } else {
      this.editor.dispatch({scrollIntoView: true});
    }
  }

  private updatePromptIcon(): void {
    void this.iconThrottler.schedule(async () => {
      this.#isIncomplete = !(await this.enterWillEvaluate());
      this.requestUpdate();
    });
  }

  private appendCommand(text: string, useCommandLineAPI: boolean): void {
    const currentExecutionContext = UI.Context.Context.instance().flavor(SDK.RuntimeModel.ExecutionContext);
    if (currentExecutionContext) {
      const executionContext = currentExecutionContext;
      const consoleModel = executionContext.target().model(SDK.ConsoleModel.ConsoleModel);
      if (consoleModel) {
        const message = consoleModel.addCommandMessage(executionContext, text);
        const expression = ObjectUI.JavaScriptREPL.JavaScriptREPL.wrapObjectLiteral(text);
        void this.evaluateCommandInConsole(executionContext, message, expression, useCommandLineAPI);
        if (ConsolePanel.instance().isShowing()) {
          Host.userMetrics.actionTaken(Host.UserMetrics.Action.CommandEvaluatedInConsolePanel);
          Badges.UserBadges.instance().recordAction(Badges.BadgeAction.CONSOLE_PROMPT_EXECUTED);
        }
      }
    }
  }

  private async evaluateCommandInConsole(executionContext: SDK.RuntimeModel.ExecutionContext,
                                         message: SDK.ConsoleModel.ConsoleMessage, expression: string,
                                         useCommandLineAPI: boolean): Promise<void> {
    const callFrame = executionContext.debuggerModel.selectedCallFrame();
    if (callFrame?.script.isJavaScript()) {
      const nameMap = await SourceMapScopes.NamesResolver.allVariablesInCallFrame(
          callFrame, Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance());
      expression = await this.substituteNames(expression, nameMap);
    }

    await executionContext.target()
        .model(SDK.ConsoleModel.ConsoleModel)
        ?.evaluateCommandInConsole(executionContext, message, expression, useCommandLineAPI);
  }

  private async substituteNames(expression: string,
                                mapping: Formatter.FormatterWorkerPool.ScopeVariableMapping[]): Promise<string> {
    try {
      return await Formatter.FormatterWorkerPool.formatterWorkerPool().javaScriptSubstitute(expression, mapping);
    } catch {
      return expression;
    }
  }

  private editorUpdate(update: CodeMirror.ViewUpdate): void {
    if (update.docChanged ||
        CodeMirror.selectedCompletion(update.state) !== CodeMirror.selectedCompletion(update.startState)) {
      this.onTextChanged();
    } else if (update.selectionSet) {
      this.updatePromptIcon();
    }
  }

  override focus(): void {
    this.editor?.focus();
  }

  private editorSetForTest(): void {
  }
}

export const enum Events {
  TEXT_CHANGED = 'text-changed',
}

export interface EventTypes {
  [Events.TEXT_CHANGED]: void;
}
