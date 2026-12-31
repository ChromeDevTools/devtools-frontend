var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/panels/sources/AddSourceMapURLDialog.ts
var AddSourceMapURLDialog_exports = {};
__export(AddSourceMapURLDialog_exports, {
  AddDebugInfoURLDialog: () => AddDebugInfoURLDialog,
  DEFAULT_VIEW: () => DEFAULT_VIEW
});
import * as i18n from "../../core/i18n/i18n.js";
import * as Buttons from "../../ui/components/buttons/buttons.js";
import * as UI from "../../ui/legacy/legacy.js";
import { html, render } from "../../ui/lit/lit.js";
import * as VisualLogging from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/sources/dialog.css.js
var dialog_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  padding: var(--sys-size-7) var(--sys-size-8);
}

.widget {
  align-items: center;
}

label {
  white-space: nowrap;
}

input[type="text"].add-source-map {
  box-shadow: 0 0 0 var(--sys-size-1) var(--box-shadow-outline-color);
  font-size: inherit;
  margin: 0 var(--sys-size-5) 0 var(--sys-size-4);
}

/*# sourceURL=${import.meta.resolve("./dialog.css")} */`;

// ../../front_end/panels/sources/AddSourceMapURLDialog.ts
var UIStrings = {
  /**
   * @description Text in Add source map URL dialog of the Sources panel.
   */
  sourceMapUrl: "Source map URL: ",
  /**
   * @description Text in Add debug info URL dialog of the Sources panel.
   */
  debugInfoUrl: "DWARF symbols URL: ",
  /**
   * @description Text to add something.
   */
  add: "Add"
};
var str_ = i18n.i18n.registerUIStrings("panels/sources/AddSourceMapURLDialog.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
var DEFAULT_VIEW = (input, _output, target) => {
  render(
    html`
    <style>${dialog_css_default}</style>
    <label>${input.label}</label>
    <input class="harmony-input add-source-map" spellcheck="false" type="text"
        jslog=${VisualLogging.textField("url").track({ keydown: "Enter", change: true })}
        @keydown=${(e) => {
      if (e.key === "Enter") {
        e.consume(true);
        input.onEnter(e.target.value);
      }
    }}
        @change=${(e) => input.onInputChange(e.target.value)}
        autofocus>
    <devtools-button @click=${input.apply} .jslogContext=${"add"}
        .variant=${Buttons.Button.Variant.OUTLINED}>${i18nString(UIStrings.add)}</devtools-button>`,
    target
  );
};
var AddDebugInfoURLDialog = class _AddDebugInfoURLDialog extends UI.Widget.HBox {
  #url = "";
  #dialog;
  #callback;
  constructor(label, jslogContext, callback, view = DEFAULT_VIEW) {
    super({ useShadowDom: true });
    const viewInput = {
      label,
      onEnter: this.#onEnter.bind(this),
      onInputChange: this.#onInputChange.bind(this),
      apply: this.#apply.bind(this)
    };
    view(viewInput, void 0, this.contentElement);
    this.#dialog = new UI.Dialog.Dialog(jslogContext);
    this.#dialog.setSizeBehavior(UI.GlassPane.SizeBehavior.MEASURE_CONTENT);
    this.#callback = callback;
  }
  static createAddSourceMapURLDialog(callback) {
    return new _AddDebugInfoURLDialog(i18nString(UIStrings.sourceMapUrl), "add-source-map-url", callback);
  }
  static createAddDWARFSymbolsURLDialog(callback) {
    return new _AddDebugInfoURLDialog(i18nString(UIStrings.debugInfoUrl), "add-debug-info-url", callback);
  }
  show() {
    super.show(this.#dialog.contentElement);
    this.#dialog.show();
  }
  #done(value2) {
    this.#dialog.hide();
    this.#callback(value2);
  }
  #onInputChange(value2) {
    this.#url = value2;
  }
  #apply() {
    this.#done(this.#url);
  }
  #onEnter(value2) {
    this.#url = value2;
    this.#apply();
  }
};

// ../../front_end/panels/sources/AiCodeCompletionPlugin.ts
var AiCodeCompletionPlugin_exports = {};
__export(AiCodeCompletionPlugin_exports, {
  AiCodeCompletionPlugin: () => AiCodeCompletionPlugin
});
import * as Host from "../../core/host/host.js";
import * as AiCodeCompletion from "../../models/ai_code_completion/ai_code_completion.js";
import * as AiCodeGeneration from "../../models/ai_code_generation/ai_code_generation.js";
import * as TextEditor from "../../ui/components/text_editor/text_editor.js";
import * as SourceFrame from "../../ui/legacy/components/source_frame/source_frame.js";
import * as UI2 from "../../ui/legacy/legacy.js";
import { html as html2 } from "../../ui/lit/lit.js";
import * as PanelCommon from "../common/common.js";

// ../../front_end/panels/sources/Plugin.ts
var Plugin_exports = {};
__export(Plugin_exports, {
  Events: () => Events,
  Plugin: () => Plugin
});
import * as Common from "../../core/common/common.js";
var Events = /* @__PURE__ */ ((Events6) => {
  Events6["TOOLBAR_ITEMS_CHANGED"] = "ToolbarItemsChanged";
  return Events6;
})(Events || {});
var Plugin = class extends Common.ObjectWrapper.ObjectWrapper {
  constructor(uiSourceCode, _transformer) {
    super();
    this.uiSourceCode = uiSourceCode;
  }
  uiSourceCode;
  static accepts(_uiSourceCode) {
    return false;
  }
  willHide() {
  }
  rightToolbarItems() {
    return [];
  }
  /**
   *
   * TODO(szuend): It is OK to asyncify this function (similar to {rightToolbarItems}),
   *               but it is currently not strictly necessary.
   */
  leftToolbarItems() {
    return [];
  }
  populateLineGutterContextMenu(_contextMenu, _lineNumber) {
  }
  populateTextAreaContextMenu(_contextMenu, _lineNumber, _columnNumber) {
  }
  decorationChanged(_type, _editor) {
  }
  editorExtension() {
    return [];
  }
  editorInitialized(_editor) {
  }
  dispose() {
  }
};

// ../../front_end/panels/sources/AiCodeCompletionPlugin.ts
var { widget, widgetRef } = UI2.Widget;
var DISCLAIMER_TOOLTIP_ID = "sources-ai-code-completion-disclaimer-tooltip";
var SPINNER_TOOLTIP_ID = "sources-ai-code-completion-spinner-tooltip";
var CITATIONS_TOOLTIP_ID = "sources-ai-code-completion-citations-tooltip";
var AiCodeCompletionPlugin = class extends Plugin {
  #editor;
  #aiCodeCompletionDisclaimer;
  #featureEnabled = false;
  #loading = false;
  #aiCodeCompletionCitationsToolbar;
  #aiCodeCompletionCitationsToolbarContainer = document.createElement("div");
  #aiCodeCompletionCitationsToolbarAttached = false;
  aiCodeCompletionConfig;
  #aiCodeCompletionProvider;
  constructor(uiSourceCode) {
    super(uiSourceCode);
    if (!AiCodeCompletion.AiCodeCompletion.AiCodeCompletion.isAiCodeCompletionAvailable()) {
      throw new Error("AI code completion feature is not available.");
    }
    this.aiCodeCompletionConfig = {
      completionContext: {
        additionalFiles: this.uiSourceCode.url().startsWith("snippet://") ? [{
          path: "devtools-console-context.js",
          content: AiCodeCompletion.AiCodeCompletion.consoleAdditionalContextFileContent,
          included_reason: Host.AidaClient.Reason.RELATED_FILE
        }] : void 0,
        inferenceLanguage: this.#getInferenceLanguage()
      },
      generationContext: {
        additionalPreambleContext: this.uiSourceCode.url().startsWith("snippet://") ? AiCodeGeneration.AiCodeGeneration.additionalContextForConsole : void 0
      },
      onFeatureEnabled: () => {
        this.#setupAiCodeCompletion();
      },
      onFeatureDisabled: () => {
        this.#cleanupAiCodeCompletion();
      },
      onSuggestionAccepted: this.#onAiCodeCompletionSuggestionAccepted.bind(this),
      onRequestTriggered: this.#onAiRequestTriggered.bind(this),
      onResponseReceived: this.#onAiResponseReceived.bind(this),
      disclaimerTooltipId: DISCLAIMER_TOOLTIP_ID,
      disclaimerTextVariant: "sources"
    };
    this.#aiCodeCompletionProvider = TextEditor.AiCodeCompletionProvider.AiCodeCompletionProvider.createInstance(this.aiCodeCompletionConfig);
  }
  static accepts(uiSourceCode) {
    return uiSourceCode.contentType().hasScripts() || uiSourceCode.contentType().hasStyleSheets();
  }
  dispose() {
    this.#aiCodeCompletionProvider.dispose();
    super.dispose();
  }
  editorInitialized(editor) {
    this.#editor = editor;
    this.#aiCodeCompletionProvider.editorInitialized(editor);
    this.#editor.editor.dispatch({
      effects: TextEditor.AiCodeCompletionProvider.setAiCodeCompletionTeaserMode.of(
        TextEditor.AiCodeCompletionProvider.AiCodeCompletionTeaserMode.ON
      )
    });
  }
  editorExtension() {
    return this.#aiCodeCompletionProvider.extension();
  }
  rightToolbarItems() {
    if (!this.#featureEnabled) {
      return [];
    }
    return [html2`<div
      class="ai-code-completion-disclaimer-container"
      style="padding-inline: var(--sys-size-3)"
    ><devtools-widget
      ${widget(TextEditor.AiCodeCompletionDisclaimer.AiCodeCompletionDisclaimer, {
      disclaimerTooltipId: DISCLAIMER_TOOLTIP_ID,
      spinnerTooltipId: SPINNER_TOOLTIP_ID,
      disclaimerTextVariant: "sources"
    })}
      ${widgetRef(TextEditor.AiCodeCompletionDisclaimer.AiCodeCompletionDisclaimer, (disclaimer) => {
      this.#aiCodeCompletionDisclaimer = disclaimer;
      disclaimer.loading = this.#loading;
    })}
    ></devtools-widget></div>`];
  }
  #setupAiCodeCompletion() {
    this.#createAiCodeCompletionCitationsToolbar();
    if (!this.#featureEnabled) {
      this.#featureEnabled = true;
      this.dispatchEventToListeners("ToolbarItemsChanged" /* TOOLBAR_ITEMS_CHANGED */);
    }
  }
  #createAiCodeCompletionCitationsToolbar() {
    if (this.#aiCodeCompletionCitationsToolbar) {
      return;
    }
    this.#aiCodeCompletionCitationsToolbar = new PanelCommon.AiCodeCompletionSummaryToolbar.AiCodeCompletionSummaryToolbar({
      citationsTooltipId: CITATIONS_TOOLTIP_ID,
      hasTopBorder: true,
      disclaimerTextVariant: "sources"
    });
    this.#aiCodeCompletionCitationsToolbar.show(this.#aiCodeCompletionCitationsToolbarContainer, void 0, true);
  }
  #attachAiCodeCompletionCitationsToolbar() {
    if (this.#editor) {
      this.#editor.dispatch({
        effects: SourceFrame.SourceFrame.addSourceFrameInfobar.of(
          { element: this.#aiCodeCompletionCitationsToolbarContainer, order: 100 }
        )
      });
      this.#aiCodeCompletionCitationsToolbarAttached = true;
    }
  }
  #removeAiCodeCompletionCitationsToolbar() {
    this.#aiCodeCompletionCitationsToolbar?.detach();
    if (this.#editor) {
      this.#editor.dispatch({
        effects: SourceFrame.SourceFrame.removeSourceFrameInfobar.of(
          { element: this.#aiCodeCompletionCitationsToolbarContainer }
        )
      });
      this.#aiCodeCompletionCitationsToolbarAttached = false;
    }
  }
  #cleanupAiCodeCompletion() {
    this.#aiCodeCompletionDisclaimer = void 0;
    this.#loading = false;
    this.#removeAiCodeCompletionCitationsToolbar();
    if (this.#featureEnabled) {
      this.#featureEnabled = false;
      this.dispatchEventToListeners("ToolbarItemsChanged" /* TOOLBAR_ITEMS_CHANGED */);
    }
  }
  #onAiRequestTriggered = () => {
    this.#loading = true;
    if (this.#aiCodeCompletionDisclaimer) {
      this.#aiCodeCompletionDisclaimer.loading = true;
    }
  };
  #onAiResponseReceived = () => {
    this.#loading = false;
    if (this.#aiCodeCompletionDisclaimer) {
      this.#aiCodeCompletionDisclaimer.loading = false;
    }
  };
  #onAiCodeCompletionSuggestionAccepted(citations) {
    if (!this.#aiCodeCompletionCitationsToolbar || citations.length === 0) {
      return;
    }
    const citationsUri = citations.map((citation) => citation.uri).filter((uri) => Boolean(uri));
    this.#aiCodeCompletionCitationsToolbar.updateCitations(citationsUri);
    if (!this.#aiCodeCompletionCitationsToolbarAttached && citationsUri.length > 0) {
      this.#attachAiCodeCompletionCitationsToolbar();
    }
  }
  #getInferenceLanguage() {
    const mimeType = this.uiSourceCode.mimeType();
    switch (mimeType) {
      case "application/javascript":
      case "application/ecmascript":
      case "application/x-ecmascript":
      case "application/x-javascript":
      case "text/ecmascript":
      case "text/javascript1.0":
      case "text/javascript1.1":
      case "text/javascript1.2":
      case "text/javascript1.3":
      case "text/javascript1.4":
      case "text/javascript1.5":
      case "text/jscript":
      case "text/livescript ":
      case "text/x-ecmascript":
      case "text/x-javascript":
      case "text/javascript":
      case "text/jsx":
        return Host.AidaClient.AidaInferenceLanguage.JAVASCRIPT;
      case "text/typescript":
      case "text/typescript-jsx":
      case "application/typescript":
        return Host.AidaClient.AidaInferenceLanguage.TYPESCRIPT;
      case "text/css":
        return Host.AidaClient.AidaInferenceLanguage.CSS;
      case "text/html":
        return Host.AidaClient.AidaInferenceLanguage.HTML;
      case "text/x-python":
      case "application/python":
        return Host.AidaClient.AidaInferenceLanguage.PYTHON;
      case "text/x-java":
      case "text/x-java-source":
        return Host.AidaClient.AidaInferenceLanguage.JAVA;
      case "text/x-c++src":
      case "text/x-csrc":
      case "text/x-c":
        return Host.AidaClient.AidaInferenceLanguage.CPP;
      case "application/json":
      case "application/manifest+json":
        return Host.AidaClient.AidaInferenceLanguage.JSON;
      case "text/markdown":
        return Host.AidaClient.AidaInferenceLanguage.MARKDOWN;
      case "application/xml":
      case "application/xhtml+xml":
      case "text/xml":
        return Host.AidaClient.AidaInferenceLanguage.XML;
      case "text/x-go":
        return Host.AidaClient.AidaInferenceLanguage.GO;
      case "application/x-sh":
      case "text/x-sh":
        return Host.AidaClient.AidaInferenceLanguage.BASH;
      case "text/x-kotlin":
        return Host.AidaClient.AidaInferenceLanguage.KOTLIN;
      case "text/x-vue":
      case "text/x.vue":
        return Host.AidaClient.AidaInferenceLanguage.VUE;
      case "application/vnd.dart":
        return Host.AidaClient.AidaInferenceLanguage.DART;
      default:
        return void 0;
    }
  }
};

// ../../front_end/panels/sources/BreakpointEditDialog.ts
var BreakpointEditDialog_exports = {};
__export(BreakpointEditDialog_exports, {
  BreakpointEditDialog: () => BreakpointEditDialog,
  DEFAULT_VIEW: () => DEFAULT_VIEW2
});
import "../../ui/kit/kit.js";
import "../../ui/legacy/legacy.js";
import * as Common2 from "../../core/common/common.js";
import * as i18n3 from "../../core/i18n/i18n.js";
import * as SDK from "../../core/sdk/sdk.js";
import * as CodeMirror from "../../third_party/codemirror.next/codemirror.next.js";
import * as TextEditor2 from "../../ui/components/text_editor/text_editor.js";
import * as UI3 from "../../ui/legacy/legacy.js";
import { Directives, html as html3, render as render2 } from "../../ui/lit/lit.js";
import * as VisualLogging2 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/sources/breakpointEditDialog.css.js
var breakpointEditDialog_css_default = `/*
 * Copyright 2018 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  z-index: 30;
  padding: var(--sys-size-3);
  background-color: var(--sys-color-surface3);
  border-radius: var(--sys-shape-corner-small);
  border: var(--sys-size-2) solid var(--sys-color-divider);
  width: 90%;
  pointer-events: auto;
}

:host(.sources-edit-breakpoint-dialog) {
  border-radius: 0;
  z-index: 30;
  background-color: var(--sys-color-surface3);
  width: var(--sys-size-35);
  pointer-events: auto;
  margin-left: calc(-1 * var(--sys-size-1));
  padding: 0 0 var(--sys-size-5) var(--sys-size-4);
  border: var(--sys-size-1) solid var(--sys-color-divider);
}

:host-context(.sources-edit-breakpoint-dialog) .condition-editor {
  background-color: var(--sys-color-cdt-base-container);
  margin: 0 var(--sys-size-4) var(--sys-size-9) var(--sys-size-2);
}

:host-context(.sources-edit-breakpoint-dialog) .source-frame-breakpoint-toolbar {
  font-family: var(--default-font-family);
  font-size: var(--sys-typescale-body4-size);
}

:host-context(.sources-edit-breakpoint-dialog) .link,
.devtools-link {
  font-family: var(--default-font-family);
  font-size: var(--sys-typescale-body4-size);
  margin: 0 var(--sys-size-2);
}

:host-context(.sources-edit-breakpoint-dialog) devtools-icon.link-icon {
  vertical-align: sub;
  margin-right: 0.5ch;
  color: var(--icon-link);
  width: var(--sys-size-8);
  height: var(--sys-size-8);
}

:host-context(.sources-edit-breakpoint-dialog) .link-wrapper {
  display: inline-flex;
}

:host-context(.sources-edit-breakpoint-dialog) .dialog-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

:host-context(.sources-edit-breakpoint-dialog) .dialog-header > devtools-icon:hover {
  color: var(--icon-default-hover);
}

/*# sourceURL=${import.meta.resolve("./breakpointEditDialog.css")} */`;

// ../../front_end/panels/sources/BreakpointEditDialog.ts
var { ref } = Directives;
var { Direction } = TextEditor2.TextEditorHistory;
var UIStrings2 = {
  /**
   * @description Screen reader label for a select box that chooses the breakpoint type in the Sources panel when editing a breakpoint.
   */
  breakpointType: "Breakpoint type",
  /**
   * @description Text in Breakpoint edit dialog of the Sources panel.
   */
  breakpoint: "Breakpoint",
  /**
   * @description Tooltip text in Breakpoint edit dialog of the Sources panel that shows up when hovering over the close icon.
   */
  closeDialog: "Close edit dialog and save changes",
  /**
   * @description Text in Breakpoint edit dialog of the Sources panel.
   */
  conditionalBreakpoint: "Conditional breakpoint",
  /**
   * @description Text in Breakpoint edit dialog of the Sources panel.
   */
  logpoint: "Logpoint",
  /**
   * @description Text in Breakpoint edit dialog of the Sources panel.
   */
  expressionToCheckBeforePausingEg: "Expression to check before pausing, e.g. x > 5",
  /**
   * @description Type selector element title in Breakpoint edit dialog of the Sources panel.
   */
  pauseOnlyWhenTheConditionIsTrue: "Pause only when the condition is true",
  /**
   * @description Link text in the Breakpoint edit dialog of the Sources panel.
   */
  learnMoreOnBreakpointTypes: "Learn more: Breakpoint types",
  /**
   * @description Text in Breakpoint edit dialog of the Sources panel. It is used as
   * the placeholder for a text input field before the user enters text. Provides the user with
   * an example on how to use Logpoints. 'Log' is a verb and 'message' is a noun.
   * See: https://developer.chrome.com/blog/new-in-devtools-73/#logpoints
   */
  logMessageEgXIsX: "Log message, e.g. `'x is', x`",
  /**
   * @description Type selector element title in Breakpoint edit dialog of the Sources panel.
   */
  logAMessageToConsoleDoNotBreak: "Log a message to Console, don\u2019t break"
};
var str_2 = i18n3.i18n.registerUIStrings("panels/sources/BreakpointEditDialog.ts", UIStrings2);
var i18nString2 = i18n3.i18n.getLocalizedString.bind(void 0, str_2);
var DEFAULT_VIEW2 = (input, output, target) => {
  const editorRef = (e) => {
    output.editor = e;
  };
  const onTypeChanged = (event) => {
    if (event.target instanceof HTMLSelectElement && event.target.selectedOptions.length === 1) {
      input.onTypeChanged(event.target.selectedOptions.item(0)?.value);
    }
    output.editor?.focus();
  };
  render2(
    html3`
    <style>${breakpointEditDialog_css_default}</style>
    <div class=dialog-header>
      <devtools-toolbar class=source-frame-breakpoint-toolbar>Line ${input.editorLineNumber + 1}:
        <select
          class=type-selector
          title=${input.breakpointType === SDK.DebuggerModel.BreakpointType.LOGPOINT ? i18nString2(UIStrings2.logAMessageToConsoleDoNotBreak) : i18nString2(UIStrings2.pauseOnlyWhenTheConditionIsTrue)}
          aria-label=${i18nString2(UIStrings2.breakpointType)}
          jslog=${VisualLogging2.dropDown("type").track({ change: true })}
          @change=${onTypeChanged}>
            <option value=${SDK.DebuggerModel.BreakpointType.REGULAR_BREAKPOINT}>
              ${i18nString2(UIStrings2.breakpoint)}
            </option>
            <option
              value=${SDK.DebuggerModel.BreakpointType.CONDITIONAL_BREAKPOINT}
              .selected=${input.breakpointType === SDK.DebuggerModel.BreakpointType.CONDITIONAL_BREAKPOINT}>
                ${i18nString2(UIStrings2.conditionalBreakpoint)}
            </option>
            <option
              value=${SDK.DebuggerModel.BreakpointType.LOGPOINT}
              .selected=${input.breakpointType === SDK.DebuggerModel.BreakpointType.LOGPOINT}>
                ${i18nString2(UIStrings2.logpoint)}
            </option>
        </select>
      </devtools-toolbar>
      <devtools-icon
        name=cross
        title=${i18nString2(UIStrings2.closeDialog)}
        jslog=${VisualLogging2.close().track({ click: true })}
        @click=${input.saveAndFinish}>
      </devtools-icon>
    </div>
    <div class=condition-editor jslog=${VisualLogging2.textField().track({ change: true })}>
      <devtools-text-editor
        ${ref(editorRef)}
        autofocus
        .state=${input.state}
        @focus=${() => output.editor?.focus()}></devtools-text-editor>
    </div>
    <div class=link-wrapper>
      <devtools-icon name=open-externally class=link-icon></devtools-icon>
      <devtools-link class="devtools-link" href="https://goo.gle/devtools-loc"
                                          jslogcontext="learn-more">${i18nString2(UIStrings2.learnMoreOnBreakpointTypes)}</devtools-link>
    </div>
    `,
    // clang-format on
    target,
    {
      container: {
        attributes: { tabindex: -1, jslog: `${VisualLogging2.dialog("edit-breakpoint")}` },
        classes: ["sources-edit-breakpoint-dialog"]
      }
    }
  );
};
var BreakpointEditDialog = class extends UI3.Widget.Widget {
  #view;
  #history = new TextEditor2.AutocompleteHistory.AutocompleteHistory(
    Common2.Settings.Settings.instance().createLocalSetting("breakpoint-condition-history", [])
  );
  #finished = false;
  #editorLineNumber = 0;
  #oldCondition = "";
  #breakpointType = SDK.DebuggerModel.BreakpointType.CONDITIONAL_BREAKPOINT;
  #onFinish = () => {
  };
  #location;
  #editor;
  #state;
  constructor(target, view = DEFAULT_VIEW2) {
    super(target, {
      useShadowDom: "pure",
      delegatesFocus: true
    });
    this.#view = view;
  }
  get editorLineNumber() {
    return this.#editorLineNumber;
  }
  set editorLineNumber(editorLineNumber) {
    this.#editorLineNumber = editorLineNumber;
    this.requestUpdate();
  }
  get oldCondition() {
    return this.#oldCondition;
  }
  set oldCondition(oldCondition) {
    this.#state = void 0;
    this.#oldCondition = oldCondition;
    this.requestUpdate();
  }
  get breakpointType() {
    return this.#breakpointType;
  }
  set breakpointType(breakpointType) {
    this.#breakpointType = breakpointType;
    this.requestUpdate();
  }
  get onFinish() {
    return this.#onFinish;
  }
  set onFinish(onFinish) {
    this.#onFinish = onFinish;
    this.requestUpdate();
  }
  get location() {
    return this.#location;
  }
  set location(location) {
    this.#location = location;
    this.requestUpdate();
  }
  focus() {
    void this.updateComplete.then(() => {
      this.#editor?.focus();
    });
  }
  performUpdate() {
    const input = {
      state: this.#getEditorState(),
      breakpointType: this.#breakpointType,
      editorLineNumber: this.#editorLineNumber,
      onTypeChanged: (type) => this.#typeChanged(type),
      saveAndFinish: () => this.saveAndFinish()
    };
    const that = this;
    const output = {
      get editor() {
        return that.#editor;
      },
      set editor(editor) {
        that.#editor = editor;
      }
    };
    this.#view(input, output, this.contentElement);
  }
  #getEditorState() {
    if (this.#state) {
      return this.#state;
    }
    const getPlaceholder = () => {
      if (this.#breakpointType === SDK.DebuggerModel.BreakpointType.CONDITIONAL_BREAKPOINT) {
        return CodeMirror.placeholder(i18nString2(UIStrings2.expressionToCheckBeforePausingEg));
      }
      if (this.#breakpointType === SDK.DebuggerModel.BreakpointType.LOGPOINT) {
        return CodeMirror.placeholder(i18nString2(UIStrings2.logMessageEgXIsX));
      }
      return [];
    };
    const history = () => this.#editor && new TextEditor2.TextEditorHistory.TextEditorHistory(this.#editor, this.#history);
    const autocomplete = (context) => history()?.historyCompletions(context) ?? null;
    const historyBack = (force) => history()?.moveHistory(Direction.BACKWARD, force) ?? false;
    const historyForward = (force) => history()?.moveHistory(Direction.FORWARD, force) ?? false;
    const finishIfComplete = (view) => {
      void TextEditor2.JavaScript.isExpressionComplete(view.state.doc.toString()).then((complete) => {
        if (complete) {
          this.finishEditing(true, view.state.doc.toString());
        } else {
          CodeMirror.insertNewlineAndIndent(view);
        }
      });
      return true;
    };
    const keymap2 = [
      { key: "ArrowUp", run: () => historyBack(false) },
      { key: "ArrowDown", run: () => historyForward(false) },
      { mac: "Ctrl-p", run: () => historyBack(true) },
      { mac: "Ctrl-n", run: () => historyForward(true) },
      { key: "Mod-Enter", run: finishIfComplete },
      { key: "Enter", run: finishIfComplete },
      { key: "Shift-Enter", run: CodeMirror.insertNewlineAndIndent },
      {
        key: "Escape",
        run: () => {
          this.finishEditing(false, "");
          return true;
        }
      }
    ];
    const completionOptions = {
      location: () => this.#location ? this.#location() : Promise.resolve(null)
    };
    const editorConfig = [
      CodeMirror.javascript.javascriptLanguage,
      TextEditor2.Config.baseConfiguration(this.oldCondition),
      TextEditor2.Config.closeBrackets.instance(),
      TextEditor2.Config.autocompletion.instance(),
      CodeMirror.EditorView.lineWrapping,
      TextEditor2.Config.showCompletionHint,
      TextEditor2.Config.conservativeCompletion,
      CodeMirror.javascript.javascriptLanguage.data.of({ autocomplete }),
      TextEditor2.JavaScript.completion(completionOptions),
      CodeMirror.autocompletion(),
      TextEditor2.JavaScript.argumentHints(completionOptions)
    ];
    this.#state = CodeMirror.EditorState.create({
      doc: this.oldCondition,
      selection: { anchor: 0, head: this.oldCondition.length },
      extensions: [
        new CodeMirror.Compartment().of(getPlaceholder()),
        CodeMirror.keymap.of(keymap2),
        editorConfig
      ]
    });
    return this.#state;
  }
  #typeChanged(breakpointType) {
    if (breakpointType === SDK.DebuggerModel.BreakpointType.REGULAR_BREAKPOINT) {
      this.finishEditing(true, "");
      return;
    }
    this.breakpointType = breakpointType;
    this.requestUpdate();
  }
  finishEditing(committed, condition) {
    if (this.#finished) {
      return;
    }
    this.#finished = true;
    this.#history.pushHistoryItem(condition);
    const isLogpoint = this.breakpointType === SDK.DebuggerModel.BreakpointType.LOGPOINT;
    this.onFinish({ committed, condition, isLogpoint });
  }
  saveAndFinish() {
    if (this.#editor) {
      this.finishEditing(true, this.#editor.state.doc.toString());
    }
  }
};

// ../../front_end/panels/sources/BreakpointsView.ts
var BreakpointsView_exports = {};
__export(BreakpointsView_exports, {
  BreakpointStatus: () => BreakpointStatus,
  BreakpointsSidebarController: () => BreakpointsSidebarController,
  BreakpointsView: () => BreakpointsView,
  DEFAULT_VIEW: () => DEFAULT_VIEW3
});
import "../../ui/kit/kit.js";
import * as Common4 from "../../core/common/common.js";
import * as Host2 from "../../core/host/host.js";
import * as i18n5 from "../../core/i18n/i18n.js";
import * as Platform2 from "../../core/platform/platform.js";
import { assertNotNullOrUndefined as assertNotNullOrUndefined2 } from "../../core/platform/platform.js";
import * as SDK2 from "../../core/sdk/sdk.js";
import * as TextUtils from "../../core/text_utils/text_utils.js";
import * as Bindings from "../../models/bindings/bindings.js";
import * as Breakpoints from "../../models/breakpoints/breakpoints.js";
import * as Workspace from "../../models/workspace/workspace.js";
import * as UI4 from "../../ui/legacy/legacy.js";
import * as Lit from "../../ui/lit/lit.js";
import * as VisualLogging3 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/sources/breakpointsView.css.js
var breakpointsView_css_default = `/*
 * Copyright 2022 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */
@scope to (devtools-widget > *) {
  .code-snippet {
    width: 100%;
    font-family: var(--source-code-font-family);
    font-size: var(--source-code-font-size);
    color: var(--sys-color-token-subtle);
    text-overflow: ellipsis;
    overflow: hidden;
    white-space: nowrap;
    flex-shrink: 100;
    cursor: pointer;
  }

  .code-snippet:hover {
    color: var(--sys-color-on-surface);
    text-decoration: underline;
  }

  details {
    border-top: var(--sys-size-1) solid var(--sys-color-divider);
    padding: var(--sys-size-2) 0;
  }

  details:not(.active) {
    background-color: var(--sys-color-state-disabled-container);
    opacity: 30%;
  }

  details > summary {
    min-height: var(--sys-size-9);
    list-style: none;
    display: flex;
    padding: 0 var(--sys-size-5) 0 var(--sys-size-4);
    align-items: center;
  }

  details > summary:hover {
    background-color: var(--sys-color-state-hover-on-subtle);
  }

  details > summary::before {
    display: block;
    user-select: none;
    mask-image: var(--image-file-arrow-collapse);
    background-color: var(--icon-default);
    content: "";
    height: var(--sys-size-8);
    min-width: var(--sys-size-8);
    max-width: var(--sys-size-8);
    margin-top: calc(-1 * var(--sys-size-2));
    margin-left: calc(-1 * var(--sys-size-3));
    overflow: hidden;
  }

  details[open] > summary::before {
    mask-image: var(--image-file-arrow-drop-down);
  }

  .group-header {
    display: inline-flex;
    align-items: center;
    width: 100%;
    padding-right: var(--sys-size-5);
    overflow: hidden;
  }

  .group-icon-or-disable {
    justify-content: center;
    display: flex;
    width: var(--sys-size-8);
    margin-left: var(--sys-size-2);
  }

  .group-header-title {
    margin-left: var(--sys-size-3);
    text-overflow: ellipsis;
    overflow: hidden;
    white-space: nowrap;
  }

  .group-header-differentiator {
    font-weight: normal;
    color: var(--sys-color-state-disabled);
    margin-left: var(--sys-size-5);
  }

  .group-hover-actions {
    display: flex;
    align-items: center;
    justify-content: right;
  }

  .breakpoint-item-location-or-actions {
    min-width: var(--sys-size-9);
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    padding-left: var(--sys-size-5);
    justify-content: right;
  }

  button {
    cursor: pointer;
    width: var(--sys-size-7);
    height: var(--sys-size-7);
    border: none;
    background-color: transparent;
    display: none;
    align-items: center;
    justify-content: center;
  }

  button + span {
    padding-left: var(--sys-size-4);
  }

  button + button {
    padding-left: var(--sys-size-6);
  }

  summary:hover button {
    display: flex;
  }

  devtools-icon {
    width: var(--sys-size-8);
    height: var(--sys-size-8);

    button:hover & {
      color: var(--icon-default-hover);
    }
  }

  .type-indicator {
    border-right: var(--sys-size-3) solid;
    border-radius: 0 var(--sys-size-2) var(--sys-size-2) 0;
    border-color: transparent;
    height: var(--sys-size-8);
  }

  .breakpoint-item {
    display: flex;
    align-items: center;
    height: var(--sys-size-9);
    padding-right: var(--sys-size-5);
  }

  .breakpoint-item.hit {
    background-color: var(--sys-color-yellow-container);
    color: var(--sys-color-on-yellow-container);
  }

  .breakpoint-item.hit:focus {
    background-color: var(--sys-color-tonal-container);
  }

  .breakpoint-item.logpoint > .type-indicator {
    border-color: var(--sys-color-pink-bright);
  }

  .breakpoint-item.conditional-breakpoint > .type-indicator {
    border-color: var(--sys-color-orange-bright);
  }

  .breakpoint-item > devtools-checkbox {
    margin-left: var(--sys-size-8);
    margin-right: var(--sys-size-4);
  }

  devtools-icon[name="file-script"] {
    color: var(--icon-file-script);
    width: var(--sys-size-9);
    height: var(--sys-size-9);

    summary:hover & {
      display: none;
    }
  }

  devtools-checkbox.group-checkbox {
    margin: 0;
    display: none;
  }

  summary:hover .group-checkbox {
    display: flex;
  }

  .location {
    line-height: var(--sys-typescale-body4-line-height);
    text-overflow: ellipsis;
    overflow: hidden;
  }

  .breakpoint-item:hover button {
    display: flex;
  }

  .pause-on-uncaught-exceptions {
    margin-top: var(--sys-size-2);
  }

  .pause-on-caught-exceptions {
    margin-bottom: var(--sys-size-2);
  }

  .pause-on-caught-exceptions > devtools-checkbox,
  .pause-on-uncaught-exceptions > devtools-checkbox {
    margin-left: var(--sys-size-4);
    max-width: calc(100% - var(--sys-size-4));
  }

  .pause-on-uncaught-exceptions,
  .pause-on-caught-exceptions {
    padding-right: var(--sys-size-5);
  }

  details > summary:focus,
  .breakpoint-item:focus,
  .pause-on-uncaught-exceptions:focus,
  .pause-on-caught-exceptions:focus {
    background-color: var(--sys-color-tonal-container);
    outline-style: none;
  }
}

/*# sourceURL=${import.meta.resolve("./breakpointsView.css")} */`;

// ../../front_end/panels/sources/BreakpointsViewUtils.ts
var BreakpointsViewUtils_exports = {};
__export(BreakpointsViewUtils_exports, {
  findNextNodeForKeyboardNavigation: () => findNextNodeForKeyboardNavigation,
  getDifferentiatingPathMap: () => getDifferentiatingPathMap
});
import * as Common3 from "../../core/common/common.js";
import * as Platform from "../../core/platform/platform.js";
import { assertNotNullOrUndefined } from "../../core/platform/platform.js";
var SUMMARY_ELEMENT_SELECTOR = "summary";
var domNodeIsTree = (domNode) => {
  return domNode.getAttribute("role") === "tree";
};
var domNodeIsBreakpointItemNode = (domNode) => {
  return domNode.getAttribute("role") === "treeitem";
};
var domNodeIsPauseOnExceptionsNode = (domNode) => {
  return domNode.getAttribute("data-first-pause") !== null || domNode.getAttribute("data-last-pause") !== null;
};
var domNodeIsSummaryNode = (domNode) => {
  return !domNodeIsBreakpointItemNode(domNode);
};
var groupIsExpanded = (detailsElement) => {
  return detailsElement.getAttribute("open") !== null;
};
var getFirstBreakpointItemInGroup = (detailsElement) => {
  return detailsElement.querySelector("[data-first-breakpoint]");
};
var getLastBreakpointItemInGroup = (detailsElement) => {
  return detailsElement.querySelector("[data-last-breakpoint]");
};
var getNextGroupsSummaryNode = (detailsElement) => {
  const nextDetailsElement = getNextDetailsElement(detailsElement);
  if (nextDetailsElement && nextDetailsElement instanceof HTMLDetailsElement) {
    return nextDetailsElement?.querySelector("summary");
  }
  return null;
};
var getCurrentSummaryNode = (detailsElement) => {
  return detailsElement.querySelector(SUMMARY_ELEMENT_SELECTOR);
};
var getNextDetailsElement = (detailsElement) => {
  const nextDetailsElement = detailsElement.nextElementSibling;
  if (nextDetailsElement && nextDetailsElement instanceof HTMLDetailsElement) {
    return nextDetailsElement;
  }
  return null;
};
var getPreviousDetailsElement = (detailsElement) => {
  const previousDetailsElement = detailsElement.previousElementSibling;
  if (previousDetailsElement && previousDetailsElement instanceof HTMLDetailsElement) {
    return previousDetailsElement;
  }
  return null;
};
function findNextNodeForPauseOnExceptions(target, key) {
  console.assert(domNodeIsPauseOnExceptionsNode(target));
  let nextNode = null;
  switch (key) {
    case Platform.KeyboardUtilities.ArrowKey.UP: {
      const previousElementSibling = target.previousElementSibling;
      if (previousElementSibling instanceof HTMLElement) {
        nextNode = previousElementSibling;
        console.assert(domNodeIsPauseOnExceptionsNode(nextNode));
      }
      break;
    }
    case Platform.KeyboardUtilities.ArrowKey.DOWN: {
      const nextElementSibling = target.nextElementSibling;
      if (nextElementSibling instanceof HTMLElement) {
        if (domNodeIsTree(nextElementSibling)) {
          const detailsElement = nextElementSibling.querySelector("[data-first-group]");
          if (detailsElement) {
            nextNode = getCurrentSummaryNode(detailsElement);
          }
        } else {
          nextNode = nextElementSibling;
          console.assert(domNodeIsPauseOnExceptionsNode(nextNode));
        }
      }
      break;
    }
    default:
      break;
  }
  return nextNode;
}
function findNextNodeForKeyboardNavigation(target, key, setGroupExpandedStateCallback) {
  if (domNodeIsPauseOnExceptionsNode(target)) {
    return findNextNodeForPauseOnExceptions(target, key);
  }
  const detailsElement = target.parentElement;
  if (!detailsElement || !(detailsElement instanceof HTMLDetailsElement)) {
    throw new Error("The selected nodes should be direct children of an HTMLDetails element.");
  }
  let nextNode = null;
  switch (key) {
    case Platform.KeyboardUtilities.ArrowKey.LEFT: {
      if (domNodeIsSummaryNode(target)) {
        if (groupIsExpanded(detailsElement)) {
          setGroupExpandedStateCallback(detailsElement, false);
        }
      } else {
        return getCurrentSummaryNode(detailsElement);
      }
      break;
    }
    case Platform.KeyboardUtilities.ArrowKey.RIGHT: {
      if (domNodeIsSummaryNode(target)) {
        if (groupIsExpanded(detailsElement)) {
          return getFirstBreakpointItemInGroup(detailsElement);
        }
        setGroupExpandedStateCallback(detailsElement, true);
      }
      break;
    }
    case Platform.KeyboardUtilities.ArrowKey.DOWN: {
      if (domNodeIsSummaryNode(target)) {
        if (groupIsExpanded(detailsElement)) {
          nextNode = getFirstBreakpointItemInGroup(detailsElement);
        } else {
          nextNode = getNextGroupsSummaryNode(detailsElement);
        }
      } else {
        const nextSibling = target.nextElementSibling;
        if (nextSibling && nextSibling instanceof HTMLDivElement) {
          nextNode = nextSibling;
        } else {
          nextNode = getNextGroupsSummaryNode(detailsElement);
        }
      }
      break;
    }
    case Platform.KeyboardUtilities.ArrowKey.UP: {
      if (domNodeIsSummaryNode(target)) {
        const previousDetailsElement = getPreviousDetailsElement(detailsElement);
        if (previousDetailsElement) {
          if (groupIsExpanded(previousDetailsElement)) {
            nextNode = getLastBreakpointItemInGroup(previousDetailsElement);
          } else {
            nextNode = getCurrentSummaryNode(previousDetailsElement);
          }
        } else {
          const pauseOnExceptions = detailsElement.parentElement?.previousElementSibling;
          if (pauseOnExceptions instanceof HTMLElement) {
            nextNode = pauseOnExceptions;
          }
        }
      } else {
        const previousSibling = target.previousElementSibling;
        if (previousSibling instanceof HTMLElement) {
          nextNode = previousSibling;
        }
      }
      break;
    }
  }
  return nextNode;
}
function findFirstDifferingSegmentIndex(splitUrls) {
  const firstUrl = splitUrls[0];
  let firstDifferingIndex = -1;
  for (let segmentIndex = 0; segmentIndex < firstUrl.length && firstDifferingIndex === -1; ++segmentIndex) {
    const segment = firstUrl[segmentIndex];
    for (let urlIndex = 1; urlIndex < splitUrls.length; ++urlIndex) {
      const url = splitUrls[urlIndex];
      if (url.length <= segmentIndex || url[segmentIndex] !== segment) {
        firstDifferingIndex = segmentIndex;
        break;
      }
    }
  }
  return firstDifferingIndex === -1 ? firstUrl.length : firstDifferingIndex;
}
function findDifferentiatingPath(url, allUrls, startIndex) {
  const differentiatingPath = [];
  let remainingUrlsToDifferentiate = allUrls.filter((other) => other !== url);
  for (let segmentIndex = startIndex; segmentIndex < url.length; ++segmentIndex) {
    const segment = url[segmentIndex];
    differentiatingPath.push(segment);
    remainingUrlsToDifferentiate = remainingUrlsToDifferentiate.filter((url2) => url2.length > segmentIndex && url2[segmentIndex] === segment);
    if (remainingUrlsToDifferentiate.length === 0) {
      break;
    }
  }
  return differentiatingPath;
}
function populateDifferentiatingPathMap(urls, urlToDifferentiator) {
  const splitReversedUrls = urls.map((url) => {
    const paths = Common3.ParsedURL.ParsedURL.fromString(url)?.folderPathComponents.slice(1);
    assertNotNullOrUndefined(paths);
    return paths.split("/").reverse();
  });
  const startIndex = findFirstDifferingSegmentIndex(splitReversedUrls);
  for (let i = 0; i < splitReversedUrls.length; ++i) {
    const splitUrl = splitReversedUrls[i];
    const differentiator = findDifferentiatingPath(splitUrl, splitReversedUrls, startIndex);
    const reversed = differentiator.reverse().join("/");
    if (startIndex === 0) {
      urlToDifferentiator.set(urls[i], reversed + "/");
    } else {
      urlToDifferentiator.set(urls[i], reversed + "/\u2026/");
    }
  }
  console.assert(new Set(urlToDifferentiator.values()).size === urls.length, "Differentiators should be unique.");
}
function getDifferentiatingPathMap(titleInfos) {
  const nameToUrl = /* @__PURE__ */ new Map();
  const urlToDifferentiatingPath = /* @__PURE__ */ new Map();
  for (const { name, url } of titleInfos) {
    if (!nameToUrl.has(name)) {
      nameToUrl.set(name, []);
    }
    nameToUrl.get(name)?.push(url);
  }
  for (const urlsGroupedByName of nameToUrl.values()) {
    if (urlsGroupedByName.length > 1) {
      populateDifferentiatingPathMap(urlsGroupedByName, urlToDifferentiatingPath);
    }
  }
  return urlToDifferentiatingPath;
}

// ../../front_end/panels/sources/BreakpointsView.ts
var { html: html4, render: render3, Directives: { ifDefined, repeat, classMap, live } } = Lit;
var UIStrings3 = {
  /**
   * @description Label for a checkbox to toggle pausing on uncaught exceptions in the breakpoint sidebar of the Sources panel. When the checkbox is checked, DevTools will pause if an uncaught exception is thrown at runtime.
   */
  pauseOnUncaughtExceptions: "Pause on uncaught exceptions",
  /**
   * @description Label for a checkbox to toggle pausing on caught exceptions in the breakpoint sidebar of the Sources panel. When the checkbox is checked, DevTools will pause if an exception is thrown, but caught (handled) at runtime.
   */
  pauseOnCaughtExceptions: "Pause on caught exceptions",
  /**
   * @description Text exposed to screen readers on checked items.
   */
  checked: "checked",
  /**
   * @description Accessible text exposed to screen readers when the screen reader encounters an unchecked checkbox.
   */
  unchecked: "unchecked",
  /**
   * @description Accessible text for a breakpoint collection with a combination of checked states.
   */
  indeterminate: "mixed",
  /**
   * @description Accessibility label for hit breakpoints in the Sources panel.
   * @example {checked} PH1
   */
  breakpointHit: "{PH1} breakpoint hit",
  /**
   * @description Tooltip text that shows when hovered over a remove button that appears next to a filename in the breakpoint sidebar of the Sources panel. Also used in the context menu for breakpoint groups.
   */
  removeAllBreakpointsInFile: "Remove all breakpoints in file",
  /**
   * @description Context menu item in the breakpoint sidebar of the Sources panel that disables all breakpoints in a file.
   */
  disableAllBreakpointsInFile: "Disable all breakpoints in file",
  /**
   * @description Context menu item in the breakpoint sidebar of the Sources panel that enables all breakpoints in a file.
   */
  enableAllBreakpointsInFile: "Enable all breakpoints in file",
  /**
   * @description Tooltip text that shows when hovered over an edit button that appears next to a breakpoint or conditional breakpoint in the breakpoint sidebar of the Sources panel.
   */
  editCondition: "Edit condition",
  /**
   * @description Tooltip text that shows when hovered over an edit button that appears next to a logpoint in the breakpoint sidebar of the Sources panel.
   */
  editLogpoint: "Edit logpoint",
  /**
   * @description Context menu item in the breakpoint sidebar of the Sources panel that disables all breakpoints.
   */
  disableAllBreakpoints: "Disable all breakpoints",
  /**
   * @description Context menu item in the breakpoint sidebar of the Sources panel that enables all breakpoints.
   */
  enableAllBreakpoints: "Enable all breakpoints",
  /**
   * @description Tooltip text that shows when hovered over a remove button that appears next to a breakpoint in the breakpoint sidebar of the Sources panel. Also used in the context menu for breakpoint items.
   */
  removeBreakpoint: "Remove breakpoint",
  /**
   * @description Text to remove all breakpoints.
   */
  removeAllBreakpoints: "Remove all breakpoints",
  /**
   * @description Text in the breakpoint sidebar of the Sources panel.
   */
  removeOtherBreakpoints: "Remove other breakpoints",
  /**
   * @description Context menu item that reveals the source code location of a breakpoint in the Sources panel.
   */
  revealLocation: "Reveal location",
  /**
   * @description Tooltip text that shows when hovered over a piece of code of a breakpoint in the breakpoint sidebar of the Sources panel. It shows the condition, on which the breakpoint will stop.
   * @example {x < 3} PH1
   */
  conditionCode: "Condition: {PH1}",
  /**
   * @description Tooltip text that shows when hovered over a piece of code of a breakpoint in the breakpoint sidebar of the Sources panel. It shows what is going to be printed in the console, if execution hits this breakpoint.
   * @example {'hello'} PH1
   */
  logpointCode: "Logpoint: {PH1}",
  /**
   * @description Context menu item in the breakpoint sidebar of the Sources panel that collapses all file groups.
   */
  collapseAll: "Collapse all"
};
var str_3 = i18n5.i18n.registerUIStrings("panels/sources/BreakpointsView.ts", UIStrings3);
var i18nString3 = i18n5.i18n.getLocalizedString.bind(void 0, str_3);
var MAX_SNIPPET_LENGTH = 200;
var BreakpointStatus = /* @__PURE__ */ ((BreakpointStatus2) => {
  BreakpointStatus2["ENABLED"] = "ENABLED";
  BreakpointStatus2["DISABLED"] = "DISABLED";
  BreakpointStatus2["INDETERMINATE"] = "INDETERMINATE";
  return BreakpointStatus2;
})(BreakpointStatus || {});
var breakpointsViewInstance = null;
var breakpointsViewControllerInstance;
var BreakpointsSidebarController = class _BreakpointsSidebarController {
  #breakpointManager;
  #breakpointItemToLocationMap = /* @__PURE__ */ new WeakMap();
  #breakpointsActiveSetting;
  #pauseOnUncaughtExceptionSetting;
  #pauseOnCaughtExceptionSetting;
  #collapsedFilesSettings;
  #collapsedFiles;
  // Breakpoints whose locations were already reported. Their locations are
  // re-added e.g. on page reload, which must not expand collapsed groups.
  #knownBreakpoints = /* @__PURE__ */ new WeakSet();
  // This is used to keep track of outstanding edits to breakpoints that were initiated
  // by the breakpoint edit button (for UMA).
  #outstandingBreakpointEdited;
  #updateScheduled = false;
  #updateRunning = false;
  constructor(breakpointManager, settings) {
    this.#collapsedFilesSettings = Common4.Settings.Settings.instance().createSetting("collapsed-files", []);
    this.#collapsedFiles = new Set(this.#collapsedFilesSettings.get());
    this.#breakpointManager = breakpointManager;
    this.#breakpointManager.addEventListener(
      Breakpoints.BreakpointManager.Events.BreakpointAdded,
      this.#onBreakpointAdded,
      this
    );
    this.#breakpointManager.addEventListener(
      Breakpoints.BreakpointManager.Events.BreakpointRemoved,
      this.#onBreakpointRemoved,
      this
    );
    this.#breakpointsActiveSetting = settings.resolve(SDK2.SDKSettings.breakpointsActiveSettingDescriptor);
    this.#breakpointsActiveSetting.addChangeListener(this.update, this);
    this.#pauseOnUncaughtExceptionSetting = settings.resolve(SDK2.SDKSettings.pauseOnUncaughtExceptionSettingDescriptor);
    this.#pauseOnUncaughtExceptionSetting.addChangeListener(this.update, this);
    this.#pauseOnCaughtExceptionSetting = settings.resolve(SDK2.SDKSettings.pauseOnCaughtExceptionSettingDescriptor);
    this.#pauseOnCaughtExceptionSetting.addChangeListener(this.update, this);
  }
  static instance({ forceNew, breakpointManager, settings } = {
    forceNew: null,
    breakpointManager: Breakpoints.BreakpointManager.BreakpointManager.instance(),
    settings: Common4.Settings.Settings.instance()
  }) {
    if (!breakpointsViewControllerInstance || forceNew) {
      breakpointsViewControllerInstance = new _BreakpointsSidebarController(breakpointManager, settings);
    }
    return breakpointsViewControllerInstance;
  }
  static removeInstance() {
    breakpointsViewControllerInstance = null;
  }
  flavorChanged(_object) {
    void this.update();
  }
  breakpointEditFinished(breakpoint, edited) {
    if (this.#outstandingBreakpointEdited && this.#outstandingBreakpointEdited === breakpoint) {
      if (edited) {
        Host2.userMetrics.actionTaken(Host2.UserMetrics.Action.BreakpointConditionEditedFromSidebar);
      }
      this.#outstandingBreakpointEdited = void 0;
    }
  }
  breakpointStateChanged(breakpointItem, checked) {
    const locations = this.#getLocationsForBreakpointItem(breakpointItem);
    locations.forEach((value2) => {
      const breakpoint = value2.breakpoint;
      breakpoint.setEnabled(checked);
    });
  }
  async breakpointEdited(breakpointItem, editButtonClicked) {
    const locations = this.#getLocationsForBreakpointItem(breakpointItem);
    let location;
    for (const locationCandidate of locations) {
      if (!location || locationCandidate.uiLocation.compareTo(location.uiLocation) < 0) {
        location = locationCandidate;
      }
    }
    if (location) {
      if (editButtonClicked) {
        this.#outstandingBreakpointEdited = location.breakpoint;
      }
      await Common4.Revealer.reveal(location);
    }
  }
  breakpointsRemoved(breakpointItems) {
    const locations = breakpointItems.flatMap((breakpointItem) => this.#getLocationsForBreakpointItem(breakpointItem));
    locations.forEach((location) => location?.breakpoint.remove(
      false
      /* keepInStorage */
    ));
  }
  expandedStateChanged(url, expanded) {
    if (expanded) {
      this.#collapsedFiles.delete(url);
    } else {
      this.#collapsedFiles.add(url);
    }
    this.#saveSettings();
  }
  async jumpToSource(breakpointItem) {
    const uiLocations = this.#getLocationsForBreakpointItem(breakpointItem).map((location) => location.uiLocation);
    let uiLocation;
    for (const uiLocationCandidate of uiLocations) {
      if (!uiLocation || uiLocationCandidate.compareTo(uiLocation) < 0) {
        uiLocation = uiLocationCandidate;
      }
    }
    if (uiLocation) {
      await Common4.Revealer.reveal(uiLocation);
    }
  }
  setPauseOnUncaughtExceptions(value2) {
    this.#pauseOnUncaughtExceptionSetting.set(value2);
  }
  setPauseOnCaughtExceptions(value2) {
    this.#pauseOnCaughtExceptionSetting.set(value2);
  }
  async update() {
    this.#updateScheduled = true;
    if (this.#updateRunning) {
      return;
    }
    this.#updateRunning = true;
    while (this.#updateScheduled) {
      this.#updateScheduled = false;
      const data = await this.getUpdatedBreakpointViewData();
      BreakpointsView.instance().data = data;
    }
    this.#updateRunning = false;
  }
  async getUpdatedBreakpointViewData() {
    const breakpointsActive = this.#breakpointsActiveSetting.get();
    const pauseOnUncaughtExceptions = this.#pauseOnUncaughtExceptionSetting.get();
    const pauseOnCaughtExceptions = this.#pauseOnCaughtExceptionSetting.get();
    const breakpointLocations = this.#getBreakpointLocations();
    if (!breakpointLocations.length) {
      return {
        breakpointsActive,
        pauseOnCaughtExceptions,
        pauseOnUncaughtExceptions,
        groups: []
      };
    }
    const locationsGroupedById = this.#groupBreakpointLocationsById(breakpointLocations);
    const locationIdsByLineId = this.#getLocationIdsByLineId(locationsGroupedById);
    const [content, selectedUILocation] = await Promise.all([
      this.#getContent(locationsGroupedById),
      this.#getHitUILocation()
    ]);
    const scriptIdToGroup = /* @__PURE__ */ new Map();
    for (let idx = 0; idx < locationsGroupedById.length; idx++) {
      const locations = locationsGroupedById[idx];
      const fstLocation = locations[0];
      const uiLocation = fstLocation.breakpoint.getClosestResolvedLocation() || fstLocation.uiLocation;
      const sourceURL = uiLocation.uiSourceCode.url();
      const scriptId = uiLocation.uiSourceCode.canonicalScriptId();
      const isHit = selectedUILocation !== null && locations.some((location) => location.uiLocation.id() === selectedUILocation.id());
      const numBreakpointsOnLine = locationIdsByLineId.get(uiLocation.lineId()).size;
      const showColumn = numBreakpointsOnLine > 1;
      const locationText = uiLocation.lineAndColumnText(showColumn);
      const contentData = content[idx];
      const codeSnippet = contentData instanceof TextUtils.WasmDisassembly.WasmDisassembly ? contentData.lines[contentData.bytecodeOffsetToLineNumber(uiLocation.columnNumber ?? 0)] ?? "" : contentData.textObj.lineAt(uiLocation.lineNumber);
      if (isHit && this.#collapsedFiles.has(sourceURL)) {
        this.#collapsedFiles.delete(sourceURL);
        this.#saveSettings();
      }
      const expanded = !this.#collapsedFiles.has(sourceURL);
      const status = this.#getBreakpointState(fstLocation.breakpoint);
      const { type, hoverText } = this.#getBreakpointTypeAndDetails(fstLocation.breakpoint);
      const item2 = {
        id: fstLocation.breakpoint.breakpointStorageId(),
        location: locationText,
        codeSnippet,
        isHit,
        status,
        type,
        hoverText
      };
      this.#breakpointItemToLocationMap.set(item2, locations);
      let group = scriptIdToGroup.get(scriptId);
      if (group) {
        group.breakpointItems.push(item2);
        group.expanded ||= expanded;
      } else {
        const editable = this.#breakpointManager.supportsConditionalBreakpoints(uiLocation.uiSourceCode);
        group = {
          url: sourceURL,
          name: uiLocation.uiSourceCode.displayName(),
          editable,
          expanded,
          breakpointItems: [item2]
        };
        scriptIdToGroup.set(scriptId, group);
      }
    }
    return {
      breakpointsActive,
      pauseOnCaughtExceptions,
      pauseOnUncaughtExceptions,
      groups: Array.from(scriptIdToGroup.values())
    };
  }
  #onBreakpointAdded(event) {
    const breakpoint = event.data.breakpoint;
    const isNewBreakpoint = !this.#knownBreakpoints.has(breakpoint);
    this.#knownBreakpoints.add(breakpoint);
    if (isNewBreakpoint && breakpoint.origin === Breakpoints.BreakpointManager.BreakpointOrigin.USER_ACTION && this.#collapsedFiles.has(breakpoint.url())) {
      this.#collapsedFiles.delete(breakpoint.url());
      this.#saveSettings();
    }
    return this.update();
  }
  #onBreakpointRemoved(event) {
    const breakpoint = event.data.breakpoint;
    if (breakpoint.getIsRemoved() && this.#collapsedFiles.has(breakpoint.url())) {
      const locations = Breakpoints.BreakpointManager.BreakpointManager.instance().allBreakpointLocations();
      const otherBreakpointsOnSameFileExist = locations.some((location) => location.breakpoint.url() === breakpoint.url());
      if (!otherBreakpointsOnSameFileExist) {
        this.#collapsedFiles.delete(breakpoint.url());
        this.#saveSettings();
      }
    }
    return this.update();
  }
  #saveSettings() {
    this.#collapsedFilesSettings.set(Array.from(this.#collapsedFiles.values()));
  }
  #getBreakpointTypeAndDetails(breakpoint) {
    const condition = breakpoint.condition();
    if (!condition) {
      return { type: SDK2.DebuggerModel.BreakpointType.REGULAR_BREAKPOINT };
    }
    if (breakpoint.isLogpoint()) {
      return { type: SDK2.DebuggerModel.BreakpointType.LOGPOINT, hoverText: condition };
    }
    return { type: SDK2.DebuggerModel.BreakpointType.CONDITIONAL_BREAKPOINT, hoverText: condition };
  }
  #getLocationsForBreakpointItem(breakpointItem) {
    const locations = this.#breakpointItemToLocationMap.get(breakpointItem);
    assertNotNullOrUndefined2(locations);
    return locations;
  }
  async #getHitUILocation() {
    const details = UI4.Context.Context.instance().flavor(SDK2.DebuggerModel.DebuggerPausedDetails);
    if (details?.callFrames.length) {
      return await Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().rawLocationToUILocation(
        details.callFrames[0].location()
      );
    }
    return null;
  }
  #getBreakpointLocations() {
    const locations = this.#breakpointManager.allBreakpointLocations().filter(
      (breakpointLocation) => breakpointLocation.uiLocation.uiSourceCode.project().type() !== Workspace.Workspace.projectTypes.Debugger
    );
    locations.sort((item1, item2) => item1.uiLocation.compareTo(item2.uiLocation));
    const result = [];
    let lastBreakpoint = null;
    let lastLocation = null;
    for (const location of locations) {
      if (location.breakpoint !== lastBreakpoint || lastLocation && location.uiLocation.compareTo(lastLocation)) {
        result.push(location);
        lastBreakpoint = location.breakpoint;
        lastLocation = location.uiLocation;
      }
    }
    return result;
  }
  #groupBreakpointLocationsById(breakpointLocations) {
    const map = Map.groupBy(breakpointLocations, (loc) => loc.breakpoint.breakpointStorageId());
    return Array.from(map.values());
  }
  #getLocationIdsByLineId(locationsGroupedById) {
    const result = new Platform2.MapUtilities.Multimap();
    for (const locations of locationsGroupedById) {
      const breakpoint = locations[0].breakpoint;
      const uiLocation = breakpoint.getClosestResolvedLocation() || locations[0].uiLocation;
      result.set(uiLocation.lineId(), breakpoint.breakpointStorageId());
    }
    return result;
  }
  #getBreakpointState(breakpoint) {
    return breakpoint.enabled() ? "ENABLED" /* ENABLED */ : "DISABLED" /* DISABLED */;
  }
  #getContent(locationsGroupedById) {
    return Promise.all(locationsGroupedById.map(async (locations) => {
      const fstLocation = locations[0];
      const uiLocation = fstLocation.breakpoint.getClosestResolvedLocation() || fstLocation.uiLocation;
      const contentData = await uiLocation.uiSourceCode.requestContentData({ cachedWasmOnly: true });
      return TextUtils.ContentData.ContentData.contentDataOrEmpty(contentData);
    }));
  }
};
var DEFAULT_VIEW3 = (input, _output, target) => {
  render3(html4`
    <style>${breakpointsView_css_default}</style>
    <div jslog=${VisualLogging3.section("sources.js-breakpoints")} id="devtools-breakpoint-view">
      <div class='pause-on-uncaught-exceptions'
          tabindex='0'
          @click=${input.clickHandler}
          @keydown=${input.keyDownHandler}
          role='checkbox'
          aria-checked=${input.pauseOnUncaughtExceptions}
          data-first-pause>
        <devtools-checkbox class='small' tabindex=-1 .checked=${input.pauseOnUncaughtExceptions} @change=${input.onPauseOnUncaughtExceptionsStateChanged} jslog=${VisualLogging3.toggle("pause-uncaught").track({ change: true })}>${i18nString3(UIStrings3.pauseOnUncaughtExceptions)}</devtools-checkbox>
      </div>
      <div class='pause-on-caught-exceptions'
            tabindex='-1'
            @click=${input.clickHandler}
            @keydown=${input.keyDownHandler}
            role='checkbox'
            aria-checked=${input.pauseOnCaughtExceptions}
            data-last-pause>
        <devtools-checkbox data-pause-on-caught-checkbox class='small' tabindex=-1 .checked=${input.pauseOnCaughtExceptions} @change=${input.onPauseOnCaughtExceptionsStateChanged} jslog=${VisualLogging3.toggle("pause-on-caught-exception").track({ change: true })}>${i18nString3(UIStrings3.pauseOnCaughtExceptions)}</devtools-checkbox>
      </div>
      <div role=tree>
        ${repeat(
    input.breakpointGroups,
    (group) => group.url,
    (group, groupIndex) => html4`
            <details class=${classMap({ active: input.breakpointsActive })}
                  ?data-first-group=${groupIndex === 0}
                  ?data-last-group=${groupIndex === input.breakpointGroups.length - 1}
                  role=group
                  aria-label=${group.name}
                  aria-description=${group.url}
                  ?open=${live(group.expanded)}
                  @toggle=${input.groupToggleHandler.bind(void 0, group)}>
              <summary @contextmenu=${input.groupContextMenuHandler.bind(void 0, group)}
                      tabindex='-1'
                      @keydown=${input.keyDownHandler}
                      @click=${input.clickHandler}>
                <span class='group-header' aria-hidden=true>
                  <span class='group-icon-or-disable'>
                    <devtools-icon name="file-script"></devtools-icon>
                    <devtools-checkbox class='group-checkbox small'
                          aria-label=''
                          .checked=${group.breakpointItems.some((item2) => item2.status === "ENABLED" /* ENABLED */)}
                          @change=${input.groupCheckboxToggled.bind(void 0, group)}
                          tabindex=-1
                          jslog=${VisualLogging3.toggle("breakpoint-group").track({ change: true })}></devtools-checkbox>
                  </span>
                  <span class='group-header-title' title=${group.url}>
                    ${group.name}
                    <span class='group-header-differentiator'>
                      ${input.urlToDifferentiatingPath.get(group.url)}
                    </span>
                  </span>
                </span>
                <span class='group-hover-actions'>
                  <button data-remove-breakpoint
                          @click=${input.removeAllBreakpointsInFileClickHandler.bind(void 0, group.breakpointItems)}
                          title=${i18nString3(UIStrings3.removeAllBreakpointsInFile)}
                          aria-label=${i18nString3(UIStrings3.removeAllBreakpointsInFile)}
                          jslog=${VisualLogging3.action("remove-breakpoint").track({ click: true })}>
                    <devtools-icon name="bin"></devtools-icon>
                  </button>
                </span>
              </summary>
            ${repeat(
      group.breakpointItems,
      (item2) => item2.id,
      (item2, itemIndex) => html4`
                <div class=${classMap({
        "breakpoint-item": true,
        hit: item2.isHit,
        "conditional-breakpoint": item2.type === SDK2.DebuggerModel.BreakpointType.CONDITIONAL_BREAKPOINT,
        logpoint: item2.type === SDK2.DebuggerModel.BreakpointType.LOGPOINT
      })}
                    ?data-first-breakpoint=${itemIndex === 0}
                    ?data-last-breakpoint=${itemIndex === group.breakpointItems.length - 1}
                    aria-label=${ifDefined(input.itemDetails.get(item2.id)?.itemDescription)}
                    role=treeitem
                    tabindex='-1'
                    @contextmenu=${input.itemContextMenuHandler.bind(void 0, item2, group.editable)}
                    @click=${input.itemClickHandler}
                    @keydown=${input.keyDownHandler}>
                  <span class='type-indicator'></span>
                  <devtools-checkbox
                        aria-label=${item2.location}
                        class='small'
                        ?indeterminate=${item2.status === "INDETERMINATE" /* INDETERMINATE */}
                        .checked=${item2.status === "ENABLED" /* ENABLED */}
                        @change=${input.itemCheckboxToggled.bind(void 0, item2)}
                        tabindex=-1
                        jslog=${VisualLogging3.toggle("breakpoint").track({ change: true })}></devtools-checkbox>
                  <span class='code-snippet' @click=${input.itemSnippetClickHandler.bind(void 0, item2)}
                          title=${ifDefined(input.itemDetails.get(item2.id)?.codeSnippetTooltip)}
                          jslog=${VisualLogging3.action("sources.jump-to-breakpoint").track({ click: true })}>${input.itemDetails.get(item2.id)?.codeSnippet}</span>
                  <span class='breakpoint-item-location-or-actions'>
                    ${group.editable ? html4`
                          <button data-edit-breakpoint @click=${input.itemEditClickHandler.bind(void 0, item2)}
                                  title=${item2.type === SDK2.DebuggerModel.BreakpointType.LOGPOINT ? i18nString3(UIStrings3.editLogpoint) : i18nString3(UIStrings3.editCondition)}
                                  jslog=${VisualLogging3.action("edit-breakpoint").track({ click: true })}>
                            <devtools-icon name="edit"></devtools-icon>
                          </button>` : Lit.nothing}
                    <button data-remove-breakpoint
                            @click=${input.itemRemoveClickHandler.bind(void 0, item2)}
                            title=${i18nString3(UIStrings3.removeBreakpoint)}
                            aria-label=${i18nString3(UIStrings3.removeBreakpoint)}
                            jslog=${VisualLogging3.action("remove-breakpoint").track({ click: true })}>
                      <devtools-icon name="bin"></devtools-icon>
                    </button>
                    <span class='location'>${item2.location}</span>
                  </span>
                </div>`
    )}
            </details>`
  )}
      </div>
    </div>`, target);
};
var BreakpointsView = class _BreakpointsView extends UI4.Widget.VBox {
  #view;
  #controller;
  static instance({ forceNew } = { forceNew: false }) {
    if (!breakpointsViewInstance || forceNew) {
      breakpointsViewInstance = new _BreakpointsView(void 0);
    }
    return breakpointsViewInstance;
  }
  constructor(element, view = DEFAULT_VIEW3) {
    super(element, { useShadowDom: true });
    this.#view = view;
    this.#controller = BreakpointsSidebarController.instance();
    void this.#controller.update();
  }
  #pauseOnUncaughtExceptions = false;
  #pauseOnCaughtExceptions = false;
  #breakpointsActive = true;
  #breakpointGroups = [];
  #urlToDifferentiatingPath = /* @__PURE__ */ new Map();
  #breakpointItemDetails = /* @__PURE__ */ new Map();
  set data(data) {
    this.#pauseOnUncaughtExceptions = data.pauseOnUncaughtExceptions;
    this.#pauseOnCaughtExceptions = data.pauseOnCaughtExceptions;
    this.#breakpointsActive = data.breakpointsActive;
    this.#breakpointGroups = data.groups;
    this.#breakpointItemDetails = /* @__PURE__ */ new Map();
    const titleInfos = [];
    for (const group of data.groups) {
      titleInfos.push({ name: group.name, url: group.url });
      for (const item2 of group.breakpointItems) {
        this.#breakpointItemDetails.set(item2.id, {
          itemDescription: this.#getBreakpointItemDescription(item2),
          codeSnippet: Platform2.StringUtilities.trimEndWithMaxLength(item2.codeSnippet, MAX_SNIPPET_LENGTH),
          codeSnippetTooltip: this.#getCodeSnippetTooltip(item2.type, item2.hoverText)
        });
      }
    }
    this.#urlToDifferentiatingPath = getDifferentiatingPathMap(titleInfos);
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  performUpdate() {
    const input = {
      clickHandler: this.#clickHandler.bind(this),
      keyDownHandler: this.#keyDownHandler.bind(this),
      pauseOnUncaughtExceptions: this.#pauseOnUncaughtExceptions,
      onPauseOnUncaughtExceptionsStateChanged: this.#onPauseOnUncaughtExceptionsStateChanged.bind(this),
      pauseOnCaughtExceptions: this.#pauseOnCaughtExceptions,
      onPauseOnCaughtExceptionsStateChanged: this.#onPauseOnCaughtExceptionsStateChanged.bind(this),
      breakpointGroups: this.#breakpointGroups,
      breakpointsActive: this.#breakpointsActive,
      groupContextMenuHandler: this.#groupContextMenuHandler.bind(this),
      groupToggleHandler: this.#groupToggleHandler.bind(this),
      groupClickHandler: this.#groupClickHandler.bind(this),
      groupCheckboxToggled: this.#groupCheckboxToggled.bind(this),
      urlToDifferentiatingPath: this.#urlToDifferentiatingPath,
      removeAllBreakpointsInFileClickHandler: this.#removeAllBreakpointsInFileClickHandler.bind(this),
      itemDetails: this.#breakpointItemDetails,
      itemContextMenuHandler: this.#itemContextMenuHandler.bind(this),
      itemClickHandler: this.#itemClickHandler.bind(this),
      itemSnippetClickHandler: this.#itemSnippetClickHandler.bind(this),
      itemCheckboxToggled: this.#onCheckboxToggled.bind(this),
      itemEditClickHandler: this.#itemEditClickHandler.bind(this),
      itemRemoveClickHandler: this.#itemRemoveClickHandler.bind(this)
    };
    this.#view(input, void 0, this.contentElement);
    if (this.contentElement.querySelector('[tabindex="0"]') === null) {
      const element = this.contentElement.querySelector("[data-first-pause]");
      element?.setAttribute("tabindex", "0");
    }
  }
  #clickHandler(event) {
    const currentTarget = event.currentTarget;
    this.#setSelected(currentTarget);
    event.consume();
  }
  #groupContextMenuHandler(group, event) {
    this.#onBreakpointGroupContextMenu(event, group);
    event.consume();
  }
  #groupToggleHandler(group, event) {
    const htmlDetails = event.target;
    group.expanded = htmlDetails.open;
    void this.#controller.expandedStateChanged(group.url, group.expanded);
  }
  #groupClickHandler(event) {
    const selected = event.currentTarget;
    this.#setSelected(selected);
    Host2.userMetrics.actionTaken(Host2.UserMetrics.Action.BreakpointGroupExpandedStateChanged);
    event.consume();
  }
  #groupCheckboxToggled(group, event) {
    Host2.userMetrics.actionTaken(Host2.UserMetrics.Action.BreakpointsInFileCheckboxToggled);
    const element = event.target;
    const updatedStatus = element.checked ? "ENABLED" /* ENABLED */ : "DISABLED" /* DISABLED */;
    const itemsToUpdate = group.breakpointItems.filter((item2) => item2.status !== updatedStatus);
    itemsToUpdate.forEach((item2) => {
      this.#controller.breakpointStateChanged(item2, element.checked);
    });
    event.consume();
  }
  #removeAllBreakpointsInFileClickHandler(items, event) {
    Host2.userMetrics.actionTaken(Host2.UserMetrics.Action.BreakpointsInFileRemovedFromRemoveButton);
    void this.#controller.breakpointsRemoved(items);
    event.consume();
  }
  #itemContextMenuHandler(item2, editable, event) {
    this.#onBreakpointEntryContextMenu(event, item2, editable);
    event.consume();
  }
  #itemClickHandler(event) {
    const target = event.currentTarget;
    this.#setSelected(target);
    event.consume();
  }
  #itemSnippetClickHandler(item2, event) {
    void this.#controller.jumpToSource(item2);
    event.consume();
  }
  #itemEditClickHandler(item2, event) {
    void this.#controller.breakpointEdited(
      item2,
      true
      /* editButtonClicked */
    );
    event.consume();
  }
  #itemRemoveClickHandler(item2, event) {
    Host2.userMetrics.actionTaken(Host2.UserMetrics.Action.BreakpointRemovedFromRemoveButton);
    void this.#controller.breakpointsRemoved([item2]);
    event.consume();
  }
  #keyDownHandler(event) {
    if (!event.target || !(event.target instanceof HTMLElement)) {
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.consume(true);
      this.#handleHomeOrEndKey(event.key);
      return;
    }
    if (Platform2.KeyboardUtilities.keyIsArrowKey(event.key)) {
      event.consume(true);
      this.#handleArrowKey(event.key, event.target);
      return;
    }
    if (Platform2.KeyboardUtilities.isEnterOrSpaceKey(event)) {
      const currentTarget = event.currentTarget;
      this.#setSelected(currentTarget);
      const checkbox = currentTarget.querySelector("devtools-checkbox");
      if (checkbox) {
        checkbox.click();
      }
      event.consume();
    }
  }
  #setSelected(element) {
    if (!element) {
      return;
    }
    const prevSelected = this.contentElement.querySelector('[tabindex="0"]');
    prevSelected?.setAttribute("tabindex", "-1");
    element.setAttribute("tabindex", "0");
    element.focus();
  }
  #handleArrowKey(key, target) {
    const setGroupExpandedState = (detailsElement, expanded) => {
      if (expanded) {
        detailsElement.setAttribute("open", "");
      } else {
        detailsElement.removeAttribute("open");
      }
    };
    const nextNode = findNextNodeForKeyboardNavigation(target, key, setGroupExpandedState);
    this.#setSelected(nextNode);
  }
  #handleHomeOrEndKey(key) {
    if (key === "Home") {
      const pauseOnExceptionsNode = this.contentElement.querySelector("[data-first-pause]");
      this.#setSelected(pauseOnExceptionsNode);
      return;
    }
    if (key === "End") {
      const numGroups = this.#breakpointGroups.length;
      if (numGroups === 0) {
        const lastPauseOnExceptionsNode = this.contentElement.querySelector("[data-last-pause]");
        this.#setSelected(lastPauseOnExceptionsNode);
        return;
      }
      const lastGroupIndex = numGroups - 1;
      const lastGroup = this.#breakpointGroups[lastGroupIndex];
      if (lastGroup.expanded) {
        const lastBreakpointItem = this.contentElement.querySelector("[data-last-group] > [data-last-breakpoint]");
        this.#setSelected(lastBreakpointItem);
        return;
      }
      const lastGroupSummaryElement = this.contentElement.querySelector("[data-last-group] > summary");
      this.#setSelected(lastGroupSummaryElement);
    }
  }
  #onBreakpointGroupContextMenu(event, breakpointGroup) {
    const { breakpointItems } = breakpointGroup;
    const menu = new UI4.ContextMenu.ContextMenu(event);
    menu.defaultSection().appendItem(i18nString3(UIStrings3.removeAllBreakpointsInFile), () => {
      Host2.userMetrics.actionTaken(Host2.UserMetrics.Action.BreakpointsInFileRemovedFromContextMenu);
      void this.#controller.breakpointsRemoved(breakpointItems);
    }, { jslogContext: "remove-file-breakpoints" });
    const otherGroups = this.#breakpointGroups.filter((group) => group !== breakpointGroup);
    menu.defaultSection().appendItem(i18nString3(UIStrings3.removeOtherBreakpoints), () => {
      const breakpointItems2 = otherGroups.map(({ breakpointItems: breakpointItems3 }) => breakpointItems3).flat();
      void this.#controller.breakpointsRemoved(breakpointItems2);
    }, { disabled: otherGroups.length === 0, jslogContext: "remove-other-breakpoints" });
    menu.defaultSection().appendItem(i18nString3(UIStrings3.removeAllBreakpoints), () => {
      const breakpointItems2 = this.#breakpointGroups.map(({ breakpointItems: breakpointItems3 }) => breakpointItems3).flat();
      void this.#controller.breakpointsRemoved(breakpointItems2);
    }, { jslogContext: "remove-all-breakpoints" });
    const notEnabledItems = breakpointItems.filter((breakpointItem) => breakpointItem.status !== "ENABLED" /* ENABLED */);
    menu.debugSection().appendItem(i18nString3(UIStrings3.enableAllBreakpointsInFile), () => {
      Host2.userMetrics.actionTaken(Host2.UserMetrics.Action.BreakpointsInFileEnabledDisabledFromContextMenu);
      for (const breakpointItem of notEnabledItems) {
        this.#controller.breakpointStateChanged(breakpointItem, true);
      }
    }, { disabled: notEnabledItems.length === 0, jslogContext: "enable-file-breakpoints" });
    const notDisabledItems = breakpointItems.filter((breakpointItem) => breakpointItem.status !== "DISABLED" /* DISABLED */);
    menu.debugSection().appendItem(i18nString3(UIStrings3.disableAllBreakpointsInFile), () => {
      Host2.userMetrics.actionTaken(Host2.UserMetrics.Action.BreakpointsInFileEnabledDisabledFromContextMenu);
      for (const breakpointItem of notDisabledItems) {
        this.#controller.breakpointStateChanged(breakpointItem, false);
      }
    }, { disabled: notDisabledItems.length === 0, jslogContext: "disable-file-breakpoints" });
    menu.viewSection().appendItem(i18nString3(UIStrings3.collapseAll), () => {
      for (const group of this.#breakpointGroups) {
        if (group.expanded) {
          group.expanded = false;
          this.#controller.expandedStateChanged(group.url, false);
        }
      }
      this.requestUpdate();
    }, { disabled: this.#breakpointGroups.every((group) => !group.expanded), jslogContext: "collapse-all" });
    void menu.show();
  }
  #onBreakpointEntryContextMenu(event, breakpointItem, editable) {
    const items = this.#breakpointGroups.map(({ breakpointItems }) => breakpointItems).flat();
    const otherItems = items.filter((item2) => item2 !== breakpointItem);
    const menu = new UI4.ContextMenu.ContextMenu(event);
    const editBreakpointText = breakpointItem.type === SDK2.DebuggerModel.BreakpointType.LOGPOINT ? i18nString3(UIStrings3.editLogpoint) : i18nString3(UIStrings3.editCondition);
    menu.revealSection().appendItem(i18nString3(UIStrings3.revealLocation), () => {
      void this.#controller.jumpToSource(breakpointItem);
    }, { jslogContext: "jump-to-breakpoint" });
    menu.editSection().appendItem(editBreakpointText, () => {
      void this.#controller.breakpointEdited(
        breakpointItem,
        false
        /* editButtonClicked */
      );
    }, { disabled: !editable, jslogContext: "edit-breakpoint" });
    menu.defaultSection().appendItem(
      i18nString3(UIStrings3.enableAllBreakpoints),
      items.forEach.bind(items, (item2) => this.#controller.breakpointStateChanged(item2, true)),
      {
        disabled: items.every((item2) => item2.status === "ENABLED" /* ENABLED */),
        jslogContext: "enable-all-breakpoints"
      }
    );
    menu.defaultSection().appendItem(
      i18nString3(UIStrings3.disableAllBreakpoints),
      items.forEach.bind(items, (item2) => this.#controller.breakpointStateChanged(item2, false)),
      {
        disabled: items.every((item2) => item2.status === "DISABLED" /* DISABLED */),
        jslogContext: "disable-all-breakpoints"
      }
    );
    menu.footerSection().appendItem(i18nString3(UIStrings3.removeBreakpoint), () => {
      Host2.userMetrics.actionTaken(Host2.UserMetrics.Action.BreakpointRemovedFromContextMenu);
      void this.#controller.breakpointsRemoved([breakpointItem]);
    }, { jslogContext: "remove-breakpoint" });
    menu.footerSection().appendItem(i18nString3(UIStrings3.removeOtherBreakpoints), () => {
      void this.#controller.breakpointsRemoved(otherItems);
    }, { disabled: otherItems.length === 0, jslogContext: "remove-other-breakpoints" });
    menu.footerSection().appendItem(i18nString3(UIStrings3.removeAllBreakpoints), () => {
      const breakpointItems = this.#breakpointGroups.map(({ breakpointItems: breakpointItems2 }) => breakpointItems2).flat();
      void this.#controller.breakpointsRemoved(breakpointItems);
    }, { jslogContext: "remove-all-breakpoints" });
    void menu.show();
  }
  #getCodeSnippetTooltip(type, hoverText) {
    switch (type) {
      case SDK2.DebuggerModel.BreakpointType.REGULAR_BREAKPOINT:
        return void 0;
      case SDK2.DebuggerModel.BreakpointType.CONDITIONAL_BREAKPOINT:
        assertNotNullOrUndefined2(hoverText);
        return i18nString3(UIStrings3.conditionCode, { PH1: hoverText });
      case SDK2.DebuggerModel.BreakpointType.LOGPOINT:
        assertNotNullOrUndefined2(hoverText);
        return i18nString3(UIStrings3.logpointCode, { PH1: hoverText });
    }
  }
  #getBreakpointItemDescription(breakpointItem) {
    let checkboxDescription;
    switch (breakpointItem.status) {
      case "ENABLED" /* ENABLED */:
        checkboxDescription = i18nString3(UIStrings3.checked);
        break;
      case "DISABLED" /* DISABLED */:
        checkboxDescription = i18nString3(UIStrings3.unchecked);
        break;
      case "INDETERMINATE" /* INDETERMINATE */:
        checkboxDescription = i18nString3(UIStrings3.indeterminate);
        break;
    }
    if (!breakpointItem.isHit) {
      return checkboxDescription;
    }
    return i18nString3(UIStrings3.breakpointHit, { PH1: checkboxDescription });
  }
  #onCheckboxToggled(item2, event) {
    const element = event.target;
    this.#controller.breakpointStateChanged(item2, element.checked);
  }
  #onPauseOnCaughtExceptionsStateChanged(e) {
    const { checked } = e.target;
    this.#controller.setPauseOnCaughtExceptions(checked);
  }
  #onPauseOnUncaughtExceptionsStateChanged(e) {
    const { checked } = e.target;
    this.#controller.setPauseOnUncaughtExceptions(checked);
  }
};

// ../../front_end/panels/sources/CallStackSidebarPane.ts
var CallStackSidebarPane_exports = {};
__export(CallStackSidebarPane_exports, {
  ActionDelegate: () => ActionDelegate5,
  CallStackSidebarPane: () => CallStackSidebarPane,
  DEFAULT_VIEW: () => DEFAULT_VIEW10,
  Item: () => Item,
  convertMissingDebugInfo: () => convertMissingDebugInfo,
  defaultMaxAsyncStackChainDepth: () => defaultMaxAsyncStackChainDepth
});
import "../../ui/kit/kit.js";
import * as Common17 from "../../core/common/common.js";
import * as Host10 from "../../core/host/host.js";
import * as i18n37 from "../../core/i18n/i18n.js";
import * as Platform14 from "../../core/platform/platform.js";
import * as Bindings11 from "../../models/bindings/bindings.js";
import * as Persistence11 from "../../models/persistence/persistence.js";
import * as StackTrace5 from "../../models/stack_trace/stack_trace.js";
import * as Workspace25 from "../../models/workspace/workspace.js";
import * as UI18 from "../../ui/legacy/legacy.js";
import { Directives as Directives5, html as html19, nothing as nothing12, render as render15 } from "../../ui/lit/lit.js";
import * as VisualLogging13 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/sources/callStackSidebarPane.css.js
var callStackSidebarPane_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.call-frame-warnings-message {
  position: relative;
  text-align: center;
  font-style: italic;
  padding: var(--sys-size-3);
  line-height: var(--sys-typescale-body4-line-height);
  color: var(--sys-color-on-surface-yellow);
  background-color: var(--sys-color-surface-yellow);
}

.ignore-listed-message {
  padding: var(--sys-size-1);
}

.ignore-listed-checkbox {
  color: var(--sys-color-token-subtle);
  display: flex;
  max-width: 100%;
}

.show-more-message > .link {
  margin-left: var(--sys-size-3);
}

.show-more-message {
  text-align: center;
  font-style: italic;
  padding: var(--sys-size-3);
  border-top: var(--sys-size-1) solid var(--sys-color-divider);
}

.call-frame-list {
  overflow-y: auto;
}

.call-frame-item {
  /* Split the space between min-height (--sys-size-10) and --sys-typescale-body4-line-height
     evenly into top and bottom padding. */
  --call-frame-padding-block: calc((var(--sys-size-10) - var(--sys-typescale-body4-line-height)) / 2);

  padding: var(--call-frame-padding-block) var(--sys-size-5) var(--call-frame-padding-block) var(--sys-size-9);
  position: relative;
  min-height: var(--sys-size-10);
  line-height: var(--sys-typescale-body4-line-height);
  display: flex;
  flex-wrap: wrap;
}

.call-frame-title-text {
  text-overflow: ellipsis;
  overflow: hidden;
}

.async-header + .call-frame-item {
  border-top: 0;
}

.call-frame-item:not(.async-header) {
  border-top: var(--sys-size-1) solid var(--sys-color-divider);
}

.call-frame-item-title,
.call-frame-location {
  display: flex;
  white-space: nowrap;
}

.async-header .call-frame-item-title {
  font-weight: bold;
  color: var(--sys-color-on-surface);
  background-color: var(--sys-color-cdt-base-container);
  margin-left: calc(-1 * var(--sys-size-3));
  padding: 0 var(--sys-size-3);
  z-index: 1;
}

.call-frame-item:focus-visible,
.call-frame-item.async-header:focus-visible .call-frame-item-title {
  background-color: var(--sys-color-tonal-container);
}

.call-frame-item:not(.async-header):hover {
  background-color: var(--sys-color-state-hover-on-subtle);
}

.call-frame-location {
  color: var(--sys-color-token-subtle);
  margin-left: auto;
  padding: 0 var(--sys-size-6) 0 var(--sys-size-5);
}

.async-header::before {
  content: " ";
  width: 100%;
  border-top: var(--sys-size-1) solid var(--sys-color-divider);
  margin-top: var(--sys-size-5);
  position: absolute;
  left: 0;
}

.ignore-listed-call-frame {
  opacity: 60%;
  font-style: italic;
}

.selected-call-frame-icon {
  display: none;
  position: absolute;
  /* Center the small icon (--sys-size-7) within the single-line .call-frame-item padding box
     (--sys-size-10), keeping it aligned on the first line of wrapped rows. */
  top: calc((var(--sys-size-10) - var(--sys-size-7)) / 2);
  left: var(--sys-size-3);
}

.call-frame-item.selected .selected-call-frame-icon {
  display: block;
}

.call-frame-warning-icon {
  display: block;
  position: absolute;
  /* Center the small icon (--sys-size-7) within the single-line .call-frame-item padding box
     (--sys-size-10), keeping it aligned on the first line of wrapped rows. */
  top: calc((var(--sys-size-10) - var(--sys-size-7)) / 2);
  right: var(--sys-size-3);
}

.call-frame-warnings-message .call-frame-warning-icon {
  top: 50%;
  transform: translateY(-50%);
}

@media (forced-colors: active) {
  .call-frame-item:focus-visible,
  .call-frame-item:not(.async-header):hover {
    forced-color-adjust: none;
    background-color: Highlight;
  }

  .call-frame-item:focus-visible *,
  .call-frame-item:not(.async-header):hover * {
    color: HighlightText;
  }
}

/*# sourceURL=${import.meta.resolve("./callStackSidebarPane.css")} */`;

// ../../front_end/panels/sources/SourcesPanel.ts
var SourcesPanel_exports = {};
__export(SourcesPanel_exports, {
  ActionDelegate: () => ActionDelegate4,
  DEFAULT_VIEW: () => DEFAULT_VIEW9,
  DebuggerLocationRevealer: () => DebuggerLocationRevealer,
  DebuggerPausedDetailsRevealer: () => DebuggerPausedDetailsRevealer,
  QUICK_SOURCE_DEFAULT_VIEW: () => QUICK_SOURCE_DEFAULT_VIEW,
  QuickSourceView: () => QuickSourceView,
  RevealingActionDelegate: () => RevealingActionDelegate,
  SourcesPanel: () => SourcesPanel,
  UILocationRangeRevealer: () => UILocationRangeRevealer,
  UILocationRevealer: () => UILocationRevealer,
  UISourceCodeRevealer: () => UISourceCodeRevealer,
  lastModificationTimeout: () => lastModificationTimeout,
  minToolbarWidth: () => minToolbarWidth
});
import "../../ui/legacy/legacy.js";
import * as Common16 from "../../core/common/common.js";
import * as Host9 from "../../core/host/host.js";
import * as i18n35 from "../../core/i18n/i18n.js";
import * as Platform13 from "../../core/platform/platform.js";
import * as Root2 from "../../core/root/root.js";
import * as SDK13 from "../../core/sdk/sdk.js";

// gen/front_end/generated/protocol.ts
var Accessibility;
((Accessibility2) => {
  let AXValueType;
  ((AXValueType2) => {
    AXValueType2["Boolean"] = "boolean";
    AXValueType2["Tristate"] = "tristate";
    AXValueType2["BooleanOrUndefined"] = "booleanOrUndefined";
    AXValueType2["Idref"] = "idref";
    AXValueType2["IdrefList"] = "idrefList";
    AXValueType2["Integer"] = "integer";
    AXValueType2["Node"] = "node";
    AXValueType2["NodeList"] = "nodeList";
    AXValueType2["Number"] = "number";
    AXValueType2["String"] = "string";
    AXValueType2["ComputedString"] = "computedString";
    AXValueType2["Token"] = "token";
    AXValueType2["TokenList"] = "tokenList";
    AXValueType2["DomRelation"] = "domRelation";
    AXValueType2["Role"] = "role";
    AXValueType2["InternalRole"] = "internalRole";
    AXValueType2["ValueUndefined"] = "valueUndefined";
  })(AXValueType = Accessibility2.AXValueType || (Accessibility2.AXValueType = {}));
  let AXValueSourceType;
  ((AXValueSourceType2) => {
    AXValueSourceType2["Attribute"] = "attribute";
    AXValueSourceType2["Implicit"] = "implicit";
    AXValueSourceType2["Style"] = "style";
    AXValueSourceType2["Contents"] = "contents";
    AXValueSourceType2["Placeholder"] = "placeholder";
    AXValueSourceType2["RelatedElement"] = "relatedElement";
  })(AXValueSourceType = Accessibility2.AXValueSourceType || (Accessibility2.AXValueSourceType = {}));
  let AXValueNativeSourceType;
  ((AXValueNativeSourceType2) => {
    AXValueNativeSourceType2["Description"] = "description";
    AXValueNativeSourceType2["Figcaption"] = "figcaption";
    AXValueNativeSourceType2["Label"] = "label";
    AXValueNativeSourceType2["Labelfor"] = "labelfor";
    AXValueNativeSourceType2["Labelwrapped"] = "labelwrapped";
    AXValueNativeSourceType2["Legend"] = "legend";
    AXValueNativeSourceType2["Rubyannotation"] = "rubyannotation";
    AXValueNativeSourceType2["Tablecaption"] = "tablecaption";
    AXValueNativeSourceType2["Title"] = "title";
    AXValueNativeSourceType2["Other"] = "other";
  })(AXValueNativeSourceType = Accessibility2.AXValueNativeSourceType || (Accessibility2.AXValueNativeSourceType = {}));
  let AXPropertyName;
  ((AXPropertyName2) => {
    AXPropertyName2["Actions"] = "actions";
    AXPropertyName2["Busy"] = "busy";
    AXPropertyName2["Disabled"] = "disabled";
    AXPropertyName2["Editable"] = "editable";
    AXPropertyName2["Focusable"] = "focusable";
    AXPropertyName2["Focused"] = "focused";
    AXPropertyName2["Hidden"] = "hidden";
    AXPropertyName2["HiddenRoot"] = "hiddenRoot";
    AXPropertyName2["Invalid"] = "invalid";
    AXPropertyName2["Keyshortcuts"] = "keyshortcuts";
    AXPropertyName2["Settable"] = "settable";
    AXPropertyName2["Roledescription"] = "roledescription";
    AXPropertyName2["Live"] = "live";
    AXPropertyName2["Atomic"] = "atomic";
    AXPropertyName2["Relevant"] = "relevant";
    AXPropertyName2["Root"] = "root";
    AXPropertyName2["Autocomplete"] = "autocomplete";
    AXPropertyName2["HasPopup"] = "hasPopup";
    AXPropertyName2["Level"] = "level";
    AXPropertyName2["Multiselectable"] = "multiselectable";
    AXPropertyName2["Orientation"] = "orientation";
    AXPropertyName2["Multiline"] = "multiline";
    AXPropertyName2["Readonly"] = "readonly";
    AXPropertyName2["Required"] = "required";
    AXPropertyName2["Valuemin"] = "valuemin";
    AXPropertyName2["Valuemax"] = "valuemax";
    AXPropertyName2["Valuetext"] = "valuetext";
    AXPropertyName2["Checked"] = "checked";
    AXPropertyName2["Expanded"] = "expanded";
    AXPropertyName2["Modal"] = "modal";
    AXPropertyName2["Pressed"] = "pressed";
    AXPropertyName2["Selected"] = "selected";
    AXPropertyName2["Activedescendant"] = "activedescendant";
    AXPropertyName2["Controls"] = "controls";
    AXPropertyName2["Describedby"] = "describedby";
    AXPropertyName2["Details"] = "details";
    AXPropertyName2["Errormessage"] = "errormessage";
    AXPropertyName2["Flowto"] = "flowto";
    AXPropertyName2["Labelledby"] = "labelledby";
    AXPropertyName2["Owns"] = "owns";
    AXPropertyName2["Url"] = "url";
    AXPropertyName2["ActiveFullscreenElement"] = "activeFullscreenElement";
    AXPropertyName2["ActiveModalDialog"] = "activeModalDialog";
    AXPropertyName2["ActiveAriaModalDialog"] = "activeAriaModalDialog";
    AXPropertyName2["AriaHiddenElement"] = "ariaHiddenElement";
    AXPropertyName2["AriaHiddenSubtree"] = "ariaHiddenSubtree";
    AXPropertyName2["EmptyAlt"] = "emptyAlt";
    AXPropertyName2["EmptyText"] = "emptyText";
    AXPropertyName2["InertElement"] = "inertElement";
    AXPropertyName2["InertSubtree"] = "inertSubtree";
    AXPropertyName2["LabelContainer"] = "labelContainer";
    AXPropertyName2["LabelFor"] = "labelFor";
    AXPropertyName2["NotRendered"] = "notRendered";
    AXPropertyName2["NotVisible"] = "notVisible";
    AXPropertyName2["PresentationalRole"] = "presentationalRole";
    AXPropertyName2["ProbablyPresentational"] = "probablyPresentational";
    AXPropertyName2["InactiveCarouselTabContent"] = "inactiveCarouselTabContent";
    AXPropertyName2["Uninteresting"] = "uninteresting";
  })(AXPropertyName = Accessibility2.AXPropertyName || (Accessibility2.AXPropertyName = {}));
})(Accessibility || (Accessibility = {}));
var Animation;
((Animation2) => {
  let AnimationType;
  ((AnimationType2) => {
    AnimationType2["CSSTransition"] = "CSSTransition";
    AnimationType2["CSSAnimation"] = "CSSAnimation";
    AnimationType2["WebAnimation"] = "WebAnimation";
  })(AnimationType = Animation2.AnimationType || (Animation2.AnimationType = {}));
})(Animation || (Animation = {}));
var Audits;
((Audits2) => {
  let CookieExclusionReason;
  ((CookieExclusionReason2) => {
    CookieExclusionReason2["ExcludeSameSiteUnspecifiedTreatedAsLax"] = "ExcludeSameSiteUnspecifiedTreatedAsLax";
    CookieExclusionReason2["ExcludeSameSiteNoneInsecure"] = "ExcludeSameSiteNoneInsecure";
    CookieExclusionReason2["ExcludeSameSiteLax"] = "ExcludeSameSiteLax";
    CookieExclusionReason2["ExcludeSameSiteStrict"] = "ExcludeSameSiteStrict";
    CookieExclusionReason2["ExcludeDomainNonASCII"] = "ExcludeDomainNonASCII";
    CookieExclusionReason2["ExcludeThirdPartyPhaseout"] = "ExcludeThirdPartyPhaseout";
    CookieExclusionReason2["ExcludePortMismatch"] = "ExcludePortMismatch";
    CookieExclusionReason2["ExcludeSchemeMismatch"] = "ExcludeSchemeMismatch";
  })(CookieExclusionReason = Audits2.CookieExclusionReason || (Audits2.CookieExclusionReason = {}));
  let CookieWarningReason;
  ((CookieWarningReason2) => {
    CookieWarningReason2["WarnSameSiteUnspecifiedCrossSiteContext"] = "WarnSameSiteUnspecifiedCrossSiteContext";
    CookieWarningReason2["WarnSameSiteNoneInsecure"] = "WarnSameSiteNoneInsecure";
    CookieWarningReason2["WarnSameSiteUnspecifiedLaxAllowUnsafe"] = "WarnSameSiteUnspecifiedLaxAllowUnsafe";
    CookieWarningReason2["WarnSameSiteStrictLaxDowngradeStrict"] = "WarnSameSiteStrictLaxDowngradeStrict";
    CookieWarningReason2["WarnSameSiteStrictCrossDowngradeStrict"] = "WarnSameSiteStrictCrossDowngradeStrict";
    CookieWarningReason2["WarnSameSiteStrictCrossDowngradeLax"] = "WarnSameSiteStrictCrossDowngradeLax";
    CookieWarningReason2["WarnSameSiteLaxCrossDowngradeStrict"] = "WarnSameSiteLaxCrossDowngradeStrict";
    CookieWarningReason2["WarnSameSiteLaxCrossDowngradeLax"] = "WarnSameSiteLaxCrossDowngradeLax";
    CookieWarningReason2["WarnAttributeValueExceedsMaxSize"] = "WarnAttributeValueExceedsMaxSize";
    CookieWarningReason2["WarnDomainNonASCII"] = "WarnDomainNonASCII";
    CookieWarningReason2["WarnThirdPartyPhaseout"] = "WarnThirdPartyPhaseout";
    CookieWarningReason2["WarnCrossSiteRedirectDowngradeChangesInclusion"] = "WarnCrossSiteRedirectDowngradeChangesInclusion";
    CookieWarningReason2["WarnDeprecationTrialMetadata"] = "WarnDeprecationTrialMetadata";
    CookieWarningReason2["WarnThirdPartyCookieHeuristic"] = "WarnThirdPartyCookieHeuristic";
  })(CookieWarningReason = Audits2.CookieWarningReason || (Audits2.CookieWarningReason = {}));
  let CookieOperation;
  ((CookieOperation2) => {
    CookieOperation2["SetCookie"] = "SetCookie";
    CookieOperation2["ReadCookie"] = "ReadCookie";
  })(CookieOperation = Audits2.CookieOperation || (Audits2.CookieOperation = {}));
  let InsightType;
  ((InsightType2) => {
    InsightType2["GitHubResource"] = "GitHubResource";
    InsightType2["GracePeriod"] = "GracePeriod";
    InsightType2["Heuristics"] = "Heuristics";
  })(InsightType = Audits2.InsightType || (Audits2.InsightType = {}));
  let PerformanceIssueType;
  ((PerformanceIssueType2) => {
    PerformanceIssueType2["DocumentCookie"] = "DocumentCookie";
  })(PerformanceIssueType = Audits2.PerformanceIssueType || (Audits2.PerformanceIssueType = {}));
  let MixedContentResolutionStatus;
  ((MixedContentResolutionStatus2) => {
    MixedContentResolutionStatus2["MixedContentBlocked"] = "MixedContentBlocked";
    MixedContentResolutionStatus2["MixedContentAutomaticallyUpgraded"] = "MixedContentAutomaticallyUpgraded";
    MixedContentResolutionStatus2["MixedContentWarning"] = "MixedContentWarning";
  })(MixedContentResolutionStatus = Audits2.MixedContentResolutionStatus || (Audits2.MixedContentResolutionStatus = {}));
  let MixedContentResourceType;
  ((MixedContentResourceType2) => {
    MixedContentResourceType2["Audio"] = "Audio";
    MixedContentResourceType2["Beacon"] = "Beacon";
    MixedContentResourceType2["CSPReport"] = "CSPReport";
    MixedContentResourceType2["Download"] = "Download";
    MixedContentResourceType2["EventSource"] = "EventSource";
    MixedContentResourceType2["Favicon"] = "Favicon";
    MixedContentResourceType2["Font"] = "Font";
    MixedContentResourceType2["Form"] = "Form";
    MixedContentResourceType2["Frame"] = "Frame";
    MixedContentResourceType2["Image"] = "Image";
    MixedContentResourceType2["Import"] = "Import";
    MixedContentResourceType2["JSON"] = "JSON";
    MixedContentResourceType2["Manifest"] = "Manifest";
    MixedContentResourceType2["Ping"] = "Ping";
    MixedContentResourceType2["PluginData"] = "PluginData";
    MixedContentResourceType2["PluginResource"] = "PluginResource";
    MixedContentResourceType2["Prefetch"] = "Prefetch";
    MixedContentResourceType2["Resource"] = "Resource";
    MixedContentResourceType2["Script"] = "Script";
    MixedContentResourceType2["ServiceWorker"] = "ServiceWorker";
    MixedContentResourceType2["SharedWorker"] = "SharedWorker";
    MixedContentResourceType2["SpeculationRules"] = "SpeculationRules";
    MixedContentResourceType2["Stylesheet"] = "Stylesheet";
    MixedContentResourceType2["Track"] = "Track";
    MixedContentResourceType2["Video"] = "Video";
    MixedContentResourceType2["Worker"] = "Worker";
    MixedContentResourceType2["XMLHttpRequest"] = "XMLHttpRequest";
    MixedContentResourceType2["XSLT"] = "XSLT";
  })(MixedContentResourceType = Audits2.MixedContentResourceType || (Audits2.MixedContentResourceType = {}));
  let BlockedByResponseReason;
  ((BlockedByResponseReason2) => {
    BlockedByResponseReason2["CoepFrameResourceNeedsCoepHeader"] = "CoepFrameResourceNeedsCoepHeader";
    BlockedByResponseReason2["CoopSandboxedIFrameCannotNavigateToCoopPage"] = "CoopSandboxedIFrameCannotNavigateToCoopPage";
    BlockedByResponseReason2["CorpNotSameOrigin"] = "CorpNotSameOrigin";
    BlockedByResponseReason2["CorpNotSameOriginAfterDefaultedToSameOriginByCoep"] = "CorpNotSameOriginAfterDefaultedToSameOriginByCoep";
    BlockedByResponseReason2["CorpNotSameOriginAfterDefaultedToSameOriginByDip"] = "CorpNotSameOriginAfterDefaultedToSameOriginByDip";
    BlockedByResponseReason2["CorpNotSameOriginAfterDefaultedToSameOriginByCoepAndDip"] = "CorpNotSameOriginAfterDefaultedToSameOriginByCoepAndDip";
    BlockedByResponseReason2["CorpNotSameSite"] = "CorpNotSameSite";
    BlockedByResponseReason2["SRIMessageSignatureMismatch"] = "SRIMessageSignatureMismatch";
  })(BlockedByResponseReason = Audits2.BlockedByResponseReason || (Audits2.BlockedByResponseReason = {}));
  let HeavyAdResolutionStatus;
  ((HeavyAdResolutionStatus2) => {
    HeavyAdResolutionStatus2["HeavyAdBlocked"] = "HeavyAdBlocked";
    HeavyAdResolutionStatus2["HeavyAdWarning"] = "HeavyAdWarning";
  })(HeavyAdResolutionStatus = Audits2.HeavyAdResolutionStatus || (Audits2.HeavyAdResolutionStatus = {}));
  let HeavyAdReason;
  ((HeavyAdReason2) => {
    HeavyAdReason2["NetworkTotalLimit"] = "NetworkTotalLimit";
    HeavyAdReason2["CpuTotalLimit"] = "CpuTotalLimit";
    HeavyAdReason2["CpuPeakLimit"] = "CpuPeakLimit";
  })(HeavyAdReason = Audits2.HeavyAdReason || (Audits2.HeavyAdReason = {}));
  let ContentSecurityPolicyViolationType;
  ((ContentSecurityPolicyViolationType2) => {
    ContentSecurityPolicyViolationType2["KInlineViolation"] = "kInlineViolation";
    ContentSecurityPolicyViolationType2["KEvalViolation"] = "kEvalViolation";
    ContentSecurityPolicyViolationType2["KURLViolation"] = "kURLViolation";
    ContentSecurityPolicyViolationType2["KSRIViolation"] = "kSRIViolation";
    ContentSecurityPolicyViolationType2["KTrustedTypesSinkViolation"] = "kTrustedTypesSinkViolation";
    ContentSecurityPolicyViolationType2["KTrustedTypesPolicyViolation"] = "kTrustedTypesPolicyViolation";
    ContentSecurityPolicyViolationType2["KWasmEvalViolation"] = "kWasmEvalViolation";
  })(ContentSecurityPolicyViolationType = Audits2.ContentSecurityPolicyViolationType || (Audits2.ContentSecurityPolicyViolationType = {}));
  let SharedArrayBufferIssueType;
  ((SharedArrayBufferIssueType2) => {
    SharedArrayBufferIssueType2["TransferIssue"] = "TransferIssue";
    SharedArrayBufferIssueType2["CreationIssue"] = "CreationIssue";
  })(SharedArrayBufferIssueType = Audits2.SharedArrayBufferIssueType || (Audits2.SharedArrayBufferIssueType = {}));
  let SharedDictionaryError;
  ((SharedDictionaryError2) => {
    SharedDictionaryError2["UseErrorCrossOriginNoCorsRequest"] = "UseErrorCrossOriginNoCorsRequest";
    SharedDictionaryError2["UseErrorDictionaryLoadFailure"] = "UseErrorDictionaryLoadFailure";
    SharedDictionaryError2["UseErrorMatchingDictionaryNotUsed"] = "UseErrorMatchingDictionaryNotUsed";
    SharedDictionaryError2["UseErrorUnexpectedContentDictionaryHeader"] = "UseErrorUnexpectedContentDictionaryHeader";
    SharedDictionaryError2["WriteErrorCossOriginNoCorsRequest"] = "WriteErrorCossOriginNoCorsRequest";
    SharedDictionaryError2["WriteErrorDisallowedBySettings"] = "WriteErrorDisallowedBySettings";
    SharedDictionaryError2["WriteErrorExpiredResponse"] = "WriteErrorExpiredResponse";
    SharedDictionaryError2["WriteErrorFeatureDisabled"] = "WriteErrorFeatureDisabled";
    SharedDictionaryError2["WriteErrorInsufficientResources"] = "WriteErrorInsufficientResources";
    SharedDictionaryError2["WriteErrorInvalidMatchField"] = "WriteErrorInvalidMatchField";
    SharedDictionaryError2["WriteErrorInvalidStructuredHeader"] = "WriteErrorInvalidStructuredHeader";
    SharedDictionaryError2["WriteErrorInvalidTTLField"] = "WriteErrorInvalidTTLField";
    SharedDictionaryError2["WriteErrorNavigationRequest"] = "WriteErrorNavigationRequest";
    SharedDictionaryError2["WriteErrorNoMatchField"] = "WriteErrorNoMatchField";
    SharedDictionaryError2["WriteErrorNonIntegerTTLField"] = "WriteErrorNonIntegerTTLField";
    SharedDictionaryError2["WriteErrorNonListMatchDestField"] = "WriteErrorNonListMatchDestField";
    SharedDictionaryError2["WriteErrorNonSecureContext"] = "WriteErrorNonSecureContext";
    SharedDictionaryError2["WriteErrorNonStringIdField"] = "WriteErrorNonStringIdField";
    SharedDictionaryError2["WriteErrorNonStringInMatchDestList"] = "WriteErrorNonStringInMatchDestList";
    SharedDictionaryError2["WriteErrorInvalidMatchDestList"] = "WriteErrorInvalidMatchDestList";
    SharedDictionaryError2["WriteErrorNonStringMatchField"] = "WriteErrorNonStringMatchField";
    SharedDictionaryError2["WriteErrorNonTokenTypeField"] = "WriteErrorNonTokenTypeField";
    SharedDictionaryError2["WriteErrorRequestAborted"] = "WriteErrorRequestAborted";
    SharedDictionaryError2["WriteErrorShuttingDown"] = "WriteErrorShuttingDown";
    SharedDictionaryError2["WriteErrorTooLongIdField"] = "WriteErrorTooLongIdField";
    SharedDictionaryError2["WriteErrorUnsupportedType"] = "WriteErrorUnsupportedType";
  })(SharedDictionaryError = Audits2.SharedDictionaryError || (Audits2.SharedDictionaryError = {}));
  let SRIMessageSignatureError;
  ((SRIMessageSignatureError2) => {
    SRIMessageSignatureError2["MissingSignatureHeader"] = "MissingSignatureHeader";
    SRIMessageSignatureError2["MissingSignatureInputHeader"] = "MissingSignatureInputHeader";
    SRIMessageSignatureError2["InvalidSignatureHeader"] = "InvalidSignatureHeader";
    SRIMessageSignatureError2["InvalidSignatureInputHeader"] = "InvalidSignatureInputHeader";
    SRIMessageSignatureError2["SignatureHeaderValueIsNotByteSequence"] = "SignatureHeaderValueIsNotByteSequence";
    SRIMessageSignatureError2["SignatureHeaderValueIsParameterized"] = "SignatureHeaderValueIsParameterized";
    SRIMessageSignatureError2["SignatureHeaderValueIsIncorrectLength"] = "SignatureHeaderValueIsIncorrectLength";
    SRIMessageSignatureError2["SignatureInputHeaderMissingLabel"] = "SignatureInputHeaderMissingLabel";
    SRIMessageSignatureError2["SignatureInputHeaderValueNotInnerList"] = "SignatureInputHeaderValueNotInnerList";
    SRIMessageSignatureError2["SignatureInputHeaderValueMissingComponents"] = "SignatureInputHeaderValueMissingComponents";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidComponentType"] = "SignatureInputHeaderInvalidComponentType";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidComponentName"] = "SignatureInputHeaderInvalidComponentName";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidHeaderComponentParameter"] = "SignatureInputHeaderInvalidHeaderComponentParameter";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidDerivedComponentParameter"] = "SignatureInputHeaderInvalidDerivedComponentParameter";
    SRIMessageSignatureError2["SignatureInputHeaderKeyIdLength"] = "SignatureInputHeaderKeyIdLength";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidParameter"] = "SignatureInputHeaderInvalidParameter";
    SRIMessageSignatureError2["SignatureInputHeaderMissingRequiredParameters"] = "SignatureInputHeaderMissingRequiredParameters";
    SRIMessageSignatureError2["ValidationFailedSignatureExpired"] = "ValidationFailedSignatureExpired";
    SRIMessageSignatureError2["ValidationFailedInvalidLength"] = "ValidationFailedInvalidLength";
    SRIMessageSignatureError2["ValidationFailedSignatureMismatch"] = "ValidationFailedSignatureMismatch";
    SRIMessageSignatureError2["ValidationFailedIntegrityMismatch"] = "ValidationFailedIntegrityMismatch";
    SRIMessageSignatureError2["SignatureBaseUnknownDerivedComponent"] = "SignatureBaseUnknownDerivedComponent";
    SRIMessageSignatureError2["SignatureBaseMissingHeader"] = "SignatureBaseMissingHeader";
    SRIMessageSignatureError2["SignatureBaseInvalidUnencodedDigest"] = "SignatureBaseInvalidUnencodedDigest";
    SRIMessageSignatureError2["SignatureBaseUnsupportedComponent"] = "SignatureBaseUnsupportedComponent";
  })(SRIMessageSignatureError = Audits2.SRIMessageSignatureError || (Audits2.SRIMessageSignatureError = {}));
  let UnencodedDigestError;
  ((UnencodedDigestError2) => {
    UnencodedDigestError2["MalformedDictionary"] = "MalformedDictionary";
    UnencodedDigestError2["UnknownAlgorithm"] = "UnknownAlgorithm";
    UnencodedDigestError2["IncorrectDigestType"] = "IncorrectDigestType";
    UnencodedDigestError2["IncorrectDigestLength"] = "IncorrectDigestLength";
  })(UnencodedDigestError = Audits2.UnencodedDigestError || (Audits2.UnencodedDigestError = {}));
  let ConnectionAllowlistError;
  ((ConnectionAllowlistError2) => {
    ConnectionAllowlistError2["InvalidHeader"] = "InvalidHeader";
    ConnectionAllowlistError2["MoreThanOneList"] = "MoreThanOneList";
    ConnectionAllowlistError2["ItemNotInnerList"] = "ItemNotInnerList";
    ConnectionAllowlistError2["InvalidAllowlistItemType"] = "InvalidAllowlistItemType";
    ConnectionAllowlistError2["ReportingEndpointNotToken"] = "ReportingEndpointNotToken";
    ConnectionAllowlistError2["InvalidUrlPattern"] = "InvalidUrlPattern";
    ConnectionAllowlistError2["IFrameAttributeLoosensEmbeddingRequirement"] = "IFrameAttributeLoosensEmbeddingRequirement";
    ConnectionAllowlistError2["InvalidAllowConnectionAllowlistFrom"] = "InvalidAllowConnectionAllowlistFrom";
    ConnectionAllowlistError2["EmbeddingRequirementNotSatisfied"] = "EmbeddingRequirementNotSatisfied";
  })(ConnectionAllowlistError = Audits2.ConnectionAllowlistError || (Audits2.ConnectionAllowlistError = {}));
  let GenericIssueErrorType;
  ((GenericIssueErrorType2) => {
    GenericIssueErrorType2["FormLabelForNameError"] = "FormLabelForNameError";
    GenericIssueErrorType2["FormDuplicateIdForInputError"] = "FormDuplicateIdForInputError";
    GenericIssueErrorType2["FormInputWithNoLabelError"] = "FormInputWithNoLabelError";
    GenericIssueErrorType2["FormAutocompleteAttributeEmptyError"] = "FormAutocompleteAttributeEmptyError";
    GenericIssueErrorType2["FormEmptyIdAndNameAttributesForInputError"] = "FormEmptyIdAndNameAttributesForInputError";
    GenericIssueErrorType2["FormAriaLabelledByToNonExistingIdError"] = "FormAriaLabelledByToNonExistingIdError";
    GenericIssueErrorType2["FormInputAssignedAutocompleteValueToIdOrNameAttributeError"] = "FormInputAssignedAutocompleteValueToIdOrNameAttributeError";
    GenericIssueErrorType2["FormLabelHasNeitherForNorNestedInputError"] = "FormLabelHasNeitherForNorNestedInputError";
    GenericIssueErrorType2["FormLabelForMatchesNonExistingIdError"] = "FormLabelForMatchesNonExistingIdError";
    GenericIssueErrorType2["FormInputHasWrongButWellIntendedAutocompleteValueError"] = "FormInputHasWrongButWellIntendedAutocompleteValueError";
    GenericIssueErrorType2["ResponseWasBlockedByORB"] = "ResponseWasBlockedByORB";
    GenericIssueErrorType2["NavigationEntryMarkedSkippable"] = "NavigationEntryMarkedSkippable";
    GenericIssueErrorType2["BackUINavigationWouldSkipAd"] = "BackUINavigationWouldSkipAd";
    GenericIssueErrorType2["AdScriptMainFrameNavigationWithoutUserGesture"] = "AdScriptMainFrameNavigationWithoutUserGesture";
    GenericIssueErrorType2["AutofillAndManualTextPolicyControlledFeaturesInfo"] = "AutofillAndManualTextPolicyControlledFeaturesInfo";
    GenericIssueErrorType2["AutofillPolicyControlledFeatureInfo"] = "AutofillPolicyControlledFeatureInfo";
    GenericIssueErrorType2["ManualTextPolicyControlledFeatureInfo"] = "ManualTextPolicyControlledFeatureInfo";
    GenericIssueErrorType2["FormModelContextParameterMissingTitleAndDescription"] = "FormModelContextParameterMissingTitleAndDescription";
    GenericIssueErrorType2["FormModelContextMissingToolName"] = "FormModelContextMissingToolName";
    GenericIssueErrorType2["FormModelContextMissingToolDescription"] = "FormModelContextMissingToolDescription";
    GenericIssueErrorType2["FormModelContextRequiredParameterMissingName"] = "FormModelContextRequiredParameterMissingName";
    GenericIssueErrorType2["FormModelContextParameterMissingName"] = "FormModelContextParameterMissingName";
    GenericIssueErrorType2["GeolocationPromptWithoutUserGesture"] = "GeolocationPromptWithoutUserGesture";
    GenericIssueErrorType2["InterestForOnPopoverInvoker"] = "InterestForOnPopoverInvoker";
  })(GenericIssueErrorType = Audits2.GenericIssueErrorType || (Audits2.GenericIssueErrorType = {}));
  let ClientHintIssueReason;
  ((ClientHintIssueReason2) => {
    ClientHintIssueReason2["MetaTagAllowListInvalidOrigin"] = "MetaTagAllowListInvalidOrigin";
    ClientHintIssueReason2["MetaTagModifiedHTML"] = "MetaTagModifiedHTML";
  })(ClientHintIssueReason = Audits2.ClientHintIssueReason || (Audits2.ClientHintIssueReason = {}));
  let FederatedAuthRequestIssueReason;
  ((FederatedAuthRequestIssueReason2) => {
    FederatedAuthRequestIssueReason2["ShouldEmbargo"] = "ShouldEmbargo";
    FederatedAuthRequestIssueReason2["TooManyRequests"] = "TooManyRequests";
    FederatedAuthRequestIssueReason2["WellKnownHttpNotFound"] = "WellKnownHttpNotFound";
    FederatedAuthRequestIssueReason2["WellKnownNoResponse"] = "WellKnownNoResponse";
    FederatedAuthRequestIssueReason2["WellKnownBlockedByConnectionAllowlist"] = "WellKnownBlockedByConnectionAllowlist";
    FederatedAuthRequestIssueReason2["WellKnownInvalidResponse"] = "WellKnownInvalidResponse";
    FederatedAuthRequestIssueReason2["WellKnownListEmpty"] = "WellKnownListEmpty";
    FederatedAuthRequestIssueReason2["WellKnownInvalidContentType"] = "WellKnownInvalidContentType";
    FederatedAuthRequestIssueReason2["ConfigNotInWellKnown"] = "ConfigNotInWellKnown";
    FederatedAuthRequestIssueReason2["WellKnownTooBig"] = "WellKnownTooBig";
    FederatedAuthRequestIssueReason2["ConfigHttpNotFound"] = "ConfigHttpNotFound";
    FederatedAuthRequestIssueReason2["ConfigNoResponse"] = "ConfigNoResponse";
    FederatedAuthRequestIssueReason2["ConfigBlockedByConnectionAllowlist"] = "ConfigBlockedByConnectionAllowlist";
    FederatedAuthRequestIssueReason2["ConfigInvalidResponse"] = "ConfigInvalidResponse";
    FederatedAuthRequestIssueReason2["ConfigInvalidContentType"] = "ConfigInvalidContentType";
    FederatedAuthRequestIssueReason2["IdpNotPotentiallyTrustworthy"] = "IdpNotPotentiallyTrustworthy";
    FederatedAuthRequestIssueReason2["DisabledInSettings"] = "DisabledInSettings";
    FederatedAuthRequestIssueReason2["DisabledInFlags"] = "DisabledInFlags";
    FederatedAuthRequestIssueReason2["ErrorFetchingSignin"] = "ErrorFetchingSignin";
    FederatedAuthRequestIssueReason2["InvalidSigninResponse"] = "InvalidSigninResponse";
    FederatedAuthRequestIssueReason2["AccountsHttpNotFound"] = "AccountsHttpNotFound";
    FederatedAuthRequestIssueReason2["AccountsNoResponse"] = "AccountsNoResponse";
    FederatedAuthRequestIssueReason2["AccountsBlockedByConnectionAllowlist"] = "AccountsBlockedByConnectionAllowlist";
    FederatedAuthRequestIssueReason2["AccountsInvalidResponse"] = "AccountsInvalidResponse";
    FederatedAuthRequestIssueReason2["AccountsListEmpty"] = "AccountsListEmpty";
    FederatedAuthRequestIssueReason2["AccountsInvalidContentType"] = "AccountsInvalidContentType";
    FederatedAuthRequestIssueReason2["IdTokenHttpNotFound"] = "IdTokenHttpNotFound";
    FederatedAuthRequestIssueReason2["IdTokenNoResponse"] = "IdTokenNoResponse";
    FederatedAuthRequestIssueReason2["IdTokenBlockedByConnectionAllowlist"] = "IdTokenBlockedByConnectionAllowlist";
    FederatedAuthRequestIssueReason2["IdTokenInvalidResponse"] = "IdTokenInvalidResponse";
    FederatedAuthRequestIssueReason2["IdTokenIdpErrorResponse"] = "IdTokenIdpErrorResponse";
    FederatedAuthRequestIssueReason2["IdTokenCrossSiteIdpErrorResponse"] = "IdTokenCrossSiteIdpErrorResponse";
    FederatedAuthRequestIssueReason2["IdTokenInvalidRequest"] = "IdTokenInvalidRequest";
    FederatedAuthRequestIssueReason2["IdTokenInvalidContentType"] = "IdTokenInvalidContentType";
    FederatedAuthRequestIssueReason2["ErrorIdToken"] = "ErrorIdToken";
    FederatedAuthRequestIssueReason2["Canceled"] = "Canceled";
    FederatedAuthRequestIssueReason2["RpPageNotVisible"] = "RpPageNotVisible";
    FederatedAuthRequestIssueReason2["SilentMediationFailure"] = "SilentMediationFailure";
    FederatedAuthRequestIssueReason2["NotSignedInWithIdp"] = "NotSignedInWithIdp";
    FederatedAuthRequestIssueReason2["MissingTransientUserActivation"] = "MissingTransientUserActivation";
    FederatedAuthRequestIssueReason2["ReplacedByActiveMode"] = "ReplacedByActiveMode";
    FederatedAuthRequestIssueReason2["RelyingPartyOriginIsOpaque"] = "RelyingPartyOriginIsOpaque";
    FederatedAuthRequestIssueReason2["TypeNotMatching"] = "TypeNotMatching";
    FederatedAuthRequestIssueReason2["UiDismissedNoEmbargo"] = "UiDismissedNoEmbargo";
    FederatedAuthRequestIssueReason2["CorsError"] = "CorsError";
    FederatedAuthRequestIssueReason2["SuppressedBySegmentationPlatform"] = "SuppressedBySegmentationPlatform";
    FederatedAuthRequestIssueReason2["PopupBlockedByConnectionAllowlist"] = "PopupBlockedByConnectionAllowlist";
  })(FederatedAuthRequestIssueReason = Audits2.FederatedAuthRequestIssueReason || (Audits2.FederatedAuthRequestIssueReason = {}));
  let FederatedAuthUserInfoRequestIssueReason;
  ((FederatedAuthUserInfoRequestIssueReason2) => {
    FederatedAuthUserInfoRequestIssueReason2["NotSameOrigin"] = "NotSameOrigin";
    FederatedAuthUserInfoRequestIssueReason2["NotIframe"] = "NotIframe";
    FederatedAuthUserInfoRequestIssueReason2["NotPotentiallyTrustworthy"] = "NotPotentiallyTrustworthy";
    FederatedAuthUserInfoRequestIssueReason2["NoAPIPermission"] = "NoApiPermission";
    FederatedAuthUserInfoRequestIssueReason2["NotSignedInWithIdp"] = "NotSignedInWithIdp";
    FederatedAuthUserInfoRequestIssueReason2["NoAccountSharingPermission"] = "NoAccountSharingPermission";
    FederatedAuthUserInfoRequestIssueReason2["InvalidConfigOrWellKnown"] = "InvalidConfigOrWellKnown";
    FederatedAuthUserInfoRequestIssueReason2["InvalidAccountsResponse"] = "InvalidAccountsResponse";
    FederatedAuthUserInfoRequestIssueReason2["NoReturningUserFromFetchedAccounts"] = "NoReturningUserFromFetchedAccounts";
  })(FederatedAuthUserInfoRequestIssueReason = Audits2.FederatedAuthUserInfoRequestIssueReason || (Audits2.FederatedAuthUserInfoRequestIssueReason = {}));
  let EmailVerificationRequestIssueReason;
  ((EmailVerificationRequestIssueReason2) => {
    EmailVerificationRequestIssueReason2["InvalidEmail"] = "InvalidEmail";
    EmailVerificationRequestIssueReason2["DnsFetchFailed"] = "DnsFetchFailed";
    EmailVerificationRequestIssueReason2["DnsInvalidRecord"] = "DnsInvalidRecord";
    EmailVerificationRequestIssueReason2["WellKnownHttpNotFound"] = "WellKnownHttpNotFound";
    EmailVerificationRequestIssueReason2["WellKnownNoResponse"] = "WellKnownNoResponse";
    EmailVerificationRequestIssueReason2["WellKnownInvalidResponse"] = "WellKnownInvalidResponse";
    EmailVerificationRequestIssueReason2["WellKnownListEmpty"] = "WellKnownListEmpty";
    EmailVerificationRequestIssueReason2["WellKnownInvalidContentType"] = "WellKnownInvalidContentType";
    EmailVerificationRequestIssueReason2["WellKnownMissingIssuanceEndpoint"] = "WellKnownMissingIssuanceEndpoint";
    EmailVerificationRequestIssueReason2["WellKnownIssuanceEndpointCrossOrigin"] = "WellKnownIssuanceEndpointCrossOrigin";
    EmailVerificationRequestIssueReason2["WellKnownUnsupportedSigningAlgorithm"] = "WellKnownUnsupportedSigningAlgorithm";
    EmailVerificationRequestIssueReason2["TokenHttpNotFound"] = "TokenHttpNotFound";
    EmailVerificationRequestIssueReason2["TokenNoResponse"] = "TokenNoResponse";
    EmailVerificationRequestIssueReason2["TokenInvalidResponse"] = "TokenInvalidResponse";
    EmailVerificationRequestIssueReason2["TokenInvalidContentType"] = "TokenInvalidContentType";
    EmailVerificationRequestIssueReason2["TokenMalformedSdJwt"] = "TokenMalformedSdJwt";
    EmailVerificationRequestIssueReason2["TokenInvalidSdJwt"] = "TokenInvalidSdJwt";
    EmailVerificationRequestIssueReason2["KeyBindingSigningFailed"] = "KeyBindingSigningFailed";
    EmailVerificationRequestIssueReason2["RpOriginIsOpaque"] = "RpOriginIsOpaque";
    EmailVerificationRequestIssueReason2["WellKnownMissingAccountsEndpoint"] = "WellKnownMissingAccountsEndpoint";
    EmailVerificationRequestIssueReason2["UserLoggedOut"] = "UserLoggedOut";
    EmailVerificationRequestIssueReason2["WellKnownAccountsEndpointCrossOrigin"] = "WellKnownAccountsEndpointCrossOrigin";
    EmailVerificationRequestIssueReason2["AccountsHttpNotFound"] = "AccountsHttpNotFound";
    EmailVerificationRequestIssueReason2["AccountsNoResponse"] = "AccountsNoResponse";
    EmailVerificationRequestIssueReason2["AccountsInvalidResponse"] = "AccountsInvalidResponse";
    EmailVerificationRequestIssueReason2["AccountsInvalidContentType"] = "AccountsInvalidContentType";
    EmailVerificationRequestIssueReason2["AccountsEmptyList"] = "AccountsEmptyList";
    EmailVerificationRequestIssueReason2["EmailVerificationWellKnownHttpNotFound"] = "EmailVerificationWellKnownHttpNotFound";
    EmailVerificationRequestIssueReason2["EmailVerificationWellKnownNoResponse"] = "EmailVerificationWellKnownNoResponse";
    EmailVerificationRequestIssueReason2["EmailVerificationWellKnownInvalidResponse"] = "EmailVerificationWellKnownInvalidResponse";
    EmailVerificationRequestIssueReason2["EmailVerificationWellKnownInvalidContentType"] = "EmailVerificationWellKnownInvalidContentType";
    EmailVerificationRequestIssueReason2["JwksHttpNotFound"] = "JwksHttpNotFound";
    EmailVerificationRequestIssueReason2["JwksInvalidResponse"] = "JwksInvalidResponse";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtUnsupportedHeaderAlg"] = "TokenVerificationSdJwtUnsupportedHeaderAlg";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidTyp"] = "TokenVerificationSdJwtInvalidTyp";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtMissingIss"] = "TokenVerificationSdJwtMissingIss";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtMissingIat"] = "TokenVerificationSdJwtMissingIat";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtMissingCnf"] = "TokenVerificationSdJwtMissingCnf";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtMissingEmail"] = "TokenVerificationSdJwtMissingEmail";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidIssuedAt"] = "TokenVerificationSdJwtInvalidIssuedAt";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidIssuer"] = "TokenVerificationSdJwtInvalidIssuer";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtJwksMissingKeys"] = "TokenVerificationSdJwtJwksMissingKeys";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtSignatureFailed"] = "TokenVerificationSdJwtSignatureFailed";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidEmailVerified"] = "TokenVerificationSdJwtInvalidEmailVerified";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidEmail"] = "TokenVerificationSdJwtInvalidEmail";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidHolderKey"] = "TokenVerificationSdJwtInvalidHolderKey";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidTyp"] = "TokenVerificationKbInvalidTyp";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingAud"] = "TokenVerificationKbMissingAud";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingNonce"] = "TokenVerificationKbMissingNonce";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingIat"] = "TokenVerificationKbMissingIat";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingSdHash"] = "TokenVerificationKbMissingSdHash";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidIssuedAt"] = "TokenVerificationKbInvalidIssuedAt";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidAudience"] = "TokenVerificationKbInvalidAudience";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidNonce"] = "TokenVerificationKbInvalidNonce";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidSdHash"] = "TokenVerificationKbInvalidSdHash";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingCnf"] = "TokenVerificationKbMissingCnf";
    EmailVerificationRequestIssueReason2["TokenVerificationKbSignatureFailed"] = "TokenVerificationKbSignatureFailed";
    EmailVerificationRequestIssueReason2["CrossOriginIframeNotSupported"] = "CrossOriginIframeNotSupported";
  })(EmailVerificationRequestIssueReason = Audits2.EmailVerificationRequestIssueReason || (Audits2.EmailVerificationRequestIssueReason = {}));
  let PartitioningBlobURLInfo;
  ((PartitioningBlobURLInfo2) => {
    PartitioningBlobURLInfo2["BlockedCrossPartitionFetching"] = "BlockedCrossPartitionFetching";
    PartitioningBlobURLInfo2["EnforceNoopenerForNavigation"] = "EnforceNoopenerForNavigation";
  })(PartitioningBlobURLInfo = Audits2.PartitioningBlobURLInfo || (Audits2.PartitioningBlobURLInfo = {}));
  let ElementAccessibilityIssueReason;
  ((ElementAccessibilityIssueReason2) => {
    ElementAccessibilityIssueReason2["DisallowedSelectChild"] = "DisallowedSelectChild";
    ElementAccessibilityIssueReason2["DisallowedOptGroupChild"] = "DisallowedOptGroupChild";
    ElementAccessibilityIssueReason2["NonPhrasingContentOptionChild"] = "NonPhrasingContentOptionChild";
    ElementAccessibilityIssueReason2["InteractiveContentOptionChild"] = "InteractiveContentOptionChild";
    ElementAccessibilityIssueReason2["InteractiveContentLegendChild"] = "InteractiveContentLegendChild";
    ElementAccessibilityIssueReason2["InteractiveContentSummaryDescendant"] = "InteractiveContentSummaryDescendant";
    ElementAccessibilityIssueReason2["AnchorMenuDescendant"] = "AnchorMenuDescendant";
    ElementAccessibilityIssueReason2["InteractiveContentMenuDescendant"] = "InteractiveContentMenuDescendant";
    ElementAccessibilityIssueReason2["TextMenuDescendant"] = "TextMenuDescendant";
  })(ElementAccessibilityIssueReason = Audits2.ElementAccessibilityIssueReason || (Audits2.ElementAccessibilityIssueReason = {}));
  let StyleSheetLoadingIssueReason;
  ((StyleSheetLoadingIssueReason2) => {
    StyleSheetLoadingIssueReason2["LateImportRule"] = "LateImportRule";
    StyleSheetLoadingIssueReason2["RequestFailed"] = "RequestFailed";
  })(StyleSheetLoadingIssueReason = Audits2.StyleSheetLoadingIssueReason || (Audits2.StyleSheetLoadingIssueReason = {}));
  let PropertyRuleIssueReason;
  ((PropertyRuleIssueReason2) => {
    PropertyRuleIssueReason2["InvalidSyntax"] = "InvalidSyntax";
    PropertyRuleIssueReason2["InvalidInitialValue"] = "InvalidInitialValue";
    PropertyRuleIssueReason2["InvalidInherits"] = "InvalidInherits";
    PropertyRuleIssueReason2["InvalidName"] = "InvalidName";
  })(PropertyRuleIssueReason = Audits2.PropertyRuleIssueReason || (Audits2.PropertyRuleIssueReason = {}));
  let PermissionElementIssueType;
  ((PermissionElementIssueType2) => {
    PermissionElementIssueType2["InvalidType"] = "InvalidType";
    PermissionElementIssueType2["FencedFrameDisallowed"] = "FencedFrameDisallowed";
    PermissionElementIssueType2["CspFrameAncestorsMissing"] = "CspFrameAncestorsMissing";
    PermissionElementIssueType2["PermissionsPolicyBlocked"] = "PermissionsPolicyBlocked";
    PermissionElementIssueType2["PaddingRightUnsupported"] = "PaddingRightUnsupported";
    PermissionElementIssueType2["PaddingBottomUnsupported"] = "PaddingBottomUnsupported";
    PermissionElementIssueType2["InsetBoxShadowUnsupported"] = "InsetBoxShadowUnsupported";
    PermissionElementIssueType2["RequestInProgress"] = "RequestInProgress";
    PermissionElementIssueType2["UntrustedEvent"] = "UntrustedEvent";
    PermissionElementIssueType2["RegistrationFailed"] = "RegistrationFailed";
    PermissionElementIssueType2["TypeNotSupported"] = "TypeNotSupported";
    PermissionElementIssueType2["InvalidTypeActivation"] = "InvalidTypeActivation";
    PermissionElementIssueType2["SecurityChecksFailed"] = "SecurityChecksFailed";
    PermissionElementIssueType2["ActivationDisabled"] = "ActivationDisabled";
    PermissionElementIssueType2["GeolocationDeprecated"] = "GeolocationDeprecated";
    PermissionElementIssueType2["InvalidDisplayStyle"] = "InvalidDisplayStyle";
    PermissionElementIssueType2["NonOpaqueColor"] = "NonOpaqueColor";
    PermissionElementIssueType2["LowContrast"] = "LowContrast";
    PermissionElementIssueType2["FontSizeTooSmall"] = "FontSizeTooSmall";
    PermissionElementIssueType2["FontSizeTooLarge"] = "FontSizeTooLarge";
    PermissionElementIssueType2["InvalidSizeValue"] = "InvalidSizeValue";
    PermissionElementIssueType2["NonSecureContext"] = "NonSecureContext";
    PermissionElementIssueType2["MissingTransientUserActivation"] = "MissingTransientUserActivation";
  })(PermissionElementIssueType = Audits2.PermissionElementIssueType || (Audits2.PermissionElementIssueType = {}));
  let WebInstallIssueReason;
  ((WebInstallIssueReason2) => {
    WebInstallIssueReason2["ManifestParsingOrNetworkError"] = "ManifestParsingOrNetworkError";
    WebInstallIssueReason2["StartUrlInvalid"] = "StartUrlInvalid";
    WebInstallIssueReason2["ManifestMissingNameOrShortName"] = "ManifestMissingNameOrShortName";
    WebInstallIssueReason2["ManifestMissingId"] = "ManifestMissingId";
    WebInstallIssueReason2["NoManifest"] = "NoManifest";
    WebInstallIssueReason2["ManifestNetworkError"] = "ManifestNetworkError";
    WebInstallIssueReason2["ManifestParsingError"] = "ManifestParsingError";
    WebInstallIssueReason2["ManifestInvalidContentType"] = "ManifestInvalidContentType";
    WebInstallIssueReason2["ManifestRedirectNotAllowed"] = "ManifestRedirectNotAllowed";
  })(WebInstallIssueReason = Audits2.WebInstallIssueReason || (Audits2.WebInstallIssueReason = {}));
  let HapticsIssueReason;
  ((HapticsIssueReason2) => {
    HapticsIssueReason2["PermissionsPolicyBlocked"] = "PermissionsPolicyBlocked";
    HapticsIssueReason2["UserActivationRequired"] = "UserActivationRequired";
  })(HapticsIssueReason = Audits2.HapticsIssueReason || (Audits2.HapticsIssueReason = {}));
  let WebMCPToolRejectionReason;
  ((WebMCPToolRejectionReason2) => {
    WebMCPToolRejectionReason2["Unspecified"] = "Unspecified";
    WebMCPToolRejectionReason2["Security"] = "Security";
    WebMCPToolRejectionReason2["Throttling"] = "Throttling";
    WebMCPToolRejectionReason2["Quality"] = "Quality";
    WebMCPToolRejectionReason2["ScanPending"] = "ScanPending";
  })(WebMCPToolRejectionReason = Audits2.WebMCPToolRejectionReason || (Audits2.WebMCPToolRejectionReason = {}));
  let BuiltInAIApi;
  ((BuiltInAIApi2) => {
    BuiltInAIApi2["Translator"] = "Translator";
    BuiltInAIApi2["LanguageDetector"] = "LanguageDetector";
    BuiltInAIApi2["LanguageModel"] = "LanguageModel";
    BuiltInAIApi2["Summarizer"] = "Summarizer";
    BuiltInAIApi2["Writer"] = "Writer";
    BuiltInAIApi2["Rewriter"] = "Rewriter";
    BuiltInAIApi2["Proofreader"] = "Proofreader";
  })(BuiltInAIApi = Audits2.BuiltInAIApi || (Audits2.BuiltInAIApi = {}));
  let BuiltInAIIssueReason;
  ((BuiltInAIIssueReason2) => {
    BuiltInAIIssueReason2["UnsupportedLanguage"] = "UnsupportedLanguage";
    BuiltInAIIssueReason2["UnsupportedDevice"] = "UnsupportedDevice";
    BuiltInAIIssueReason2["DisallowedByPolicy"] = "DisallowedByPolicy";
    BuiltInAIIssueReason2["InvalidStoragePartition"] = "InvalidStoragePartition";
    BuiltInAIIssueReason2["Offline"] = "Offline";
    BuiltInAIIssueReason2["DataSaverEnabled"] = "DataSaverEnabled";
    BuiltInAIIssueReason2["MeteredConnectionBlocked"] = "MeteredConnectionBlocked";
    BuiltInAIIssueReason2["DownloadFailed"] = "DownloadFailed";
    BuiltInAIIssueReason2["InsufficientDiskSpace"] = "InsufficientDiskSpace";
    BuiltInAIIssueReason2["LanguagePackLimitExceeded"] = "LanguagePackLimitExceeded";
    BuiltInAIIssueReason2["ServiceLimitExceeded"] = "ServiceLimitExceeded";
    BuiltInAIIssueReason2["InitializationFailed"] = "InitializationFailed";
    BuiltInAIIssueReason2["DisabledByUserSetting"] = "DisabledByUserSetting";
    BuiltInAIIssueReason2["ModelNotAvailable"] = "ModelNotAvailable";
  })(BuiltInAIIssueReason = Audits2.BuiltInAIIssueReason || (Audits2.BuiltInAIIssueReason = {}));
  let InspectorIssueCode;
  ((InspectorIssueCode2) => {
    InspectorIssueCode2["CookieIssue"] = "CookieIssue";
    InspectorIssueCode2["MixedContentIssue"] = "MixedContentIssue";
    InspectorIssueCode2["BlockedByResponseIssue"] = "BlockedByResponseIssue";
    InspectorIssueCode2["HeavyAdIssue"] = "HeavyAdIssue";
    InspectorIssueCode2["ContentSecurityPolicyIssue"] = "ContentSecurityPolicyIssue";
    InspectorIssueCode2["SharedArrayBufferIssue"] = "SharedArrayBufferIssue";
    InspectorIssueCode2["CorsIssue"] = "CorsIssue";
    InspectorIssueCode2["QuirksModeIssue"] = "QuirksModeIssue";
    InspectorIssueCode2["PartitioningBlobURLIssue"] = "PartitioningBlobURLIssue";
    InspectorIssueCode2["NavigatorUserAgentIssue"] = "NavigatorUserAgentIssue";
    InspectorIssueCode2["GenericIssue"] = "GenericIssue";
    InspectorIssueCode2["DeprecationIssue"] = "DeprecationIssue";
    InspectorIssueCode2["ClientHintIssue"] = "ClientHintIssue";
    InspectorIssueCode2["FederatedAuthRequestIssue"] = "FederatedAuthRequestIssue";
    InspectorIssueCode2["BounceTrackingIssue"] = "BounceTrackingIssue";
    InspectorIssueCode2["CookieDeprecationMetadataIssue"] = "CookieDeprecationMetadataIssue";
    InspectorIssueCode2["StylesheetLoadingIssue"] = "StylesheetLoadingIssue";
    InspectorIssueCode2["FederatedAuthUserInfoRequestIssue"] = "FederatedAuthUserInfoRequestIssue";
    InspectorIssueCode2["PropertyRuleIssue"] = "PropertyRuleIssue";
    InspectorIssueCode2["SharedDictionaryIssue"] = "SharedDictionaryIssue";
    InspectorIssueCode2["ElementAccessibilityIssue"] = "ElementAccessibilityIssue";
    InspectorIssueCode2["SRIMessageSignatureIssue"] = "SRIMessageSignatureIssue";
    InspectorIssueCode2["UnencodedDigestIssue"] = "UnencodedDigestIssue";
    InspectorIssueCode2["ConnectionAllowlistIssue"] = "ConnectionAllowlistIssue";
    InspectorIssueCode2["PermissionElementIssue"] = "PermissionElementIssue";
    InspectorIssueCode2["PerformanceIssue"] = "PerformanceIssue";
    InspectorIssueCode2["SelectivePermissionsInterventionIssue"] = "SelectivePermissionsInterventionIssue";
    InspectorIssueCode2["EmailVerificationRequestIssue"] = "EmailVerificationRequestIssue";
    InspectorIssueCode2["LazyLoadImageIssue"] = "LazyLoadImageIssue";
    InspectorIssueCode2["WebInstallIssue"] = "WebInstallIssue";
    InspectorIssueCode2["ViewportFitCoverMissingSafeAreaInsetTopIssue"] = "ViewportFitCoverMissingSafeAreaInsetTopIssue";
    InspectorIssueCode2["WebMCPToolRejectionIssue"] = "WebMCPToolRejectionIssue";
    InspectorIssueCode2["BuiltInAIIssue"] = "BuiltInAIIssue";
    InspectorIssueCode2["HapticsIssue"] = "HapticsIssue";
  })(InspectorIssueCode = Audits2.InspectorIssueCode || (Audits2.InspectorIssueCode = {}));
  let GetEncodedResponseRequestEncoding;
  ((GetEncodedResponseRequestEncoding2) => {
    GetEncodedResponseRequestEncoding2["Webp"] = "webp";
    GetEncodedResponseRequestEncoding2["Jpeg"] = "jpeg";
    GetEncodedResponseRequestEncoding2["Png"] = "png";
  })(GetEncodedResponseRequestEncoding = Audits2.GetEncodedResponseRequestEncoding || (Audits2.GetEncodedResponseRequestEncoding = {}));
})(Audits || (Audits = {}));
var Autofill;
((Autofill2) => {
  let FillingStrategy;
  ((FillingStrategy2) => {
    FillingStrategy2["AutocompleteAttribute"] = "autocompleteAttribute";
    FillingStrategy2["AutofillInferred"] = "autofillInferred";
  })(FillingStrategy = Autofill2.FillingStrategy || (Autofill2.FillingStrategy = {}));
})(Autofill || (Autofill = {}));
var BackgroundService;
((BackgroundService2) => {
  let ServiceName;
  ((ServiceName2) => {
    ServiceName2["BackgroundFetch"] = "backgroundFetch";
    ServiceName2["BackgroundSync"] = "backgroundSync";
    ServiceName2["PushMessaging"] = "pushMessaging";
    ServiceName2["Notifications"] = "notifications";
    ServiceName2["PaymentHandler"] = "paymentHandler";
    ServiceName2["PeriodicBackgroundSync"] = "periodicBackgroundSync";
  })(ServiceName = BackgroundService2.ServiceName || (BackgroundService2.ServiceName = {}));
})(BackgroundService || (BackgroundService = {}));
var Browser;
((Browser2) => {
  let WindowState;
  ((WindowState2) => {
    WindowState2["Normal"] = "normal";
    WindowState2["Minimized"] = "minimized";
    WindowState2["Maximized"] = "maximized";
    WindowState2["Fullscreen"] = "fullscreen";
  })(WindowState = Browser2.WindowState || (Browser2.WindowState = {}));
  let PermissionType;
  ((PermissionType2) => {
    PermissionType2["Ar"] = "ar";
    PermissionType2["AudioCapture"] = "audioCapture";
    PermissionType2["AutomaticFullscreen"] = "automaticFullscreen";
    PermissionType2["BackgroundFetch"] = "backgroundFetch";
    PermissionType2["BackgroundSync"] = "backgroundSync";
    PermissionType2["CameraPanTiltZoom"] = "cameraPanTiltZoom";
    PermissionType2["CapturedSurfaceControl"] = "capturedSurfaceControl";
    PermissionType2["ClipboardReadWrite"] = "clipboardReadWrite";
    PermissionType2["ClipboardSanitizedWrite"] = "clipboardSanitizedWrite";
    PermissionType2["DisplayCapture"] = "displayCapture";
    PermissionType2["DurableStorage"] = "durableStorage";
    PermissionType2["Geolocation"] = "geolocation";
    PermissionType2["HandTracking"] = "handTracking";
    PermissionType2["IdleDetection"] = "idleDetection";
    PermissionType2["KeyboardLock"] = "keyboardLock";
    PermissionType2["LocalFonts"] = "localFonts";
    PermissionType2["LocalNetwork"] = "localNetwork";
    PermissionType2["LocalNetworkAccess"] = "localNetworkAccess";
    PermissionType2["LoopbackNetwork"] = "loopbackNetwork";
    PermissionType2["Midi"] = "midi";
    PermissionType2["MidiSysex"] = "midiSysex";
    PermissionType2["Nfc"] = "nfc";
    PermissionType2["Notifications"] = "notifications";
    PermissionType2["PaymentHandler"] = "paymentHandler";
    PermissionType2["PeriodicBackgroundSync"] = "periodicBackgroundSync";
    PermissionType2["PointerLock"] = "pointerLock";
    PermissionType2["ProtectedMediaIdentifier"] = "protectedMediaIdentifier";
    PermissionType2["Sensors"] = "sensors";
    PermissionType2["SmartCard"] = "smartCard";
    PermissionType2["SpeakerSelection"] = "speakerSelection";
    PermissionType2["StorageAccess"] = "storageAccess";
    PermissionType2["VideoCapture"] = "videoCapture";
    PermissionType2["Vr"] = "vr";
    PermissionType2["WakeLockScreen"] = "wakeLockScreen";
    PermissionType2["WakeLockSystem"] = "wakeLockSystem";
    PermissionType2["WebAppInstallation"] = "webAppInstallation";
    PermissionType2["WebPrinting"] = "webPrinting";
    PermissionType2["WindowManagement"] = "windowManagement";
  })(PermissionType = Browser2.PermissionType || (Browser2.PermissionType = {}));
  let PermissionSetting;
  ((PermissionSetting2) => {
    PermissionSetting2["Granted"] = "granted";
    PermissionSetting2["Denied"] = "denied";
    PermissionSetting2["Prompt"] = "prompt";
  })(PermissionSetting = Browser2.PermissionSetting || (Browser2.PermissionSetting = {}));
  let BrowserCommandId;
  ((BrowserCommandId2) => {
    BrowserCommandId2["OpenTabSearch"] = "openTabSearch";
    BrowserCommandId2["CloseTabSearch"] = "closeTabSearch";
    BrowserCommandId2["OpenGlic"] = "openGlic";
  })(BrowserCommandId = Browser2.BrowserCommandId || (Browser2.BrowserCommandId = {}));
  let SetDownloadBehaviorRequestBehavior;
  ((SetDownloadBehaviorRequestBehavior2) => {
    SetDownloadBehaviorRequestBehavior2["Deny"] = "deny";
    SetDownloadBehaviorRequestBehavior2["Allow"] = "allow";
    SetDownloadBehaviorRequestBehavior2["AllowAndName"] = "allowAndName";
    SetDownloadBehaviorRequestBehavior2["Default"] = "default";
  })(SetDownloadBehaviorRequestBehavior = Browser2.SetDownloadBehaviorRequestBehavior || (Browser2.SetDownloadBehaviorRequestBehavior = {}));
  let DownloadProgressEventState;
  ((DownloadProgressEventState2) => {
    DownloadProgressEventState2["InProgress"] = "inProgress";
    DownloadProgressEventState2["Completed"] = "completed";
    DownloadProgressEventState2["Canceled"] = "canceled";
  })(DownloadProgressEventState = Browser2.DownloadProgressEventState || (Browser2.DownloadProgressEventState = {}));
})(Browser || (Browser = {}));
var CSS;
((CSS2) => {
  let StyleSheetOrigin;
  ((StyleSheetOrigin2) => {
    StyleSheetOrigin2["Injected"] = "injected";
    StyleSheetOrigin2["UserAgent"] = "user-agent";
    StyleSheetOrigin2["Inspector"] = "inspector";
    StyleSheetOrigin2["Regular"] = "regular";
  })(StyleSheetOrigin = CSS2.StyleSheetOrigin || (CSS2.StyleSheetOrigin = {}));
  let CSSRuleType;
  ((CSSRuleType2) => {
    CSSRuleType2["MediaRule"] = "MediaRule";
    CSSRuleType2["SupportsRule"] = "SupportsRule";
    CSSRuleType2["ContainerRule"] = "ContainerRule";
    CSSRuleType2["LayerRule"] = "LayerRule";
    CSSRuleType2["ScopeRule"] = "ScopeRule";
    CSSRuleType2["StyleRule"] = "StyleRule";
    CSSRuleType2["StartingStyleRule"] = "StartingStyleRule";
    CSSRuleType2["NavigationRule"] = "NavigationRule";
  })(CSSRuleType = CSS2.CSSRuleType || (CSS2.CSSRuleType = {}));
  let CSSMediaSource;
  ((CSSMediaSource2) => {
    CSSMediaSource2["MediaRule"] = "mediaRule";
    CSSMediaSource2["ImportRule"] = "importRule";
    CSSMediaSource2["LinkedSheet"] = "linkedSheet";
    CSSMediaSource2["InlineSheet"] = "inlineSheet";
  })(CSSMediaSource = CSS2.CSSMediaSource || (CSS2.CSSMediaSource = {}));
  let CSSAtRuleType;
  ((CSSAtRuleType2) => {
    CSSAtRuleType2["FontFace"] = "font-face";
    CSSAtRuleType2["FontFeatureValues"] = "font-feature-values";
    CSSAtRuleType2["FontPaletteValues"] = "font-palette-values";
    CSSAtRuleType2["CounterStyle"] = "counter-style";
  })(CSSAtRuleType = CSS2.CSSAtRuleType || (CSS2.CSSAtRuleType = {}));
  let CSSAtRuleSubsection;
  ((CSSAtRuleSubsection2) => {
    CSSAtRuleSubsection2["Swash"] = "swash";
    CSSAtRuleSubsection2["Annotation"] = "annotation";
    CSSAtRuleSubsection2["Ornaments"] = "ornaments";
    CSSAtRuleSubsection2["Stylistic"] = "stylistic";
    CSSAtRuleSubsection2["Styleset"] = "styleset";
    CSSAtRuleSubsection2["CharacterVariant"] = "character-variant";
  })(CSSAtRuleSubsection = CSS2.CSSAtRuleSubsection || (CSS2.CSSAtRuleSubsection = {}));
})(CSS || (CSS = {}));
var CacheStorage;
((CacheStorage2) => {
  let CachedResponseType;
  ((CachedResponseType2) => {
    CachedResponseType2["Basic"] = "basic";
    CachedResponseType2["Cors"] = "cors";
    CachedResponseType2["Default"] = "default";
    CachedResponseType2["Error"] = "error";
    CachedResponseType2["OpaqueResponse"] = "opaqueResponse";
    CachedResponseType2["OpaqueRedirect"] = "opaqueRedirect";
  })(CachedResponseType = CacheStorage2.CachedResponseType || (CacheStorage2.CachedResponseType = {}));
})(CacheStorage || (CacheStorage = {}));
var DOM;
((DOM2) => {
  let PseudoType;
  ((PseudoType2) => {
    PseudoType2["FirstLine"] = "first-line";
    PseudoType2["FirstLetter"] = "first-letter";
    PseudoType2["Checkmark"] = "checkmark";
    PseudoType2["Before"] = "before";
    PseudoType2["After"] = "after";
    PseudoType2["ExpandIcon"] = "expand-icon";
    PseudoType2["PickerIcon"] = "picker-icon";
    PseudoType2["InterestButton"] = "interest-button";
    PseudoType2["Marker"] = "marker";
    PseudoType2["Backdrop"] = "backdrop";
    PseudoType2["Column"] = "column";
    PseudoType2["Selection"] = "selection";
    PseudoType2["SearchText"] = "search-text";
    PseudoType2["TargetText"] = "target-text";
    PseudoType2["SpellingError"] = "spelling-error";
    PseudoType2["GrammarError"] = "grammar-error";
    PseudoType2["Highlight"] = "highlight";
    PseudoType2["FirstLineInherited"] = "first-line-inherited";
    PseudoType2["ScrollMarker"] = "scroll-marker";
    PseudoType2["ScrollMarkerGroup"] = "scroll-marker-group";
    PseudoType2["ScrollButton"] = "scroll-button";
    PseudoType2["Scrollbar"] = "scrollbar";
    PseudoType2["ScrollbarThumb"] = "scrollbar-thumb";
    PseudoType2["ScrollbarButton"] = "scrollbar-button";
    PseudoType2["ScrollbarTrack"] = "scrollbar-track";
    PseudoType2["ScrollbarTrackPiece"] = "scrollbar-track-piece";
    PseudoType2["ScrollbarCorner"] = "scrollbar-corner";
    PseudoType2["Resizer"] = "resizer";
    PseudoType2["InputListButton"] = "input-list-button";
    PseudoType2["ViewTransition"] = "view-transition";
    PseudoType2["ViewTransitionGroup"] = "view-transition-group";
    PseudoType2["ViewTransitionImagePair"] = "view-transition-image-pair";
    PseudoType2["ViewTransitionGroupChildren"] = "view-transition-group-children";
    PseudoType2["ViewTransitionOld"] = "view-transition-old";
    PseudoType2["ViewTransitionNew"] = "view-transition-new";
    PseudoType2["Placeholder"] = "placeholder";
    PseudoType2["FileSelectorButton"] = "file-selector-button";
    PseudoType2["DetailsContent"] = "details-content";
    PseudoType2["Picker"] = "picker";
    PseudoType2["SelectListbox"] = "select-listbox";
    PseudoType2["PermissionIcon"] = "permission-icon";
    PseudoType2["OverscrollAreaParent"] = "overscroll-area-parent";
    PseudoType2["Skeleton"] = "skeleton";
  })(PseudoType = DOM2.PseudoType || (DOM2.PseudoType = {}));
  let ShadowRootType;
  ((ShadowRootType2) => {
    ShadowRootType2["UserAgent"] = "user-agent";
    ShadowRootType2["Open"] = "open";
    ShadowRootType2["Closed"] = "closed";
  })(ShadowRootType = DOM2.ShadowRootType || (DOM2.ShadowRootType = {}));
  let CompatibilityMode;
  ((CompatibilityMode2) => {
    CompatibilityMode2["QuirksMode"] = "QuirksMode";
    CompatibilityMode2["LimitedQuirksMode"] = "LimitedQuirksMode";
    CompatibilityMode2["NoQuirksMode"] = "NoQuirksMode";
  })(CompatibilityMode = DOM2.CompatibilityMode || (DOM2.CompatibilityMode = {}));
  let PhysicalAxes;
  ((PhysicalAxes2) => {
    PhysicalAxes2["Horizontal"] = "Horizontal";
    PhysicalAxes2["Vertical"] = "Vertical";
    PhysicalAxes2["Both"] = "Both";
  })(PhysicalAxes = DOM2.PhysicalAxes || (DOM2.PhysicalAxes = {}));
  let LogicalAxes;
  ((LogicalAxes2) => {
    LogicalAxes2["Inline"] = "Inline";
    LogicalAxes2["Block"] = "Block";
    LogicalAxes2["Both"] = "Both";
  })(LogicalAxes = DOM2.LogicalAxes || (DOM2.LogicalAxes = {}));
  let ScrollOrientation;
  ((ScrollOrientation2) => {
    ScrollOrientation2["Horizontal"] = "horizontal";
    ScrollOrientation2["Vertical"] = "vertical";
  })(ScrollOrientation = DOM2.ScrollOrientation || (DOM2.ScrollOrientation = {}));
  let EnableRequestIncludeWhitespace;
  ((EnableRequestIncludeWhitespace2) => {
    EnableRequestIncludeWhitespace2["None"] = "none";
    EnableRequestIncludeWhitespace2["All"] = "all";
  })(EnableRequestIncludeWhitespace = DOM2.EnableRequestIncludeWhitespace || (DOM2.EnableRequestIncludeWhitespace = {}));
  let GetElementByRelationRequestRelation;
  ((GetElementByRelationRequestRelation2) => {
    GetElementByRelationRequestRelation2["PopoverTarget"] = "PopoverTarget";
    GetElementByRelationRequestRelation2["InterestTarget"] = "InterestTarget";
    GetElementByRelationRequestRelation2["CommandFor"] = "CommandFor";
  })(GetElementByRelationRequestRelation = DOM2.GetElementByRelationRequestRelation || (DOM2.GetElementByRelationRequestRelation = {}));
  let SetTextMarkerRequestType;
  ((SetTextMarkerRequestType2) => {
    SetTextMarkerRequestType2["Spelling"] = "spelling";
    SetTextMarkerRequestType2["Grammar"] = "grammar";
  })(SetTextMarkerRequestType = DOM2.SetTextMarkerRequestType || (DOM2.SetTextMarkerRequestType = {}));
})(DOM || (DOM = {}));
var DOMDebugger;
((DOMDebugger2) => {
  let DOMBreakpointType;
  ((DOMBreakpointType2) => {
    DOMBreakpointType2["SubtreeModified"] = "subtree-modified";
    DOMBreakpointType2["AttributeModified"] = "attribute-modified";
    DOMBreakpointType2["NodeRemoved"] = "node-removed";
  })(DOMBreakpointType = DOMDebugger2.DOMBreakpointType || (DOMDebugger2.DOMBreakpointType = {}));
  let CSPViolationType;
  ((CSPViolationType2) => {
    CSPViolationType2["TrustedtypeSinkViolation"] = "trustedtype-sink-violation";
    CSPViolationType2["TrustedtypePolicyViolation"] = "trustedtype-policy-violation";
  })(CSPViolationType = DOMDebugger2.CSPViolationType || (DOMDebugger2.CSPViolationType = {}));
})(DOMDebugger || (DOMDebugger = {}));
var Emulation;
((Emulation2) => {
  let ScreenOrientationType;
  ((ScreenOrientationType2) => {
    ScreenOrientationType2["PortraitPrimary"] = "portraitPrimary";
    ScreenOrientationType2["PortraitSecondary"] = "portraitSecondary";
    ScreenOrientationType2["LandscapePrimary"] = "landscapePrimary";
    ScreenOrientationType2["LandscapeSecondary"] = "landscapeSecondary";
  })(ScreenOrientationType = Emulation2.ScreenOrientationType || (Emulation2.ScreenOrientationType = {}));
  let DisplayFeatureOrientation;
  ((DisplayFeatureOrientation2) => {
    DisplayFeatureOrientation2["Vertical"] = "vertical";
    DisplayFeatureOrientation2["Horizontal"] = "horizontal";
  })(DisplayFeatureOrientation = Emulation2.DisplayFeatureOrientation || (Emulation2.DisplayFeatureOrientation = {}));
  let DevicePostureType;
  ((DevicePostureType2) => {
    DevicePostureType2["Continuous"] = "continuous";
    DevicePostureType2["Folded"] = "folded";
  })(DevicePostureType = Emulation2.DevicePostureType || (Emulation2.DevicePostureType = {}));
  let VirtualTimePolicy;
  ((VirtualTimePolicy2) => {
    VirtualTimePolicy2["Advance"] = "advance";
    VirtualTimePolicy2["Pause"] = "pause";
    VirtualTimePolicy2["PauseIfNetworkFetchesPending"] = "pauseIfNetworkFetchesPending";
  })(VirtualTimePolicy = Emulation2.VirtualTimePolicy || (Emulation2.VirtualTimePolicy = {}));
  let SensorType;
  ((SensorType2) => {
    SensorType2["AbsoluteOrientation"] = "absolute-orientation";
    SensorType2["Accelerometer"] = "accelerometer";
    SensorType2["AmbientLight"] = "ambient-light";
    SensorType2["Gravity"] = "gravity";
    SensorType2["Gyroscope"] = "gyroscope";
    SensorType2["LinearAcceleration"] = "linear-acceleration";
    SensorType2["Magnetometer"] = "magnetometer";
    SensorType2["RelativeOrientation"] = "relative-orientation";
  })(SensorType = Emulation2.SensorType || (Emulation2.SensorType = {}));
  let PressureSource;
  ((PressureSource2) => {
    PressureSource2["Cpu"] = "cpu";
  })(PressureSource = Emulation2.PressureSource || (Emulation2.PressureSource = {}));
  let PressureState;
  ((PressureState2) => {
    PressureState2["Nominal"] = "nominal";
    PressureState2["Fair"] = "fair";
    PressureState2["Serious"] = "serious";
    PressureState2["Critical"] = "critical";
  })(PressureState = Emulation2.PressureState || (Emulation2.PressureState = {}));
  let DisabledImageType;
  ((DisabledImageType2) => {
    DisabledImageType2["Avif"] = "avif";
    DisabledImageType2["Jxl"] = "jxl";
    DisabledImageType2["Webp"] = "webp";
  })(DisabledImageType = Emulation2.DisabledImageType || (Emulation2.DisabledImageType = {}));
  let SetDeviceMetricsOverrideRequestScrollbarType;
  ((SetDeviceMetricsOverrideRequestScrollbarType2) => {
    SetDeviceMetricsOverrideRequestScrollbarType2["Overlay"] = "overlay";
    SetDeviceMetricsOverrideRequestScrollbarType2["Classic"] = "classic";
    SetDeviceMetricsOverrideRequestScrollbarType2["Default"] = "default";
  })(SetDeviceMetricsOverrideRequestScrollbarType = Emulation2.SetDeviceMetricsOverrideRequestScrollbarType || (Emulation2.SetDeviceMetricsOverrideRequestScrollbarType = {}));
  let SetDeviceMetricsOverrideRequestViewportMeta;
  ((SetDeviceMetricsOverrideRequestViewportMeta2) => {
    SetDeviceMetricsOverrideRequestViewportMeta2["Enable"] = "enable";
    SetDeviceMetricsOverrideRequestViewportMeta2["Default"] = "default";
  })(SetDeviceMetricsOverrideRequestViewportMeta = Emulation2.SetDeviceMetricsOverrideRequestViewportMeta || (Emulation2.SetDeviceMetricsOverrideRequestViewportMeta = {}));
  let SetDeviceMetricsOverrideRequestTextLayoutMode;
  ((SetDeviceMetricsOverrideRequestTextLayoutMode2) => {
    SetDeviceMetricsOverrideRequestTextLayoutMode2["Mobile"] = "mobile";
    SetDeviceMetricsOverrideRequestTextLayoutMode2["Default"] = "default";
  })(SetDeviceMetricsOverrideRequestTextLayoutMode = Emulation2.SetDeviceMetricsOverrideRequestTextLayoutMode || (Emulation2.SetDeviceMetricsOverrideRequestTextLayoutMode = {}));
  let SetEmitTouchEventsForMouseRequestConfiguration;
  ((SetEmitTouchEventsForMouseRequestConfiguration2) => {
    SetEmitTouchEventsForMouseRequestConfiguration2["Mobile"] = "mobile";
    SetEmitTouchEventsForMouseRequestConfiguration2["Desktop"] = "desktop";
  })(SetEmitTouchEventsForMouseRequestConfiguration = Emulation2.SetEmitTouchEventsForMouseRequestConfiguration || (Emulation2.SetEmitTouchEventsForMouseRequestConfiguration = {}));
  let SetEmulatedVisionDeficiencyRequestType;
  ((SetEmulatedVisionDeficiencyRequestType2) => {
    SetEmulatedVisionDeficiencyRequestType2["None"] = "none";
    SetEmulatedVisionDeficiencyRequestType2["BlurredVision"] = "blurredVision";
    SetEmulatedVisionDeficiencyRequestType2["ReducedContrast"] = "reducedContrast";
    SetEmulatedVisionDeficiencyRequestType2["Achromatopsia"] = "achromatopsia";
    SetEmulatedVisionDeficiencyRequestType2["Deuteranopia"] = "deuteranopia";
    SetEmulatedVisionDeficiencyRequestType2["Protanopia"] = "protanopia";
    SetEmulatedVisionDeficiencyRequestType2["Tritanopia"] = "tritanopia";
  })(SetEmulatedVisionDeficiencyRequestType = Emulation2.SetEmulatedVisionDeficiencyRequestType || (Emulation2.SetEmulatedVisionDeficiencyRequestType = {}));
  let SetCPUPerformanceOverrideRequestPerformanceTier;
  ((SetCPUPerformanceOverrideRequestPerformanceTier2) => {
    SetCPUPerformanceOverrideRequestPerformanceTier2["Unknown"] = "unknown";
    SetCPUPerformanceOverrideRequestPerformanceTier2["Low"] = "low";
    SetCPUPerformanceOverrideRequestPerformanceTier2["Mid"] = "mid";
    SetCPUPerformanceOverrideRequestPerformanceTier2["High"] = "high";
    SetCPUPerformanceOverrideRequestPerformanceTier2["Ultra"] = "ultra";
  })(SetCPUPerformanceOverrideRequestPerformanceTier = Emulation2.SetCPUPerformanceOverrideRequestPerformanceTier || (Emulation2.SetCPUPerformanceOverrideRequestPerformanceTier = {}));
})(Emulation || (Emulation = {}));
var Extensions;
((Extensions2) => {
  let StorageArea;
  ((StorageArea2) => {
    StorageArea2["Session"] = "session";
    StorageArea2["Local"] = "local";
    StorageArea2["Sync"] = "sync";
    StorageArea2["Managed"] = "managed";
  })(StorageArea = Extensions2.StorageArea || (Extensions2.StorageArea = {}));
})(Extensions || (Extensions = {}));
var Fetch;
((Fetch2) => {
  let RequestStage;
  ((RequestStage2) => {
    RequestStage2["Request"] = "Request";
    RequestStage2["Response"] = "Response";
  })(RequestStage = Fetch2.RequestStage || (Fetch2.RequestStage = {}));
  let AuthChallengeSource;
  ((AuthChallengeSource2) => {
    AuthChallengeSource2["Server"] = "Server";
    AuthChallengeSource2["Proxy"] = "Proxy";
  })(AuthChallengeSource = Fetch2.AuthChallengeSource || (Fetch2.AuthChallengeSource = {}));
  let AuthChallengeResponseResponse;
  ((AuthChallengeResponseResponse2) => {
    AuthChallengeResponseResponse2["Default"] = "Default";
    AuthChallengeResponseResponse2["CancelAuth"] = "CancelAuth";
    AuthChallengeResponseResponse2["ProvideCredentials"] = "ProvideCredentials";
  })(AuthChallengeResponseResponse = Fetch2.AuthChallengeResponseResponse || (Fetch2.AuthChallengeResponseResponse = {}));
})(Fetch || (Fetch = {}));
var IndexedDB;
((IndexedDB2) => {
  let KeyType;
  ((KeyType2) => {
    KeyType2["Number"] = "number";
    KeyType2["String"] = "string";
    KeyType2["Date"] = "date";
    KeyType2["Array"] = "array";
  })(KeyType = IndexedDB2.KeyType || (IndexedDB2.KeyType = {}));
  let KeyPathType;
  ((KeyPathType2) => {
    KeyPathType2["Null"] = "null";
    KeyPathType2["String"] = "string";
    KeyPathType2["Array"] = "array";
  })(KeyPathType = IndexedDB2.KeyPathType || (IndexedDB2.KeyPathType = {}));
})(IndexedDB || (IndexedDB = {}));
var Input;
((Input2) => {
  let GestureSourceType;
  ((GestureSourceType2) => {
    GestureSourceType2["Default"] = "default";
    GestureSourceType2["Touch"] = "touch";
    GestureSourceType2["Mouse"] = "mouse";
  })(GestureSourceType = Input2.GestureSourceType || (Input2.GestureSourceType = {}));
  let MouseButton;
  ((MouseButton2) => {
    MouseButton2["None"] = "none";
    MouseButton2["Left"] = "left";
    MouseButton2["Middle"] = "middle";
    MouseButton2["Right"] = "right";
    MouseButton2["Back"] = "back";
    MouseButton2["Forward"] = "forward";
  })(MouseButton = Input2.MouseButton || (Input2.MouseButton = {}));
  let DispatchDragEventRequestType;
  ((DispatchDragEventRequestType2) => {
    DispatchDragEventRequestType2["DragEnter"] = "dragEnter";
    DispatchDragEventRequestType2["DragOver"] = "dragOver";
    DispatchDragEventRequestType2["Drop"] = "drop";
    DispatchDragEventRequestType2["DragCancel"] = "dragCancel";
  })(DispatchDragEventRequestType = Input2.DispatchDragEventRequestType || (Input2.DispatchDragEventRequestType = {}));
  let DispatchKeyEventRequestType;
  ((DispatchKeyEventRequestType2) => {
    DispatchKeyEventRequestType2["KeyDown"] = "keyDown";
    DispatchKeyEventRequestType2["KeyUp"] = "keyUp";
    DispatchKeyEventRequestType2["RawKeyDown"] = "rawKeyDown";
    DispatchKeyEventRequestType2["Char"] = "char";
  })(DispatchKeyEventRequestType = Input2.DispatchKeyEventRequestType || (Input2.DispatchKeyEventRequestType = {}));
  let DispatchMouseEventRequestType;
  ((DispatchMouseEventRequestType2) => {
    DispatchMouseEventRequestType2["MousePressed"] = "mousePressed";
    DispatchMouseEventRequestType2["MouseReleased"] = "mouseReleased";
    DispatchMouseEventRequestType2["MouseMoved"] = "mouseMoved";
    DispatchMouseEventRequestType2["MouseWheel"] = "mouseWheel";
  })(DispatchMouseEventRequestType = Input2.DispatchMouseEventRequestType || (Input2.DispatchMouseEventRequestType = {}));
  let DispatchMouseEventRequestPointerType;
  ((DispatchMouseEventRequestPointerType2) => {
    DispatchMouseEventRequestPointerType2["Mouse"] = "mouse";
    DispatchMouseEventRequestPointerType2["Pen"] = "pen";
  })(DispatchMouseEventRequestPointerType = Input2.DispatchMouseEventRequestPointerType || (Input2.DispatchMouseEventRequestPointerType = {}));
  let DispatchTouchEventRequestType;
  ((DispatchTouchEventRequestType2) => {
    DispatchTouchEventRequestType2["TouchStart"] = "touchStart";
    DispatchTouchEventRequestType2["TouchEnd"] = "touchEnd";
    DispatchTouchEventRequestType2["TouchMove"] = "touchMove";
    DispatchTouchEventRequestType2["TouchCancel"] = "touchCancel";
  })(DispatchTouchEventRequestType = Input2.DispatchTouchEventRequestType || (Input2.DispatchTouchEventRequestType = {}));
  let EmulateTouchFromMouseEventRequestType;
  ((EmulateTouchFromMouseEventRequestType2) => {
    EmulateTouchFromMouseEventRequestType2["MousePressed"] = "mousePressed";
    EmulateTouchFromMouseEventRequestType2["MouseReleased"] = "mouseReleased";
    EmulateTouchFromMouseEventRequestType2["MouseMoved"] = "mouseMoved";
    EmulateTouchFromMouseEventRequestType2["MouseWheel"] = "mouseWheel";
  })(EmulateTouchFromMouseEventRequestType = Input2.EmulateTouchFromMouseEventRequestType || (Input2.EmulateTouchFromMouseEventRequestType = {}));
})(Input || (Input = {}));
var LayerTree;
((LayerTree2) => {
  let ScrollRectType;
  ((ScrollRectType2) => {
    ScrollRectType2["RepaintsOnScroll"] = "RepaintsOnScroll";
    ScrollRectType2["TouchEventHandler"] = "TouchEventHandler";
    ScrollRectType2["WheelEventHandler"] = "WheelEventHandler";
  })(ScrollRectType = LayerTree2.ScrollRectType || (LayerTree2.ScrollRectType = {}));
})(LayerTree || (LayerTree = {}));
var Log;
((Log2) => {
  let LogEntrySource;
  ((LogEntrySource2) => {
    LogEntrySource2["XML"] = "xml";
    LogEntrySource2["Javascript"] = "javascript";
    LogEntrySource2["Network"] = "network";
    LogEntrySource2["Storage"] = "storage";
    LogEntrySource2["Appcache"] = "appcache";
    LogEntrySource2["Rendering"] = "rendering";
    LogEntrySource2["Security"] = "security";
    LogEntrySource2["Deprecation"] = "deprecation";
    LogEntrySource2["Worker"] = "worker";
    LogEntrySource2["Violation"] = "violation";
    LogEntrySource2["Intervention"] = "intervention";
    LogEntrySource2["Recommendation"] = "recommendation";
    LogEntrySource2["Other"] = "other";
  })(LogEntrySource = Log2.LogEntrySource || (Log2.LogEntrySource = {}));
  let LogEntryLevel;
  ((LogEntryLevel2) => {
    LogEntryLevel2["Verbose"] = "verbose";
    LogEntryLevel2["Info"] = "info";
    LogEntryLevel2["Warning"] = "warning";
    LogEntryLevel2["Error"] = "error";
  })(LogEntryLevel = Log2.LogEntryLevel || (Log2.LogEntryLevel = {}));
  let LogEntryCategory;
  ((LogEntryCategory2) => {
    LogEntryCategory2["Cors"] = "cors";
    LogEntryCategory2["Fetch4xx"] = "fetch-4xx";
    LogEntryCategory2["Xhr4xx"] = "xhr-4xx";
  })(LogEntryCategory = Log2.LogEntryCategory || (Log2.LogEntryCategory = {}));
  let ViolationSettingName;
  ((ViolationSettingName2) => {
    ViolationSettingName2["LongTask"] = "longTask";
    ViolationSettingName2["LongLayout"] = "longLayout";
    ViolationSettingName2["BlockedEvent"] = "blockedEvent";
    ViolationSettingName2["BlockedParser"] = "blockedParser";
    ViolationSettingName2["DiscouragedAPIUse"] = "discouragedAPIUse";
    ViolationSettingName2["Handler"] = "handler";
    ViolationSettingName2["RecurringHandler"] = "recurringHandler";
  })(ViolationSettingName = Log2.ViolationSettingName || (Log2.ViolationSettingName = {}));
})(Log || (Log = {}));
var Media;
((Media2) => {
  let PlayerMessageLevel;
  ((PlayerMessageLevel2) => {
    PlayerMessageLevel2["Error"] = "error";
    PlayerMessageLevel2["Warning"] = "warning";
    PlayerMessageLevel2["Info"] = "info";
    PlayerMessageLevel2["Debug"] = "debug";
  })(PlayerMessageLevel = Media2.PlayerMessageLevel || (Media2.PlayerMessageLevel = {}));
})(Media || (Media = {}));
var Memory;
((Memory2) => {
  let PressureLevel;
  ((PressureLevel2) => {
    PressureLevel2["Moderate"] = "moderate";
    PressureLevel2["Critical"] = "critical";
  })(PressureLevel = Memory2.PressureLevel || (Memory2.PressureLevel = {}));
})(Memory || (Memory = {}));
var Network;
((Network2) => {
  let ResourceType5;
  ((ResourceType6) => {
    ResourceType6["Document"] = "Document";
    ResourceType6["Stylesheet"] = "Stylesheet";
    ResourceType6["Image"] = "Image";
    ResourceType6["Media"] = "Media";
    ResourceType6["Font"] = "Font";
    ResourceType6["Script"] = "Script";
    ResourceType6["TextTrack"] = "TextTrack";
    ResourceType6["XHR"] = "XHR";
    ResourceType6["Fetch"] = "Fetch";
    ResourceType6["Prefetch"] = "Prefetch";
    ResourceType6["EventSource"] = "EventSource";
    ResourceType6["WebSocket"] = "WebSocket";
    ResourceType6["Manifest"] = "Manifest";
    ResourceType6["SignedExchange"] = "SignedExchange";
    ResourceType6["Ping"] = "Ping";
    ResourceType6["CSPViolationReport"] = "CSPViolationReport";
    ResourceType6["Preflight"] = "Preflight";
    ResourceType6["FedCM"] = "FedCM";
    ResourceType6["EmailVerification"] = "EmailVerification";
    ResourceType6["Other"] = "Other";
  })(ResourceType5 = Network2.ResourceType || (Network2.ResourceType = {}));
  let ErrorReason;
  ((ErrorReason2) => {
    ErrorReason2["Failed"] = "Failed";
    ErrorReason2["Aborted"] = "Aborted";
    ErrorReason2["TimedOut"] = "TimedOut";
    ErrorReason2["AccessDenied"] = "AccessDenied";
    ErrorReason2["ConnectionClosed"] = "ConnectionClosed";
    ErrorReason2["ConnectionReset"] = "ConnectionReset";
    ErrorReason2["ConnectionRefused"] = "ConnectionRefused";
    ErrorReason2["ConnectionAborted"] = "ConnectionAborted";
    ErrorReason2["ConnectionFailed"] = "ConnectionFailed";
    ErrorReason2["NameNotResolved"] = "NameNotResolved";
    ErrorReason2["InternetDisconnected"] = "InternetDisconnected";
    ErrorReason2["AddressUnreachable"] = "AddressUnreachable";
    ErrorReason2["BlockedByClient"] = "BlockedByClient";
    ErrorReason2["BlockedByResponse"] = "BlockedByResponse";
  })(ErrorReason = Network2.ErrorReason || (Network2.ErrorReason = {}));
  let ConnectionType;
  ((ConnectionType2) => {
    ConnectionType2["None"] = "none";
    ConnectionType2["Cellular2g"] = "cellular2g";
    ConnectionType2["Cellular3g"] = "cellular3g";
    ConnectionType2["Cellular4g"] = "cellular4g";
    ConnectionType2["Bluetooth"] = "bluetooth";
    ConnectionType2["Ethernet"] = "ethernet";
    ConnectionType2["Wifi"] = "wifi";
    ConnectionType2["Wimax"] = "wimax";
    ConnectionType2["Other"] = "other";
  })(ConnectionType = Network2.ConnectionType || (Network2.ConnectionType = {}));
  let CookieSameSite;
  ((CookieSameSite2) => {
    CookieSameSite2["Strict"] = "Strict";
    CookieSameSite2["Lax"] = "Lax";
    CookieSameSite2["None"] = "None";
  })(CookieSameSite = Network2.CookieSameSite || (Network2.CookieSameSite = {}));
  let CookiePriority;
  ((CookiePriority2) => {
    CookiePriority2["Low"] = "Low";
    CookiePriority2["Medium"] = "Medium";
    CookiePriority2["High"] = "High";
  })(CookiePriority = Network2.CookiePriority || (Network2.CookiePriority = {}));
  let CookieSourceScheme;
  ((CookieSourceScheme2) => {
    CookieSourceScheme2["Unset"] = "Unset";
    CookieSourceScheme2["NonSecure"] = "NonSecure";
    CookieSourceScheme2["Secure"] = "Secure";
  })(CookieSourceScheme = Network2.CookieSourceScheme || (Network2.CookieSourceScheme = {}));
  let ResourcePriority;
  ((ResourcePriority2) => {
    ResourcePriority2["VeryLow"] = "VeryLow";
    ResourcePriority2["Low"] = "Low";
    ResourcePriority2["Medium"] = "Medium";
    ResourcePriority2["High"] = "High";
    ResourcePriority2["VeryHigh"] = "VeryHigh";
  })(ResourcePriority = Network2.ResourcePriority || (Network2.ResourcePriority = {}));
  let RenderBlockingBehavior;
  ((RenderBlockingBehavior2) => {
    RenderBlockingBehavior2["Blocking"] = "Blocking";
    RenderBlockingBehavior2["InBodyParserBlocking"] = "InBodyParserBlocking";
    RenderBlockingBehavior2["NonBlocking"] = "NonBlocking";
    RenderBlockingBehavior2["NonBlockingDynamic"] = "NonBlockingDynamic";
    RenderBlockingBehavior2["PotentiallyBlocking"] = "PotentiallyBlocking";
  })(RenderBlockingBehavior = Network2.RenderBlockingBehavior || (Network2.RenderBlockingBehavior = {}));
  let RequestReferrerPolicy;
  ((RequestReferrerPolicy2) => {
    RequestReferrerPolicy2["UnsafeUrl"] = "unsafe-url";
    RequestReferrerPolicy2["NoReferrerWhenDowngrade"] = "no-referrer-when-downgrade";
    RequestReferrerPolicy2["NoReferrer"] = "no-referrer";
    RequestReferrerPolicy2["Origin"] = "origin";
    RequestReferrerPolicy2["OriginWhenCrossOrigin"] = "origin-when-cross-origin";
    RequestReferrerPolicy2["SameOrigin"] = "same-origin";
    RequestReferrerPolicy2["StrictOrigin"] = "strict-origin";
    RequestReferrerPolicy2["StrictOriginWhenCrossOrigin"] = "strict-origin-when-cross-origin";
  })(RequestReferrerPolicy = Network2.RequestReferrerPolicy || (Network2.RequestReferrerPolicy = {}));
  let CertificateTransparencyCompliance;
  ((CertificateTransparencyCompliance2) => {
    CertificateTransparencyCompliance2["Unknown"] = "unknown";
    CertificateTransparencyCompliance2["NotCompliant"] = "not-compliant";
    CertificateTransparencyCompliance2["Compliant"] = "compliant";
  })(CertificateTransparencyCompliance = Network2.CertificateTransparencyCompliance || (Network2.CertificateTransparencyCompliance = {}));
  let BlockedReason;
  ((BlockedReason2) => {
    BlockedReason2["Other"] = "other";
    BlockedReason2["Csp"] = "csp";
    BlockedReason2["MixedContent"] = "mixed-content";
    BlockedReason2["Origin"] = "origin";
    BlockedReason2["Inspector"] = "inspector";
    BlockedReason2["Integrity"] = "integrity";
    BlockedReason2["SubresourceFilter"] = "subresource-filter";
    BlockedReason2["ContentType"] = "content-type";
    BlockedReason2["CoepFrameResourceNeedsCoepHeader"] = "coep-frame-resource-needs-coep-header";
    BlockedReason2["CoopSandboxedIframeCannotNavigateToCoopPage"] = "coop-sandboxed-iframe-cannot-navigate-to-coop-page";
    BlockedReason2["CorpNotSameOrigin"] = "corp-not-same-origin";
    BlockedReason2["CorpNotSameOriginAfterDefaultedToSameOriginByCoep"] = "corp-not-same-origin-after-defaulted-to-same-origin-by-coep";
    BlockedReason2["CorpNotSameOriginAfterDefaultedToSameOriginByDip"] = "corp-not-same-origin-after-defaulted-to-same-origin-by-dip";
    BlockedReason2["CorpNotSameOriginAfterDefaultedToSameOriginByCoepAndDip"] = "corp-not-same-origin-after-defaulted-to-same-origin-by-coep-and-dip";
    BlockedReason2["CorpNotSameSite"] = "corp-not-same-site";
    BlockedReason2["SriMessageSignatureMismatch"] = "sri-message-signature-mismatch";
  })(BlockedReason = Network2.BlockedReason || (Network2.BlockedReason = {}));
  let CorsError;
  ((CorsError2) => {
    CorsError2["DisallowedByMode"] = "DisallowedByMode";
    CorsError2["InvalidResponse"] = "InvalidResponse";
    CorsError2["WildcardOriginNotAllowed"] = "WildcardOriginNotAllowed";
    CorsError2["MissingAllowOriginHeader"] = "MissingAllowOriginHeader";
    CorsError2["MultipleAllowOriginValues"] = "MultipleAllowOriginValues";
    CorsError2["InvalidAllowOriginValue"] = "InvalidAllowOriginValue";
    CorsError2["AllowOriginMismatch"] = "AllowOriginMismatch";
    CorsError2["InvalidAllowCredentials"] = "InvalidAllowCredentials";
    CorsError2["CorsDisabledScheme"] = "CorsDisabledScheme";
    CorsError2["PreflightInvalidStatus"] = "PreflightInvalidStatus";
    CorsError2["PreflightDisallowedRedirect"] = "PreflightDisallowedRedirect";
    CorsError2["PreflightWildcardOriginNotAllowed"] = "PreflightWildcardOriginNotAllowed";
    CorsError2["PreflightMissingAllowOriginHeader"] = "PreflightMissingAllowOriginHeader";
    CorsError2["PreflightMultipleAllowOriginValues"] = "PreflightMultipleAllowOriginValues";
    CorsError2["PreflightInvalidAllowOriginValue"] = "PreflightInvalidAllowOriginValue";
    CorsError2["PreflightAllowOriginMismatch"] = "PreflightAllowOriginMismatch";
    CorsError2["PreflightInvalidAllowCredentials"] = "PreflightInvalidAllowCredentials";
    CorsError2["PreflightMissingAllowExternal"] = "PreflightMissingAllowExternal";
    CorsError2["PreflightInvalidAllowExternal"] = "PreflightInvalidAllowExternal";
    CorsError2["InvalidAllowMethodsPreflightResponse"] = "InvalidAllowMethodsPreflightResponse";
    CorsError2["InvalidAllowHeadersPreflightResponse"] = "InvalidAllowHeadersPreflightResponse";
    CorsError2["MethodDisallowedByPreflightResponse"] = "MethodDisallowedByPreflightResponse";
    CorsError2["HeaderDisallowedByPreflightResponse"] = "HeaderDisallowedByPreflightResponse";
    CorsError2["RedirectContainsCredentials"] = "RedirectContainsCredentials";
    CorsError2["InsecureLocalNetwork"] = "InsecureLocalNetwork";
    CorsError2["InvalidLocalNetworkAccess"] = "InvalidLocalNetworkAccess";
    CorsError2["NoCorsRedirectModeNotFollow"] = "NoCorsRedirectModeNotFollow";
    CorsError2["LocalNetworkAccessPermissionDenied"] = "LocalNetworkAccessPermissionDenied";
  })(CorsError = Network2.CorsError || (Network2.CorsError = {}));
  let ServiceWorkerResponseSource;
  ((ServiceWorkerResponseSource2) => {
    ServiceWorkerResponseSource2["CacheStorage"] = "cache-storage";
    ServiceWorkerResponseSource2["HttpCache"] = "http-cache";
    ServiceWorkerResponseSource2["FallbackCode"] = "fallback-code";
    ServiceWorkerResponseSource2["Network"] = "network";
  })(ServiceWorkerResponseSource = Network2.ServiceWorkerResponseSource || (Network2.ServiceWorkerResponseSource = {}));
  let TrustTokenParamsRefreshPolicy;
  ((TrustTokenParamsRefreshPolicy2) => {
    TrustTokenParamsRefreshPolicy2["UseCached"] = "UseCached";
    TrustTokenParamsRefreshPolicy2["Refresh"] = "Refresh";
  })(TrustTokenParamsRefreshPolicy = Network2.TrustTokenParamsRefreshPolicy || (Network2.TrustTokenParamsRefreshPolicy = {}));
  let TrustTokenOperationType;
  ((TrustTokenOperationType2) => {
    TrustTokenOperationType2["Issuance"] = "Issuance";
    TrustTokenOperationType2["Redemption"] = "Redemption";
    TrustTokenOperationType2["Signing"] = "Signing";
  })(TrustTokenOperationType = Network2.TrustTokenOperationType || (Network2.TrustTokenOperationType = {}));
  let AlternateProtocolUsage;
  ((AlternateProtocolUsage2) => {
    AlternateProtocolUsage2["AlternativeJobWonWithoutRace"] = "alternativeJobWonWithoutRace";
    AlternateProtocolUsage2["AlternativeJobWonRace"] = "alternativeJobWonRace";
    AlternateProtocolUsage2["MainJobWonRace"] = "mainJobWonRace";
    AlternateProtocolUsage2["MappingMissing"] = "mappingMissing";
    AlternateProtocolUsage2["Broken"] = "broken";
    AlternateProtocolUsage2["DnsAlpnH3JobWonWithoutRace"] = "dnsAlpnH3JobWonWithoutRace";
    AlternateProtocolUsage2["DnsAlpnH3JobWonRace"] = "dnsAlpnH3JobWonRace";
    AlternateProtocolUsage2["UnspecifiedReason"] = "unspecifiedReason";
  })(AlternateProtocolUsage = Network2.AlternateProtocolUsage || (Network2.AlternateProtocolUsage = {}));
  let ServiceWorkerRouterSource;
  ((ServiceWorkerRouterSource2) => {
    ServiceWorkerRouterSource2["Network"] = "network";
    ServiceWorkerRouterSource2["Cache"] = "cache";
    ServiceWorkerRouterSource2["FetchEvent"] = "fetch-event";
    ServiceWorkerRouterSource2["RaceNetworkAndFetchHandler"] = "race-network-and-fetch-handler";
    ServiceWorkerRouterSource2["RaceNetworkAndCache"] = "race-network-and-cache";
  })(ServiceWorkerRouterSource = Network2.ServiceWorkerRouterSource || (Network2.ServiceWorkerRouterSource = {}));
  let InitiatorType;
  ((InitiatorType2) => {
    InitiatorType2["Parser"] = "parser";
    InitiatorType2["Script"] = "script";
    InitiatorType2["Preload"] = "preload";
    InitiatorType2["SignedExchange"] = "SignedExchange";
    InitiatorType2["Preflight"] = "preflight";
    InitiatorType2["FedCM"] = "FedCM";
    InitiatorType2["EmailVerification"] = "EmailVerification";
    InitiatorType2["Other"] = "other";
  })(InitiatorType = Network2.InitiatorType || (Network2.InitiatorType = {}));
  let SetCookieBlockedReason;
  ((SetCookieBlockedReason2) => {
    SetCookieBlockedReason2["SecureOnly"] = "SecureOnly";
    SetCookieBlockedReason2["SameSiteStrict"] = "SameSiteStrict";
    SetCookieBlockedReason2["SameSiteLax"] = "SameSiteLax";
    SetCookieBlockedReason2["SameSiteUnspecifiedTreatedAsLax"] = "SameSiteUnspecifiedTreatedAsLax";
    SetCookieBlockedReason2["SameSiteNoneInsecure"] = "SameSiteNoneInsecure";
    SetCookieBlockedReason2["UserPreferences"] = "UserPreferences";
    SetCookieBlockedReason2["ThirdPartyPhaseout"] = "ThirdPartyPhaseout";
    SetCookieBlockedReason2["SyntaxError"] = "SyntaxError";
    SetCookieBlockedReason2["SchemeNotSupported"] = "SchemeNotSupported";
    SetCookieBlockedReason2["OverwriteSecure"] = "OverwriteSecure";
    SetCookieBlockedReason2["InvalidDomain"] = "InvalidDomain";
    SetCookieBlockedReason2["InvalidPrefix"] = "InvalidPrefix";
    SetCookieBlockedReason2["UnknownError"] = "UnknownError";
    SetCookieBlockedReason2["SchemefulSameSiteStrict"] = "SchemefulSameSiteStrict";
    SetCookieBlockedReason2["SchemefulSameSiteLax"] = "SchemefulSameSiteLax";
    SetCookieBlockedReason2["SchemefulSameSiteUnspecifiedTreatedAsLax"] = "SchemefulSameSiteUnspecifiedTreatedAsLax";
    SetCookieBlockedReason2["NameValuePairExceedsMaxSize"] = "NameValuePairExceedsMaxSize";
    SetCookieBlockedReason2["DisallowedCharacter"] = "DisallowedCharacter";
    SetCookieBlockedReason2["NoCookieContent"] = "NoCookieContent";
  })(SetCookieBlockedReason = Network2.SetCookieBlockedReason || (Network2.SetCookieBlockedReason = {}));
  let CookieBlockedReason;
  ((CookieBlockedReason2) => {
    CookieBlockedReason2["SecureOnly"] = "SecureOnly";
    CookieBlockedReason2["NotOnPath"] = "NotOnPath";
    CookieBlockedReason2["DomainMismatch"] = "DomainMismatch";
    CookieBlockedReason2["SameSiteStrict"] = "SameSiteStrict";
    CookieBlockedReason2["SameSiteLax"] = "SameSiteLax";
    CookieBlockedReason2["SameSiteUnspecifiedTreatedAsLax"] = "SameSiteUnspecifiedTreatedAsLax";
    CookieBlockedReason2["SameSiteNoneInsecure"] = "SameSiteNoneInsecure";
    CookieBlockedReason2["UserPreferences"] = "UserPreferences";
    CookieBlockedReason2["ThirdPartyPhaseout"] = "ThirdPartyPhaseout";
    CookieBlockedReason2["UnknownError"] = "UnknownError";
    CookieBlockedReason2["SchemefulSameSiteStrict"] = "SchemefulSameSiteStrict";
    CookieBlockedReason2["SchemefulSameSiteLax"] = "SchemefulSameSiteLax";
    CookieBlockedReason2["SchemefulSameSiteUnspecifiedTreatedAsLax"] = "SchemefulSameSiteUnspecifiedTreatedAsLax";
    CookieBlockedReason2["NameValuePairExceedsMaxSize"] = "NameValuePairExceedsMaxSize";
    CookieBlockedReason2["PortMismatch"] = "PortMismatch";
    CookieBlockedReason2["SchemeMismatch"] = "SchemeMismatch";
    CookieBlockedReason2["AnonymousContext"] = "AnonymousContext";
  })(CookieBlockedReason = Network2.CookieBlockedReason || (Network2.CookieBlockedReason = {}));
  let CookieExemptionReason;
  ((CookieExemptionReason2) => {
    CookieExemptionReason2["None"] = "None";
    CookieExemptionReason2["UserSetting"] = "UserSetting";
    CookieExemptionReason2["EnterprisePolicy"] = "EnterprisePolicy";
    CookieExemptionReason2["StorageAccess"] = "StorageAccess";
    CookieExemptionReason2["TopLevelStorageAccess"] = "TopLevelStorageAccess";
    CookieExemptionReason2["Scheme"] = "Scheme";
    CookieExemptionReason2["SameSiteNoneCookiesInSandbox"] = "SameSiteNoneCookiesInSandbox";
  })(CookieExemptionReason = Network2.CookieExemptionReason || (Network2.CookieExemptionReason = {}));
  let AuthChallengeSource;
  ((AuthChallengeSource2) => {
    AuthChallengeSource2["Server"] = "Server";
    AuthChallengeSource2["Proxy"] = "Proxy";
  })(AuthChallengeSource = Network2.AuthChallengeSource || (Network2.AuthChallengeSource = {}));
  let AuthChallengeResponseResponse;
  ((AuthChallengeResponseResponse2) => {
    AuthChallengeResponseResponse2["Default"] = "Default";
    AuthChallengeResponseResponse2["CancelAuth"] = "CancelAuth";
    AuthChallengeResponseResponse2["ProvideCredentials"] = "ProvideCredentials";
  })(AuthChallengeResponseResponse = Network2.AuthChallengeResponseResponse || (Network2.AuthChallengeResponseResponse = {}));
  let SignedExchangeErrorField;
  ((SignedExchangeErrorField2) => {
    SignedExchangeErrorField2["SignatureSig"] = "signatureSig";
    SignedExchangeErrorField2["SignatureIntegrity"] = "signatureIntegrity";
    SignedExchangeErrorField2["SignatureCertUrl"] = "signatureCertUrl";
    SignedExchangeErrorField2["SignatureCertSha256"] = "signatureCertSha256";
    SignedExchangeErrorField2["SignatureValidityUrl"] = "signatureValidityUrl";
    SignedExchangeErrorField2["SignatureTimestamps"] = "signatureTimestamps";
  })(SignedExchangeErrorField = Network2.SignedExchangeErrorField || (Network2.SignedExchangeErrorField = {}));
  let DirectSocketDnsQueryType;
  ((DirectSocketDnsQueryType2) => {
    DirectSocketDnsQueryType2["Ipv4"] = "ipv4";
    DirectSocketDnsQueryType2["Ipv6"] = "ipv6";
  })(DirectSocketDnsQueryType = Network2.DirectSocketDnsQueryType || (Network2.DirectSocketDnsQueryType = {}));
  let LocalNetworkAccessRequestPolicy;
  ((LocalNetworkAccessRequestPolicy2) => {
    LocalNetworkAccessRequestPolicy2["Allow"] = "Allow";
    LocalNetworkAccessRequestPolicy2["BlockFromInsecureToMorePrivate"] = "BlockFromInsecureToMorePrivate";
    LocalNetworkAccessRequestPolicy2["WarnFromInsecureToMorePrivate"] = "WarnFromInsecureToMorePrivate";
    LocalNetworkAccessRequestPolicy2["PermissionBlock"] = "PermissionBlock";
    LocalNetworkAccessRequestPolicy2["PermissionWarn"] = "PermissionWarn";
  })(LocalNetworkAccessRequestPolicy = Network2.LocalNetworkAccessRequestPolicy || (Network2.LocalNetworkAccessRequestPolicy = {}));
  let IPAddressSpace;
  ((IPAddressSpace2) => {
    IPAddressSpace2["Loopback"] = "Loopback";
    IPAddressSpace2["Local"] = "Local";
    IPAddressSpace2["Public"] = "Public";
    IPAddressSpace2["Unknown"] = "Unknown";
  })(IPAddressSpace = Network2.IPAddressSpace || (Network2.IPAddressSpace = {}));
  let CrossOriginOpenerPolicyValue;
  ((CrossOriginOpenerPolicyValue2) => {
    CrossOriginOpenerPolicyValue2["SameOrigin"] = "SameOrigin";
    CrossOriginOpenerPolicyValue2["SameOriginAllowPopups"] = "SameOriginAllowPopups";
    CrossOriginOpenerPolicyValue2["RestrictProperties"] = "RestrictProperties";
    CrossOriginOpenerPolicyValue2["UnsafeNone"] = "UnsafeNone";
    CrossOriginOpenerPolicyValue2["SameOriginPlusCoep"] = "SameOriginPlusCoep";
    CrossOriginOpenerPolicyValue2["RestrictPropertiesPlusCoep"] = "RestrictPropertiesPlusCoep";
    CrossOriginOpenerPolicyValue2["NoopenerAllowPopups"] = "NoopenerAllowPopups";
  })(CrossOriginOpenerPolicyValue = Network2.CrossOriginOpenerPolicyValue || (Network2.CrossOriginOpenerPolicyValue = {}));
  let CrossOriginEmbedderPolicyValue;
  ((CrossOriginEmbedderPolicyValue2) => {
    CrossOriginEmbedderPolicyValue2["None"] = "None";
    CrossOriginEmbedderPolicyValue2["Credentialless"] = "Credentialless";
    CrossOriginEmbedderPolicyValue2["RequireCorp"] = "RequireCorp";
  })(CrossOriginEmbedderPolicyValue = Network2.CrossOriginEmbedderPolicyValue || (Network2.CrossOriginEmbedderPolicyValue = {}));
  let ContentSecurityPolicySource;
  ((ContentSecurityPolicySource2) => {
    ContentSecurityPolicySource2["HTTP"] = "HTTP";
    ContentSecurityPolicySource2["Meta"] = "Meta";
  })(ContentSecurityPolicySource = Network2.ContentSecurityPolicySource || (Network2.ContentSecurityPolicySource = {}));
  let ReportStatus;
  ((ReportStatus2) => {
    ReportStatus2["Queued"] = "Queued";
    ReportStatus2["Pending"] = "Pending";
    ReportStatus2["MarkedForRemoval"] = "MarkedForRemoval";
    ReportStatus2["Success"] = "Success";
  })(ReportStatus = Network2.ReportStatus || (Network2.ReportStatus = {}));
  let DeviceBoundSessionWithUsageUsage;
  ((DeviceBoundSessionWithUsageUsage2) => {
    DeviceBoundSessionWithUsageUsage2["NotInScope"] = "NotInScope";
    DeviceBoundSessionWithUsageUsage2["InScopeRefreshNotYetNeeded"] = "InScopeRefreshNotYetNeeded";
    DeviceBoundSessionWithUsageUsage2["InScopeRefreshNotAllowed"] = "InScopeRefreshNotAllowed";
    DeviceBoundSessionWithUsageUsage2["ProactiveRefreshNotPossible"] = "ProactiveRefreshNotPossible";
    DeviceBoundSessionWithUsageUsage2["ProactiveRefreshAttempted"] = "ProactiveRefreshAttempted";
    DeviceBoundSessionWithUsageUsage2["Deferred"] = "Deferred";
  })(DeviceBoundSessionWithUsageUsage = Network2.DeviceBoundSessionWithUsageUsage || (Network2.DeviceBoundSessionWithUsageUsage = {}));
  let DeviceBoundSessionUrlRuleRuleType;
  ((DeviceBoundSessionUrlRuleRuleType2) => {
    DeviceBoundSessionUrlRuleRuleType2["Exclude"] = "Exclude";
    DeviceBoundSessionUrlRuleRuleType2["Include"] = "Include";
  })(DeviceBoundSessionUrlRuleRuleType = Network2.DeviceBoundSessionUrlRuleRuleType || (Network2.DeviceBoundSessionUrlRuleRuleType = {}));
  let DeviceBoundSessionFetchResult;
  ((DeviceBoundSessionFetchResult2) => {
    DeviceBoundSessionFetchResult2["Success"] = "Success";
    DeviceBoundSessionFetchResult2["SigningKeyGenerationError"] = "SigningKeyGenerationError";
    DeviceBoundSessionFetchResult2["AttestationKeyGenerationError"] = "AttestationKeyGenerationError";
    DeviceBoundSessionFetchResult2["SigningError"] = "SigningError";
    DeviceBoundSessionFetchResult2["TransientSigningError"] = "TransientSigningError";
    DeviceBoundSessionFetchResult2["ServerRequestedTermination"] = "ServerRequestedTermination";
    DeviceBoundSessionFetchResult2["InvalidSessionId"] = "InvalidSessionId";
    DeviceBoundSessionFetchResult2["InvalidChallenge"] = "InvalidChallenge";
    DeviceBoundSessionFetchResult2["TooManyChallenges"] = "TooManyChallenges";
    DeviceBoundSessionFetchResult2["InvalidFetcherUrl"] = "InvalidFetcherUrl";
    DeviceBoundSessionFetchResult2["InvalidRefreshUrl"] = "InvalidRefreshUrl";
    DeviceBoundSessionFetchResult2["TransientHttpError"] = "TransientHttpError";
    DeviceBoundSessionFetchResult2["ScopeOriginSameSiteMismatch"] = "ScopeOriginSameSiteMismatch";
    DeviceBoundSessionFetchResult2["RefreshUrlSameSiteMismatch"] = "RefreshUrlSameSiteMismatch";
    DeviceBoundSessionFetchResult2["MismatchedSessionId"] = "MismatchedSessionId";
    DeviceBoundSessionFetchResult2["MissingScope"] = "MissingScope";
    DeviceBoundSessionFetchResult2["NoCredentials"] = "NoCredentials";
    DeviceBoundSessionFetchResult2["SubdomainRegistrationWellKnownUnavailable"] = "SubdomainRegistrationWellKnownUnavailable";
    DeviceBoundSessionFetchResult2["SubdomainRegistrationUnauthorized"] = "SubdomainRegistrationUnauthorized";
    DeviceBoundSessionFetchResult2["SubdomainRegistrationWellKnownMalformed"] = "SubdomainRegistrationWellKnownMalformed";
    DeviceBoundSessionFetchResult2["SessionProviderWellKnownUnavailable"] = "SessionProviderWellKnownUnavailable";
    DeviceBoundSessionFetchResult2["RelyingPartyWellKnownUnavailable"] = "RelyingPartyWellKnownUnavailable";
    DeviceBoundSessionFetchResult2["FederatedKeyThumbprintMismatch"] = "FederatedKeyThumbprintMismatch";
    DeviceBoundSessionFetchResult2["InvalidFederatedSessionUrl"] = "InvalidFederatedSessionUrl";
    DeviceBoundSessionFetchResult2["InvalidFederatedKey"] = "InvalidFederatedKey";
    DeviceBoundSessionFetchResult2["TooManyRelyingOriginLabels"] = "TooManyRelyingOriginLabels";
    DeviceBoundSessionFetchResult2["BoundCookieSetForbidden"] = "BoundCookieSetForbidden";
    DeviceBoundSessionFetchResult2["NetError"] = "NetError";
    DeviceBoundSessionFetchResult2["ProxyError"] = "ProxyError";
    DeviceBoundSessionFetchResult2["EmptySessionConfig"] = "EmptySessionConfig";
    DeviceBoundSessionFetchResult2["InvalidCredentialsConfig"] = "InvalidCredentialsConfig";
    DeviceBoundSessionFetchResult2["InvalidCredentialsType"] = "InvalidCredentialsType";
    DeviceBoundSessionFetchResult2["InvalidCredentialsEmptyName"] = "InvalidCredentialsEmptyName";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookie"] = "InvalidCredentialsCookie";
    DeviceBoundSessionFetchResult2["PersistentHttpError"] = "PersistentHttpError";
    DeviceBoundSessionFetchResult2["RegistrationAttemptedChallenge"] = "RegistrationAttemptedChallenge";
    DeviceBoundSessionFetchResult2["InvalidScopeOrigin"] = "InvalidScopeOrigin";
    DeviceBoundSessionFetchResult2["ScopeOriginContainsPath"] = "ScopeOriginContainsPath";
    DeviceBoundSessionFetchResult2["RefreshInitiatorNotString"] = "RefreshInitiatorNotString";
    DeviceBoundSessionFetchResult2["RefreshInitiatorInvalidHostPattern"] = "RefreshInitiatorInvalidHostPattern";
    DeviceBoundSessionFetchResult2["InvalidScopeSpecification"] = "InvalidScopeSpecification";
    DeviceBoundSessionFetchResult2["MissingScopeSpecificationType"] = "MissingScopeSpecificationType";
    DeviceBoundSessionFetchResult2["EmptyScopeSpecificationDomain"] = "EmptyScopeSpecificationDomain";
    DeviceBoundSessionFetchResult2["EmptyScopeSpecificationPath"] = "EmptyScopeSpecificationPath";
    DeviceBoundSessionFetchResult2["InvalidScopeSpecificationType"] = "InvalidScopeSpecificationType";
    DeviceBoundSessionFetchResult2["InvalidScopeIncludeSite"] = "InvalidScopeIncludeSite";
    DeviceBoundSessionFetchResult2["MissingScopeIncludeSite"] = "MissingScopeIncludeSite";
    DeviceBoundSessionFetchResult2["FederatedNotAuthorizedByProvider"] = "FederatedNotAuthorizedByProvider";
    DeviceBoundSessionFetchResult2["FederatedNotAuthorizedByRelyingParty"] = "FederatedNotAuthorizedByRelyingParty";
    DeviceBoundSessionFetchResult2["SessionProviderWellKnownMalformed"] = "SessionProviderWellKnownMalformed";
    DeviceBoundSessionFetchResult2["SessionProviderWellKnownHasProviderOrigin"] = "SessionProviderWellKnownHasProviderOrigin";
    DeviceBoundSessionFetchResult2["RelyingPartyWellKnownMalformed"] = "RelyingPartyWellKnownMalformed";
    DeviceBoundSessionFetchResult2["RelyingPartyWellKnownHasRelyingOrigins"] = "RelyingPartyWellKnownHasRelyingOrigins";
    DeviceBoundSessionFetchResult2["InvalidFederatedSessionProviderSessionMissing"] = "InvalidFederatedSessionProviderSessionMissing";
    DeviceBoundSessionFetchResult2["InvalidFederatedSessionWrongProviderOrigin"] = "InvalidFederatedSessionWrongProviderOrigin";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieCreationTime"] = "InvalidCredentialsCookieCreationTime";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieName"] = "InvalidCredentialsCookieName";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieParsing"] = "InvalidCredentialsCookieParsing";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieUnpermittedAttribute"] = "InvalidCredentialsCookieUnpermittedAttribute";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieInvalidDomain"] = "InvalidCredentialsCookieInvalidDomain";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookiePrefix"] = "InvalidCredentialsCookiePrefix";
    DeviceBoundSessionFetchResult2["InvalidScopeRulePath"] = "InvalidScopeRulePath";
    DeviceBoundSessionFetchResult2["InvalidScopeRuleHostPattern"] = "InvalidScopeRuleHostPattern";
    DeviceBoundSessionFetchResult2["ScopeRuleOriginScopedHostPatternMismatch"] = "ScopeRuleOriginScopedHostPatternMismatch";
    DeviceBoundSessionFetchResult2["ScopeRuleSiteScopedHostPatternMismatch"] = "ScopeRuleSiteScopedHostPatternMismatch";
    DeviceBoundSessionFetchResult2["SigningQuotaExceeded"] = "SigningQuotaExceeded";
    DeviceBoundSessionFetchResult2["InvalidConfigJson"] = "InvalidConfigJson";
    DeviceBoundSessionFetchResult2["InvalidFederatedSessionProviderFailedToRestoreKey"] = "InvalidFederatedSessionProviderFailedToRestoreKey";
    DeviceBoundSessionFetchResult2["FailedToUnwrapKey"] = "FailedToUnwrapKey";
    DeviceBoundSessionFetchResult2["SessionDeletedDuringRefresh"] = "SessionDeletedDuringRefresh";
    DeviceBoundSessionFetchResult2["CrossOriginRegistrationSiteNotIncluded"] = "CrossOriginRegistrationSiteNotIncluded";
    DeviceBoundSessionFetchResult2["PreProvisionedKeyAccessNotGranted"] = "PreProvisionedKeyAccessNotGranted";
    DeviceBoundSessionFetchResult2["PreProvisionedKeyNotFound"] = "PreProvisionedKeyNotFound";
    DeviceBoundSessionFetchResult2["AttestationCertificationError"] = "AttestationCertificationError";
    DeviceBoundSessionFetchResult2["AttestationSigningError"] = "AttestationSigningError";
    DeviceBoundSessionFetchResult2["FederatedRegistrationRedirected"] = "FederatedRegistrationRedirected";
    DeviceBoundSessionFetchResult2["CrossSiteRefreshSessionConfig"] = "CrossSiteRefreshSessionConfig";
    DeviceBoundSessionFetchResult2["PreProvisionedKeyInUse"] = "PreProvisionedKeyInUse";
    DeviceBoundSessionFetchResult2["PreProvisionedKeyDeletedDuringRegistration"] = "PreProvisionedKeyDeletedDuringRegistration";
    DeviceBoundSessionFetchResult2["CrossSiteRegistrationSessionConfig"] = "CrossSiteRegistrationSessionConfig";
  })(DeviceBoundSessionFetchResult = Network2.DeviceBoundSessionFetchResult || (Network2.DeviceBoundSessionFetchResult = {}));
  let RefreshEventDetailsRefreshResult;
  ((RefreshEventDetailsRefreshResult2) => {
    RefreshEventDetailsRefreshResult2["Refreshed"] = "Refreshed";
    RefreshEventDetailsRefreshResult2["InitializedService"] = "InitializedService";
    RefreshEventDetailsRefreshResult2["Unreachable"] = "Unreachable";
    RefreshEventDetailsRefreshResult2["ServerError"] = "ServerError";
    RefreshEventDetailsRefreshResult2["FatalError"] = "FatalError";
    RefreshEventDetailsRefreshResult2["SigningQuotaExceeded"] = "SigningQuotaExceeded";
    RefreshEventDetailsRefreshResult2["RefreshedAsWaiter"] = "RefreshedAsWaiter";
    RefreshEventDetailsRefreshResult2["TransientSigningError"] = "TransientSigningError";
    RefreshEventDetailsRefreshResult2["InScopeRefreshNotYetNeeded"] = "InScopeRefreshNotYetNeeded";
    RefreshEventDetailsRefreshResult2["Canceled"] = "Canceled";
  })(RefreshEventDetailsRefreshResult = Network2.RefreshEventDetailsRefreshResult || (Network2.RefreshEventDetailsRefreshResult = {}));
  let TerminationEventDetailsDeletionReason;
  ((TerminationEventDetailsDeletionReason2) => {
    TerminationEventDetailsDeletionReason2["Expired"] = "Expired";
    TerminationEventDetailsDeletionReason2["FailedToRestoreKey"] = "FailedToRestoreKey";
    TerminationEventDetailsDeletionReason2["FailedToUnwrapKey"] = "FailedToUnwrapKey";
    TerminationEventDetailsDeletionReason2["StoragePartitionCleared"] = "StoragePartitionCleared";
    TerminationEventDetailsDeletionReason2["ClearBrowsingData"] = "ClearBrowsingData";
    TerminationEventDetailsDeletionReason2["ServerRequested"] = "ServerRequested";
    TerminationEventDetailsDeletionReason2["InvalidSessionParams"] = "InvalidSessionParams";
    TerminationEventDetailsDeletionReason2["RefreshFatalError"] = "RefreshFatalError";
    TerminationEventDetailsDeletionReason2["DevTools"] = "DevTools";
    TerminationEventDetailsDeletionReason2["Replaced"] = "Replaced";
  })(TerminationEventDetailsDeletionReason = Network2.TerminationEventDetailsDeletionReason || (Network2.TerminationEventDetailsDeletionReason = {}));
  let ChallengeEventDetailsChallengeResult;
  ((ChallengeEventDetailsChallengeResult2) => {
    ChallengeEventDetailsChallengeResult2["Success"] = "Success";
    ChallengeEventDetailsChallengeResult2["NoSessionId"] = "NoSessionId";
    ChallengeEventDetailsChallengeResult2["NoSessionMatch"] = "NoSessionMatch";
    ChallengeEventDetailsChallengeResult2["CantSetBoundCookie"] = "CantSetBoundCookie";
  })(ChallengeEventDetailsChallengeResult = Network2.ChallengeEventDetailsChallengeResult || (Network2.ChallengeEventDetailsChallengeResult = {}));
  let TrustTokenOperationDoneEventStatus;
  ((TrustTokenOperationDoneEventStatus2) => {
    TrustTokenOperationDoneEventStatus2["Ok"] = "Ok";
    TrustTokenOperationDoneEventStatus2["InvalidArgument"] = "InvalidArgument";
    TrustTokenOperationDoneEventStatus2["MissingIssuerKeys"] = "MissingIssuerKeys";
    TrustTokenOperationDoneEventStatus2["FailedPrecondition"] = "FailedPrecondition";
    TrustTokenOperationDoneEventStatus2["ResourceExhausted"] = "ResourceExhausted";
    TrustTokenOperationDoneEventStatus2["AlreadyExists"] = "AlreadyExists";
    TrustTokenOperationDoneEventStatus2["ResourceLimited"] = "ResourceLimited";
    TrustTokenOperationDoneEventStatus2["Unauthorized"] = "Unauthorized";
    TrustTokenOperationDoneEventStatus2["BadResponse"] = "BadResponse";
    TrustTokenOperationDoneEventStatus2["InternalError"] = "InternalError";
    TrustTokenOperationDoneEventStatus2["UnknownError"] = "UnknownError";
    TrustTokenOperationDoneEventStatus2["FulfilledLocally"] = "FulfilledLocally";
    TrustTokenOperationDoneEventStatus2["SiteIssuerLimit"] = "SiteIssuerLimit";
  })(TrustTokenOperationDoneEventStatus = Network2.TrustTokenOperationDoneEventStatus || (Network2.TrustTokenOperationDoneEventStatus = {}));
})(Network || (Network = {}));
var Overlay;
((Overlay2) => {
  let LineStylePattern;
  ((LineStylePattern2) => {
    LineStylePattern2["Dashed"] = "dashed";
    LineStylePattern2["Dotted"] = "dotted";
  })(LineStylePattern = Overlay2.LineStylePattern || (Overlay2.LineStylePattern = {}));
  let ContrastAlgorithm;
  ((ContrastAlgorithm2) => {
    ContrastAlgorithm2["Aa"] = "aa";
    ContrastAlgorithm2["Aaa"] = "aaa";
    ContrastAlgorithm2["Apca"] = "apca";
  })(ContrastAlgorithm = Overlay2.ContrastAlgorithm || (Overlay2.ContrastAlgorithm = {}));
  let ColorFormat;
  ((ColorFormat2) => {
    ColorFormat2["Rgb"] = "rgb";
    ColorFormat2["Hsl"] = "hsl";
    ColorFormat2["Hwb"] = "hwb";
    ColorFormat2["Hex"] = "hex";
  })(ColorFormat = Overlay2.ColorFormat || (Overlay2.ColorFormat = {}));
  let DisplayCutoutShape;
  ((DisplayCutoutShape2) => {
    DisplayCutoutShape2["Pill"] = "pill";
    DisplayCutoutShape2["Notch"] = "notch";
    DisplayCutoutShape2["Circle"] = "circle";
    DisplayCutoutShape2["Rectangle"] = "rectangle";
  })(DisplayCutoutShape = Overlay2.DisplayCutoutShape || (Overlay2.DisplayCutoutShape = {}));
  let InspectMode;
  ((InspectMode2) => {
    InspectMode2["SearchForNode"] = "searchForNode";
    InspectMode2["SearchForUAShadowDOM"] = "searchForUAShadowDOM";
    InspectMode2["CaptureAreaScreenshot"] = "captureAreaScreenshot";
    InspectMode2["None"] = "none";
  })(InspectMode = Overlay2.InspectMode || (Overlay2.InspectMode = {}));
})(Overlay || (Overlay = {}));
var Page;
((Page2) => {
  let AdFrameType;
  ((AdFrameType2) => {
    AdFrameType2["None"] = "none";
    AdFrameType2["Child"] = "child";
    AdFrameType2["Root"] = "root";
  })(AdFrameType = Page2.AdFrameType || (Page2.AdFrameType = {}));
  let AdFrameExplanation;
  ((AdFrameExplanation2) => {
    AdFrameExplanation2["ParentIsAd"] = "ParentIsAd";
    AdFrameExplanation2["CreatedByAdScript"] = "CreatedByAdScript";
    AdFrameExplanation2["MatchedBlockingRule"] = "MatchedBlockingRule";
  })(AdFrameExplanation = Page2.AdFrameExplanation || (Page2.AdFrameExplanation = {}));
  let SecureContextType;
  ((SecureContextType2) => {
    SecureContextType2["Secure"] = "Secure";
    SecureContextType2["SecureLocalhost"] = "SecureLocalhost";
    SecureContextType2["InsecureScheme"] = "InsecureScheme";
    SecureContextType2["InsecureAncestor"] = "InsecureAncestor";
  })(SecureContextType = Page2.SecureContextType || (Page2.SecureContextType = {}));
  let CrossOriginIsolatedContextType;
  ((CrossOriginIsolatedContextType2) => {
    CrossOriginIsolatedContextType2["Isolated"] = "Isolated";
    CrossOriginIsolatedContextType2["NotIsolated"] = "NotIsolated";
    CrossOriginIsolatedContextType2["NotIsolatedFeatureDisabled"] = "NotIsolatedFeatureDisabled";
  })(CrossOriginIsolatedContextType = Page2.CrossOriginIsolatedContextType || (Page2.CrossOriginIsolatedContextType = {}));
  let GatedAPIFeatures;
  ((GatedAPIFeatures2) => {
    GatedAPIFeatures2["SharedArrayBuffers"] = "SharedArrayBuffers";
    GatedAPIFeatures2["SharedArrayBuffersTransferAllowed"] = "SharedArrayBuffersTransferAllowed";
    GatedAPIFeatures2["PerformanceMeasureMemory"] = "PerformanceMeasureMemory";
    GatedAPIFeatures2["PerformanceProfile"] = "PerformanceProfile";
  })(GatedAPIFeatures = Page2.GatedAPIFeatures || (Page2.GatedAPIFeatures = {}));
  let PermissionsPolicyFeature;
  ((PermissionsPolicyFeature2) => {
    PermissionsPolicyFeature2["Accelerometer"] = "accelerometer";
    PermissionsPolicyFeature2["AllScreensCapture"] = "all-screens-capture";
    PermissionsPolicyFeature2["AmbientLightSensor"] = "ambient-light-sensor";
    PermissionsPolicyFeature2["AriaNotify"] = "aria-notify";
    PermissionsPolicyFeature2["Autofill"] = "autofill";
    PermissionsPolicyFeature2["Autoplay"] = "autoplay";
    PermissionsPolicyFeature2["Bluetooth"] = "bluetooth";
    PermissionsPolicyFeature2["Camera"] = "camera";
    PermissionsPolicyFeature2["CapturedSurfaceControl"] = "captured-surface-control";
    PermissionsPolicyFeature2["ChDpr"] = "ch-dpr";
    PermissionsPolicyFeature2["ChDeviceMemory"] = "ch-device-memory";
    PermissionsPolicyFeature2["ChDownlink"] = "ch-downlink";
    PermissionsPolicyFeature2["ChEct"] = "ch-ect";
    PermissionsPolicyFeature2["ChPrefersColorScheme"] = "ch-prefers-color-scheme";
    PermissionsPolicyFeature2["ChPrefersReducedMotion"] = "ch-prefers-reduced-motion";
    PermissionsPolicyFeature2["ChPrefersReducedTransparency"] = "ch-prefers-reduced-transparency";
    PermissionsPolicyFeature2["ChRtt"] = "ch-rtt";
    PermissionsPolicyFeature2["ChSaveData"] = "ch-save-data";
    PermissionsPolicyFeature2["ChUa"] = "ch-ua";
    PermissionsPolicyFeature2["ChUaArch"] = "ch-ua-arch";
    PermissionsPolicyFeature2["ChUaBitness"] = "ch-ua-bitness";
    PermissionsPolicyFeature2["ChUaHighEntropyValues"] = "ch-ua-high-entropy-values";
    PermissionsPolicyFeature2["ChUaPlatform"] = "ch-ua-platform";
    PermissionsPolicyFeature2["ChUaModel"] = "ch-ua-model";
    PermissionsPolicyFeature2["ChUaMobile"] = "ch-ua-mobile";
    PermissionsPolicyFeature2["ChUaFormFactors"] = "ch-ua-form-factors";
    PermissionsPolicyFeature2["ChUaFullVersion"] = "ch-ua-full-version";
    PermissionsPolicyFeature2["ChUaFullVersionList"] = "ch-ua-full-version-list";
    PermissionsPolicyFeature2["ChUaPlatformVersion"] = "ch-ua-platform-version";
    PermissionsPolicyFeature2["ChUaWow64"] = "ch-ua-wow64";
    PermissionsPolicyFeature2["ChViewportHeight"] = "ch-viewport-height";
    PermissionsPolicyFeature2["ChViewportWidth"] = "ch-viewport-width";
    PermissionsPolicyFeature2["ChWidth"] = "ch-width";
    PermissionsPolicyFeature2["ClipboardRead"] = "clipboard-read";
    PermissionsPolicyFeature2["ClipboardWrite"] = "clipboard-write";
    PermissionsPolicyFeature2["ComputePressure"] = "compute-pressure";
    PermissionsPolicyFeature2["ControlledFrame"] = "controlled-frame";
    PermissionsPolicyFeature2["CrossOriginIsolated"] = "cross-origin-isolated";
    PermissionsPolicyFeature2["CrossOriginStorage"] = "cross-origin-storage";
    PermissionsPolicyFeature2["DeferredFetch"] = "deferred-fetch";
    PermissionsPolicyFeature2["DeferredFetchMinimal"] = "deferred-fetch-minimal";
    PermissionsPolicyFeature2["DeviceAttributes"] = "device-attributes";
    PermissionsPolicyFeature2["DigitalCredentialsCreate"] = "digital-credentials-create";
    PermissionsPolicyFeature2["DigitalCredentialsGet"] = "digital-credentials-get";
    PermissionsPolicyFeature2["DirectSockets"] = "direct-sockets";
    PermissionsPolicyFeature2["DirectSocketsMulticast"] = "direct-sockets-multicast";
    PermissionsPolicyFeature2["DisplayCapture"] = "display-capture";
    PermissionsPolicyFeature2["DocumentDomain"] = "document-domain";
    PermissionsPolicyFeature2["EncryptedMedia"] = "encrypted-media";
    PermissionsPolicyFeature2["ExecutionWhileOutOfViewport"] = "execution-while-out-of-viewport";
    PermissionsPolicyFeature2["ExecutionWhileNotRendered"] = "execution-while-not-rendered";
    PermissionsPolicyFeature2["FocusWithoutUserActivation"] = "focus-without-user-activation";
    PermissionsPolicyFeature2["Fullscreen"] = "fullscreen";
    PermissionsPolicyFeature2["Frobulate"] = "frobulate";
    PermissionsPolicyFeature2["Gamepad"] = "gamepad";
    PermissionsPolicyFeature2["Geolocation"] = "geolocation";
    PermissionsPolicyFeature2["Gyroscope"] = "gyroscope";
    PermissionsPolicyFeature2["Haptics"] = "haptics";
    PermissionsPolicyFeature2["Hid"] = "hid";
    PermissionsPolicyFeature2["IdentityCredentialsGet"] = "identity-credentials-get";
    PermissionsPolicyFeature2["IdleDetection"] = "idle-detection";
    PermissionsPolicyFeature2["KeyboardMap"] = "keyboard-map";
    PermissionsPolicyFeature2["LanguageDetector"] = "language-detector";
    PermissionsPolicyFeature2["LanguageModel"] = "language-model";
    PermissionsPolicyFeature2["LocalFonts"] = "local-fonts";
    PermissionsPolicyFeature2["LocalNetwork"] = "local-network";
    PermissionsPolicyFeature2["LocalNetworkAccess"] = "local-network-access";
    PermissionsPolicyFeature2["LoopbackNetwork"] = "loopback-network";
    PermissionsPolicyFeature2["Magnetometer"] = "magnetometer";
    PermissionsPolicyFeature2["ManualText"] = "manual-text";
    PermissionsPolicyFeature2["MediaPlaybackWhileNotVisible"] = "media-playback-while-not-visible";
    PermissionsPolicyFeature2["Microphone"] = "microphone";
    PermissionsPolicyFeature2["Midi"] = "midi";
    PermissionsPolicyFeature2["Monetization"] = "monetization";
    PermissionsPolicyFeature2["OnDeviceSpeechRecognition"] = "on-device-speech-recognition";
    PermissionsPolicyFeature2["OtpCredentials"] = "otp-credentials";
    PermissionsPolicyFeature2["Payment"] = "payment";
    PermissionsPolicyFeature2["PictureInPicture"] = "picture-in-picture";
    PermissionsPolicyFeature2["PrivateStateTokenIssuance"] = "private-state-token-issuance";
    PermissionsPolicyFeature2["PrivateStateTokenRedemption"] = "private-state-token-redemption";
    PermissionsPolicyFeature2["PublickeyCredentialsCreate"] = "publickey-credentials-create";
    PermissionsPolicyFeature2["PublickeyCredentialsGet"] = "publickey-credentials-get";
    PermissionsPolicyFeature2["PublickeyCredentialsRemoteClientDataJson"] = "publickey-credentials-remote-client-data-json";
    PermissionsPolicyFeature2["Rewriter"] = "rewriter";
    PermissionsPolicyFeature2["ScreenWakeLock"] = "screen-wake-lock";
    PermissionsPolicyFeature2["SemanticEmbedder"] = "semantic-embedder";
    PermissionsPolicyFeature2["Serial"] = "serial";
    PermissionsPolicyFeature2["SmartCard"] = "smart-card";
    PermissionsPolicyFeature2["SpeakerSelection"] = "speaker-selection";
    PermissionsPolicyFeature2["StorageAccess"] = "storage-access";
    PermissionsPolicyFeature2["SubApps"] = "sub-apps";
    PermissionsPolicyFeature2["Summarizer"] = "summarizer";
    PermissionsPolicyFeature2["SyncXhr"] = "sync-xhr";
    PermissionsPolicyFeature2["ToolComposition"] = "tool-composition";
    PermissionsPolicyFeature2["Translator"] = "translator";
    PermissionsPolicyFeature2["UnboundedElement"] = "unbounded-element";
    PermissionsPolicyFeature2["Unload"] = "unload";
    PermissionsPolicyFeature2["Usb"] = "usb";
    PermissionsPolicyFeature2["UsbUnrestricted"] = "usb-unrestricted";
    PermissionsPolicyFeature2["VerticalScroll"] = "vertical-scroll";
    PermissionsPolicyFeature2["WebAppInstallation"] = "web-app-installation";
    PermissionsPolicyFeature2["Webnn"] = "webnn";
    PermissionsPolicyFeature2["WebPrinting"] = "web-printing";
    PermissionsPolicyFeature2["WebShare"] = "web-share";
    PermissionsPolicyFeature2["WindowManagement"] = "window-management";
    PermissionsPolicyFeature2["Writer"] = "writer";
    PermissionsPolicyFeature2["XrSpatialTracking"] = "xr-spatial-tracking";
  })(PermissionsPolicyFeature = Page2.PermissionsPolicyFeature || (Page2.PermissionsPolicyFeature = {}));
  let PermissionsPolicyBlockReason;
  ((PermissionsPolicyBlockReason2) => {
    PermissionsPolicyBlockReason2["Header"] = "Header";
    PermissionsPolicyBlockReason2["IframeAttribute"] = "IframeAttribute";
    PermissionsPolicyBlockReason2["InFencedFrameTree"] = "InFencedFrameTree";
    PermissionsPolicyBlockReason2["InIsolatedApp"] = "InIsolatedApp";
  })(PermissionsPolicyBlockReason = Page2.PermissionsPolicyBlockReason || (Page2.PermissionsPolicyBlockReason = {}));
  let OriginTrialTokenStatus;
  ((OriginTrialTokenStatus2) => {
    OriginTrialTokenStatus2["Success"] = "Success";
    OriginTrialTokenStatus2["NotSupported"] = "NotSupported";
    OriginTrialTokenStatus2["Insecure"] = "Insecure";
    OriginTrialTokenStatus2["Expired"] = "Expired";
    OriginTrialTokenStatus2["WrongOrigin"] = "WrongOrigin";
    OriginTrialTokenStatus2["InvalidSignature"] = "InvalidSignature";
    OriginTrialTokenStatus2["Malformed"] = "Malformed";
    OriginTrialTokenStatus2["WrongVersion"] = "WrongVersion";
    OriginTrialTokenStatus2["FeatureDisabled"] = "FeatureDisabled";
    OriginTrialTokenStatus2["TokenDisabled"] = "TokenDisabled";
    OriginTrialTokenStatus2["FeatureDisabledForUser"] = "FeatureDisabledForUser";
    OriginTrialTokenStatus2["UnknownTrial"] = "UnknownTrial";
  })(OriginTrialTokenStatus = Page2.OriginTrialTokenStatus || (Page2.OriginTrialTokenStatus = {}));
  let OriginTrialStatus;
  ((OriginTrialStatus2) => {
    OriginTrialStatus2["Enabled"] = "Enabled";
    OriginTrialStatus2["ValidTokenNotProvided"] = "ValidTokenNotProvided";
    OriginTrialStatus2["OSNotSupported"] = "OSNotSupported";
    OriginTrialStatus2["TrialNotAllowed"] = "TrialNotAllowed";
  })(OriginTrialStatus = Page2.OriginTrialStatus || (Page2.OriginTrialStatus = {}));
  let OriginTrialUsageRestriction;
  ((OriginTrialUsageRestriction2) => {
    OriginTrialUsageRestriction2["None"] = "None";
    OriginTrialUsageRestriction2["Subset"] = "Subset";
  })(OriginTrialUsageRestriction = Page2.OriginTrialUsageRestriction || (Page2.OriginTrialUsageRestriction = {}));
  let TransitionType;
  ((TransitionType2) => {
    TransitionType2["Link"] = "link";
    TransitionType2["Typed"] = "typed";
    TransitionType2["Address_bar"] = "address_bar";
    TransitionType2["Auto_bookmark"] = "auto_bookmark";
    TransitionType2["Auto_subframe"] = "auto_subframe";
    TransitionType2["Manual_subframe"] = "manual_subframe";
    TransitionType2["Generated"] = "generated";
    TransitionType2["Auto_toplevel"] = "auto_toplevel";
    TransitionType2["Form_submit"] = "form_submit";
    TransitionType2["Reload"] = "reload";
    TransitionType2["Keyword"] = "keyword";
    TransitionType2["Keyword_generated"] = "keyword_generated";
    TransitionType2["Other"] = "other";
  })(TransitionType = Page2.TransitionType || (Page2.TransitionType = {}));
  let DialogType;
  ((DialogType2) => {
    DialogType2["Alert"] = "alert";
    DialogType2["Confirm"] = "confirm";
    DialogType2["Prompt"] = "prompt";
    DialogType2["Beforeunload"] = "beforeunload";
  })(DialogType = Page2.DialogType || (Page2.DialogType = {}));
  let ClientNavigationReason;
  ((ClientNavigationReason2) => {
    ClientNavigationReason2["AnchorClick"] = "anchorClick";
    ClientNavigationReason2["FormSubmissionGet"] = "formSubmissionGet";
    ClientNavigationReason2["FormSubmissionPost"] = "formSubmissionPost";
    ClientNavigationReason2["HttpHeaderRefresh"] = "httpHeaderRefresh";
    ClientNavigationReason2["InitialFrameNavigation"] = "initialFrameNavigation";
    ClientNavigationReason2["MetaTagRefresh"] = "metaTagRefresh";
    ClientNavigationReason2["Other"] = "other";
    ClientNavigationReason2["PageBlockInterstitial"] = "pageBlockInterstitial";
    ClientNavigationReason2["Reload"] = "reload";
    ClientNavigationReason2["ScriptInitiated"] = "scriptInitiated";
  })(ClientNavigationReason = Page2.ClientNavigationReason || (Page2.ClientNavigationReason = {}));
  let ClientNavigationDisposition;
  ((ClientNavigationDisposition2) => {
    ClientNavigationDisposition2["CurrentTab"] = "currentTab";
    ClientNavigationDisposition2["NewTab"] = "newTab";
    ClientNavigationDisposition2["NewWindow"] = "newWindow";
    ClientNavigationDisposition2["Download"] = "download";
  })(ClientNavigationDisposition = Page2.ClientNavigationDisposition || (Page2.ClientNavigationDisposition = {}));
  let ReferrerPolicy;
  ((ReferrerPolicy2) => {
    ReferrerPolicy2["NoReferrer"] = "noReferrer";
    ReferrerPolicy2["NoReferrerWhenDowngrade"] = "noReferrerWhenDowngrade";
    ReferrerPolicy2["Origin"] = "origin";
    ReferrerPolicy2["OriginWhenCrossOrigin"] = "originWhenCrossOrigin";
    ReferrerPolicy2["SameOrigin"] = "sameOrigin";
    ReferrerPolicy2["StrictOrigin"] = "strictOrigin";
    ReferrerPolicy2["StrictOriginWhenCrossOrigin"] = "strictOriginWhenCrossOrigin";
    ReferrerPolicy2["UnsafeUrl"] = "unsafeUrl";
  })(ReferrerPolicy = Page2.ReferrerPolicy || (Page2.ReferrerPolicy = {}));
  let NavigationType;
  ((NavigationType2) => {
    NavigationType2["Navigation"] = "Navigation";
    NavigationType2["BackForwardCacheRestore"] = "BackForwardCacheRestore";
  })(NavigationType = Page2.NavigationType || (Page2.NavigationType = {}));
  let BackForwardCacheNotRestoredReason;
  ((BackForwardCacheNotRestoredReason2) => {
    BackForwardCacheNotRestoredReason2["NotPrimaryMainFrame"] = "NotPrimaryMainFrame";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabled"] = "BackForwardCacheDisabled";
    BackForwardCacheNotRestoredReason2["RelatedActiveContentsExist"] = "RelatedActiveContentsExist";
    BackForwardCacheNotRestoredReason2["HTTPStatusNotOK"] = "HTTPStatusNotOK";
    BackForwardCacheNotRestoredReason2["SchemeNotHTTPOrHTTPS"] = "SchemeNotHTTPOrHTTPS";
    BackForwardCacheNotRestoredReason2["Loading"] = "Loading";
    BackForwardCacheNotRestoredReason2["WasGrantedMediaAccess"] = "WasGrantedMediaAccess";
    BackForwardCacheNotRestoredReason2["DisableForRenderFrameHostCalled"] = "DisableForRenderFrameHostCalled";
    BackForwardCacheNotRestoredReason2["DomainNotAllowed"] = "DomainNotAllowed";
    BackForwardCacheNotRestoredReason2["HTTPMethodNotGET"] = "HTTPMethodNotGET";
    BackForwardCacheNotRestoredReason2["SubframeIsNavigating"] = "SubframeIsNavigating";
    BackForwardCacheNotRestoredReason2["Timeout"] = "Timeout";
    BackForwardCacheNotRestoredReason2["CacheLimit"] = "CacheLimit";
    BackForwardCacheNotRestoredReason2["JavaScriptExecution"] = "JavaScriptExecution";
    BackForwardCacheNotRestoredReason2["RendererProcessKilled"] = "RendererProcessKilled";
    BackForwardCacheNotRestoredReason2["RendererProcessCrashed"] = "RendererProcessCrashed";
    BackForwardCacheNotRestoredReason2["SchedulerTrackedFeatureUsed"] = "SchedulerTrackedFeatureUsed";
    BackForwardCacheNotRestoredReason2["ConflictingBrowsingInstance"] = "ConflictingBrowsingInstance";
    BackForwardCacheNotRestoredReason2["CacheFlushed"] = "CacheFlushed";
    BackForwardCacheNotRestoredReason2["ServiceWorkerVersionActivation"] = "ServiceWorkerVersionActivation";
    BackForwardCacheNotRestoredReason2["SessionRestored"] = "SessionRestored";
    BackForwardCacheNotRestoredReason2["ServiceWorkerPostMessage"] = "ServiceWorkerPostMessage";
    BackForwardCacheNotRestoredReason2["EnteredBackForwardCacheBeforeServiceWorkerHostAdded"] = "EnteredBackForwardCacheBeforeServiceWorkerHostAdded";
    BackForwardCacheNotRestoredReason2["RenderFrameHostReused_SameSite"] = "RenderFrameHostReused_SameSite";
    BackForwardCacheNotRestoredReason2["RenderFrameHostReused_CrossSite"] = "RenderFrameHostReused_CrossSite";
    BackForwardCacheNotRestoredReason2["ServiceWorkerClaim"] = "ServiceWorkerClaim";
    BackForwardCacheNotRestoredReason2["IgnoreEventAndEvict"] = "IgnoreEventAndEvict";
    BackForwardCacheNotRestoredReason2["HaveInnerContents"] = "HaveInnerContents";
    BackForwardCacheNotRestoredReason2["TimeoutPuttingInCache"] = "TimeoutPuttingInCache";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabledByLowMemory"] = "BackForwardCacheDisabledByLowMemory";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabledByCommandLine"] = "BackForwardCacheDisabledByCommandLine";
    BackForwardCacheNotRestoredReason2["NetworkRequestDatAPIpeDrainedAsBytesConsumer"] = "NetworkRequestDatapipeDrainedAsBytesConsumer";
    BackForwardCacheNotRestoredReason2["NetworkRequestRedirected"] = "NetworkRequestRedirected";
    BackForwardCacheNotRestoredReason2["NetworkRequestTimeout"] = "NetworkRequestTimeout";
    BackForwardCacheNotRestoredReason2["NetworkExceedsBufferLimit"] = "NetworkExceedsBufferLimit";
    BackForwardCacheNotRestoredReason2["NavigationCancelledWhileRestoring"] = "NavigationCancelledWhileRestoring";
    BackForwardCacheNotRestoredReason2["NotMostRecentNavigationEntry"] = "NotMostRecentNavigationEntry";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabledForPrerender"] = "BackForwardCacheDisabledForPrerender";
    BackForwardCacheNotRestoredReason2["UserAgentOverrideDiffers"] = "UserAgentOverrideDiffers";
    BackForwardCacheNotRestoredReason2["ForegroundCacheLimit"] = "ForegroundCacheLimit";
    BackForwardCacheNotRestoredReason2["ForwardCacheDisabled"] = "ForwardCacheDisabled";
    BackForwardCacheNotRestoredReason2["BrowsingInstanceNotSwapped"] = "BrowsingInstanceNotSwapped";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabledForDelegate"] = "BackForwardCacheDisabledForDelegate";
    BackForwardCacheNotRestoredReason2["UnloadHandlerExistsInMainFrame"] = "UnloadHandlerExistsInMainFrame";
    BackForwardCacheNotRestoredReason2["UnloadHandlerExistsInSubFrame"] = "UnloadHandlerExistsInSubFrame";
    BackForwardCacheNotRestoredReason2["ServiceWorkerUnregistration"] = "ServiceWorkerUnregistration";
    BackForwardCacheNotRestoredReason2["CacheControlNoStore"] = "CacheControlNoStore";
    BackForwardCacheNotRestoredReason2["CacheControlNoStoreCookieModified"] = "CacheControlNoStoreCookieModified";
    BackForwardCacheNotRestoredReason2["CacheControlNoStoreHTTPOnlyCookieModified"] = "CacheControlNoStoreHTTPOnlyCookieModified";
    BackForwardCacheNotRestoredReason2["NoResponseHead"] = "NoResponseHead";
    BackForwardCacheNotRestoredReason2["Unknown"] = "Unknown";
    BackForwardCacheNotRestoredReason2["ActivationNavigationsDisallowedForBug1234857"] = "ActivationNavigationsDisallowedForBug1234857";
    BackForwardCacheNotRestoredReason2["ErrorDocument"] = "ErrorDocument";
    BackForwardCacheNotRestoredReason2["FencedFramesEmbedder"] = "FencedFramesEmbedder";
    BackForwardCacheNotRestoredReason2["CookieDisabled"] = "CookieDisabled";
    BackForwardCacheNotRestoredReason2["HTTPAuthRequired"] = "HTTPAuthRequired";
    BackForwardCacheNotRestoredReason2["CookieFlushed"] = "CookieFlushed";
    BackForwardCacheNotRestoredReason2["BroadcastChannelOnMessage"] = "BroadcastChannelOnMessage";
    BackForwardCacheNotRestoredReason2["WebViewSettingsChanged"] = "WebViewSettingsChanged";
    BackForwardCacheNotRestoredReason2["WebViewJavaScriptObjectChanged"] = "WebViewJavaScriptObjectChanged";
    BackForwardCacheNotRestoredReason2["WebViewMessageListenerInjected"] = "WebViewMessageListenerInjected";
    BackForwardCacheNotRestoredReason2["WebViewSafeBrowsingAllowlistChanged"] = "WebViewSafeBrowsingAllowlistChanged";
    BackForwardCacheNotRestoredReason2["WebViewDocumentStartJavascriptChanged"] = "WebViewDocumentStartJavascriptChanged";
    BackForwardCacheNotRestoredReason2["WebSocket"] = "WebSocket";
    BackForwardCacheNotRestoredReason2["WebTransport"] = "WebTransport";
    BackForwardCacheNotRestoredReason2["WebRTC"] = "WebRTC";
    BackForwardCacheNotRestoredReason2["MainResourceHasCacheControlNoStore"] = "MainResourceHasCacheControlNoStore";
    BackForwardCacheNotRestoredReason2["MainResourceHasCacheControlNoCache"] = "MainResourceHasCacheControlNoCache";
    BackForwardCacheNotRestoredReason2["SubresourceHasCacheControlNoStore"] = "SubresourceHasCacheControlNoStore";
    BackForwardCacheNotRestoredReason2["SubresourceHasCacheControlNoCache"] = "SubresourceHasCacheControlNoCache";
    BackForwardCacheNotRestoredReason2["ContainsPlugins"] = "ContainsPlugins";
    BackForwardCacheNotRestoredReason2["DocumentLoaded"] = "DocumentLoaded";
    BackForwardCacheNotRestoredReason2["OutstandingNetworkRequestOthers"] = "OutstandingNetworkRequestOthers";
    BackForwardCacheNotRestoredReason2["RequestedMIDIPermission"] = "RequestedMIDIPermission";
    BackForwardCacheNotRestoredReason2["RequestedAudioCapturePermission"] = "RequestedAudioCapturePermission";
    BackForwardCacheNotRestoredReason2["RequestedVideoCapturePermission"] = "RequestedVideoCapturePermission";
    BackForwardCacheNotRestoredReason2["RequestedBackForwardCacheBlockedSensors"] = "RequestedBackForwardCacheBlockedSensors";
    BackForwardCacheNotRestoredReason2["RequestedBackgroundWorkPermission"] = "RequestedBackgroundWorkPermission";
    BackForwardCacheNotRestoredReason2["BroadcastChannel"] = "BroadcastChannel";
    BackForwardCacheNotRestoredReason2["WebXR"] = "WebXR";
    BackForwardCacheNotRestoredReason2["SharedWorker"] = "SharedWorker";
    BackForwardCacheNotRestoredReason2["SharedWorkerMessage"] = "SharedWorkerMessage";
    BackForwardCacheNotRestoredReason2["SharedWorkerWithNoActiveClient"] = "SharedWorkerWithNoActiveClient";
    BackForwardCacheNotRestoredReason2["WebLocks"] = "WebLocks";
    BackForwardCacheNotRestoredReason2["WebLocksContention"] = "WebLocksContention";
    BackForwardCacheNotRestoredReason2["WebHID"] = "WebHID";
    BackForwardCacheNotRestoredReason2["WebBluetooth"] = "WebBluetooth";
    BackForwardCacheNotRestoredReason2["WebShare"] = "WebShare";
    BackForwardCacheNotRestoredReason2["RequestedStorageAccessGrant"] = "RequestedStorageAccessGrant";
    BackForwardCacheNotRestoredReason2["WebNfc"] = "WebNfc";
    BackForwardCacheNotRestoredReason2["OutstandingNetworkRequestFetch"] = "OutstandingNetworkRequestFetch";
    BackForwardCacheNotRestoredReason2["OutstandingNetworkRequestXHR"] = "OutstandingNetworkRequestXHR";
    BackForwardCacheNotRestoredReason2["AppBanner"] = "AppBanner";
    BackForwardCacheNotRestoredReason2["Printing"] = "Printing";
    BackForwardCacheNotRestoredReason2["WebDatabase"] = "WebDatabase";
    BackForwardCacheNotRestoredReason2["PictureInPicture"] = "PictureInPicture";
    BackForwardCacheNotRestoredReason2["SpeechRecognizer"] = "SpeechRecognizer";
    BackForwardCacheNotRestoredReason2["IdleManager"] = "IdleManager";
    BackForwardCacheNotRestoredReason2["PaymentManager"] = "PaymentManager";
    BackForwardCacheNotRestoredReason2["SpeechSynthesis"] = "SpeechSynthesis";
    BackForwardCacheNotRestoredReason2["KeyboardLock"] = "KeyboardLock";
    BackForwardCacheNotRestoredReason2["WebOTPService"] = "WebOTPService";
    BackForwardCacheNotRestoredReason2["OutstandingNetworkRequestDirectSocket"] = "OutstandingNetworkRequestDirectSocket";
    BackForwardCacheNotRestoredReason2["InjectedJavascript"] = "InjectedJavascript";
    BackForwardCacheNotRestoredReason2["InjectedStyleSheet"] = "InjectedStyleSheet";
    BackForwardCacheNotRestoredReason2["KeepaliveRequest"] = "KeepaliveRequest";
    BackForwardCacheNotRestoredReason2["IndexedDBEvent"] = "IndexedDBEvent";
    BackForwardCacheNotRestoredReason2["Dummy"] = "Dummy";
    BackForwardCacheNotRestoredReason2["JsNetworkRequestReceivedCacheControlNoStoreResource"] = "JsNetworkRequestReceivedCacheControlNoStoreResource";
    BackForwardCacheNotRestoredReason2["WebRTCUsedWithCCNS"] = "WebRTCUsedWithCCNS";
    BackForwardCacheNotRestoredReason2["WebTransportUsedWithCCNS"] = "WebTransportUsedWithCCNS";
    BackForwardCacheNotRestoredReason2["WebSocketUsedWithCCNS"] = "WebSocketUsedWithCCNS";
    BackForwardCacheNotRestoredReason2["SmartCard"] = "SmartCard";
    BackForwardCacheNotRestoredReason2["LiveMediaStreamTrack"] = "LiveMediaStreamTrack";
    BackForwardCacheNotRestoredReason2["UnloadHandler"] = "UnloadHandler";
    BackForwardCacheNotRestoredReason2["ParserAborted"] = "ParserAborted";
    BackForwardCacheNotRestoredReason2["ContentSecurityHandler"] = "ContentSecurityHandler";
    BackForwardCacheNotRestoredReason2["ContentWebAuthenticationAPI"] = "ContentWebAuthenticationAPI";
    BackForwardCacheNotRestoredReason2["ContentFileChooser"] = "ContentFileChooser";
    BackForwardCacheNotRestoredReason2["ContentSerial"] = "ContentSerial";
    BackForwardCacheNotRestoredReason2["ContentFileSystemAccess"] = "ContentFileSystemAccess";
    BackForwardCacheNotRestoredReason2["ContentMediaDevicesDispatcherHost"] = "ContentMediaDevicesDispatcherHost";
    BackForwardCacheNotRestoredReason2["ContentWebBluetooth"] = "ContentWebBluetooth";
    BackForwardCacheNotRestoredReason2["ContentWebUSB"] = "ContentWebUSB";
    BackForwardCacheNotRestoredReason2["ContentMediaSessionService"] = "ContentMediaSessionService";
    BackForwardCacheNotRestoredReason2["ContentScreenReader"] = "ContentScreenReader";
    BackForwardCacheNotRestoredReason2["ContentDiscarded"] = "ContentDiscarded";
    BackForwardCacheNotRestoredReason2["EmbedderPopupBlockerTabHelper"] = "EmbedderPopupBlockerTabHelper";
    BackForwardCacheNotRestoredReason2["EmbedderSafeBrowsingTriggeredPopupBlocker"] = "EmbedderSafeBrowsingTriggeredPopupBlocker";
    BackForwardCacheNotRestoredReason2["EmbedderSafeBrowsingThreatDetails"] = "EmbedderSafeBrowsingThreatDetails";
    BackForwardCacheNotRestoredReason2["EmbedderAppBannerManager"] = "EmbedderAppBannerManager";
    BackForwardCacheNotRestoredReason2["EmbedderDomDistillerViewerSource"] = "EmbedderDomDistillerViewerSource";
    BackForwardCacheNotRestoredReason2["EmbedderDomDistillerSelfDeletingRequestDelegate"] = "EmbedderDomDistillerSelfDeletingRequestDelegate";
    BackForwardCacheNotRestoredReason2["EmbedderOomInterventionTabHelper"] = "EmbedderOomInterventionTabHelper";
    BackForwardCacheNotRestoredReason2["EmbedderOfflinePage"] = "EmbedderOfflinePage";
    BackForwardCacheNotRestoredReason2["EmbedderChromePasswordManagerClientBindCredentialManager"] = "EmbedderChromePasswordManagerClientBindCredentialManager";
    BackForwardCacheNotRestoredReason2["EmbedderPermissionRequestManager"] = "EmbedderPermissionRequestManager";
    BackForwardCacheNotRestoredReason2["EmbedderModalDialog"] = "EmbedderModalDialog";
    BackForwardCacheNotRestoredReason2["EmbedderExtensions"] = "EmbedderExtensions";
    BackForwardCacheNotRestoredReason2["EmbedderExtensionMessaging"] = "EmbedderExtensionMessaging";
    BackForwardCacheNotRestoredReason2["EmbedderExtensionMessagingForOpenPort"] = "EmbedderExtensionMessagingForOpenPort";
    BackForwardCacheNotRestoredReason2["EmbedderExtensionSentMessageToCachedFrame"] = "EmbedderExtensionSentMessageToCachedFrame";
    BackForwardCacheNotRestoredReason2["EmbedderExtensionFrame"] = "EmbedderExtensionFrame";
    BackForwardCacheNotRestoredReason2["EmbedderPrivilegedWebContents"] = "EmbedderPrivilegedWebContents";
    BackForwardCacheNotRestoredReason2["RequestedByWebViewClient"] = "RequestedByWebViewClient";
    BackForwardCacheNotRestoredReason2["PostMessageByWebViewClient"] = "PostMessageByWebViewClient";
    BackForwardCacheNotRestoredReason2["CacheControlNoStoreDeviceBoundSessionTerminated"] = "CacheControlNoStoreDeviceBoundSessionTerminated";
    BackForwardCacheNotRestoredReason2["CacheLimitPrunedOnModerateMemoryPressure"] = "CacheLimitPrunedOnModerateMemoryPressure";
    BackForwardCacheNotRestoredReason2["CacheLimitPrunedOnCriticalMemoryPressure"] = "CacheLimitPrunedOnCriticalMemoryPressure";
  })(BackForwardCacheNotRestoredReason = Page2.BackForwardCacheNotRestoredReason || (Page2.BackForwardCacheNotRestoredReason = {}));
  let BackForwardCacheNotRestoredReasonType;
  ((BackForwardCacheNotRestoredReasonType2) => {
    BackForwardCacheNotRestoredReasonType2["SupportPending"] = "SupportPending";
    BackForwardCacheNotRestoredReasonType2["PageSupportNeeded"] = "PageSupportNeeded";
    BackForwardCacheNotRestoredReasonType2["Circumstantial"] = "Circumstantial";
  })(BackForwardCacheNotRestoredReasonType = Page2.BackForwardCacheNotRestoredReasonType || (Page2.BackForwardCacheNotRestoredReasonType = {}));
  let CaptureScreenshotRequestFormat;
  ((CaptureScreenshotRequestFormat2) => {
    CaptureScreenshotRequestFormat2["Jpeg"] = "jpeg";
    CaptureScreenshotRequestFormat2["Png"] = "png";
    CaptureScreenshotRequestFormat2["Webp"] = "webp";
  })(CaptureScreenshotRequestFormat = Page2.CaptureScreenshotRequestFormat || (Page2.CaptureScreenshotRequestFormat = {}));
  let CaptureSnapshotRequestFormat;
  ((CaptureSnapshotRequestFormat2) => {
    CaptureSnapshotRequestFormat2["MHTML"] = "mhtml";
  })(CaptureSnapshotRequestFormat = Page2.CaptureSnapshotRequestFormat || (Page2.CaptureSnapshotRequestFormat = {}));
  let PrintToPDFRequestTransferMode;
  ((PrintToPDFRequestTransferMode2) => {
    PrintToPDFRequestTransferMode2["ReturnAsBase64"] = "ReturnAsBase64";
    PrintToPDFRequestTransferMode2["ReturnAsStream"] = "ReturnAsStream";
  })(PrintToPDFRequestTransferMode = Page2.PrintToPDFRequestTransferMode || (Page2.PrintToPDFRequestTransferMode = {}));
  let SetDownloadBehaviorRequestBehavior;
  ((SetDownloadBehaviorRequestBehavior2) => {
    SetDownloadBehaviorRequestBehavior2["Deny"] = "deny";
    SetDownloadBehaviorRequestBehavior2["Allow"] = "allow";
    SetDownloadBehaviorRequestBehavior2["Default"] = "default";
  })(SetDownloadBehaviorRequestBehavior = Page2.SetDownloadBehaviorRequestBehavior || (Page2.SetDownloadBehaviorRequestBehavior = {}));
  let SetTouchEmulationEnabledRequestConfiguration;
  ((SetTouchEmulationEnabledRequestConfiguration2) => {
    SetTouchEmulationEnabledRequestConfiguration2["Mobile"] = "mobile";
    SetTouchEmulationEnabledRequestConfiguration2["Desktop"] = "desktop";
  })(SetTouchEmulationEnabledRequestConfiguration = Page2.SetTouchEmulationEnabledRequestConfiguration || (Page2.SetTouchEmulationEnabledRequestConfiguration = {}));
  let StartScreencastRequestFormat;
  ((StartScreencastRequestFormat2) => {
    StartScreencastRequestFormat2["Jpeg"] = "jpeg";
    StartScreencastRequestFormat2["Png"] = "png";
  })(StartScreencastRequestFormat = Page2.StartScreencastRequestFormat || (Page2.StartScreencastRequestFormat = {}));
  let StartScreenRecordingRequestCaptureArea;
  ((StartScreenRecordingRequestCaptureArea2) => {
    StartScreenRecordingRequestCaptureArea2["Target"] = "target";
    StartScreenRecordingRequestCaptureArea2["BrowserWindow"] = "browserWindow";
  })(StartScreenRecordingRequestCaptureArea = Page2.StartScreenRecordingRequestCaptureArea || (Page2.StartScreenRecordingRequestCaptureArea = {}));
  let StartScreenRecordingRequestFormat;
  ((StartScreenRecordingRequestFormat2) => {
    StartScreenRecordingRequestFormat2["Mp4"] = "mp4";
    StartScreenRecordingRequestFormat2["Webm"] = "webm";
  })(StartScreenRecordingRequestFormat = Page2.StartScreenRecordingRequestFormat || (Page2.StartScreenRecordingRequestFormat = {}));
  let SetWebLifecycleStateRequestState;
  ((SetWebLifecycleStateRequestState2) => {
    SetWebLifecycleStateRequestState2["Frozen"] = "frozen";
    SetWebLifecycleStateRequestState2["Active"] = "active";
  })(SetWebLifecycleStateRequestState = Page2.SetWebLifecycleStateRequestState || (Page2.SetWebLifecycleStateRequestState = {}));
  let SetSPCTransactionModeRequestMode;
  ((SetSPCTransactionModeRequestMode2) => {
    SetSPCTransactionModeRequestMode2["None"] = "none";
    SetSPCTransactionModeRequestMode2["AutoAccept"] = "autoAccept";
    SetSPCTransactionModeRequestMode2["AutoChooseToAuthAnotherWay"] = "autoChooseToAuthAnotherWay";
    SetSPCTransactionModeRequestMode2["AutoReject"] = "autoReject";
    SetSPCTransactionModeRequestMode2["AutoOptOut"] = "autoOptOut";
  })(SetSPCTransactionModeRequestMode = Page2.SetSPCTransactionModeRequestMode || (Page2.SetSPCTransactionModeRequestMode = {}));
  let SetRPHRegistrationModeRequestMode;
  ((SetRPHRegistrationModeRequestMode2) => {
    SetRPHRegistrationModeRequestMode2["None"] = "none";
    SetRPHRegistrationModeRequestMode2["AutoAccept"] = "autoAccept";
    SetRPHRegistrationModeRequestMode2["AutoReject"] = "autoReject";
  })(SetRPHRegistrationModeRequestMode = Page2.SetRPHRegistrationModeRequestMode || (Page2.SetRPHRegistrationModeRequestMode = {}));
  let SetInterceptFileChooserDialogRequestMode;
  ((SetInterceptFileChooserDialogRequestMode2) => {
    SetInterceptFileChooserDialogRequestMode2["Handle"] = "handle";
    SetInterceptFileChooserDialogRequestMode2["Cancel"] = "cancel";
  })(SetInterceptFileChooserDialogRequestMode = Page2.SetInterceptFileChooserDialogRequestMode || (Page2.SetInterceptFileChooserDialogRequestMode = {}));
  let HandleFileChooserRequestAction;
  ((HandleFileChooserRequestAction2) => {
    HandleFileChooserRequestAction2["Accept"] = "accept";
    HandleFileChooserRequestAction2["Cancel"] = "cancel";
  })(HandleFileChooserRequestAction = Page2.HandleFileChooserRequestAction || (Page2.HandleFileChooserRequestAction = {}));
  let FileChooserOpenedEventMode;
  ((FileChooserOpenedEventMode2) => {
    FileChooserOpenedEventMode2["SelectSingle"] = "selectSingle";
    FileChooserOpenedEventMode2["SelectMultiple"] = "selectMultiple";
  })(FileChooserOpenedEventMode = Page2.FileChooserOpenedEventMode || (Page2.FileChooserOpenedEventMode = {}));
  let FileChooserOpenedEventType;
  ((FileChooserOpenedEventType2) => {
    FileChooserOpenedEventType2["OpenFile"] = "openFile";
    FileChooserOpenedEventType2["SaveFile"] = "saveFile";
    FileChooserOpenedEventType2["Directory"] = "directory";
  })(FileChooserOpenedEventType = Page2.FileChooserOpenedEventType || (Page2.FileChooserOpenedEventType = {}));
  let FrameDetachedEventReason;
  ((FrameDetachedEventReason2) => {
    FrameDetachedEventReason2["Remove"] = "remove";
    FrameDetachedEventReason2["Swap"] = "swap";
  })(FrameDetachedEventReason = Page2.FrameDetachedEventReason || (Page2.FrameDetachedEventReason = {}));
  let FrameStartedNavigatingEventNavigationType;
  ((FrameStartedNavigatingEventNavigationType2) => {
    FrameStartedNavigatingEventNavigationType2["Reload"] = "reload";
    FrameStartedNavigatingEventNavigationType2["ReloadBypassingCache"] = "reloadBypassingCache";
    FrameStartedNavigatingEventNavigationType2["Restore"] = "restore";
    FrameStartedNavigatingEventNavigationType2["RestoreWithPost"] = "restoreWithPost";
    FrameStartedNavigatingEventNavigationType2["HistorySameDocument"] = "historySameDocument";
    FrameStartedNavigatingEventNavigationType2["HistoryDifferentDocument"] = "historyDifferentDocument";
    FrameStartedNavigatingEventNavigationType2["SameDocument"] = "sameDocument";
    FrameStartedNavigatingEventNavigationType2["DifferentDocument"] = "differentDocument";
  })(FrameStartedNavigatingEventNavigationType = Page2.FrameStartedNavigatingEventNavigationType || (Page2.FrameStartedNavigatingEventNavigationType = {}));
  let DownloadProgressEventState;
  ((DownloadProgressEventState2) => {
    DownloadProgressEventState2["InProgress"] = "inProgress";
    DownloadProgressEventState2["Completed"] = "completed";
    DownloadProgressEventState2["Canceled"] = "canceled";
  })(DownloadProgressEventState = Page2.DownloadProgressEventState || (Page2.DownloadProgressEventState = {}));
  let NavigatedWithinDocumentEventNavigationType;
  ((NavigatedWithinDocumentEventNavigationType2) => {
    NavigatedWithinDocumentEventNavigationType2["Fragment"] = "fragment";
    NavigatedWithinDocumentEventNavigationType2["HistoryAPI"] = "historyApi";
    NavigatedWithinDocumentEventNavigationType2["Other"] = "other";
  })(NavigatedWithinDocumentEventNavigationType = Page2.NavigatedWithinDocumentEventNavigationType || (Page2.NavigatedWithinDocumentEventNavigationType = {}));
})(Page || (Page = {}));
var Performance;
((Performance2) => {
  let EnableRequestTimeDomain;
  ((EnableRequestTimeDomain2) => {
    EnableRequestTimeDomain2["TimeTicks"] = "timeTicks";
    EnableRequestTimeDomain2["ThreadTicks"] = "threadTicks";
  })(EnableRequestTimeDomain = Performance2.EnableRequestTimeDomain || (Performance2.EnableRequestTimeDomain = {}));
  let SetTimeDomainRequestTimeDomain;
  ((SetTimeDomainRequestTimeDomain2) => {
    SetTimeDomainRequestTimeDomain2["TimeTicks"] = "timeTicks";
    SetTimeDomainRequestTimeDomain2["ThreadTicks"] = "threadTicks";
  })(SetTimeDomainRequestTimeDomain = Performance2.SetTimeDomainRequestTimeDomain || (Performance2.SetTimeDomainRequestTimeDomain = {}));
})(Performance || (Performance = {}));
var Preload;
((Preload2) => {
  let RuleSetErrorType;
  ((RuleSetErrorType2) => {
    RuleSetErrorType2["SourceIsNotJsonObject"] = "SourceIsNotJsonObject";
    RuleSetErrorType2["InvalidRulesSkipped"] = "InvalidRulesSkipped";
    RuleSetErrorType2["InvalidRulesetLevelTag"] = "InvalidRulesetLevelTag";
  })(RuleSetErrorType = Preload2.RuleSetErrorType || (Preload2.RuleSetErrorType = {}));
  let SpeculationAction;
  ((SpeculationAction2) => {
    SpeculationAction2["Prefetch"] = "Prefetch";
    SpeculationAction2["Prerender"] = "Prerender";
    SpeculationAction2["PrerenderUntilScript"] = "PrerenderUntilScript";
  })(SpeculationAction = Preload2.SpeculationAction || (Preload2.SpeculationAction = {}));
  let SpeculationTargetHint;
  ((SpeculationTargetHint2) => {
    SpeculationTargetHint2["Blank"] = "Blank";
    SpeculationTargetHint2["Self"] = "Self";
  })(SpeculationTargetHint = Preload2.SpeculationTargetHint || (Preload2.SpeculationTargetHint = {}));
  let PrerenderFinalStatus;
  ((PrerenderFinalStatus2) => {
    PrerenderFinalStatus2["Activated"] = "Activated";
    PrerenderFinalStatus2["Destroyed"] = "Destroyed";
    PrerenderFinalStatus2["LowEndDevice"] = "LowEndDevice";
    PrerenderFinalStatus2["InvalidSchemeRedirect"] = "InvalidSchemeRedirect";
    PrerenderFinalStatus2["InvalidSchemeNavigation"] = "InvalidSchemeNavigation";
    PrerenderFinalStatus2["NavigationRequestBlockedByCsp"] = "NavigationRequestBlockedByCsp";
    PrerenderFinalStatus2["MojoBinderPolicy"] = "MojoBinderPolicy";
    PrerenderFinalStatus2["RendererProcessCrashed"] = "RendererProcessCrashed";
    PrerenderFinalStatus2["RendererProcessKilled"] = "RendererProcessKilled";
    PrerenderFinalStatus2["Download"] = "Download";
    PrerenderFinalStatus2["TriggerDestroyed"] = "TriggerDestroyed";
    PrerenderFinalStatus2["NavigationNotCommitted"] = "NavigationNotCommitted";
    PrerenderFinalStatus2["NavigationBadHttpStatus"] = "NavigationBadHttpStatus";
    PrerenderFinalStatus2["ClientCertRequested"] = "ClientCertRequested";
    PrerenderFinalStatus2["NavigationRequestNetworkError"] = "NavigationRequestNetworkError";
    PrerenderFinalStatus2["CancelAllHostsForTesting"] = "CancelAllHostsForTesting";
    PrerenderFinalStatus2["DidFailLoad"] = "DidFailLoad";
    PrerenderFinalStatus2["Stop"] = "Stop";
    PrerenderFinalStatus2["SslCertificateError"] = "SslCertificateError";
    PrerenderFinalStatus2["LoginAuthRequested"] = "LoginAuthRequested";
    PrerenderFinalStatus2["UaChangeRequiresReload"] = "UaChangeRequiresReload";
    PrerenderFinalStatus2["BlockedByClient"] = "BlockedByClient";
    PrerenderFinalStatus2["AudioOutputDeviceRequested"] = "AudioOutputDeviceRequested";
    PrerenderFinalStatus2["MixedContent"] = "MixedContent";
    PrerenderFinalStatus2["TriggerBackgrounded"] = "TriggerBackgrounded";
    PrerenderFinalStatus2["MemoryLimitExceeded"] = "MemoryLimitExceeded";
    PrerenderFinalStatus2["DataSaverEnabled"] = "DataSaverEnabled";
    PrerenderFinalStatus2["TriggerUrlHasEffectiveUrl"] = "TriggerUrlHasEffectiveUrl";
    PrerenderFinalStatus2["ActivatedBeforeStarted"] = "ActivatedBeforeStarted";
    PrerenderFinalStatus2["InactivePageRestriction"] = "InactivePageRestriction";
    PrerenderFinalStatus2["StartFailed"] = "StartFailed";
    PrerenderFinalStatus2["TimeoutBackgrounded"] = "TimeoutBackgrounded";
    PrerenderFinalStatus2["CrossSiteRedirectInInitialNavigation"] = "CrossSiteRedirectInInitialNavigation";
    PrerenderFinalStatus2["CrossSiteNavigationInInitialNavigation"] = "CrossSiteNavigationInInitialNavigation";
    PrerenderFinalStatus2["SameSiteCrossOriginRedirectNotOptInInInitialNavigation"] = "SameSiteCrossOriginRedirectNotOptInInInitialNavigation";
    PrerenderFinalStatus2["SameSiteCrossOriginNavigationNotOptInInInitialNavigation"] = "SameSiteCrossOriginNavigationNotOptInInInitialNavigation";
    PrerenderFinalStatus2["ActivationNavigationParameterMismatch"] = "ActivationNavigationParameterMismatch";
    PrerenderFinalStatus2["ActivatedInBackground"] = "ActivatedInBackground";
    PrerenderFinalStatus2["EmbedderHostDisallowed"] = "EmbedderHostDisallowed";
    PrerenderFinalStatus2["ActivationNavigationDestroyedBeforeSuccess"] = "ActivationNavigationDestroyedBeforeSuccess";
    PrerenderFinalStatus2["TabClosedByUserGesture"] = "TabClosedByUserGesture";
    PrerenderFinalStatus2["TabClosedWithoutUserGesture"] = "TabClosedWithoutUserGesture";
    PrerenderFinalStatus2["PrimaryMainFrameRendererProcessCrashed"] = "PrimaryMainFrameRendererProcessCrashed";
    PrerenderFinalStatus2["PrimaryMainFrameRendererProcessKilled"] = "PrimaryMainFrameRendererProcessKilled";
    PrerenderFinalStatus2["ActivationFramePolicyNotCompatible"] = "ActivationFramePolicyNotCompatible";
    PrerenderFinalStatus2["PreloadingDisabled"] = "PreloadingDisabled";
    PrerenderFinalStatus2["BatterySaverEnabled"] = "BatterySaverEnabled";
    PrerenderFinalStatus2["ActivatedDuringMainFrameNavigation"] = "ActivatedDuringMainFrameNavigation";
    PrerenderFinalStatus2["PreloadingUnsupportedByWebContents"] = "PreloadingUnsupportedByWebContents";
    PrerenderFinalStatus2["CrossSiteRedirectInMainFrameNavigation"] = "CrossSiteRedirectInMainFrameNavigation";
    PrerenderFinalStatus2["CrossSiteNavigationInMainFrameNavigation"] = "CrossSiteNavigationInMainFrameNavigation";
    PrerenderFinalStatus2["SameSiteCrossOriginRedirectNotOptInInMainFrameNavigation"] = "SameSiteCrossOriginRedirectNotOptInInMainFrameNavigation";
    PrerenderFinalStatus2["SameSiteCrossOriginNavigationNotOptInInMainFrameNavigation"] = "SameSiteCrossOriginNavigationNotOptInInMainFrameNavigation";
    PrerenderFinalStatus2["MemoryPressureOnTrigger"] = "MemoryPressureOnTrigger";
    PrerenderFinalStatus2["MemoryPressureAfterTriggered"] = "MemoryPressureAfterTriggered";
    PrerenderFinalStatus2["PrerenderingDisabledByDevTools"] = "PrerenderingDisabledByDevTools";
    PrerenderFinalStatus2["SpeculationRuleRemoved"] = "SpeculationRuleRemoved";
    PrerenderFinalStatus2["ActivatedWithAuxiliaryBrowsingContexts"] = "ActivatedWithAuxiliaryBrowsingContexts";
    PrerenderFinalStatus2["MaxNumOfRunningEagerPrerendersExceeded"] = "MaxNumOfRunningEagerPrerendersExceeded";
    PrerenderFinalStatus2["MaxNumOfRunningNonEagerPrerendersExceeded"] = "MaxNumOfRunningNonEagerPrerendersExceeded";
    PrerenderFinalStatus2["MaxNumOfRunningEmbedderPrerendersExceeded"] = "MaxNumOfRunningEmbedderPrerendersExceeded";
    PrerenderFinalStatus2["PrerenderingUrlHasEffectiveUrl"] = "PrerenderingUrlHasEffectiveUrl";
    PrerenderFinalStatus2["RedirectedPrerenderingUrlHasEffectiveUrl"] = "RedirectedPrerenderingUrlHasEffectiveUrl";
    PrerenderFinalStatus2["ActivationUrlHasEffectiveUrl"] = "ActivationUrlHasEffectiveUrl";
    PrerenderFinalStatus2["JavaScriptInterfaceAdded"] = "JavaScriptInterfaceAdded";
    PrerenderFinalStatus2["JavaScriptInterfaceRemoved"] = "JavaScriptInterfaceRemoved";
    PrerenderFinalStatus2["AllPrerenderingCanceled"] = "AllPrerenderingCanceled";
    PrerenderFinalStatus2["WindowClosed"] = "WindowClosed";
    PrerenderFinalStatus2["SlowNetwork"] = "SlowNetwork";
    PrerenderFinalStatus2["OtherPrerenderedPageActivated"] = "OtherPrerenderedPageActivated";
    PrerenderFinalStatus2["V8OptimizerDisabled"] = "V8OptimizerDisabled";
    PrerenderFinalStatus2["PrerenderFailedDuringPrefetch"] = "PrerenderFailedDuringPrefetch";
    PrerenderFinalStatus2["BrowsingDataRemoved"] = "BrowsingDataRemoved";
    PrerenderFinalStatus2["PrerenderHostReused"] = "PrerenderHostReused";
    PrerenderFinalStatus2["FormSubmitWhenPrerendering"] = "FormSubmitWhenPrerendering";
    PrerenderFinalStatus2["CrossDocumentRestart"] = "CrossDocumentRestart";
    PrerenderFinalStatus2["PrefetchFailedCrossOriginSubframe"] = "PrefetchFailedCrossOriginSubframe";
    PrerenderFinalStatus2["UnexpectedMainFrameNavigation"] = "UnexpectedMainFrameNavigation";
    PrerenderFinalStatus2["AudioOutput"] = "AudioOutput";
  })(PrerenderFinalStatus = Preload2.PrerenderFinalStatus || (Preload2.PrerenderFinalStatus = {}));
  let PreloadingStatus;
  ((PreloadingStatus2) => {
    PreloadingStatus2["Pending"] = "Pending";
    PreloadingStatus2["Running"] = "Running";
    PreloadingStatus2["Ready"] = "Ready";
    PreloadingStatus2["Success"] = "Success";
    PreloadingStatus2["Failure"] = "Failure";
    PreloadingStatus2["NotSupported"] = "NotSupported";
  })(PreloadingStatus = Preload2.PreloadingStatus || (Preload2.PreloadingStatus = {}));
  let PrefetchStatus;
  ((PrefetchStatus2) => {
    PrefetchStatus2["PrefetchAllowed"] = "PrefetchAllowed";
    PrefetchStatus2["PrefetchFailedIneligibleRedirect"] = "PrefetchFailedIneligibleRedirect";
    PrefetchStatus2["PrefetchFailedInvalidRedirect"] = "PrefetchFailedInvalidRedirect";
    PrefetchStatus2["PrefetchFailedMIMENotSupported"] = "PrefetchFailedMIMENotSupported";
    PrefetchStatus2["PrefetchFailedNetError"] = "PrefetchFailedNetError";
    PrefetchStatus2["PrefetchFailedNon2XX"] = "PrefetchFailedNon2XX";
    PrefetchStatus2["PrefetchEvictedAfterBrowsingDataRemoved"] = "PrefetchEvictedAfterBrowsingDataRemoved";
    PrefetchStatus2["PrefetchEvictedAfterCandidateRemoved"] = "PrefetchEvictedAfterCandidateRemoved";
    PrefetchStatus2["PrefetchEvictedForNewerPrefetch"] = "PrefetchEvictedForNewerPrefetch";
    PrefetchStatus2["PrefetchHeldback"] = "PrefetchHeldback";
    PrefetchStatus2["PrefetchIneligibleRetryAfter"] = "PrefetchIneligibleRetryAfter";
    PrefetchStatus2["PrefetchIsPrivacyDecoy"] = "PrefetchIsPrivacyDecoy";
    PrefetchStatus2["PrefetchIsStale"] = "PrefetchIsStale";
    PrefetchStatus2["PrefetchNotEligibleBlockedByConnectionAllowlist"] = "PrefetchNotEligibleBlockedByConnectionAllowlist";
    PrefetchStatus2["PrefetchNotEligibleBrowserContextOffTheRecord"] = "PrefetchNotEligibleBrowserContextOffTheRecord";
    PrefetchStatus2["PrefetchNotEligibleCrossOrigin"] = "PrefetchNotEligibleCrossOrigin";
    PrefetchStatus2["PrefetchNotEligibleDataSaverEnabled"] = "PrefetchNotEligibleDataSaverEnabled";
    PrefetchStatus2["PrefetchNotEligibleExistingProxy"] = "PrefetchNotEligibleExistingProxy";
    PrefetchStatus2["PrefetchNotEligibleHostIsNonUnique"] = "PrefetchNotEligibleHostIsNonUnique";
    PrefetchStatus2["PrefetchNotEligibleNonDefaultStoragePartition"] = "PrefetchNotEligibleNonDefaultStoragePartition";
    PrefetchStatus2["PrefetchNotEligibleSameSiteCrossOriginPrefetchRequiredProxy"] = "PrefetchNotEligibleSameSiteCrossOriginPrefetchRequiredProxy";
    PrefetchStatus2["PrefetchNotEligibleSchemeIsNotHttps"] = "PrefetchNotEligibleSchemeIsNotHttps";
    PrefetchStatus2["PrefetchNotEligibleUserHasCookies"] = "PrefetchNotEligibleUserHasCookies";
    PrefetchStatus2["PrefetchNotEligibleUserHasServiceWorker"] = "PrefetchNotEligibleUserHasServiceWorker";
    PrefetchStatus2["PrefetchNotEligibleUserHasServiceWorkerNoFetchHandler"] = "PrefetchNotEligibleUserHasServiceWorkerNoFetchHandler";
    PrefetchStatus2["PrefetchNotEligibleRedirectFromServiceWorker"] = "PrefetchNotEligibleRedirectFromServiceWorker";
    PrefetchStatus2["PrefetchNotEligibleRedirectToServiceWorker"] = "PrefetchNotEligibleRedirectToServiceWorker";
    PrefetchStatus2["PrefetchNotEligibleBatterySaverEnabled"] = "PrefetchNotEligibleBatterySaverEnabled";
    PrefetchStatus2["PrefetchNotEligiblePreloadingDisabled"] = "PrefetchNotEligiblePreloadingDisabled";
    PrefetchStatus2["PrefetchNotFinishedInTime"] = "PrefetchNotFinishedInTime";
    PrefetchStatus2["PrefetchNotStarted"] = "PrefetchNotStarted";
    PrefetchStatus2["PrefetchNotUsedCookiesChanged"] = "PrefetchNotUsedCookiesChanged";
    PrefetchStatus2["PrefetchProxyNotAvailable"] = "PrefetchProxyNotAvailable";
    PrefetchStatus2["PrefetchResponseUsed"] = "PrefetchResponseUsed";
    PrefetchStatus2["PrefetchSuccessfulButNotUsed"] = "PrefetchSuccessfulButNotUsed";
    PrefetchStatus2["PrefetchNotUsedProbeFailed"] = "PrefetchNotUsedProbeFailed";
    PrefetchStatus2["PrefetchCancelledOnUserNavigation"] = "PrefetchCancelledOnUserNavigation";
  })(PrefetchStatus = Preload2.PrefetchStatus || (Preload2.PrefetchStatus = {}));
})(Preload || (Preload = {}));
var Security;
((Security2) => {
  let MixedContentType;
  ((MixedContentType2) => {
    MixedContentType2["Blockable"] = "blockable";
    MixedContentType2["OptionallyBlockable"] = "optionally-blockable";
    MixedContentType2["None"] = "none";
  })(MixedContentType = Security2.MixedContentType || (Security2.MixedContentType = {}));
  let SecurityState;
  ((SecurityState2) => {
    SecurityState2["Unknown"] = "unknown";
    SecurityState2["Neutral"] = "neutral";
    SecurityState2["Insecure"] = "insecure";
    SecurityState2["Secure"] = "secure";
    SecurityState2["Info"] = "info";
    SecurityState2["InsecureBroken"] = "insecure-broken";
  })(SecurityState = Security2.SecurityState || (Security2.SecurityState = {}));
  let SafetyTipStatus;
  ((SafetyTipStatus2) => {
    SafetyTipStatus2["BadReputation"] = "badReputation";
    SafetyTipStatus2["Lookalike"] = "lookalike";
  })(SafetyTipStatus = Security2.SafetyTipStatus || (Security2.SafetyTipStatus = {}));
  let CertificateErrorAction;
  ((CertificateErrorAction2) => {
    CertificateErrorAction2["Continue"] = "continue";
    CertificateErrorAction2["Cancel"] = "cancel";
  })(CertificateErrorAction = Security2.CertificateErrorAction || (Security2.CertificateErrorAction = {}));
})(Security || (Security = {}));
var ServiceWorker;
((ServiceWorker2) => {
  let ServiceWorkerVersionRunningStatus;
  ((ServiceWorkerVersionRunningStatus2) => {
    ServiceWorkerVersionRunningStatus2["Stopped"] = "stopped";
    ServiceWorkerVersionRunningStatus2["Starting"] = "starting";
    ServiceWorkerVersionRunningStatus2["Running"] = "running";
    ServiceWorkerVersionRunningStatus2["Stopping"] = "stopping";
  })(ServiceWorkerVersionRunningStatus = ServiceWorker2.ServiceWorkerVersionRunningStatus || (ServiceWorker2.ServiceWorkerVersionRunningStatus = {}));
  let ServiceWorkerVersionStatus;
  ((ServiceWorkerVersionStatus2) => {
    ServiceWorkerVersionStatus2["New"] = "new";
    ServiceWorkerVersionStatus2["Installing"] = "installing";
    ServiceWorkerVersionStatus2["Installed"] = "installed";
    ServiceWorkerVersionStatus2["Activating"] = "activating";
    ServiceWorkerVersionStatus2["Activated"] = "activated";
    ServiceWorkerVersionStatus2["Redundant"] = "redundant";
  })(ServiceWorkerVersionStatus = ServiceWorker2.ServiceWorkerVersionStatus || (ServiceWorker2.ServiceWorkerVersionStatus = {}));
  let ServiceWorkerRouterSourceType;
  ((ServiceWorkerRouterSourceType2) => {
    ServiceWorkerRouterSourceType2["Cache"] = "cache";
    ServiceWorkerRouterSourceType2["FetchEvent"] = "fetchEvent";
    ServiceWorkerRouterSourceType2["Network"] = "network";
    ServiceWorkerRouterSourceType2["RaceNetworkAndFetchHandler"] = "raceNetworkAndFetchHandler";
    ServiceWorkerRouterSourceType2["RaceNetworkAndCache"] = "raceNetworkAndCache";
    ServiceWorkerRouterSourceType2["SourceDict"] = "sourceDict";
  })(ServiceWorkerRouterSourceType = ServiceWorker2.ServiceWorkerRouterSourceType || (ServiceWorker2.ServiceWorkerRouterSourceType = {}));
})(ServiceWorker || (ServiceWorker = {}));
var Storage;
((Storage2) => {
  let StorageType;
  ((StorageType2) => {
    StorageType2["Cookies"] = "cookies";
    StorageType2["File_systems"] = "file_systems";
    StorageType2["Indexeddb"] = "indexeddb";
    StorageType2["Local_storage"] = "local_storage";
    StorageType2["Shader_cache"] = "shader_cache";
    StorageType2["Websql"] = "websql";
    StorageType2["Service_workers"] = "service_workers";
    StorageType2["Cache_storage"] = "cache_storage";
    StorageType2["Storage_buckets"] = "storage_buckets";
    StorageType2["All"] = "all";
    StorageType2["Other"] = "other";
  })(StorageType = Storage2.StorageType || (Storage2.StorageType = {}));
  let StorageBucketsDurability;
  ((StorageBucketsDurability2) => {
    StorageBucketsDurability2["Relaxed"] = "relaxed";
    StorageBucketsDurability2["Strict"] = "strict";
  })(StorageBucketsDurability = Storage2.StorageBucketsDurability || (Storage2.StorageBucketsDurability = {}));
})(Storage || (Storage = {}));
var SystemInfo;
((SystemInfo2) => {
  let SubsamplingFormat;
  ((SubsamplingFormat2) => {
    SubsamplingFormat2["Yuv420"] = "yuv420";
    SubsamplingFormat2["Yuv422"] = "yuv422";
    SubsamplingFormat2["Yuv444"] = "yuv444";
  })(SubsamplingFormat = SystemInfo2.SubsamplingFormat || (SystemInfo2.SubsamplingFormat = {}));
  let ImageType;
  ((ImageType2) => {
    ImageType2["Jpeg"] = "jpeg";
    ImageType2["Webp"] = "webp";
    ImageType2["Unknown"] = "unknown";
  })(ImageType = SystemInfo2.ImageType || (SystemInfo2.ImageType = {}));
  let ScrollbarType;
  ((ScrollbarType2) => {
    ScrollbarType2["Overlay"] = "overlay";
    ScrollbarType2["Classic"] = "classic";
    ScrollbarType2["Default"] = "default";
  })(ScrollbarType = SystemInfo2.ScrollbarType || (SystemInfo2.ScrollbarType = {}));
})(SystemInfo || (SystemInfo = {}));
var Target;
((Target6) => {
  let WindowState;
  ((WindowState2) => {
    WindowState2["Normal"] = "normal";
    WindowState2["Minimized"] = "minimized";
    WindowState2["Maximized"] = "maximized";
    WindowState2["Fullscreen"] = "fullscreen";
  })(WindowState = Target6.WindowState || (Target6.WindowState = {}));
})(Target || (Target = {}));
var Tracing;
((Tracing2) => {
  let TraceConfigRecordMode;
  ((TraceConfigRecordMode2) => {
    TraceConfigRecordMode2["RecordUntilFull"] = "recordUntilFull";
    TraceConfigRecordMode2["RecordContinuously"] = "recordContinuously";
    TraceConfigRecordMode2["RecordAsMuchAsPossible"] = "recordAsMuchAsPossible";
    TraceConfigRecordMode2["EchoToConsole"] = "echoToConsole";
  })(TraceConfigRecordMode = Tracing2.TraceConfigRecordMode || (Tracing2.TraceConfigRecordMode = {}));
  let StreamFormat;
  ((StreamFormat2) => {
    StreamFormat2["Json"] = "json";
    StreamFormat2["Proto"] = "proto";
  })(StreamFormat = Tracing2.StreamFormat || (Tracing2.StreamFormat = {}));
  let StreamCompression;
  ((StreamCompression2) => {
    StreamCompression2["None"] = "none";
    StreamCompression2["Gzip"] = "gzip";
  })(StreamCompression = Tracing2.StreamCompression || (Tracing2.StreamCompression = {}));
  let MemoryDumpLevelOfDetail;
  ((MemoryDumpLevelOfDetail2) => {
    MemoryDumpLevelOfDetail2["Background"] = "background";
    MemoryDumpLevelOfDetail2["Light"] = "light";
    MemoryDumpLevelOfDetail2["Detailed"] = "detailed";
  })(MemoryDumpLevelOfDetail = Tracing2.MemoryDumpLevelOfDetail || (Tracing2.MemoryDumpLevelOfDetail = {}));
  let TracingBackend;
  ((TracingBackend2) => {
    TracingBackend2["Auto"] = "auto";
    TracingBackend2["Chrome"] = "chrome";
    TracingBackend2["System"] = "system";
  })(TracingBackend = Tracing2.TracingBackend || (Tracing2.TracingBackend = {}));
  let StartRequestTransferMode;
  ((StartRequestTransferMode2) => {
    StartRequestTransferMode2["ReportEvents"] = "ReportEvents";
    StartRequestTransferMode2["ReturnAsStream"] = "ReturnAsStream";
  })(StartRequestTransferMode = Tracing2.StartRequestTransferMode || (Tracing2.StartRequestTransferMode = {}));
})(Tracing || (Tracing = {}));
var WebAudio;
((WebAudio2) => {
  let ContextType;
  ((ContextType2) => {
    ContextType2["Realtime"] = "realtime";
    ContextType2["Offline"] = "offline";
  })(ContextType = WebAudio2.ContextType || (WebAudio2.ContextType = {}));
  let ContextState;
  ((ContextState2) => {
    ContextState2["Suspended"] = "suspended";
    ContextState2["Running"] = "running";
    ContextState2["Closed"] = "closed";
    ContextState2["Interrupted"] = "interrupted";
  })(ContextState = WebAudio2.ContextState || (WebAudio2.ContextState = {}));
  let ChannelCountMode;
  ((ChannelCountMode2) => {
    ChannelCountMode2["ClampedMax"] = "clamped-max";
    ChannelCountMode2["Explicit"] = "explicit";
    ChannelCountMode2["Max"] = "max";
  })(ChannelCountMode = WebAudio2.ChannelCountMode || (WebAudio2.ChannelCountMode = {}));
  let ChannelInterpretation;
  ((ChannelInterpretation2) => {
    ChannelInterpretation2["Discrete"] = "discrete";
    ChannelInterpretation2["Speakers"] = "speakers";
  })(ChannelInterpretation = WebAudio2.ChannelInterpretation || (WebAudio2.ChannelInterpretation = {}));
  let AutomationRate;
  ((AutomationRate2) => {
    AutomationRate2["ARate"] = "a-rate";
    AutomationRate2["KRate"] = "k-rate";
  })(AutomationRate = WebAudio2.AutomationRate || (WebAudio2.AutomationRate = {}));
})(WebAudio || (WebAudio = {}));
var WebAuthn;
((WebAuthn2) => {
  let AuthenticatorProtocol;
  ((AuthenticatorProtocol2) => {
    AuthenticatorProtocol2["U2f"] = "u2f";
    AuthenticatorProtocol2["Ctap2"] = "ctap2";
  })(AuthenticatorProtocol = WebAuthn2.AuthenticatorProtocol || (WebAuthn2.AuthenticatorProtocol = {}));
  let Ctap2Version;
  ((Ctap2Version2) => {
    Ctap2Version2["Ctap2_0"] = "ctap2_0";
    Ctap2Version2["Ctap2_1"] = "ctap2_1";
    Ctap2Version2["Ctap2_2"] = "ctap2_2";
  })(Ctap2Version = WebAuthn2.Ctap2Version || (WebAuthn2.Ctap2Version = {}));
  let AuthenticatorTransport;
  ((AuthenticatorTransport2) => {
    AuthenticatorTransport2["Usb"] = "usb";
    AuthenticatorTransport2["Nfc"] = "nfc";
    AuthenticatorTransport2["Ble"] = "ble";
    AuthenticatorTransport2["Cable"] = "cable";
    AuthenticatorTransport2["Hybrid"] = "hybrid";
    AuthenticatorTransport2["SmartCard"] = "smart-card";
    AuthenticatorTransport2["Internal"] = "internal";
  })(AuthenticatorTransport = WebAuthn2.AuthenticatorTransport || (WebAuthn2.AuthenticatorTransport = {}));
})(WebAuthn || (WebAuthn = {}));
var WebMCP;
((WebMCP2) => {
  let InvocationStatus;
  ((InvocationStatus2) => {
    InvocationStatus2["Completed"] = "Completed";
    InvocationStatus2["Canceled"] = "Canceled";
    InvocationStatus2["Error"] = "Error";
  })(InvocationStatus = WebMCP2.InvocationStatus || (WebMCP2.InvocationStatus = {}));
})(WebMCP || (WebMCP = {}));
var Debugger;
((Debugger2) => {
  let ScopeType;
  ((ScopeType2) => {
    ScopeType2["Global"] = "global";
    ScopeType2["Local"] = "local";
    ScopeType2["With"] = "with";
    ScopeType2["Closure"] = "closure";
    ScopeType2["Catch"] = "catch";
    ScopeType2["Block"] = "block";
    ScopeType2["Script"] = "script";
    ScopeType2["Eval"] = "eval";
    ScopeType2["Module"] = "module";
    ScopeType2["WasmExpressionStack"] = "wasm-expression-stack";
  })(ScopeType = Debugger2.ScopeType || (Debugger2.ScopeType = {}));
  let ScopeEmptyReason;
  ((ScopeEmptyReason2) => {
    ScopeEmptyReason2["NoVariables"] = "no-variables";
    ScopeEmptyReason2["AllUnavailable"] = "all-unavailable";
  })(ScopeEmptyReason = Debugger2.ScopeEmptyReason || (Debugger2.ScopeEmptyReason = {}));
  let BreakLocationType;
  ((BreakLocationType2) => {
    BreakLocationType2["DebuggerStatement"] = "debuggerStatement";
    BreakLocationType2["Call"] = "call";
    BreakLocationType2["Return"] = "return";
  })(BreakLocationType = Debugger2.BreakLocationType || (Debugger2.BreakLocationType = {}));
  let ScriptLanguage;
  ((ScriptLanguage2) => {
    ScriptLanguage2["JavaScript"] = "JavaScript";
    ScriptLanguage2["WebAssembly"] = "WebAssembly";
  })(ScriptLanguage = Debugger2.ScriptLanguage || (Debugger2.ScriptLanguage = {}));
  let DebugSymbolsType;
  ((DebugSymbolsType2) => {
    DebugSymbolsType2["SourceMap"] = "SourceMap";
    DebugSymbolsType2["EmbeddedDWARF"] = "EmbeddedDWARF";
    DebugSymbolsType2["ExternalDWARF"] = "ExternalDWARF";
  })(DebugSymbolsType = Debugger2.DebugSymbolsType || (Debugger2.DebugSymbolsType = {}));
  let ContinueToLocationRequestTargetCallFrames;
  ((ContinueToLocationRequestTargetCallFrames2) => {
    ContinueToLocationRequestTargetCallFrames2["Any"] = "any";
    ContinueToLocationRequestTargetCallFrames2["Current"] = "current";
  })(ContinueToLocationRequestTargetCallFrames = Debugger2.ContinueToLocationRequestTargetCallFrames || (Debugger2.ContinueToLocationRequestTargetCallFrames = {}));
  let RestartFrameRequestMode;
  ((RestartFrameRequestMode2) => {
    RestartFrameRequestMode2["StepInto"] = "StepInto";
  })(RestartFrameRequestMode = Debugger2.RestartFrameRequestMode || (Debugger2.RestartFrameRequestMode = {}));
  let SetInstrumentationBreakpointRequestInstrumentation;
  ((SetInstrumentationBreakpointRequestInstrumentation2) => {
    SetInstrumentationBreakpointRequestInstrumentation2["BeforeScriptExecution"] = "beforeScriptExecution";
    SetInstrumentationBreakpointRequestInstrumentation2["BeforeScriptWithSourceMapExecution"] = "beforeScriptWithSourceMapExecution";
  })(SetInstrumentationBreakpointRequestInstrumentation = Debugger2.SetInstrumentationBreakpointRequestInstrumentation || (Debugger2.SetInstrumentationBreakpointRequestInstrumentation = {}));
  let SetPauseOnExceptionsRequestState;
  ((SetPauseOnExceptionsRequestState2) => {
    SetPauseOnExceptionsRequestState2["None"] = "none";
    SetPauseOnExceptionsRequestState2["Caught"] = "caught";
    SetPauseOnExceptionsRequestState2["Uncaught"] = "uncaught";
    SetPauseOnExceptionsRequestState2["All"] = "all";
  })(SetPauseOnExceptionsRequestState = Debugger2.SetPauseOnExceptionsRequestState || (Debugger2.SetPauseOnExceptionsRequestState = {}));
  let SetScriptSourceResponseStatus;
  ((SetScriptSourceResponseStatus2) => {
    SetScriptSourceResponseStatus2["Ok"] = "Ok";
    SetScriptSourceResponseStatus2["CompileError"] = "CompileError";
    SetScriptSourceResponseStatus2["BlockedByActiveGenerator"] = "BlockedByActiveGenerator";
    SetScriptSourceResponseStatus2["BlockedByActiveFunction"] = "BlockedByActiveFunction";
    SetScriptSourceResponseStatus2["BlockedByTopLevelEsModuleChange"] = "BlockedByTopLevelEsModuleChange";
  })(SetScriptSourceResponseStatus = Debugger2.SetScriptSourceResponseStatus || (Debugger2.SetScriptSourceResponseStatus = {}));
  let PausedEventReason;
  ((PausedEventReason2) => {
    PausedEventReason2["Ambiguous"] = "ambiguous";
    PausedEventReason2["Assert"] = "assert";
    PausedEventReason2["CSPViolation"] = "CSPViolation";
    PausedEventReason2["DebugCommand"] = "debugCommand";
    PausedEventReason2["DOM"] = "DOM";
    PausedEventReason2["EventListener"] = "EventListener";
    PausedEventReason2["Exception"] = "exception";
    PausedEventReason2["Instrumentation"] = "instrumentation";
    PausedEventReason2["OOM"] = "OOM";
    PausedEventReason2["Other"] = "other";
    PausedEventReason2["PromiseRejection"] = "promiseRejection";
    PausedEventReason2["XHR"] = "XHR";
    PausedEventReason2["Step"] = "step";
  })(PausedEventReason = Debugger2.PausedEventReason || (Debugger2.PausedEventReason = {}));
})(Debugger || (Debugger = {}));
var Runtime;
((Runtime4) => {
  let SerializationOptionsSerialization;
  ((SerializationOptionsSerialization2) => {
    SerializationOptionsSerialization2["Deep"] = "deep";
    SerializationOptionsSerialization2["Json"] = "json";
    SerializationOptionsSerialization2["IdOnly"] = "idOnly";
  })(SerializationOptionsSerialization = Runtime4.SerializationOptionsSerialization || (Runtime4.SerializationOptionsSerialization = {}));
  let DeepSerializedValueType;
  ((DeepSerializedValueType2) => {
    DeepSerializedValueType2["Undefined"] = "undefined";
    DeepSerializedValueType2["Null"] = "null";
    DeepSerializedValueType2["String"] = "string";
    DeepSerializedValueType2["Number"] = "number";
    DeepSerializedValueType2["Boolean"] = "boolean";
    DeepSerializedValueType2["Bigint"] = "bigint";
    DeepSerializedValueType2["Regexp"] = "regexp";
    DeepSerializedValueType2["Date"] = "date";
    DeepSerializedValueType2["Symbol"] = "symbol";
    DeepSerializedValueType2["Array"] = "array";
    DeepSerializedValueType2["Object"] = "object";
    DeepSerializedValueType2["Function"] = "function";
    DeepSerializedValueType2["Map"] = "map";
    DeepSerializedValueType2["Set"] = "set";
    DeepSerializedValueType2["Weakmap"] = "weakmap";
    DeepSerializedValueType2["Weakset"] = "weakset";
    DeepSerializedValueType2["Error"] = "error";
    DeepSerializedValueType2["Proxy"] = "proxy";
    DeepSerializedValueType2["Promise"] = "promise";
    DeepSerializedValueType2["Typedarray"] = "typedarray";
    DeepSerializedValueType2["Arraybuffer"] = "arraybuffer";
    DeepSerializedValueType2["Node"] = "node";
    DeepSerializedValueType2["Window"] = "window";
    DeepSerializedValueType2["Generator"] = "generator";
  })(DeepSerializedValueType = Runtime4.DeepSerializedValueType || (Runtime4.DeepSerializedValueType = {}));
  let RemoteObjectType;
  ((RemoteObjectType2) => {
    RemoteObjectType2["Object"] = "object";
    RemoteObjectType2["Function"] = "function";
    RemoteObjectType2["Undefined"] = "undefined";
    RemoteObjectType2["String"] = "string";
    RemoteObjectType2["Number"] = "number";
    RemoteObjectType2["Boolean"] = "boolean";
    RemoteObjectType2["Symbol"] = "symbol";
    RemoteObjectType2["Bigint"] = "bigint";
  })(RemoteObjectType = Runtime4.RemoteObjectType || (Runtime4.RemoteObjectType = {}));
  let RemoteObjectSubtype;
  ((RemoteObjectSubtype2) => {
    RemoteObjectSubtype2["Array"] = "array";
    RemoteObjectSubtype2["Null"] = "null";
    RemoteObjectSubtype2["Node"] = "node";
    RemoteObjectSubtype2["Regexp"] = "regexp";
    RemoteObjectSubtype2["Date"] = "date";
    RemoteObjectSubtype2["Map"] = "map";
    RemoteObjectSubtype2["Set"] = "set";
    RemoteObjectSubtype2["Weakmap"] = "weakmap";
    RemoteObjectSubtype2["Weakset"] = "weakset";
    RemoteObjectSubtype2["Iterator"] = "iterator";
    RemoteObjectSubtype2["Generator"] = "generator";
    RemoteObjectSubtype2["Error"] = "error";
    RemoteObjectSubtype2["Proxy"] = "proxy";
    RemoteObjectSubtype2["Promise"] = "promise";
    RemoteObjectSubtype2["Typedarray"] = "typedarray";
    RemoteObjectSubtype2["Arraybuffer"] = "arraybuffer";
    RemoteObjectSubtype2["Dataview"] = "dataview";
    RemoteObjectSubtype2["Webassemblymemory"] = "webassemblymemory";
    RemoteObjectSubtype2["Wasmvalue"] = "wasmvalue";
    RemoteObjectSubtype2["Deferredmodule"] = "deferredmodule";
    RemoteObjectSubtype2["Trustedtype"] = "trustedtype";
  })(RemoteObjectSubtype = Runtime4.RemoteObjectSubtype || (Runtime4.RemoteObjectSubtype = {}));
  let ObjectPreviewType;
  ((ObjectPreviewType2) => {
    ObjectPreviewType2["Object"] = "object";
    ObjectPreviewType2["Function"] = "function";
    ObjectPreviewType2["Undefined"] = "undefined";
    ObjectPreviewType2["String"] = "string";
    ObjectPreviewType2["Number"] = "number";
    ObjectPreviewType2["Boolean"] = "boolean";
    ObjectPreviewType2["Symbol"] = "symbol";
    ObjectPreviewType2["Bigint"] = "bigint";
  })(ObjectPreviewType = Runtime4.ObjectPreviewType || (Runtime4.ObjectPreviewType = {}));
  let ObjectPreviewSubtype;
  ((ObjectPreviewSubtype2) => {
    ObjectPreviewSubtype2["Array"] = "array";
    ObjectPreviewSubtype2["Null"] = "null";
    ObjectPreviewSubtype2["Node"] = "node";
    ObjectPreviewSubtype2["Regexp"] = "regexp";
    ObjectPreviewSubtype2["Date"] = "date";
    ObjectPreviewSubtype2["Map"] = "map";
    ObjectPreviewSubtype2["Set"] = "set";
    ObjectPreviewSubtype2["Weakmap"] = "weakmap";
    ObjectPreviewSubtype2["Weakset"] = "weakset";
    ObjectPreviewSubtype2["Iterator"] = "iterator";
    ObjectPreviewSubtype2["Generator"] = "generator";
    ObjectPreviewSubtype2["Error"] = "error";
    ObjectPreviewSubtype2["Proxy"] = "proxy";
    ObjectPreviewSubtype2["Promise"] = "promise";
    ObjectPreviewSubtype2["Typedarray"] = "typedarray";
    ObjectPreviewSubtype2["Arraybuffer"] = "arraybuffer";
    ObjectPreviewSubtype2["Dataview"] = "dataview";
    ObjectPreviewSubtype2["Webassemblymemory"] = "webassemblymemory";
    ObjectPreviewSubtype2["Wasmvalue"] = "wasmvalue";
    ObjectPreviewSubtype2["Deferredmodule"] = "deferredmodule";
    ObjectPreviewSubtype2["Trustedtype"] = "trustedtype";
  })(ObjectPreviewSubtype = Runtime4.ObjectPreviewSubtype || (Runtime4.ObjectPreviewSubtype = {}));
  let PropertyPreviewType;
  ((PropertyPreviewType2) => {
    PropertyPreviewType2["Object"] = "object";
    PropertyPreviewType2["Function"] = "function";
    PropertyPreviewType2["Undefined"] = "undefined";
    PropertyPreviewType2["String"] = "string";
    PropertyPreviewType2["Number"] = "number";
    PropertyPreviewType2["Boolean"] = "boolean";
    PropertyPreviewType2["Symbol"] = "symbol";
    PropertyPreviewType2["Accessor"] = "accessor";
    PropertyPreviewType2["Bigint"] = "bigint";
  })(PropertyPreviewType = Runtime4.PropertyPreviewType || (Runtime4.PropertyPreviewType = {}));
  let PropertyPreviewSubtype;
  ((PropertyPreviewSubtype2) => {
    PropertyPreviewSubtype2["Array"] = "array";
    PropertyPreviewSubtype2["Null"] = "null";
    PropertyPreviewSubtype2["Node"] = "node";
    PropertyPreviewSubtype2["Regexp"] = "regexp";
    PropertyPreviewSubtype2["Date"] = "date";
    PropertyPreviewSubtype2["Map"] = "map";
    PropertyPreviewSubtype2["Set"] = "set";
    PropertyPreviewSubtype2["Weakmap"] = "weakmap";
    PropertyPreviewSubtype2["Weakset"] = "weakset";
    PropertyPreviewSubtype2["Iterator"] = "iterator";
    PropertyPreviewSubtype2["Generator"] = "generator";
    PropertyPreviewSubtype2["Error"] = "error";
    PropertyPreviewSubtype2["Proxy"] = "proxy";
    PropertyPreviewSubtype2["Promise"] = "promise";
    PropertyPreviewSubtype2["Typedarray"] = "typedarray";
    PropertyPreviewSubtype2["Arraybuffer"] = "arraybuffer";
    PropertyPreviewSubtype2["Dataview"] = "dataview";
    PropertyPreviewSubtype2["Webassemblymemory"] = "webassemblymemory";
    PropertyPreviewSubtype2["Wasmvalue"] = "wasmvalue";
    PropertyPreviewSubtype2["Deferredmodule"] = "deferredmodule";
    PropertyPreviewSubtype2["Trustedtype"] = "trustedtype";
  })(PropertyPreviewSubtype = Runtime4.PropertyPreviewSubtype || (Runtime4.PropertyPreviewSubtype = {}));
  let ConsoleAPICalledEventType;
  ((ConsoleAPICalledEventType2) => {
    ConsoleAPICalledEventType2["Log"] = "log";
    ConsoleAPICalledEventType2["Debug"] = "debug";
    ConsoleAPICalledEventType2["Info"] = "info";
    ConsoleAPICalledEventType2["Error"] = "error";
    ConsoleAPICalledEventType2["Warning"] = "warning";
    ConsoleAPICalledEventType2["Dir"] = "dir";
    ConsoleAPICalledEventType2["DirXML"] = "dirxml";
    ConsoleAPICalledEventType2["Table"] = "table";
    ConsoleAPICalledEventType2["Trace"] = "trace";
    ConsoleAPICalledEventType2["Clear"] = "clear";
    ConsoleAPICalledEventType2["StartGroup"] = "startGroup";
    ConsoleAPICalledEventType2["StartGroupCollapsed"] = "startGroupCollapsed";
    ConsoleAPICalledEventType2["EndGroup"] = "endGroup";
    ConsoleAPICalledEventType2["Assert"] = "assert";
    ConsoleAPICalledEventType2["Profile"] = "profile";
    ConsoleAPICalledEventType2["ProfileEnd"] = "profileEnd";
    ConsoleAPICalledEventType2["Count"] = "count";
    ConsoleAPICalledEventType2["TimeEnd"] = "timeEnd";
  })(ConsoleAPICalledEventType = Runtime4.ConsoleAPICalledEventType || (Runtime4.ConsoleAPICalledEventType = {}));
})(Runtime || (Runtime = {}));

// ../../front_end/panels/sources/SourcesPanel.ts
import * as Badges2 from "../../models/badges/badges.js";
import * as Bindings10 from "../../models/bindings/bindings.js";
import * as Breakpoints4 from "../../models/breakpoints/breakpoints.js";
import * as StackTrace3 from "../../models/stack_trace/stack_trace.js";
import * as Workspace23 from "../../models/workspace/workspace.js";
import * as PanelCommon3 from "../common/common.js";
import * as Buttons10 from "../../ui/components/buttons/buttons.js";
import * as Geometry2 from "../../ui/geometry/geometry.js";
import * as ObjectUI2 from "../../ui/legacy/components/object_ui/object_ui.js";
import * as UI17 from "../../ui/legacy/legacy.js";
import { html as html18, nothing as nothing11, render as render14 } from "../../ui/lit/lit.js";
import * as Settings11 from "../../ui/settings/settings.js";
import * as VisualLogging12 from "../../ui/visual_logging/visual_logging.js";
import * as Snippets5 from "../snippets/snippets.js";

// ../../front_end/panels/sources/DebuggerPausedMessage.ts
var DebuggerPausedMessage_exports = {};
__export(DebuggerPausedMessage_exports, {
  BreakpointTypeNouns: () => BreakpointTypeNouns,
  DEFAULT_VIEW: () => DEFAULT_VIEW4,
  DebuggerPausedMessage: () => DebuggerPausedMessage
});
import * as Common5 from "../../core/common/common.js";
import * as i18n9 from "../../core/i18n/i18n.js";
import * as SDK4 from "../../core/sdk/sdk.js";
import * as Bindings2 from "../../models/bindings/bindings.js";
import * as Breakpoints2 from "../../models/breakpoints/breakpoints.js";
import * as Buttons2 from "../../ui/components/buttons/buttons.js";
import * as UI5 from "../../ui/legacy/legacy.js";
import * as Lit2 from "../../ui/lit/lit.js";
import * as VisualLogging4 from "../../ui/visual_logging/visual_logging.js";
import * as PanelsCommon from "../common/common.js";

// ../../front_end/panels/sources/CategorizedBreakpointL10n.ts
var CategorizedBreakpointL10n_exports = {};
__export(CategorizedBreakpointL10n_exports, {
  getLocalizedBreakpointName: () => getLocalizedBreakpointName
});
import * as i18n7 from "../../core/i18n/i18n.js";
import * as SDK3 from "../../core/sdk/sdk.js";
var UIStrings4 = {
  /**
   * @description Name of a breakpoint type.
   * https://github.com/WICG/turtledove/blob/main/FLEDGE.md#32-on-device-bidding
   */
  beforeBidderWorkletBiddingStart: "Bidder Bidding Phase Start",
  /**
   * @description Name of a breakpoint type.
   * https://github.com/WICG/turtledove/blob/main/FLEDGE.md#52-buyer-reporting-on-render-and-ad-events
   */
  beforeBidderWorkletReportingStart: "Bidder Reporting Phase Start",
  /**
   * @description Name of a breakpoint type.
   * https://github.com/WICG/turtledove/blob/main/FLEDGE.md#23-scoring-bids
   */
  beforeSellerWorkletScoringStart: "Seller Scoring Phase Start",
  /**
   * @description Name of a breakpoint type.
   * https://github.com/WICG/turtledove/blob/main/FLEDGE.md#51-seller-reporting-on-render
   */
  beforeSellerWorkletReportingStart: "Seller Reporting Phase Start",
  /**
   * @description Text in the Event Listener Breakpoints panel of the JavaScript Debugger in the Sources panel.
   * @example {setTimeout} PH1
   */
  setTimeoutOrIntervalFired: "{PH1} fired",
  /**
   * @description Text in the Event Listener Breakpoints panel of the JavaScript Debugger in the Sources panel.
   */
  scriptFirstStatement: "Script First Statement",
  /**
   * @description Text in the Event Listener Breakpoints panel of the JavaScript Debugger in the Sources panel.
   */
  scriptBlockedByContentSecurity: "Script Blocked by Content Security Policy",
  /**
   * @description Text for the request animation frame event.
   */
  requestAnimationFrame: "Request Animation Frame",
  /**
   * @description Text to cancel the animation frame.
   */
  cancelAnimationFrame: "Cancel Animation Frame",
  /**
   * @description Text for the event that an animation frame is fired.
   */
  animationFrameFired: "Animation Frame Fired",
  /**
   * @description Text in the Event Listener Breakpoints panel of the JavaScript Debugger in the Sources panel.
   */
  webglErrorFired: "WebGL Error Fired",
  /**
   * @description Text in the Event Listener Breakpoints panel of the JavaScript Debugger in the Sources panel.
   */
  webglWarningFired: "WebGL Warning Fired",
  /**
   * @description Text in the Event Listener Breakpoints panel of the JavaScript Debugger in the Sources panel.
   */
  setInnerhtml: "Set `innerHTML`",
  /**
   * @description Name of a breakpoint type in the Sources panel.
   */
  createCanvasContext: "Create canvas context",
  /**
   * @description Name of a breakpoint type in the Sources panel.
   */
  createAudiocontext: "Create `AudioContext`",
  /**
   * @description Name of a breakpoint type in the Sources panel. Close is a verb.
   */
  closeAudiocontext: "Close `AudioContext`",
  /**
   * @description Name of a breakpoint type in the Sources panel. Resume is a verb.
   */
  resumeAudiocontext: "Resume `AudioContext`",
  /**
   * @description Name of a breakpoint type in the Sources panel.
   */
  suspendAudiocontext: "Suspend `AudioContext`",
  /**
   * @description Noun. Title for a checkbox that turns on breakpoints on Trusted Type sink violations.
   * "Trusted Types" is a Web API. A "Sink" (Noun, singular) is a special function, akin to a data sink, that expects
   * to receive data in a specific format. Should the data be in the wrong format, or something else
   * go wrong, it's called a "sink violation".
   */
  sinkViolations: "Sink violations",
  /**
   * @description Title for a checkbox that turns on breakpoints on Trusted Type policy violations.
   */
  policyViolations: "Policy violations"
};
var str_4 = i18n7.i18n.registerUIStrings("panels/sources/CategorizedBreakpointL10n.ts", UIStrings4);
var i18nLazyString = i18n7.i18n.getLazilyComputedLocalizedString.bind(void 0, str_4);
function getLocalizedBreakpointName(name) {
  const l10nLazyName = LOCALIZED_NAMES.get(name) ?? i18n7.i18n.lockedLazyString(name);
  return l10nLazyName();
}
var LOCALIZED_INSTRUMENTATION_NAMES = {
  [SDK3.EventBreakpointsModel.InstrumentationNames.BEFORE_BIDDER_WORKLET_BIDDING_START]: i18nLazyString(UIStrings4.beforeBidderWorkletBiddingStart),
  [SDK3.EventBreakpointsModel.InstrumentationNames.BEFORE_BIDDER_WORKLET_REPORTING_START]: i18nLazyString(UIStrings4.beforeBidderWorkletReportingStart),
  [SDK3.EventBreakpointsModel.InstrumentationNames.BEFORE_SELLER_WORKLET_SCORING_START]: i18nLazyString(UIStrings4.beforeSellerWorkletScoringStart),
  [SDK3.EventBreakpointsModel.InstrumentationNames.BEFORE_SELLER_WORKLET_REPORTING_START]: i18nLazyString(UIStrings4.beforeSellerWorkletReportingStart),
  [SDK3.EventBreakpointsModel.InstrumentationNames.SET_TIMEOUT]: i18n7.i18n.lockedLazyString("setTimeout"),
  [SDK3.EventBreakpointsModel.InstrumentationNames.CLEAR_TIMEOUT]: i18n7.i18n.lockedLazyString("clearTimeout"),
  [SDK3.EventBreakpointsModel.InstrumentationNames.SET_TIMEOUT_CALLBACK]: i18nLazyString(UIStrings4.setTimeoutOrIntervalFired, { PH1: "setTimeout" }),
  [SDK3.EventBreakpointsModel.InstrumentationNames.SET_INTERVAL]: i18n7.i18n.lockedLazyString("setInterval"),
  [SDK3.EventBreakpointsModel.InstrumentationNames.CLEAR_INTERVAL]: i18n7.i18n.lockedLazyString("clearInterval"),
  [SDK3.EventBreakpointsModel.InstrumentationNames.SET_INTERVAL_CALLBACK]: i18nLazyString(UIStrings4.setTimeoutOrIntervalFired, { PH1: "setInterval" }),
  [SDK3.EventBreakpointsModel.InstrumentationNames.SCRIPT_FIRST_STATEMENT]: i18nLazyString(UIStrings4.scriptFirstStatement),
  [SDK3.EventBreakpointsModel.InstrumentationNames.SCRIPT_BLOCKED_BY_CSP]: i18nLazyString(UIStrings4.scriptBlockedByContentSecurity),
  [SDK3.EventBreakpointsModel.InstrumentationNames.REQUEST_ANIMATION_FRAME]: i18nLazyString(UIStrings4.requestAnimationFrame),
  [SDK3.EventBreakpointsModel.InstrumentationNames.CANCEL_ANIMATION_FRAME]: i18nLazyString(UIStrings4.cancelAnimationFrame),
  [SDK3.EventBreakpointsModel.InstrumentationNames.REQUEST_ANIMATION_FRAME_CALLBACK]: i18nLazyString(UIStrings4.animationFrameFired),
  [SDK3.EventBreakpointsModel.InstrumentationNames.WEBGL_ERROR_FIRED]: i18nLazyString(UIStrings4.webglErrorFired),
  [SDK3.EventBreakpointsModel.InstrumentationNames.WEBGL_WARNING_FIRED]: i18nLazyString(UIStrings4.webglWarningFired),
  [SDK3.EventBreakpointsModel.InstrumentationNames.ELEMENT_SET_INNER_HTML]: i18nLazyString(UIStrings4.setInnerhtml),
  [SDK3.EventBreakpointsModel.InstrumentationNames.CANVAS_CONTEXT_CREATED]: i18nLazyString(UIStrings4.createCanvasContext),
  [SDK3.EventBreakpointsModel.InstrumentationNames.GEOLOCATION_GET_CURRENT_POSITION]: i18n7.i18n.lockedLazyString("getCurrentPosition"),
  [SDK3.EventBreakpointsModel.InstrumentationNames.GEOLOCATION_WATCH_POSITION]: i18n7.i18n.lockedLazyString("watchPosition"),
  [SDK3.EventBreakpointsModel.InstrumentationNames.NOTIFICATION_REQUEST_PERMISSION]: i18n7.i18n.lockedLazyString("requestPermission"),
  [SDK3.EventBreakpointsModel.InstrumentationNames.DOM_WINDOW_CLOSE]: i18n7.i18n.lockedLazyString("window.close"),
  [SDK3.EventBreakpointsModel.InstrumentationNames.DOCUMENT_WRITE]: i18n7.i18n.lockedLazyString("document.write"),
  [SDK3.EventBreakpointsModel.InstrumentationNames.AUDIO_CONTEXT_CREATED]: i18nLazyString(UIStrings4.createAudiocontext),
  [SDK3.EventBreakpointsModel.InstrumentationNames.AUDIO_CONTEXT_CLOSED]: i18nLazyString(UIStrings4.closeAudiocontext),
  [SDK3.EventBreakpointsModel.InstrumentationNames.AUDIO_CONTEXT_RESUMED]: i18nLazyString(UIStrings4.resumeAudiocontext),
  [SDK3.EventBreakpointsModel.InstrumentationNames.AUDIO_CONTEXT_SUSPENDED]: i18nLazyString(UIStrings4.suspendAudiocontext)
};
var LOCALIZED_CSP_VIOLATION_TYPES = {
  [DOMDebugger.CSPViolationType.TrustedtypePolicyViolation]: i18nLazyString(UIStrings4.policyViolations),
  [DOMDebugger.CSPViolationType.TrustedtypeSinkViolation]: i18nLazyString(UIStrings4.sinkViolations)
};
var LOCALIZED_NAMES = new Map([
  ...Object.entries(LOCALIZED_INSTRUMENTATION_NAMES),
  ...Object.entries(LOCALIZED_CSP_VIOLATION_TYPES)
]);

// gen/front_end/panels/sources/debuggerPausedMessage.css.js
var debuggerPausedMessage_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  display: flex;
  justify-content: center;
}

.paused-status {
  margin: var(--sys-size-4);
  padding: var(--sys-size-3) var(--sys-size-5);
  border-radius: var(--sys-shape-corner-small);
  background-color: var(--sys-color-yellow-container);
  color: var(--sys-color-on-yellow-container);
}

.paused-status.error-reason {
  background-color: var(--sys-color-surface-error);
  color: var(--sys-color-on-surface-error);
}

.status-main,
.status-sub:not(:empty) {
  /* devtools-icon.medium width (--sys-size-8) minus left offset (--sys-size-1) plus icon-to-text gap (--sys-size-3) */
  padding-left: calc(var(--sys-size-8) - var(--sys-size-1) + var(--sys-size-3));
}

.status-main {
  line-height: var(--sys-typescale-body4-line-height);
  position: relative;
}

.status-sub:not(:empty) {
  padding-top: var(--sys-size-3);
  overflow: hidden;
  text-overflow: ellipsis;
}

.status-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sys-size-3);
  padding-top: var(--sys-size-4);
}

.paused-status.error-reason .status-sub {
  color: var(--sys-color-error);
  line-height: var(--sys-typescale-monospace-line-height);
  /* 4px padding-top plus 2 lines of monospace error text (box-sizing: border-box) */
  max-height: calc(var(--sys-size-3) + 2 * var(--sys-typescale-monospace-line-height) * var(--monospace-font-size));
  user-select: text;
}

devtools-icon {
  position: absolute;
  left: calc(-1 * var(--sys-size-1));
  /* Center devtools-icon.medium (--sys-size-8) vertically with the first line of .status-main */
  top: calc((var(--sys-typescale-body4-line-height) - var(--sys-size-8)) / 2);
}

devtools-icon[name="info"] {
  color: var(--sys-color-on-yellow-container);
}

devtools-icon[name="cross-circle-filled"] {
  color: var(--icon-error);
}

/*# sourceURL=${import.meta.resolve("./debuggerPausedMessage.css")} */`;

// ../../front_end/panels/sources/DebuggerPausedMessage.ts
var { html: html5, render: render4, nothing: nothing3, Directives: { ifDefined: ifDefined2 } } = Lit2;
var UIStrings5 = {
  /**
   * @description Text in the JavaScript Debugger sidebar of the Sources panel when a DOM breakpoint is hit.
   * @example {conditional breakpoint} PH1
   */
  pausedOnS: "Paused on {PH1}",
  /**
   * @description Text in the JavaScript Debugger sidebar of the Sources panel when a DOM breakpoint is hit because a child is added to the subtree.
   * @example {node} PH1
   */
  childSAdded: "Child {PH1} added",
  /**
   * @description Text in the JavaScript Debugger sidebar of the Sources panel when a DOM breakpoint is hit because a descendant is added.
   * @example {node} PH1
   */
  descendantSAdded: "Descendant {PH1} added",
  /**
   * @description Text in the JavaScript Debugger sidebar of the Sources panel when a DOM breakpoint is hit because a descendant is removed.
   * @example {node} PH1
   */
  descendantSRemoved: "Descendant {PH1} removed",
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  pausedOnEventListener: "Paused on event listener",
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  pausedOnXhrOrFetch: "Paused on XHR or fetch",
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  pausedOnException: "Paused on exception",
  /**
   * @description We pause exactly when the promise rejection is happening, so that the user can see where in the code it comes from.
   * A Promise is a Web API object (https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise),
   * that will either be 'fulfilled' or 'rejected' at some unknown time in the future.
   * The subject of the term is omitted but it is "Execution", that is, "Execution was paused on <event>".
   */
  pausedOnPromiseRejection: "Paused on `promise` rejection",
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  pausedOnAssertion: "Paused on assertion",
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  pausedOnDebuggedFunction: "Paused on debugged function",
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  pausedBeforePotentialOutofmemory: "Paused before potential out-of-memory crash",
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  pausedOnCspViolation: "Paused on CSP violation",
  /**
   * @description Text in Debugger paused message of the Sources panel specifying cause of break.
   */
  trustedTypeSinkViolation: "`Trusted Type` sink violation",
  /**
   * @description Text in Debugger paused message of the Sources panel specifying cause of break.
   */
  trustedTypePolicyViolation: "`Trusted Type` policy violation",
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  pausedOnBreakpoint: "Paused on breakpoint",
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  debuggerPaused: "Debugger paused",
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  subtreeModifications: "subtree modifications",
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  attributeModifications: "attribute modifications",
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  nodeRemoval: "node removal",
  /**
   * @description Error message text.
   * @example {Snag Error} PH1
   */
  webglErrorFiredS: "WebGL Error Fired ({PH1})",
  /**
   * @description Text in DOMDebugger model.
   * @example {"script-src 'self'"} PH1
   */
  scriptBlockedDueToContent: "Script blocked due to Content Security Policy directive: {PH1}",
  /**
   * @description Button label in the Debugger paused banner of the Sources panel when execution repeatedly pauses at the same breakpoint. Clicking disables that breakpoint and resumes script execution.
   */
  disableBreakpoint: "Disable breakpoint",
  /**
   * @description Button label in the Debugger paused banner of the Sources panel when execution repeatedly pauses at the same location. Clicking adds a never-pause-here rule at the current line and resumes script execution.
   */
  neverPauseHere: "Never pause here",
  /**
   * @description Button label in the Debugger paused banner of the Sources panel when execution repeatedly pauses at the same location. Clicking deactivates all breakpoints and resumes script execution.
   */
  deactivateAll: "Deactivate all"
};
var str_5 = i18n9.i18n.registerUIStrings("panels/sources/DebuggerPausedMessage.ts", UIStrings5);
var i18nString4 = i18n9.i18n.getLocalizedString.bind(void 0, str_5);
var i18nLazyString2 = i18n9.i18n.getLazilyComputedLocalizedString.bind(void 0, str_5);
var i18nTemplate2 = Lit2.i18nTemplate.bind(void 0, str_5);
function domBreakpointSubtext(data) {
  let message = Lit2.nothing;
  if (data.targetNode) {
    const targetNodeLink = PanelsCommon.DOMLinkifier.Linkifier.instance().linkify(data.targetNode);
    if (data.insertion) {
      if (data.targetNode === data.node) {
        message = i18nTemplate2(UIStrings5.childSAdded, { PH1: html5`${targetNodeLink}` });
      } else {
        message = i18nTemplate2(UIStrings5.descendantSAdded, { PH1: html5`${targetNodeLink}` });
      }
    } else {
      message = i18nTemplate2(UIStrings5.descendantSRemoved, { PH1: html5`${targetNodeLink}` });
    }
  }
  return html5`
      ${PanelsCommon.DOMLinkifier.Linkifier.instance().linkify(data.node)}
      ${data.targetNode ? html5`<br/>${message}` : nothing3}
  `;
}
var DEFAULT_VIEW4 = (input, _output, target) => {
  render4(html5`
    <style>${debuggerPausedMessage_css_default}</style>
    <div aria-live="polite" ?hidden=${!input}>${input ? html5`
      <div class="paused-status ${input.errorLike ? "error-reason" : ""}">
        <span>
          <div class="status-main">
            <devtools-icon name=${input.errorLike ? "cross-circle-filled" : "info"} class="medium"></devtools-icon>
            ${input.mainText}
          </div>
          ${input.subText || input.domBreakpointData ? html5`
            <div class="status-sub monospace" title=${ifDefined2(input.title ?? input.subText)}>
              ${input.domBreakpointData ? domBreakpointSubtext(input.domBreakpointData) : input.subText}
            </div>` : nothing3}
        </span>
        ${input.onDisableBreakpoint || input.onNeverPauseHere || input.onDeactivateBreakpointsAndResume ? html5`
          <div class="status-actions">
            ${input.onDisableBreakpoint ? html5`
              <devtools-button
                  .variant=${Buttons2.Button.Variant.OUTLINED}
                  .size=${Buttons2.Button.Size.MICRO}
                  .jslogContext=${"disable-breakpoint"}
                  @click=${() => input.onDisableBreakpoint?.()}>
                ${i18nString4(UIStrings5.disableBreakpoint)}
              </devtools-button>` : input.onNeverPauseHere ? html5`
              <devtools-button
                  .variant=${Buttons2.Button.Variant.OUTLINED}
                  .size=${Buttons2.Button.Size.MICRO}
                  .jslogContext=${"never-pause-here"}
                  @click=${() => input.onNeverPauseHere?.()}>
                ${i18nString4(UIStrings5.neverPauseHere)}
              </devtools-button>` : nothing3}
            ${input.onDeactivateBreakpointsAndResume ? html5`
              <devtools-button
                  .variant=${Buttons2.Button.Variant.TEXT}
                  .size=${Buttons2.Button.Size.MICRO}
                  .jslogContext=${"debugger.toggle-breakpoints-active"}
                  @click=${() => input.onDeactivateBreakpointsAndResume?.()}>
                ${i18nString4(UIStrings5.deactivateAll)}
              </devtools-button>` : nothing3}
          </div>` : nothing3}
      </div>` : nothing3}
    </div>`, target, {
    container: {
      attributes: { jslog: `${VisualLogging4.dialog("debugger-paused")}` },
      classes: ["paused-message", "flex-none"]
    }
  });
};
var DebuggerPausedMessage = class _DebuggerPausedMessage extends UI5.Widget.Widget {
  static INJECT = [
    SDK4.EventBreakpointsModel.EventBreakpointsManager,
    Bindings2.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding,
    Breakpoints2.BreakpointManager.BreakpointManager,
    Common5.Settings.Settings
  ];
  #viewInput = null;
  #renderGeneration = 0;
  #eventBreakpointsManager;
  #recurringPauseDetector;
  #view;
  constructor(element, [
    eventBreakpointsManager,
    debuggerWorkspaceBinding,
    breakpointManager,
    settings
  ], view = DEFAULT_VIEW4) {
    super(element, {
      useShadowDom: "pure"
    });
    this.#view = view;
    this.#eventBreakpointsManager = eventBreakpointsManager;
    this.#recurringPauseDetector = new Breakpoints2.RecurringPauseDetector.RecurringPauseDetector(
      debuggerWorkspaceBinding,
      breakpointManager,
      settings
    );
  }
  static #descriptionWithoutStack(description) {
    const firstCallFrame = /^\s+at\s/m.exec(description);
    if (firstCallFrame) {
      return description.substring(0, firstCallFrame.index - 1);
    }
    const lastNewline = description.lastIndexOf("\n");
    return lastNewline !== -1 ? description.substring(0, lastNewline) : description;
  }
  static async #createDOMBreakpointHitMessageDetails(details) {
    const domDebuggerModel = details.debuggerModel.target().model(SDK4.DOMDebuggerModel.DOMDebuggerModel);
    if (!details.auxData || !domDebuggerModel) {
      return null;
    }
    const domBreakpointData = domDebuggerModel.resolveDOMBreakpointData(details.auxData);
    if (!domBreakpointData) {
      return null;
    }
    const breakpointType = BreakpointTypeNouns.get(domBreakpointData.type);
    return {
      mainText: i18nString4(UIStrings5.pausedOnS, { PH1: breakpointType ? breakpointType() : String(null) }),
      domBreakpointData,
      errorLike: false
    };
  }
  #findEventNameForUi(detailsAuxData) {
    if (!detailsAuxData) {
      return "";
    }
    const { eventName, webglErrorName, directiveText, targetName } = detailsAuxData;
    if (eventName === "instrumentation:webglErrorFired" && webglErrorName) {
      const errorName = webglErrorName.replace(/^.*(0x[0-9a-f]+).*$/i, "$1");
      return i18nString4(UIStrings5.webglErrorFiredS, { PH1: errorName });
    }
    if (eventName === "instrumentation:scriptBlockedByCSP" && directiveText) {
      return i18nString4(UIStrings5.scriptBlockedDueToContent, { PH1: directiveText });
    }
    let breakpoint = this.#eventBreakpointsManager.resolveEventListenerBreakpoint(detailsAuxData);
    if (breakpoint) {
      return getLocalizedBreakpointName(breakpoint.name);
    }
    breakpoint = SDK4.DOMDebuggerModel.DOMDebuggerManager.instance().resolveEventListenerBreakpoint(detailsAuxData);
    if (breakpoint && targetName) {
      return targetName + "." + breakpoint.name;
    }
    return breakpoint?.name ?? "";
  }
  async render(details, debuggerWorkspaceBinding, breakpointManager) {
    const generation = ++this.#renderGeneration;
    const escapeActionsPromise = this.#recurringPauseDetector.onPaused(details);
    if (!details) {
      await escapeActionsPromise;
      if (generation !== this.#renderGeneration) {
        return;
      }
      this.#viewInput = null;
      this.requestUpdate();
      return;
    }
    const errorLike = details.reason === Debugger.PausedEventReason.Exception || details.reason === Debugger.PausedEventReason.PromiseRejection || details.reason === Debugger.PausedEventReason.Assert || details.reason === Debugger.PausedEventReason.OOM;
    let viewInput = null;
    if (details.reason === Debugger.PausedEventReason.DOM) {
      viewInput = await _DebuggerPausedMessage.#createDOMBreakpointHitMessageDetails(details);
    } else if (details.reason === Debugger.PausedEventReason.EventListener) {
      const eventNameForUI = this.#findEventNameForUi(details.auxData);
      viewInput = { mainText: i18nString4(UIStrings5.pausedOnEventListener), subText: eventNameForUI, errorLike };
    } else if (details.reason === Debugger.PausedEventReason.XHR) {
      const auxData = details.auxData;
      viewInput = { mainText: i18nString4(UIStrings5.pausedOnXhrOrFetch), subText: auxData.url || "", errorLike };
    } else if (details.reason === Debugger.PausedEventReason.Exception) {
      const auxData = details.auxData;
      const description = auxData.description || auxData.value || "";
      const descriptionWithoutStack = _DebuggerPausedMessage.#descriptionWithoutStack(description);
      viewInput = {
        mainText: i18nString4(UIStrings5.pausedOnException),
        subText: descriptionWithoutStack,
        title: description,
        errorLike
      };
    } else if (details.reason === Debugger.PausedEventReason.PromiseRejection) {
      const auxData = details.auxData;
      const description = auxData.description || auxData.value || "";
      const descriptionWithoutStack = _DebuggerPausedMessage.#descriptionWithoutStack(description);
      viewInput = {
        mainText: i18nString4(UIStrings5.pausedOnPromiseRejection),
        subText: descriptionWithoutStack,
        title: description,
        errorLike
      };
    } else if (details.reason === Debugger.PausedEventReason.Assert) {
      viewInput = { mainText: i18nString4(UIStrings5.pausedOnAssertion), errorLike };
    } else if (details.reason === Debugger.PausedEventReason.DebugCommand) {
      viewInput = { mainText: i18nString4(UIStrings5.pausedOnDebuggedFunction), errorLike };
    } else if (details.reason === Debugger.PausedEventReason.OOM) {
      viewInput = { mainText: i18nString4(UIStrings5.pausedBeforePotentialOutofmemory), errorLike };
    } else if (details.reason === Debugger.PausedEventReason.CSPViolation && details.auxData?.["violationType"]) {
      const text = details.auxData["violationType"];
      if (text === DOMDebugger.CSPViolationType.TrustedtypeSinkViolation) {
        viewInput = {
          mainText: i18nString4(UIStrings5.pausedOnCspViolation),
          subText: i18nString4(UIStrings5.trustedTypeSinkViolation),
          errorLike
        };
      } else if (text === DOMDebugger.CSPViolationType.TrustedtypePolicyViolation) {
        viewInput = {
          mainText: i18nString4(UIStrings5.pausedOnCspViolation),
          subText: i18nString4(UIStrings5.trustedTypePolicyViolation),
          errorLike
        };
      }
    } else if (details.callFrames.length) {
      const uiLocation = await debuggerWorkspaceBinding.rawLocationToUILocation(details.callFrames[0].location());
      const breakpoint = uiLocation ? breakpointManager.findBreakpoint(uiLocation) : null;
      const defaultText = breakpoint ? i18nString4(UIStrings5.pausedOnBreakpoint) : i18nString4(UIStrings5.debuggerPaused);
      viewInput = { mainText: defaultText, errorLike };
    } else {
      console.warn(
        "ScriptsPanel paused, but callFrames.length is zero."
      );
    }
    const escapeActions = await escapeActionsPromise;
    if (generation !== this.#renderGeneration) {
      return;
    }
    this.#viewInput = viewInput ? {
      ...viewInput,
      onDisableBreakpoint: escapeActions.disableBreakpoint,
      onNeverPauseHere: escapeActions.neverPauseHere,
      onDeactivateBreakpointsAndResume: escapeActions.deactivateBreakpointsAndResume
    } : null;
    this.requestUpdate();
  }
  performUpdate() {
    this.#view(this.#viewInput, void 0, this.contentElement);
  }
};
var BreakpointTypeNouns = /* @__PURE__ */ new Map([
  [DOMDebugger.DOMBreakpointType.SubtreeModified, i18nLazyString2(UIStrings5.subtreeModifications)],
  [DOMDebugger.DOMBreakpointType.AttributeModified, i18nLazyString2(UIStrings5.attributeModifications)],
  [DOMDebugger.DOMBreakpointType.NodeRemoved, i18nLazyString2(UIStrings5.nodeRemoval)]
]);

// ../../front_end/panels/sources/SourcesNavigator.ts
var SourcesNavigator_exports = {};
__export(SourcesNavigator_exports, {
  ActionDelegate: () => ActionDelegate2,
  CONTENT_SCRIPTS_NAVIGATOR_DEFAULT_VIEW: () => CONTENT_SCRIPTS_NAVIGATOR_DEFAULT_VIEW,
  ContentScriptsNavigatorView: () => ContentScriptsNavigatorView,
  FILES_NAVIGATOR_DEFAULT_VIEW: () => FILES_NAVIGATOR_DEFAULT_VIEW,
  FilesNavigatorView: () => FilesNavigatorView,
  NETWORK_NAVIGATOR_DEFAULT_VIEW: () => NETWORK_NAVIGATOR_DEFAULT_VIEW,
  NetworkNavigatorView: () => NetworkNavigatorView,
  OVERRIDES_NAVIGATOR_DEFAULT_VIEW: () => OVERRIDES_NAVIGATOR_DEFAULT_VIEW,
  OverridesNavigatorView: () => OverridesNavigatorView,
  OverridesRevealer: () => OverridesRevealer,
  SNIPPETS_NAVIGATOR_DEFAULT_VIEW: () => SNIPPETS_NAVIGATOR_DEFAULT_VIEW,
  SnippetsNavigatorView: () => SnippetsNavigatorView,
  SourcesNavigatorView: () => SourcesNavigatorView
});
import "../../ui/kit/kit.js";
import "../../ui/legacy/legacy.js";
import * as Common9 from "../../core/common/common.js";
import * as Host4 from "../../core/host/host.js";
import * as i18n13 from "../../core/i18n/i18n.js";
import * as Platform6 from "../../core/platform/platform.js";
import * as SDK6 from "../../core/sdk/sdk.js";
import * as Bindings5 from "../../models/bindings/bindings.js";
import * as Persistence5 from "../../models/persistence/persistence.js";
import * as Workspace7 from "../../models/workspace/workspace.js";
import * as Buttons4 from "../../ui/components/buttons/buttons.js";
import * as uiI18n from "../../ui/i18n/i18n.js";
import * as UI8 from "../../ui/legacy/legacy.js";
import * as Lit3 from "../../ui/lit/lit.js";
import * as VisualLogging6 from "../../ui/visual_logging/visual_logging.js";
import * as Snippets2 from "../snippets/snippets.js";

// ../../front_end/panels/sources/NavigatorView.ts
var NavigatorView_exports = {};
__export(NavigatorView_exports, {
  DEFAULT_NAVIGATOR_SOURCE_TITLE_VIEW: () => DEFAULT_NAVIGATOR_SOURCE_TITLE_VIEW,
  DEFAULT_VIEW: () => DEFAULT_VIEW5,
  Events: () => Events2,
  NavigatorFolderTreeNode: () => NavigatorFolderTreeNode,
  NavigatorGroupTreeNode: () => NavigatorGroupTreeNode,
  NavigatorRootTreeNode: () => NavigatorRootTreeNode,
  NavigatorSourceTitleWidget: () => NavigatorSourceTitleWidget,
  NavigatorTreeNode: () => NavigatorTreeNode,
  NavigatorUISourceCodeTreeNode: () => NavigatorUISourceCodeTreeNode,
  NavigatorView: () => NavigatorView,
  Types: () => Types,
  contextForNodeType: () => contextForNodeType,
  iconTypeForNodeType: () => iconTypeForNodeType,
  renderFolderLeadingIcon: () => renderFolderLeadingIcon,
  renderGroupTrailingIcons: () => renderGroupTrailingIcons,
  renderSourceTrailingIcons: () => renderSourceTrailingIcons
});
import "../../ui/components/spinners/spinners.js";
import "../../ui/kit/kit.js";
import * as Common8 from "../../core/common/common.js";
import * as Host3 from "../../core/host/host.js";
import * as i18n11 from "../../core/i18n/i18n.js";
import * as Platform5 from "../../core/platform/platform.js";
import * as SDK5 from "../../core/sdk/sdk.js";
import * as TextUtils4 from "../../core/text_utils/text_utils.js";
import * as AiAssistance from "../../models/ai_assistance/ai_assistance.js";
import * as Bindings4 from "../../models/bindings/bindings.js";
import * as Persistence3 from "../../models/persistence/persistence.js";
import * as Workspace5 from "../../models/workspace/workspace.js";
import * as Buttons3 from "../../ui/components/buttons/buttons.js";
import * as UI7 from "../../ui/legacy/legacy.js";
import {
  CustomDirectives,
  Directive,
  Directives as Directives2,
  html as html6,
  nothing as nothing4,
  render as render5
} from "../../ui/lit/lit.js";
import * as SettingsUI2 from "../../ui/settings/settings.js";
import * as VisualLogging5 from "../../ui/visual_logging/visual_logging.js";
import * as Snippets from "../snippets/snippets.js";
import { PanelUtils } from "../utils/utils.js";

// gen/front_end/panels/sources/navigatorTree.css.js
var navigatorTree_css_default = `/*
 * Copyright (C) 2006, 2007, 2008 Apple Inc.  All rights reserved.
 * Copyright (C) 2009 Anthony Ricaud <rik@webkit.org>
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

.is-ignore-listed {
  & > .tree-element-title {
    opacity: 40%;
  }
}

.tree-outline li {
  min-height: var(--sys-size-9);
}

.tree-outline.tree-variant-navigation li > .tree-element-title {
  display: flex;
  align-items: center;
  width: 100%;
}

.tree-outline li:hover:not(.selected) .selection {
  display: block;
  background-color: var(--sys-color-state-hover-on-subtle);
}

.navigator-fs-folder-tree-item devtools-icon {
  color: var(--icon-folder-workspace);
}

.navigator-automatic-fs-tree-item devtools-icon,
.navigator-fs-tree-item devtools-icon {
  color: var(--icon-file-authored);
}

.navigator-nw-folder-tree-item devtools-icon {
  color: var(--icon-folder-deployed);
}

.navigator-sm-script-tree-item devtools-icon,
.navigator-script-tree-item devtools-icon,
.navigator-snippet-tree-item devtools-icon {
  color: var(--icon-file-script);
}

.navigator-file-tree-item .ai-button-container {
  display: none;
  position: absolute;
  z-index: 999;
  right: var(--sys-size-3);
}

.navigator-file-tree-item:hover .ai-button-container {
  display: inline-flex;
}

.navigator-sm-stylesheet-tree-item devtools-icon,
.navigator-stylesheet-tree-item devtools-icon {
  color: var(--icon-file-styles);
}

.navigator-image-tree-item devtools-icon,
.navigator-font-tree-item devtools-icon {
  color: var(--icon-file-image);
}

.navigator-nw-folder-tree-item.is-from-source-map devtools-icon {
  color: var(--icon-folder-authored);
}

.navigator-automatic-fs-tree-item {
  & devtools-button,
  & devtools-spinner {
    margin-left: var(--sys-size-4);
  }
}

.navigator-fs-tree-item:not(.has-mapped-files),
.navigator-fs-tree-item:not(.has-mapped-files) + ol li {
  & > :not(.selection) {
    color: var(--sys-color-on-surface-subtle);
    opacity: 40%;

    & devtools-icon {
      color: var(--sys-color-on-surface-subtle);
    }
  }
}

.tree-outline:not(:has(.navigator-deployed-tree-item)) .navigator-sm-folder-tree-item .tree-element-title,
.tree-outline:not(:has(.navigator-deployed-tree-item)) .navigator-sm-script-tree-item .tree-element-title,
.tree-outline:not(:has(.navigator-deployed-tree-item)) .navigator-sm-stylesheet-tree-item .tree-element-title {
  font-style: italic;
}

@media (forced-colors: active) {
  .tree-outline li .leading-icons devtools-icon {
    color: ButtonText;
  }

  .tree-outline li:hover:not(.selected) .selection,
  .tree-outline li:hover:not(:has(devtools-checkbox)) .selection {
    forced-color-adjust: none;
    background-color: Highlight;
  }

  .tree-outline:not(.hide-selection-when-blurred) li.parent:hover:not(.selected)::before {
    background-color: HighlightText;
  }

  .tree-outline:not(.hide-selection-when-blurred) li:hover:not(.selected) devtools-icon,
  .tree-outline li:not(.selected):hover .tree-element-title {
    forced-color-adjust: none;
    color: HighlightText;
  }

  .navigator-fs-tree-item:not(.has-mapped-files, .selected) > :not(.selection),
  .navigator-fs-folder-tree-item:not(.has-mapped-files, .selected) > :not(.selection),
  .is-ignore-listed {
    filter: none;
    opacity: 100%;
  }
}

/*# sourceURL=${import.meta.resolve("./navigatorTree.css")} */`;

// gen/front_end/panels/sources/navigatorView.css.js
var navigatorView_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

::slotted(.navigator-toolbar) {
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  padding-left: var(--sys-size-5);
}

::slotted(.automatic-file-system-nudge) {
  flex-shrink: 0;
  font-style: italic;
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  padding: var(--sys-size-3);
  text-align: center;
  color: var(--sys-color-on-surface-subtle);
}

/*# sourceURL=${import.meta.resolve("./navigatorView.css")} */`;

// ../../front_end/panels/sources/SearchSourcesView.ts
var SearchSourcesView_exports = {};
__export(SearchSourcesView_exports, {
  ActionDelegate: () => ActionDelegate,
  Revealer: () => Revealer3,
  SearchSources: () => SearchSources,
  SearchSourcesView: () => SearchSourcesView
});
import * as Common7 from "../../core/common/common.js";
import * as UI6 from "../../ui/legacy/legacy.js";
import * as Search from "../search/search.js";

// ../../front_end/panels/sources/SourcesSearchScope.ts
var SourcesSearchScope_exports = {};
__export(SourcesSearchScope_exports, {
  FileBasedSearchResult: () => FileBasedSearchResult,
  SourcesSearchScope: () => SourcesSearchScope
});
import * as Common6 from "../../core/common/common.js";
import * as Platform3 from "../../core/platform/platform.js";
import * as TextUtils2 from "../../core/text_utils/text_utils.js";
import * as Bindings3 from "../../models/bindings/bindings.js";
import * as Persistence from "../../models/persistence/persistence.js";
import * as Workspace3 from "../../models/workspace/workspace.js";
import * as SettingsUI from "../../ui/settings/settings.js";
var SourcesSearchScope = class _SourcesSearchScope {
  searchId;
  searchResultCandidates;
  searchResultCallback;
  searchFinishedCallback;
  searchConfig;
  constructor() {
    this.searchId = 0;
    this.searchResultCandidates = [];
    this.searchResultCallback = null;
    this.searchFinishedCallback = null;
    this.searchConfig = null;
  }
  static filesComparator(uiSourceCode1, uiSourceCode2) {
    if (uiSourceCode1.isDirty() && !uiSourceCode2.isDirty()) {
      return -1;
    }
    if (!uiSourceCode1.isDirty() && uiSourceCode2.isDirty()) {
      return 1;
    }
    const isFileSystem1 = uiSourceCode1.project().type() === Workspace3.Workspace.projectTypes.FileSystem && !Persistence.Persistence.PersistenceImpl.instance().binding(uiSourceCode1);
    const isFileSystem2 = uiSourceCode2.project().type() === Workspace3.Workspace.projectTypes.FileSystem && !Persistence.Persistence.PersistenceImpl.instance().binding(uiSourceCode2);
    if (isFileSystem1 !== isFileSystem2) {
      return isFileSystem1 ? 1 : -1;
    }
    const url1 = uiSourceCode1.url();
    const url2 = uiSourceCode2.url();
    if (url1 && !url2) {
      return -1;
    }
    if (!url1 && url2) {
      return 1;
    }
    return Platform3.StringUtilities.naturalOrderComparator(
      uiSourceCode1.fullDisplayName(),
      uiSourceCode2.fullDisplayName()
    );
  }
  static urlComparator(uiSourceCode1, uiSourceCode2) {
    return Platform3.StringUtilities.naturalOrderComparator(uiSourceCode1.url(), uiSourceCode2.url());
  }
  performIndexing(progress) {
    this.stopSearch();
    const projects = this.projects();
    const compositeProgress = new Common6.Progress.CompositeProgress(progress);
    for (let i = 0; i < projects.length; ++i) {
      const project = projects[i];
      const projectProgress = compositeProgress.createSubProgress([...project.uiSourceCodes()].length);
      project.indexContent(projectProgress);
    }
  }
  projects() {
    const searchInAnonymousAndContentScripts = Common6.Settings.Settings.instance().resolve(SettingsUI.SourcesSettings.searchInAnonymousAndContentScriptsSettingDescriptor).get();
    const localOverridesEnabled = Common6.Settings.Settings.instance().resolve(Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor).get();
    return Workspace3.Workspace.WorkspaceImpl.instance().projects().filter((project) => {
      if (project.type() === Workspace3.Workspace.projectTypes.Service) {
        return false;
      }
      if (!searchInAnonymousAndContentScripts && project.isServiceProject() && project.type() !== Workspace3.Workspace.projectTypes.Formatter) {
        return false;
      }
      if (!searchInAnonymousAndContentScripts && project.type() === Workspace3.Workspace.projectTypes.ContentScripts) {
        return false;
      }
      if (!localOverridesEnabled && project.type() === Workspace3.Workspace.projectTypes.FileSystem && Persistence.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.fileSystemType(project) === "overrides") {
        return false;
      }
      return true;
    });
  }
  performSearch(searchConfig, progress, searchResultCallback, searchFinishedCallback) {
    this.stopSearch();
    this.searchResultCandidates = [];
    this.searchResultCallback = searchResultCallback;
    this.searchFinishedCallback = searchFinishedCallback;
    this.searchConfig = searchConfig;
    const promises = [];
    const compositeProgress = new Common6.Progress.CompositeProgress(progress);
    const searchContentProgress = compositeProgress.createSubProgress();
    const findMatchingFilesProgress = new Common6.Progress.CompositeProgress(compositeProgress.createSubProgress());
    for (const project of this.projects()) {
      const weight = [...project.uiSourceCodes()].length;
      const findMatchingFilesInProjectProgress = findMatchingFilesProgress.createSubProgress(weight);
      const filesMatchingFileQuery = this.projectFilesMatchingFileQuery(project, searchConfig);
      const promise = project.findFilesMatchingSearchRequest(searchConfig, filesMatchingFileQuery, findMatchingFilesInProjectProgress).then(this.processMatchingFilesForProject.bind(
        this,
        this.searchId,
        project,
        searchConfig,
        filesMatchingFileQuery
      ));
      promises.push(promise);
    }
    void Promise.all(promises).then(this.processMatchingFiles.bind(
      this,
      this.searchId,
      searchContentProgress,
      this.searchFinishedCallback.bind(this, true)
    ));
  }
  projectFilesMatchingFileQuery(project, searchConfig, dirtyOnly) {
    const result = [];
    for (const uiSourceCode of project.uiSourceCodes()) {
      if (!uiSourceCode.contentType().isTextType()) {
        continue;
      }
      if (Workspace3.IgnoreListManager.IgnoreListManager.instance().isUserOrSourceMapIgnoreListedUISourceCode(
        uiSourceCode
      )) {
        continue;
      }
      const binding = Persistence.Persistence.PersistenceImpl.instance().binding(uiSourceCode);
      if (binding?.network === uiSourceCode) {
        continue;
      }
      if (dirtyOnly && !uiSourceCode.isDirty()) {
        continue;
      }
      if (searchConfig.filePathMatchesFileQuery(
        uiSourceCode.fullDisplayName()
      )) {
        result.push(uiSourceCode);
      }
    }
    result.sort(_SourcesSearchScope.urlComparator);
    return result;
  }
  processMatchingFilesForProject(searchId, project, searchConfig, filesMatchingFileQuery, filesWithPreliminaryResult) {
    if (searchId !== this.searchId && this.searchFinishedCallback) {
      this.searchFinishedCallback(false);
      return;
    }
    let files = [...filesWithPreliminaryResult.keys()];
    files.sort(_SourcesSearchScope.urlComparator);
    files = Platform3.ArrayUtilities.intersectOrdered(files, filesMatchingFileQuery, _SourcesSearchScope.urlComparator);
    const dirtyFiles = this.projectFilesMatchingFileQuery(project, searchConfig, true);
    files = Platform3.ArrayUtilities.mergeOrdered(files, dirtyFiles, _SourcesSearchScope.urlComparator);
    const uiSourceCodes = [];
    for (const uiSourceCode of files) {
      const script = Bindings3.DefaultScriptMapping.DefaultScriptMapping.scriptForUISourceCode(uiSourceCode);
      if (script && !script.isAnonymousScript()) {
        continue;
      }
      uiSourceCodes.push(uiSourceCode);
    }
    uiSourceCodes.sort(_SourcesSearchScope.filesComparator);
    this.searchResultCandidates = Platform3.ArrayUtilities.mergeOrdered(
      this.searchResultCandidates,
      uiSourceCodes,
      _SourcesSearchScope.filesComparator
    );
  }
  processMatchingFiles(searchId, progress, callback) {
    if (searchId !== this.searchId && this.searchFinishedCallback) {
      this.searchFinishedCallback(false);
      return;
    }
    const files = this.searchResultCandidates;
    if (!files.length) {
      progress.done = true;
      callback();
      return;
    }
    progress.totalWork = files.length;
    let fileIndex = 0;
    const maxFileContentRequests = 20;
    let callbacksLeft = 0;
    for (let i = 0; i < maxFileContentRequests && i < files.length; ++i) {
      scheduleSearchInNextFileOrFinish.call(this);
    }
    function searchInNextFile(uiSourceCode) {
      if (uiSourceCode.isDirty()) {
        contentLoaded.call(this, uiSourceCode, new TextUtils2.Text.Text(uiSourceCode.workingCopy()));
      } else {
        void uiSourceCode.requestContentData().then((contentData) => {
          contentLoaded.call(
            this,
            uiSourceCode,
            TextUtils2.ContentData.ContentData.contentDataOrEmpty(contentData).textObj
          );
        });
      }
    }
    function scheduleSearchInNextFileOrFinish() {
      if (fileIndex >= files.length) {
        if (!callbacksLeft) {
          progress.done = true;
          callback();
          return;
        }
        return;
      }
      ++callbacksLeft;
      const uiSourceCode = files[fileIndex++];
      window.setTimeout(searchInNextFile.bind(this, uiSourceCode), 0);
    }
    function contentLoaded(uiSourceCode, content) {
      ++progress.worked;
      let matches = [];
      const searchConfig = this.searchConfig;
      const queries = searchConfig.queries();
      if (content !== null) {
        for (let i = 0; i < queries.length; ++i) {
          const nextMatches = TextUtils2.TextUtils.performSearchInContent(
            content,
            queries[i],
            !searchConfig.ignoreCase(),
            searchConfig.isRegex()
          );
          matches = Platform3.ArrayUtilities.mergeOrdered(
            matches,
            nextMatches,
            TextUtils2.ContentProvider.SearchMatch.comparator
          );
        }
        if (!searchConfig.queries().length) {
          matches = [new TextUtils2.ContentProvider.SearchMatch(0, content.lineAt(0), 0, 0)];
        }
      }
      if (matches && this.searchResultCallback) {
        const searchResult = new FileBasedSearchResult(uiSourceCode, matches);
        this.searchResultCallback(searchResult);
      }
      --callbacksLeft;
      scheduleSearchInNextFileOrFinish.call(this);
    }
  }
  stopSearch() {
    ++this.searchId;
  }
};
var FileBasedSearchResult = class {
  uiSourceCode;
  searchMatches;
  constructor(uiSourceCode, searchMatches) {
    this.uiSourceCode = uiSourceCode;
    this.searchMatches = searchMatches;
  }
  label() {
    return this.uiSourceCode.displayName();
  }
  description() {
    return this.uiSourceCode.fullDisplayName();
  }
  matchesCount() {
    return this.searchMatches.length;
  }
  matchLineContent(index) {
    return this.searchMatches[index].lineContent;
  }
  matchRevealable(index) {
    const { lineNumber, columnNumber, matchLength } = this.searchMatches[index];
    const range = new TextUtils2.TextRange.TextRange(lineNumber, columnNumber, lineNumber, columnNumber + matchLength);
    return new Workspace3.UISourceCode.UILocationRange(this.uiSourceCode, range);
  }
  matchLabel(index) {
    return String(this.searchMatches[index].lineNumber + 1);
  }
  matchColumn(index) {
    return this.searchMatches[index].columnNumber;
  }
  matchLength(index) {
    return this.searchMatches[index].matchLength;
  }
};

// ../../front_end/panels/sources/SearchSourcesView.ts
var SearchSources = class {
  query;
  constructor(query) {
    this.query = query;
  }
};
var SearchSourcesView = class extends Search.SearchView.SearchView {
  constructor() {
    super("sources");
  }
  createScope() {
    return new SourcesSearchScope();
  }
};
var ActionDelegate = class {
  handleAction(_context, actionId) {
    switch (actionId) {
      case "sources.search": {
        const selection = UI6.InspectorView.InspectorView.instance().element.window().getSelection();
        const query = selection ? selection.toString().replace(/\r?\n.*/, "") : "";
        void Common7.Revealer.reveal(new SearchSources(query));
        return true;
      }
    }
    return false;
  }
};
var Revealer3 = class {
  async reveal({ query }, omitFocus) {
    const viewManager = UI6.ViewManager.ViewManager.instance();
    await viewManager.showView("sources.search-sources-tab", true, omitFocus);
    const searchSourcesView = viewManager.materializedWidget("sources.search-sources-tab");
    if (searchSourcesView instanceof SearchSourcesView) {
      searchSourcesView.toggle(query);
    }
  }
};

// ../../front_end/panels/sources/NavigatorView.ts
var { classMap: classMap2, repeat: repeat2 } = Directives2;
var { widget: widget2 } = UI7.Widget;
var on = Directive.directive(CustomDirectives.InterceptBindingDirective);
var UIStrings6 = {
  /**
   * @description Text in Navigator view of the Sources panel.
   */
  searchInFolder: "Search in folder",
  /**
   * @description Search label in Navigator view of the Sources panel.
   */
  searchInAllFiles: "Search in all files",
  /**
   * @description Text in Navigator view of the Sources panel.
   */
  noDomain: "(no domain)",
  /**
   * @description Text in Navigator view of the Sources panel.
   */
  authored: "Authored",
  /**
   * @description Text in Navigator view of the Sources panel.
   */
  authoredTooltip: "Contains original sources",
  /**
   * @description Text in Navigator view of the Sources panel.
   */
  deployed: "Deployed",
  /**
   * @description Text in Navigator view of the Sources panel.
   */
  deployedTooltip: "Contains final sources the browser sees",
  /**
   * @description Text in Navigator view of the Sources panel.
   */
  excludeThisFolder: "Exclude this folder?",
  /**
   * @description Text in a dialog which appears when users click on 'Exclude from workspace' menu item.
   */
  folderWillNotBeShown: "This folder and its contents won\u2019t be shown in workspace",
  /**
   * @description Text in Navigator view of the Sources panel.
   */
  deleteThisFile: "Delete this file?",
  /**
   * @description A context menu item in the Navigator view of the Sources panel.
   */
  rename: "Rename\u2026",
  /**
   * @description A context menu item in the Navigator view of the Sources panel.
   */
  makeACopy: "Make a copy\u2026",
  /**
   * @description Text to delete something.
   */
  delete: "Delete",
  /**
   * @description A button text to confirm an action to remove a folder. This is not the same as delete. It removes the folder from the UI but does not delete it.
   */
  remove: "Remove",
  /**
   * @description Text in Navigator view of the Sources panel.
   */
  deleteFolder: "Delete this folder and its contents?",
  /**
   * @description Text in Navigator view of the Sources panel. A confirmation message on action to delete a folder or file.
   */
  actionCannotBeUndone: "This action can\u2019t be undone",
  /**
   * @description A context menu item in the Navigator view of the Sources panel.
   */
  openFolder: "Open folder",
  /**
   * @description A context menu item in the Navigator view of the Sources panel.
   */
  newFile: "New file",
  /**
   * @description A context menu item in the Navigator view of the Sources panel to exclude a folder from workspace.
   */
  excludeFolder: "Exclude from workspace",
  /**
   * @description A context menu item in the Navigator view of the Sources panel.
   */
  removeFolderFromWorkspace: "Remove from workspace",
  /**
   * @description Text in Navigator view of the Sources panel.
   * @example {a-folder-name} PH1
   */
  areYouSureYouWantToRemoveThis: "Remove \u2018{PH1}\u2019 from workspace?",
  /**
   * @description Text in Navigator view of the Sources panel. Warning message when user removes a folder.
   */
  workspaceStopSyncing: "This will stop syncing changes from DevTools to your sources",
  /**
   * @description Name of an item from a source map.
   * @example {compile.html} PH1
   */
  sFromSourceMap: "{PH1} (from source map)",
  /**
   * @description Name of an item that is on the ignore list.
   * @example {compile.html} PH1
   */
  sIgnoreListed: "{PH1} (ignore listed)",
  /**
   * @description Text for the button in the Workspace tab of the Sources panel,
   *              which allows the user to connect automatic workspace folders.
   */
  connect: "Connect",
  /**
   * @description A context menu item in the Workspace tab of the Sources panel, which
   *              shows up for disconnected automatic workspace folders.
   */
  connectFolderToWorkspace: "Connect to workspace",
  /**
   * @description A context menu item in the Sources navigator of the Sources panel.
   */
  run: "Run",
  /**
   * @description Text to save content as a specific file type.
   */
  saveAs: "Save as\u2026",
  /**
   * @description An error message logged to the Console panel when the user uses
   *              the "Save as…" context menu in the Sources panel and the operation
   *              fails.
   */
  saveAsFailed: "Failed to save file to disk"
};
var str_6 = i18n11.i18n.registerUIStrings("panels/sources/NavigatorView.ts", UIStrings6);
var i18nString5 = i18n11.i18n.getLocalizedString.bind(void 0, str_6);
var Types = {
  Authored: "authored",
  AutomaticFileSystem: "automatic-fs",
  Deployed: "deployed",
  Domain: "domain",
  File: "file",
  FileSystem: "fs",
  FileSystemFolder: "fs-folder",
  Frame: "frame",
  NetworkFolder: "nw-folder",
  Root: "root",
  Worker: "worker"
};
var TYPE_ORDERS = /* @__PURE__ */ new Map([
  [Types.Root, 1],
  [Types.Authored, 1],
  [Types.Deployed, 5],
  [Types.Domain, 10],
  [Types.FileSystemFolder, 1],
  [Types.NetworkFolder, 1],
  [Types.File, 10],
  [Types.Frame, 70],
  [Types.Worker, 90],
  [Types.AutomaticFileSystem, 99],
  [Types.FileSystem, 100]
]);
function iconTypeForNodeType(type) {
  switch (type) {
    case Types.Domain:
      return "cloud";
    case Types.Frame:
      return "frame";
    case Types.Worker:
      return "gears";
    case Types.Authored:
      return "code";
    case Types.Deployed:
      return "deployed";
    case Types.AutomaticFileSystem:
      return "folder-asterisk";
  }
  return "folder";
}
function contextForNodeType(type) {
  switch (type) {
    case Types.Domain:
      return "domain";
    case Types.Frame:
      return "frame";
    case Types.Worker:
      return "worker";
    case Types.Authored:
      return "authored";
    case Types.Deployed:
      return "deployed";
  }
  return "folder";
}
function renderFolderLeadingIcon(type) {
  return html6`<devtools-icon name=${iconTypeForNodeType(type)}></devtools-icon>`;
}
function renderSourceTrailingIcons(uiSourceCode, onSelectSource) {
  if (!UI7.ActionRegistry.ActionRegistry.instance().hasAction("drjones.sources-floating-button")) {
    return [];
  }
  if (!uiSourceCode.contentType().isTextType() || Snippets.ScriptSnippetFileSystem.isSnippetsUISourceCode(uiSourceCode)) {
    return [];
  }
  const action4 = UI7.ActionRegistry.ActionRegistry.instance().getAction("drjones.sources-floating-button");
  const icon = AiAssistance.AiUtils.getIconName();
  return [html6`<span class="ai-button-container">
    <devtools-floating-button
      .iconName=${icon}
      .title=${action4.title()}
      .jslogContext=${"ask-ai"}
      @click=${(ev) => {
    ev.stopPropagation();
    onSelectSource(uiSourceCode, false);
    void action4.execute();
  }}
      @mousedown=${(ev) => {
    ev.stopPropagation();
  }}
    ></devtools-floating-button>
  </span>`];
}
function renderGroupTrailingIcons(project) {
  if (!(project instanceof Persistence3.AutomaticFileSystemWorkspaceBinding.FileSystem)) {
    return [];
  }
  const { automaticFileSystem, automaticFileSystemManager } = project;
  switch (automaticFileSystem?.state) {
    case "connecting": {
      return [html6`<devtools-spinner></devtools-spinner>`];
    }
    case "disconnected": {
      return [html6`<devtools-button
        .data=${{
        variant: Buttons3.Button.Variant.OUTLINED,
        size: Buttons3.Button.Size.MICRO,
        title: i18nString5(UIStrings6.connectFolderToWorkspace),
        jslogContext: "automatic-workspace-folders.connect"
      }}
        @click=${async (event) => {
        event.consume();
        await automaticFileSystemManager.connectAutomaticFileSystem(
          /* addIfMissing= */
          true
        );
      }}
      >${i18nString5(UIStrings6.connect)}</devtools-button>`];
    }
  }
  return [];
}
function nodeAriaLabel(node) {
  if (node instanceof NavigatorUISourceCodeTreeNode) {
    return `${node.uiSourceCode().name()}, ${node.type}`;
  }
  return `${node.mergedTitle()}, ${node.type}`;
}
function renderLeadingIcon(node, input) {
  if (node instanceof NavigatorUISourceCodeTreeNode) {
    const icon2 = PanelUtils.getIconForSourceFile(node.uiSourceCode());
    const badge = input.getBadge(node.uiSourceCode());
    return html6`<span class="leading-icons icons-container" data-badge=${badge}>${icon2}</span>`;
  }
  const icon = renderFolderLeadingIcon(node.type);
  return html6`<span class="leading-icons icons-container">${icon}</span>`;
}
function renderTrailingIcons(node, input) {
  if (node instanceof NavigatorUISourceCodeTreeNode) {
    const trailing = renderSourceTrailingIcons(node.uiSourceCode(), input.onSelectSource);
    return trailing.length > 0 ? html6`<span class="trailing-icons icons-container">${trailing}</span>` : nothing4;
  }
  if (node instanceof NavigatorGroupTreeNode) {
    const trailing = renderGroupTrailingIcons(node.project);
    return trailing.length > 0 ? html6`<span class="trailing-icons icons-container">${trailing}</span>` : nothing4;
  }
  return nothing4;
}
var DEFAULT_NAVIGATOR_SOURCE_TITLE_VIEW = (input, _output, target) => {
  const stopPropagationIfEditing = (event) => {
    if (input.editing) {
      event.stopPropagation();
    }
  };
  render5(html6`
    <devtools-prompt
      value=${input.title}
      ?editing=${input.editing}
      @commit=${(event) => input.onCommit(event.detail)}
      @cancel=${() => input.onCancel()}
      @mousedown=${stopPropagationIfEditing}
      @click=${stopPropagationIfEditing}
      @dblclick=${stopPropagationIfEditing}>${input.title}</devtools-prompt>
  `, target);
};
var NavigatorSourceTitleWidget = class extends UI7.Widget.Widget {
  #title = "";
  #editing = false;
  #view;
  onCommit;
  onCancel;
  set title(title) {
    if (this.#title === title) {
      return;
    }
    this.#title = title;
    this.requestUpdate();
  }
  get title() {
    return this.#title;
  }
  set editing(editing) {
    if (this.#editing === editing) {
      return;
    }
    this.#editing = editing;
    this.requestUpdate();
  }
  get editing() {
    return this.#editing;
  }
  constructor(element, view = DEFAULT_NAVIGATOR_SOURCE_TITLE_VIEW) {
    super(element);
    this.#view = view;
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  performUpdate() {
    const viewInput = {
      title: this.#title,
      editing: this.#editing,
      onCommit: (detail) => this.onCommit?.(detail),
      onCancel: () => this.onCancel?.()
    };
    this.#view(viewInput, void 0, this.contentElement);
  }
};
var TITLE_JSLOG = `${VisualLogging5.value("title").track({ change: true })}`;
function renderTitle(node, input) {
  if (node instanceof NavigatorUISourceCodeTreeNode) {
    return html6`<span title=${node.computedTooltip()} class="tree-element-title" jslog=${TITLE_JSLOG}>
      <devtools-widget ${widget2(NavigatorSourceTitleWidget, {
      title: node.title,
      editing: node.isEditing,
      onCommit: (detail) => input.onCommitRename(node, detail),
      onCancel: () => input.onCancelRename(node)
    })}></devtools-widget>
    </span>`;
  }
  return html6`<span title=${node.computedTooltip()} class="tree-element-title" data-title=${node.mergedTitle()}>${node.mergedTitle()}</span>`;
}
function renderNode(node, input) {
  const children = node.effectiveChildren();
  const isExpandable = node instanceof NavigatorFolderTreeNode || node instanceof NavigatorGroupTreeNode && !(node.project instanceof Persistence3.AutomaticFileSystemWorkspaceBinding.FileSystem) || children.length > 0;
  const isExpanded = input.expandedNodes.has(node) || node instanceof NavigatorFolderTreeNode && input.expandedNodes.has(node.mergedLeafNode());
  const isSelected = (input.selectedNode === node || node instanceof NavigatorFolderTreeNode && input.selectedNode === node.mergedLeafNode()) && !(node instanceof NavigatorUISourceCodeTreeNode && node.isEditing);
  const classes = {
    "navigator-folder-tree-item": node instanceof NavigatorFolderTreeNode || node instanceof NavigatorGroupTreeNode,
    "navigator-file-tree-item": node instanceof NavigatorUISourceCodeTreeNode,
    ["navigator-" + node.type + "-tree-item"]: true,
    "is-from-source-map": Boolean(node.recursiveProperties.exclusivelySourceMapped),
    "is-ignore-listed": Boolean(node.recursiveProperties.exclusivelyIgnored),
    "has-mapped-files": node.hasMappedFiles,
    selected: isSelected
  };
  const jslogContext = node instanceof NavigatorUISourceCodeTreeNode ? node.uiSourceCode().contentType().name() : contextForNodeType(node.type);
  return html6`
    <li role="treeitem"
        data-title=${node.title}
        data-node-id=${node.id}
        class=${classMap2(classes)}
        ?open=${isExpanded}
        ?selected=${isSelected}
        aria-label=${nodeAriaLabel(node)}
        jslog=${VisualLogging5.treeItem(jslogContext).track({ click: true, resize: true })}
        draggable=${node instanceof NavigatorUISourceCodeTreeNode ? "true" : "false"}
        @expand=${on((e) => input.onExpand(node, e.detail.expanded))}
        @select=${on((e) => input.onSelect(node, Boolean(e.detail?.selectedByUser)))}
        @enter=${on(() => {
    if (node instanceof NavigatorUISourceCodeTreeNode) {
      input.onSelectSource(node.uiSourceCode(), true);
    }
  })}
        @keydown=${on((e) => {
    if (e.key === " " && node instanceof NavigatorUISourceCodeTreeNode && !node.isEditing) {
      e.consume(true);
      input.onSelectSource(node.uiSourceCode(), true);
    }
  })}
        @click=${on((e) => {
    if (node instanceof NavigatorUISourceCodeTreeNode && e.button === 0) {
      input.onSelectSource(node.uiSourceCode(), false);
    }
  })}
        @dblclick=${on((e) => input.onDoubleClick(node, e.button === 1))}
        @contextmenu=${on((e) => input.onContextMenu(node, new UI7.ContextMenu.ContextMenu(e)))}
        @dragstart=${on((e) => {
    if (node instanceof NavigatorUISourceCodeTreeNode && e.dataTransfer) {
      e.dataTransfer.setData("text/plain", node.uiSourceCode().url());
      e.dataTransfer.effectAllowed = "copy";
    }
  })}
        @mousedown=${on((e) => {
    if (e.button === 0) {
      input.onMouseDown(node);
    }
  })}
        @mousemove=${on(() => input.onHover(node, true))}
        @mouseleave=${on(() => input.onHover(node, false))}
    >
      ${renderLeadingIcon(node, input)}
      ${renderTitle(node, input)}
      ${renderTrailingIcons(node, input)}
      ${isExpandable ? html6`
        <ul role="group">
          ${renderNodes(children, input)}
        </ul>
      ` : nothing4}
    </li>
  `;
}
function renderNodes(nodes, input) {
  return html6`${repeat2(nodes, (node) => node.id, (node) => renderNode(node, input))}`;
}
function onTreeKeyDown(input, event) {
  if (event.key === " " && input.selectedNode instanceof NavigatorUISourceCodeTreeNode && !input.selectedNode.isEditing) {
    event.consume(true);
    input.onSelectSource(input.selectedNode.uiSourceCode(), true);
  }
}
var DEFAULT_VIEW5 = (input, _output, target) => {
  const showPlaceholder = !input.showTree;
  render5(
    html6`
        <style>${navigatorView_css_default}</style>
        <slot name="header"></slot>
        <div class="vbox flex-auto" ?hidden=${!showPlaceholder}>
          <slot name="placeholder"></slot>
        </div>
        <div class="vbox flex-auto" ?hidden=${showPlaceholder}>
          <devtools-tree autofocus navigation-variant hide-overflow
            @keydown=${(e) => onTreeKeyDown(input, e)}
            .template=${html6`
            <style>${navigatorTree_css_default}</style>
            <ul role="tree">
              ${renderNodes(input.nodes, input)}
            </ul>
          `}></devtools-tree>
        </div>
      `,
    target
  );
};
var Events2 = /* @__PURE__ */ ((Events6) => {
  Events6["UI_SOURCE_CODE_ADDED"] = "ui-source-code-added";
  Events6["SOURCE_SELECTED"] = "source-selected";
  return Events6;
})(Events2 || {});
var NavigatorViewBase = Common8.ObjectWrapper.eventMixin(UI7.Widget.VBox);
var NavigatorView = class _NavigatorView extends NavigatorViewBase {
  static INJECT = [
    Bindings4.NetworkProject.NetworkProjectManager,
    Workspace5.Workspace.WorkspaceImpl,
    Workspace5.IgnoreListManager.IgnoreListManager,
    Persistence3.Persistence.PersistenceImpl,
    Persistence3.NetworkPersistenceManager.NetworkPersistenceManager,
    SDK5.TargetManager.TargetManager,
    Common8.Settings.Settings
  ];
  #uiSourceCodeNodes;
  #subfolderNodes;
  rootNode;
  #frameNodes;
  #authoredNode;
  #deployedNode;
  #navigatorGroupByFolderSetting;
  #navigatorJustMyCodeSetting;
  #navigatorGroupByAuthoredSetting;
  #navigatorGroupByAuthoredChangeListener;
  #enableAuthoredGrouping = false;
  #projectFilter;
  #workspace;
  #subscribed = false;
  #needsRegroup = false;
  #prevJustMyCode;
  #groupingChangedListener = this.#groupingChanged.bind(this);
  #ignoreListChangedListener = this.#ignoreListChanged.bind(this);
  #networkProjectManager;
  #ignoreListManager;
  #persistence;
  #networkPersistenceManager;
  #targetManager;
  #settings;
  #groupByFrame;
  #groupByAuthored;
  #groupByDomain;
  #groupByFolder;
  #selectedNode = null;
  #expandedNodes = /* @__PURE__ */ new WeakSet();
  #primaryOriginDomainNodes = /* @__PURE__ */ new WeakSet();
  #autoExpandedFolders = /* @__PURE__ */ new WeakSet();
  #userCollapsedNodeIds = /* @__PURE__ */ new Set();
  #renamingNode = null;
  #view;
  constructor(element, [
    networkProjectManager = Bindings4.NetworkProject.NetworkProjectManager.instance(),
    workspace = Workspace5.Workspace.WorkspaceImpl.instance(),
    ignoreListManager = Workspace5.IgnoreListManager.IgnoreListManager.instance(),
    persistence = Persistence3.Persistence.PersistenceImpl.instance(),
    networkPersistenceManager = Persistence3.NetworkPersistenceManager.NetworkPersistenceManager.instance(),
    targetManager = SDK5.TargetManager.TargetManager.instance(),
    settings = Common8.Settings.Settings.instance()
  ] = [], view = DEFAULT_VIEW5) {
    super(element, { useShadowDom: true });
    this.#view = view;
    this.#networkProjectManager = networkProjectManager;
    this.#workspace = workspace;
    this.#ignoreListManager = ignoreListManager;
    this.#persistence = persistence;
    this.#networkPersistenceManager = networkPersistenceManager;
    this.#targetManager = targetManager;
    this.#settings = settings;
    this.#uiSourceCodeNodes = new Platform5.MapUtilities.Multimap();
    this.#subfolderNodes = /* @__PURE__ */ new Map();
    this.rootNode = new NavigatorRootTreeNode(this);
    this.rootNode.populate();
    this.#frameNodes = /* @__PURE__ */ new Map();
    UI7.ShortcutRegistry.ShortcutRegistry.instance().addShortcutListener(
      this.contentElement,
      { "sources.rename": this.#renameShortcut.bind(this) }
    );
    this.#navigatorGroupByFolderSetting = this.#settings.resolve(SettingsUI2.SourcesSettings.navigatorGroupByFolderSettingDescriptor);
    this.#navigatorJustMyCodeSetting = this.#settings.resolve(SettingsUI2.SourcesSettings.navigatorJustMyCodeSettingDescriptor);
    this.#initGrouping();
    this.requestUpdate();
  }
  get ignoreListManager() {
    return this.#ignoreListManager;
  }
  get persistence() {
    return this.#persistence;
  }
  get settings() {
    return this.#settings;
  }
  wasShown() {
    super.wasShown();
    this.#subscribe();
    this.requestUpdate();
  }
  willHide() {
    super.willHide();
    this.#unsubscribe();
  }
  #subscribe() {
    if (this.#subscribed) {
      return;
    }
    this.#subscribed = true;
    this.#navigatorGroupByFolderSetting.addChangeListener(this.#groupingChangedListener);
    this.#navigatorJustMyCodeSetting.addChangeListener(this.#groupingChangedListener);
    if (this.#navigatorGroupByAuthoredSetting && this.#navigatorGroupByAuthoredChangeListener) {
      this.#navigatorGroupByAuthoredSetting.addChangeListener(this.#navigatorGroupByAuthoredChangeListener);
    }
    this.#ignoreListManager.addChangeListener(this.#ignoreListChangedListener);
    this.#persistence.addEventListener(Persistence3.Persistence.Events.BindingCreated, this.#onBindingChanged, this);
    this.#persistence.addEventListener(Persistence3.Persistence.Events.BindingRemoved, this.#onBindingChanged, this);
    this.#networkPersistenceManager.addEventListener(
      Persistence3.NetworkPersistenceManager.Events.REQUEST_FOR_HEADER_OVERRIDES_FILE_CHANGED,
      this.#onRequestsForHeaderOverridesFileChanged,
      this
    );
    this.#targetManager.addEventListener(SDK5.TargetManager.Events.NAME_CHANGED, this.#targetNameChanged, this);
    this.#targetManager.observeTargets(this);
    this.#networkProjectManager.addEventListener(
      Bindings4.NetworkProject.Events.FRAME_ATTRIBUTION_ADDED,
      this.#frameAttributionAdded,
      this
    );
    this.#networkProjectManager.addEventListener(
      Bindings4.NetworkProject.Events.FRAME_ATTRIBUTION_REMOVED,
      this.#frameAttributionRemoved,
      this
    );
    const prevGroupByFolder = this.#groupByFolder;
    const prevGroupByDomain = this.#groupByDomain;
    const prevGroupByAuthored = this.#groupByAuthored;
    const prevJustMyCode = this.#prevJustMyCode;
    this.#initGrouping();
    const groupingChanged = prevGroupByFolder !== this.#groupByFolder || prevGroupByDomain !== this.#groupByDomain || prevGroupByAuthored !== this.#groupByAuthored || prevJustMyCode !== this.#prevJustMyCode;
    if (groupingChanged || this.#needsRegroup) {
      this.#needsRegroup = false;
      this.#groupingChanged();
      return;
    }
    this.#resetWorkspace(this.#workspace);
    const current = new Set(this.#workspace.uiSourceCodes());
    const workspaceProjects = new Set(this.#workspace.projects());
    const toRemove = [];
    for (const uiSourceCode of this.#uiSourceCodeNodes.keys()) {
      if (!current.has(uiSourceCode) || !workspaceProjects.has(uiSourceCode.project()) || !this.#acceptsUISourceCode(uiSourceCode) || this.#navigatorJustMyCodeSetting.get() && this.#ignoreListManager.isUserOrSourceMapIgnoreListedUISourceCode(uiSourceCode)) {
        toRemove.push(uiSourceCode);
      }
    }
    if (toRemove.length > 0) {
      this.#removeUISourceCodes(toRemove);
    }
    const rootOrDeployed = this.#rootOrDeployedNode();
    for (const child of [...rootOrDeployed.children()]) {
      if (child instanceof NavigatorGroupTreeNode && child.project && !workspaceProjects.has(child.project)) {
        this.removeProject(child.project);
      }
    }
    for (const uiSourceCode of current) {
      if (!this.#uiSourceCodeNodes.has(uiSourceCode)) {
        this.#addUISourceCode(uiSourceCode);
      } else {
        const frames = Bindings4.NetworkProject.NetworkProject.framesForUISourceCode(uiSourceCode);
        const desiredFrames = new Set(frames.length > 0 ? frames : [null]);
        for (const node of [...this.#uiSourceCodeNodes.get(uiSourceCode)]) {
          if (!desiredFrames.has(node.frame())) {
            this.#removeUISourceCodeNode(node);
          }
        }
        const existingFrames = new Set(Array.from(this.#uiSourceCodeNodes.get(uiSourceCode), (node) => node.frame()));
        for (const frame of desiredFrames) {
          if (!existingFrames.has(frame)) {
            this.#addUISourceCodeNode(uiSourceCode, frame);
          }
        }
      }
    }
    if (this.#targetManager) {
      const liveTargets = new Set(this.#targetManager.targets());
      const scopeTarget = this.#targetManager.scopeTarget();
      for (const child of [...rootOrDeployed.children()]) {
        if (child.id.startsWith("target:")) {
          const targetId = child.id.slice("target:".length);
          const target = this.#targetManager.targetById(targetId);
          if (!target || !liveTargets.has(target) || target === scopeTarget) {
            rootOrDeployed.removeChild(child);
          } else {
            child.setTitle(target.name());
          }
        }
      }
    }
    this.rootNode.updateTitleRecursive();
  }
  #unsubscribe() {
    if (!this.#subscribed) {
      return;
    }
    this.#subscribed = false;
    this.#navigatorGroupByFolderSetting.removeChangeListener(this.#groupingChangedListener);
    this.#navigatorJustMyCodeSetting.removeChangeListener(this.#groupingChangedListener);
    if (this.#navigatorGroupByAuthoredSetting && this.#navigatorGroupByAuthoredChangeListener) {
      this.#navigatorGroupByAuthoredSetting.removeChangeListener(this.#navigatorGroupByAuthoredChangeListener);
    }
    this.#ignoreListManager.removeChangeListener(this.#ignoreListChangedListener);
    this.#persistence.removeEventListener(Persistence3.Persistence.Events.BindingCreated, this.#onBindingChanged, this);
    this.#persistence.removeEventListener(Persistence3.Persistence.Events.BindingRemoved, this.#onBindingChanged, this);
    this.#networkPersistenceManager.removeEventListener(
      Persistence3.NetworkPersistenceManager.Events.REQUEST_FOR_HEADER_OVERRIDES_FILE_CHANGED,
      this.#onRequestsForHeaderOverridesFileChanged,
      this
    );
    this.#targetManager.removeEventListener(SDK5.TargetManager.Events.NAME_CHANGED, this.#targetNameChanged, this);
    this.#targetManager.unobserveTargets(this);
    this.#networkProjectManager.removeEventListener(
      Bindings4.NetworkProject.Events.FRAME_ATTRIBUTION_ADDED,
      this.#frameAttributionAdded,
      this
    );
    this.#networkProjectManager.removeEventListener(
      Bindings4.NetworkProject.Events.FRAME_ATTRIBUTION_REMOVED,
      this.#frameAttributionRemoved,
      this
    );
    this.#workspace.removeEventListener(
      Workspace5.Workspace.Events.UISourceCodeAdded,
      this.#uiSourceCodeAddedCallback,
      this
    );
    this.#workspace.removeEventListener(
      Workspace5.Workspace.Events.UISourceCodeRemoved,
      this.#uiSourceCodeRemovedCallback,
      this
    );
    this.#workspace.removeEventListener(Workspace5.Workspace.Events.ProjectAdded, this.#projectAddedCallback, this);
    this.#workspace.removeEventListener(Workspace5.Workspace.Events.ProjectRemoved, this.#projectRemovedCallback, this);
  }
  get enableAuthoredGrouping() {
    return this.#enableAuthoredGrouping;
  }
  set enableAuthoredGrouping(enableAuthoredGrouping) {
    if (this.#enableAuthoredGrouping === enableAuthoredGrouping) {
      return;
    }
    this.#enableAuthoredGrouping = enableAuthoredGrouping;
    if (this.#navigatorGroupByAuthoredSetting && this.#navigatorGroupByAuthoredChangeListener) {
      this.#navigatorGroupByAuthoredSetting.removeChangeListener(this.#navigatorGroupByAuthoredChangeListener);
      this.#navigatorGroupByAuthoredSetting = void 0;
      this.#navigatorGroupByAuthoredChangeListener = void 0;
    }
    if (enableAuthoredGrouping) {
      this.#navigatorGroupByAuthoredSetting = this.#settings.resolve(SettingsUI2.SourcesSettings.navigatorGroupByAuthoredSettingDescriptor);
      this.#navigatorGroupByAuthoredChangeListener = this.#groupingChanged.bind(this);
      if (this.#subscribed) {
        this.#navigatorGroupByAuthoredSetting.addChangeListener(this.#navigatorGroupByAuthoredChangeListener);
      }
    }
    if (Boolean(this.#groupByAuthored) !== Boolean(this.#navigatorGroupByAuthoredSetting?.get())) {
      if (this.#subscribed) {
        this.#initGrouping();
        this.#groupingChanged();
      } else {
        this.#needsRegroup = true;
      }
    }
    this.requestUpdate();
  }
  get projectFilter() {
    return this.#projectFilter;
  }
  set projectFilter(projectFilter) {
    if (this.#projectFilter === projectFilter) {
      return;
    }
    this.#projectFilter = projectFilter;
    if (this.#subscribed) {
      this.#groupingChanged();
    } else {
      this.#needsRegroup = true;
    }
    this.requestUpdate();
  }
  static #nodeOrder(node) {
    if (node.boostOrder) {
      return 0;
    }
    let order = TYPE_ORDERS.get(node.type) || 0;
    if (node instanceof NavigatorUISourceCodeTreeNode) {
      const contentType = node.uiSourceCode().contentType();
      if (contentType.isDocument()) {
        order += 3;
      } else if (contentType.isScript()) {
        order += 5;
      } else if (contentType.isStyleSheet()) {
        order += 10;
      } else {
        order += 15;
      }
    }
    return order;
  }
  static compareNodes(node1, node2) {
    const order1 = _NavigatorView.#nodeOrder(node1);
    const order2 = _NavigatorView.#nodeOrder(node2);
    if (order1 > order2) {
      return 1;
    }
    if (order1 < order2) {
      return -1;
    }
    return Platform5.StringUtilities.naturalOrderComparator(node1.mergedTitle(), node2.mergedTitle());
  }
  static appendSearchItem(contextMenu, path) {
    const searchLabel = path ? i18nString5(UIStrings6.searchInFolder) : i18nString5(UIStrings6.searchInAllFiles);
    const searchSources = new SearchSources(path && `file:${path}`);
    contextMenu.viewSection().appendItem(
      searchLabel,
      () => Common8.Revealer.reveal(searchSources),
      { jslogContext: path ? "search-in-folder" : "search-in-all-files" }
    );
  }
  #getBadge(uiSourceCode) {
    const binding = this.#persistence.binding(uiSourceCode);
    const isHeaderOverride = this.#networkPersistenceManager.isActiveHeaderOverrides(uiSourceCode);
    const hasDotBadge = Boolean(binding || isHeaderOverride);
    const isDotPurple = Boolean(binding ? this.#networkPersistenceManager.project() === binding.fileSystem.project() : isHeaderOverride);
    return hasDotBadge ? isDotPurple ? "purple" : "green" : "none";
  }
  performUpdate() {
    const nodes = this.rootNode.effectiveChildren();
    this.#view(
      {
        nodes,
        expandedNodes: this.#expandedNodes,
        selectedNode: this.#selectedNode,
        getBadge: this.#getBadge.bind(this),
        onExpand: this.#onExpand.bind(this),
        onSelect: this.#onSelect.bind(this),
        onDoubleClick: this.#onDoubleClick.bind(this),
        onContextMenu: this.#onContextMenu.bind(this),
        onHover: this.#onHover.bind(this),
        onMouseDown: this.#onMouseDown.bind(this),
        onSelectSource: this.sourceSelected.bind(this),
        onCommitRename: this.#onCommitRename.bind(this),
        onCancelRename: this.#onCancelRename.bind(this),
        showTree: nodes.length > 0
      },
      void 0,
      this.contentElement
    );
  }
  #onBindingChanged(event) {
    const binding = event.data;
    let isFromSourceMap = false;
    const networkNodes = this.#uiSourceCodeNodes.get(binding.network);
    for (const networkNode of networkNodes) {
      networkNode.updateTitle();
      isFromSourceMap ||= networkNode.uiSourceCode().contentType().isFromSourceMap();
    }
    const fileSystemNodes = this.#uiSourceCodeNodes.get(binding.fileSystem);
    for (const fileSystemNode of fileSystemNodes) {
      fileSystemNode.updateTitle();
      isFromSourceMap ||= fileSystemNode.uiSourceCode().contentType().isFromSourceMap();
    }
    const pathTokens = Persistence3.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.relativePath(binding.fileSystem);
    let folderPath = Platform5.DevToolsPath.EmptyEncodedPathString;
    for (let i = 0; i < pathTokens.length - 1; ++i) {
      folderPath = Common8.ParsedURL.ParsedURL.concatenate(folderPath, pathTokens[i]);
      const folderId = this.#folderNodeId(
        binding.fileSystem.project(),
        null,
        null,
        binding.fileSystem.origin(),
        isFromSourceMap,
        folderPath
      );
      const folderNode = this.#subfolderNodes.get(folderId);
      if (folderNode) {
        folderNode.updateTitle();
      }
      folderPath = Common8.ParsedURL.ParsedURL.concatenate(folderPath, "/");
    }
    const fileSystemRoot = this.#rootOrDeployedNode().child(binding.fileSystem.project().id());
    if (fileSystemRoot) {
      fileSystemRoot.updateTitle();
    }
  }
  #onRequestsForHeaderOverridesFileChanged(event) {
    const headersFileUiSourceCode = event.data;
    const networkNodes = this.#uiSourceCodeNodes.get(headersFileUiSourceCode);
    for (const networkNode of networkNodes) {
      networkNode.updateTitle();
    }
  }
  selectNode(node) {
    this.#selectedNode = node;
    this.requestUpdate();
  }
  #mergedChain(node) {
    const chain = [node];
    let curr = node;
    while (curr instanceof NavigatorFolderTreeNode) {
      const children = curr.children();
      if (children.length === 1 && children[0].isMerged) {
        curr = children[0];
        chain.push(curr);
      } else {
        break;
      }
    }
    return chain;
  }
  expandNode(node) {
    const leaf = node instanceof NavigatorFolderTreeNode ? node.mergedLeafNode() : node;
    for (const chainNode of this.#mergedChain(node)) {
      this.#autoExpandedFolders.delete(chainNode);
      this.#userCollapsedNodeIds.delete(this.#collapseKey(chainNode));
    }
    this.#expandedNodes.add(node);
    this.#expandedNodes.add(leaf);
    node.populate();
    leaf.populate();
    this.requestUpdate();
  }
  #collapseKey(node) {
    if (node.type === Types.Domain && node.parent) {
      return `${node.parent.id}/${node.id}`;
    }
    return node.id;
  }
  #autoExpandNode(node) {
    if (this.#mergedChain(node).some((chainNode) => this.#userCollapsedNodeIds.has(this.#collapseKey(chainNode)))) {
      return false;
    }
    this.expandNode(node);
    return true;
  }
  collapseNode(node) {
    for (const chainNode of this.#mergedChain(node)) {
      this.#autoExpandedFolders.delete(chainNode);
      this.#userCollapsedNodeIds.add(this.#collapseKey(chainNode));
      this.#expandedNodes.delete(chainNode);
    }
    this.requestUpdate();
  }
  isNodeExpanded(node) {
    return this.#expandedNodes.has(node);
  }
  isNodeSelected(node) {
    return this.#selectedNode === node;
  }
  setNodeSelected(node) {
    this.#selectedNode = node;
  }
  setNodeExpanded(node) {
    this.#expandedNodes.add(node);
  }
  isNodeSelectedOrDescendant(node) {
    let curr = this.#selectedNode;
    while (curr) {
      if (curr === node) {
        return true;
      }
      curr = curr.parent;
    }
    return false;
  }
  deselectIfDescendant(node) {
    if (this.isNodeSelectedOrDescendant(node)) {
      this.#selectedNode = null;
    }
  }
  #onExpand(node, expanded) {
    const leaf = node instanceof NavigatorFolderTreeNode ? node.mergedLeafNode() : node;
    const isCurrentlyExpanded = this.#expandedNodes.has(node) || this.#expandedNodes.has(leaf);
    if (expanded === isCurrentlyExpanded) {
      return;
    }
    const chain = this.#mergedChain(node);
    for (const chainNode of chain) {
      this.#autoExpandedFolders.delete(chainNode);
    }
    if (expanded) {
      for (const chainNode of chain) {
        this.#userCollapsedNodeIds.delete(this.#collapseKey(chainNode));
      }
      this.#expandedNodes.add(node);
      this.#expandedNodes.add(leaf);
      node.populate();
      leaf.populate();
    } else {
      for (const chainNode of chain) {
        this.#userCollapsedNodeIds.add(this.#collapseKey(chainNode));
        this.#expandedNodes.delete(chainNode);
      }
    }
    this.requestUpdate();
  }
  #onSelect(node, selectedByUser) {
    if (!selectedByUser && this.#selectedNode !== null) {
      return;
    }
    if (node instanceof NavigatorFolderTreeNode) {
      this.#selectedNode = node.mergedLeafNode();
    } else {
      this.#selectedNode = node;
    }
  }
  #onDoubleClick(node, middleClick) {
    if (node instanceof NavigatorUISourceCodeTreeNode) {
      this.sourceSelected(node.uiSourceCode(), !middleClick);
    }
  }
  #onContextMenu(node, contextMenu) {
    this.selectNode(node);
    if (node instanceof NavigatorUISourceCodeTreeNode) {
      this.handleFileContextMenu(contextMenu, node);
    } else if (node instanceof NavigatorFolderTreeNode || node instanceof NavigatorGroupTreeNode) {
      this.handleFolderContextMenu(contextMenu, node);
    }
  }
  #onHover(node, hovered) {
    if (node instanceof NavigatorFolderTreeNode || node instanceof NavigatorGroupTreeNode) {
      this.folderHovered(node, hovered);
    }
  }
  #onMouseDown(node) {
    if (!(node instanceof NavigatorUISourceCodeTreeNode)) {
      return;
    }
    if (!this.shouldRenameOnMouseDown(node)) {
      return;
    }
    setTimeout(() => {
      if (this.shouldRenameOnMouseDown(node)) {
        this.rename(node, false);
      }
    }, 300);
  }
  #onCommitRename(node, newTitle) {
    void node.commitRename(newTitle);
  }
  #onCancelRename(node) {
    node.cancelRename();
  }
  #resetWorkspace(workspace) {
    if (this.#subscribed && this.#workspace) {
      this.#workspace.removeEventListener(
        Workspace5.Workspace.Events.UISourceCodeAdded,
        this.#uiSourceCodeAddedCallback,
        this
      );
      this.#workspace.removeEventListener(
        Workspace5.Workspace.Events.UISourceCodeRemoved,
        this.#uiSourceCodeRemovedCallback,
        this
      );
      this.#workspace.removeEventListener(Workspace5.Workspace.Events.ProjectAdded, this.#projectAddedCallback, this);
      this.#workspace.removeEventListener(
        Workspace5.Workspace.Events.ProjectRemoved,
        this.#projectRemovedCallback,
        this
      );
    }
    this.#workspace = workspace;
    if (this.#subscribed) {
      this.#workspace.addEventListener(
        Workspace5.Workspace.Events.UISourceCodeAdded,
        this.#uiSourceCodeAddedCallback,
        this
      );
      this.#workspace.addEventListener(
        Workspace5.Workspace.Events.UISourceCodeRemoved,
        this.#uiSourceCodeRemovedCallback,
        this
      );
      this.#workspace.addEventListener(Workspace5.Workspace.Events.ProjectAdded, this.#projectAddedCallback, this);
      this.#workspace.addEventListener(Workspace5.Workspace.Events.ProjectRemoved, this.#projectRemovedCallback, this);
    }
    this.#workspace.projects().forEach(this.#projectAdded.bind(this));
    this.#computeUniqueFileSystemProjectNames();
  }
  #projectAddedCallback(event) {
    const project = event.data;
    this.#projectAdded(project);
    if (project.type() === Workspace5.Workspace.projectTypes.FileSystem) {
      this.#computeUniqueFileSystemProjectNames();
    }
  }
  #projectRemovedCallback(event) {
    const project = event.data;
    this.removeProject(project);
    if (project.type() === Workspace5.Workspace.projectTypes.FileSystem) {
      this.#computeUniqueFileSystemProjectNames();
    }
  }
  acceptProject(project) {
    if (this.#projectFilter) {
      return this.#projectFilter(project);
    }
    return !project.isServiceProject();
  }
  #frameAttributionAdded(event) {
    const { uiSourceCode } = event.data;
    if (!this.#acceptsUISourceCode(uiSourceCode)) {
      return;
    }
    const addedFrame = event.data.frame;
    this.#addUISourceCodeNode(uiSourceCode, addedFrame);
  }
  #frameAttributionRemoved(event) {
    const { uiSourceCode } = event.data;
    if (!this.#acceptsUISourceCode(uiSourceCode)) {
      return;
    }
    const removedFrame = event.data.frame;
    const node = Array.from(this.#uiSourceCodeNodes.get(uiSourceCode)).find((node2) => node2.frame() === removedFrame);
    if (node) {
      this.#removeUISourceCodeNode(node);
    }
  }
  #acceptsUISourceCode(uiSourceCode) {
    return this.acceptProject(uiSourceCode.project());
  }
  #addUISourceCode(uiSourceCode) {
    if (this.#navigatorJustMyCodeSetting.get() && this.#ignoreListManager.isUserOrSourceMapIgnoreListedUISourceCode(uiSourceCode)) {
      return;
    }
    if (!this.#acceptsUISourceCode(uiSourceCode)) {
      return;
    }
    if (uiSourceCode.isFetchXHR()) {
      return;
    }
    const frames = Bindings4.NetworkProject.NetworkProject.framesForUISourceCode(uiSourceCode);
    if (frames.length) {
      for (const frame of frames) {
        this.#addUISourceCodeNode(uiSourceCode, frame);
      }
    } else {
      this.#addUISourceCodeNode(uiSourceCode, null);
    }
    this.dispatchEventToListeners("ui-source-code-added" /* UI_SOURCE_CODE_ADDED */, uiSourceCode);
  }
  #addUISourceCodeNode(uiSourceCode, frame) {
    const isFromSourceMap = uiSourceCode.contentType().isFromSourceMap();
    let path;
    if (uiSourceCode.project().type() === Workspace5.Workspace.projectTypes.FileSystem) {
      path = Persistence3.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.relativePath(uiSourceCode).slice(0, -1);
    } else {
      path = Common8.ParsedURL.ParsedURL.extractPath(uiSourceCode.url()).split("/").slice(1, -1);
    }
    const project = uiSourceCode.project();
    const target = Bindings4.NetworkProject.NetworkProject.targetForUISourceCode(uiSourceCode);
    const folderNode = this.#folderNode(uiSourceCode, project, target, frame, uiSourceCode.origin(), path, isFromSourceMap);
    const uiSourceCodeNode = new NavigatorUISourceCodeTreeNode(this, uiSourceCode, frame);
    const existingNode = folderNode.child(uiSourceCodeNode.id);
    if (existingNode && existingNode instanceof NavigatorUISourceCodeTreeNode) {
      this.#uiSourceCodeNodes.set(uiSourceCode, existingNode);
    } else {
      folderNode.appendChild(uiSourceCodeNode);
      this.#uiSourceCodeNodes.set(uiSourceCode, uiSourceCodeNode);
      uiSourceCodeNode.updateTitleBubbleUp();
    }
    this.#selectDefaultTreeNode();
  }
  #uiSourceCodeAddedCallback(event) {
    const uiSourceCode = event.data;
    this.#addUISourceCode(uiSourceCode);
  }
  #uiSourceCodeRemovedCallback(event) {
    this.#removeUISourceCodes([event.data]);
  }
  tryAddProject(project) {
    this.#projectAdded(project);
    for (const uiSourceCode of project.uiSourceCodes()) {
      this.#addUISourceCode(uiSourceCode);
    }
  }
  #projectAdded(project) {
    const rootOrDeployed = this.#rootOrDeployedNode();
    const FILE_SYSTEM_TYPES = [
      Workspace5.Workspace.projectTypes.ConnectableFileSystem,
      Workspace5.Workspace.projectTypes.FileSystem
    ];
    if (!this.acceptProject(project) || !FILE_SYSTEM_TYPES.includes(project.type()) || Snippets.ScriptSnippetFileSystem.isSnippetsProject(project) || rootOrDeployed.child(project.id())) {
      return;
    }
    const type = project instanceof Persistence3.AutomaticFileSystemWorkspaceBinding.FileSystem || project instanceof Persistence3.FileSystemWorkspaceBinding.FileSystem && project.fileSystem().automatic ? Types.AutomaticFileSystem : Types.FileSystem;
    rootOrDeployed.appendChild(new NavigatorGroupTreeNode(this, project, project.id(), type, project.displayName()));
    this.#selectDefaultTreeNode();
  }
  #selectDefaultTreeNode() {
    const children = this.rootNode.children();
    if (children.length && !this.#selectedNode) {
      this.selectNode(children[0]);
    }
  }
  #computeUniqueFileSystemProjectNames() {
    const fileSystemProjects = this.#workspace.projectsForType(Workspace5.Workspace.projectTypes.FileSystem);
    if (!fileSystemProjects.length) {
      return;
    }
    const reversedIndex = Common8.Trie.Trie.newArrayTrie();
    const reversedPaths = [];
    for (const project of fileSystemProjects) {
      const fileSystem = project;
      const reversedPathParts = fileSystem.fileSystemPath().split("/").reverse();
      reversedPaths.push(reversedPathParts);
      reversedIndex.add(reversedPathParts);
    }
    const rootOrDeployed = this.#rootOrDeployedNode();
    for (let i = 0; i < fileSystemProjects.length; ++i) {
      const reversedPath = reversedPaths[i];
      const project = fileSystemProjects[i];
      reversedIndex.remove(reversedPath);
      const commonPrefix = reversedIndex.longestPrefix(
        reversedPath,
        false
        /* fullWordOnly */
      );
      reversedIndex.add(reversedPath);
      const prefixPath = reversedPath.slice(0, commonPrefix.length + 1);
      const path = Common8.ParsedURL.ParsedURL.encodedPathToRawPathString(
        prefixPath.reverse().join("/")
      );
      const fileSystemNode = rootOrDeployed.child(project.id());
      if (fileSystemNode) {
        fileSystemNode.setTitle(path);
      }
    }
  }
  removeProject(project) {
    this.#removeUISourceCodes(project.uiSourceCodes());
    if (project.type() !== Workspace5.Workspace.projectTypes.ConnectableFileSystem && project.type() !== Workspace5.Workspace.projectTypes.FileSystem) {
      return;
    }
    const fileSystemNode = this.#rootOrDeployedNode().child(project.id()) ?? this.rootNode.child(project.id());
    fileSystemNode?.parent?.removeChild(fileSystemNode);
  }
  #folderNodeId(project, target, frame, projectOrigin, isFromSourceMap, path) {
    const projectId = project.type() === Workspace5.Workspace.projectTypes.FileSystem ? project.id() : "";
    let targetId = target && !(this.#groupByAuthored && isFromSourceMap) ? target.id() : "";
    let frameId = this.#groupByFrame && frame ? frame.id : "";
    if (this.#groupByAuthored) {
      if (isFromSourceMap) {
        targetId = "Authored";
        frameId = "";
      } else {
        targetId = "Deployed:" + targetId;
      }
    }
    return targetId + ":" + projectId + ":" + frameId + ":" + projectOrigin + ":" + path;
  }
  #folderNode(uiSourceCode, project, target, frame, projectOrigin, path, fromSourceMap) {
    if (Snippets.ScriptSnippetFileSystem.isSnippetsUISourceCode(uiSourceCode)) {
      return this.rootNode;
    }
    if (target && !this.#groupByFolder && !fromSourceMap) {
      return this.#domainNode(uiSourceCode, project, target, frame, projectOrigin);
    }
    const folderPath = Common8.ParsedURL.ParsedURL.join(path, "/");
    const folderId = this.#folderNodeId(project, target, frame, projectOrigin, fromSourceMap, folderPath);
    let folderNode = this.#subfolderNodes.get(folderId);
    if (folderNode) {
      return folderNode;
    }
    if (!path.length) {
      if (target) {
        return this.#domainNode(uiSourceCode, project, target, frame, projectOrigin);
      }
      return this.#rootOrDeployedNode().child(project.id());
    }
    const parentNode = this.#folderNode(uiSourceCode, project, target, frame, projectOrigin, path.slice(0, -1), fromSourceMap);
    let type = Types.NetworkFolder;
    if (project.type() === Workspace5.Workspace.projectTypes.FileSystem) {
      type = Types.FileSystemFolder;
    }
    const name = Common8.ParsedURL.ParsedURL.encodedPathToRawPathString(path[path.length - 1]);
    folderNode = new NavigatorFolderTreeNode(this, project, folderId, type, folderPath, name, projectOrigin);
    this.#subfolderNodes.set(folderId, folderNode);
    parentNode.appendChild(folderNode);
    if (this.#primaryOriginDomainNodes.has(parentNode)) {
      const folderChildren = parentNode.children().filter((child) => child instanceof NavigatorFolderTreeNode);
      if (folderChildren.length === 1) {
        if (this.isNodeExpanded(parentNode) && this.#autoExpandNode(folderNode)) {
          this.#autoExpandedFolders.add(folderNode);
        }
      } else {
        for (const sibling of folderChildren) {
          if (sibling !== folderNode && this.#autoExpandedFolders.has(sibling)) {
            for (const chainNode of this.#mergedChain(sibling)) {
              this.#autoExpandedFolders.delete(chainNode);
              this.#expandedNodes.delete(chainNode);
            }
            this.requestUpdate();
          }
        }
      }
    }
    return folderNode;
  }
  #domainNode(uiSourceCode, project, target, frame, projectOrigin) {
    const isAuthored = uiSourceCode.contentType().isFromSourceMap();
    const frameNode = this.#frameNode(project, target, frame, isAuthored);
    if (!this.#groupByDomain) {
      return frameNode;
    }
    let domainNode = frameNode.child(projectOrigin);
    if (domainNode) {
      return domainNode;
    }
    domainNode = new NavigatorGroupTreeNode(
      this,
      project,
      projectOrigin,
      Types.Domain,
      this.#computeProjectDisplayName(target, projectOrigin)
    );
    const isMainFramePrimaryOrigin = Boolean(frame && !frame.parentFrame() && projectOrigin === Common8.ParsedURL.ParsedURL.extractOrigin(frame.url));
    if (frame && projectOrigin === Common8.ParsedURL.ParsedURL.extractOrigin(frame.url)) {
      domainNode.boostOrder = true;
    }
    if (isMainFramePrimaryOrigin) {
      this.#primaryOriginDomainNodes.add(domainNode);
    }
    frameNode.appendChild(domainNode);
    if (isAuthored && this.#groupByAuthored || isMainFramePrimaryOrigin) {
      this.#autoExpandNode(domainNode);
    }
    return domainNode;
  }
  #frameNode(project, target, frame, isAuthored) {
    if (!this.#groupByFrame || !frame || this.#groupByAuthored && isAuthored) {
      return this.#targetNode(project, target, isAuthored);
    }
    let frameNode = this.#frameNodes.get(frame);
    if (frameNode) {
      return frameNode;
    }
    frameNode = new NavigatorGroupTreeNode(
      this,
      project,
      target.id() + ":" + frame.id,
      Types.Frame,
      frame.displayName(),
      void 0,
      frame
    );
    this.#frameNodes.set(frame, frameNode);
    const parentFrame = frame.parentFrame();
    if (!parentFrame) {
      frameNode.boostOrder = true;
    }
    this.#frameNode(project, parentFrame ? parentFrame.resourceTreeModel().target() : target, parentFrame, isAuthored).appendChild(frameNode);
    if (!parentFrame) {
      this.#autoExpandNode(frameNode);
    }
    return frameNode;
  }
  #targetNode(project, target, isAuthored) {
    if (this.#groupByAuthored && isAuthored) {
      if (!this.#authoredNode) {
        this.#authoredNode = new NavigatorGroupTreeNode(
          this,
          null,
          "group:Authored",
          Types.Authored,
          i18nString5(UIStrings6.authored),
          i18nString5(UIStrings6.authoredTooltip)
        );
        this.rootNode.appendChild(this.#authoredNode);
        this.#autoExpandNode(this.#authoredNode);
      }
      return this.#authoredNode;
    }
    const rootOrDeployed = this.#rootOrDeployedNode();
    if (target === this.#targetManager.scopeTarget()) {
      return rootOrDeployed;
    }
    let targetNode = rootOrDeployed.child("target:" + target.id());
    if (!targetNode) {
      targetNode = new NavigatorGroupTreeNode(
        this,
        project,
        "target:" + target.id(),
        target.type() === SDK5.Target.Type.FRAME ? Types.Frame : Types.Worker,
        target.name()
      );
      rootOrDeployed.appendChild(targetNode);
    }
    return targetNode;
  }
  #rootOrDeployedNode() {
    if (this.#groupByAuthored) {
      if (!this.#deployedNode) {
        this.#deployedNode = new NavigatorGroupTreeNode(
          this,
          null,
          "group:Deployed",
          Types.Deployed,
          i18nString5(UIStrings6.deployed),
          i18nString5(UIStrings6.deployedTooltip)
        );
        this.rootNode.appendChild(this.#deployedNode);
      }
      return this.#deployedNode;
    }
    return this.rootNode;
  }
  #computeProjectDisplayName(target, projectOrigin) {
    const runtimeModel = target.model(SDK5.RuntimeModel.RuntimeModel);
    const executionContexts = runtimeModel ? runtimeModel.executionContexts() : [];
    let matchingContextName = null;
    for (const context of executionContexts) {
      if (!context.origin || !projectOrigin.startsWith(context.origin)) {
        continue;
      }
      if (context.isDefault) {
        matchingContextName = null;
        break;
      }
      if (!context.name) {
        continue;
      }
      matchingContextName = context.name;
    }
    if (matchingContextName) {
      return matchingContextName;
    }
    if (!projectOrigin) {
      return i18nString5(UIStrings6.noDomain);
    }
    const parsedURL = new Common8.ParsedURL.ParsedURL(projectOrigin);
    const prettyURL = parsedURL.isValid ? parsedURL.host + (parsedURL.port ? ":" + parsedURL.port : "") : "";
    return prettyURL || projectOrigin;
  }
  revealUISourceCode(uiSourceCode, select) {
    const nodes = this.#uiSourceCodeNodes.get(uiSourceCode);
    if (nodes.size === 0) {
      return null;
    }
    const node = nodes.values().next().value;
    if (!node) {
      return null;
    }
    if (this.#selectedNode) {
      if (this.isRenaming()) {
        return null;
      }
      this.#selectedNode = null;
    }
    node.reveal(select);
    return node;
  }
  sourceSelected(uiSourceCode, focusSource) {
    this.dispatchEventToListeners("source-selected" /* SOURCE_SELECTED */, { uiSourceCode, focusSource });
    void Common8.Revealer.reveal(uiSourceCode, !focusSource);
  }
  #isUISourceCodeOrAnyAncestorSelected(node) {
    let currentNode = node;
    while (currentNode) {
      if (currentNode === this.#selectedNode) {
        return true;
      }
      currentNode = currentNode.parent;
      if (!(currentNode instanceof NavigatorGroupTreeNode || currentNode instanceof NavigatorFolderTreeNode)) {
        break;
      }
    }
    return false;
  }
  #removeUISourceCodes(uiSourceCodes) {
    const nodesWithSelectionOnPath = [];
    for (const uiSourceCode of uiSourceCodes) {
      const nodes = this.#uiSourceCodeNodes.get(uiSourceCode);
      for (const node of nodes) {
        if (this.#isUISourceCodeOrAnyAncestorSelected(node)) {
          nodesWithSelectionOnPath.push(node);
        } else {
          this.removeUISourceCodeNode(node);
        }
      }
    }
    nodesWithSelectionOnPath.forEach(this.removeUISourceCodeNode.bind(this));
  }
  removeUISourceCodeNode(node) {
    this.#removeUISourceCodeNode(node);
  }
  #removeUISourceCodeNode(node) {
    const uiSourceCode = node.uiSourceCode();
    this.#uiSourceCodeNodes.delete(uiSourceCode, node);
    const project = uiSourceCode.project();
    const target = Bindings4.NetworkProject.NetworkProject.targetForUISourceCode(uiSourceCode);
    let frame = node.frame();
    let parentNode = node.parent;
    if (!parentNode) {
      return;
    }
    parentNode.removeChild(node);
    let currentNode = parentNode;
    while (currentNode) {
      parentNode = currentNode.parent;
      if (!parentNode) {
        break;
      }
      if ((parentNode === this.rootNode || parentNode === this.#deployedNode) && project.type() === Workspace5.Workspace.projectTypes.FileSystem) {
        break;
      }
      if (!(currentNode instanceof NavigatorGroupTreeNode || currentNode instanceof NavigatorFolderTreeNode)) {
        break;
      }
      if (!currentNode.isEmpty()) {
        currentNode.updateTitleBubbleUp();
        break;
      }
      if (currentNode.type === Types.Frame) {
        this.#discardFrame(
          frame,
          Boolean(this.#groupByAuthored) && uiSourceCode.contentType().isFromSourceMap()
        );
        frame = frame.parentFrame();
      } else {
        const folderId = this.#folderNodeId(
          project,
          target,
          frame,
          uiSourceCode.origin(),
          uiSourceCode.contentType().isFromSourceMap(),
          currentNode instanceof NavigatorFolderTreeNode && currentNode.folderPath || Platform5.DevToolsPath.EmptyEncodedPathString
        );
        this.#subfolderNodes.delete(folderId);
        parentNode.removeChild(currentNode);
      }
      if (currentNode === this.#authoredNode) {
        this.#authoredNode = void 0;
      } else if (currentNode === this.#deployedNode) {
        this.#deployedNode = void 0;
      }
      currentNode = parentNode;
    }
  }
  reset(tearDownOnly) {
    for (const node of this.#uiSourceCodeNodes.valuesArray()) {
      node.dispose();
    }
    this.#selectedNode = null;
    this.#renamingNode = null;
    this.#expandedNodes = /* @__PURE__ */ new WeakSet();
    this.#primaryOriginDomainNodes = /* @__PURE__ */ new WeakSet();
    this.#autoExpandedFolders = /* @__PURE__ */ new WeakSet();
    this.#uiSourceCodeNodes.clear();
    this.#subfolderNodes.clear();
    this.#frameNodes.clear();
    this.rootNode.reset();
    this.#authoredNode = void 0;
    this.#deployedNode = void 0;
    if (!tearDownOnly) {
      this.#resetWorkspace(this.#workspace);
    }
    this.requestUpdate();
  }
  async #renameShortcut() {
    if (this.isRenaming() || !(this.#selectedNode instanceof NavigatorUISourceCodeTreeNode) || !this.#selectedNode.uiSourceCode().canRename()) {
      return false;
    }
    this.rename(this.#selectedNode, false);
    return true;
  }
  #handleContextMenuCreate(project, path, uiSourceCode) {
    if (uiSourceCode) {
      const relativePath = Persistence3.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.relativePath(uiSourceCode);
      relativePath.pop();
      path = Common8.ParsedURL.ParsedURL.join(relativePath, "/");
    }
    void this.create(project, path, uiSourceCode);
  }
  #handleContextMenuRename(node) {
    this.rename(node, false);
  }
  async #handleContextMenuExclude(project, path) {
    const shouldExclude = await UI7.UIUtils.ConfirmDialog.show(
      i18nString5(UIStrings6.folderWillNotBeShown),
      i18nString5(UIStrings6.excludeThisFolder),
      void 0,
      { jslogContext: "exclude-folder-confirmation" }
    );
    if (shouldExclude) {
      UI7.UIUtils.startBatchUpdate();
      project.excludeFolder(
        Persistence3.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.completeURL(project, path)
      );
      UI7.UIUtils.endBatchUpdate();
    }
  }
  async #handleContextMenuDelete(uiSourceCode) {
    const shouldDelete = await UI7.UIUtils.ConfirmDialog.show(
      i18nString5(UIStrings6.actionCannotBeUndone),
      i18nString5(UIStrings6.deleteThisFile),
      void 0,
      { jslogContext: "delete-file-confirmation" }
    );
    if (shouldDelete) {
      uiSourceCode.project().deleteFile(uiSourceCode);
    }
  }
  shouldRenameOnMouseDown(node) {
    if (!node.uiSourceCode().canRename()) {
      return false;
    }
    return this.#selectedNode === node && this.contentElement.hasFocus() && !this.isRenaming();
  }
  startRenamingNode(node) {
    this.#renamingNode = node;
  }
  stopRenamingNode(node) {
    if (this.#renamingNode === node) {
      this.#renamingNode = null;
    }
  }
  isRenaming() {
    return this.#renamingNode !== null;
  }
  handleFileContextMenu(contextMenu, node) {
    const uiSourceCode = node.uiSourceCode();
    if (Snippets.ScriptSnippetFileSystem.isSnippetsUISourceCode(uiSourceCode)) {
      contextMenu.headerSection().appendItem(
        i18nString5(UIStrings6.run),
        () => Snippets.ScriptSnippetFileSystem.evaluateScriptSnippet(uiSourceCode),
        { jslogContext: "run" }
      );
      contextMenu.editSection().appendItem(
        i18nString5(UIStrings6.rename),
        () => this.rename(node, false),
        { jslogContext: "rename" }
      );
      contextMenu.editSection().appendItem(
        i18nString5(UIStrings6.remove),
        () => uiSourceCode.project().deleteFile(uiSourceCode),
        { jslogContext: "remove" }
      );
      contextMenu.saveSection().appendItem(
        i18nString5(UIStrings6.saveAs),
        this.#handleSaveAs.bind(this, uiSourceCode),
        { jslogContext: "save-as" }
      );
      void contextMenu.show();
      return;
    }
    contextMenu.appendApplicableItems(uiSourceCode);
    const project = uiSourceCode.project();
    if (project.type() === Workspace5.Workspace.projectTypes.FileSystem) {
      contextMenu.editSection().appendItem(
        i18nString5(UIStrings6.rename),
        this.#handleContextMenuRename.bind(this, node),
        { jslogContext: "rename" }
      );
      contextMenu.editSection().appendItem(
        i18nString5(UIStrings6.makeACopy),
        this.#handleContextMenuCreate.bind(this, project, Platform5.DevToolsPath.EmptyEncodedPathString, uiSourceCode),
        { jslogContext: "make-a-copy" }
      );
      contextMenu.editSection().appendItem(
        i18nString5(UIStrings6.delete),
        this.#handleContextMenuDelete.bind(this, uiSourceCode),
        { jslogContext: "delete" }
      );
    }
    void contextMenu.show();
  }
  async #handleSaveAs(uiSourceCode) {
    uiSourceCode.commitWorkingCopy();
    const contentData = await uiSourceCode.requestContentData();
    if (TextUtils4.ContentData.ContentData.isError(contentData)) {
      console.error(`Failed to retrieve content for ${uiSourceCode.url()}: ${contentData}`);
      Common8.Console.Console.instance().error(
        i18nString5(UIStrings6.saveAsFailed),
        /* show=*/
        false
      );
      return;
    }
    await Workspace5.FileManager.FileManager.instance().save(
      this.#addJSExtension(uiSourceCode.url()),
      contentData,
      /* forceSaveAs=*/
      true
    );
    Workspace5.FileManager.FileManager.instance().close(uiSourceCode.url());
  }
  #addJSExtension(url) {
    return Common8.ParsedURL.ParsedURL.concatenate(url, ".js");
  }
  async #handleDeleteFolder(node) {
    const shouldRemove = await UI7.UIUtils.ConfirmDialog.show(
      i18nString5(UIStrings6.actionCannotBeUndone),
      i18nString5(UIStrings6.deleteFolder),
      void 0,
      { jslogContext: "delete-folder-confirmation" }
    );
    if (shouldRemove) {
      Host3.userMetrics.actionTaken(Host3.UserMetrics.Action.OverrideTabDeleteFolderContextMenu);
      const topNode = this.#findTopNonMergedNode(node);
      await this.#removeUISourceCodeFromProject(topNode);
      await this.#deleteDirectoryRecursively(topNode);
    }
  }
  async #removeUISourceCodeFromProject(node) {
    node.children().slice(0).forEach(async (child) => {
      await this.#removeUISourceCodeFromProject(child);
    });
    if (node instanceof NavigatorUISourceCodeTreeNode) {
      node.uiSourceCode().project().removeUISourceCode(node.uiSourceCode().url());
    }
  }
  async #deleteDirectoryRecursively(node) {
    if (!(node instanceof NavigatorFolderTreeNode)) {
      return;
    }
    await this.#networkPersistenceManager.project()?.deleteDirectoryRecursively(node.folderPath);
  }
  #findTopNonMergedNode(node) {
    if (!node.isMerged) {
      return node;
    }
    if (!(node.parent instanceof NavigatorFolderTreeNode)) {
      return node;
    }
    return this.#findTopNonMergedNode(node.parent);
  }
  folderHovered(node, hovered) {
    if (node instanceof NavigatorGroupTreeNode && node.frame) {
      if (hovered) {
        const overlayModel = node.frame.resourceTreeModel().target().model(SDK5.OverlayModel.OverlayModel);
        if (overlayModel) {
          overlayModel.highlightFrame(node.frame.id);
        }
      } else {
        SDK5.OverlayModel.OverlayModel.hideDOMNodeHighlight(this.#targetManager);
      }
    }
  }
  handleFolderContextMenu(contextMenu, node) {
    const activeNode = node instanceof NavigatorFolderTreeNode ? node.mergedLeafNode() : node;
    const path = activeNode instanceof NavigatorFolderTreeNode ? activeNode.folderPath : Platform5.DevToolsPath.EmptyEncodedPathString;
    const project = activeNode.project || null;
    if (project?.type() !== Workspace5.Workspace.projectTypes.ConnectableFileSystem) {
      _NavigatorView.appendSearchItem(contextMenu, path);
    }
    if (!project) {
      return;
    }
    if (project.type() === Workspace5.Workspace.projectTypes.FileSystem) {
      const folderPath = Common8.ParsedURL.ParsedURL.urlToRawPathString(
        Persistence3.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.completeURL(project, path),
        Host3.Platform.isWin()
      );
      contextMenu.revealSection().appendItem(
        i18nString5(UIStrings6.openFolder),
        () => Host3.InspectorFrontendHost.InspectorFrontendHostInstance.showItemInFolder(folderPath),
        { jslogContext: "open-folder" }
      );
      if (project.canCreateFile()) {
        contextMenu.defaultSection().appendItem(i18nString5(UIStrings6.newFile), () => {
          this.#handleContextMenuCreate(project, path, void 0);
        }, { jslogContext: "new-file" });
      }
    } else if (activeNode instanceof NavigatorFolderTreeNode && activeNode.origin && activeNode.folderPath) {
      const url = Common8.ParsedURL.ParsedURL.concatenate(activeNode.origin, "/", activeNode.folderPath);
      const options = {
        isContentScript: activeNode.recursiveProperties.exclusivelyContentScripts || false,
        isKnownThirdParty: activeNode.recursiveProperties.exclusivelyThirdParty || false,
        isCurrentlyIgnoreListed: activeNode.recursiveProperties.exclusivelyIgnored || false
      };
      for (const { text, callback, jslogContext } of this.#ignoreListManager.getIgnoreListFolderContextMenuItems(
        url,
        options
      )) {
        contextMenu.defaultSection().appendItem(text, callback, { jslogContext });
      }
    }
    if (project.canExcludeFolder(path)) {
      contextMenu.defaultSection().appendItem(
        i18nString5(UIStrings6.excludeFolder),
        this.#handleContextMenuExclude.bind(this, project, path),
        { jslogContext: "exclude-folder" }
      );
    }
    if (project.type() === Workspace5.Workspace.projectTypes.ConnectableFileSystem) {
      const automaticFileSystemManager = Persistence3.AutomaticFileSystemManager.AutomaticFileSystemManager.instance();
      const { automaticFileSystem } = automaticFileSystemManager;
      if (automaticFileSystem?.state === "disconnected") {
        contextMenu.defaultSection().appendItem(i18nString5(UIStrings6.connectFolderToWorkspace), async () => {
          await automaticFileSystemManager.connectAutomaticFileSystem(
            /* addIfMissing= */
            true
          );
        }, { jslogContext: "automatic-workspace-folders.connect" });
      }
    }
    if (project.type() === Workspace5.Workspace.projectTypes.FileSystem) {
      if (Persistence3.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.fileSystemType(project) !== Persistence3.PlatformFileSystem.PlatformFileSystemType.OVERRIDES) {
        if (activeNode instanceof NavigatorGroupTreeNode) {
          contextMenu.defaultSection().appendItem(i18nString5(UIStrings6.removeFolderFromWorkspace), async () => {
            const header = i18nString5(UIStrings6.areYouSureYouWantToRemoveThis, { PH1: activeNode.title });
            const shouldRemove = await UI7.UIUtils.ConfirmDialog.show(i18nString5(UIStrings6.workspaceStopSyncing), header, void 0, {
              okButtonLabel: i18nString5(UIStrings6.remove),
              jslogContext: "remove-folder-from-workspace-confirmation"
            });
            if (shouldRemove) {
              project.remove();
            }
          }, { jslogContext: "remove-folder-from-workspace" });
        }
      } else if (!(activeNode instanceof NavigatorGroupTreeNode)) {
        contextMenu.defaultSection().appendItem(
          i18nString5(UIStrings6.delete),
          this.#handleDeleteFolder.bind(this, activeNode),
          { jslogContext: "delete" }
        );
      }
    }
    void contextMenu.show();
  }
  rename(node, creatingNewUISourceCode) {
    const uiSourceCode = node.uiSourceCode();
    node.rename(callback.bind(this));
    function callback(committed) {
      if (!creatingNewUISourceCode) {
        return;
      }
      if (!committed) {
        uiSourceCode.remove();
      } else if (this.contentElement.hasFocus()) {
        this.sourceSelected(uiSourceCode, true);
      }
    }
  }
  async create(project, path, uiSourceCodeToCopy) {
    let content = "";
    if (uiSourceCodeToCopy) {
      const contentDataOrError = await uiSourceCodeToCopy.requestContentData();
      content = TextUtils4.ContentData.ContentData.textOr(contentDataOrError, "");
    }
    const uiSourceCode = await project.createFile(path, null, content);
    if (!uiSourceCode) {
      return;
    }
    this.sourceSelected(uiSourceCode, false);
    const node = this.revealUISourceCode(uiSourceCode, true);
    if (node) {
      await this.updateComplete;
      this.rename(node, true);
    }
  }
  #groupingChanged() {
    this.reset(true);
    this.#initGrouping();
    this.#resetWorkspace(this.#workspace);
    this.#workspace.uiSourceCodes().forEach(this.#addUISourceCode.bind(this));
  }
  #ignoreListChanged() {
    if (this.#navigatorJustMyCodeSetting.get()) {
      this.#groupingChanged();
    } else {
      this.rootNode.updateTitleRecursive();
    }
  }
  #initGrouping() {
    this.#groupByFrame = true;
    this.#groupByDomain = this.#navigatorGroupByFolderSetting.get();
    this.#groupByFolder = this.#groupByDomain;
    if (this.#navigatorGroupByAuthoredSetting) {
      this.#groupByAuthored = this.#navigatorGroupByAuthoredSetting.get();
    } else {
      this.#groupByAuthored = false;
    }
    this.#prevJustMyCode = this.#navigatorJustMyCodeSetting.get();
  }
  resetForTest(groupBy) {
    if (groupBy) {
      if (typeof groupBy.frame === "boolean") {
        this.#groupByFrame = groupBy.frame;
      }
      if (typeof groupBy.domain === "boolean") {
        this.#groupByDomain = groupBy.domain;
      }
      if (typeof groupBy.folder === "boolean") {
        this.#groupByFolder = groupBy.folder;
      }
    }
    this.reset();
    this.#workspace.uiSourceCodes().forEach(this.#addUISourceCode.bind(this));
  }
  #discardFrame(frame, isAuthored) {
    if (isAuthored) {
      return;
    }
    const node = this.#frameNodes.get(frame);
    if (!node) {
      return;
    }
    if (node.parent) {
      node.parent.removeChild(node);
    }
    this.#frameNodes.delete(frame);
    for (const child of frame.childFrames) {
      this.#discardFrame(child, isAuthored);
    }
  }
  targetAdded(_target) {
  }
  targetRemoved(target) {
    const rootOrDeployed = this.#rootOrDeployedNode();
    const targetNode = rootOrDeployed.child("target:" + target.id());
    if (targetNode) {
      rootOrDeployed.removeChild(targetNode);
    }
  }
  #targetNameChanged(event) {
    const target = event.data;
    const targetNode = this.#rootOrDeployedNode().child("target:" + target.id());
    if (targetNode) {
      targetNode.setTitle(target.name());
    }
  }
};
var NavigatorTreeNode = class {
  id;
  navigatorView;
  type;
  boostOrder = false;
  hasMappedFiles = false;
  #populated = false;
  isMerged = false;
  mergedTitle() {
    return this.title;
  }
  effectiveChildren() {
    return this.#children.filter((node) => !node.isMerged);
  }
  parent;
  title;
  tooltip;
  recursiveProperties;
  #children = [];
  #childById = /* @__PURE__ */ new Map();
  #disposed = false;
  constructor(navigatorView, id, type, tooltip) {
    this.id = id;
    this.navigatorView = navigatorView;
    this.type = type;
    this.tooltip = tooltip;
    this.recursiveProperties = {
      exclusivelySourceMapped: null,
      exclusivelyIgnored: null,
      exclusivelyContentScripts: null,
      exclusivelyThirdParty: null
    };
  }
  isDisposed() {
    return this.#disposed;
  }
  dispose() {
    this.#disposed = true;
  }
  computedTooltip() {
    if (this.tooltip) {
      return this.tooltip;
    }
    const paths = [];
    let currentNode = this;
    while (currentNode && !currentNode.isRoot() && currentNode.type === this.type) {
      paths.push(currentNode.title);
      currentNode = currentNode.parent;
    }
    paths.reverse();
    let tooltip = paths.join("/");
    if (Boolean(this.recursiveProperties.exclusivelyIgnored)) {
      tooltip = i18nString5(UIStrings6.sIgnoreListed, { PH1: tooltip });
    }
    return tooltip;
  }
  updateTitle() {
  }
  updateTitleRecursive() {
    for (const child of this.children()) {
      child.updateTitleRecursive();
    }
    this.updateTitle();
  }
  updateTitleBubbleUp() {
    this.updateTitle();
    if (this.parent) {
      this.parent.updateTitleBubbleUp();
    }
  }
  isRoot() {
    return false;
  }
  hasChildren() {
    return true;
  }
  onattach() {
  }
  setTitle(_title) {
    throw new Error("Not implemented");
  }
  populate() {
    if (this.isPopulated()) {
      return;
    }
    if (this.parent) {
      this.parent.populate();
    }
    this.#populated = true;
    this.wasPopulated();
  }
  wasPopulated() {
    this.navigatorView.requestUpdate();
  }
  didAddChild(_node) {
    this.navigatorView.requestUpdate();
  }
  willRemoveChild(_node) {
  }
  isPopulated() {
    return this.#populated;
  }
  isEmpty() {
    return !this.#children.length;
  }
  children() {
    return this.#children;
  }
  child(id) {
    return this.#childById.get(id) ?? null;
  }
  appendChild(node) {
    Platform5.ArrayUtilities.insertWithComparator(this.#children, node, NavigatorView.compareNodes);
    this.#childById.set(node.id, node);
    node.parent = this;
    this.didAddChild(node);
  }
  resortChild(node) {
    const idx = this.#children.indexOf(node);
    if (idx < 0) {
      return;
    }
    this.#children.splice(idx, 1);
    Platform5.ArrayUtilities.insertWithComparator(this.#children, node, NavigatorView.compareNodes);
    this.navigatorView.requestUpdate();
  }
  removeChild(node) {
    const isSelected = this.navigatorView.isNodeSelectedOrDescendant(node);
    const idx = this.#children.findIndex((n) => n.id === node.id);
    const nextNode = isSelected && idx >= 0 ? this.#children[idx + 1] ?? this.#children[idx - 1] ?? (this !== this.navigatorView.rootNode ? this : null) : null;
    if (nextNode) {
      this.navigatorView.selectNode(nextNode);
    } else {
      this.navigatorView.deselectIfDescendant(node);
    }
    this.willRemoveChild(node);
    if (idx >= 0) {
      this.#children.splice(idx, 1);
    }
    this.#childById.delete(node.id);
    node.parent = null;
    node.dispose();
    this.navigatorView.requestUpdate();
  }
  reset() {
    this.#children = [];
    this.#childById.clear();
  }
  updateId(newId) {
    if (this.parent) {
      this.parent.#childById.delete(this.id);
      this.parent.#childById.set(newId, this);
    }
    this.id = newId;
  }
};
var NavigatorRootTreeNode = class extends NavigatorTreeNode {
  constructor(navigatorView) {
    super(navigatorView, "", Types.Root);
  }
  isRoot() {
    return true;
  }
};
var NavigatorUISourceCodeTreeNode = class extends NavigatorTreeNode {
  #uiSourceCode;
  isEditing = false;
  #eventListeners;
  #frame;
  #renameCallback;
  constructor(navigatorView, uiSourceCode, frame) {
    super(navigatorView, "UISourceCode:" + uiSourceCode.canonicalScriptId(), Types.File);
    this.#uiSourceCode = uiSourceCode;
    this.#frame = frame;
    this.recursiveProperties.exclusivelySourceMapped = uiSourceCode.contentType().isFromSourceMap();
    if (uiSourceCode.contentType().isScript()) {
      this.recursiveProperties.exclusivelyThirdParty = uiSourceCode.isKnownThirdParty();
      this.recursiveProperties.exclusivelyContentScripts = uiSourceCode.project().type() === Workspace5.Workspace.projectTypes.ContentScripts;
    }
    window.dispatchEvent(new CustomEvent(
      "source-tree-file-added",
      { bubbles: true, cancelable: true, detail: this.#uiSourceCode.fullDisplayName() }
    ));
    this.updateTitle();
    const updateTitleBound = this.updateTitle.bind(this, void 0);
    this.#eventListeners = [
      this.#uiSourceCode.addEventListener(Workspace5.UISourceCode.Events.TitleChanged, updateTitleBound),
      this.#uiSourceCode.addEventListener(Workspace5.UISourceCode.Events.WorkingCopyChanged, updateTitleBound),
      this.#uiSourceCode.addEventListener(Workspace5.UISourceCode.Events.WorkingCopyCommitted, updateTitleBound)
    ];
  }
  frame() {
    return this.#frame;
  }
  uiSourceCode() {
    return this.#uiSourceCode;
  }
  updateTitle(ignoreIsDirty) {
    const isIgnoreListed = this.navigatorView.ignoreListManager.isUserOrSourceMapIgnoreListedUISourceCode(this.#uiSourceCode);
    this.recursiveProperties.exclusivelyIgnored = this.#uiSourceCode.contentType().isScript() || isIgnoreListed ? isIgnoreListed : null;
    let titleText = this.#uiSourceCode.displayName();
    if (!ignoreIsDirty && !this.isEditing && this.#uiSourceCode.isDirty()) {
      titleText = "*" + titleText;
    }
    this.title = titleText;
    let tooltip = this.#uiSourceCode.url();
    if (this.#uiSourceCode.contentType().isFromSourceMap()) {
      tooltip = i18nString5(UIStrings6.sFromSourceMap, { PH1: this.#uiSourceCode.displayName() });
    }
    if (isIgnoreListed) {
      tooltip = i18nString5(UIStrings6.sIgnoreListed, { PH1: tooltip });
    }
    this.tooltip = tooltip;
    this.updateId("UISourceCode:" + this.#uiSourceCode.canonicalScriptId());
    this.navigatorView.requestUpdate();
  }
  hasChildren() {
    return false;
  }
  dispose() {
    super.dispose();
    Common8.EventTarget.removeEventListeners(this.#eventListeners);
    if (this.isEditing) {
      this.isEditing = false;
      this.navigatorView.stopRenamingNode(this);
    }
    const callback = this.#renameCallback;
    this.#renameCallback = void 0;
    if (callback) {
      callback(false);
    }
  }
  reveal(select) {
    let parent = this.parent;
    while (parent && parent !== this.navigatorView.rootNode) {
      parent.populate();
      this.navigatorView.expandNode(parent);
      parent = parent.parent;
    }
    if (select) {
      this.navigatorView.selectNode(this);
    }
  }
  rename(callback) {
    if (this.isDisposed() || this.isEditing) {
      return;
    }
    this.#renameCallback = callback;
    this.navigatorView.startRenamingNode(this);
    this.isEditing = true;
    this.updateTitle(true);
  }
  async commitRename(newTitle) {
    if (this.isDisposed()) {
      return;
    }
    const oldTitle = this.title;
    if (newTitle !== oldTitle) {
      this.isEditing = false;
      this.title = newTitle;
      this.navigatorView.stopRenamingNode(this);
      this.navigatorView.requestUpdate();
      const success = await this.#uiSourceCode.rename(newTitle);
      if (this.isDisposed()) {
        return;
      }
      if (!success) {
        this.updateTitle();
        this.rename(this.#renameCallback);
        return;
      }
      this.parent?.resortChild(this);
    }
    this.#afterEditing(true);
  }
  cancelRename() {
    if (this.isDisposed()) {
      return;
    }
    this.#afterEditing(false);
  }
  #afterEditing(committed) {
    this.isEditing = false;
    this.navigatorView.stopRenamingNode(this);
    this.updateTitle();
    this.navigatorView.selectNode(this);
    this.navigatorView.requestUpdate();
    void this.navigatorView.updateComplete.then(() => {
      this.navigatorView.focus();
    });
    if (this.#renameCallback) {
      const cb = this.#renameCallback;
      this.#renameCallback = void 0;
      cb(committed);
    }
  }
};
var NavigatorFolderTreeNode = class _NavigatorFolderTreeNode extends NavigatorTreeNode {
  project;
  folderPath;
  origin;
  title;
  constructor(navigatorView, project, id, type, folderPath, title, origin) {
    super(navigatorView, id, type);
    this.project = project;
    this.folderPath = folderPath;
    this.title = title;
    this.origin = origin;
  }
  computedTooltip() {
    if (this.isMerged) {
      return super.computedTooltip();
    }
    const leafNode = this.mergedLeafNode();
    if (leafNode !== this) {
      return leafNode.computedTooltip();
    }
    return super.computedTooltip();
  }
  #computeHasMappedFiles() {
    if (!this.project || this.project.type() !== Workspace5.Workspace.projectTypes.FileSystem) {
      return false;
    }
    const absoluteFileSystemPath = Common8.ParsedURL.ParsedURL.concatenate(
      Persistence3.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.fileSystemPath(
        this.project.id()
      ),
      "/",
      this.folderPath
    );
    const isOverrides = Persistence3.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.fileSystemType(this.project) === "overrides";
    return isOverrides ? this.navigatorView.settings.resolve(Persistence3.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor).get() : this.navigatorView.persistence.filePathHasBindings(absoluteFileSystemPath);
  }
  updateTitle() {
    let propName;
    for (propName in this.recursiveProperties) {
      let propValue = null;
      for (const child of this.children()) {
        if (child.recursiveProperties[propName] === false) {
          propValue = false;
          break;
        } else if (child.recursiveProperties[propName]) {
          propValue = true;
        }
      }
      this.recursiveProperties[propName] = propValue;
    }
    this.hasMappedFiles = this.#computeHasMappedFiles();
    this.navigatorView.requestUpdate();
  }
  didAddChild(node) {
    const children = this.children();
    if (children.length === 1 && this.shouldMerge(node)) {
      node.isMerged = true;
      if (this.navigatorView.isNodeExpanded(this)) {
        node.populate();
        this.navigatorView.setNodeExpanded(node);
      }
    } else if (children.length === 2) {
      const oldNode = children[0] !== node ? children[0] : children[1];
      if (oldNode) {
        oldNode.isMerged = false;
        if (this.navigatorView.isNodeExpanded(this) || this.navigatorView.isNodeExpanded(oldNode)) {
          this.populate();
          oldNode.populate();
          this.navigatorView.setNodeExpanded(this);
          this.navigatorView.setNodeExpanded(oldNode);
        }
      }
    }
    super.didAddChild(node);
  }
  shouldMerge(node) {
    return this.type !== Types.Domain && node instanceof _NavigatorFolderTreeNode;
  }
  mergedTitle() {
    const children = this.children();
    if (children.length === 1 && children[0].isMerged) {
      return this.title + "/" + children[0].mergedTitle();
    }
    return this.title;
  }
  mergedLeafNode() {
    const children = this.children();
    if (children.length === 1 && children[0].isMerged) {
      return children[0].mergedLeafNode();
    }
    return this;
  }
  effectiveChildren() {
    const leaf = this.mergedLeafNode();
    if (!leaf.isPopulated()) {
      return [];
    }
    return leaf.children().filter((node) => !node.isMerged);
  }
};
var NavigatorGroupTreeNode = class extends NavigatorTreeNode {
  project;
  title;
  frame;
  constructor(navigatorView, project, id, type, title, tooltip, frame) {
    super(navigatorView, id, type, tooltip);
    this.project = project;
    this.title = title;
    this.frame = frame;
    this.populate();
  }
  #computeHasMappedFiles() {
    if (!this.project || this.project.type() !== Workspace5.Workspace.projectTypes.FileSystem) {
      return false;
    }
    const fileSystemPath = Persistence3.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.fileSystemPath(
      this.project.id()
    );
    const isOverrides = Persistence3.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.fileSystemType(this.project) === "overrides";
    return isOverrides ? this.navigatorView.settings.resolve(Persistence3.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor).get() : this.navigatorView.persistence.filePathHasBindings(fileSystemPath);
  }
  updateTitle() {
    const wasActive = this.hasMappedFiles;
    this.hasMappedFiles = this.#computeHasMappedFiles();
    const isActive = this.hasMappedFiles;
    if (this.project?.type() === Workspace5.Workspace.projectTypes.FileSystem && wasActive !== isActive) {
      if (isActive) {
        this.navigatorView.expandNode(this);
      } else {
        this.navigatorView.collapseNode(this);
      }
    }
    this.navigatorView.requestUpdate();
  }
  setTitle(title) {
    this.title = title;
    this.navigatorView.requestUpdate();
  }
};

// ../../front_end/panels/sources/SourcesNavigator.ts
var { html: html7, render: render6, Directives: { ref: ref2 } } = Lit3;
var { urlString } = Platform6.DevToolsPath;
var { bindToAction, bindToSetting } = UI8.UIUtils;
var { widget: widget3 } = UI8.Widget;
var UIStrings7 = {
  /**
   * @description Text to show if no workspaces are set up. Learn more at https://goo.gle/devtools-workspace.
   */
  noWorkspace: "No workspaces set up",
  /**
   * @description Text to explain the workspace feature in the Sources panel. Learn more at https://goo.gle/devtools-workspace.
   */
  explainWorkspace: "Set up workspaces to sync edits directly to the sources you develop",
  /**
   * @description Button in the Workspace tab of the Sources panel, used to
   *              (manually) add a folder to the workspace.
   */
  addFolderManually: "Add folder manually",
  /**
   * @description Text to show if no local overrides are set up. Learn more at https://goo.gle/devtools-overrides.
   */
  noLocalOverrides: "No local overrides set up",
  /**
   * @description Title of a setting under the Persistence category in Settings.
   */
  localOverrides: "Local overrides",
  /**
   * @description Text to explain the local overrides feature. Learn more at https://goo.gle/devtools-overrides.
   */
  explainLocalOverrides: "Override network requests and web content locally to mock remote resources",
  /**
   * @description Tooltip text that appears when hovering over the clear button in the Sources navigator of the Sources panel.
   */
  clearConfiguration: "Clear configuration",
  /**
   * @description Text in Sources navigator of the Sources panel.
   */
  selectFolderForOverrides: "Select folder for overrides",
  /**
   * @description Text to show if no content scripts can be found in the Sources panel. Learn more at https://developer.chrome.com/extensions/content_scripts.
   */
  noContentScripts: "No content scripts detected",
  /**
   * @description Text to explain the content scripts sidebar in the Sources panel.
   */
  explainContentScripts: "View content scripts served by extensions",
  /**
   * @description Text to show if no snippets were created and saved in the Sources panel. Learn more at https://goo.gle/devtools-snippets.
   */
  noSnippets: "No snippets saved",
  /**
   * @description Text to explain the snippets feature in the Sources panel. Learn more at https://goo.gle/devtools-snippets.
   */
  explainSnippets: "Save the JavaScript code you run often in a snippet to run it again anytime",
  /**
   * @description Text in Sources navigator of the Sources panel.
   */
  newSnippet: "New snippet",
  /**
   * @description Title of an action in the sources tool to create a snippet.
   */
  createNewSnippet: "Create new snippet",
  /**
   * @description Message shown in the Workspace tab of the Sources panel to nudge
   *              developers into utilizing the Automatic Workspace Folders feature
   *              in Chrome DevTools by setting up a com.chrome.devtools.json
   *              file or endpoint in their project. This nudge is only shown when
   *              the feature is enabled and there's no automatic workspace folder
   *              detected.
   * @example {com.chrome.devtools.json} PH1
   */
  automaticWorkspaceNudge: "Use {PH1} to automatically connect your project folder"
};
var str_7 = i18n13.i18n.registerUIStrings("panels/sources/SourcesNavigator.ts", UIStrings7);
var i18nString6 = i18n13.i18n.getLocalizedString.bind(void 0, str_7);
var networkNavigatorViewInstance;
var SourcesNavigatorView = class extends UI8.Widget.VBox {
  viewOutput = {};
  projectFilter = this.acceptProject.bind(this);
  constructor(element) {
    super(element);
    this.requestUpdate();
  }
  get navigatorView() {
    return this.viewOutput.navigatorView?.getWidget();
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  revealUISourceCode(uiSourceCode, select) {
    this.navigatorView?.revealUISourceCode(uiSourceCode, select);
  }
};
var NETWORK_NAVIGATOR_DEFAULT_VIEW = (input, output, target) => {
  render6(
    html7`
        <devtools-widget
          jslog=${VisualLogging6.pane("navigator-network").track({ resize: true })}
          @ui-source-code-added=${(e) => input.onUISourceCodeAdded(e.detail)}
          ${widget3(NavigatorView, {
      enableAuthoredGrouping: true,
      projectFilter: input.projectFilter
    })}
          ${ref2((e) => {
      if (e instanceof UI8.Widget.WidgetElement) {
        output.navigatorView = e;
      }
    })}
        ></devtools-widget>
      `,
    target
  );
};
var NetworkNavigatorView = class _NetworkNavigatorView extends SourcesNavigatorView {
  #view;
  constructor(element, view = NETWORK_NAVIGATOR_DEFAULT_VIEW) {
    super(element);
    this.#view = view;
    SDK6.TargetManager.TargetManager.instance().addEventListener(
      SDK6.TargetManager.Events.INSPECTED_URL_CHANGED,
      this.#inspectedURLChanged,
      this
    );
    UI8.UIUserMetrics.UIUserMetrics.instance().panelLoaded("sources", "DevTools.Launch.Sources");
    SDK6.TargetManager.TargetManager.instance().addScopeChangeListener(this.onScopeChange.bind(this));
  }
  static instance(opts = { forceNew: null }) {
    const { forceNew } = opts;
    if (!networkNavigatorViewInstance || forceNew) {
      networkNavigatorViewInstance = new _NetworkNavigatorView();
    }
    return networkNavigatorViewInstance;
  }
  async performUpdate() {
    this.#view(
      {
        projectFilter: this.projectFilter,
        onUISourceCodeAdded: this.uiSourceCodeAdded.bind(this)
      },
      this.viewOutput,
      this.contentElement
    );
    await this.navigatorView?.updateComplete;
  }
  acceptProject(project) {
    return project.type() === Workspace7.Workspace.projectTypes.Network && SDK6.TargetManager.TargetManager.instance().isInScope(
      Bindings5.NetworkProject.NetworkProject.getTargetForProject(project)
    );
  }
  onScopeChange() {
    const navigatorView = this.navigatorView;
    if (!navigatorView) {
      return;
    }
    for (const project of Workspace7.Workspace.WorkspaceImpl.instance().projects()) {
      if (!this.acceptProject(project)) {
        navigatorView.removeProject(project);
      } else {
        navigatorView.tryAddProject(project);
      }
    }
  }
  #inspectedURLChanged(event) {
    const mainTarget = SDK6.TargetManager.TargetManager.instance().scopeTarget();
    if (event.data !== mainTarget) {
      return;
    }
    const inspectedURL = mainTarget?.inspectedURL();
    if (!inspectedURL) {
      return;
    }
    for (const uiSourceCode of Workspace7.Workspace.WorkspaceImpl.instance().uiSourceCodes()) {
      if (this.acceptProject(uiSourceCode.project()) && uiSourceCode.url() === inspectedURL) {
        this.revealUISourceCode(uiSourceCode, true);
      }
    }
  }
  uiSourceCodeAdded(uiSourceCode) {
    const mainTarget = SDK6.TargetManager.TargetManager.instance().scopeTarget();
    const inspectedURL = mainTarget?.inspectedURL();
    if (!inspectedURL) {
      return;
    }
    if (uiSourceCode.url() === inspectedURL) {
      this.revealUISourceCode(uiSourceCode, true);
    }
  }
};
var FILES_NAVIGATOR_DEFAULT_VIEW = (input, output, target) => {
  render6(
    html7`
        <devtools-widget
          jslog=${VisualLogging6.pane("navigator-files").track({ resize: true })}
          @contextmenu=${input.onContextMenu}
          @source-selected=${input.onSourceSelected}
          ${widget3(NavigatorView, {
      projectFilter: input.projectFilter
    })}
          ${ref2((e) => {
      if (e instanceof UI8.Widget.WidgetElement) {
        output.navigatorView = e;
      }
    })}
        >
          <devtools-toolbar class="navigator-toolbar" slot="header">
            <devtools-button
              class="toolbar-button"
              .iconName=${"plus"}
              .variant=${Buttons4.Button.Variant.TEXT}
              .reducedFocusRing=${true}
              ${bindToAction("sources.add-folder-to-workspace")}
            >${i18nString6(UIStrings7.addFolderManually)}</devtools-button>
          </devtools-toolbar>
          <span class="automatic-file-system-nudge" slot="header" ?hidden=${!input.showAutomaticFileSystemNudge}>
            ${uiI18n.getFormatLocalizedStringTemplate(
      str_7,
      UIStrings7.automaticWorkspaceNudge,
      { PH1: html7`<devtools-link href="https://goo.gle/devtools-automatic-workspace-folders">com.chrome.devtools.json</devtools-link>` }
    )}
          </span>
          <devtools-widget
            slot="placeholder"
            ${widget3(UI8.EmptyWidget.EmptyWidget, {
      header: i18nString6(UIStrings7.noWorkspace),
      text: i18nString6(UIStrings7.explainWorkspace),
      link: "https://developer.chrome.com/docs/devtools/workspaces/"
    })}
          ></devtools-widget>
        </devtools-widget>
      `,
    target
  );
};
var FilesNavigatorView = class extends SourcesNavigatorView {
  #view;
  #automaticFileSystemManager = Persistence5.AutomaticFileSystemManager.AutomaticFileSystemManager.instance();
  #eventListeners = [];
  constructor(element, view = FILES_NAVIGATOR_DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }
  wasShown() {
    super.wasShown();
    this.#eventListeners = [
      this.#automaticFileSystemManager.addEventListener(
        Persistence5.AutomaticFileSystemManager.Events.AUTOMATIC_FILE_SYSTEM_CHANGED,
        this.requestUpdate,
        this
      ),
      this.#automaticFileSystemManager.addEventListener(
        Persistence5.AutomaticFileSystemManager.Events.AVAILABILITY_CHANGED,
        this.requestUpdate,
        this
      )
    ];
  }
  willHide() {
    Common9.EventTarget.removeEventListeners(this.#eventListeners);
    super.willHide();
  }
  async performUpdate() {
    const { automaticFileSystem, availability } = this.#automaticFileSystemManager;
    this.#view(
      {
        projectFilter: this.projectFilter,
        showAutomaticFileSystemNudge: automaticFileSystem === null && availability === "available",
        onContextMenu: this.handleContextMenu.bind(this),
        onSourceSelected: this.sourceSelected.bind(this)
      },
      this.viewOutput,
      this.contentElement
    );
    await this.navigatorView?.updateComplete;
  }
  sourceSelected() {
    Host4.userMetrics.actionTaken(Host4.UserMetrics.Action.WorkspaceSourceSelected);
  }
  acceptProject(project) {
    if (project.type() === Workspace7.Workspace.projectTypes.ConnectableFileSystem) {
      return true;
    }
    return project.type() === Workspace7.Workspace.projectTypes.FileSystem && Persistence5.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.fileSystemType(project) !== "overrides" && !Snippets2.ScriptSnippetFileSystem.isSnippetsProject(project);
  }
  handleContextMenu(event) {
    const contextMenu = new UI8.ContextMenu.ContextMenu(event);
    contextMenu.defaultSection().appendAction("sources.add-folder-to-workspace", void 0, true);
    void contextMenu.show();
  }
};
var OVERRIDES_NAVIGATOR_DEFAULT_VIEW = (input, output, target) => {
  render6(
    html7`
        <devtools-widget
          jslog=${VisualLogging6.pane("navigator-overrides").track({ resize: true })}
          @source-selected=${input.onSourceSelected}
          ${widget3(NavigatorView, {
      projectFilter: input.projectFilter
    })}
          ${ref2((e) => {
      if (e instanceof UI8.Widget.WidgetElement) {
        output.navigatorView = e;
      }
    })}
        >
          <devtools-toolbar class="navigator-toolbar" slot="header">
            ${input.hasProject ? html7`
              <devtools-checkbox
                ${bindToSetting(Common9.Settings.Settings.instance().resolve(
      Persistence5.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor
    ))}
              >${i18nString6(UIStrings7.localOverrides)}</devtools-checkbox>
              <div class="toolbar-spacer"></div>
              <devtools-button
                class="toolbar-button"
                title=${i18nString6(UIStrings7.clearConfiguration)}
                aria-label=${i18nString6(UIStrings7.clearConfiguration)}
                .iconName=${"clear"}
                .variant=${Buttons4.Button.Variant.ICON}
                @click=${input.onClearConfiguration}
              ></devtools-button>
            ` : html7`
              <devtools-button
                class="toolbar-button"
                title=${i18nString6(UIStrings7.selectFolderForOverrides)}
                aria-label=${i18nString6(UIStrings7.selectFolderForOverrides)}
                .iconName=${"plus"}
                .variant=${Buttons4.Button.Variant.TEXT}
                .reducedFocusRing=${true}
                @click=${input.onSetupNewWorkspace}
              >${i18nString6(UIStrings7.selectFolderForOverrides)}</devtools-button>
            `}
          </devtools-toolbar>
          <devtools-widget
            slot="placeholder"
            ${widget3(UI8.EmptyWidget.EmptyWidget, {
      header: i18nString6(UIStrings7.noLocalOverrides),
      text: i18nString6(UIStrings7.explainLocalOverrides),
      link: "https://developer.chrome.com/docs/devtools/overrides/"
    })}
          ></devtools-widget>
        </devtools-widget>
      `,
    target
  );
};
var overridesNavigatorViewInstance;
var OverridesNavigatorView = class _OverridesNavigatorView extends SourcesNavigatorView {
  #view;
  #lastProject = null;
  #lastActive = false;
  constructor(element, view = OVERRIDES_NAVIGATOR_DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }
  wasShown() {
    super.wasShown();
    const networkPersistenceManager = Persistence5.NetworkPersistenceManager.NetworkPersistenceManager.instance();
    this.registerMountDisposable(networkPersistenceManager.addEventListener(
      Persistence5.NetworkPersistenceManager.Events.PROJECT_CHANGED,
      this.#updateProjectAndUI,
      this
    ));
    this.registerMountDisposable(networkPersistenceManager.addEventListener(
      Persistence5.NetworkPersistenceManager.Events.LOCAL_OVERRIDES_PROJECT_UPDATED,
      this.#updateProjectAndUI,
      this
    ));
    const workspace = Workspace7.Workspace.WorkspaceImpl.instance();
    this.registerMountDisposable(
      workspace.addEventListener(Workspace7.Workspace.Events.ProjectAdded, this.#onProjectAddOrRemoved, this)
    );
    this.registerMountDisposable(
      workspace.addEventListener(Workspace7.Workspace.Events.ProjectRemoved, this.#onProjectAddOrRemoved, this)
    );
    const currentProject = networkPersistenceManager.project();
    const currentActive = networkPersistenceManager.active();
    if (this.navigatorView && (currentProject !== this.#lastProject || currentActive !== this.#lastActive)) {
      this.#updateProjectAndUI();
    } else {
      this.#lastProject = currentProject;
      this.#lastActive = currentActive;
    }
  }
  static instance(opts = { forceNew: null }) {
    const { forceNew } = opts;
    if (!overridesNavigatorViewInstance || forceNew) {
      overridesNavigatorViewInstance = new _OverridesNavigatorView();
    }
    return overridesNavigatorViewInstance;
  }
  async performUpdate() {
    const project = Persistence5.NetworkPersistenceManager.NetworkPersistenceManager.instance().project();
    this.#view(
      {
        projectFilter: this.projectFilter,
        hasProject: Boolean(project),
        onSetupNewWorkspace: () => {
          void _OverridesNavigatorView.setupNewWorkspace();
        },
        onClearConfiguration: () => {
          if (!project) {
            return;
          }
          Common9.Settings.Settings.instance().resolve(Persistence5.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor).set(false);
          project.remove();
        },
        onSourceSelected: this.sourceSelected.bind(this)
      },
      this.viewOutput,
      this.contentElement
    );
    await this.navigatorView?.updateComplete;
  }
  #onProjectAddOrRemoved(event) {
    const project = event.data;
    if (project && project.type() === Workspace7.Workspace.projectTypes.FileSystem && Persistence5.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.fileSystemType(project) !== "overrides") {
      return;
    }
    this.requestUpdate();
  }
  #updateProjectAndUI() {
    const networkPersistenceManager = Persistence5.NetworkPersistenceManager.NetworkPersistenceManager.instance();
    const project = networkPersistenceManager.project();
    this.#lastProject = project;
    this.#lastActive = networkPersistenceManager.active();
    const navigatorView = this.navigatorView;
    if (navigatorView) {
      navigatorView.reset();
      if (project) {
        navigatorView.tryAddProject(project);
      }
    }
    this.requestUpdate();
  }
  static async setupNewWorkspace() {
    const fileSystem = await Persistence5.IsolatedFileSystemManager.IsolatedFileSystemManager.instance().addFileSystem("overrides");
    if (!fileSystem) {
      return;
    }
    Common9.Settings.Settings.instance().resolve(Persistence5.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor).set(true);
  }
  sourceSelected() {
    Host4.userMetrics.actionTaken(Host4.UserMetrics.Action.OverridesSourceSelected);
  }
  acceptProject(project) {
    return project === Persistence5.NetworkPersistenceManager.NetworkPersistenceManager.instance().project();
  }
};
var CONTENT_SCRIPTS_NAVIGATOR_DEFAULT_VIEW = (input, output, target) => {
  render6(
    html7`
        <devtools-widget
          jslog=${VisualLogging6.pane("navigator-content-scripts").track({ resize: true })}
          ${widget3(NavigatorView, {
      projectFilter: input.projectFilter
    })}
          ${ref2((e) => {
      if (e instanceof UI8.Widget.WidgetElement) {
        output.navigatorView = e;
      }
    })}
        >
          <devtools-widget
            slot="placeholder"
            ${widget3(UI8.EmptyWidget.EmptyWidget, {
      header: i18nString6(UIStrings7.noContentScripts),
      text: i18nString6(UIStrings7.explainContentScripts),
      link: urlString`https://developer.chrome.com/extensions/content_scripts`
    })}
          ></devtools-widget>
        </devtools-widget>
      `,
    target
  );
};
var ContentScriptsNavigatorView = class extends SourcesNavigatorView {
  #view;
  constructor(element, view = CONTENT_SCRIPTS_NAVIGATOR_DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }
  async performUpdate() {
    this.#view(
      {
        projectFilter: this.projectFilter
      },
      this.viewOutput,
      this.contentElement
    );
    await this.navigatorView?.updateComplete;
  }
  acceptProject(project) {
    return project.type() === Workspace7.Workspace.projectTypes.ContentScripts;
  }
};
var SNIPPETS_NAVIGATOR_DEFAULT_VIEW = (input, output, target) => {
  render6(
    html7`
        <devtools-widget
          jslog=${VisualLogging6.pane("navigator-snippets").track({ resize: true })}
          @contextmenu=${input.onContextMenu}
          ${widget3(NavigatorView, {
      projectFilter: input.projectFilter
    })}
          ${ref2((e) => {
      if (e instanceof UI8.Widget.WidgetElement) {
        output.navigatorView = e;
      }
    })}
        >
          <devtools-toolbar class="navigator-toolbar" slot="header">
            <devtools-button
              class="toolbar-button"
              title=${i18nString6(UIStrings7.newSnippet)}
              aria-label=${i18nString6(UIStrings7.newSnippet)}
              .iconName=${"plus"}
              .variant=${Buttons4.Button.Variant.TEXT}
              .reducedFocusRing=${true}
              .jslogContext=${"sources.new-snippet"}
              @click=${input.onNewSnippet}
            >${i18nString6(UIStrings7.newSnippet)}</devtools-button>
          </devtools-toolbar>
          <devtools-widget
            slot="placeholder"
            ${widget3(UI8.EmptyWidget.EmptyWidget, {
      header: i18nString6(UIStrings7.noSnippets),
      text: i18nString6(UIStrings7.explainSnippets),
      link: "https://developer.chrome.com/docs/devtools/javascript/snippets/"
    })}
          ></devtools-widget>
        </devtools-widget>
      `,
    target
  );
};
var SnippetsNavigatorView = class extends SourcesNavigatorView {
  #view;
  constructor(element, view = SNIPPETS_NAVIGATOR_DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }
  performUpdate() {
    this.#view(
      {
        projectFilter: this.projectFilter,
        onNewSnippet: () => {
          void this.navigatorView?.create(
            Snippets2.ScriptSnippetFileSystem.findSnippetsProject(),
            ""
          );
        },
        onContextMenu: this.handleContextMenu.bind(this)
      },
      this.viewOutput,
      this.contentElement
    );
  }
  acceptProject(project) {
    return Snippets2.ScriptSnippetFileSystem.isSnippetsProject(project);
  }
  handleContextMenu(event) {
    const contextMenu = new UI8.ContextMenu.ContextMenu(event);
    contextMenu.headerSection().appendItem(
      i18nString6(UIStrings7.createNewSnippet),
      () => this.navigatorView?.create(
        Snippets2.ScriptSnippetFileSystem.findSnippetsProject(),
        ""
      ),
      { jslogContext: "create-new-snippet" }
    );
    void contextMenu.show();
  }
};
var ActionDelegate2 = class {
  handleAction(_context, actionId) {
    switch (actionId) {
      case "sources.create-snippet":
        void Snippets2.ScriptSnippetFileSystem.findSnippetsProject().createFile(Platform6.DevToolsPath.EmptyEncodedPathString, null, "").then((uiSourceCode) => Common9.Revealer.reveal(uiSourceCode));
        return true;
      case "sources.add-folder-to-workspace":
        void Persistence5.IsolatedFileSystemManager.IsolatedFileSystemManager.instance().addFileSystem();
        return true;
    }
    return false;
  }
};
var OverridesRevealer = class {
  async reveal() {
    await UI8.ViewManager.ViewManager.instance().showView("navigator-overrides");
  }
};

// gen/front_end/panels/sources/sourcesPanel.css.js
var sourcesPanel_css_default = `/*
 * Copyright (C) 2006, 2007, 2008 Apple Inc.  All rights reserved.
 * Copyright (C) 2009 Anthony Ricaud <rik@webkit.org>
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

@scope to (devtools-widget > *) {
  .scripts-debug-toolbar {
    flex: 0 0 auto;
    background-color: var(--app-color-toolbar-background);
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
    overflow: hidden;
    z-index: 1;
  }

  .navigator-tabbed-pane-container {
    --override-tabbed-pane-background-color: var(--sys-color-cdt-base-container);
  }

  devtools-split-view {
    flex: auto;
    height: 100%;
  }
}

/*# sourceURL=${import.meta.resolve("./sourcesPanel.css")} */`;

// ../../front_end/panels/sources/SourcesView.ts
var SourcesView_exports = {};
__export(SourcesView_exports, {
  ActionDelegate: () => ActionDelegate3,
  DEFAULT_VIEW: () => DEFAULT_VIEW7,
  Events: () => Events5,
  SourcesView: () => SourcesView,
  SwitchFileActionDelegate: () => SwitchFileActionDelegate
});
import "../../ui/legacy/legacy.js";
import * as Common15 from "../../core/common/common.js";
import * as i18n31 from "../../core/i18n/i18n.js";
import * as Platform12 from "../../core/platform/platform.js";
import * as Root from "../../core/root/root.js";
import * as SDK11 from "../../core/sdk/sdk.js";
import * as Bindings9 from "../../models/bindings/bindings.js";
import * as Persistence10 from "../../models/persistence/persistence.js";
import * as Workspace21 from "../../models/workspace/workspace.js";
import * as Buttons9 from "../../ui/components/buttons/buttons.js";
import * as QuickOpen from "../../ui/legacy/components/quick_open/quick_open.js";
import * as SourceFrame11 from "../../ui/legacy/components/source_frame/source_frame.js";
import * as UI15 from "../../ui/legacy/legacy.js";
import { html as html16, nothing as nothing9, render as render12 } from "../../ui/lit/lit.js";
import * as VisualLogging10 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/sources/sourcesView.css.js
var sourcesView_css_default = `/*
 * Copyright 2013 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope {
    flex: auto;
    position: relative;
  }

  .sources-toolbar {
    display: flex;
    flex: 0 0 auto;
    /* 28px toolbar height (--sys-size-12) minus 1px top border (--sys-size-1), matching the 26px devtools-toolbar height plus 1px border-top when empty. */
    min-height: calc(var(--sys-size-12) - var(--sys-size-1));
    background-color: var(--sys-color-cdt-base-container);
    border-top: var(--sys-size-1) solid var(--sys-color-divider);
    overflow: hidden;
    z-index: 0;
    align-items: flex-end;
  }

  .script-view-toolbar {
    flex: auto;
    flex-wrap: wrap;
  }
}

/*# sourceURL=${import.meta.resolve("./sourcesView.css")} */`;

// ../../front_end/panels/sources/TabbedEditorContainer.ts
var TabbedEditorContainer_exports = {};
__export(TabbedEditorContainer_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW6,
  EditorContainerTabDelegate: () => EditorContainerTabDelegate,
  Events: () => Events4,
  History: () => History,
  HistoryItem: () => HistoryItem,
  TabbedEditorContainer: () => TabbedEditorContainer
});
import "../../ui/components/tooltips/tooltips.js";
import "../../ui/kit/kit.js";
import * as Common14 from "../../core/common/common.js";
import * as Host8 from "../../core/host/host.js";
import * as i18n29 from "../../core/i18n/i18n.js";
import * as Platform11 from "../../core/platform/platform.js";
import * as TextUtils11 from "../../core/text_utils/text_utils.js";
import * as Persistence8 from "../../models/persistence/persistence.js";
import * as Workspace19 from "../../models/workspace/workspace.js";
import * as uiI18n3 from "../../ui/i18n/i18n.js";
import * as SourceFrame9 from "../../ui/legacy/components/source_frame/source_frame.js";
import * as UI14 from "../../ui/legacy/legacy.js";
import { Directives as Directives4, html as html15, nothing as nothing8, render as render11 } from "../../ui/lit/lit.js";
import * as VisualLogging9 from "../../ui/visual_logging/visual_logging.js";
import * as PanelCommon2 from "../common/common.js";
import * as Snippets4 from "../snippets/snippets.js";
import * as Components2 from "./components/components.js";

// ../../front_end/panels/sources/EditingLocationHistoryManager.ts
var EditingLocationHistoryManager_exports = {};
__export(EditingLocationHistoryManager_exports, {
  EditingLocationHistoryManager: () => EditingLocationHistoryManager,
  HistoryDepth: () => HistoryDepth
});
import * as Workspace9 from "../../models/workspace/workspace.js";
import * as SourceFrame3 from "../../ui/legacy/components/source_frame/source_frame.js";
var HistoryDepth = 20;
var EditingLocationHistoryManager = class {
  #entries = [];
  #current = -1;
  #revealingCount = 0;
  #editorContainer;
  constructor(editorContainer) {
    this.#editorContainer = editorContainer;
  }
  trackSourceFrameCursorJumps(sourceFrame) {
    sourceFrame.addEventListener(
      SourceFrame3.SourceFrame.Events.EDITOR_UPDATE,
      (event) => this.#onEditorUpdate(event.data, sourceFrame)
    );
  }
  #onEditorUpdate(update, sourceFrame) {
    if (update.docChanged) {
      this.#mapEntriesFor(sourceFrame.uiSourceCode(), update.changes);
    }
    const prevPos = update.startState.selection.main;
    const newPos = update.state.selection.main;
    const isJump = this.#revealingCount === 0 && prevPos.anchor !== newPos.anchor && update.transactions.some((tr) => {
      return Boolean(
        tr.isUserEvent("select.pointer") || tr.isUserEvent("select.reveal") || tr.isUserEvent("select.search")
      );
    });
    if (isJump) {
      this.updateCurrentState(sourceFrame.uiSourceCode(), prevPos.head);
      if (this.#entries.length > this.#current + 1) {
        this.#entries.length = this.#current + 1;
      }
      this.#entries.push(new EditingLocationHistoryEntry(sourceFrame.uiSourceCode(), newPos.head));
      this.#current++;
      if (this.#entries.length > HistoryDepth) {
        this.#entries.shift();
        this.#current--;
      }
    }
  }
  updateCurrentState(uiSourceCode, position) {
    if (this.#revealingCount === 0) {
      const top = this.#current >= 0 ? this.#entries[this.#current] : null;
      if (top?.matches(uiSourceCode)) {
        top.position = position;
      }
    }
  }
  #mapEntriesFor(uiSourceCode, change) {
    for (const entry of this.#entries) {
      if (entry.matches(uiSourceCode)) {
        entry.position = change.mapPos(entry.position);
      }
    }
  }
  #reveal(entry) {
    const uiSourceCode = Workspace9.Workspace.WorkspaceImpl.instance().uiSourceCode(entry.projectId, entry.url);
    if (uiSourceCode) {
      this.#revealingCount++;
      try {
        this.#editorContainer.showSourceLocation(uiSourceCode, entry.position, false, true);
      } finally {
        this.#revealingCount--;
      }
    }
  }
  rollback() {
    if (this.#current > 0) {
      this.#current--;
      this.#reveal(this.#entries[this.#current]);
    }
  }
  rollover() {
    if (this.#current < this.#entries.length - 1) {
      this.#current++;
      this.#reveal(this.#entries[this.#current]);
    }
  }
  removeHistoryForSourceCode(uiSourceCode) {
    for (let i = this.#entries.length - 1; i >= 0; i--) {
      if (this.#entries[i].matches(uiSourceCode)) {
        this.#entries.splice(i, 1);
        if (this.#current >= i) {
          this.#current--;
        }
      }
    }
  }
};
var EditingLocationHistoryEntry = class {
  projectId;
  url;
  position;
  constructor(uiSourceCode, position) {
    this.projectId = uiSourceCode.project().id();
    this.url = uiSourceCode.url();
    this.position = position;
  }
  matches(uiSourceCode) {
    return this.url === uiSourceCode.url() && this.projectId === uiSourceCode.project().id();
  }
};

// ../../front_end/panels/sources/EditorHistory.ts
var EditorHistory_exports = {};
__export(EditorHistory_exports, {
  History: () => History,
  HistoryItem: () => HistoryItem,
  MAX_PREVIOUSLY_VIEWED_FILES_COUNT: () => MAX_PREVIOUSLY_VIEWED_FILES_COUNT,
  MAX_SERIALIZABLE_URL_LENGTH: () => MAX_SERIALIZABLE_URL_LENGTH,
  historyItemKey: () => historyItemKey
});
import * as Common10 from "../../core/common/common.js";
import * as TextUtils5 from "../../core/text_utils/text_utils.js";
var MAX_PREVIOUSLY_VIEWED_FILES_COUNT = 30;
var MAX_SERIALIZABLE_URL_LENGTH = 4096;
function historyItemKey(uiSourceCode) {
  return { url: uiSourceCode.url(), resourceType: uiSourceCode.contentType() };
}
var HistoryItem = class _HistoryItem {
  url;
  resourceType;
  selectionRange;
  scrollLineNumber;
  constructor(url, resourceType, selectionRange, scrollLineNumber) {
    this.url = url;
    this.resourceType = resourceType;
    this.selectionRange = selectionRange;
    this.scrollLineNumber = scrollLineNumber;
  }
  static fromObject(serializedHistoryItem) {
    const resourceType = Common10.ResourceType.ResourceType.fromName(serializedHistoryItem.resourceTypeName);
    if (resourceType === null) {
      throw new TypeError(`Invalid resource type name "${serializedHistoryItem.resourceTypeName}"`);
    }
    const selectionRange = serializedHistoryItem.selectionRange ? TextUtils5.TextRange.TextRange.fromObject(serializedHistoryItem.selectionRange) : void 0;
    return new _HistoryItem(
      serializedHistoryItem.url,
      resourceType,
      selectionRange,
      serializedHistoryItem.scrollLineNumber
    );
  }
  toObject() {
    if (this.url.length >= MAX_SERIALIZABLE_URL_LENGTH) {
      return null;
    }
    return {
      url: this.url,
      resourceTypeName: this.resourceType.name(),
      selectionRange: this.selectionRange,
      scrollLineNumber: this.scrollLineNumber
    };
  }
};
var History = class _History {
  #items;
  constructor(items) {
    this.#items = items;
  }
  static fromObject(serializedHistoryItems) {
    const items = [];
    for (const serializedHistoryItem of serializedHistoryItems) {
      try {
        items.push(HistoryItem.fromObject(serializedHistoryItem));
      } catch {
      }
    }
    return new _History(items);
  }
  index({ url, resourceType }) {
    return this.#items.findIndex((item2) => item2.url === url && item2.resourceType === resourceType);
  }
  selectionRange(key) {
    const index = this.index(key);
    if (index === -1) {
      return void 0;
    }
    return this.#items[index].selectionRange;
  }
  updateSelectionRange(key, selectionRange) {
    if (!selectionRange) {
      return;
    }
    const index = this.index(key);
    if (index === -1) {
      return;
    }
    this.#items[index].selectionRange = selectionRange;
  }
  scrollLineNumber(key) {
    const index = this.index(key);
    if (index === -1) {
      return void 0;
    }
    return this.#items[index].scrollLineNumber;
  }
  updateScrollLineNumber(key, scrollLineNumber) {
    const index = this.index(key);
    if (index === -1) {
      return;
    }
    this.#items[index].scrollLineNumber = scrollLineNumber;
  }
  update(keys) {
    for (let i = keys.length - 1; i >= 0; --i) {
      const index = this.index(keys[i]);
      let item2;
      if (index !== -1) {
        item2 = this.#items[index];
        this.#items.splice(index, 1);
      } else {
        item2 = new HistoryItem(keys[i].url, keys[i].resourceType);
      }
      this.#items.unshift(item2);
    }
  }
  remove(key) {
    const index = this.index(key);
    if (index === -1) {
      return;
    }
    this.#items.splice(index, 1);
  }
  toObject() {
    const serializedHistoryItems = [];
    for (const item2 of this.#items) {
      const serializedItem = item2.toObject();
      if (serializedItem) {
        serializedHistoryItems.push(serializedItem);
      }
      if (serializedHistoryItems.length === MAX_PREVIOUSLY_VIEWED_FILES_COUNT) {
        break;
      }
    }
    return serializedHistoryItems;
  }
  keys() {
    return this.#items;
  }
};

// gen/front_end/panels/sources/tabbedEditorContainer.css.js
var tabbedEditorContainer_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope (.sources-placeholder) {
  :scope {
    display: inline-block;
  }

  .tabbed-pane-placeholder-row {
    max-width: var(--sys-size-32);
    min-width: var(--sys-size-28);
    margin: 0 var(--sys-size-8);

    &.workspace {
      line-height: var(--sys-size-9);
      display: inline-flex;
      align-items: center;
      border: var(--sys-size-2) dashed var(--sys-color-divider);
      padding: var(--sys-size-8);
      border-radius: var(--sys-shape-corner-medium);
      margin: var(--sys-size-8) var(--sys-size-8) var(--sys-size-11);

      > .icon-container {
        flex-shrink: 0;
        width: var(--sys-size-13);
        height: var(--sys-size-13);
        background: var(--sys-color-tonal-container);
        align-content: center;
        border-radius: var(--sys-shape-corner-full);
        margin-right: var(--sys-size-8);

        > devtools-icon {
          color: var(--sys-color-on-tonal-container);
        }
      }
    }

    &.shortcuts-list {
      padding: 0 var(--sys-size-6);

      .shortcut-line {
        display: grid;
        grid-template-columns: 1fr 1fr;
        column-gap: var(--sys-size-10);
        padding: var(--sys-size-4) 0;

        &:not(:last-child) {
          border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
        }

        .shortcuts {
          display: flex;
          flex-direction: row;
          gap: var(--sys-size-4);
          align-items: center;
        }

        .keybinds-key {
          display: flex;
          flex-shrink: 0;
          align-items: center;
          justify-content: center;
          height: var(--sys-size-11);
          min-width: var(--sys-size-11);
          font: var(--sys-typescale-body5-medium);
          white-space: nowrap;
          border-radius: var(--sys-shape-corner-small);
          background: var(--sys-color-tonal-container);
          padding: 0 var(--sys-size-4);
        }

        & button {
          margin-inline: 0;
        }
      }
    }

    & button {
      cursor: pointer;
      color: var(--text-link);
      background: transparent;
      border: none;
      padding: 0;
      text-decoration: underline;
      margin-inline: var(--sys-size-3);
      text-align: left;

      &:focus-visible {
        outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
        outline-offset: var(--sys-size-2);
        border-radius: var(--sys-size-2);
      }
    }
  }
}

/*# sourceURL=${import.meta.resolve("./tabbedEditorContainer.css")} */`;

// ../../front_end/panels/sources/UISourceCodeFrame.ts
var UISourceCodeFrame_exports = {};
__export(UISourceCodeFrame_exports, {
  DEFAULT_POPOVER_VIEW: () => DEFAULT_POPOVER_VIEW,
  Events: () => Events3,
  MessageWidget: () => MessageWidget,
  RowMessage: () => RowMessage,
  UISourceCodeFrame: () => UISourceCodeFrame
});
import "../../ui/kit/kit.js";
import * as Common13 from "../../core/common/common.js";
import * as Host7 from "../../core/host/host.js";
import * as i18n27 from "../../core/i18n/i18n.js";
import * as SDK10 from "../../core/sdk/sdk.js";
import * as TextUtils9 from "../../core/text_utils/text_utils.js";
import * as FormatterActions from "../../entrypoints/formatter_actions/formatter_actions.js";
import * as AiCodeCompletion3 from "../../models/ai_code_completion/ai_code_completion.js";
import * as Formatter2 from "../../models/formatter/formatter.js";
import * as IssuesManager from "../../models/issues_manager/issues_manager.js";
import * as Persistence6 from "../../models/persistence/persistence.js";
import * as Workspace17 from "../../models/workspace/workspace.js";
import * as CodeMirror6 from "../../third_party/codemirror.next/codemirror.next.js";
import * as Buttons8 from "../../ui/components/buttons/buttons.js";
import * as IssueCounter from "../../ui/components/issue_counter/issue_counter.js";
import * as TextEditor5 from "../../ui/components/text_editor/text_editor.js";
import * as SourceFrame7 from "../../ui/legacy/components/source_frame/source_frame.js";
import * as UI13 from "../../ui/legacy/legacy.js";
import { Directives as Directives3, html as html14, nothing as nothing7, render as render10 } from "../../ui/lit/lit.js";

// ../../front_end/panels/sources/CoveragePlugin.ts
var CoveragePlugin_exports = {};
__export(CoveragePlugin_exports, {
  CoveragePlugin: () => CoveragePlugin
});
import * as i18n15 from "../../core/i18n/i18n.js";
import * as SDK7 from "../../core/sdk/sdk.js";
import * as TextUtils6 from "../../core/text_utils/text_utils.js";
import * as Workspace11 from "../../models/workspace/workspace.js";
import * as CodeMirror2 from "../../third_party/codemirror.next/codemirror.next.js";
import * as Buttons5 from "../../ui/components/buttons/buttons.js";
import * as UI9 from "../../ui/legacy/legacy.js";
import { html as html8 } from "../../ui/lit/lit.js";
import * as Coverage from "../coverage/coverage.js";
var UIStrings8 = {
  /**
   * @description Text for coverage status bar item in Sources panel.
   */
  clickToShowCoveragePanel: "Click to show Coverage panel",
  /**
   * @description Text for coverage status bar item in Sources panel.
   */
  showDetails: "Show details",
  /**
   * @description Text to show in the status bar if coverage data is available.
   * @example {12.3} PH1
   */
  coverageS: "Coverage: {PH1}",
  /**
   * @description Text to be shown in the status bar if no coverage data is available.
   */
  coverageNa: "Coverage: N/A"
};
var str_8 = i18n15.i18n.registerUIStrings("panels/sources/CoveragePlugin.ts", UIStrings8);
var i18nString7 = i18n15.i18n.getLocalizedString.bind(void 0, str_8);
var CoveragePlugin = class extends Plugin {
  #originalSourceCode;
  #model;
  #coverage;
  #lastToolbarLabel;
  #transformer;
  constructor(uiSourceCode, transformer) {
    super(uiSourceCode);
    this.#originalSourceCode = this.uiSourceCode;
    this.#transformer = transformer;
    const mainTarget = SDK7.TargetManager.TargetManager.instance().primaryPageTarget();
    if (mainTarget) {
      this.#model = mainTarget.model(Coverage.CoverageModel.CoverageModel);
      if (this.#model) {
        this.#model.addEventListener(Coverage.CoverageModel.Events.CoverageReset, this.#handleReset, this);
        this.#coverage = this.#model.getCoverageForUrl(this.#originalSourceCode.url());
        if (this.#coverage) {
          this.#coverage.addEventListener(
            Coverage.CoverageModel.URLCoverageInfo.Events.SizesChanged,
            this.#handleCoverageSizesChanged,
            this
          );
        }
      }
    }
    this.#lastToolbarLabel = this.#toolbarLabel();
  }
  dispose() {
    if (this.#coverage) {
      this.#coverage.removeEventListener(
        Coverage.CoverageModel.URLCoverageInfo.Events.SizesChanged,
        this.#handleCoverageSizesChanged,
        this
      );
    }
    if (this.#model) {
      this.#model.removeEventListener(Coverage.CoverageModel.Events.CoverageReset, this.#handleReset, this);
    }
  }
  static accepts(uiSourceCode) {
    return uiSourceCode.contentType().isDocumentOrScriptOrStyleSheet();
  }
  #handleReset() {
    this.#coverage = null;
    this.#updateStats();
  }
  #handleCoverageSizesChanged() {
    this.#updateStats();
  }
  #updateStats() {
    const label = this.#toolbarLabel();
    if (label === this.#lastToolbarLabel) {
      return;
    }
    this.#lastToolbarLabel = label;
    this.dispatchEventToListeners("ToolbarItemsChanged" /* TOOLBAR_ITEMS_CHANGED */);
  }
  #toolbarLabel() {
    if (!this.#coverage) {
      return i18nString7(UIStrings8.coverageNa);
    }
    const formatter = new Intl.NumberFormat(i18n15.DevToolsLocale.DevToolsLocale.instance().locale, {
      style: "percent",
      maximumFractionDigits: 1
    });
    return i18nString7(UIStrings8.coverageS, { PH1: formatter.format(this.#coverage.usedPercentage()) });
  }
  rightToolbarItems() {
    const title = this.#coverage ? i18nString7(UIStrings8.showDetails) : i18nString7(UIStrings8.clickToShowCoveragePanel);
    return [html8`<devtools-button
        class="toolbar-button toolbar-button-secondary"
        title=${title}
        aria-label=${title}
        .variant=${Buttons5.Button.Variant.TEXT}
        .reducedFocusRing=${true}
        .jslogContext=${"debugger.show-coverage"}
        @click=${() => void UI9.ViewManager.ViewManager.instance().showView("coverage")}
      >${this.#toolbarLabel()}</devtools-button>`];
  }
  editorExtension() {
    return coverageCompartment.of([]);
  }
  #getCoverageManager() {
    return this.uiSourceCode.getDecorationData(Workspace11.UISourceCode.DecoratorType.COVERAGE);
  }
  editorInitialized(editor) {
    if (this.#getCoverageManager()) {
      this.#startDecoUpdate(editor);
    }
  }
  decorationChanged(type, editor) {
    if (type === Workspace11.UISourceCode.DecoratorType.COVERAGE) {
      this.#startDecoUpdate(editor);
    }
  }
  #startDecoUpdate(editor) {
    const manager = this.#getCoverageManager();
    void (manager ? manager.usageByLine(this.uiSourceCode, this.#editorLines(editor)) : Promise.resolve([])).then((usageByLine) => {
      const enabled = Boolean(editor.state.field(coverageState, false));
      if (!usageByLine.length) {
        if (enabled) {
          editor.dispatch({ effects: coverageCompartment.reconfigure([]) });
        }
      } else if (!enabled) {
        editor.dispatch({
          effects: coverageCompartment.reconfigure([
            coverageState.init((state) => markersFromCoverageData(usageByLine, state)),
            coverageGutter(this.uiSourceCode.url()),
            theme
          ])
        });
      } else {
        editor.dispatch({ effects: setCoverageState.of(usageByLine) });
      }
    });
  }
  /**
   * @returns The current lines of the CodeMirror editor expressed in terms of UISourceCode.
   */
  #editorLines(editor) {
    const result = [];
    for (let n = 1; n <= editor.state.doc.lines; ++n) {
      const line = editor.state.doc.line(n);
      const { lineNumber: startLine, columnNumber: startColumn } = this.#transformer.editorLocationToUILocation(n - 1, 0);
      const { lineNumber: endLine, columnNumber: endColumn } = this.#transformer.editorLocationToUILocation(n - 1, line.length);
      result.push(new TextUtils6.TextRange.TextRange(startLine, startColumn, endLine, endColumn));
    }
    return result;
  }
};
var coveredMarker = new class extends CodeMirror2.GutterMarker {
  elementClass = "cm-coverageUsed";
}();
var notCoveredMarker = new class extends CodeMirror2.GutterMarker {
  elementClass = "cm-coverageUnused";
}();
function markersFromCoverageData(usageByLine, state) {
  const builder = new CodeMirror2.RangeSetBuilder();
  for (let line = 0; line < usageByLine.length; line++) {
    const usage = usageByLine[line];
    if (usage !== void 0 && line < state.doc.lines) {
      const lineStart = state.doc.line(line + 1).from;
      builder.add(lineStart, lineStart, usage ? coveredMarker : notCoveredMarker);
    }
  }
  return builder.finish();
}
var setCoverageState = CodeMirror2.StateEffect.define();
var coverageState = CodeMirror2.StateField.define({
  create() {
    return CodeMirror2.RangeSet.empty;
  },
  update(markers, tr) {
    return tr.effects.reduce((markers2, effect) => {
      return effect.is(setCoverageState) ? markersFromCoverageData(effect.value, tr.state) : markers2;
    }, markers.map(tr.changes));
  }
});
function coverageGutter(url) {
  return CodeMirror2.gutter({
    markers: (view) => view.state.field(coverageState),
    domEventHandlers: {
      click() {
        void UI9.ViewManager.ViewManager.instance().showView("coverage").then(() => {
          const view = UI9.ViewManager.ViewManager.instance().view("coverage");
          return view?.widget();
        }).then((widget9) => {
          const matchFormattedSuffix = url.match(/(.*):formatted$/);
          const urlWithoutFormattedSuffix = matchFormattedSuffix?.[1] || url;
          widget9.selectCoverageItemByUrl(urlWithoutFormattedSuffix);
        });
        return true;
      }
    },
    class: "cm-coverageGutter"
  });
}
var coverageCompartment = new CodeMirror2.Compartment();
var theme = CodeMirror2.EditorView.baseTheme({
  ".cm-line::selection": {
    backgroundColor: "transparent",
    color: "currentColor"
  },
  ".cm-coverageGutter": {
    width: "5px",
    marginLeft: "3px"
  },
  ".cm-coverageUnused": {
    backgroundColor: "var(--app-color-coverage-unused)"
  },
  ".cm-coverageUsed": {
    backgroundColor: "var(--app-color-coverage-used)"
  }
});

// ../../front_end/panels/sources/CSSPlugin.ts
var CSSPlugin_exports = {};
__export(CSSPlugin_exports, {
  CSSPlugin: () => CSSPlugin,
  cssBindings: () => cssBindings
});
import "../../ui/kit/kit.js";
import * as Common11 from "../../core/common/common.js";
import * as i18n17 from "../../core/i18n/i18n.js";
import { assertNotNullOrUndefined as assertNotNullOrUndefined3 } from "../../core/platform/platform.js";
import * as SDK8 from "../../core/sdk/sdk.js";
import * as Bindings6 from "../../models/bindings/bindings.js";
import * as Workspace12 from "../../models/workspace/workspace.js";
import * as CodeMirror3 from "../../third_party/codemirror.next/codemirror.next.js";
import * as Geometry from "../../ui/geometry/geometry.js";
import * as ColorPicker from "../../ui/legacy/components/color_picker/color_picker.js";
import * as InlineEditor from "../../ui/legacy/components/inline_editor/inline_editor.js";
import * as UI10 from "../../ui/legacy/legacy.js";
import { html as html9, render as render7 } from "../../ui/lit/lit.js";
import * as VisualLogging7 from "../../ui/visual_logging/visual_logging.js";
var { widget: widget4 } = UI10.Widget;
var UIStrings9 = {
  /**
   * @description Swatch icon element title in CSSPlugin of the Sources panel
   */
  openColorPicker: "Open color picker",
  /**
   * @description Text to open the cubic bezier editor
   */
  openCubicBezierEditor: "Open cubic bezier editor",
  /**
   * @description Text for a context menu item for attaching a sourcemap to the currently open css file
   */
  addSourceMap: "Add source map\u2026"
};
var str_9 = i18n17.i18n.registerUIStrings("panels/sources/CSSPlugin.ts", UIStrings9);
var i18nString8 = i18n17.i18n.getLocalizedString.bind(void 0, str_9);
var doNotCompleteIn = /* @__PURE__ */ new Set(["ColorLiteral", "NumberLiteral", "StringLiteral", "Comment", "Important"]);
function findPropertyAt(node, pos) {
  if (doNotCompleteIn.has(node.name)) {
    return null;
  }
  for (let cur = node; cur; cur = cur.parent) {
    if (cur.name === "StyleSheet" || cur.name === "Styles" || cur.name === "CallExpression") {
      break;
    } else if (cur.name === "Declaration") {
      const name = cur.getChild("PropertyName"), colon = cur.getChild(":");
      return name && colon && colon.to <= pos ? name : null;
    }
  }
  return null;
}
function getCurrentStyleSheet(url, cssModel) {
  const currentStyleSheet = cssModel.getStyleSheetIdsForURL(url);
  if (currentStyleSheet.length === 0) {
    throw new Error("Can't find style sheet ID for current URL");
  }
  return currentStyleSheet[0];
}
async function specificCssCompletion(cx, uiSourceCode, cssModel) {
  const node = CodeMirror3.syntaxTree(cx.state).resolveInner(cx.pos, -1);
  if (node.name === "ClassName") {
    assertNotNullOrUndefined3(cssModel);
    const currentStyleSheet = getCurrentStyleSheet(uiSourceCode.url(), cssModel);
    const existingClassNames = await cssModel.getClassNames(currentStyleSheet);
    return {
      from: node.from,
      options: existingClassNames.map((value2) => ({ type: "constant", label: value2 }))
    };
  }
  const property = findPropertyAt(node, cx.pos);
  if (property) {
    const propertyValues = SDK8.CSSMetadata.cssMetadata().getPropertyValues(cx.state.sliceDoc(property.from, property.to));
    return {
      from: node.name === "ValueName" ? node.from : cx.pos,
      options: propertyValues.map((value2) => ({ type: "constant", label: value2 })),
      validFor: /^[\w\P{ASCII}\-]+$/u
    };
  }
  return null;
}
function findColorsAndCurves(state, from, to, onColor, onCurve) {
  let line = state.doc.lineAt(from);
  function getToken(from2, to2) {
    if (from2 >= line.to) {
      line = state.doc.lineAt(from2);
    }
    return line.text.slice(from2 - line.from, to2 - line.from);
  }
  const tree = CodeMirror3.ensureSyntaxTree(state, to, 100);
  if (!tree) {
    return;
  }
  tree.iterate({
    from,
    to,
    enter: (node) => {
      let content;
      if (node.name === "ValueName" || node.name === "ColorLiteral") {
        content = getToken(node.from, node.to);
      } else if (node.name === "Callee" && /^(?:(?:rgba?|hsla?|hwba?|lch|oklch|lab|oklab|color)|cubic-bezier)$/.test(getToken(node.from, node.to))) {
        content = state.sliceDoc(node.from, node.node.parent.to);
      }
      if (content) {
        const parsedColor = Common11.Color.parse(content);
        if (parsedColor) {
          onColor(node.from, parsedColor, content);
        } else {
          const parsedCurve = Geometry.CubicBezier.parse(content);
          if (parsedCurve) {
            onCurve(node.from, parsedCurve, content);
          }
        }
      }
    }
  });
}
function renderColorSwatch(input, _output, target) {
  render7(
    html9`<devtools-color-swatch
      .color=${input.color}
      title=${i18nString8(UIStrings9.openColorPicker)}
      @colorchanged=${input.onColorChanged}
      @colorformatchanged=${input.onColorFormatChanged}
      @swatchclick=${input.onClick}><span ?hidden=${true}>${input.text}</span></devtools-color-swatch>`,
    target
  );
}
var ColorSwatchWidget = class extends CodeMirror3.WidgetType {
  #text;
  #color;
  #from;
  constructor(color, text, from) {
    super();
    this.#color = color;
    this.#text = text;
    this.#from = from;
  }
  eq(other) {
    return this.#color.equal(other.#color) && this.#text === other.#text && this.#from === other.#from;
  }
  toDOM(view) {
    const fragment = document.createDocumentFragment();
    renderColorSwatch(
      {
        color: this.#color,
        text: this.#text,
        onColorChanged: (event) => {
          const insert = event.data.color.getAuthoredText() ?? event.data.color.asString();
          view.dispatch({ changes: { from: this.#from, to: this.#from + this.#text.length, insert } });
          this.#text = insert;
          this.#color = event.currentTarget.color;
        },
        onColorFormatChanged: (event) => {
          const insert = event.data.color.getAuthoredText() ?? event.data.color.asString();
          view.dispatch({ changes: { from: this.#from, to: this.#from + this.#text.length, insert } });
          this.#text = insert;
          this.#color = event.currentTarget.color;
        },
        onClick: (event) => {
          event.consume(true);
          const swatch = event.currentTarget;
          view.dispatch({
            effects: setTooltip.of({
              type: 0 /* COLOR */,
              pos: view.posAtDOM(swatch),
              text: this.#text,
              swatch,
              color: this.#color
            })
          });
        }
      },
      void 0,
      fragment
    );
    return fragment.firstElementChild;
  }
  ignoreEvent() {
    return true;
  }
};
function renderCurveSwatch(input, _output, target) {
  render7(
    html9`<devtools-icon
      class="bezier-swatch-icon"
      name="bezier-curve-filled"
      title=${i18nString8(UIStrings9.openCubicBezierEditor)}
      jslog=${VisualLogging7.showStyleEditor("bezier")}
      @click=${input.onClick}></devtools-icon>`,
    target
  );
}
var CurveSwatchWidget = class extends CodeMirror3.WidgetType {
  constructor(curve, text) {
    super();
    this.curve = curve;
    this.text = text;
  }
  curve;
  text;
  eq(other) {
    return this.curve.asCSSText() === other.curve.asCSSText() && this.text === other.text;
  }
  toDOM(view) {
    const fragment = document.createDocumentFragment();
    renderCurveSwatch(
      {
        onClick: (event) => {
          event.consume(true);
          const icon = event.currentTarget;
          view.dispatch({
            effects: setTooltip.of({
              type: 1 /* CURVE */,
              pos: view.posAtDOM(icon),
              text: this.text,
              swatch: icon,
              curve: this.curve
            })
          });
        }
      },
      void 0,
      fragment
    );
    return fragment.firstElementChild;
  }
  ignoreEvent() {
    return true;
  }
};
function renderSpectrum(color, onColorChanged, onSizeChanged) {
  return html9`<devtools-widget
    ${widget4(ColorPicker.Spectrum.Spectrum, { color })}
    @spectrumcolorchanged=${onColorChanged}
    @sizechanged=${onSizeChanged}></devtools-widget>`;
}
function renderBezierEditor(curve, onBezierChanged) {
  return html9`<devtools-widget
    ${widget4(InlineEditor.BezierEditor.BezierEditor, { model: curve })}
    @bezierchanged=${onBezierChanged}></devtools-widget>`;
}
function renderCSSTooltip(input, _output, target) {
  render7(
    html9`<div
      class="cm-tooltip-swatchEdit"
      @keydown=${input.onKeyDown}
      @focusout=${input.onFocusOut}
      @mousedown=${input.onMouseDown}>${input.active.type === 0 /* COLOR */ ? renderSpectrum(input.active.color, input.onChange, input.onSizeChanged) : renderBezierEditor(input.active.curve, input.onChange)}</div>`,
    target
  );
}
function createCSSTooltip(active) {
  return {
    pos: active.pos,
    arrow: false,
    create(view) {
      let text = active.text;
      const fragment = document.createDocumentFragment();
      renderCSSTooltip(
        {
          active,
          onChange: (event) => {
            view.dispatch({
              changes: { from: active.pos, to: active.pos + text.length, insert: event.data },
              annotations: isSwatchEdit.of(true)
            });
            text = event.data;
          },
          onSizeChanged: () => view.requestMeasure(),
          onKeyDown: (event) => {
            if (event.key === "Escape") {
              event.consume();
              view.dispatch({
                effects: setTooltip.of(null),
                changes: text === active.text ? void 0 : { from: active.pos, to: active.pos + text.length, insert: active.text }
              });
              view.focus();
            }
          },
          onFocusOut: (event) => {
            const dom2 = event.currentTarget;
            if (event.relatedTarget && !dom2.contains(event.relatedTarget)) {
              view.dispatch({ effects: setTooltip.of(null) });
            }
          },
          onMouseDown: (event) => event.consume()
        },
        void 0,
        fragment
      );
      const dom = fragment.firstElementChild;
      return {
        dom,
        resize: false,
        offset: { x: -8, y: 0 },
        mount: () => {
          dom.firstElementChild?.focus();
        }
      };
    }
  };
}
var setTooltip = CodeMirror3.StateEffect.define();
var isSwatchEdit = CodeMirror3.Annotation.define();
var cssTooltipState = CodeMirror3.StateField.define({
  create() {
    return null;
  },
  update(value2, tr) {
    if ((tr.docChanged || tr.selection) && !tr.annotation(isSwatchEdit)) {
      value2 = null;
    }
    for (const effect of tr.effects) {
      if (effect.is(setTooltip)) {
        value2 = effect.value;
      }
    }
    return value2;
  },
  provide: (field) => CodeMirror3.showTooltip.from(field, (active) => active && createCSSTooltip(active))
});
function computeSwatchDeco(state, from, to) {
  const builder = new CodeMirror3.RangeSetBuilder();
  findColorsAndCurves(
    state,
    from,
    to,
    (pos, parsedColor, colorText) => {
      builder.add(
        pos,
        pos,
        CodeMirror3.Decoration.widget({ widget: new ColorSwatchWidget(parsedColor, colorText, pos) })
      );
    },
    (pos, curve, text) => {
      builder.add(pos, pos, CodeMirror3.Decoration.widget({ widget: new CurveSwatchWidget(curve, text) }));
    }
  );
  return builder.finish();
}
var cssSwatchPlugin = CodeMirror3.ViewPlugin.fromClass(class {
  decorations;
  constructor(view) {
    this.decorations = computeSwatchDeco(view.state, view.viewport.from, view.viewport.to);
  }
  update(update) {
    if (update.viewportChanged || update.docChanged) {
      this.decorations = computeSwatchDeco(update.state, update.view.viewport.from, update.view.viewport.to);
    }
  }
}, {
  decorations: (v) => v.decorations
});
function cssSwatches() {
  return [cssSwatchPlugin, cssTooltipState, theme2];
}
function getNumberAt(node) {
  if (node.name === "Unit") {
    node = node.parent;
  }
  if (node.name === "NumberLiteral") {
    const lastChild = node.lastChild;
    return { from: node.from, to: lastChild?.name === "Unit" ? lastChild.from : node.to };
  }
  return null;
}
function modifyUnit(view, by) {
  const { head } = view.state.selection.main;
  const context = CodeMirror3.syntaxTree(view.state).resolveInner(head, -1);
  const numberRange = getNumberAt(context) || getNumberAt(context.resolve(head, 1));
  if (!numberRange) {
    return false;
  }
  const currentNumber = Number(view.state.sliceDoc(numberRange.from, numberRange.to));
  if (isNaN(currentNumber)) {
    return false;
  }
  view.dispatch({
    changes: { from: numberRange.from, to: numberRange.to, insert: String(currentNumber + by) },
    scrollIntoView: true,
    userEvent: "insert.modifyUnit"
  });
  return true;
}
function cssBindings() {
  let currentView = null;
  const listener = UI10.ShortcutRegistry.ShortcutRegistry.instance().getShortcutListener({
    "sources.increment-css": () => Promise.resolve(modifyUnit(currentView, 1)),
    "sources.increment-css-by-ten": () => Promise.resolve(modifyUnit(currentView, 10)),
    "sources.decrement-css": () => Promise.resolve(modifyUnit(currentView, -1)),
    "sources.decrement-css-by-ten": () => Promise.resolve(modifyUnit(currentView, -10))
  });
  return CodeMirror3.EditorView.domEventHandlers({
    keydown: (event, view) => {
      const prevView = currentView;
      currentView = view;
      listener(event);
      currentView = prevView;
      return event.defaultPrevented;
    }
  });
}
var CSSPlugin = class extends Plugin {
  #cssModel;
  constructor(uiSourceCode, _transformer) {
    super(uiSourceCode, _transformer);
    SDK8.TargetManager.TargetManager.instance().observeModels(SDK8.CSSModel.CSSModel, this);
  }
  static accepts(uiSourceCode) {
    return uiSourceCode.contentType().hasStyleSheets();
  }
  modelAdded(cssModel) {
    if (cssModel.target() !== SDK8.TargetManager.TargetManager.instance().primaryPageTarget()) {
      return;
    }
    this.#cssModel = cssModel;
  }
  modelRemoved(cssModel) {
    if (this.#cssModel === cssModel) {
      this.#cssModel = void 0;
    }
  }
  editorExtension() {
    return [cssBindings(), this.#cssCompletion(), cssSwatches()];
  }
  #cssCompletion() {
    const { cssCompletionSource } = CodeMirror3.css;
    const uiSourceCode = this.uiSourceCode;
    const cssModel = this.#cssModel;
    return CodeMirror3.autocompletion({
      override: [async (cx) => {
        return await (await specificCssCompletion(cx, uiSourceCode, cssModel) || cssCompletionSource(cx));
      }]
    });
  }
  populateTextAreaContextMenu(contextMenu) {
    function addSourceMapURL(cssModel2, sourceUrl) {
      const dialog4 = AddDebugInfoURLDialog.createAddSourceMapURLDialog((sourceMapUrl) => {
        Bindings6.CSSWorkspaceBinding.CSSWorkspaceBinding.instance().modelToInfo.get(cssModel2)?.addSourceMap(
          sourceUrl,
          sourceMapUrl
        );
      });
      dialog4.show();
    }
    const cssModel = this.#cssModel;
    const url = this.uiSourceCode.url();
    if (this.uiSourceCode.project().type() === Workspace12.Workspace.projectTypes.Network && cssModel && !Workspace12.IgnoreListManager.IgnoreListManager.instance().isUserIgnoreListedURL(url)) {
      const addSourceMapURLLabel = i18nString8(UIStrings9.addSourceMap);
      contextMenu.debugSection().appendItem(
        addSourceMapURLLabel,
        () => addSourceMapURL(cssModel, url),
        { jslogContext: "add-source-map" }
      );
    }
  }
};
var theme2 = CodeMirror3.EditorView.baseTheme({
  ".cm-tooltip.cm-tooltip-swatchEdit": {
    "box-shadow": "var(--sys-elevation-level2)",
    "background-color": "var(--sys-color-base-container-elevated)",
    "border-radius": "var(--sys-shape-corner-extra-small)"
  },
  "devtools-icon.bezier-swatch-icon": {
    position: "relative",
    transform: "scale(0.7)",
    margin: "-5px calc(-1 * var(--sys-size-2)) -3px calc(-1 * var(--sys-size-3))",
    "user-select": "none",
    color: "var(--icon-css)",
    cursor: "default",
    "&:hover": {
      color: "var(--icon-css-hover)"
    }
  }
});

// ../../front_end/panels/sources/DebuggerPlugin.ts
var DebuggerPlugin_exports = {};
__export(DebuggerPlugin_exports, {
  BreakpointGutterMarker: () => BreakpointGutterMarker,
  BreakpointInlineMarker: () => BreakpointInlineMarker,
  BreakpointLocationRevealer: () => BreakpointLocationRevealer,
  DebuggerPlugin: () => DebuggerPlugin,
  ScopeMappingsCache: () => ScopeMappingsCache,
  ValueDecoration: () => ValueDecoration,
  computePopoverHighlightRange: () => computePopoverHighlightRange,
  computeScopeMappings: () => computeScopeMappings,
  containsSideEffects: () => containsSideEffects,
  findVariableInScopeMappings: () => findVariableInScopeMappings,
  getVariableNamesByLine: () => getVariableNamesByLine,
  getVariableValuesByLine: () => getVariableValuesByLine
});
import "../../ui/components/tooltips/tooltips.js";
import * as Common12 from "../../core/common/common.js";
import * as Host5 from "../../core/host/host.js";
import * as i18n19 from "../../core/i18n/i18n.js";
import * as Platform7 from "../../core/platform/platform.js";
import * as SDK9 from "../../core/sdk/sdk.js";
import * as TextUtils7 from "../../core/text_utils/text_utils.js";
import * as Badges from "../../models/badges/badges.js";
import * as Bindings7 from "../../models/bindings/bindings.js";
import * as Breakpoints3 from "../../models/breakpoints/breakpoints.js";
import * as Formatter from "../../models/formatter/formatter.js";
import * as SourceMapScopes from "../../models/source_map_scopes/source_map_scopes.js";
import * as StackTrace from "../../models/stack_trace/stack_trace.js";
import * as Workspace14 from "../../models/workspace/workspace.js";
import * as CodeMirror4 from "../../third_party/codemirror.next/codemirror.next.js";
import * as Buttons6 from "../../ui/components/buttons/buttons.js";
import * as TextEditor3 from "../../ui/components/text_editor/text_editor.js";
import * as ObjectUI from "../../ui/legacy/components/object_ui/object_ui.js";
import * as SourceFrame5 from "../../ui/legacy/components/source_frame/source_frame.js";
import * as UI11 from "../../ui/legacy/legacy.js";
import { html as html10, nothing as nothing5, render as render8 } from "../../ui/lit/lit.js";
import * as SettingsUI3 from "../../ui/settings/settings.js";
import * as VisualLogging8 from "../../ui/visual_logging/visual_logging.js";
var { EMPTY_BREAKPOINT_CONDITION, NEVER_PAUSE_HERE_CONDITION } = Breakpoints3.BreakpointManager;
var UIStrings10 = {
  /**
   * @description Text in Debugger plugin of the Sources panel.
   */
  thisScriptIsOnTheDebuggersIgnore: "This script is on the debugger\u2019s ignore list",
  /**
   * @description Text to stop preventing the debugger from stepping into library code.
   */
  removeFromIgnoreList: "Remove from ignore list",
  /**
   * @description Text of a button in the Sources panel Debugger plugin to configure ignore listing in Settings.
   */
  configure: "Configure",
  /**
   * @description Text to add a breakpoint.
   */
  addBreakpoint: "Add breakpoint",
  /**
   * @description A context menu item in the Debugger plugin of the Sources panel.
   */
  addConditionalBreakpoint: "Add conditional breakpoint\u2026",
  /**
   * @description A context menu item in the Debugger plugin of the Sources panel.
   */
  addLogpoint: "Add logpoint\u2026",
  /**
   * @description A context menu item in the Debugger plugin of the Sources panel.
   */
  neverPauseHere: "Never pause here",
  /**
   * @description Context menu command to delete/remove a breakpoint that the user
   * has set. One line of code can have multiple breakpoints. Always >= 1 breakpoint.
   */
  removeBreakpoint: "{n, plural, =1 {Remove breakpoint} other {Remove all breakpoints in line}}",
  /**
   * @description A context menu item in the Debugger plugin of the Sources panel.
   */
  editBreakpoint: "Edit breakpoint\u2026",
  /**
   * @description Context menu command to disable (but not delete) a breakpoint
   * that the user has set. One line of code can have multiple breakpoints. Always
   * >= 1 breakpoint.
   */
  disableBreakpoint: "{n, plural, =1 {Disable breakpoint} other {Disable all breakpoints in line}}",
  /**
   * @description Context menu command to enable a breakpoint that the user has
   * set. One line of code can have multiple breakpoints. Always >= 1 breakpoint.
   */
  enableBreakpoint: "{n, plural, =1 {Enable breakpoint} other {Enable all breakpoints in line}}",
  /**
   * @description Text in Debugger plugin of the Sources panel.
   */
  addSourceMap: "Add source map\u2026",
  /**
   * @description Text in Debugger plugin of the Sources panel.
   */
  addWasmDebugInfo: "Add DWARF debug info\u2026",
  /**
   * @description Text in Debugger plugin of the Sources panel.
   */
  sourceMapLoaded: "Source map loaded",
  /**
   * @description Title of the filtered list widget provider of Quick Open.
   * @example {Ctrl+P Ctrl+O} PH1
   */
  associatedFilesAreAvailable: "Associated files are available via file tree or {PH1}",
  /**
   * @description Text in Debugger plugin of the Sources panel.
   */
  associatedFilesShouldBeAdded: "Associated files should be added to the file tree. You can debug these resolved source files as regular JavaScript files.",
  /**
   * @description Text in Debugger plugin of the Sources panel.
   */
  theDebuggerWillSkipStepping: "The debugger will skip stepping through this script, and won\u2019t stop on exceptions",
  /**
   * @description Text in Debugger plugin of the Sources panel.
   */
  sourceMapSkipped: "Source map skipped for this file",
  /**
   * @description Text in Debugger plugin of the Sources panel.
   */
  sourceMapFailed: "Source map failed to load",
  /**
   * @description Text in Debugger plugin of the Sources panel.
   */
  debuggingPowerReduced: "DevTools can\u2019t show authored sources, but you can debug the deployed code",
  /**
   * @description Text in Debugger plugin of the Sources panel.
   */
  reloadForSourceMap: "To enable again, make sure the file isn\u2019t on the ignore list and reload",
  /**
   * @description Text in Debugger plugin of the Sources panel.
   * @example {https://example.com/lib.js.map} PH1
   * @example {HTTP error: status code 404, net::ERR_UNKNOWN_URL_SCHEME} PH2
   */
  errorLoading: "Error loading URL {PH1}: {PH2}",
  /**
   * @description Error message that is displayed in UI when a file needed for debugging information for a call frame is missing.
   * @example {src/myapp.debug.wasm.dwp} PH1
   */
  debugFileNotFound: 'Failed to load debug file "{PH1}"',
  /**
   * @description Error message that is displayed when no debug info could be loaded.
   * @example {app.wasm} PH1
   */
  debugInfoNotFound: "Failed to load any debug info for {PH1}",
  /**
   * @description Text of a button to open up details on a request when no debug info could be loaded.
   */
  showRequest: "Show request",
  /**
   * @description Tooltip text that shows on hovering over a button to see more details on a request.
   */
  openDeveloperResources: "Opens the request in the Developer resources panel"
};
var str_10 = i18n19.i18n.registerUIStrings("panels/sources/DebuggerPlugin.ts", UIStrings10);
var i18nString9 = i18n19.i18n.getLocalizedString.bind(void 0, str_10);
var MAX_POSSIBLE_BREAKPOINT_LINE = 2500;
var MAX_CODE_SIZE_FOR_VALUE_DECORATIONS = 1e4;
var MAX_PROPERTIES_IN_SCOPE_FOR_VALUE_DECORATIONS = 500;
function renderBreakpointEditDialogHost(input, _output, target) {
  render8(html10`<div><devtools-widget>${input.dialog.element}</devtools-widget></div>`, target);
}
function renderMissingDebugFile(input, _output, target) {
  render8(html10`<span class="infobar-selectable">${input.message}${input.onShowRequest ? html10`<devtools-button
      style="margin-left: 10px"
      title=${i18nString9(UIStrings10.openDeveloperResources)}
      .variant=${Buttons6.Button.Variant.TEXT}
      .jslogContext=${"show-request"}
      @click=${input.onShowRequest}>${i18nString9(UIStrings10.showRequest)}</devtools-button>` : nothing5}</span>`, target);
}
var debuggerPluginForUISourceCode = /* @__PURE__ */ new WeakMap();
var DebuggerPlugin = class extends Plugin {
  constructor(uiSourceCode, transformer) {
    super(uiSourceCode);
    this.transformer = transformer;
    debuggerPluginForUISourceCode.set(uiSourceCode, this);
    this.scriptsPanel = SourcesPanel.instance();
    this.breakpointManager = Breakpoints3.BreakpointManager.BreakpointManager.instance();
    this.breakpointManager.addEventListener(
      Breakpoints3.BreakpointManager.Events.BreakpointAdded,
      this.breakpointChange,
      this
    );
    this.breakpointManager.addEventListener(
      Breakpoints3.BreakpointManager.Events.BreakpointRemoved,
      this.breakpointChange,
      this
    );
    this.uiSourceCode.addEventListener(Workspace14.UISourceCode.Events.WorkingCopyChanged, this.workingCopyChanged, this);
    this.uiSourceCode.addEventListener(
      Workspace14.UISourceCode.Events.WorkingCopyCommitted,
      this.workingCopyCommitted,
      this
    );
    this.scriptFileForDebuggerModel = /* @__PURE__ */ new Map();
    this.loader = SDK9.PageResourceLoader.PageResourceLoader.instance();
    this.loader.addEventListener(SDK9.PageResourceLoader.Events.UPDATE, this.showSourceMapInfobarIfNeeded, this);
    this.ignoreListCallback = this.showIgnoreListInfobarIfNeeded.bind(this);
    Workspace14.IgnoreListManager.IgnoreListManager.instance().addChangeListener(this.ignoreListCallback);
    UI11.Context.Context.instance().addFlavorChangeListener(
      StackTrace.StackTrace.DebuggableFrameFlavor,
      this.callFrameChanged,
      this
    );
    this.#scopeChainResolver = SourceMapScopes.ScopeChainResolver.ScopeChainResolver.instance();
    this.#scopeChainResolver.addEventListener(
      SourceMapScopes.ScopeChainResolver.Events.SCOPE_CHAIN_INVALIDATED,
      this.#scopeChainInvalidated,
      this
    );
    this.updateScriptFiles();
    this.muted = this.uiSourceCode.isDirty();
    this.initializedMuted = this.muted;
    this.ignoreListInfobar = null;
    this.showIgnoreListInfobarIfNeeded();
  }
  transformer;
  editor = void 0;
  // Set if the debugger is stopped on a breakpoint in this file
  executionLocation = null;
  // Track state of the control key because holding it makes debugger
  // target locations show up in the editor
  controlDown = false;
  controlTimeout = void 0;
  sourceMapInfobar = null;
  scriptsPanel;
  breakpointManager;
  // Manages pop-overs shown when the debugger is active and the user
  // hovers over an expression
  popoverHelper = null;
  scriptFileForDebuggerModel;
  // The current set of breakpoints for this file. The locations in
  // here are kept in sync with their editor position. When a file's
  // content is edited and later saved, these are used as a source of
  // truth for re-creating the breakpoints.
  breakpoints = [];
  continueToLocations = null;
  // When the editor content is changed by the user, this becomes
  // true. When the plugin is muted, breakpoints show up as disabled
  // and can't be manipulated. It is cleared again when the content is
  // saved.
  muted;
  // If the plugin is initialized in muted state, we cannot correlated
  // breakpoint position in the breakpoint manager with editor
  // locations, so breakpoint manipulation is permanently disabled.
  initializedMuted;
  ignoreListInfobar;
  refreshBreakpointsTimeout;
  activeBreakpointDialog = null;
  #activeBreakpointEditRequest = void 0;
  #scheduledFinishingActiveDialog = false;
  missingDebugInfoBar = null;
  #infobarContainers = /* @__PURE__ */ new WeakMap();
  #sourcesPanelDebuggedMetricsRecorded = false;
  loader;
  ignoreListCallback;
  #scopeChainResolver;
  editorExtension() {
    const handlers = this.shortcutHandlers();
    return [
      CodeMirror4.EditorView.updateListener.of((update) => this.onEditorUpdate(update)),
      CodeMirror4.EditorView.domEventHandlers({
        keydown: (event) => {
          if (this.onKeyDown(event)) {
            return true;
          }
          handlers(event);
          return event.defaultPrevented;
        },
        keyup: (event) => this.onKeyUp(event),
        mousemove: (event) => this.onMouseMove(event),
        mousedown: (event) => this.onMouseDown(event),
        focusout: (event) => this.onBlur(event),
        wheel: (event) => this.onWheel(event)
      }),
      CodeMirror4.lineNumbers({
        domEventHandlers: {
          click: (view, block, event) => this.handleGutterClick(view.state.doc.lineAt(block.from), event)
        }
      }),
      breakpointMarkers,
      TextEditor3.ExecutionPositionHighlighter.positionHighlighter("cm-executionLine", "cm-executionToken"),
      CodeMirror4.Prec.lowest(continueToMarkers.field),
      markIfContinueTo,
      valueDecorations.field,
      CodeMirror4.Prec.lowest(evalExpression.field),
      theme3,
      this.uiSourceCode.project().type() === Workspace14.Workspace.projectTypes.Debugger ? CodeMirror4.EditorView.editorAttributes.of({ class: "source-frame-debugger-script" }) : []
    ];
  }
  shortcutHandlers() {
    const selectionLine = (editor) => {
      return editor.state.doc.lineAt(editor.state.selection.main.head);
    };
    return UI11.ShortcutRegistry.ShortcutRegistry.instance().getShortcutListener({
      "debugger.toggle-breakpoint": async () => {
        if (this.muted || !this.editor) {
          return false;
        }
        await this.toggleBreakpoint(selectionLine(this.editor), false);
        return true;
      },
      "debugger.toggle-breakpoint-enabled": async () => {
        if (this.muted || !this.editor) {
          return false;
        }
        await this.toggleBreakpoint(selectionLine(this.editor), true);
        return true;
      },
      "debugger.breakpoint-input-window": async () => {
        if (this.muted || !this.editor) {
          return false;
        }
        const line = selectionLine(this.editor);
        this.#openEditDialogForLine(line);
        return true;
      }
    });
  }
  #openEditDialogForLine(line, isLogpoint) {
    if (this.muted) {
      return;
    }
    if (this.activeBreakpointDialog) {
      this.activeBreakpointDialog.finishEditing(false, "");
    }
    const breakpoint = this.breakpoints.find((b) => b.position >= line.from && b.position <= line.to)?.breakpoint || null;
    if (isLogpoint === void 0 && breakpoint !== null) {
      isLogpoint = breakpoint.isLogpoint();
    }
    this.editBreakpointCondition({ line, breakpoint, location: null, isLogpoint });
  }
  editorInitialized(editor) {
    this.editor = editor;
    computeNonBreakableLines(editor.state, this.transformer, this.uiSourceCode).then((linePositions) => {
      if (linePositions.length) {
        editor.dispatch({ effects: SourceFrame5.SourceFrame.addNonBreakableLines.of(linePositions) });
      }
    }, console.error);
    if (this.ignoreListInfobar) {
      this.attachInfobar(this.ignoreListInfobar);
    }
    if (this.missingDebugInfoBar) {
      this.attachInfobar(this.missingDebugInfoBar);
    }
    if (this.sourceMapInfobar) {
      this.attachInfobar(this.sourceMapInfobar);
    }
    if (!this.muted) {
      void this.refreshBreakpoints();
    }
    void this.callFrameChanged();
    this.popoverHelper?.dispose();
    this.popoverHelper = new UI11.PopoverHelper.PopoverHelper(editor, this.getPopoverRequest.bind(this), "sources.object-properties");
    this.popoverHelper.setDisableOnClick(true);
    this.popoverHelper.setTimeout(250, 250);
  }
  static accepts(uiSourceCode) {
    return uiSourceCode.contentType().hasScripts();
  }
  showIgnoreListInfobarIfNeeded() {
    const uiSourceCode = this.uiSourceCode;
    if (!uiSourceCode.contentType().hasScripts()) {
      return;
    }
    if (!Workspace14.IgnoreListManager.IgnoreListManager.instance().isUserOrSourceMapIgnoreListedUISourceCode(
      uiSourceCode
    )) {
      this.hideIgnoreListInfobar();
      return;
    }
    if (this.ignoreListInfobar) {
      this.ignoreListInfobar.dispose();
    }
    function unIgnoreList() {
      Workspace14.IgnoreListManager.IgnoreListManager.instance().unIgnoreListUISourceCode(uiSourceCode);
    }
    const infobar = new UI11.Infobar.Infobar(
      UI11.Infobar.Type.WARNING,
      i18nString9(UIStrings10.thisScriptIsOnTheDebuggersIgnore),
      [
        {
          text: i18nString9(UIStrings10.configure),
          delegate: UI11.ViewManager.ViewManager.instance().showView.bind(
            UI11.ViewManager.ViewManager.instance(),
            "blackbox"
          ),
          dismiss: false,
          jslogContext: "configure"
        },
        {
          text: i18nString9(UIStrings10.removeFromIgnoreList),
          delegate: unIgnoreList,
          buttonVariant: Buttons6.Button.Variant.TONAL,
          dismiss: true,
          jslogContext: "remove-from-ignore-list"
        }
      ],
      void 0,
      "script-on-ignore-list"
    );
    this.ignoreListInfobar = infobar;
    infobar.setCloseCallback(() => this.removeInfobar(this.ignoreListInfobar));
    infobar.createDetailsRowMessage(i18nString9(UIStrings10.theDebuggerWillSkipStepping));
    this.attachInfobar(this.ignoreListInfobar);
  }
  attachInfobar(bar) {
    if (!this.editor) {
      return;
    }
    const existing = this.#infobarContainers.get(bar);
    if (existing?.editor === this.editor && bar.isShowing() && existing.container.isConnected) {
      return;
    }
    if (existing) {
      bar.detach();
      existing.editor.dispatch(
        { effects: SourceFrame5.SourceFrame.removeSourceFrameInfobar.of({ element: existing.container }) }
      );
      this.#infobarContainers.delete(bar);
    }
    const container = this.editor.editor.dom.ownerDocument.createElement("div");
    bar.show(container, void 0, true);
    this.#infobarContainers.set(bar, { container, editor: this.editor });
    this.editor.dispatch({ effects: SourceFrame5.SourceFrame.addSourceFrameInfobar.of({ element: container }) });
  }
  removeInfobar(bar) {
    if (!bar) {
      return;
    }
    const existing = this.#infobarContainers.get(bar);
    this.#infobarContainers.delete(bar);
    bar.detach();
    if (existing) {
      existing.editor.dispatch(
        { effects: SourceFrame5.SourceFrame.removeSourceFrameInfobar.of({ element: existing.container }) }
      );
    }
  }
  hideIgnoreListInfobar() {
    if (!this.ignoreListInfobar) {
      return;
    }
    this.ignoreListInfobar.dispose();
    this.ignoreListInfobar = null;
  }
  willHide() {
    super.willHide();
    this.popoverHelper?.hidePopover();
  }
  editBreakpointLocation({ breakpoint, uiLocation }) {
    const { lineNumber } = this.transformer.uiLocationToEditorLocation(uiLocation.lineNumber, uiLocation.columnNumber);
    const line = this.editor?.state.doc.line(lineNumber + 1);
    if (!line) {
      return;
    }
    this.editBreakpointCondition({ line, breakpoint, location: null, isLogpoint: breakpoint.isLogpoint() });
  }
  populateLineGutterContextMenu(contextMenu, editorLineNumber) {
    const uiLocation = new Workspace14.UISourceCode.UILocation(this.uiSourceCode, editorLineNumber, 0);
    this.scriptsPanel.appendUILocationItems(contextMenu, uiLocation);
    if (this.muted || !this.editor) {
      return;
    }
    const line = this.editor.state.doc.line(editorLineNumber + 1);
    const breakpoints = this.lineBreakpoints(line);
    const supportsConditionalBreakpoints = Bindings7.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().supportsConditionalBreakpoints(
      this.uiSourceCode
    );
    if (!breakpoints.length) {
      if (this.editor && SourceFrame5.SourceFrame.isBreakableLine(this.editor.state, line)) {
        contextMenu.debugSection().appendItem(
          i18nString9(UIStrings10.addBreakpoint),
          this.createNewBreakpoint.bind(
            this,
            line,
            EMPTY_BREAKPOINT_CONDITION,
            /* enabled */
            true,
            /* isLogpoint */
            false
          ),
          { jslogContext: "add-breakpoint" }
        );
        if (supportsConditionalBreakpoints) {
          contextMenu.debugSection().appendItem(i18nString9(UIStrings10.addConditionalBreakpoint), () => {
            this.editBreakpointCondition({ line, breakpoint: null, location: null, isLogpoint: false });
          }, { jslogContext: "add-cnd-breakpoint" });
          contextMenu.debugSection().appendItem(i18nString9(UIStrings10.addLogpoint), () => {
            this.editBreakpointCondition({ line, breakpoint: null, location: null, isLogpoint: true });
          }, { jslogContext: "add-logpoint" });
          contextMenu.debugSection().appendItem(
            i18nString9(UIStrings10.neverPauseHere),
            this.createNewBreakpoint.bind(
              this,
              line,
              NEVER_PAUSE_HERE_CONDITION,
              /* enabled */
              true,
              /* isLogpoint */
              false
            ),
            { jslogContext: "never-pause-here" }
          );
        }
      }
    } else {
      const removeTitle = i18nString9(UIStrings10.removeBreakpoint, { n: breakpoints.length });
      contextMenu.debugSection().appendItem(
        removeTitle,
        () => breakpoints.forEach((breakpoint) => {
          Host5.userMetrics.actionTaken(Host5.UserMetrics.Action.BreakpointRemovedFromGutterContextMenu);
          void breakpoint.remove(false);
        }),
        { jslogContext: "remove-breakpoint" }
      );
      if (breakpoints.length === 1 && supportsConditionalBreakpoints) {
        contextMenu.debugSection().appendItem(i18nString9(UIStrings10.editBreakpoint), () => {
          this.editBreakpointCondition({ line, breakpoint: breakpoints[0], location: null });
        }, { jslogContext: "edit-breakpoint" });
      }
      const hasEnabled = breakpoints.some((breakpoint) => breakpoint.enabled());
      if (hasEnabled) {
        const title = i18nString9(UIStrings10.disableBreakpoint, { n: breakpoints.length });
        contextMenu.debugSection().appendItem(
          title,
          () => breakpoints.forEach((breakpoint) => breakpoint.setEnabled(false)),
          { jslogContext: "enable-breakpoint" }
        );
      }
      const hasDisabled = breakpoints.some((breakpoint) => !breakpoint.enabled());
      if (hasDisabled) {
        const title = i18nString9(UIStrings10.enableBreakpoint, { n: breakpoints.length });
        contextMenu.debugSection().appendItem(
          title,
          () => breakpoints.forEach((breakpoint) => breakpoint.setEnabled(true)),
          { jslogContext: "disable-breakpoint" }
        );
      }
    }
  }
  populateTextAreaContextMenu(contextMenu) {
    function addSourceMapURL(scriptFile) {
      const dialog4 = AddDebugInfoURLDialog.createAddSourceMapURLDialog(addSourceMapURLDialogCallback.bind(null, scriptFile));
      dialog4.show();
    }
    function addSourceMapURLDialogCallback(scriptFile, url) {
      if (!url) {
        return;
      }
      scriptFile.addSourceMapURL(url, SDK9.SourceMap.SourceMapProvenance.USER);
    }
    function addDebugInfoURL(scriptFile) {
      const dialog4 = AddDebugInfoURLDialog.createAddDWARFSymbolsURLDialog(addDebugInfoURLDialogCallback.bind(this, scriptFile));
      dialog4.show();
    }
    function addDebugInfoURLDialogCallback(scriptFile, url) {
      if (!url) {
        return;
      }
      scriptFile.addDebugInfoURL(url);
      if (scriptFile.script?.debuggerModel) {
        this.updateScriptFile(scriptFile.script?.debuggerModel);
      }
    }
    if (this.uiSourceCode.project().type() === Workspace14.Workspace.projectTypes.Network && Common12.Settings.Settings.instance().resolve(SDK9.SDKSettings.jsSourceMapsEnabledSettingDescriptor).get() && !Workspace14.IgnoreListManager.IgnoreListManager.instance().isUserIgnoreListedURL(this.uiSourceCode.url())) {
      if (this.scriptFileForDebuggerModel.size) {
        const scriptFile = this.scriptFileForDebuggerModel.values().next().value;
        const addSourceMapURLLabel = i18nString9(UIStrings10.addSourceMap);
        contextMenu.debugSection().appendItem(
          addSourceMapURLLabel,
          addSourceMapURL.bind(null, scriptFile),
          { jslogContext: "add-source-map" }
        );
        if (scriptFile.script?.isWasm() && !Bindings7.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().pluginManager.hasPluginForScript(
          scriptFile.script
        )) {
          contextMenu.debugSection().appendItem(
            i18nString9(UIStrings10.addWasmDebugInfo),
            addDebugInfoURL.bind(this, scriptFile),
            { jslogContext: "add-wasm-debug-info" }
          );
        }
      }
    }
  }
  workingCopyChanged() {
    this.#scopeMappingsCache.clear();
    this.setMuted(this.uiSourceCode.isDirty());
  }
  workingCopyCommitted() {
    this.scriptsPanel.updateLastModificationTime();
    this.setMuted(false);
  }
  setMuted(value2) {
    if (this.initializedMuted) {
      return;
    }
    if (value2 !== this.muted) {
      this.muted = value2;
      if (!value2) {
        void this.restoreBreakpointsAfterEditing();
      } else if (this.editor) {
        this.editor.dispatch({ effects: muteBreakpoints.of(null) });
      }
    }
  }
  isIdentifier(tokenType) {
    return tokenType === "VariableName" || tokenType === "VariableDefinition" || tokenType === "PropertyName" || tokenType === "PropertyDefinition";
  }
  getPopoverRequest(event) {
    if (event instanceof KeyboardEvent) {
      return null;
    }
    if (UI11.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event)) {
      return null;
    }
    const target = UI11.Context.Context.instance().flavor(SDK9.Target.Target);
    const debuggerModel = target ? target.model(SDK9.DebuggerModel.DebuggerModel) : null;
    const { editor } = this;
    if (!debuggerModel || !debuggerModel.isPaused() || !editor) {
      return null;
    }
    const debuggableFrame = UI11.Context.Context.instance().flavor(StackTrace.StackTrace.DebuggableFrameFlavor);
    if (!debuggableFrame) {
      return null;
    }
    let textPosition = editor.editor.posAtCoords(event);
    if (!textPosition) {
      return null;
    }
    const positionCoords = editor.editor.coordsAtPos(textPosition);
    if (!positionCoords || event.clientY < positionCoords.top || event.clientY > positionCoords.bottom || event.clientX < positionCoords.left - 30 || event.clientX > positionCoords.right + 30) {
      return null;
    }
    if (event.clientX < positionCoords.left && textPosition > editor.state.doc.lineAt(textPosition).from) {
      textPosition -= 1;
    }
    const highlightRange = computePopoverHighlightRange(editor.state, this.uiSourceCode.mimeType(), textPosition);
    if (!highlightRange) {
      return null;
    }
    const highlightLine = editor.state.doc.lineAt(highlightRange.from);
    if (highlightRange.to > highlightLine.to) {
      return null;
    }
    const leftCorner = editor.editor.coordsAtPos(highlightRange.from);
    const rightCorner = editor.editor.coordsAtPos(highlightRange.to);
    if (!leftCorner || !rightCorner) {
      return null;
    }
    const box = new AnchorBox(
      leftCorner.left,
      leftCorner.top - 2,
      rightCorner.right - leftCorner.left,
      rightCorner.bottom - leftCorner.top
    );
    const evaluationText = editor.state.sliceDoc(highlightRange.from, highlightRange.to);
    let objectPopoverHelper = null;
    return {
      box,
      show: async (popover) => {
        const object = await this.#evaluateForPopover(debuggableFrame, highlightRange, evaluationText);
        if (!object) {
          return false;
        }
        objectPopoverHelper = await ObjectUI.ObjectPopoverHelper.ObjectPopoverHelper.buildObjectPopover(object, popover);
        const potentiallyUpdatedCallFrame = UI11.Context.Context.instance().flavor(StackTrace.StackTrace.DebuggableFrameFlavor);
        if (!objectPopoverHelper || debuggableFrame !== potentiallyUpdatedCallFrame) {
          debuggerModel.runtimeModel().releaseObjectGroup("popover");
          objectPopoverHelper?.dispose();
          return false;
        }
        const decoration = CodeMirror4.Decoration.set(evalExpressionMark.range(highlightRange.from, highlightRange.to));
        editor.dispatch({ effects: evalExpression.update.of(decoration) });
        return true;
      },
      hide: () => {
        if (objectPopoverHelper) {
          objectPopoverHelper.dispose();
        }
        debuggerModel.runtimeModel().releaseObjectGroup("popover");
        editor.dispatch({ effects: evalExpression.update.of(CodeMirror4.Decoration.none) });
      }
    };
  }
  async #evaluateForPopover(debuggableFrame, highlightRange, evaluationText) {
    const scopeMappings = await this.#getScopeMappings(debuggableFrame) ?? [];
    const scopedVariable = findVariableInScopeMappings(evaluationText, highlightRange.from, scopeMappings);
    if (scopedVariable.found) {
      return scopedVariable.value;
    }
    const selectedCallFrame = debuggableFrame.sdkFrame;
    let resolvedText = "";
    if (selectedCallFrame.script.isJavaScript()) {
      const nameMap = await SourceMapScopes.NamesResolver.allVariablesInCallFrame(
        selectedCallFrame,
        Bindings7.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance()
      );
      try {
        resolvedText = await Formatter.FormatterWorkerPool.formatterWorkerPool().javaScriptSubstitute(evaluationText, nameMap);
      } catch {
      }
    }
    const throwOnSideEffect = highlightRange.containsSideEffects;
    const result = await selectedCallFrame.evaluate({
      expression: resolvedText || evaluationText,
      objectGroup: "popover",
      includeCommandLineAPI: false,
      silent: true,
      returnByValue: false,
      generatePreview: false,
      throwOnSideEffect
    });
    if (!result || "error" in result || !result.object || result.object.type === "object" && result.object.subtype === "error") {
      return null;
    }
    return result.object;
  }
  onEditorUpdate(update) {
    if (!update.changes.empty) {
      for (const breakpointDesc of this.breakpoints) {
        breakpointDesc.position = update.changes.mapPos(breakpointDesc.position);
      }
    }
  }
  onWheel(event) {
    if (this.executionLocation && UI11.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event)) {
      event.preventDefault();
    }
  }
  onKeyDown(event) {
    const ctrlDown = UI11.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event);
    if (!ctrlDown) {
      this.setControlDown(false);
    }
    if (event.key === Platform7.KeyboardUtilities.ESCAPE_KEY) {
      if (this.popoverHelper?.isPopoverVisible()) {
        this.popoverHelper.hidePopover();
        event.consume();
        return true;
      }
    }
    if (ctrlDown && this.executionLocation) {
      this.setControlDown(true);
    }
    return false;
  }
  onMouseMove(event) {
    if (this.executionLocation && this.controlDown && UI11.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event)) {
      if (!this.continueToLocations) {
        void this.showContinueToLocations();
      }
    }
  }
  onMouseDown(event) {
    if (!this.executionLocation || !UI11.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event)) {
      return;
    }
    if (!this.continueToLocations || !this.editor) {
      return;
    }
    event.consume();
    const textPosition = this.editor.editor.posAtCoords(event);
    if (textPosition === null) {
      return;
    }
    for (const { from, to, click } of this.continueToLocations) {
      if (from <= textPosition && to >= textPosition) {
        click();
        break;
      }
    }
  }
  onBlur(_event) {
    this.setControlDown(false);
  }
  onKeyUp(_event) {
    this.setControlDown(false);
  }
  setControlDown(state) {
    if (state !== this.controlDown) {
      this.controlDown = state;
      clearTimeout(this.controlTimeout);
      this.controlTimeout = void 0;
      if (state && this.executionLocation) {
        this.controlTimeout = window.setTimeout(() => {
          if (this.executionLocation && this.controlDown) {
            void this.showContinueToLocations();
          }
        }, 150);
      } else {
        this.clearContinueToLocations();
      }
    }
  }
  editBreakpointCondition(breakpointEditRequest) {
    const { line, breakpoint, location, isLogpoint } = breakpointEditRequest;
    if (breakpoint?.isRemoved) {
      return;
    }
    this.#scheduledFinishingActiveDialog = false;
    const isRepeatedEditRequest = this.#activeBreakpointEditRequest && isSameEditRequest(this.#activeBreakpointEditRequest, breakpointEditRequest);
    if (isRepeatedEditRequest) {
      return;
    }
    if (this.activeBreakpointDialog) {
      this.activeBreakpointDialog.saveAndFinish();
    }
    const editor = this.editor;
    const oldCondition = breakpoint ? breakpoint.condition() : "";
    const isLogpointForDialog = breakpoint?.isLogpoint() ?? Boolean(isLogpoint);
    const compartment = new CodeMirror4.Compartment();
    const dialog4 = new BreakpointEditDialog();
    dialog4.editorLineNumber = line.number - 1;
    dialog4.oldCondition = oldCondition, dialog4.breakpointType = isLogpointForDialog ? SDK9.DebuggerModel.BreakpointType.LOGPOINT : SDK9.DebuggerModel.BreakpointType.CONDITIONAL_BREAKPOINT;
    dialog4.location = async () => {
      const uiLocation = breakpoint ? breakpoint.getClosestResolvedLocation() ?? { lineNumber: breakpoint.lineNumber(), columnNumber: breakpoint.columnNumber() } : location ?? await this.defaultBreakpointLocation(line);
      const rawLocations = await Bindings7.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().uiLocationToRawLocations(
        this.uiSourceCode,
        uiLocation.lineNumber,
        uiLocation.columnNumber
      );
      return rawLocations[0] ?? null;
    };
    dialog4.onFinish = async (result) => {
      this.activeBreakpointDialog = null;
      this.#activeBreakpointEditRequest = void 0;
      dialog4.detach();
      editor.dispatch({ effects: compartment.reconfigure([]) });
      if (!result.committed) {
        BreakpointsSidebarController.instance().breakpointEditFinished(breakpoint, false);
        return;
      }
      BreakpointsSidebarController.instance().breakpointEditFinished(breakpoint, oldCondition !== result.condition);
      if (breakpoint) {
        breakpoint.setCondition(result.condition, result.isLogpoint);
      } else if (location) {
        await this.setBreakpoint(
          location.lineNumber,
          location.columnNumber,
          result.condition,
          /* enabled */
          true,
          result.isLogpoint
        );
      } else {
        await this.createNewBreakpoint(
          line,
          result.condition,
          /* enabled */
          true,
          result.isLogpoint
        );
      }
    };
    dialog4.markAsExternallyManaged();
    dialog4.performUpdate();
    const decorationFragment = document.createDocumentFragment();
    renderBreakpointEditDialogHost({ dialog: dialog4 }, void 0, decorationFragment);
    const decorationElement = decorationFragment.firstElementChild;
    editor.dispatch({
      effects: CodeMirror4.StateEffect.appendConfig.of(compartment.of(CodeMirror4.EditorView.decorations.of(
        CodeMirror4.Decoration.set([CodeMirror4.Decoration.widget({
          block: true,
          widget: new class extends CodeMirror4.WidgetType {
            toDOM() {
              return decorationElement;
            }
          }(),
          side: 1
        }).range(line.to)])
      )))
    });
    dialog4.element.addEventListener("blur", async (event) => {
      if (!event.relatedTarget || event.relatedTarget && !event.relatedTarget.isSelfOrDescendant(dialog4.element)) {
        this.#scheduledFinishingActiveDialog = true;
        setTimeout(() => {
          if (this.activeBreakpointDialog === dialog4) {
            if (this.#scheduledFinishingActiveDialog) {
              dialog4.saveAndFinish();
              this.#scheduledFinishingActiveDialog = false;
            } else {
              dialog4.focus();
            }
          }
        }, 200);
      }
    }, true);
    dialog4.focus();
    this.activeBreakpointDialog = dialog4;
    this.#activeBreakpointEditRequest = breakpointEditRequest;
    function isSameEditRequest(editA, editB) {
      if (editA.line.number !== editB.line.number) {
        return false;
      }
      if (editA.line.from !== editB.line.from) {
        return false;
      }
      if (editA.line.text !== editB.line.text) {
        return false;
      }
      if (editA.breakpoint !== editB.breakpoint) {
        return false;
      }
      if (editA.location !== editB.location) {
        return false;
      }
      return editA.isLogpoint === editB.isLogpoint;
    }
  }
  // Show widgets with variable's values after lines that mention the
  // variables, if the debugger is paused in this file.
  async updateValueDecorations() {
    if (!this.editor) {
      return;
    }
    const decorations = this.executionLocation ? await this.computeValueDecorations() : null;
    if (!this.editor) {
      return;
    }
    if (decorations || this.editor.state.field(valueDecorations.field).size) {
      this.editor.dispatch({ effects: valueDecorations.update.of(decorations || CodeMirror4.Decoration.none) });
    }
  }
  async #rawLocationToEditorOffset(location, url) {
    const uiLocation = location && await Bindings7.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().rawLocationToUILocation(location);
    if (!uiLocation || uiLocation.uiSourceCode.url() !== url) {
      return null;
    }
    const offset = this.editor?.toOffset(
      this.transformer.uiLocationToEditorLocation(uiLocation.lineNumber, uiLocation.columnNumber)
    );
    return offset ?? null;
  }
  #scopeMappingsCache = new ScopeMappingsCache(this.uiSourceCode);
  /** @returns `null` if the scope mappings can't be used because the file has unsaved edits. */
  #getScopeMappings(debuggableFrame, resolvedScopeChain) {
    const url = this.uiSourceCode.url();
    return this.#scopeMappingsCache.get(
      debuggableFrame,
      () => computeScopeMappings(
        debuggableFrame.sdkFrame,
        (location) => this.#rawLocationToEditorOffset(location, url),
        (line, col) => this.editor?.toOffset(this.transformer.uiLocationToEditorLocation(line, col)) ?? null,
        resolvedScopeChain
      )
    );
  }
  async computeValueDecorations() {
    if (!this.editor) {
      return null;
    }
    if (!Common12.Settings.Settings.instance().resolve(SettingsUI3.SourcesSettings.inlineVariableValuesSettingDescriptor).get()) {
      return null;
    }
    const executionContext = UI11.Context.Context.instance().flavor(SDK9.RuntimeModel.ExecutionContext);
    if (!executionContext) {
      return null;
    }
    const debuggableFrame = UI11.Context.Context.instance().flavor(StackTrace.StackTrace.DebuggableFrameFlavor);
    if (!debuggableFrame) {
      return null;
    }
    const callFrame = debuggableFrame.sdkFrame;
    const url = this.uiSourceCode.url();
    const uiPositionToEditorOffset = (lineNumber, columnNumber) => this.editor?.toOffset(this.transformer.uiLocationToEditorLocation(lineNumber, columnNumber)) ?? null;
    const scopeChain = await this.#scopeChainResolver.resolveScopeChain(callFrame);
    const localOriginalScope = scopeChain.find((s) => s instanceof SDK9.SourceMapScopeChainEntry.SourceMapScopeChainEntry && s.type() === Debugger.ScopeType.Local)?.originalScope();
    const functionOffsetPromise = localOriginalScope ? Promise.resolve(uiPositionToEditorOffset(localOriginalScope.start.line, localOriginalScope.start.column)) : this.#rawLocationToEditorOffset(callFrame.functionLocation(), url);
    const executionOffsetPromise = this.#rawLocationToEditorOffset(callFrame.location(), url);
    const [functionOffset, executionOffset] = await Promise.all([functionOffsetPromise, executionOffsetPromise]);
    if (functionOffset === null || !executionOffset || !this.editor) {
      return null;
    }
    if (functionOffset >= executionOffset || executionOffset - functionOffset > MAX_CODE_SIZE_FOR_VALUE_DECORATIONS) {
      return null;
    }
    while (CodeMirror4.syntaxParserRunning(this.editor.editor)) {
      await new Promise((resolve) => window.requestIdleCallback(resolve));
      if (!this.editor) {
        return null;
      }
      CodeMirror4.ensureSyntaxTree(this.editor.state, executionOffset, 16);
    }
    const variableNames = getVariableNamesByLine(
      this.editor.state,
      functionOffset,
      executionOffset,
      executionOffset,
      Boolean(localOriginalScope)
    );
    if (variableNames.length === 0) {
      return null;
    }
    const scopeMappings = await this.#getScopeMappings(debuggableFrame, scopeChain);
    if (!this.editor || !scopeMappings?.length) {
      return null;
    }
    const variablesByLine = getVariableValuesByLine(scopeMappings, variableNames);
    if (!variablesByLine || !this.editor) {
      return null;
    }
    const decorations = [];
    for (const [line, names] of variablesByLine) {
      const prevLine = variablesByLine.get(line - 1);
      let newNames = prevLine ? Array.from(names).filter((n) => prevLine.get(n[0]) !== n[1]) : Array.from(names);
      if (!newNames.length) {
        continue;
      }
      if (newNames.length > 10) {
        newNames = newNames.slice(0, 10);
      }
      decorations.push(CodeMirror4.Decoration.widget({ widget: new ValueDecoration(newNames), side: 1 }).range(this.editor.state.doc.line(line + 1).to));
    }
    return CodeMirror4.Decoration.set(decorations, true);
  }
  // Highlight the locations the debugger can continue to (when
  // Control is held)
  async showContinueToLocations() {
    this.popoverHelper?.hidePopover();
    const executionContext = UI11.Context.Context.instance().flavor(SDK9.RuntimeModel.ExecutionContext);
    if (!executionContext || !this.editor) {
      return;
    }
    const debuggableFrame = UI11.Context.Context.instance().flavor(StackTrace.StackTrace.DebuggableFrameFlavor);
    if (!debuggableFrame) {
      return;
    }
    const callFrame = debuggableFrame.sdkFrame;
    const start = callFrame.functionLocation() || callFrame.location();
    const debuggerModel = callFrame.debuggerModel;
    const { state } = this.editor;
    const locations = await debuggerModel.getPossibleBreakpoints(start, null, true);
    this.continueToLocations = [];
    let previousCallLine = -1;
    for (const location of locations.reverse()) {
      const editorLocation = this.transformer.uiLocationToEditorLocation(location.lineNumber, location.columnNumber);
      if (previousCallLine === editorLocation.lineNumber && location.type !== Debugger.BreakLocationType.Call || editorLocation.lineNumber >= state.doc.lines) {
        continue;
      }
      const line = state.doc.line(editorLocation.lineNumber + 1);
      const position = Math.min(line.to, line.from + editorLocation.columnNumber);
      let syntaxNode = CodeMirror4.syntaxTree(state).resolveInner(position, 1);
      if (syntaxNode.firstChild || syntaxNode.from < line.from || syntaxNode.to > line.to) {
        continue;
      }
      if (syntaxNode.name === ".") {
        const nextNode = syntaxNode.resolve(syntaxNode.to, 1);
        if (nextNode.firstChild || nextNode.from < line.from || nextNode.to > line.to) {
          continue;
        }
        syntaxNode = nextNode;
      }
      const syntaxType = syntaxNode.name;
      const validKeyword = syntaxType === "this" || syntaxType === "return" || syntaxType === "new" || syntaxType === "break" || syntaxType === "continue";
      if (!validKeyword && !this.isIdentifier(syntaxType)) {
        continue;
      }
      this.continueToLocations.push(
        { from: syntaxNode.from, to: syntaxNode.to, async: false, click: () => location.continueToLocation() }
      );
      if (location.type === Debugger.BreakLocationType.Call) {
        previousCallLine = editorLocation.lineNumber;
      }
      const identifierName = validKeyword ? "" : line.text.slice(syntaxNode.from - line.from, syntaxNode.to - line.from);
      let asyncCall = null;
      if (identifierName === "then" && syntaxNode.parent?.name === "MemberExpression") {
        asyncCall = syntaxNode.parent.parent;
      } else if (identifierName === "setTimeout" || identifierName === "setInterval" || identifierName === "postMessage") {
        asyncCall = syntaxNode.parent;
      }
      if (syntaxType === "new") {
        const callee = syntaxNode.parent?.getChild("Expression");
        if (callee?.name === "VariableName" && state.sliceDoc(callee.from, callee.to) === "Worker") {
          asyncCall = syntaxNode.parent;
        }
      }
      if (asyncCall && (asyncCall.name === "CallExpression" || asyncCall.name === "NewExpression") && location.type === Debugger.BreakLocationType.Call) {
        const firstArg = asyncCall.getChild("ArgList")?.firstChild?.nextSibling;
        let highlightNode;
        if (firstArg?.name === "VariableName") {
          highlightNode = firstArg;
        } else if (firstArg?.name === "ArrowFunction" || firstArg?.name === "FunctionExpression") {
          highlightNode = firstArg.firstChild;
          if (highlightNode?.name === "async") {
            highlightNode = highlightNode.nextSibling;
          }
        }
        if (highlightNode) {
          const isCurrentPosition = this.executionLocation && location.lineNumber === this.executionLocation.lineNumber && location.columnNumber === this.executionLocation.columnNumber;
          this.continueToLocations.push({
            from: highlightNode.from,
            to: highlightNode.to,
            async: true,
            click: () => this.asyncStepIn(location, Boolean(isCurrentPosition))
          });
        }
      }
    }
    const decorations = CodeMirror4.Decoration.set(
      this.continueToLocations.map((loc) => {
        return (loc.async ? asyncContinueToMark : continueToMark).range(loc.from, loc.to);
      }),
      true
    );
    this.editor.dispatch({ effects: continueToMarkers.update.of(decorations) });
  }
  clearContinueToLocations() {
    if (this.editor?.state.field(continueToMarkers.field).size) {
      this.editor.dispatch({ effects: continueToMarkers.update.of(CodeMirror4.Decoration.none) });
    }
  }
  asyncStepIn(location, isCurrentPosition) {
    if (!isCurrentPosition) {
      location.continueToLocation(asyncStepIn);
    } else {
      asyncStepIn();
    }
    function asyncStepIn() {
      location.debuggerModel.scheduleStepIntoAsync();
    }
  }
  fetchBreakpoints() {
    if (!this.editor) {
      return [];
    }
    const { editor } = this;
    const breakpointLocations = this.breakpointManager.breakpointLocationsForUISourceCode(this.uiSourceCode);
    const uniqueBreakpoints = Map.groupBy(breakpointLocations, (loc) => loc.breakpoint);
    const result = [];
    for (const [breakpoint, locations] of uniqueBreakpoints) {
      const closestUILoc = breakpoint.getClosestResolvedLocation() || locations[0].uiLocation;
      const editorLocation = this.transformer.uiLocationToEditorLocation(closestUILoc.lineNumber, closestUILoc.columnNumber);
      result.push({
        position: editor.toOffset(editorLocation),
        breakpoint
      });
    }
    return result;
  }
  lineBreakpoints(line) {
    return this.breakpoints.filter((b) => b.position >= line.from && b.position <= line.to).map((b) => b.breakpoint);
  }
  async linePossibleBreakpoints(line) {
    const start = this.transformer.editorLocationToUILocation(line.number - 1, 0);
    const end = this.transformer.editorLocationToUILocation(
      line.number - 1,
      Math.min(line.length, MAX_POSSIBLE_BREAKPOINT_LINE)
    );
    const range = new TextUtils7.TextRange.TextRange(
      start.lineNumber,
      start.columnNumber || 0,
      end.lineNumber,
      end.columnNumber || 0
    );
    return await this.breakpointManager.possibleBreakpoints(this.uiSourceCode, range);
  }
  // Compute the decorations for existing breakpoints (both on the
  // gutter and inline in the code)
  async computeBreakpointDecoration(state, breakpoints) {
    const decorations = [];
    const gutterMarkers = [];
    const breakpointsByLine = /* @__PURE__ */ new Map();
    const inlineMarkersByLine = /* @__PURE__ */ new Map();
    const possibleBreakpointRequests = [];
    const inlineMarkerPositions = /* @__PURE__ */ new Set();
    const addInlineMarker = (linePos, columnNumber, breakpoint) => {
      let inlineMarkers = inlineMarkersByLine.get(linePos);
      if (!inlineMarkers) {
        inlineMarkers = [];
        inlineMarkersByLine.set(linePos, inlineMarkers);
      }
      inlineMarkers.push({ breakpoint, column: columnNumber });
    };
    for (const { position, breakpoint } of breakpoints) {
      const line = state.doc.lineAt(position);
      let forThisLine = breakpointsByLine.get(line.from);
      if (!forThisLine) {
        forThisLine = [];
        breakpointsByLine.set(line.from, forThisLine);
      }
      if (breakpoint.enabled() && forThisLine.every((b) => !b.enabled())) {
        possibleBreakpointRequests.push(
          this.linePossibleBreakpoints(line).then((locations) => addPossibleBreakpoints(line, locations))
        );
      }
      forThisLine.push(breakpoint);
      if (breakpoint.enabled()) {
        inlineMarkerPositions.add(position);
        addInlineMarker(line.from, position - line.from, breakpoint);
      }
    }
    for (const [lineStart, lineBreakpoints] of breakpointsByLine) {
      const main = lineBreakpoints.sort(mostSpecificBreakpoint)[0];
      let gutterClass = "cm-breakpoint";
      if (!main.enabled()) {
        gutterClass += " cm-breakpoint-disabled";
      }
      if (!main.bound()) {
        gutterClass += " cm-breakpoint-unbound";
      }
      if (main.isLogpoint()) {
        gutterClass += " cm-breakpoint-logpoint";
      } else if (main.condition()) {
        gutterClass += " cm-breakpoint-conditional";
      }
      gutterMarkers.push(new BreakpointGutterMarker(gutterClass, lineStart, main.condition()).range(lineStart));
    }
    const addPossibleBreakpoints = (line, locations) => {
      for (const location of locations) {
        const editorLocation = this.transformer.uiLocationToEditorLocation(location.lineNumber, location.columnNumber);
        if (editorLocation.lineNumber !== line.number - 1) {
          continue;
        }
        const position = Math.min(line.to, line.from + editorLocation.columnNumber);
        if (!inlineMarkerPositions.has(position)) {
          addInlineMarker(line.from, editorLocation.columnNumber, null);
        }
      }
    };
    await Promise.all(possibleBreakpointRequests);
    for (const [linePos, inlineMarkers] of inlineMarkersByLine) {
      if (inlineMarkers.length > 1) {
        for (const { column, breakpoint } of inlineMarkers) {
          const marker = new BreakpointInlineMarker(breakpoint, this);
          decorations.push(CodeMirror4.Decoration.widget({ widget: marker, side: -1 }).range(linePos + column));
        }
      }
    }
    return { content: CodeMirror4.Decoration.set(decorations, true), gutter: CodeMirror4.RangeSet.of(gutterMarkers, true) };
  }
  // If, after editing, the editor is synced again (either by going
  // back to the original document or by saving), we replace any
  // breakpoints the breakpoint manager might have (which point into
  // the old file) with the breakpoints we have, which had their
  // positions tracked through the changes.
  async restoreBreakpointsAfterEditing() {
    const { breakpoints } = this;
    const editor = this.editor;
    this.breakpoints = [];
    await Promise.all(breakpoints.map(async (description) => {
      const { breakpoint, position } = description;
      const condition = breakpoint.condition(), enabled = breakpoint.enabled(), isLogpoint = breakpoint.isLogpoint();
      await breakpoint.remove(false);
      const editorLocation = editor.toLineColumn(position);
      const uiLocation = this.transformer.editorLocationToUILocation(editorLocation.lineNumber, editorLocation.columnNumber);
      await this.setBreakpoint(uiLocation.lineNumber, uiLocation.columnNumber, condition, enabled, isLogpoint);
    }));
  }
  async refreshBreakpoints() {
    if (this.editor) {
      this.breakpoints = this.fetchBreakpoints();
      const forBreakpoints = this.breakpoints;
      const decorations = await this.computeBreakpointDecoration(this.editor.state, forBreakpoints);
      if (this.editor && this.breakpoints === forBreakpoints && (decorations.gutter.size || this.editor.state.field(breakpointMarkers, false)?.gutter.size)) {
        this.editor.dispatch({ effects: setBreakpointDeco.of(decorations) });
      }
    }
  }
  breakpointChange(event) {
    const { uiLocation } = event.data;
    if (uiLocation.uiSourceCode !== this.uiSourceCode || this.muted) {
      return;
    }
    window.clearTimeout(this.refreshBreakpointsTimeout);
    this.refreshBreakpointsTimeout = window.setTimeout(() => this.refreshBreakpoints(), 50);
  }
  onInlineBreakpointMarkerClick(event, breakpoint) {
    event.consume(true);
    if (breakpoint) {
      if (event.shiftKey) {
        breakpoint.setEnabled(!breakpoint.enabled());
      } else {
        void breakpoint.remove(false);
      }
    } else if (this.editor) {
      const editorLocation = this.editor.editor.posAtDOM(event.target);
      const line = this.editor.state.doc.lineAt(editorLocation);
      const uiLocation = this.transformer.editorLocationToUILocation(line.number - 1, editorLocation - line.from);
      void this.setBreakpoint(
        uiLocation.lineNumber,
        uiLocation.columnNumber,
        EMPTY_BREAKPOINT_CONDITION,
        /* enabled */
        true,
        /* isLogpoint */
        false
      );
    }
  }
  onInlineBreakpointMarkerContextMenu(event, breakpoint) {
    event.consume(true);
    const editor = this.editor;
    const position = editor.editor.posAtDOM(event.target);
    const line = editor.state.doc.lineAt(position);
    if (!SourceFrame5.SourceFrame.isBreakableLine(editor.state, line) || // Editing breakpoints only make sense for conditional breakpoints
    // and logpoints.
    !Bindings7.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().supportsConditionalBreakpoints(
      this.uiSourceCode
    )) {
      return;
    }
    const contextMenu = new UI11.ContextMenu.ContextMenu(event);
    if (breakpoint) {
      contextMenu.debugSection().appendItem(i18nString9(UIStrings10.editBreakpoint), () => {
        this.editBreakpointCondition({ line, breakpoint, location: null });
      }, { jslogContext: "edit-breakpoint" });
    } else {
      const uiLocation = this.transformer.editorLocationToUILocation(line.number - 1, position - line.from);
      contextMenu.debugSection().appendItem(i18nString9(UIStrings10.addConditionalBreakpoint), () => {
        this.editBreakpointCondition({ line, breakpoint: null, location: uiLocation, isLogpoint: false });
      }, { jslogContext: "add-cnd-breakpoint" });
      contextMenu.debugSection().appendItem(i18nString9(UIStrings10.addLogpoint), () => {
        this.editBreakpointCondition({ line, breakpoint: null, location: uiLocation, isLogpoint: true });
      }, { jslogContext: "add-logpoint" });
      contextMenu.debugSection().appendItem(
        i18nString9(UIStrings10.neverPauseHere),
        () => this.setBreakpoint(
          uiLocation.lineNumber,
          uiLocation.columnNumber,
          NEVER_PAUSE_HERE_CONDITION,
          /* enabled */
          true,
          /* isLogpoint */
          false
        ),
        { jslogContext: "never-pause-here" }
      );
    }
    void contextMenu.show();
  }
  updateScriptFiles() {
    for (const debuggerModel of SDK9.TargetManager.TargetManager.instance().models(SDK9.DebuggerModel.DebuggerModel)) {
      const scriptFile = Bindings7.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().scriptFile(
        this.uiSourceCode,
        debuggerModel
      );
      if (scriptFile) {
        this.updateScriptFile(debuggerModel);
      }
    }
    this.showSourceMapInfobarIfNeeded();
  }
  updateScriptFile(debuggerModel) {
    this.scriptFileForDebuggerModel.delete(debuggerModel);
    const newScriptFile = Bindings7.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().scriptFile(
      this.uiSourceCode,
      debuggerModel
    );
    if (!newScriptFile) {
      return;
    }
    this.scriptFileForDebuggerModel.set(debuggerModel, newScriptFile);
    void newScriptFile.missingSymbolFiles().then((resources) => {
      if (resources) {
        const details = i18nString9(UIStrings10.debugInfoNotFound, { PH1: newScriptFile.uiSourceCode.url() });
        this.updateMissingDebugInfoInfobar({ resources, details });
      } else {
        this.updateMissingDebugInfoInfobar(null);
      }
    });
  }
  updateMissingDebugInfoInfobar(warning) {
    if (this.missingDebugInfoBar) {
      return;
    }
    if (warning === null) {
      this.removeInfobar(this.missingDebugInfoBar);
      this.missingDebugInfoBar = null;
      return;
    }
    this.missingDebugInfoBar = UI11.Infobar.Infobar.create(UI11.Infobar.Type.ERROR, warning.details, [], void 0, "missing-debug-info");
    if (!this.missingDebugInfoBar) {
      return;
    }
    for (const resource of warning.resources) {
      const pageResourceKey = SDK9.PageResourceLoader.PageResourceLoader.makeExtensionKey(resource.resourceUrl, resource.initiator);
      const onShowRequest = SDK9.PageResourceLoader.PageResourceLoader.instance().getResourcesLoaded().get(pageResourceKey) ? () => {
        void Common12.Revealer.reveal(new SDK9.PageResourceLoader.ResourceKey(pageResourceKey));
      } : void 0;
      const message = i18nString9(UIStrings10.debugFileNotFound, { PH1: Common12.ParsedURL.ParsedURL.extractName(resource.resourceUrl) });
      const fragment = document.createDocumentFragment();
      renderMissingDebugFile({ message, onShowRequest }, void 0, fragment);
      this.missingDebugInfoBar.createDetailsRowMessage(fragment.firstElementChild);
    }
    this.missingDebugInfoBar.setCloseCallback(() => {
      this.removeInfobar(this.missingDebugInfoBar);
      this.missingDebugInfoBar = null;
    });
    this.attachInfobar(this.missingDebugInfoBar);
  }
  scriptHasSourceMap() {
    for (const debuggerModel of SDK9.TargetManager.TargetManager.instance().models(SDK9.DebuggerModel.DebuggerModel)) {
      const scriptFile = Bindings7.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().scriptFile(
        this.uiSourceCode,
        debuggerModel
      );
      if (scriptFile?.hasSourceMapURL()) {
        return true;
      }
    }
    return false;
  }
  getSourceMapResource() {
    const resourceMap = this.loader.getResourcesLoaded();
    for (const [debuggerModel, script] of this.scriptFileForDebuggerModel.entries()) {
      const url = script.script?.sourceMapURL;
      if (url) {
        const initiatorUrl = SDK9.SourceMapManager.SourceMapManager.resolveRelativeSourceURL(
          debuggerModel.target(),
          script.script.sourceURL
        );
        const resolvedUrl = Common12.ParsedURL.ParsedURL.completeURL(initiatorUrl, url);
        if (resolvedUrl) {
          const resource = resourceMap.get(SDK9.PageResourceLoader.PageResourceLoader.makeKey(
            resolvedUrl,
            script.script.createPageResourceLoadInitiator()
          ));
          if (resource) {
            return resource;
          }
        }
      }
    }
    return null;
  }
  showSourceMapInfobarIfNeeded() {
    if (this.sourceMapInfobar) {
      return;
    }
    if (!Common12.Settings.Settings.instance().resolve(SDK9.SDKSettings.jsSourceMapsEnabledSettingDescriptor).get()) {
      return;
    }
    if (!this.scriptHasSourceMap()) {
      return;
    }
    const resource = this.getSourceMapResource();
    if (resource?.success === null) {
      return;
    }
    if (!resource) {
      this.sourceMapInfobar = UI11.Infobar.Infobar.create(
        UI11.Infobar.Type.INFO,
        i18nString9(UIStrings10.sourceMapSkipped),
        [],
        Common12.Settings.Settings.instance().createSetting("source-map-skipped-infobar-disabled", false),
        "source-map-skipped"
      );
      if (!this.sourceMapInfobar) {
        return;
      }
      this.sourceMapInfobar.createDetailsRowMessage(i18nString9(UIStrings10.debuggingPowerReduced));
      this.sourceMapInfobar.createDetailsRowMessage(i18nString9(UIStrings10.reloadForSourceMap));
    } else if (resource.success) {
      this.sourceMapInfobar = UI11.Infobar.Infobar.create(
        UI11.Infobar.Type.INFO,
        i18nString9(UIStrings10.sourceMapLoaded),
        [],
        Common12.Settings.Settings.instance().createSetting("source-map-infobar-disabled", false),
        "source-map-loaded"
      );
      if (!this.sourceMapInfobar) {
        return;
      }
      this.sourceMapInfobar.createDetailsRowMessage(i18nString9(UIStrings10.associatedFilesShouldBeAdded));
      this.sourceMapInfobar.createDetailsRowMessage(i18nString9(UIStrings10.associatedFilesAreAvailable, {
        PH1: String(UI11.ShortcutRegistry.ShortcutRegistry.instance().shortcutTitleForAction("quick-open.show"))
      }));
    } else {
      this.sourceMapInfobar = UI11.Infobar.Infobar.create(
        UI11.Infobar.Type.WARNING,
        i18nString9(UIStrings10.sourceMapFailed),
        [],
        void 0,
        "source-map-failed"
      );
      if (!this.sourceMapInfobar) {
        return;
      }
      this.sourceMapInfobar.createDetailsRowMessage(i18nString9(UIStrings10.debuggingPowerReduced));
      if (resource.errorMessage) {
        this.sourceMapInfobar.createDetailsRowMessage(i18nString9(UIStrings10.errorLoading, {
          PH1: Platform7.StringUtilities.trimMiddle(resource.url, UI11.UIUtils.MaxLengthForDisplayedURLs),
          PH2: resource.errorMessage
        }));
      }
    }
    this.sourceMapInfobar.setCloseCallback(() => {
      this.removeInfobar(this.sourceMapInfobar);
      this.sourceMapInfobar = null;
    });
    this.attachInfobar(this.sourceMapInfobar);
  }
  handleGutterClick(line, event) {
    if (this.muted || event.button !== 0 || event.altKey) {
      return false;
    }
    if (event.metaKey || event.ctrlKey) {
      this.#openEditDialogForLine(line, event.shiftKey);
      return true;
    }
    void this.toggleBreakpoint(line, event.shiftKey);
    return true;
  }
  async toggleBreakpoint(line, onlyDisable) {
    if (this.muted) {
      return;
    }
    if (this.activeBreakpointDialog) {
      this.activeBreakpointDialog.finishEditing(false, "");
    }
    const breakpoints = this.lineBreakpoints(line);
    if (!breakpoints.length) {
      await this.createNewBreakpoint(
        line,
        EMPTY_BREAKPOINT_CONDITION,
        /* enabled */
        true,
        /* isLogpoint */
        false
      );
      return;
    }
    const hasDisabled = breakpoints.some((b) => !b.enabled());
    for (const breakpoint of breakpoints) {
      if (onlyDisable) {
        breakpoint.setEnabled(hasDisabled);
      } else {
        Host5.userMetrics.actionTaken(Host5.UserMetrics.Action.BreakpointRemovedFromGutterToggle);
        void breakpoint.remove(false);
      }
    }
  }
  async defaultBreakpointLocation(line) {
    if (this.executionLocation) {
      const editorExecutionLocation = this.transformer.uiLocationToEditorLocation(
        this.executionLocation.lineNumber,
        this.executionLocation.columnNumber
      );
      if (editorExecutionLocation.lineNumber === line.number - 1) {
        const possibleBreakpoints = await this.linePossibleBreakpoints(line);
        for (const location of possibleBreakpoints) {
          if (location.compareTo(this.executionLocation) === 0) {
            return this.executionLocation;
          }
        }
      }
    }
    return this.transformer.editorLocationToUILocation(line.number - 1);
  }
  async createNewBreakpoint(line, condition, enabled, isLogpoint) {
    if (!this.editor || !SourceFrame5.SourceFrame.isBreakableLine(this.editor.state, line)) {
      return;
    }
    Host5.userMetrics.actionTaken(Host5.UserMetrics.Action.ScriptsBreakpointSet);
    this.#recordSourcesPanelDebuggedMetrics();
    const origin = await this.defaultBreakpointLocation(line);
    await this.setBreakpoint(origin.lineNumber, origin.columnNumber, condition, enabled, isLogpoint);
  }
  async setBreakpoint(lineNumber, columnNumber, condition, enabled, isLogpoint) {
    Common12.Settings.Settings.instance().resolve(SDK9.SDKSettings.breakpointsActiveSettingDescriptor).set(true);
    const bp = await this.breakpointManager.setBreakpoint(
      this.uiSourceCode,
      lineNumber,
      columnNumber,
      condition,
      enabled,
      isLogpoint,
      Breakpoints3.BreakpointManager.BreakpointOrigin.USER_ACTION
    );
    const uiLocation = new Workspace14.UISourceCode.UILocation(this.uiSourceCode, lineNumber, columnNumber);
    const normalizedLocation = await this.breakpointManager.debuggerWorkspaceBinding.normalizeUILocation(uiLocation);
    if (normalizedLocation.id() !== uiLocation.id()) {
      void Common12.Revealer.reveal(normalizedLocation);
    }
    this.breakpointWasSetForTest(lineNumber, columnNumber, condition, enabled);
    if (bp) {
      Badges.UserBadges.instance().recordAction(Badges.BadgeAction.BREAKPOINT_ADDED);
    }
    return bp;
  }
  breakpointWasSetForTest(_lineNumber, _columnNumber, _condition, _enabled) {
  }
  async callFrameChanged() {
    const frameFlavor = UI11.Context.Context.instance().flavor(StackTrace.StackTrace.DebuggableFrameFlavor);
    if (frameFlavor?.frame.uiSourceCode?.canonicalScriptId() === this.uiSourceCode.canonicalScriptId()) {
      const uiLocation = new Workspace14.UISourceCode.UILocation(
        frameFlavor.frame.uiSourceCode,
        frameFlavor.frame.line,
        frameFlavor.frame.column
      );
      this.setExecutionLocation(uiLocation);
      if (frameFlavor.frame.missingDebugInfo) {
        this.updateMissingDebugInfoInfobar(
          convertMissingDebugInfo(frameFlavor.frame.missingDebugInfo, frameFlavor.sdkFrame.functionName)
        );
      } else {
        this.updateMissingDebugInfoInfobar(null);
      }
      this.#recordSourcesPanelDebuggedMetrics();
    } else {
      this.setExecutionLocation(null);
    }
  }
  /**
   * The scope mappings are derived from the resolved scope chain of the selected call frame. Once that is
   * invalidated (e.g. a console evaluation assigned to a variable), recompute them and the inline values.
   */
  #scopeChainInvalidated(event) {
    const frameFlavor = UI11.Context.Context.instance().flavor(StackTrace.StackTrace.DebuggableFrameFlavor);
    if (frameFlavor?.sdkFrame.script !== event.data) {
      return;
    }
    this.#scopeMappingsCache.clear();
    void this.updateValueDecorations();
  }
  setExecutionLocation(executionLocation) {
    if (this.executionLocation === executionLocation || !this.editor) {
      return;
    }
    this.executionLocation = executionLocation;
    if (executionLocation) {
      const editorLocation = this.transformer.uiLocationToEditorLocation(executionLocation.lineNumber, executionLocation.columnNumber);
      const editorPosition = TextEditor3.Position.toOffset(this.editor.state.doc, editorLocation);
      this.editor.dispatch({
        effects: [
          TextEditor3.ExecutionPositionHighlighter.setHighlightedPosition.of(editorPosition)
        ]
      });
      void this.updateValueDecorations();
      if (this.controlDown) {
        void this.showContinueToLocations();
      }
    } else {
      this.editor.dispatch({
        effects: [
          continueToMarkers.update.of(CodeMirror4.Decoration.none),
          valueDecorations.update.of(CodeMirror4.Decoration.none),
          TextEditor3.ExecutionPositionHighlighter.clearHighlightedPosition.of()
        ]
      });
    }
  }
  dispose() {
    this.hideIgnoreListInfobar();
    if (this.missingDebugInfoBar) {
      this.missingDebugInfoBar.dispose();
    }
    if (this.sourceMapInfobar) {
      this.sourceMapInfobar.dispose();
    }
    this.scriptFileForDebuggerModel.clear();
    this.popoverHelper?.hidePopover();
    this.popoverHelper?.dispose();
    this.setExecutionLocation(null);
    this.breakpointManager.removeEventListener(
      Breakpoints3.BreakpointManager.Events.BreakpointAdded,
      this.breakpointChange,
      this
    );
    this.breakpointManager.removeEventListener(
      Breakpoints3.BreakpointManager.Events.BreakpointRemoved,
      this.breakpointChange,
      this
    );
    this.uiSourceCode.removeEventListener(
      Workspace14.UISourceCode.Events.WorkingCopyChanged,
      this.workingCopyChanged,
      this
    );
    this.uiSourceCode.removeEventListener(
      Workspace14.UISourceCode.Events.WorkingCopyCommitted,
      this.workingCopyCommitted,
      this
    );
    this.loader.removeEventListener(SDK9.PageResourceLoader.Events.UPDATE, this.showSourceMapInfobarIfNeeded, this);
    Workspace14.IgnoreListManager.IgnoreListManager.instance().removeChangeListener(this.ignoreListCallback);
    debuggerPluginForUISourceCode.delete(this.uiSourceCode);
    super.dispose();
    window.clearTimeout(this.refreshBreakpointsTimeout);
    this.editor = void 0;
    UI11.Context.Context.instance().removeFlavorChangeListener(
      StackTrace.StackTrace.DebuggableFrameFlavor,
      this.callFrameChanged,
      this
    );
    this.#scopeChainResolver.removeEventListener(
      SourceMapScopes.ScopeChainResolver.Events.SCOPE_CHAIN_INVALIDATED,
      this.#scopeChainInvalidated,
      this
    );
  }
  /**
   * Only records metrics once per DebuggerPlugin instance and must only be
   * called once the content of the UISourceCode is available.
   */
  #recordSourcesPanelDebuggedMetrics() {
    if (this.#sourcesPanelDebuggedMetricsRecorded) {
      return;
    }
    this.#sourcesPanelDebuggedMetricsRecorded = true;
    const mimeType = Common12.ResourceType.ResourceType.mimeFromURL(this.uiSourceCode.url());
    const mediaType = Common12.ResourceType.ResourceType.mediaTypeForMetrics(
      mimeType ?? "",
      this.uiSourceCode.contentType().isFromSourceMap(),
      TextUtils7.TextUtils.isMinified(this.uiSourceCode.content()),
      this.uiSourceCode.url().startsWith("snippet://"),
      this.uiSourceCode.url().startsWith("debugger://")
    );
    Host5.userMetrics.sourcesPanelFileDebugged(mediaType);
  }
};
var BreakpointLocationRevealer = class {
  async reveal(breakpointLocation, omitFocus) {
    const { uiLocation } = breakpointLocation;
    await SourcesPanel.instance().showUILocation(uiLocation, omitFocus);
    const debuggerPlugin = debuggerPluginForUISourceCode.get(uiLocation.uiSourceCode);
    if (debuggerPlugin) {
      debuggerPlugin.editBreakpointLocation(breakpointLocation);
    } else {
      BreakpointsSidebarController.instance().breakpointEditFinished(breakpointLocation.breakpoint, false);
    }
  }
};
async function computeNonBreakableLines(state, transformer, sourceCode) {
  const debuggerWorkspaceBinding = Bindings7.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
  const mappedLines = await debuggerWorkspaceBinding.getMappedLines(sourceCode);
  if (!mappedLines) {
    return [];
  }
  const linePositions = [];
  for (let i = 0; i < state.doc.lines; i++) {
    const { lineNumber } = transformer.editorLocationToUILocation(i, 0);
    if (!mappedLines.has(lineNumber)) {
      linePositions.push(state.doc.line(i + 1).from);
    }
  }
  return linePositions;
}
var setBreakpointDeco = CodeMirror4.StateEffect.define();
var muteBreakpoints = CodeMirror4.StateEffect.define();
function muteGutterMarkers(markers, doc) {
  const newMarkers = [];
  markers.between(0, doc.length, (from, _to, marker) => {
    let className = marker.elementClass;
    if (!/cm-breakpoint-disabled/.test(className)) {
      className += " cm-breakpoint-disabled";
    }
    newMarkers.push(new BreakpointGutterMarker(
      className,
      from,
      marker instanceof BreakpointGutterMarker ? marker.condition : void 0
    ).range(from));
  });
  return CodeMirror4.RangeSet.of(newMarkers, false);
}
var breakpointMarkers = CodeMirror4.StateField.define({
  create() {
    return { content: CodeMirror4.RangeSet.empty, gutter: CodeMirror4.RangeSet.empty };
  },
  update(deco, tr) {
    if (!tr.changes.empty) {
      deco = { content: deco.content.map(tr.changes), gutter: deco.gutter.map(tr.changes) };
    }
    for (const effect of tr.effects) {
      if (effect.is(setBreakpointDeco)) {
        deco = effect.value;
      } else if (effect.is(muteBreakpoints)) {
        deco = { content: CodeMirror4.RangeSet.empty, gutter: muteGutterMarkers(deco.gutter, tr.state.doc) };
      }
    }
    return deco;
  },
  provide: (field) => [
    CodeMirror4.EditorView.decorations.from(field, (deco) => deco.content),
    CodeMirror4.lineNumberMarkers.from(field, (deco) => deco.gutter)
  ]
});
function renderBreakpointInlineMarker(input, _output, target) {
  render8(html10`<span class=${input.className}
                    jslog=${VisualLogging8.breakpointMarker().track({ click: true })}
                    @click=${input.onClick}
                    @contextmenu=${input.onContextMenu}></span>`, target);
}
var BreakpointInlineMarker = class extends CodeMirror4.WidgetType {
  constructor(breakpoint, parent) {
    super();
    this.breakpoint = breakpoint;
    this.parent = parent;
    this.class = "cm-inlineBreakpoint";
    if (breakpoint?.isLogpoint()) {
      this.class += " cm-inlineBreakpoint-logpoint";
    } else if (breakpoint?.condition()) {
      this.class += " cm-inlineBreakpoint-conditional";
    }
    if (!breakpoint?.enabled()) {
      this.class += " cm-inlineBreakpoint-disabled";
    }
  }
  breakpoint;
  parent;
  class;
  eq(other) {
    return other.class === this.class && other.breakpoint === this.breakpoint;
  }
  toDOM() {
    const fragment = document.createDocumentFragment();
    renderBreakpointInlineMarker(
      {
        className: this.class,
        onClick: (event) => {
          this.parent.onInlineBreakpointMarkerClick(event, this.breakpoint);
          event.consume();
        },
        onContextMenu: (event) => {
          this.parent.onInlineBreakpointMarkerContextMenu(event, this.breakpoint);
          event.consume();
        }
      },
      void 0,
      fragment
    );
    return fragment.firstElementChild;
  }
  ignoreEvent() {
    return true;
  }
};
function renderBreakpointGutterMarker(input, _output, target) {
  const lineNumber = html10`<div jslog=${VisualLogging8.breakpointMarker().track({ click: true })}
                               aria-details=${input.tooltipId ?? nothing5}>${input.lineNumber}</div>`;
  render8(input.condition && input.tooltipId ? html10`<div>${lineNumber}<devtools-tooltip id=${input.tooltipId} jslogcontext="breakpoint-tooltip">${input.condition}</devtools-tooltip></div>` : lineNumber, target);
}
var BreakpointGutterMarker = class _BreakpointGutterMarker extends CodeMirror4.GutterMarker {
  constructor(elementClass, position, condition) {
    super();
    this.elementClass = elementClass;
    this.#position = position;
    this.condition = condition;
  }
  elementClass;
  static nextTooltipId = 0;
  #position;
  condition;
  eq(other) {
    return other.elementClass === this.elementClass && other.condition === this.condition;
  }
  toDOM(view) {
    const line = view.state.doc.lineAt(this.#position).number;
    const formatNumber = view.state.facet(SourceFrame5.SourceFrame.LINE_NUMBER_FORMATTER);
    const condition = this.condition;
    const tooltipId = condition ? `cm-breakpoint-tooltip-${_BreakpointGutterMarker.nextTooltipId++}` : void 0;
    const fragment = document.createDocumentFragment();
    renderBreakpointGutterMarker(
      { lineNumber: formatNumber(line, view.state), condition, tooltipId },
      void 0,
      fragment
    );
    return fragment.firstElementChild;
  }
};
function mostSpecificBreakpoint(a, b) {
  if (a.enabled() !== b.enabled()) {
    return a.enabled() ? -1 : 1;
  }
  if (a.bound() !== b.bound()) {
    return a.bound() ? -1 : 1;
  }
  if (Boolean(a.condition()) !== Boolean(b.condition())) {
    return Boolean(a.condition()) ? -1 : 1;
  }
  return 0;
}
function defineStatefulDecoration() {
  const update = CodeMirror4.StateEffect.define();
  const field = CodeMirror4.StateField.define({
    create() {
      return CodeMirror4.Decoration.none;
    },
    update(deco, tr) {
      return tr.effects.reduce((deco2, effect) => effect.is(update) ? effect.value : deco2, deco.map(tr.changes));
    },
    provide: (field2) => CodeMirror4.EditorView.decorations.from(field2)
  });
  return { update, field };
}
var continueToMark = CodeMirror4.Decoration.mark({ class: "cm-continueToLocation" });
var asyncContinueToMark = CodeMirror4.Decoration.mark({ class: "cm-continueToLocation cm-continueToLocation-async" });
var continueToMarkers = defineStatefulDecoration();
var noMarkers = {};
var hasContinueMarkers = {
  class: "cm-hasContinueMarkers"
};
var markIfContinueTo = CodeMirror4.EditorView.contentAttributes.compute([continueToMarkers.field], (state) => {
  return state.field(continueToMarkers.field).size ? hasContinueMarkers : noMarkers;
});
function renderValueDecoration(input, _output, target) {
  const formatter = new ObjectUI.RemoteObjectPreviewFormatter.RemoteObjectPreviewFormatter();
  const renderValue = (value2) => {
    const propertyCount = value2.preview ? value2.preview.properties.length : 0;
    const entryCount = value2.preview?.entries ? value2.preview.entries.length : 0;
    if (value2.preview && propertyCount + entryCount < 10) {
      return html10`<span>${formatter.renderObjectPreview(value2.preview)}</span>`;
    }
    return ObjectUI.ObjectPropertiesSection.renderPropertyValue(
      value2,
      /* wasThrown */
      false,
      /* showPreview */
      false
    );
  };
  render8(html10`<div class="cm-variableValues">${input.pairs.map(([name, value2], index) => html10`${index > 0 ? ", " : nothing5}<span>${name} = ${renderValue(value2)}</span>`)}</div>`, target);
}
var ValueDecoration = class extends CodeMirror4.WidgetType {
  constructor(pairs) {
    super();
    this.pairs = pairs;
  }
  pairs;
  eq(other) {
    return this.pairs.length === other.pairs.length && this.pairs.every((p, i) => p[0] === other.pairs[i][0] && p[1] === other.pairs[i][1]);
  }
  toDOM() {
    const fragment = document.createDocumentFragment();
    renderValueDecoration({ pairs: this.pairs }, void 0, fragment);
    return fragment.firstElementChild;
  }
};
var valueDecorations = defineStatefulDecoration();
function isVariableIdentifierNode(node, doc) {
  switch (node.name) {
    case "VariableName":
    case "VariableDefinition":
    case "Identifier":
    case "Definition":
    case "variableName":
    case "variableName.definition":
      return (node.from === 0 || doc.sliceString(node.from - 1, node.from) !== ".") && doc.sliceString(node.to, node.to + 1) !== "(";
    default:
      return false;
  }
}
function isVariableDefinition(tokenType) {
  return tokenType === "VariableDefinition";
}
function isLetConstDefinition(tokenType) {
  return tokenType === "let" || tokenType === "const";
}
function isScopeNode(tokenType) {
  return tokenType === "Block" || tokenType === "ForSpec";
}
var SiblingScopeVariables = class {
  blockList = /* @__PURE__ */ new Set();
  variables = [];
};
function getVariableNamesByLine(editorState, fromPos, toPos, currentPos, useOriginalScopes = false) {
  const fromLine = editorState.doc.lineAt(fromPos);
  fromPos = Math.min(fromLine.to, fromPos);
  toPos = editorState.doc.lineAt(toPos).from;
  const tree = CodeMirror4.syntaxTree(editorState);
  function isSiblingScopeNode(node) {
    return !useOriginalScopes && isScopeNode(node.name) && (node.to < currentPos || currentPos < node.from);
  }
  const names = [];
  let curLine = fromLine;
  const siblingStack = [];
  let currentLetConstDefinition = null;
  function currentNames() {
    return siblingStack.length ? siblingStack[siblingStack.length - 1].variables : names;
  }
  tree.iterate({
    from: fromPos,
    to: toPos,
    enter: (node) => {
      if (node.from < fromPos) {
        return;
      }
      if (isLetConstDefinition(node.name)) {
        currentLetConstDefinition = node.node.nextSibling;
        return;
      }
      if (isSiblingScopeNode(node)) {
        siblingStack.push(new SiblingScopeVariables());
        return;
      }
      const varName = isVariableIdentifierNode(node, editorState.doc) && editorState.sliceDoc(node.from, node.to);
      if (!varName) {
        return;
      }
      if (currentLetConstDefinition && isVariableDefinition(node.name) && siblingStack.length > 0) {
        siblingStack[siblingStack.length - 1].blockList.add(varName);
        return;
      }
      if (node.from > curLine.to) {
        curLine = editorState.doc.lineAt(node.from);
      }
      currentNames().push({ line: curLine.number - 1, from: node.from, id: varName });
    },
    leave: (node) => {
      if (currentLetConstDefinition === node.node) {
        currentLetConstDefinition = null;
      } else if (isSiblingScopeNode(node)) {
        const topScope = siblingStack.pop();
        const nameList = currentNames();
        for (const token of topScope?.variables ?? []) {
          if (!topScope?.blockList.has(token.id)) {
            nameList.push(token);
          }
        }
      }
    }
  });
  return names;
}
var ScopeMappingsCache = class {
  #uiSourceCode;
  #cached;
  constructor(uiSourceCode) {
    this.#uiSourceCode = uiSourceCode;
  }
  /** @returns the (cached) scope mappings for `frame`, or `null` if the UISourceCode has unsaved edits. */
  get(frame, compute) {
    if (this.#uiSourceCode.isDirty()) {
      return null;
    }
    if (this.#cached?.frame !== frame) {
      this.#cached = { frame, promise: compute() };
    }
    return this.#cached.promise;
  }
  clear() {
    this.#cached = void 0;
  }
};
async function computeScopeMappings(callFrame, rawLocationToEditorOffset, uiPositionToEditorOffset, resolvedScopeChain) {
  const scopeMappings = [];
  const scopeChain = resolvedScopeChain ?? await SourceMapScopes.ScopeChainResolver.ScopeChainResolver.instance().resolveScopeChain(callFrame);
  const activeScopes = new Set(scopeChain.filter((s) => s instanceof SDK9.SourceMapScopeChainEntry.SourceMapScopeChainEntry).map((s) => s.originalScope()));
  const addInactiveChildren = (children) => {
    for (const child of children) {
      if (!activeScopes.has(child)) {
        const scopeStart = uiPositionToEditorOffset?.(child.start.line, child.start.column) ?? null;
        const scopeEnd = uiPositionToEditorOffset?.(child.end.line, child.end.column) ?? null;
        if (scopeStart !== null && scopeEnd !== null && child.variables.length > 0) {
          scopeMappings.push({ scopeStart, scopeEnd, variableMap: new Map(child.variables.map((v) => [v, null])) });
        }
        addInactiveChildren(child.children);
      }
    }
  };
  for (const scope of scopeChain) {
    let scopeStart = null;
    let scopeEnd = null;
    if (scope instanceof SDK9.SourceMapScopeChainEntry.SourceMapScopeChainEntry) {
      const orig = scope.originalScope();
      scopeStart = uiPositionToEditorOffset?.(orig.start.line, orig.start.column) ?? null;
      scopeEnd = uiPositionToEditorOffset?.(orig.end.line, orig.end.column) ?? null;
      addInactiveChildren(orig.children);
    } else {
      scopeStart = await rawLocationToEditorOffset(scope.range()?.start ?? null);
      scopeEnd = await rawLocationToEditorOffset(scope.range()?.end ?? null);
    }
    if (scopeStart === null || scopeEnd === null) {
      break;
    }
    const { properties } = await scope.object().getAllProperties(false, true);
    if (!properties || properties.length > MAX_PROPERTIES_IN_SCOPE_FOR_VALUE_DECORATIONS) {
      break;
    }
    const variableMap = new Map(properties.map((p) => [p.name, p.value ?? null]));
    scopeMappings.push({ scopeStart, scopeEnd, variableMap });
    if (scope.type() === Debugger.ScopeType.Local && !(scope instanceof SDK9.SourceMapScopeChainEntry.SourceMapScopeChainEntry)) {
      break;
    }
  }
  return scopeMappings;
}
function findVariableInScopeMappings(name, pos, scopeMappings) {
  for (const scope of scopeMappings) {
    if (pos < scope.scopeStart || pos >= scope.scopeEnd) {
      continue;
    }
    if (scope.variableMap.has(name)) {
      return { found: true, value: scope.variableMap.get(name) ?? null };
    }
  }
  return { found: false, value: null };
}
function getVariableValuesByLine(scopeMappings, variableNames) {
  const namesPerLine = /* @__PURE__ */ new Map();
  for (const { line, from, id } of variableNames) {
    const varValue = findVariableInScopeMappings(id, from, scopeMappings).value;
    if (!varValue) {
      continue;
    }
    let names = namesPerLine.get(line);
    if (!names) {
      names = /* @__PURE__ */ new Map();
      namesPerLine.set(line, names);
    }
    names.set(id, varValue);
  }
  return namesPerLine;
}
function computePopoverHighlightRange(state, mimeType, cursorPos) {
  const { main } = state.selection;
  if (!main.empty) {
    if (cursorPos < main.from || main.to < cursorPos) {
      return null;
    }
    return { from: main.from, to: main.to, containsSideEffects: false };
  }
  const tree = CodeMirror4.ensureSyntaxTree(state, cursorPos, 5 * 1e3);
  if (!tree) {
    return null;
  }
  const node = tree.resolveInner(cursorPos, 1);
  if (node.firstChild) {
    return null;
  }
  switch (mimeType) {
    case "application/wasm": {
      if (node.name !== "Identifier") {
        return null;
      }
      const controlInstructions = ["block", "loop", "if", "else", "end", "br", "br_if", "br_table"];
      for (let parent = node.parent; parent; parent = parent.parent) {
        if (parent.name === "App") {
          const firstChild = parent.firstChild;
          const opName = firstChild?.name === "Keyword" && state.sliceDoc(firstChild.from, firstChild.to);
          if (opName && controlInstructions.includes(opName)) {
            return null;
          }
        }
      }
      return { from: node.from, to: node.to, containsSideEffects: false };
    }
    case "text/html":
    case "text/javascript":
    case "text/jsx":
    case "text/typescript":
    case "text/typescript-jsx": {
      let current = node;
      while (current && current.name !== "this" && current.name !== "VariableDefinition" && current.name !== "VariableName" && current.name !== "MemberExpression" && !(current.name === "PropertyName" && current.parent?.name === "PatternProperty" && current.nextSibling?.name !== ":") && !(current.name === "PropertyDefinition" && current.parent?.name === "Property" && current.nextSibling?.name !== ":")) {
        current = current.parent;
      }
      if (!current) {
        return null;
      }
      return { from: current.from, to: current.to, containsSideEffects: containsSideEffects(state.doc, current) };
    }
    default: {
      if (node.to - node.from > 50 || /[^\w_\-$]/.test(state.sliceDoc(node.from, node.to)) || state.sliceDoc(node.from - 1, node.from) === "." || state.sliceDoc(node.from - 2, node.from) === "->") {
        return null;
      }
      return { from: node.from, to: node.to, containsSideEffects: false };
    }
  }
}
function containsSideEffects(doc, root) {
  let containsSideEffects2 = false;
  root.toTree().iterate({
    enter(node) {
      switch (node.name) {
        case "AssignmentExpression":
        case "CallExpression":
        case "NewExpression":
        case "TaggedTemplateExpression":
        case "DynamicImport": {
          containsSideEffects2 = true;
          return false;
        }
        case "UnaryExpression": {
          const text = doc.sliceString(root.from + node.from, root.from + node.to).trim();
          if (text.startsWith("delete")) {
            containsSideEffects2 = true;
            return false;
          }
          break;
        }
        case "ArithOp": {
          const op = doc.sliceString(root.from + node.from, root.from + node.to);
          if (op === "++" || op === "--") {
            containsSideEffects2 = true;
            return false;
          }
          break;
        }
      }
      return true;
    }
  });
  return containsSideEffects2;
}
var evalExpressionMark = CodeMirror4.Decoration.mark({ class: "cm-evaluatedExpression" });
var evalExpression = defineStatefulDecoration();
var theme3 = CodeMirror4.EditorView.baseTheme({
  "&.source-frame-debugger-script": {
    backgroundColor: "rgb(255 255 194 / 50%)"
  },
  "&dark.source-frame-debugger-script": {
    backgroundColor: "rgb(61 61 0 / 50%)"
  },
  ".cm-line::selection": {
    backgroundColor: "transparent",
    color: "currentColor"
  },
  ".cm-gutters .cm-gutter.cm-lineNumbers .cm-gutterElement": {
    "&:hover, &.cm-breakpoint": {
      borderStyle: "solid",
      borderWidth: "1px 4px 1px 1px",
      marginRight: "-4px",
      paddingLeft: "8px",
      // Make sure text doesn't move down due to the border above it.
      lineHeight: "calc(1.2em - 2px)",
      position: "relative"
    },
    "&:hover": {
      WebkitBorderImage: lineNumberArrow("#ebeced", "#ebeced")
    },
    "&.cm-breakpoint": {
      color: "#fff",
      WebkitBorderImage: lineNumberArrow("#4285f4", "#1a73e8")
    },
    "&.cm-breakpoint-conditional": {
      WebkitBorderImage: lineNumberArrow("#f29900", "#e37400"),
      "&::before": {
        content: '"?"',
        position: "absolute",
        top: 0,
        left: "1px"
      }
    },
    "&.cm-breakpoint-logpoint": {
      WebkitBorderImage: lineNumberArrow("#f439a0", "#d01884"),
      "&::before": {
        content: '"\u2025"',
        position: "absolute",
        top: "-3px",
        left: "1px"
      }
    }
  },
  "&dark .cm-gutters .cm-gutter.cm-lineNumbers .cm-gutterElement": {
    "&:hover": {
      WebkitBorderImage: lineNumberArrow("#3c4043", "#3c4043")
    },
    "&.cm-breakpoint": {
      WebkitBorderImage: lineNumberArrow("#5186EC", "#1a73e8")
    },
    "&.cm-breakpoint-conditional": {
      WebkitBorderImage: lineNumberArrow("#e9a33a", "#e37400")
    },
    "&.cm-breakpoint-logpoint": {
      WebkitBorderImage: lineNumberArrow("#E54D9B", "#d01884")
    }
  },
  ":host-context(.breakpoints-deactivated) & .cm-gutters .cm-gutter.cm-lineNumbers .cm-gutterElement.cm-breakpoint, .cm-gutters .cm-gutter.cm-lineNumbers .cm-gutterElement.cm-breakpoint-disabled": {
    color: "#1a73e8",
    WebkitBorderImage: lineNumberArrow("#d9e7fd", "#1a73e8"),
    "&.cm-breakpoint-conditional": {
      color: "#e37400",
      WebkitBorderImage: lineNumberArrow("#fcebcc", "#e37400")
    },
    "&.cm-breakpoint-logpoint": {
      color: "#d01884",
      WebkitBorderImage: lineNumberArrow("#fdd7ec", "#f439a0")
    }
  },
  ":host-context(.breakpoints-deactivated) &dark .cm-gutters .cm-gutter.cm-lineNumbers .cm-gutterElement.cm-breakpoint, &dark .cm-gutters .cm-gutter.cm-lineNumbers .cm-gutterElement.cm-breakpoint-disabled": {
    WebkitBorderImage: lineNumberArrow("#2a384e", "#1a73e8"),
    "&.cm-breakpoint-conditional": {
      WebkitBorderImage: lineNumberArrow("#4d3c1d", "#e37400")
    },
    "&.cm-breakpoint-logpoint": {
      WebkitBorderImage: lineNumberArrow("#4e283d", "#f439a0")
    }
  },
  ".cm-inlineBreakpoint": {
    cursor: "pointer",
    position: "relative",
    top: "1px",
    content: inlineBreakpointArrow("#4285F4", "#1A73E8"),
    height: "10px",
    "&.cm-inlineBreakpoint-conditional": {
      content: inlineConditionalBreakpointArrow("#F29900", "#E37400")
    },
    "&.cm-inlineBreakpoint-logpoint": {
      content: inlineLogpointArrow("#F439A0", "#D01884")
    }
  },
  "&dark .cm-inlineBreakpoint": {
    content: inlineBreakpointArrow("#5186EC", "#1A73E8"),
    "&.cm-inlineBreakpoint-conditional": {
      content: inlineConditionalBreakpointArrow("#e9a33a", "#E37400")
    },
    "&.cm-inlineBreakpoint-logpoint": {
      content: inlineLogpointArrow("#E54D9B", "#D01884")
    }
  },
  ":host-context(.breakpoints-deactivated) & .cm-inlineBreakpoint, .cm-inlineBreakpoint-disabled": {
    content: inlineBreakpointArrow("#4285F4", "#1A73E8", "0.2"),
    "&.cm-inlineBreakpoint-conditional": {
      content: inlineConditionalBreakpointArrow("#F9AB00", "#E37400", "0.2")
    },
    "&.cm-inlineBreakpoint-logpoint": {
      content: inlineLogpointArrow("#F439A0", "#D01884", "0.2")
    }
  },
  ".cm-executionLine": {
    backgroundColor: "var(--sys-color-yellow-container)",
    outline: "1px solid var(--sys-color-yellow-outline)",
    ".cm-hasContinueMarkers &": {
      backgroundColor: "transparent"
    },
    "&.cm-highlightedLine": {
      animation: "cm-fading-highlight-execution 2s 0s"
    },
    "&.cm-line::selection, &.cm-line ::selection": {
      backgroundColor: "var(--sys-color-tonal-container) !important"
    }
  },
  ".cm-executionToken": {
    backgroundColor: "var(--sys-color-state-focus-select)"
  },
  "@keyframes cm-fading-highlight-execution": {
    from: {
      backgroundColor: "var(--sys-color-tonal-container)"
    },
    to: {
      backgroundColor: "var(--sys-color-yellow-container)"
    }
  },
  ".cm-continueToLocation": {
    cursor: "pointer",
    backgroundColor: "var(--color-continue-to-location)",
    "&:hover": {
      backgroundColor: "var(--color-continue-to-location-hover)",
      border: "1px solid var(--color-continue-to-location-hover-border)",
      margin: "0 -1px"
    },
    "&.cm-continueToLocation-async": {
      backgroundColor: "var(--color-continue-to-location-async)",
      "&:hover": {
        backgroundColor: "var(--color-continue-to-location-async-hover)",
        border: "1px solid var(--color-continue-to-location-async-hover-border)",
        margin: "0 -1px"
      }
    }
  },
  ".cm-evaluatedExpression": {
    backgroundColor: "var(--color-evaluated-expression)",
    border: "1px solid var(--color-evaluated-expression-border)",
    margin: "0 -1px"
  },
  ".cm-variableValues": {
    display: "inline",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    maxWidth: "1000px",
    opacity: "80%",
    backgroundColor: "var(--color-variable-values)",
    marginLeft: "10px",
    padding: "0 5px",
    userSelect: "text",
    ".cm-executionLine &": {
      backgroundColor: "transparent",
      opacity: "50%"
    }
  }
});
function lineNumberArrow(color, outline2) {
  return `url('data:image/svg+xml,<svg height="11" width="26" xmlns="http://www.w3.org/2000/svg"><path d="M22.8.5l2.7 5-2.7 5H.5V.5z" fill="${encodeURIComponent(color)}" stroke="${encodeURIComponent(outline2)}"/></svg>') 1 3 1 1`;
}
function inlineBreakpointArrow(color, outline2, opacity = "1") {
  return `url('data:image/svg+xml,<svg width="11" height="12" viewBox="0 0 11 12" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M0.5 0.5H5.80139C6.29382 0.5 6.7549 0.741701 7.03503 1.14669L10.392 6L7.03503 10.8533C6.7549 11.2583 6.29382 11.5 5.80139 11.5H0.5V0.5Z" fill="${encodeURIComponent(
    color
  )}" stroke="${encodeURIComponent(outline2)}" fill-opacity="${encodeURIComponent(opacity)}"/></svg>')`;
}
function inlineConditionalBreakpointArrow(color, outline2, opacity = "1") {
  return `url('data:image/svg+xml,<svg width="11" height="12" viewBox="0 0 11 12" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M0.5 0.5H5.80139C6.29382 0.5 6.75489 0.741701 7.03503 1.14669L10.392 6L7.03503 10.8533C6.75489 11.2583 6.29382 11.5 5.80138 11.5H0.5V0.5Z" fill="${encodeURIComponent(color)}" fill-opacity="${encodeURIComponent(opacity)}" stroke="${encodeURIComponent(
    outline2
  )}"/><path d="M3.51074 7.75635H4.68408V9H3.51074V7.75635ZM4.68408 7.23779H3.51074V6.56104C3.51074 6.271 3.55615 6.02344 3.64697 5.81836C3.73779 5.61328 3.90039 5.39648 4.13477 5.16797L4.53027 4.77686C4.71484 4.59814 4.83936 4.4502 4.90381 4.33301C4.97119 4.21582 5.00488 4.09424 5.00488 3.96826C5.00488 3.77197 4.9375 3.62402 4.80273 3.52441C4.66797 3.4248 4.46582 3.375 4.19629 3.375C3.9502 3.375 3.69238 3.42773 3.42285 3.5332C3.15625 3.63574 2.88232 3.78955 2.60107 3.99463V2.81689C2.88818 2.65283 3.17822 2.52979 3.47119 2.44775C3.76709 2.36279 4.06299 2.32031 4.35889 2.32031C4.95068 2.32031 5.41504 2.45801 5.75195 2.7334C6.08887 3.00879 6.25732 3.38818 6.25732 3.87158C6.25732 4.09424 6.20752 4.30225 6.10791 4.49561C6.0083 4.68604 5.8208 4.91602 5.54541 5.18555L5.15869 5.56348C4.95947 5.75684 4.83203 5.91504 4.77637 6.03809C4.7207 6.16113 4.69287 6.31201 4.69287 6.49072C4.69287 6.51709 4.69141 6.54785 4.68848 6.58301C4.68848 6.61816 4.68701 6.65625 4.68408 6.69727V7.23779Z" fill="white"/></svg>')`;
}
function inlineLogpointArrow(color, outline2, opacity = "1") {
  return `url('data:image/svg+xml,<svg width="11" height="12" viewBox="0 0 11 12" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M0.5 0.5H5.80139C6.29382 0.5 6.7549 0.741701 7.03503 1.14669L10.392 6L7.03503 10.8533C6.7549 11.2583 6.29382 11.5 5.80139 11.5H0.5V0.5Z" fill="${encodeURIComponent(color)}" stroke="${encodeURIComponent(outline2)}" fill-opacity="${encodeURIComponent(
    opacity
  )}"/><circle cx="3" cy="6" r="1" fill="white"/><circle cx="7" cy="6" r="1" fill="white"/></svg>')`;
}

// ../../front_end/panels/sources/ProfilePlugin.ts
import * as i18n21 from "../../core/i18n/i18n.js";
import * as Platform8 from "../../core/platform/platform.js";
import * as Workspace16 from "../../models/workspace/workspace.js";
import * as CodeMirror5 from "../../third_party/codemirror.next/codemirror.next.js";
import { html as html11, render as render9 } from "../../ui/lit/lit.js";
var UIStrings11 = {
  /**
   * @description The millisecond unit.
   */
  ms: "ms"
};
var str_11 = i18n21.i18n.registerUIStrings("panels/sources/ProfilePlugin.ts", UIStrings11);
var i18nString10 = i18n21.i18n.getLocalizedString.bind(void 0, str_11);
function renderPerformanceMarker(input, _output, target) {
  render9(html11`
    <div class="cm-profileMarker"
         style="background-color: hsla(44, 100%, 50%, ${input.intensity.toFixed(3)})">
      ${input.value.toFixed(1)}
      <span class="cm-units">${i18nString10(UIStrings11.ms)}</span>
    </div>`, target);
}
var PerformanceMarker = class extends CodeMirror5.GutterMarker {
  constructor(value2) {
    super();
    this.value = value2;
  }
  value;
  eq(other) {
    return this.value === other.value;
  }
  toDOM() {
    const fragment = document.createDocumentFragment();
    const intensity = Platform8.NumberUtilities.clamp(Math.log10(1 + 10 * this.value) / 5, 0.02, 1);
    renderPerformanceMarker({ value: this.value, intensity }, void 0, fragment);
    return fragment.firstElementChild;
  }
};
function markersFromProfileData(map, state) {
  const markers = [];
  const aggregatedByLine = /* @__PURE__ */ new Map();
  for (const [line, value2] of map) {
    if (line <= state.doc.lines) {
      for (const [, data] of value2) {
        aggregatedByLine.set(line, (aggregatedByLine.get(line) || 0) + data);
      }
    }
  }
  for (const [line, value2] of aggregatedByLine) {
    const { from } = state.doc.line(line);
    markers.push(new PerformanceMarker(value2).range(from));
  }
  return CodeMirror5.RangeSet.of(markers, true);
}
var PerformanceProfilePlugin = class extends Plugin {
  updateEffect = CodeMirror5.StateEffect.define();
  field;
  gutter;
  compartment = new CodeMirror5.Compartment();
  #transformer;
  constructor(uiSourceCode, transformer) {
    super(uiSourceCode);
    this.field = CodeMirror5.StateField.define({
      create() {
        return CodeMirror5.RangeSet.empty;
      },
      update: (markers, tr) => {
        return tr.effects.reduce((markers2, effect) => {
          return effect.is(this.updateEffect) ? markersFromProfileData(effect.value, tr.state) : markers2;
        }, markers.map(tr.changes));
      }
    });
    this.gutter = CodeMirror5.gutter({
      markers: (view) => view.state.field(this.field),
      class: `cm-${Workspace16.UISourceCode.DecoratorType.PERFORMANCE}Gutter`
    });
    this.#transformer = transformer;
  }
  static accepts(uiSourceCode) {
    return uiSourceCode.contentType().hasScripts();
  }
  #getLineMap() {
    const uiSourceCodeProfileMap = this.uiSourceCode.getDecorationData(Workspace16.UISourceCode.DecoratorType.PERFORMANCE);
    if (!uiSourceCodeProfileMap) {
      return void 0;
    }
    return Workspace16.UISourceCode.createMappedProfileData(uiSourceCodeProfileMap, (line, column) => {
      const editorLocation = this.#transformer.uiLocationToEditorLocation(line, column);
      return [editorLocation.lineNumber, editorLocation.columnNumber];
    });
  }
  editorExtension() {
    const map = this.#getLineMap();
    return this.compartment.of(
      !map ? [] : [this.field.init((state) => markersFromProfileData(map, state)), this.gutter, theme4]
    );
  }
  decorationChanged(type, editor) {
    const installed = Boolean(editor.state.field(this.field, false));
    const map = this.#getLineMap();
    if (!map) {
      if (installed) {
        editor.dispatch({ effects: this.compartment.reconfigure([]) });
      }
    } else if (!installed) {
      editor.dispatch({
        effects: this.compartment.reconfigure(
          [this.field.init((state) => markersFromProfileData(map, state)), this.gutter, theme4]
        )
      });
    } else {
      editor.dispatch({ effects: this.updateEffect.of(map) });
    }
  }
};
var theme4 = CodeMirror5.EditorView.baseTheme({
  ".cm-line::selection": {
    backgroundColor: "transparent",
    color: "currentColor"
  },
  ".cm-performanceGutter": {
    width: "60px",
    backgroundColor: "var(--sys-color-cdt-base-container)",
    marginLeft: "3px"
  },
  ".cm-profileMarker": {
    textAlign: "right",
    paddingRight: "3px"
  },
  ".cm-profileMarker .cm-units": {
    color: "var(--sys-color-token-subtle)",
    fontSize: "75%",
    marginLeft: "3px"
  }
});

// ../../front_end/panels/sources/ResourceOriginPlugin.ts
var ResourceOriginPlugin_exports = {};
__export(ResourceOriginPlugin_exports, {
  ResourceOriginPlugin: () => ResourceOriginPlugin
});
import * as i18n23 from "../../core/i18n/i18n.js";
import * as Bindings8 from "../../models/bindings/bindings.js";
import * as uiI18n2 from "../../ui/i18n/i18n.js";
import * as Components from "../../ui/legacy/components/utils/utils.js";
import { html as html12, nothing as nothing6 } from "../../ui/lit/lit.js";
var UIStrings12 = {
  /**
   * @description Text in the bottom toolbar of the Sources panel that lists the source mapped origin scripts.
   * @example {bundle.min.js} PH1
   */
  fromS: "(From {PH1})",
  /**
   * @description Tooltip text for links in the bottom toolbar of the Sources panel that point to source mapped scripts.
   * @example {bundle.min.js} PH1
   */
  sourceMappedFromS: "(Source mapped from {PH1})"
};
var str_12 = i18n23.i18n.registerUIStrings("panels/sources/ResourceOriginPlugin.ts", UIStrings12);
var i18nString11 = i18n23.i18n.getLocalizedString.bind(void 0, str_12);
var ResourceOriginPlugin = class extends Plugin {
  #linkifier = new Components.Linkifier.Linkifier();
  static accepts(uiSourceCode) {
    const contentType = uiSourceCode.contentType();
    return contentType.hasScripts() || contentType.isFromSourceMap();
  }
  rightToolbarItems() {
    const debuggerWorkspaceBinding = Bindings8.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
    if (this.uiSourceCode.contentType().isFromSourceMap()) {
      const links = [];
      for (const script of debuggerWorkspaceBinding.scriptsForUISourceCode(this.uiSourceCode)) {
        const uiSourceCode = debuggerWorkspaceBinding.uiSourceCodeForScript(script);
        if (!uiSourceCode) {
          continue;
        }
        const url = uiSourceCode.url();
        const text = Bindings8.ResourceUtils.displayNameForURL(url);
        const title = i18nString11(UIStrings12.sourceMappedFromS, { PH1: text });
        const link = Components.Linkifier.Linkifier.linkifyRevealable(
          uiSourceCode,
          text,
          url,
          title,
          void 0,
          "original-script-location"
        );
        link.tabIndex = 0;
        links.push(link);
      }
      for (const originURL of Bindings8.SASSSourceMapping.SASSSourceMapping.uiSourceOrigin(this.uiSourceCode)) {
        links.push(Components.Linkifier.Linkifier.renderLinkifiedUrl(originURL, { tabStop: true }));
      }
      if (links.length === 0) {
        return [];
      }
      const linksTemplate = html12`<span>${links.map((link, index) => html12`${index > 0 ? ", " : nothing6}${link}`)}</span>`;
      return [
        html12`<div class="toolbar-item">${uiI18n2.getFormatLocalizedStringTemplate(str_12, UIStrings12.fromS, { PH1: linksTemplate })}</div>`
      ];
    }
    for (const script of debuggerWorkspaceBinding.scriptsForUISourceCode(this.uiSourceCode)) {
      if (script.originStackTrace?.callFrames.length) {
        const link = this.#linkifier.linkifyStackTraceTopFrame(script.debuggerModel.target(), script.originStackTrace);
        link.tabIndex = 0;
        return [
          html12`<div class="toolbar-item">${uiI18n2.getFormatLocalizedStringTemplate(str_12, UIStrings12.fromS, { PH1: link })}</div>`
        ];
      }
    }
    return [];
  }
  dispose() {
    this.#linkifier.dispose();
  }
};

// ../../front_end/panels/sources/SnippetsPlugin.ts
var SnippetsPlugin_exports = {};
__export(SnippetsPlugin_exports, {
  SnippetsPlugin: () => SnippetsPlugin
});
import "../../ui/kit/kit.js";
import * as Host6 from "../../core/host/host.js";
import * as i18n25 from "../../core/i18n/i18n.js";
import * as Buttons7 from "../../ui/components/buttons/buttons.js";
import * as TextEditor4 from "../../ui/components/text_editor/text_editor.js";
import * as UI12 from "../../ui/legacy/legacy.js";
import { html as html13 } from "../../ui/lit/lit.js";
import * as Snippets3 from "../snippets/snippets.js";
var { bindToAction: bindToAction2 } = UI12.UIUtils;
var UIStrings13 = {
  /**
   * @description Text in Snippets plugin of the Sources panel.
   */
  enter: "\u2318+Enter",
  /**
   * @description Text in Snippets plugin of the Sources panel.
   */
  ctrlenter: "Ctrl+Enter"
};
var str_13 = i18n25.i18n.registerUIStrings("panels/sources/SnippetsPlugin.ts", UIStrings13);
var i18nString12 = i18n25.i18n.getLocalizedString.bind(void 0, str_13);
var SnippetsPlugin = class extends Plugin {
  static accepts(uiSourceCode) {
    return Snippets3.ScriptSnippetFileSystem.isSnippetsUISourceCode(uiSourceCode);
  }
  rightToolbarItems() {
    const action4 = UI12.ActionRegistry.ActionRegistry.instance().getAction("debugger.run-snippet");
    const text = Host6.Platform.isMac() ? i18nString12(UIStrings13.enter) : i18nString12(UIStrings13.ctrlenter);
    return [html13`<devtools-button
      class="toolbar-button"
      title=${action4.title()}
      aria-label=${action4.title()}
      .iconName=${"play"}
      .variant=${Buttons7.Button.Variant.TEXT}
      .reducedFocusRing=${true}
      ${bindToAction2("debugger.run-snippet")}
    >${text}</devtools-button>`];
  }
  editorExtension() {
    return TextEditor4.JavaScript.completion();
  }
};

// gen/front_end/panels/sources/uiSourceCodeFramePopover.css.js
var uiSourceCodeFramePopover_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .text-editor-messages-description-container {
    display: grid;
    grid-template-columns: auto 1fr;
    column-gap: var(--sys-size-3);
    align-items: center;
  }

  .text-editor-row-message {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
  }

  .text-editor-row-message-icon,
  .text-editor-row-message-repeat-count {
    justify-self: center;
  }
}

/*# sourceURL=${import.meta.resolve("./uiSourceCodeFramePopover.css")} */`;

// ../../front_end/panels/sources/UISourceCodeFrame.ts
var { styleMap } = Directives3;
var UIStrings14 = {
  /**
   * @description Title of the format button
   */
  format: "Format"
};
var str_14 = i18n27.i18n.registerUIStrings("panels/sources/UISourceCodeFrame.ts", UIStrings14);
var i18nString13 = i18n27.i18n.getLocalizedString.bind(void 0, str_14);
var UISourceCodeFrameBase = Common13.ObjectWrapper.eventMixin(
  SourceFrame7.SourceFrame.SourceFrameImpl
);
var UISourceCodeFrame = class _UISourceCodeFrame extends UISourceCodeFrameBase {
  #uiSourceCode;
  #muteSourceCodeEvents = false;
  // The UISourceCode whose content is currently in the text editor. Lags behind #uiSourceCode
  // while setUISourceCode swaps in the new content.
  #displayedUISourceCode;
  #persistenceBinding;
  #uiSourceCodeEventListeners = [];
  #messageAndDecorationListeners = [];
  #boundOnBindingChanged;
  // The active plugins. These are created in setContent, and
  // recreated when the binding changes
  // Used in web tests
  plugins = [];
  #pluginEventListeners = [];
  #errorPopoverHelper;
  #sourcesPanelOpenedMetricsRecorded = false;
  constructor(uiSourceCode) {
    super(() => this.workingCopy());
    this.#uiSourceCode = uiSourceCode;
    this.#displayedUISourceCode = uiSourceCode;
    this.#persistenceBinding = Persistence6.Persistence.PersistenceImpl.instance().binding(uiSourceCode);
    this.#boundOnBindingChanged = this.onBindingChanged.bind(this);
    Common13.Settings.Settings.instance().resolve(Persistence6.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor).addChangeListener(this.onNetworkPersistenceChanged, this);
    this.#errorPopoverHelper = new UI13.PopoverHelper.PopoverHelper(
      this.textEditor.editor.contentDOM,
      this.getErrorPopoverContent.bind(this),
      "sources.error"
    );
    this.#errorPopoverHelper.setTimeout(100, 100);
    this.initializeUISourceCode();
  }
  async workingCopy() {
    if (this.#uiSourceCode.isDirty()) {
      return this.#uiSourceCode.workingCopyContentData();
    }
    return await this.#uiSourceCode.requestContentData();
  }
  editorConfiguration(doc) {
    return [
      super.editorConfiguration(doc),
      rowMessages(this.allMessages()),
      TextEditor5.Config.sourcesWordWrap.instance(),
      // Inject editor extensions from plugins
      pluginCompartment.of(this.plugins.map((plugin) => plugin.editorExtension()))
    ];
  }
  onFocus() {
    super.onFocus();
    UI13.Context.Context.instance().setFlavor(_UISourceCodeFrame, this);
  }
  onBlur() {
    super.onBlur();
    UI13.Context.Context.instance().setFlavor(_UISourceCodeFrame, null);
  }
  installMessageAndDecorationListeners() {
    if (this.#persistenceBinding) {
      const networkSourceCode = this.#persistenceBinding.network;
      const fileSystemSourceCode = this.#persistenceBinding.fileSystem;
      this.#messageAndDecorationListeners = [
        networkSourceCode.addEventListener(Workspace17.UISourceCode.Events.MessageAdded, this.onMessageAdded, this),
        networkSourceCode.addEventListener(Workspace17.UISourceCode.Events.MessageRemoved, this.onMessageRemoved, this),
        networkSourceCode.addEventListener(
          Workspace17.UISourceCode.Events.DecorationChanged,
          this.onDecorationChanged,
          this
        ),
        fileSystemSourceCode.addEventListener(Workspace17.UISourceCode.Events.MessageAdded, this.onMessageAdded, this),
        fileSystemSourceCode.addEventListener(
          Workspace17.UISourceCode.Events.MessageRemoved,
          this.onMessageRemoved,
          this
        )
      ];
    } else {
      this.#messageAndDecorationListeners = [
        this.#uiSourceCode.addEventListener(Workspace17.UISourceCode.Events.MessageAdded, this.onMessageAdded, this),
        this.#uiSourceCode.addEventListener(Workspace17.UISourceCode.Events.MessageRemoved, this.onMessageRemoved, this),
        this.#uiSourceCode.addEventListener(
          Workspace17.UISourceCode.Events.DecorationChanged,
          this.onDecorationChanged,
          this
        )
      ];
    }
  }
  uiSourceCode() {
    return this.#uiSourceCode;
  }
  displayedUISourceCode() {
    return this.#displayedUISourceCode;
  }
  setUISourceCode(uiSourceCode) {
    const loaded = uiSourceCode.contentLoaded() ? Promise.resolve() : uiSourceCode.requestContentData();
    const startUISourceCode = this.#uiSourceCode;
    loaded.then(async () => {
      if (this.#uiSourceCode !== startUISourceCode) {
        return;
      }
      this.unloadUISourceCode();
      this.#uiSourceCode = uiSourceCode;
      if (uiSourceCode.workingCopy() !== this.textEditor.state.doc.toString()) {
        await this.setContentDataOrError(Promise.resolve(uiSourceCode.workingCopyContentData()));
      } else {
        this.reloadPlugins();
      }
      this.#displayedUISourceCode = uiSourceCode;
      this.initializeUISourceCode();
    }, console.error);
  }
  unloadUISourceCode() {
    this.textEditor.removeAttribute("data-file-path");
    Common13.EventTarget.removeEventListeners(this.#messageAndDecorationListeners);
    Common13.EventTarget.removeEventListeners(this.#uiSourceCodeEventListeners);
    this.#uiSourceCode.removeWorkingCopyGetter();
    Persistence6.Persistence.PersistenceImpl.instance().unsubscribeFromBindingEvent(
      this.#uiSourceCode,
      this.#boundOnBindingChanged
    );
  }
  initializeUISourceCode() {
    this.textEditor.setAttribute("data-file-path", this.#uiSourceCode.url());
    this.#uiSourceCodeEventListeners = [
      this.#uiSourceCode.addEventListener(
        Workspace17.UISourceCode.Events.WorkingCopyChanged,
        this.onWorkingCopyChanged,
        this
      ),
      this.#uiSourceCode.addEventListener(
        Workspace17.UISourceCode.Events.WorkingCopyCommitted,
        this.onWorkingCopyCommitted,
        this
      ),
      this.#uiSourceCode.addEventListener(Workspace17.UISourceCode.Events.TitleChanged, this.onTitleChanged, this)
    ];
    Persistence6.Persistence.PersistenceImpl.instance().subscribeForBindingEvent(
      this.#uiSourceCode,
      this.#boundOnBindingChanged
    );
    this.installMessageAndDecorationListeners();
    this.updateStyle();
    const isFormattable = FormatterActions.FORMATTABLE_MEDIA_TYPES.includes(this.contentType);
    const isEditable = Persistence6.Persistence.PersistenceImpl.instance().hasEditableContent(this.#uiSourceCode);
    const isJavaScript = Common13.ResourceType.ResourceType.isJavaScriptMimeType(this.contentType);
    const canPrettyPrint = isFormattable && (!isEditable || !isJavaScript);
    const autoPrettyPrint = !this.#uiSourceCode.contentType().isFromSourceMap();
    this.setCanPrettyPrint(canPrettyPrint, autoPrettyPrint);
  }
  wasShown() {
    super.wasShown();
    this.setEditable(this.#canEditSource());
  }
  willHide() {
    for (const plugin of this.plugins) {
      plugin.willHide();
    }
    super.willHide();
    UI13.Context.Context.instance().setFlavor(_UISourceCodeFrame, null);
    this.#uiSourceCode.removeWorkingCopyGetter();
  }
  getContentType() {
    const binding = Persistence6.Persistence.PersistenceImpl.instance().binding(this.#uiSourceCode);
    const mimeType = binding ? binding.network.mimeType() : this.#uiSourceCode.mimeType();
    return Common13.ResourceType.ResourceType.simplifyContentType(mimeType);
  }
  #canEditSource() {
    if (this.hasLoadError()) {
      return false;
    }
    if (this.#uiSourceCode.editDisabled()) {
      return false;
    }
    if (this.#uiSourceCode.mimeType() === "application/wasm") {
      return false;
    }
    if (Persistence6.Persistence.PersistenceImpl.instance().binding(this.#uiSourceCode)) {
      return true;
    }
    if (this.#uiSourceCode.project().canSetFileContent()) {
      return true;
    }
    if (this.#uiSourceCode.project().isServiceProject()) {
      return false;
    }
    if (this.#uiSourceCode.contentType().isFromSourceMap()) {
      return false;
    }
    if (this.#uiSourceCode.project().type() === Workspace17.Workspace.projectTypes.Network && Persistence6.NetworkPersistenceManager.NetworkPersistenceManager.instance().active()) {
      return true;
    }
    return this.#uiSourceCode.contentType().isStyleSheet();
  }
  onNetworkPersistenceChanged() {
    this.setEditable(this.#canEditSource());
  }
  commitEditing() {
    if (!this.#uiSourceCode.isDirty()) {
      return;
    }
    this.#muteSourceCodeEvents = true;
    this.#uiSourceCode.commitWorkingCopy();
    this.#muteSourceCodeEvents = false;
  }
  async setContent(content) {
    this.disposePlugins();
    this.loadPlugins();
    await super.setContent(content);
    for (const plugin of this.plugins) {
      plugin.editorInitialized(this.textEditor);
    }
    this.#recordSourcesPanelOpenedMetrics();
    window.dispatchEvent(new CustomEvent(
      "source-file-loaded",
      { bubbles: true, cancelable: true, detail: this.#uiSourceCode.displayName(true) }
    ));
  }
  createMessage(origin) {
    const { lineNumber, columnNumber } = this.uiLocationToEditorLocation(origin.lineNumber(), origin.columnNumber());
    return new RowMessage(origin, lineNumber, columnNumber);
  }
  allMessages() {
    const origins = this.#persistenceBinding !== null ? [...this.#persistenceBinding.network.messages(), ...this.#persistenceBinding.fileSystem.messages()] : [...this.#uiSourceCode.messages()];
    return origins.map((origin) => this.createMessage(origin));
  }
  onTextChanged() {
    const wasPretty = this.pretty;
    super.onTextChanged();
    this.#errorPopoverHelper.hidePopover();
    SourcesPanel.instance().updateLastModificationTime();
    this.#muteSourceCodeEvents = true;
    this.#uiSourceCode.setWorkingCopyGetter(() => this.textEditor.state.sliceDoc());
    this.#muteSourceCodeEvents = false;
    if (wasPretty !== this.pretty) {
      this.updateStyle();
      this.reloadPlugins();
    }
  }
  onWorkingCopyChanged() {
    if (this.#muteSourceCodeEvents) {
      return;
    }
    this.maybeSetContent(this.#uiSourceCode.workingCopyContentData());
  }
  async #formatSourceInPlace() {
    const contentDataOrError = await this.workingCopy();
    if (TextUtils9.ContentData.ContentData.isError(contentDataOrError)) {
      return;
    }
    const content = TextUtils9.ContentData.ContentData.textOr(contentDataOrError, "");
    const indent = Common13.Settings.Settings.instance().resolve(SDK10.SDKSettings.textEditorIndentSettingDescriptor).get();
    const { formattedContent, formattedMapping } = await Formatter2.ScriptFormatter.format(this.#uiSourceCode.contentType(), this.contentType, content, indent);
    if (this.#uiSourceCode.workingCopy() === formattedContent) {
      return;
    }
    const selection = this.textEditor.toLineColumn(this.textEditor.state.selection.main.head);
    const [lineNumber, columnNumber] = formattedMapping.originalToFormatted(selection.lineNumber, selection.columnNumber);
    this.#uiSourceCode.setWorkingCopy(formattedContent);
    this.revealPosition({ lineNumber, columnNumber });
  }
  onWorkingCopyCommitted() {
    if (!this.#muteSourceCodeEvents) {
      this.maybeSetContent(this.uiSourceCode().workingCopyContentData());
    }
    this.contentCommitted();
    this.updateStyle();
  }
  reloadPlugins() {
    this.disposePlugins();
    this.loadPlugins();
    if (!pluginCompartment.get(this.textEditor.state)) {
      return;
    }
    const editor = this.textEditor;
    editor.dispatch({ effects: pluginCompartment.reconfigure(this.plugins.map((plugin) => plugin.editorExtension())) });
    for (const plugin of this.plugins) {
      plugin.editorInitialized(editor);
    }
  }
  onTitleChanged() {
    this.textEditor.setAttribute("data-file-path", this.#uiSourceCode.url());
    this.updateLanguageMode("").then(() => this.reloadPlugins(), console.error);
  }
  static sourceFramePlugins() {
    const sourceFramePluginsList = [
      CSSPlugin,
      DebuggerPlugin,
      SnippetsPlugin,
      ResourceOriginPlugin,
      CoveragePlugin,
      PerformanceProfilePlugin
    ];
    if (AiCodeCompletion3.AiCodeCompletion.AiCodeCompletion.isAiCodeCompletionAvailable()) {
      sourceFramePluginsList.push(AiCodeCompletionPlugin);
    }
    return sourceFramePluginsList;
  }
  loadPlugins() {
    const binding = Persistence6.Persistence.PersistenceImpl.instance().binding(this.#uiSourceCode);
    const pluginUISourceCode = binding ? binding.network : this.#uiSourceCode;
    for (const pluginType of _UISourceCodeFrame.sourceFramePlugins()) {
      if (pluginType.accepts(pluginUISourceCode)) {
        const plugin = new pluginType(pluginUISourceCode, this);
        this.#pluginEventListeners.push(
          plugin.addEventListener("ToolbarItemsChanged" /* TOOLBAR_ITEMS_CHANGED */, this.#onPluginToolbarItemsChanged, this)
        );
        this.plugins.push(plugin);
      }
    }
    this.dispatchEventToListeners("ToolbarItemsChanged" /* TOOLBAR_ITEMS_CHANGED */);
  }
  disposePlugins() {
    Common13.EventTarget.removeEventListeners(this.#pluginEventListeners);
    for (const plugin of this.plugins) {
      plugin.dispose();
    }
    this.plugins = [];
  }
  #onPluginToolbarItemsChanged() {
    this.dispatchEventToListeners("ToolbarItemsChanged" /* TOOLBAR_ITEMS_CHANGED */);
  }
  onBindingChanged() {
    const binding = Persistence6.Persistence.PersistenceImpl.instance().binding(this.#uiSourceCode);
    if (binding === this.#persistenceBinding) {
      return;
    }
    this.unloadUISourceCode();
    this.#persistenceBinding = binding;
    this.initializeUISourceCode();
    this.reloadMessages();
    this.reloadPlugins();
  }
  reloadMessages() {
    const messages = this.allMessages();
    const { editor } = this.textEditor;
    editor.dispatch({ effects: setRowMessages.of(RowMessages.create(messages)) });
  }
  updateStyle() {
    this.setEditable(this.#canEditSource());
  }
  maybeSetContent(content) {
    if (this.textEditor.state.doc.toString() !== content.text) {
      void this.setContentDataOrError(Promise.resolve(content));
    }
  }
  populateTextAreaContextMenu(contextMenu, lineNumber, columnNumber) {
    super.populateTextAreaContextMenu(contextMenu, lineNumber, columnNumber);
    contextMenu.appendApplicableItems(this.#uiSourceCode);
    const location = this.editorLocationToUILocation(lineNumber, columnNumber);
    contextMenu.appendApplicableItems(
      new Workspace17.UISourceCode.UILocation(this.#uiSourceCode, location.lineNumber, location.columnNumber)
    );
    for (const plugin of this.plugins) {
      plugin.populateTextAreaContextMenu(contextMenu, lineNumber, columnNumber);
    }
  }
  populateLineGutterContextMenu(contextMenu, lineNumber) {
    super.populateLineGutterContextMenu(contextMenu, lineNumber);
    for (const plugin of this.plugins) {
      plugin.populateLineGutterContextMenu(contextMenu, lineNumber);
    }
  }
  dispose() {
    this.#errorPopoverHelper.dispose();
    this.disposePlugins();
    this.unloadUISourceCode();
    this.textEditor.dispose();
    this.detach();
    Common13.Settings.Settings.instance().resolve(Persistence6.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor).removeChangeListener(this.onNetworkPersistenceChanged, this);
    this.disposeView();
  }
  onMessageAdded(event) {
    const { editor } = this.textEditor, shownMessages = editor.state.field(showRowMessages, false);
    if (shownMessages) {
      const message = this.createMessage(event.data);
      editor.dispatch({ effects: setRowMessages.of(shownMessages.messages.add(message)) });
    }
  }
  onMessageRemoved(event) {
    const { editor } = this.textEditor, shownMessages = editor.state.field(showRowMessages, false);
    if (shownMessages) {
      const message = this.createMessage(event.data);
      editor.dispatch({ effects: setRowMessages.of(shownMessages.messages.remove(message)) });
    }
  }
  onDecorationChanged(event) {
    for (const plugin of this.plugins) {
      plugin.decorationChanged(event.data, this.textEditor);
    }
  }
  async toolbarItems() {
    const leftToolbarItems = [await super.toolbarItems()];
    const isEditable = Persistence6.Persistence.PersistenceImpl.instance().hasEditableContent(this.#uiSourceCode);
    const isJavaScript = Common13.ResourceType.ResourceType.isJavaScriptMimeType(this.contentType);
    const isInplaceFormattable = isEditable && isJavaScript;
    if (isInplaceFormattable) {
      leftToolbarItems.unshift(html14`<devtools-button
        class="toolbar-button"
        title=${i18nString13(UIStrings14.format)}
        aria-label=${i18nString13(UIStrings14.format)}
        .iconName=${"brackets"}
        .variant=${Buttons8.Button.Variant.TOOLBAR}
        @click=${() => void this.#formatSourceInPlace()}
      ></devtools-button>`);
    }
    const rightToolbarItems = [];
    for (const plugin of this.plugins) {
      leftToolbarItems.push(...plugin.leftToolbarItems());
      rightToolbarItems.push(...plugin.rightToolbarItems());
    }
    return html14`
      ${leftToolbarItems}
      ${rightToolbarItems.length ? html14`
        <div class="toolbar-spacer"></div>
        ${rightToolbarItems}
      ` : nothing7}
    `;
  }
  getErrorPopoverContent(event) {
    const mouseEvent = event;
    const eventTarget = event.target;
    const anchorElement = eventTarget.enclosingNodeOrSelfWithClass("cm-messageIcon-error") || eventTarget.enclosingNodeOrSelfWithClass("cm-messageIcon-issue");
    if (!anchorElement) {
      return null;
    }
    const messageField = this.textEditor.state.field(showRowMessages, false);
    if (!messageField || messageField.messages.rows.length === 0) {
      return null;
    }
    const { editor } = this.textEditor;
    const position = editor.posAtCoords(mouseEvent);
    if (position === null) {
      return null;
    }
    const line = editor.state.doc.lineAt(position);
    if (position !== line.to) {
      return null;
    }
    const row = messageField.messages.rows.find((row2) => row2[0].lineNumber() === line.number - 1);
    if (!row) {
      return null;
    }
    const issues = anchorElement.classList.contains("cm-messageIcon-issue");
    const messages = row.filter((msg) => msg.level() === Workspace17.UISourceCode.Message.Level.ISSUE === issues);
    if (!messages.length) {
      return null;
    }
    const anchor = anchorElement ? anchorElement.boxInWindow() : new AnchorBox(mouseEvent.clientX, mouseEvent.clientY, 1, 1);
    return {
      box: anchor,
      hide() {
      },
      show: async (popover) => {
        DEFAULT_POPOVER_VIEW({ messages }, void 0, popover.contentElement);
        return true;
      }
    };
  }
  /**
   * Only records metrics once per UISourceCodeFrame instance and must only be
   * called once the content of the UISourceCode is available.
   */
  #recordSourcesPanelOpenedMetrics() {
    if (this.#sourcesPanelOpenedMetricsRecorded) {
      return;
    }
    this.#sourcesPanelOpenedMetricsRecorded = true;
    const mimeType = Common13.ResourceType.ResourceType.mimeFromURL(this.#uiSourceCode.url());
    const mediaType = Common13.ResourceType.ResourceType.mediaTypeForMetrics(
      mimeType ?? "",
      this.#uiSourceCode.contentType().isFromSourceMap(),
      TextUtils9.TextUtils.isMinified(this.#uiSourceCode.content()),
      this.#uiSourceCode.url().startsWith("snippet://"),
      this.#uiSourceCode.url().startsWith("debugger://")
    );
    Host7.userMetrics.sourcesPanelFileOpened(mediaType);
  }
};
function getIconDataForLevel(level) {
  if (level === Workspace17.UISourceCode.Message.Level.ERROR) {
    return { color: "var(--icon-error)", width: "16px", height: "14px", iconName: "cross-circle-filled" };
  }
  if (level === Workspace17.UISourceCode.Message.Level.WARNING) {
    return { color: "var(--icon-warning)", width: "18px", height: "14px", iconName: "warning-filled" };
  }
  if (level === Workspace17.UISourceCode.Message.Level.ISSUE) {
    return { color: "var(--icon-warning)", width: "17px", height: "14px", iconName: "issue-exclamation-filled" };
  }
  return { color: "var(--icon-error)", width: "16px", height: "14px", iconName: "cross-circle-filled" };
}
function getBubbleTypePerLevel(level) {
  switch (level) {
    case Workspace17.UISourceCode.Message.Level.ERROR:
      return "error";
    case Workspace17.UISourceCode.Message.Level.WARNING:
      return "warning";
    case Workspace17.UISourceCode.Message.Level.ISSUE:
      return "warning";
  }
}
function messageLevelComparator(a, b) {
  const messageLevelPriority = {
    [Workspace17.UISourceCode.Message.Level.ISSUE]: 2,
    [Workspace17.UISourceCode.Message.Level.WARNING]: 3,
    [Workspace17.UISourceCode.Message.Level.ERROR]: 4
  };
  return messageLevelPriority[a.level()] - messageLevelPriority[b.level()];
}
function getIconDataForMessage(message) {
  if (message.origin instanceof IssuesManager.SourceFrameIssuesManager.IssueMessage) {
    return { iconName: IssueCounter.IssueCounter.getIssueKindIconName(message.origin.getIssueKind()) };
  }
  return getIconDataForLevel(message.level());
}
var Events3 = /* @__PURE__ */ ((Events6) => {
  Events6["TOOLBAR_ITEMS_CHANGED"] = "ToolbarItemsChanged";
  return Events6;
})(Events3 || {});
var pluginCompartment = new CodeMirror6.Compartment();
var RowMessage = class {
  origin;
  #lineNumber;
  #columnNumber;
  constructor(origin, lineNumber, columnNumber) {
    this.origin = origin;
    this.#lineNumber = lineNumber;
    this.#columnNumber = columnNumber;
  }
  level() {
    return this.origin.level();
  }
  text() {
    return this.origin.text();
  }
  clickHandler() {
    return this.origin.clickHandler();
  }
  lineNumber() {
    return this.#lineNumber;
  }
  columnNumber() {
    return this.#columnNumber;
  }
  isEqual(that) {
    return this.origin.isEqual(that.origin);
  }
};
function addMessage(rows, message) {
  const lineNumber = message.lineNumber();
  let i = 0;
  for (; i < rows.length; i++) {
    const diff = rows[i][0].lineNumber() - lineNumber;
    if (diff === 0) {
      rows[i] = rows[i].concat(message);
      return rows;
    }
    if (diff > 0) {
      break;
    }
  }
  rows.splice(i, 0, [message]);
  return rows;
}
function removeMessage(rows, message) {
  for (let i = 0; i < rows.length; i++) {
    if (rows[i][0].lineNumber() === message.lineNumber()) {
      const remaining = rows[i].filter((m) => !m.isEqual(message));
      if (remaining.length) {
        rows[i] = remaining;
      } else {
        rows.splice(i, 1);
      }
      break;
    }
  }
}
var RowMessages = class _RowMessages {
  constructor(rows) {
    this.rows = rows;
  }
  rows;
  static create(messages) {
    const rows = [];
    for (const message of messages) {
      addMessage(rows, message);
    }
    return new _RowMessages(rows);
  }
  remove(message) {
    const rows = this.rows.slice();
    removeMessage(rows, message);
    return new _RowMessages(rows);
  }
  add(message) {
    return new _RowMessages(addMessage(this.rows.slice(), message));
  }
};
var setRowMessages = CodeMirror6.StateEffect.define();
var underlineMark = CodeMirror6.Decoration.mark({ class: "cm-waveUnderline" });
var MessageWidget = class extends CodeMirror6.WidgetType {
  constructor(messages) {
    super();
    this.messages = messages;
  }
  messages;
  eq(other) {
    return other.messages === this.messages;
  }
  toDOM() {
    const wrap = document.createDocumentFragment();
    const nonIssues = this.messages.filter((msg) => msg.level() !== Workspace17.UISourceCode.Message.Level.ISSUE);
    const maxIssue = nonIssues.sort(messageLevelComparator).at(-1);
    const maxIssueIconData = maxIssue && getIconDataForLevel(maxIssue.level());
    const issue = this.messages.find((m) => m.level() === Workspace17.UISourceCode.Message.Level.ISSUE);
    const issueIconData = issue && getIconDataForMessage(issue);
    render10(html14`<span class="cm-messageIcon">${maxIssueIconData ? html14`<devtools-icon
          class="cm-messageIcon-error"
          name=${maxIssueIconData.iconName}
          style=${styleMap({ height: maxIssueIconData.height, width: maxIssueIconData.width })}></devtools-icon>` : nothing7}${issueIconData ? html14`<devtools-icon
          class="cm-messageIcon-issue extra-small"
          @click=${() => (issue.clickHandler() || Math.min)()}
          name=${issueIconData.iconName}
          style=${styleMap({ height: issueIconData.height, width: issueIconData.width })}></devtools-icon>` : nothing7}</span>`, wrap);
    return wrap.firstElementChild;
  }
};
var RowMessageDecorations = class _RowMessageDecorations {
  constructor(messages, decorations) {
    this.messages = messages;
    this.decorations = decorations;
  }
  messages;
  decorations;
  static create(messages, doc) {
    const builder = new CodeMirror6.RangeSetBuilder();
    for (const row of messages.rows) {
      const line = doc.line(Math.min(doc.lines, row[0].lineNumber() + 1));
      const minCol = row.reduce((col, msg) => Math.min(col, msg.columnNumber() || 0), line.length);
      if (minCol < line.length) {
        builder.add(line.from + minCol, line.to, underlineMark);
      }
      builder.add(line.to, line.to, CodeMirror6.Decoration.widget({ side: 1, widget: new MessageWidget(row) }));
    }
    return new _RowMessageDecorations(messages, builder.finish());
  }
  apply(tr) {
    let result = this;
    if (tr.docChanged) {
      result = new _RowMessageDecorations(this.messages, this.decorations.map(tr.changes));
    }
    for (const effect of tr.effects) {
      if (effect.is(setRowMessages)) {
        result = _RowMessageDecorations.create(effect.value, tr.state.doc);
      }
    }
    return result;
  }
};
var showRowMessages = CodeMirror6.StateField.define({
  create(state) {
    return RowMessageDecorations.create(new RowMessages([]), state.doc);
  },
  update(value2, tr) {
    return value2.apply(tr);
  },
  provide: (field) => CodeMirror6.Prec.lowest(CodeMirror6.EditorView.decorations.from(field, (value2) => value2.decorations))
});
function countDuplicates(messages) {
  const counts = [];
  for (let i = 0; i < messages.length; i++) {
    counts[i] = 0;
    for (let j = 0; j <= i; j++) {
      if (messages[j].isEqual(messages[i])) {
        counts[j]++;
        break;
      }
    }
  }
  return counts;
}
function renderMessage(message, count) {
  let iconOrCounter;
  if (count === 1) {
    const data = getIconDataForMessage(message);
    iconOrCounter = html14`<devtools-icon
      name=${data.iconName}
      class="text-editor-row-message-icon large"
      @click=${() => (message.clickHandler() || Math.min)()}></devtools-icon>`;
  } else {
    iconOrCounter = html14`<dt-small-bubble
          class="text-editor-row-message-repeat-count"
          .type=${getBubbleTypePerLevel(message.level())}
        >${String(count)}</dt-small-bubble>`;
  }
  return html14`<div class="text-editor-row-message">
    ${iconOrCounter}
    <div>
      ${message.text().split("\n").map((line) => html14`<div>${line}</div>`)}
    </div>
  </div>`;
}
var DEFAULT_POPOVER_VIEW = (input, _output, target) => {
  const counts = countDuplicates(input.messages);
  render10(
    html14`<style>${uiSourceCodeFramePopover_css_default}</style><div class="text-editor-messages-description-container">${input.messages.map((message, i) => counts[i] ? renderMessage(message, counts[i]) : nothing7)}</div>`,
    target
  );
};
var rowMessageTheme = CodeMirror6.EditorView.baseTheme({
  ".cm-line::selection": {
    backgroundColor: "transparent",
    color: "currentColor"
  },
  ".cm-tooltip-message": {
    padding: "4px"
  },
  ".cm-waveUnderline": {
    backgroundImage: "var(--image-file-errorWave)",
    backgroundRepeat: "repeat-x",
    backgroundPosition: "bottom",
    paddingBottom: "1px"
  },
  ".cm-messageIcon": {
    cursor: "pointer",
    "& > *": {
      verticalAlign: "text-bottom",
      marginLeft: "2px"
    }
  },
  ".cm-messageIcon-issue, .cm-messageIcon-error": {
    marginTop: "-1px",
    marginBottom: "-1px"
  }
});
function rowMessages(initialMessages) {
  return [
    showRowMessages.init((state) => RowMessageDecorations.create(RowMessages.create(initialMessages), state.doc)),
    rowMessageTheme
  ];
}

// ../../front_end/panels/sources/TabbedEditorContainer.ts
var UIStrings15 = {
  /**
   * @description Text to open a file.
   */
  openFile: "Open file",
  /**
   * @description Text to run commands.
   */
  runCommand: "Run command",
  /**
   * @description Text in Sources view of the Sources panel.
   */
  workspaceDropInAFolderToSyncSources: "To sync edits to the workspace, drop a folder with your sources here or",
  /**
   * @description Text in Sources view of the Sources panel.
   */
  selectFolder: "Select folder",
  /**
   * @description Accessible label for Sources placeholder view actions list.
   */
  sourceViewActions: "Source View Actions",
  /**
   * @description Text in Tabbed editor container of the Sources panel.
   * @example {file.js} PH1
   */
  areYouSureYouWantToCloseUnsaved: "Are you sure you want to close unsaved file: {PH1}?",
  /**
   * @description Error message for tooltip showing that a file in the Sources panel could not be loaded.
   */
  unableToLoadThisContent: "Unable to load this content",
  /**
   * @description Tooltip shown for the warning icon on an editor tab in the Sources panel
   *              when the developer saved changes via Ctrl+S/Cmd+S, while there was an
   *              automatic workspace detected, but not connected.
   * @example {FolderName} PH1
   */
  changesWereNotSavedToFileSystemToSaveAddFolderToWorkspace: "Changes weren\u2019t saved to file system. To save, add {PH1} to your Workspace.",
  /**
   * @description Tooltip shown for the warning icon on an editor tab in the Sources panel
   *              when the developer saved changes via Ctrl+S/Cmd+S, but didn't have a Workspace
   *              set up, or the Workspace didn't have a match for this file, and therefore the
   *              changes couldn't be persisted.
   * @example {Workspace} PH1
   */
  changesWereNotSavedToFileSystemToSaveSetUpYourWorkspace: "Changes weren\u2019t saved to file system. To save, set up your {PH1}."
};
var str_15 = i18n29.i18n.registerUIStrings("panels/sources/TabbedEditorContainer.ts", UIStrings15);
var i18nString14 = i18n29.i18n.getLocalizedString.bind(void 0, str_15);
var { repeat: repeat3 } = Directives4;
var { widget: widget5 } = UI14.Widget;
var HEADER_OVERRIDES_FILENAME = ".headers";
var UI_SOURCE_CODE_WIDGET_MAP = /* @__PURE__ */ new WeakMap();
function defaultSourceViewFactory(uiSourceCode) {
  const contentType = uiSourceCode.contentType();
  if (contentType === Common14.ResourceType.resourceTypes.Image || uiSourceCode.mimeType().startsWith("image/")) {
    return new SourceFrame9.ImageView.ImageView(uiSourceCode.mimeType(), uiSourceCode);
  }
  if (contentType === Common14.ResourceType.resourceTypes.Font || uiSourceCode.mimeType().includes("font")) {
    return new SourceFrame9.FontView.FontView(uiSourceCode.mimeType(), uiSourceCode);
  }
  if (uiSourceCode.name() === Persistence8.NetworkPersistenceManager.HEADERS_FILENAME) {
    return new Components2.HeadersView.HeadersView(uiSourceCode);
  }
  return new UISourceCodeFrame(uiSourceCode);
}
function recycleUISourceCodeFrame(sourceFrame, uiSourceCode) {
  UI_SOURCE_CODE_WIDGET_MAP.delete(sourceFrame.uiSourceCode());
  sourceFrame.setUISourceCode(uiSourceCode);
  UI_SOURCE_CODE_WIDGET_MAP.set(uiSourceCode, sourceFrame);
}
function getViewByUISourceCode(uiSourceCode) {
  return UI_SOURCE_CODE_WIDGET_MAP.get(uiSourceCode);
}
function removeSourceViewCache(uiSourceCode) {
  const view = UI_SOURCE_CODE_WIDGET_MAP.get(uiSourceCode);
  if (view) {
    UI_SOURCE_CODE_WIDGET_MAP.delete(uiSourceCode);
  }
  return view;
}
function renderPlaceholder(input) {
  return html15`
    <style>${tabbedEditorContainer_css_default}</style>
    <div class="sources-placeholder">
      <div class="tabbed-pane-placeholder-row workspace">
        <span class="icon-container">
          <devtools-icon name="sync" class="sync-icon"></devtools-icon>
        </span>
        <span>
          ${i18nString14(UIStrings15.workspaceDropInAFolderToSyncSources)}
          <button @click=${input.onAddFileSystemClicked}>${i18nString14(UIStrings15.selectFolder)}</button>
        </span>
      </div>
      <div class="shortcuts-list tabbed-pane-placeholder-row" role="list"
            aria-label=${i18nString14(UIStrings15.sourceViewActions)}>
        ${input.shortcuts.map((shortcut) => !shortcut.keys.length ? html15`<div class="shortcut-line" role="listitem"></div>` : html15`<div class="shortcut-line" role="listitem">
              <button @click=${shortcut.onClick}>${shortcut.description}</button>
              <span class="shortcuts">
                ${shortcut.keys.map((key) => html15`
                  <span class="keybinds-key"><span>${key}</span></span>
                `)}
              </span>
            </div>`)}
      </div>
    </div>`;
}
function renderTabIcon(tab) {
  if (tab.hasLoadError) {
    return html15`
      <devtools-icon slot=${`icon-${tab.tabId}`} class="small" name="cross-circle-filled"
                     title=${i18nString14(UIStrings15.unableToLoadThisContent)}>
      </devtools-icon>`;
  }
  if (tab.icon) {
    return html15`<span slot=${`icon-${tab.tabId}`}>${tab.icon}</span>`;
  }
  return nothing8;
}
function renderTabSuffix(tab, input) {
  if (!tab.hasUnsavedCommittedChanges) {
    return nothing8;
  }
  const tooltipId = `tab-tooltip-${tab.tabId}`;
  return html15`
    <div slot=${`suffix-${tab.tabId}`}>
      <devtools-icon name="warning-filled" class="small" aria-describedby=${tooltipId}></devtools-icon>
      <devtools-tooltip id=${tooltipId} variant="rich">
        ${tab.disconnectedAutomaticFileSystemRoot !== void 0 ? uiI18n3.getFormatLocalizedStringTemplate(
    str_15,
    UIStrings15.changesWereNotSavedToFileSystemToSaveAddFolderToWorkspace,
    {
      PH1: html15`<devtools-link class="devtools-link" @click=${input.onConnectAutomaticFileSystem}>${tab.disconnectedAutomaticFileSystemRoot}</devtools-link>`
    }
  ) : uiI18n3.getFormatLocalizedStringTemplate(
    str_15,
    UIStrings15.changesWereNotSavedToFileSystemToSaveSetUpYourWorkspace,
    {
      PH1: html15`<devtools-link href="https://developer.chrome.com/docs/devtools/workspaces/">Workspace</devtools-link>`
    }
  )}
      </devtools-tooltip>
    </div>`;
}
var DEFAULT_VIEW6 = (input, _output, target) => {
  render11(html15`
    <devtools-tabbed-pane
      class="flex-auto vbox"
      .closeableTabs=${true}
      .allowTabReorder=${true}
      .automaticReorder=${true}
      .tabDelegate=${input.tabDelegate}
      .headerJslog=${`${VisualLogging9.toolbar("top").track({ keydown: "ArrowUp|ArrowLeft|ArrowDown|ArrowRight|Enter|Space" })}`}
      .placeholder=${renderPlaceholder(input)}
      @close=${input.onClose}
      @taborderchanged=${input.onTabOrderChanged}
      @select=${input.onSelect}
    >
      <devtools-toolbar class="tabbed-pane-left-toolbar" slot="left">
        ${input.leftToolbarItems}
      </devtools-toolbar>
      <devtools-toolbar class="tabbed-pane-right-toolbar" slot="right">
        ${input.rightToolbarItems}
      </devtools-toolbar>
      ${repeat3(input.openTabs, (tab) => tab.tabId, (tab) => html15`
        <div id=${tab.tabId}
             class="vbox flex-auto"
             label=${tab.title}
             tab-tooltip=${tab.tooltip}
             ?closeable=${tab.isCloseable}
             ?selected=${input.activeTabId === tab.tabId}>
             ${tab.widget ? html15`${widget5(UI14.Widget.WrapperWidget, { widget: tab.widget })}` : nothing8}
        </div>
        ${renderTabIcon(tab)}
        ${renderTabSuffix(tab, input)}`)}
    </devtools-tabbed-pane>`, target);
  target.querySelector("devtools-tabbed-pane")?.tabs;
};
var tabId = 0;
function titleForFile(uiSourceCode) {
  const maxDisplayNameLength = 30;
  let title = Platform11.StringUtilities.trimMiddle(uiSourceCode.displayName(true), maxDisplayNameLength);
  if (uiSourceCode.isDirty()) {
    title += "*";
  }
  return title;
}
var TabbedEditorContainerBase = Common14.ObjectWrapper.eventMixin(
  UI14.Widget.VBox
);
var TabbedEditorContainer = class _TabbedEditorContainer extends TabbedEditorContainerBase {
  focus() {
    if (this.visibleView) {
      this.visibleView.focus();
    }
  }
  #scheduleUpdate() {
    this.performUpdate();
  }
  performUpdate() {
    const shortcuts = [
      { actionId: "quick-open.show", description: i18nString14(UIStrings15.openFile) },
      { actionId: "quick-open.show-command-menu", description: i18nString14(UIStrings15.runCommand) }
    ];
    const separator = Host8.Platform.isMac() ? "\u2004" : "\u200A+\u200A";
    const shortcutElements = shortcuts.map((shortcut) => {
      const shortcutKeys = UI14.ShortcutRegistry.ShortcutRegistry.instance().shortcutsForAction(shortcut.actionId);
      if (!shortcutKeys?.[0]) {
        return {
          description: shortcut.description,
          onClick: () => {
          },
          keys: []
        };
      }
      const action4 = UI14.ActionRegistry.ActionRegistry.instance().getAction(shortcut.actionId);
      const keys = shortcutKeys[0].descriptors.flatMap((descriptor) => descriptor.name.split(separator));
      return {
        description: shortcut.description,
        onClick: () => {
          void action4.execute();
        },
        keys
      };
    });
    const input = {
      openTabs: [...this.#files.entries()].map(([tabId2, uiSourceCode]) => {
        const hasLoadError = Boolean(uiSourceCode.loadError()) || this.#loadErrorFiles.has(uiSourceCode);
        const hasUnsavedCommittedChanges = !hasLoadError && Persistence8.Persistence.PersistenceImpl.instance().hasUnsavedCommittedChanges(uiSourceCode);
        let disconnectedAutomaticFileSystemRoot;
        if (hasUnsavedCommittedChanges) {
          const { automaticFileSystem } = Persistence8.AutomaticFileSystemManager.AutomaticFileSystemManager.instance();
          if (automaticFileSystem?.state === "disconnected") {
            disconnectedAutomaticFileSystemRoot = Common14.ParsedURL.ParsedURL.extractName(automaticFileSystem.root);
          }
        }
        const icon = !hasLoadError ? PanelCommon2.PersistenceUtils.PersistenceUtils.iconForUISourceCode(uiSourceCode) ?? void 0 : void 0;
        const viewSourceCode = this.#tabViewSourceCodes.get(tabId2) ?? uiSourceCode;
        return {
          tabId: tabId2,
          title: titleForFile(uiSourceCode),
          tooltip: this.#tooltipForFile(uiSourceCode),
          uiSourceCode,
          isCloseable: true,
          hasLoadError,
          hasUnsavedCommittedChanges,
          disconnectedAutomaticFileSystemRoot,
          icon,
          widget: this.#currentFile?.canonicalScriptId() === uiSourceCode.canonicalScriptId() ? this.#getOrCreateSourceView(viewSourceCode) : this.getCreatedSourceView(viewSourceCode)
        };
      }),
      activeTabId: this.#currentFile ? this.#tabIdForUISourceCode(this.#currentFile) : void 0,
      leftToolbarItems: this.#leftToolbarItems,
      rightToolbarItems: this.#rightToolbarItems,
      tabDelegate: this.#tabDelegate,
      shortcuts: shortcutElements,
      onAddFileSystemClicked: () => {
        void this.#addFileSystemClicked();
      },
      onConnectAutomaticFileSystem: async (event) => {
        event.consume();
        await UI14.ViewManager.ViewManager.instance().showView("navigator-files");
        await Persistence8.AutomaticFileSystemManager.AutomaticFileSystemManager.instance().connectAutomaticFileSystem(
          /* addIfMissing= */
          true
        );
      },
      onClose: (e) => {
        this.#tabClosed(
          e.detail.tabId,
          e.detail.isUserGesture
        );
        this.#scheduleUpdate();
      },
      onTabOrderChanged: (e) => {
        const tabIds = e.detail.tabIds;
        const newFiles = /* @__PURE__ */ new Map();
        for (const id of tabIds) {
          if (this.#files.has(id)) {
            const file = this.#files.get(id);
            if (file) {
              newFiles.set(id, file);
            }
          }
        }
        this.#files = newFiles;
        this.#scheduleUpdate();
      },
      onSelect: (e) => {
        this.#tabSelected(
          e.detail.tabId,
          e.detail.isUserGesture
        );
        this.#scheduleUpdate();
      }
    };
    this.#view(input, void 0, this.contentElement);
  }
  #historyManager;
  #leftToolbarItems = [];
  set leftToolbarItems(items) {
    if (this.#leftToolbarItems === items || this.#leftToolbarItems.length === 0 && items.length === 0) {
      return;
    }
    this.#leftToolbarItems = items;
    this.requestUpdate();
  }
  #rightToolbarItems = [];
  set rightToolbarItems(items) {
    if (this.#rightToolbarItems === items || this.#rightToolbarItems.length === 0 && items.length === 0) {
      return;
    }
    this.#rightToolbarItems = items;
    this.requestUpdate();
  }
  #syncedUISourceCodes = /* @__PURE__ */ new Set();
  set uiSourceCodes(uiSourceCodes) {
    const removed = [];
    for (const existing of this.#syncedUISourceCodes) {
      if (!uiSourceCodes.has(existing)) {
        removed.push(existing);
        this.#syncedUISourceCodes.delete(existing);
      }
    }
    if (removed.length > 0) {
      this.#removeUISourceCodes(removed);
    }
    for (const uiSourceCode of uiSourceCodes) {
      if (!this.#syncedUISourceCodes.has(uiSourceCode)) {
        this.#syncedUISourceCodes.add(uiSourceCode);
        this.#addUISourceCode(uiSourceCode);
      }
    }
  }
  set sourceLocation(sourceLocation) {
    if (!sourceLocation) {
      return;
    }
    this.showSourceLocation(
      sourceLocation.uiSourceCode,
      sourceLocation.location,
      sourceLocation.omitFocus,
      sourceLocation.omitHighlight
    );
  }
  onEditorSelected;
  onEditorClosed;
  #view;
  #tabDelegate;
  #tabIds;
  #files;
  /**
   * Maps a tab id to the UISourceCode whose view is currently bound to that
   * tab. This can differ from the canonical UISourceCode in `#files` when the
   * tab's view was recycled to show a duplicate script with the same URL.
   */
  #tabViewSourceCodes = /* @__PURE__ */ new Map();
  #loadErrorFiles = /* @__PURE__ */ new Set();
  #previouslyViewedFilesSetting;
  #history;
  set previouslyViewedFilesSetting(setting) {
    if (this.#previouslyViewedFilesSetting === setting) {
      return;
    }
    this.#previouslyViewedFilesSetting = setting;
    this.#history = History.fromObject(this.#previouslyViewedFilesSetting.get());
  }
  get previouslyViewedFilesSetting() {
    return this.#previouslyViewedFilesSetting;
  }
  #uriToUISourceCode;
  #idToUISourceCode;
  #currentFile;
  #currentView;
  #scrollTimer;
  #reentrantShow;
  #sourceViewFactory;
  constructor(element, view = DEFAULT_VIEW6, sourceViewFactory = defaultSourceViewFactory) {
    super(element);
    this.#view = view;
    this.#sourceViewFactory = sourceViewFactory;
    this.#tabDelegate = new EditorContainerTabDelegate(this);
    this.#historyManager = new EditingLocationHistoryManager(this);
    this.#previouslyViewedFilesSetting = Common14.Settings.Settings.instance().createLocalSetting("previously-viewed-files", []);
    this.#history = History.fromObject(this.#previouslyViewedFilesSetting.get());
    this.#tabIds = /* @__PURE__ */ new Map();
    this.#files = /* @__PURE__ */ new Map();
    this.#uriToUISourceCode = /* @__PURE__ */ new Map();
    this.#idToUISourceCode = /* @__PURE__ */ new Map();
    this.#reentrantShow = false;
    this.performUpdate();
    Persistence8.Persistence.PersistenceImpl.instance().addEventListener(
      Persistence8.Persistence.Events.BindingCreated,
      this.#onBindingCreated,
      this
    );
    Persistence8.Persistence.PersistenceImpl.instance().addEventListener(
      Persistence8.Persistence.Events.BindingRemoved,
      this.#onBindingRemoved,
      this
    );
    Persistence8.NetworkPersistenceManager.NetworkPersistenceManager.instance().addEventListener(
      Persistence8.NetworkPersistenceManager.Events.REQUEST_FOR_HEADER_OVERRIDES_FILE_CHANGED,
      this.#onRequestsForHeaderOverridesFileChanged,
      this
    );
  }
  wasShown() {
    super.wasShown();
    UI14.Context.Context.instance().setFlavor(_TabbedEditorContainer, this);
  }
  willHide() {
    UI14.Context.Context.instance().setFlavor(_TabbedEditorContainer, null);
    super.willHide();
  }
  onDetach() {
    super.onDetach();
    this.#detachEditors();
  }
  static defaultUISourceCodeScores() {
    const defaultScores = /* @__PURE__ */ new Map();
    const editorContainer = UI14.Context.Context.instance().flavor(_TabbedEditorContainer);
    if (editorContainer) {
      const uiSourceCodes = editorContainer.historyUISourceCodes();
      for (let i = 1; i < uiSourceCodes.length; ++i) {
        defaultScores.set(uiSourceCodes[i], uiSourceCodes.length - i);
      }
    }
    return defaultScores;
  }
  #tabsHistory = [];
  #appendHistory(tabId2) {
    this.#tabsHistory.unshift(tabId2);
  }
  /** @deprecated Used by chromium web tests until https://crrev.com/c/8514061 rolls. */
  get tabbedPane() {
    return this.contentElement.querySelector("devtools-tabbed-pane");
  }
  #onBindingCreated(event) {
    const binding = event.data;
    this.#updateFileTitle(binding.fileSystem);
    const networkTabId = this.#tabIds.get(binding.network);
    let fileSystemTabId = this.#tabIds.get(binding.fileSystem);
    const wasSelectedInNetwork = this.#currentFile === binding.network;
    const networkKey = historyItemKey(binding.network);
    const currentSelectionRange = this.#history.selectionRange(networkKey);
    const currentScrollLineNumber = this.#history.scrollLineNumber(networkKey);
    this.#history.remove(networkKey);
    if (!networkTabId) {
      return;
    }
    if (!fileSystemTabId) {
      const networkView = this.viewForFile(binding.network);
      const tabIndex = Array.from(this.#files.keys()).indexOf(networkTabId);
      if (networkView instanceof UISourceCodeFrame) {
        this.#recycleUISourceCodeFrame(networkView, binding.fileSystem);
        fileSystemTabId = this.#appendFileTab(binding.fileSystem, tabIndex, true);
      } else {
        fileSystemTabId = this.#appendFileTab(binding.fileSystem, tabIndex);
        const fileSystemTabView = this.viewForFile(binding.fileSystem);
        if (fileSystemTabView) {
          this.#restoreEditorProperties(fileSystemTabView, currentSelectionRange, currentScrollLineNumber);
        }
      }
    }
    this.closeTabs([networkTabId], true);
    if (wasSelectedInNetwork) {
      const fileSystemFile = this.#files.get(fileSystemTabId);
      if (fileSystemFile) {
        this.#showFile(fileSystemFile, false);
      }
    }
    this.#updateHistory();
  }
  #onRequestsForHeaderOverridesFileChanged(event) {
    this.#updateFileTitle(event.data);
  }
  #onBindingRemoved(event) {
    const binding = event.data;
    this.#updateFileTitle(binding.fileSystem);
  }
  get visibleView() {
    return this.#currentFile ? getViewByUISourceCode(this.#currentFile) || null : null;
  }
  fileViews() {
    return Array.from(this.#files.entries()).map(([tabId2, file]) => getViewByUISourceCode(this.#tabViewSourceCodes.get(tabId2) ?? file)).filter(Boolean);
  }
  showSourceLocation(uiSourceCode, location, omitFocus, omitHighlight) {
    const currentFrame = this.#currentView instanceof UISourceCodeFrame ? this.#currentView : null;
    if (currentFrame) {
      this.#historyManager.updateCurrentState(
        currentFrame.uiSourceCode(),
        currentFrame.textEditor.state.selection.main.head
      );
    }
    this.showFile(uiSourceCode);
    const currentSourceFrame = this.#currentView instanceof UISourceCodeFrame ? this.#currentView : null;
    if (currentSourceFrame && location) {
      currentSourceFrame.revealPosition(location, !omitHighlight);
    }
    if (!omitFocus && this.visibleView) {
      this.visibleView.focus();
    }
  }
  rollback() {
    this.#historyManager.rollback();
  }
  rollover() {
    this.#historyManager.rollover();
  }
  showFile(uiSourceCode) {
    const binding = Persistence8.Persistence.PersistenceImpl.instance().binding(uiSourceCode);
    uiSourceCode = binding ? binding.fileSystem : uiSourceCode;
    if (this.#currentView instanceof UISourceCodeFrame && this.#currentView.contentSet && this.#currentFile === uiSourceCode) {
      window.dispatchEvent(new CustomEvent(
        "source-file-loaded",
        { bubbles: true, cancelable: true, detail: uiSourceCode.displayName(true) }
      ));
    } else {
      this.#showFile(uiSourceCode, true);
    }
  }
  closeActiveTab() {
    if (!this.#currentFile) {
      return false;
    }
    this.closeFile(this.#currentFile);
    return true;
  }
  #tabIdForUISourceCode(uiSourceCode) {
    const canonical = this.#idToUISourceCode.get(uiSourceCode.canonicalScriptId());
    return this.#tabIds.get(uiSourceCode) ?? (canonical ? this.#tabIds.get(canonical) : void 0);
  }
  closeFile(uiSourceCode) {
    const tabId2 = this.#tabIdForUISourceCode(uiSourceCode);
    if (!tabId2) {
      return;
    }
    this.closeTabs([tabId2]);
  }
  closeAllFiles() {
    this.closeTabs(Array.from(this.#files.keys()));
  }
  #detachEditors() {
    for (const view of this.fileViews()) {
      view.detach();
    }
  }
  historyUISourceCodes() {
    const result = [];
    for (const { url, resourceType } of this.#history.keys()) {
      const uiSourceCode = this.#uriToUISourceCode.get(url);
      if (uiSourceCode !== void 0 && uiSourceCode.contentType() === resourceType) {
        result.push(uiSourceCode);
      }
    }
    return result;
  }
  selectNextTab() {
    const tabIds = Array.from(this.#files.keys());
    if (tabIds.length === 0 || !this.#currentFile) {
      return;
    }
    const currentTabId = this.#tabIdForUISourceCode(this.#currentFile);
    if (!currentTabId) {
      return;
    }
    const index = tabIds.indexOf(currentTabId);
    const nextIndex = (index + 1) % tabIds.length;
    const nextFile = this.#files.get(tabIds[nextIndex]);
    if (nextFile) {
      this.#showFile(nextFile, false);
    }
  }
  selectPrevTab() {
    const tabIds = Array.from(this.#files.keys());
    if (tabIds.length === 0 || !this.#currentFile) {
      return;
    }
    const currentTabId = this.#tabIdForUISourceCode(this.#currentFile);
    if (!currentTabId) {
      return;
    }
    const index = tabIds.indexOf(currentTabId);
    const prevIndex = (index - 1 + tabIds.length) % tabIds.length;
    const prevFile = this.#files.get(tabIds[prevIndex]);
    if (prevFile) {
      this.#showFile(prevFile, false);
    }
  }
  #addViewListeners() {
    if (!this.#currentView || !(this.#currentView instanceof SourceFrame9.SourceFrame.SourceFrameImpl)) {
      return;
    }
    this.#currentView.addEventListener(SourceFrame9.SourceFrame.Events.EDITOR_UPDATE, this.#onEditorUpdate, this);
    this.#currentView.addEventListener(SourceFrame9.SourceFrame.Events.EDITOR_SCROLL, this.#onScrollChanged, this);
  }
  #removeViewListeners() {
    if (!this.#currentView || !(this.#currentView instanceof SourceFrame9.SourceFrame.SourceFrameImpl)) {
      return;
    }
    this.#currentView.removeEventListener(SourceFrame9.SourceFrame.Events.EDITOR_UPDATE, this.#onEditorUpdate, this);
    this.#currentView.removeEventListener(SourceFrame9.SourceFrame.Events.EDITOR_SCROLL, this.#onScrollChanged, this);
  }
  #onScrollChanged() {
    if (this.#currentView instanceof SourceFrame9.SourceFrame.SourceFrameImpl) {
      if (this.#scrollTimer) {
        clearTimeout(this.#scrollTimer);
      }
      this.#scrollTimer = window.setTimeout(() => this.previouslyViewedFilesSetting.set(this.#history.toObject()), 100);
      if (this.#currentFile) {
        const { editor } = this.#currentView.textEditor;
        const topBlock = editor.lineBlockAtHeight(editor.scrollDOM.getBoundingClientRect().top - editor.documentTop);
        const topLine = editor.state.doc.lineAt(topBlock.from).number - 1;
        this.#history.updateScrollLineNumber(historyItemKey(this.#currentFile), topLine);
      }
    }
  }
  #onEditorUpdate({ data: update }) {
    if (update.docChanged || update.selectionSet) {
      const { main } = update.state.selection;
      const lineFrom = update.state.doc.lineAt(main.from), lineTo = update.state.doc.lineAt(main.to);
      const range = new TextUtils11.TextRange.TextRange(
        lineFrom.number - 1,
        main.from - lineFrom.from,
        lineTo.number - 1,
        main.to - lineTo.from
      );
      if (this.#currentFile) {
        this.#history.updateSelectionRange(historyItemKey(this.#currentFile), range);
      }
      this.previouslyViewedFilesSetting.set(this.#history.toObject());
      if (this.#currentFile) {
        if (this.#currentView instanceof UISourceCodeFrame && this.#currentView.displayedUISourceCode() !== this.#currentFile) {
          PanelCommon2.ExtensionServer.ExtensionServer.instance().sourceSelectionChanged(
            this.#currentFile,
            range,
            this.#currentView.displayedUISourceCode()
          );
        } else {
          PanelCommon2.ExtensionServer.ExtensionServer.instance().sourceSelectionChanged(this.#currentFile, range);
        }
      }
    }
  }
  #showFile(uiSourceCode, userGesture) {
    if (this.#reentrantShow) {
      return;
    }
    const canonicalSourceCode = this.#canonicalUISourceCode(uiSourceCode);
    const binding = Persistence8.Persistence.PersistenceImpl.instance().binding(uiSourceCode);
    uiSourceCode = binding ? binding.fileSystem : uiSourceCode;
    if (this.#currentFile === uiSourceCode) {
      return;
    }
    this.#removeViewListeners();
    this.#currentFile = uiSourceCode;
    let tabId2;
    try {
      this.#reentrantShow = true;
      tabId2 = this.#tabIds.get(canonicalSourceCode) || this.#appendFileTab(canonicalSourceCode);
      this.#appendHistory(tabId2);
      const tabViewSourceCode = this.#tabViewSourceCodes.get(tabId2) ?? canonicalSourceCode;
      const tabView = this.#getOrCreateSourceView(tabViewSourceCode);
      if (tabView instanceof UISourceCodeFrame && tabViewSourceCode !== uiSourceCode) {
        this.#recycleUISourceCodeFrame(tabView, uiSourceCode);
        if (uiSourceCode.project().type() !== Workspace19.Workspace.projectTypes.FileSystem) {
          uiSourceCode.disableEdit();
        }
      } else {
        this.#getOrCreateSourceView(uiSourceCode);
      }
      this.#tabViewSourceCodes.set(tabId2, uiSourceCode);
      this.#scheduleUpdate();
    } finally {
      this.#reentrantShow = false;
    }
    if (userGesture) {
      this.#editorSelectedByUserAction();
    }
    const previousView = this.#currentView;
    this.#currentView = this.visibleView;
    this.#addViewListeners();
    const eventData = {
      currentFile: this.#currentFile,
      currentView: this.#currentView,
      previousView,
      userGesture
    };
    this.dispatchEventToListeners("EditorSelected" /* EDITOR_SELECTED */, eventData);
    this.onEditorSelected?.(eventData);
  }
  /** @deprecated Used by chromium web test ui-source-code-display-name.js */
  titleForFile(uiSourceCode) {
    return titleForFile(uiSourceCode);
  }
  #maybeCloseTab(id, nextTabId) {
    const uiSourceCode = this.#files.get(id);
    if (!uiSourceCode) {
      return false;
    }
    const shouldPrompt = uiSourceCode.isDirty() && uiSourceCode.project().canSetFileContent();
    if (!shouldPrompt || confirm(i18nString14(UIStrings15.areYouSureYouWantToCloseUnsaved, { PH1: uiSourceCode.name() }))) {
      uiSourceCode.resetWorkingCopy();
      if (nextTabId) {
        const nextFile = this.#files.get(nextTabId);
        if (nextFile) {
          this.#showFile(nextFile, false);
        }
      }
      this.#tabClosed(id, true);
      this.#scheduleUpdate();
      return true;
    }
    return false;
  }
  closeTabs(ids, forceCloseDirtyTabs) {
    const dirtyTabs = [];
    const cleanTabs = [];
    for (let i = 0; i < ids.length; ++i) {
      const id = ids[i];
      const uiSourceCode = this.#files.get(id);
      if (uiSourceCode) {
        if (!forceCloseDirtyTabs && uiSourceCode.isDirty()) {
          dirtyTabs.push(id);
        } else {
          cleanTabs.push(id);
        }
      }
    }
    if (dirtyTabs.length) {
      const dirtyFile = this.#files.get(dirtyTabs[0]);
      if (dirtyFile) {
        this.#showFile(dirtyFile, false);
      }
    }
    cleanTabs.forEach((id) => this.#tabClosed(id, true));
    this.#scheduleUpdate();
    for (let i = 0; i < dirtyTabs.length; ++i) {
      const nextTabId = i + 1 < dirtyTabs.length ? dirtyTabs[i + 1] : null;
      if (!this.#maybeCloseTab(dirtyTabs[i], nextTabId)) {
        break;
      }
    }
  }
  onContextMenu(tabId2, contextMenu) {
    const uiSourceCode = this.#files.get(tabId2);
    if (uiSourceCode) {
      contextMenu.appendApplicableItems(uiSourceCode);
    }
  }
  #canonicalUISourceCode(uiSourceCode) {
    const existingSourceCode = this.#idToUISourceCode.get(uiSourceCode.canonicalScriptId());
    if (existingSourceCode) {
      return existingSourceCode;
    }
    this.#idToUISourceCode.set(uiSourceCode.canonicalScriptId(), uiSourceCode);
    this.#uriToUISourceCode.set(uiSourceCode.url(), uiSourceCode);
    return uiSourceCode;
  }
  #addUISourceCode(uiSourceCode) {
    const canonicalSourceCode = this.#canonicalUISourceCode(uiSourceCode);
    const duplicated = canonicalSourceCode !== uiSourceCode;
    const binding = Persistence8.Persistence.PersistenceImpl.instance().binding(canonicalSourceCode);
    uiSourceCode = binding ? binding.fileSystem : canonicalSourceCode;
    if (duplicated && uiSourceCode.project().type() !== Workspace19.Workspace.projectTypes.FileSystem) {
      uiSourceCode.disableEdit();
    }
    if (this.#currentFile?.canonicalScriptId() === uiSourceCode.canonicalScriptId()) {
      return;
    }
    const index = this.#history.index(historyItemKey(uiSourceCode));
    if (index === -1) {
      return;
    }
    if (!this.#tabIds.has(uiSourceCode)) {
      this.#appendFileTab(uiSourceCode);
    }
    if (!index) {
      this.#showFile(uiSourceCode, false);
      return;
    }
    if (!this.#currentFile) {
      return;
    }
    const currentProjectIsSnippets = Snippets4.ScriptSnippetFileSystem.isSnippetsUISourceCode(this.#currentFile);
    const addedProjectIsSnippets = Snippets4.ScriptSnippetFileSystem.isSnippetsUISourceCode(uiSourceCode);
    if (this.#history.index(historyItemKey(this.#currentFile)) && currentProjectIsSnippets && !addedProjectIsSnippets) {
      this.#showFile(uiSourceCode, false);
    }
  }
  #removeUISourceCodes(uiSourceCodes) {
    const tabIds = [];
    for (const uiSourceCode of uiSourceCodes) {
      this.#historyManager.removeHistoryForSourceCode(uiSourceCode);
      const tabId2 = this.#tabIds.get(uiSourceCode);
      if (tabId2) {
        tabIds.push(tabId2);
      } else {
        this.#removeSourceFrame(uiSourceCode);
        for (const [k, v] of this.#tabViewSourceCodes) {
          if (v === uiSourceCode) {
            this.#tabViewSourceCodes.delete(k);
          }
        }
      }
      for (const [k, v] of this.#uriToUISourceCode) {
        if (v === uiSourceCode) {
          this.#uriToUISourceCode.delete(k);
        }
      }
      for (const [k, v] of this.#idToUISourceCode) {
        if (v === uiSourceCode) {
          this.#idToUISourceCode.delete(k);
        }
      }
    }
    tabIds.forEach((id) => this.#tabClosed(id, false));
    this.#scheduleUpdate();
  }
  #editorClosedByUserAction(uiSourceCode) {
    this.#history.remove(historyItemKey(uiSourceCode));
    this.#updateHistory();
  }
  #editorSelectedByUserAction() {
    this.#updateHistory();
  }
  #updateHistory() {
    const historyItemKeys = [];
    for (const tabId2 of this.#tabsHistory.slice(0, MAX_PREVIOUSLY_VIEWED_FILES_COUNT)) {
      const uiSourceCode = this.#files.get(tabId2);
      if (uiSourceCode !== void 0) {
        historyItemKeys.push(historyItemKey(uiSourceCode));
      }
    }
    this.#history.update(historyItemKeys);
    this.previouslyViewedFilesSetting.set(this.#history.toObject());
  }
  #tooltipForFile(uiSourceCode) {
    uiSourceCode = Persistence8.Persistence.PersistenceImpl.instance().network(uiSourceCode) || uiSourceCode;
    return uiSourceCode.url();
  }
  #appendFileTab(uiSourceCode, index, ignoreHistory) {
    const tabId2 = this.#generateTabId();
    this.#tabIds.set(uiSourceCode, tabId2);
    this.#tabViewSourceCodes.set(tabId2, uiSourceCode);
    if (index !== void 0) {
      const entries = Array.from(this.#files.entries());
      entries.splice(index, 0, [tabId2, uiSourceCode]);
      this.#files = new Map(entries);
    } else {
      this.#files.set(tabId2, uiSourceCode);
    }
    const savedSelectionRange = this.#history.selectionRange(historyItemKey(uiSourceCode));
    const savedScrollLineNumber = this.#history.scrollLineNumber(historyItemKey(uiSourceCode));
    const view = this.viewForFile(uiSourceCode);
    if (view && !ignoreHistory) {
      this.#restoreEditorProperties(view, savedSelectionRange, savedScrollLineNumber);
    }
    this.#scheduleUpdate();
    this.#updateFileTitle(uiSourceCode);
    this.#addUISourceCodeListeners(uiSourceCode);
    if (uiSourceCode.loadError()) {
      this.#addLoadErrorIcon(tabId2);
    } else if (!uiSourceCode.contentLoaded()) {
      void uiSourceCode.requestContentData().then((contentDataOrError) => {
        if (TextUtils11.ContentData.ContentData.isError(contentDataOrError)) {
          this.#addLoadErrorIcon(tabId2);
        }
      });
    }
    if (!this.#currentFile) {
      this.#showFile(uiSourceCode, false);
    }
    return tabId2;
  }
  #addLoadErrorIcon(tabId2) {
    const uiSourceCode = this.#files.get(tabId2);
    if (uiSourceCode) {
      this.#loadErrorFiles.add(uiSourceCode);
      this.#scheduleUpdate();
    }
  }
  #restoreEditorProperties(editorView, selection, firstLineNumber) {
    const sourceFrame = editorView instanceof SourceFrame9.SourceFrame.SourceFrameImpl ? editorView : null;
    if (!sourceFrame) {
      return;
    }
    if (selection) {
      sourceFrame.setSelection(selection);
    }
    if (typeof firstLineNumber === "number") {
      sourceFrame.scrollToLine(firstLineNumber);
    }
  }
  #tabClosed(tabId2, isUserGesture) {
    const uiSourceCode = this.#files.get(tabId2);
    if (this.#currentFile && this.#currentFile.canonicalScriptId() === uiSourceCode?.canonicalScriptId()) {
      this.#removeSourceFrame(this.#currentFile);
      this.#removeViewListeners();
      this.#currentView = null;
      this.#currentFile = null;
    }
    const viewSourceCode = this.#tabViewSourceCodes.get(tabId2);
    if (viewSourceCode) {
      this.#removeSourceFrame(viewSourceCode);
      this.#tabViewSourceCodes.delete(tabId2);
    }
    if (uiSourceCode) {
      this.#tabIds.delete(uiSourceCode);
      this.#loadErrorFiles.delete(uiSourceCode);
    }
    this.#files.delete(tabId2);
    if (uiSourceCode) {
      this.#historyManager.removeHistoryForSourceCode(uiSourceCode);
      this.#removeUISourceCodeListeners(uiSourceCode);
      this.#removeSourceFrame(uiSourceCode);
      this.dispatchEventToListeners("EditorClosed" /* EDITOR_CLOSED */, uiSourceCode);
      this.onEditorClosed?.(uiSourceCode);
      if (isUserGesture) {
        this.#editorClosedByUserAction(uiSourceCode);
      }
    }
  }
  #tabSelected(tabId2, isUserGesture) {
    const uiSourceCode = this.#files.get(tabId2);
    if (uiSourceCode) {
      this.#showFile(uiSourceCode, isUserGesture);
    }
  }
  #addUISourceCodeListeners(uiSourceCode) {
    uiSourceCode.addEventListener(Workspace19.UISourceCode.Events.TitleChanged, this.#uiSourceCodeTitleChanged, this);
    uiSourceCode.addEventListener(
      Workspace19.UISourceCode.Events.WorkingCopyChanged,
      this.#uiSourceCodeWorkingCopyChanged,
      this
    );
    uiSourceCode.addEventListener(
      Workspace19.UISourceCode.Events.WorkingCopyCommitted,
      this.#uiSourceCodeWorkingCopyCommitted,
      this
    );
  }
  #removeUISourceCodeListeners(uiSourceCode) {
    uiSourceCode.removeEventListener(Workspace19.UISourceCode.Events.TitleChanged, this.#uiSourceCodeTitleChanged, this);
    uiSourceCode.removeEventListener(
      Workspace19.UISourceCode.Events.WorkingCopyChanged,
      this.#uiSourceCodeWorkingCopyChanged,
      this
    );
    uiSourceCode.removeEventListener(
      Workspace19.UISourceCode.Events.WorkingCopyCommitted,
      this.#uiSourceCodeWorkingCopyCommitted,
      this
    );
  }
  #updateFileTitle(uiSourceCode) {
    if (this.#tabIds.has(uiSourceCode)) {
      if (!uiSourceCode.loadError()) {
        this.#loadErrorFiles.delete(uiSourceCode);
      }
      this.#scheduleUpdate();
    }
  }
  #uiSourceCodeTitleChanged(event) {
    const uiSourceCode = event.data;
    const widget9 = getViewByUISourceCode(uiSourceCode);
    if (widget9) {
      if (this.#sourceViewTypeForWidget(widget9) !== this.#sourceViewTypeForUISourceCode(uiSourceCode)) {
        this.#removeUISourceCodes([uiSourceCode]);
        this.#addUISourceCode(uiSourceCode);
        this.showFile(uiSourceCode);
        return;
      }
    }
    this.#updateFileTitle(uiSourceCode);
    this.#updateHistory();
    for (const [k, v] of this.#uriToUISourceCode) {
      if (v === uiSourceCode && k !== v.url()) {
        this.#uriToUISourceCode.delete(k);
      }
    }
    for (const [k, v] of this.#idToUISourceCode) {
      if (v === uiSourceCode && k !== v.canonicalScriptId()) {
        this.#idToUISourceCode.delete(k);
      }
    }
    this.#canonicalUISourceCode(uiSourceCode);
  }
  #uiSourceCodeWorkingCopyChanged(event) {
    const uiSourceCode = event.data;
    this.#updateFileTitle(uiSourceCode);
  }
  #uiSourceCodeWorkingCopyCommitted(event) {
    const uiSourceCode = event.data.uiSourceCode;
    this.#updateFileTitle(uiSourceCode);
  }
  #generateTabId() {
    return "tab-" + tabId++;
  }
  async #addFileSystemClicked() {
    const result = await Persistence8.IsolatedFileSystemManager.IsolatedFileSystemManager.instance().addFileSystem();
    if (!result) {
      return;
    }
    Host8.userMetrics.actionTaken(Host8.UserMetrics.Action.WorkspaceSelectFolder);
    void UI14.ViewManager.ViewManager.instance().showView("navigator-files");
  }
  getCreatedSourceView(uiSourceCode) {
    return getViewByUISourceCode(uiSourceCode);
  }
  #getOrCreateSourceView(uiSourceCode) {
    const existing = getViewByUISourceCode(uiSourceCode);
    if (existing) {
      return existing;
    }
    const sourceView = this.#sourceViewFactory(uiSourceCode);
    UI_SOURCE_CODE_WIDGET_MAP.set(uiSourceCode, sourceView);
    if (sourceView instanceof UISourceCodeFrame) {
      this.#historyManager.trackSourceFrameCursorJumps(sourceView);
    }
    uiSourceCode.addEventListener(Workspace19.UISourceCode.Events.TitleChanged, this.#uiSourceCodeTitleChanged, this);
    return sourceView;
  }
  viewForFile(uiSourceCode) {
    return this.#getOrCreateSourceView(uiSourceCode);
  }
  #recycleUISourceCodeFrame(sourceFrame, uiSourceCode) {
    sourceFrame.uiSourceCode().removeEventListener(
      Workspace19.UISourceCode.Events.TitleChanged,
      this.#uiSourceCodeTitleChanged,
      this
    );
    recycleUISourceCodeFrame(sourceFrame, uiSourceCode);
    uiSourceCode.addEventListener(Workspace19.UISourceCode.Events.TitleChanged, this.#uiSourceCodeTitleChanged, this);
  }
  #removeSourceFrame(uiSourceCode) {
    const sourceView = removeSourceViewCache(uiSourceCode);
    if (sourceView) {
      uiSourceCode.removeEventListener(
        Workspace19.UISourceCode.Events.TitleChanged,
        this.#uiSourceCodeTitleChanged,
        this
      );
    }
    if (sourceView && sourceView instanceof UISourceCodeFrame) {
      sourceView.dispose();
    }
  }
  #sourceViewTypeForWidget(widget9) {
    if (widget9 instanceof SourceFrame9.ImageView.ImageView) {
      return "ImageView" /* IMAGE_VIEW */;
    }
    if (widget9 instanceof SourceFrame9.FontView.FontView) {
      return "FontView" /* FONT_VIEW */;
    }
    if (widget9 instanceof Components2.HeadersView.HeadersView) {
      return "HeadersView" /* HEADERS_VIEW */;
    }
    return "SourceView" /* SOURCE_VIEW */;
  }
  #sourceViewTypeForUISourceCode(uiSourceCode) {
    if (uiSourceCode.name() === HEADER_OVERRIDES_FILENAME) {
      return "HeadersView" /* HEADERS_VIEW */;
    }
    const contentType = uiSourceCode.contentType();
    switch (contentType) {
      case Common14.ResourceType.resourceTypes.Image:
        return "ImageView" /* IMAGE_VIEW */;
      case Common14.ResourceType.resourceTypes.Font:
        return "FontView" /* FONT_VIEW */;
      default:
        return "SourceView" /* SOURCE_VIEW */;
    }
  }
  currentFile() {
    return this.#currentFile || null;
  }
};
var Events4 = /* @__PURE__ */ ((Events6) => {
  Events6["EDITOR_SELECTED"] = "EditorSelected";
  Events6["EDITOR_CLOSED"] = "EditorClosed";
  return Events6;
})(Events4 || {});
var EditorContainerTabDelegate = class {
  #editorContainer;
  constructor(editorContainer) {
    this.#editorContainer = editorContainer;
  }
  closeTabs(_tabbedPane, ids) {
    this.#editorContainer.closeTabs(ids);
  }
  onContextMenu(tabId2, contextMenu) {
    this.#editorContainer.onContextMenu(tabId2, contextMenu);
  }
};

// ../../front_end/panels/sources/SourcesView.ts
var UIStrings16 = {
  /**
   * @description Tooltip for the navigator toggle in the Sources panel. Command to open or show the
   * sidebar containing the navigator tool.
   */
  showNavigator: "Show navigator",
  /**
   * @description Tooltip for the navigator toggle in the Sources panel. Command to close or hide
   * the sidebar containing the navigator tool.
   */
  hideNavigator: "Hide navigator",
  /**
   * @description Tooltip for the debugger toggle in the Sources panel. Command to open or show the
   * sidebar containing the debugger tool.
   */
  showDebugger: "Show debugger",
  /**
   * @description Tooltip for the debugger toggle in the Sources panel. Command to close or hide the
   * sidebar containing the debugger tool.
   */
  hideDebugger: "Hide debugger"
};
var str_16 = i18n31.i18n.registerUIStrings("panels/sources/SourcesView.ts", UIStrings16);
var i18nString15 = i18n31.i18n.getLocalizedString.bind(void 0, str_16);
var { widget: widget6, widgetRef: widgetRef2 } = UI15.Widget;
var toolbarItemsCache = /* @__PURE__ */ new WeakMap();
function renderNavigatorToggleButton(isNavigatorSidebarOpen, onToggleNavigatorSidebar) {
  const navHidden = !isNavigatorSidebarOpen;
  const title = navHidden ? i18nString15(UIStrings16.showNavigator) : i18nString15(UIStrings16.hideNavigator);
  return html16`
    <devtools-button
      class="toolbar-button"
      title=${title}
      aria-label=${title}
      .iconName=${navHidden ? "left-panel-open" : "left-panel-close"}
      .variant=${Buttons9.Button.Variant.TOOLBAR}
      jslog=${VisualLogging10.toggleSubpane().track({ click: true }).context("navigator")}
      @click=${() => onToggleNavigatorSidebar?.()}
    ></devtools-button>`;
}
function renderDebuggerToggleButton(isDebuggerSidebarOpen, isVertical, isDebuggerSidebarButtonEnabled, onToggleDebuggerSidebar) {
  const debuggerHidden = !isDebuggerSidebarOpen;
  const title = debuggerHidden ? i18nString15(UIStrings16.showDebugger) : i18nString15(UIStrings16.hideDebugger);
  const glyph = debuggerHidden ? isVertical ? "right-panel-open" : "bottom-panel-open" : isVertical ? "right-panel-close" : "bottom-panel-close";
  return html16`
    <devtools-button
      class="toolbar-button"
      title=${title}
      aria-label=${title}
      .iconName=${glyph}
      .variant=${Buttons9.Button.Variant.TOOLBAR}
      ?disabled=${!isDebuggerSidebarButtonEnabled}
      jslog=${VisualLogging10.toggleSubpane().track({ click: true }).context("debugger")}
      @click=${() => onToggleDebuggerSidebar?.()}
    ></devtools-button>`;
}
var DEFAULT_VIEW7 = (input, output, target) => {
  const leftKey = `${input.isInWrapper}:${input.isNavigatorSidebarOpen}`;
  const rightKey = `${input.isInWrapper}:${input.isTraceApp}:${input.isVertical}:${input.isDebuggerSidebarOpen}:${input.isDebuggerSidebarButtonEnabled}`;
  const cached = toolbarItemsCache.get(target);
  const leftToolbarItems = cached && cached.leftKey === leftKey && cached.onToggleNavigatorSidebar === input.onToggleNavigatorSidebar ? cached.leftToolbarItems : !input.isInWrapper ? [renderNavigatorToggleButton(input.isNavigatorSidebarOpen, input.onToggleNavigatorSidebar)] : [];
  const rightToolbarItems = cached && cached.rightKey === rightKey && cached.onToggleDebuggerSidebar === input.onToggleDebuggerSidebar ? cached.rightToolbarItems : !input.isInWrapper && !input.isTraceApp && input.isVertical ? [renderDebuggerToggleButton(
    input.isDebuggerSidebarOpen,
    input.isVertical,
    input.isDebuggerSidebarButtonEnabled,
    input.onToggleDebuggerSidebar
  )] : [];
  toolbarItemsCache.set(target, {
    leftKey,
    onToggleNavigatorSidebar: input.onToggleNavigatorSidebar,
    leftToolbarItems,
    rightKey,
    onToggleDebuggerSidebar: input.onToggleDebuggerSidebar,
    rightToolbarItems
  });
  const bottomToolbarContent = !input.isInWrapper && !input.isTraceApp && !input.isVertical ? renderDebuggerToggleButton(
    input.isDebuggerSidebarOpen,
    input.isVertical,
    input.isDebuggerSidebarButtonEnabled,
    input.onToggleDebuggerSidebar
  ) : nothing9;
  render12(html16`
    <style>${sourcesView_css_default}</style>
    <devtools-widget class="vbox flex-auto"
      ${widget6(UI15.SearchableView.SearchableView, {
    searchProvider: input.searchProvider,
    replaceProvider: input.replaceProvider,
    settingName: "sources-view-search-config",
    minimalSearchQuerySize: 0,
    replaceable: input.isSearchReplaceable,
    searchTarget: input.searchTarget
  })}
      ${widgetRef2(UI15.SearchableView.SearchableView, (e) => {
    output.searchableView = e;
  })}
    >
      <devtools-widget class="vbox flex-auto ${input.breakpointsActive ? "" : "breakpoints-deactivated"}"
        ${widget6(TabbedEditorContainer, {
    // Params are applied in order: set callbacks before `sourceLocation`
    // so the initial selection is reported.
    onEditorSelected: input.onEditorSelected,
    onEditorClosed: input.onEditorClosed,
    leftToolbarItems,
    rightToolbarItems,
    uiSourceCodes: input.uiSourceCodes,
    sourceLocation: input.sourceLocation
  })}>
      </devtools-widget>
    </devtools-widget>
    <div class="sources-toolbar" jslog=${VisualLogging10.toolbar("bottom")}>
      <devtools-toolbar class="script-view-toolbar">
        ${input.scriptViewToolbarItems}
      </devtools-toolbar>
      <devtools-toolbar class="bottom-toolbar">
        ${bottomToolbarContent}
      </devtools-toolbar>
    </div>`, target, {
    container: {
      attributes: {
        id: "sources-panel-sources-view",
        jslog: `${VisualLogging10.pane("editor").track({ keydown: "Escape" })}`
      }
    }
  });
};
var SourcesViewBase = Common15.ObjectWrapper.eventMixin(
  UI15.Widget.VBox
);
var SourcesView = class _SourcesView extends SourcesViewBase {
  #uiSourceCodes = /* @__PURE__ */ new Set();
  #immutableUiSourceCodes = /* @__PURE__ */ new Set();
  #uiSourceCodesChanged = true;
  #sourceLocation;
  #visibleView = null;
  #currentUISourceCode = null;
  #scriptViewToolbarItems = nothing9;
  #isSearchReplaceable = false;
  #toolbarChangedListener = null;
  #searchView;
  #searchConfig;
  #view;
  #onToggleNavigatorSidebar;
  #onToggleDebuggerSidebar;
  #isNavigatorSidebarOpen = false;
  #isDebuggerSidebarOpen = false;
  #isDebuggerSidebarButtonEnabled = true;
  #isVertical = false;
  #isInWrapper = true;
  #breakpointsActive = true;
  #output = {};
  #onEditorSelected = this.#editorSelected.bind(this);
  #onEditorClosed = this.#editorClosed.bind(this);
  constructor(element, view = DEFAULT_VIEW7) {
    super(element);
    this.#view = view;
    this.setMinimumAndPreferredSizes(88, 52, 150, 100);
    const workspace = Workspace21.Workspace.WorkspaceImpl.instance();
    this.requestUpdate();
    workspace.uiSourceCodes().forEach((ui) => this.addUISourceCode(ui));
    workspace.addEventListener(Workspace21.Workspace.Events.UISourceCodeAdded, this.#uiSourceCodeAdded, this);
    workspace.addEventListener(Workspace21.Workspace.Events.UISourceCodeRemoved, this.#uiSourceCodeRemoved, this);
    workspace.addEventListener(Workspace21.Workspace.Events.ProjectRemoved, this.#projectRemoved.bind(this), this);
    SDK11.TargetManager.TargetManager.instance().addScopeChangeListener(this.#onScopeChange.bind(this));
  }
  performUpdate() {
    if (this.#uiSourceCodesChanged) {
      this.#immutableUiSourceCodes = new Set(this.#uiSourceCodes);
      this.#uiSourceCodesChanged = false;
    }
    const input = {
      searchProvider: this,
      replaceProvider: this,
      isSearchReplaceable: this.#isSearchReplaceable,
      searchTarget: this.#visibleView instanceof UISourceCodeFrame ? this.#visibleView : null,
      scriptViewToolbarItems: this.#scriptViewToolbarItems,
      isNavigatorSidebarOpen: this.#isNavigatorSidebarOpen,
      isDebuggerSidebarOpen: this.#isDebuggerSidebarOpen,
      isDebuggerSidebarButtonEnabled: this.#isDebuggerSidebarButtonEnabled,
      isVertical: this.#isVertical,
      isInWrapper: this.#isInWrapper,
      isTraceApp: Root.Runtime.Runtime.isTraceApp(),
      onToggleNavigatorSidebar: this.#onToggleNavigatorSidebar,
      onToggleDebuggerSidebar: this.#onToggleDebuggerSidebar,
      breakpointsActive: this.#breakpointsActive,
      uiSourceCodes: this.#immutableUiSourceCodes,
      sourceLocation: this.#sourceLocation,
      onEditorSelected: this.#onEditorSelected,
      onEditorClosed: this.#onEditorClosed
    };
    this.#view(input, this.#output, this.contentElement);
  }
  set onToggleNavigatorSidebar(callback) {
    this.#onToggleNavigatorSidebar = callback;
    this.requestUpdate();
  }
  set onToggleDebuggerSidebar(callback) {
    this.#onToggleDebuggerSidebar = callback;
    this.requestUpdate();
  }
  set isNavigatorSidebarOpen(isOpen) {
    if (this.#isNavigatorSidebarOpen === isOpen) {
      return;
    }
    this.#isNavigatorSidebarOpen = isOpen;
    this.requestUpdate();
  }
  set isDebuggerSidebarOpen(isOpen) {
    if (this.#isDebuggerSidebarOpen === isOpen) {
      return;
    }
    this.#isDebuggerSidebarOpen = isOpen;
    this.requestUpdate();
  }
  toggleDebuggerSidebarButtonEnabled(enabled) {
    this.#isDebuggerSidebarButtonEnabled = enabled;
    this.requestUpdate();
  }
  setLayoutMode(isVertical, isInWrapper) {
    this.#isVertical = isVertical;
    this.#isInWrapper = isInWrapper;
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    UI15.Context.Context.instance().setFlavor(_SourcesView, this);
  }
  willHide() {
    UI15.Context.Context.instance().setFlavor(_SourcesView, null);
    super.willHide();
  }
  searchableView() {
    return this.#output.searchableView ?? null;
  }
  visibleView() {
    return this.#visibleView;
  }
  currentSourceFrame() {
    const view = this.visibleView();
    if (!(view instanceof UISourceCodeFrame)) {
      return null;
    }
    return view;
  }
  currentUISourceCode() {
    return this.#currentUISourceCode;
  }
  #onScopeChange() {
    const workspace = Workspace21.Workspace.WorkspaceImpl.instance();
    for (const uiSourceCode of workspace.uiSourceCodes()) {
      if (uiSourceCode.project().type() !== Workspace21.Workspace.projectTypes.Network) {
        continue;
      }
      const target = Bindings9.NetworkProject.NetworkProject.targetForUISourceCode(uiSourceCode);
      if (SDK11.TargetManager.TargetManager.instance().isInScope(target)) {
        this.addUISourceCode(uiSourceCode);
      } else {
        this.#removeUISourceCodes([uiSourceCode]);
      }
    }
  }
  #uiSourceCodeAdded(event) {
    const uiSourceCode = event.data;
    this.addUISourceCode(uiSourceCode);
  }
  // Used by Tests.js and DebuggerTestRunner.js
  addUISourceCode(uiSourceCode) {
    const project = uiSourceCode.project();
    if (project.isServiceProject()) {
      return;
    }
    switch (project.type()) {
      case Workspace21.Workspace.projectTypes.FileSystem: {
        if (Persistence10.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.fileSystemType(project) === "overrides") {
          return;
        }
        break;
      }
      case Workspace21.Workspace.projectTypes.Network: {
        const target = Bindings9.NetworkProject.NetworkProject.targetForUISourceCode(uiSourceCode);
        if (!SDK11.TargetManager.TargetManager.instance().isInScope(target)) {
          return;
        }
      }
    }
    if (this.#uiSourceCodes.has(uiSourceCode)) {
      return;
    }
    this.#uiSourceCodes.add(uiSourceCode);
    this.#uiSourceCodesChanged = true;
    this.requestUpdate();
  }
  #uiSourceCodeRemoved(event) {
    const uiSourceCode = event.data;
    this.#removeUISourceCodes([uiSourceCode]);
  }
  #removeUISourceCodes(uiSourceCodes) {
    let changed = false;
    for (const ui of uiSourceCodes) {
      if (this.#uiSourceCodes.delete(ui)) {
        changed = true;
      }
    }
    if (changed) {
      this.#uiSourceCodesChanged = true;
    }
    if (this.#sourceLocation && uiSourceCodes.includes(this.#sourceLocation.uiSourceCode)) {
      this.#sourceLocation = void 0;
      changed = true;
    }
    if (changed) {
      this.requestUpdate();
    }
  }
  #projectRemoved(event) {
    const project = event.data;
    const uiSourceCodes = project.uiSourceCodes();
    this.#removeUISourceCodes([...uiSourceCodes]);
  }
  #updateScriptViewToolbarItems() {
    const view = this.visibleView();
    if (view instanceof UI15.View.SimpleView) {
      void view.toolbarItems().then((items) => {
        this.#scriptViewToolbarItems = items;
        this.requestUpdate();
      });
    } else {
      this.#scriptViewToolbarItems = nothing9;
      this.requestUpdate();
    }
  }
  async showSourceLocation(uiSourceCode, location, omitFocus, omitHighlight) {
    this.#sourceLocation = { uiSourceCode, location, omitFocus, omitHighlight };
    this.performUpdate();
    await this.updateComplete;
  }
  #editorClosed(uiSourceCode) {
    const wasSelected = this.#currentUISourceCode?.canonicalScriptId() === uiSourceCode.canonicalScriptId();
    if (wasSelected) {
      this.#currentUISourceCode = null;
      this.#visibleView = null;
      this.#removeToolbarChangedListener();
    }
    this.#updateScriptViewToolbarItems();
    const data = {
      uiSourceCode,
      wasSelected
    };
    this.dispatchEventToListeners("EditorClosed" /* EDITOR_CLOSED */, data);
  }
  #editorSelected(event) {
    const currentSourceFrame = event.currentView instanceof UISourceCodeFrame ? event.currentView : null;
    this.#currentUISourceCode = event.currentFile;
    this.#visibleView = event.currentView;
    this.#isSearchReplaceable = Boolean(currentSourceFrame?.canEditSource());
    this.requestUpdate();
    this.#updateToolbarChangedListener();
    this.#updateScriptViewToolbarItems();
    if (this.#currentUISourceCode) {
      this.dispatchEventToListeners("EditorSelected" /* EDITOR_SELECTED */, this.#currentUISourceCode);
    }
  }
  #removeToolbarChangedListener() {
    if (this.#toolbarChangedListener) {
      Common15.EventTarget.removeEventListeners([this.#toolbarChangedListener]);
    }
    this.#toolbarChangedListener = null;
  }
  #updateToolbarChangedListener() {
    this.#removeToolbarChangedListener();
    const view = this.visibleView();
    if (view instanceof UISourceCodeFrame) {
      this.#toolbarChangedListener = view.addEventListener(
        "ToolbarItemsChanged" /* TOOLBAR_ITEMS_CHANGED */,
        this.#updateScriptViewToolbarItems,
        this
      );
    } else if (view instanceof SourceFrame11.ImageView.ImageView) {
      this.#toolbarChangedListener = view.addEventListener(
        SourceFrame11.ImageView.Events.TOOLBAR_ITEMS_CHANGED,
        this.#updateScriptViewToolbarItems,
        this
      );
    }
  }
  onSearchCanceled() {
    if (this.#searchView) {
      this.#searchView.onSearchCanceled();
    }
    this.#searchView = void 0;
    this.#searchConfig = void 0;
  }
  performSearch(searchConfig, shouldJump, jumpBackwards) {
    const sourceFrame = this.currentSourceFrame();
    if (!sourceFrame) {
      return;
    }
    this.#searchView = sourceFrame;
    this.#searchConfig = searchConfig;
    this.#searchView.performSearch(this.#searchConfig, shouldJump, jumpBackwards);
  }
  jumpToNextSearchResult() {
    if (!this.#searchView) {
      return;
    }
    if (this.#searchConfig && this.#searchView !== this.currentSourceFrame()) {
      this.performSearch(this.#searchConfig, true);
      return;
    }
    this.#searchView.jumpToNextSearchResult();
  }
  jumpToPreviousSearchResult() {
    if (!this.#searchView) {
      return;
    }
    if (this.#searchConfig && this.#searchView !== this.currentSourceFrame()) {
      this.performSearch(this.#searchConfig, true);
      if (this.#searchView) {
        this.#searchView.jumpToLastSearchResult();
      }
      return;
    }
    this.#searchView.jumpToPreviousSearchResult();
  }
  supportsCaseSensitiveSearch() {
    return true;
  }
  supportsWholeWordSearch() {
    return true;
  }
  supportsRegexSearch() {
    return true;
  }
  replaceSelectionWith(searchConfig, replacement) {
    const sourceFrame = this.currentSourceFrame();
    if (!sourceFrame) {
      console.assert(Boolean(sourceFrame));
      return;
    }
    sourceFrame.replaceSelectionWith(searchConfig, replacement);
  }
  replaceAllWith(searchConfig, replacement) {
    const sourceFrame = this.currentSourceFrame();
    if (!sourceFrame) {
      console.assert(Boolean(sourceFrame));
      return;
    }
    sourceFrame.replaceAllWith(searchConfig, replacement);
  }
  showOutlineQuickOpen() {
    QuickOpen.QuickOpen.QuickOpenImpl.show("@");
  }
  showGoToLineQuickOpen() {
    if (this.#currentUISourceCode) {
      QuickOpen.QuickOpen.QuickOpenImpl.show(":");
    }
  }
  save() {
    this.#saveSourceFrame(this.currentSourceFrame());
  }
  saveAll() {
    const sourceFrames = UI15.Context.Context.instance().flavor(TabbedEditorContainer)?.fileViews() ?? [];
    sourceFrames.forEach(this.#saveSourceFrame.bind(this));
  }
  #saveSourceFrame(sourceFrame) {
    if (!(sourceFrame instanceof UISourceCodeFrame)) {
      return;
    }
    const uiSourceCodeFrame = sourceFrame;
    uiSourceCodeFrame.commitEditing();
  }
  toggleBreakpointsActiveState(active) {
    this.#breakpointsActive = active;
    this.requestUpdate();
  }
};
var Events5 = /* @__PURE__ */ ((Events6) => {
  Events6["EDITOR_CLOSED"] = "EditorClosed";
  Events6["EDITOR_SELECTED"] = "EditorSelected";
  return Events6;
})(Events5 || {});
var SwitchFileActionDelegate = class _SwitchFileActionDelegate {
  // Public for http/tests/devtools/sources/debugger-ui/switch-file.js.
  static nextFile(currentUISourceCode) {
    function fileNamePrefix(name2) {
      const lastDotIndex = name2.lastIndexOf(".");
      const namePrefix2 = name2.substr(0, lastDotIndex !== -1 ? lastDotIndex : name2.length);
      return namePrefix2.toLowerCase();
    }
    const candidates = [];
    const url = currentUISourceCode.parentURL();
    const name = currentUISourceCode.name();
    const namePrefix = fileNamePrefix(name);
    for (const uiSourceCode of currentUISourceCode.project().uiSourceCodes()) {
      if (url !== uiSourceCode.parentURL()) {
        continue;
      }
      if (fileNamePrefix(uiSourceCode.name()) === namePrefix) {
        candidates.push(uiSourceCode.name());
      }
    }
    candidates.sort(Platform12.StringUtilities.naturalOrderComparator);
    const index = Platform12.NumberUtilities.mod(candidates.indexOf(name) + 1, candidates.length);
    const fullURL = Common15.ParsedURL.ParsedURL.concatenate(
      url ? Common15.ParsedURL.ParsedURL.concatenate(url, "/") : "",
      candidates[index]
    );
    const nextUISourceCode = currentUISourceCode.project().uiSourceCodeForURL(fullURL);
    return nextUISourceCode !== currentUISourceCode ? nextUISourceCode : null;
  }
  handleAction(context, _actionId) {
    const sourcesView = context.flavor(SourcesView);
    if (!sourcesView) {
      return false;
    }
    const currentUISourceCode = sourcesView.currentUISourceCode();
    if (!currentUISourceCode) {
      return false;
    }
    const nextUISourceCode = _SwitchFileActionDelegate.nextFile(currentUISourceCode);
    if (!nextUISourceCode) {
      return false;
    }
    void sourcesView.showSourceLocation(nextUISourceCode);
    return true;
  }
};
var ActionDelegate3 = class {
  handleAction(context, actionId) {
    const sourcesView = context.flavor(SourcesView);
    if (!sourcesView) {
      return false;
    }
    const editorContainer = context.flavor(TabbedEditorContainer);
    switch (actionId) {
      case "sources.close-all":
        editorContainer?.closeAllFiles();
        return true;
      case "sources.jump-to-previous-location":
        editorContainer?.rollback();
        return true;
      case "sources.jump-to-next-location":
        editorContainer?.rollover();
        return true;
      case "sources.next-editor-tab":
        editorContainer?.selectNextTab();
        return true;
      case "sources.previous-editor-tab":
        editorContainer?.selectPrevTab();
        return true;
      case "sources.close-editor-tab":
        return editorContainer?.closeActiveTab() ?? false;
      case "sources.go-to-line":
        sourcesView.showGoToLineQuickOpen();
        return true;
      case "sources.go-to-member":
        sourcesView.showOutlineQuickOpen();
        return true;
      case "sources.save":
        sourcesView.save();
        return true;
      case "sources.save-all":
        sourcesView.saveAll();
        return true;
    }
    return false;
  }
};

// ../../front_end/panels/sources/ThreadsSidebarPane.ts
var ThreadsSidebarPane_exports = {};
__export(ThreadsSidebarPane_exports, {
  ThreadsSidebarPane: () => ThreadsSidebarPane
});
import * as i18n33 from "../../core/i18n/i18n.js";
import * as SDK12 from "../../core/sdk/sdk.js";
import * as UI16 from "../../ui/legacy/legacy.js";
import * as Lit4 from "../../ui/lit/lit.js";
import * as VisualLogging11 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/sources/threadsSidebarPane.css.js
var threadsSidebarPane_css_default = `/*
 * Copyright 2017 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .thread-item {
    padding: 3px var(--sys-size-5) 3px var(--sys-size-9);
    position: relative;
    min-height: 18px;
    line-height: 15px;
    display: flex;
    flex-wrap: wrap;
    appearance: none;
    border-width: 0;
    background-color: var(--sys-color-cdt-base-container);
    width: 100%;
  }

  .thread-item + .thread-item {
    border-top: var(--sys-size-1) solid var(--sys-color-divider);
  }

  .thread-item:hover {
    background-color: var(--sys-color-state-hover-on-subtle);
  }

  .thread-item:focus-visible {
    background-color: var(--sys-color-tonal-container);
  }

  .thread-item-title,
  .thread-item-paused-state {
    text-overflow: ellipsis;
    overflow: hidden;
    white-space: nowrap;
  }

  .thread-item-paused-state {
    color: var(--sys-color-state-disabled);
    margin-left: auto;
    padding: 0 10px;
  }

  .selected-thread-icon {
    position: absolute;
    top: 3px;
    left: var(--sys-size-3);
    width: var(--sys-size-8);
    height: var(--sys-size-8);
  }

  @media (forced-colors: active) {
    .thread-item:hover,
    .thread-item:focus-visible {
      forced-color-adjust: none;
      background-color: Highlight;
    }

    .thread-item:hover > div,
    .thread-item:focus-visible > div {
      color: HighlightText;
    }
  }
}

/*# sourceURL=${import.meta.resolve("./threadsSidebarPane.css")} */`;

// ../../front_end/panels/sources/ThreadsSidebarPane.ts
var { html: html17, render: render13, nothing: nothing10 } = Lit4;
var UIStrings17 = {
  /**
   * @description Text in Threads sidebar of the Sources panel.
   */
  paused: "paused"
};
var str_17 = i18n33.i18n.registerUIStrings("panels/sources/ThreadsSidebarPane.ts", UIStrings17);
var i18nString16 = i18n33.i18n.getLocalizedString.bind(void 0, str_17);
var DEFAULT_VIEW8 = (input, _output, target) => {
  render13(html17`
    <style>${threadsSidebarPane_css_default}</style>
    <div role="listbox">
    ${input.threads.map((thread) => html17`
      <button
        class="thread-item"
        @click=${thread.onSelect}
        tabindex="0"
        aria-selected=${thread.selected}
        role="option"
      >
        <div class="thread-item-title">${thread.name}</div>
        <div class="thread-item-paused-state">${thread.paused ? i18nString16(UIStrings17.paused) : ""}</div>
        ${thread.selected ? html17`<devtools-icon name="large-arrow-right-filled" class="selected-thread-icon"></devtools-icon>` : nothing10}
      </button>
    `)}
    </div>
  `, target, { container: { attributes: { jslog: `${VisualLogging11.section("sources.threads")}` } } });
};
var ThreadsSidebarPane = class extends UI16.Widget.VBox {
  #debuggerModels = /* @__PURE__ */ new Set();
  #selectedModel;
  #view;
  constructor(element, view = DEFAULT_VIEW8) {
    super(element);
    this.#view = view;
    const currentTarget = UI16.Context.Context.instance().flavor(SDK12.Target.Target);
    this.#selectedModel = currentTarget?.model(SDK12.DebuggerModel.DebuggerModel) ?? null;
    UI16.Context.Context.instance().addFlavorChangeListener(SDK12.Target.Target, this.#targetFlavorChanged, this);
    SDK12.TargetManager.TargetManager.instance().observeModels(SDK12.DebuggerModel.DebuggerModel, this);
  }
  static shouldBeShown() {
    return SDK12.TargetManager.TargetManager.instance().models(SDK12.DebuggerModel.DebuggerModel).length >= 2;
  }
  wasShown() {
    super.wasShown();
    SDK12.TargetManager.TargetManager.instance().addEventListener(
      SDK12.TargetManager.Events.NAME_CHANGED,
      this.#targetNameChanged
    );
    this.requestUpdate();
  }
  willHide() {
    super.willHide();
    SDK12.TargetManager.TargetManager.instance().removeEventListener(
      SDK12.TargetManager.Events.NAME_CHANGED,
      this.#targetNameChanged
    );
  }
  #getThreadName(debuggerModel) {
    const executionContext = debuggerModel.runtimeModel().defaultExecutionContext();
    return executionContext?.label() || debuggerModel.target().name();
  }
  #handleThreadSelect(debuggerModel) {
    UI16.Context.Context.instance().setFlavor(SDK12.Target.Target, debuggerModel.target());
  }
  #updatePausedState = () => {
    this.requestUpdate();
  };
  #targetNameChanged = (event) => {
    const target = event.data;
    const debuggerModel = target.model(SDK12.DebuggerModel.DebuggerModel);
    if (debuggerModel && this.#debuggerModels.has(debuggerModel)) {
      this.requestUpdate();
    }
  };
  performUpdate() {
    const threads = Array.from(this.#debuggerModels).map((debuggerModel) => ({
      name: this.#getThreadName(debuggerModel),
      paused: debuggerModel.isPaused(),
      selected: this.#selectedModel === debuggerModel,
      onSelect: () => this.#handleThreadSelect(debuggerModel)
    }));
    this.#view({ threads }, void 0, this.contentElement);
  }
  modelAdded(debuggerModel) {
    this.#debuggerModels.add(debuggerModel);
    debuggerModel.addEventListener(SDK12.DebuggerModel.Events.DebuggerPaused, this.#updatePausedState);
    debuggerModel.addEventListener(SDK12.DebuggerModel.Events.DebuggerResumed, this.#updatePausedState);
    debuggerModel.runtimeModel().addEventListener(
      SDK12.RuntimeModel.Events.ExecutionContextChanged,
      this.requestUpdate,
      this
    );
    this.requestUpdate();
  }
  modelRemoved(debuggerModel) {
    this.#debuggerModels.delete(debuggerModel);
    debuggerModel.removeEventListener(SDK12.DebuggerModel.Events.DebuggerPaused, this.#updatePausedState);
    debuggerModel.removeEventListener(SDK12.DebuggerModel.Events.DebuggerResumed, this.#updatePausedState);
    debuggerModel.runtimeModel().removeEventListener(
      SDK12.RuntimeModel.Events.ExecutionContextChanged,
      this.requestUpdate,
      this
    );
    this.requestUpdate();
  }
  #targetFlavorChanged({ data: target }) {
    this.#selectedModel = target.model(SDK12.DebuggerModel.DebuggerModel);
    this.requestUpdate();
  }
};

// ../../front_end/panels/sources/SourcesPanel.ts
var { bindToAction: bindToAction3 } = UI17.UIUtils;
var { widget: widget7 } = UI17.Widget;
var UIStrings18 = {
  /**
   * @description Text that appears when user drags and drops a folder in the Sources panel.
   */
  dropWorkspaceFolderHere: "Drop workspace folder here",
  /**
   * @description Text to show more options.
   */
  moreOptions: "More options",
  /**
   * @description Text in Sources panel.
   */
  groupByFolder: "Group by folder",
  /**
   * @description Text in Sources panel.
   */
  groupByAuthored: "Group by authored/deployed",
  /**
   * @description Text in Sources panel.
   */
  hideIgnoreListed: "Hide ignore-listed sources",
  /**
   * @description Tooltip text that appears when hovering over the resume button in the Sources panel.
   */
  resumeWithAllPausesBlockedForMs: "Resume with all pauses blocked for 500 ms",
  /**
   * @description Tooltip text that appears when hovering over the terminate execution button in the Sources panel.
   */
  terminateCurrentJavascriptCall: "Terminate current JavaScript call",
  /**
   * @description A context menu item in the Sources panel.
   */
  revealInSidebar: "Reveal in navigator sidebar",
  /**
   * @description A context menu item in the Sources panel when debugging JavaScript code.
   * When clicked, the execution is resumed until it reaches the line specified by the right-click that
   * opened the context menu.
   */
  continueToHere: "Continue to here",
  /**
   * @description A context menu item in the Console panel that stores selection as a temporary global variable.
   */
  storeAsGlobalVariable: "Store as global variable",
  /**
   * @description A context menu item in the Console, Sources, and Network panels.
   * @example {string} PH1
   */
  copyS: "Copy {PH1}",
  /**
   * @description A context menu item for strings in the Console, Sources, and Network panels.
   * When clicked, the raw contents of the string is copied to the clipboard.
   */
  copyStringContents: "Copy string contents",
  /**
   * @description A context menu item for strings in the Console, Sources, and Network panels.
   * When clicked, the string is copied to the clipboard as a valid JavaScript literal.
   */
  copyStringAsJSLiteral: "Copy string as JavaScript literal",
  /**
   * @description A context menu item for strings in the Console, Sources, and Network panels.
   * When clicked, the string is copied to the clipboard as a valid JSON literal.
   */
  copyStringAsJSONLiteral: "Copy string as JSON literal",
  /**
   * @description A context menu item in the Sources panel.
   */
  showFunctionDefinition: "Show function definition",
  /**
   * @description Text in Sources panel.
   */
  openInSourcesPanel: "Open in Sources panel",
  /**
   * @description Screen reader announcement when the navigator sidebar is shown in the Sources panel.
   */
  navigatorShown: "Navigator sidebar shown",
  /**
   * @description Screen reader announcement when the navigator sidebar is hidden in the Sources panel.
   */
  navigatorHidden: "Navigator sidebar hidden",
  /**
   * @description Screen reader announcement when the debugger sidebar is shown in the Sources panel.
   */
  debuggerShown: "Debugger sidebar shown",
  /**
   * @description Screen reader announcement when the debugger sidebar is hidden in the Sources panel.
   */
  debuggerHidden: "Debugger sidebar hidden"
};
var str_18 = i18n35.i18n.registerUIStrings("panels/sources/SourcesPanel.ts", UIStrings18);
var i18nString17 = i18n35.i18n.getLocalizedString.bind(void 0, str_18);
var primitiveRemoteObjectTypes = /* @__PURE__ */ new Set(["number", "boolean", "bigint", "undefined"]);
var sourcesPanelInstance;
function isSidebarOpenInSplitSetting(settingName, isVertical) {
  const state = Common16.Settings.Settings.instance().createSetting(settingName, {}).get();
  const orientationState = isVertical ? state.vertical : state.horizontal;
  const showMode = orientationState?.showMode ?? (isVertical ? state.horizontal?.showMode : state.vertical?.showMode);
  return showMode !== UI17.SplitWidget.ShowMode.ONLY_MAIN;
}
function setSidebarOpenInSplitSetting(settingName, isVertical, open) {
  const setting = Common16.Settings.Settings.instance().createSetting(settingName, {});
  const state = setting.get() || {};
  const showMode = open ? UI17.SplitWidget.ShowMode.BOTH : UI17.SplitWidget.ShowMode.ONLY_MAIN;
  const currentOrientationState = (isVertical ? state.vertical : state.horizontal) || {};
  currentOrientationState.showMode = showMode;
  const otherOrientationState = (isVertical ? state.horizontal : state.vertical) || {};
  otherOrientationState.showMode = showMode;
  if (isVertical) {
    state.vertical = currentOrientationState;
    state.horizontal = otherOrientationState;
  } else {
    state.horizontal = currentOrientationState;
    state.vertical = otherOrientationState;
  }
  setting.set(state);
}
var DEFAULT_VIEW9 = (input, _output, target) => {
  render14(html18`
    <style>${sourcesPanel_css_default}</style>
    <devtools-drop-target
        .transferTypes=${[UI17.DropTarget.Type.Folder]}
        message=${i18nString17(UIStrings18.dropWorkspaceFolderHere)}
        @droptargetdrop=${(e) => input.onDrop(e.detail)}>
      <devtools-split-view
          class="widget split-widget ${input.isVertical ? "" : "sources-split-view-vertical"}"
          direction=${input.isVertical ? "column" : "row"}
          sidebar-position="second"
          name="sources-panel-split-view-state"
          sidebar-initial-size="225"
          show=${!input.isTraceApp && input.isDebuggerSidebarOpen ? "both" : "main"}
          @change=${input.onDebuggerSplitChange}>
        <devtools-split-view
            slot="main"
            direction="column"
            sidebar-position="first"
            name="sources-panel-navigator-split-view-state"
            sidebar-initial-size="225"
            show=${input.isNavigatorSidebarOpen ? "both" : "main"}
            @change=${input.onNavigatorSplitChange}>
          <devtools-widget
              slot="sidebar"
              class="navigator-tabbed-pane-container"
              ${widget7(UI17.Widget.WrapperWidget, {
    widget: input.isNavigatorSidebarOpen ? input.navigatorTabbedPane : null
  })}>
          </devtools-widget>
          <devtools-widget
              slot="main"
              ${widget7(UI17.Widget.WrapperWidget, { widget: input.sourcesView })}>
          </devtools-widget>
        </devtools-split-view>
        ${!input.isTraceApp && input.sidebarPaneStackWidget ? input.isVertical ? html18`
          <div
              slot="sidebar"
              class="vbox flex-auto"
              ${widget7(UI17.Widget.VBox, {
    minimumSize: new Geometry2.Size(minToolbarWidth, 25)
  })}>
            ${renderDebugPaneContent(input)}
          </div>
        ` : html18`
          <devtools-split-view
              slot="sidebar"
              direction="column"
              sidebar-position="second"
              name="sources-panel-debugger-sidebar-split-view-state"
              sidebar-initial-size="0.5">
            <div
                slot="main"
                class="vbox flex-auto"
                ${widget7(UI17.Widget.VBox, {
    minimumSize: new Geometry2.Size(minToolbarWidth, 25)
  })}>
              ${renderDebugPaneContent(input)}
            </div>
            ${input.debuggerSidebarTabbedPane ? html18`
              <devtools-widget
                  slot="sidebar"
                  ${widget7(UI17.Widget.WrapperWidget, { widget: input.debuggerSidebarTabbedPane })}>
              </devtools-widget>
            ` : nothing11}
          </devtools-split-view>
        ` : nothing11}
      </devtools-split-view>
    </devtools-drop-target>
  `, target);
};
function renderDebugPaneContent(input) {
  return html18`
    ${input.isDebuggerSidebarOpen ? html18`
      <devtools-toolbar
          class="scripts-debug-toolbar"
          jslog=${VisualLogging12.toolbar("debug").track({
    keydown: "ArrowUp|ArrowLeft|ArrowDown|ArrowRight|Enter|Space"
  })}>
        <devtools-button ${bindToAction3("debugger.toggle-pause")}>
          <devtools-button
              .iconName=${"stop"}
              .variant=${Buttons10.Button.Variant.TOOLBAR}
              .title=${i18nString17(UIStrings18.terminateCurrentJavascriptCall)}
              @click=${input.onTerminateExecution}>
          </devtools-button>
          <devtools-button
              .iconName=${"play"}
              .variant=${Buttons10.Button.Variant.TOOLBAR}
              .title=${i18nString17(UIStrings18.resumeWithAllPausesBlockedForMs)}
              @click=${input.onLongResume}>
          </devtools-button>
        </devtools-button>
        <devtools-button ${bindToAction3("debugger.step-over")}></devtools-button>
        <devtools-button ${bindToAction3("debugger.step-into")}></devtools-button>
        <devtools-button ${bindToAction3("debugger.step-out")}></devtools-button>
        <devtools-button ${bindToAction3("debugger.step")}></devtools-button>
        <div class="toolbar-divider"></div>
        <devtools-button ${bindToAction3("debugger.toggle-breakpoints-active")}></devtools-button>
      </devtools-toolbar>
    ` : nothing11}
    <devtools-widget
        class="flex-none"
        ${widget7(UI17.Widget.WrapperWidget, { widget: input.debuggerPausedMessage })}>
    </devtools-widget>
    <devtools-widget
        class="flex-auto"
        ${widget7(UI17.Widget.WrapperWidget, { widget: input.sidebarPaneStackWidget })}>
    </devtools-widget>
  `;
}
var SourcesPanel = class _SourcesPanel extends UI17.Panel.Panel {
  // Accessed in legacy_test_runner / web_tests.
  workspace;
  navigatorTabbedLocation;
  watchSidebarPane;
  sidebarPaneStack;
  #view;
  #togglePauseAction;
  #stepOverAction;
  #stepIntoAction;
  #stepOutAction;
  #stepAction;
  #toggleBreakpointsActiveAction;
  #debuggerPausedMessage;
  #overlayLoggables;
  #isVertical = true;
  #isNavigatorSidebarOpen;
  #isDebuggerSidebarOpen;
  #showSourcesViewInWrapper = false;
  #sourcesView;
  threadsSidebarPane;
  #callstackPane;
  #lastModificationTime;
  #paused;
  #updateDebuggerButtonsGeneration = 0;
  #pendingDebuggerPausedEvent = false;
  #switchToPausedTargetTimeout;
  #extensionSidebarPanesContainer;
  #debuggerSidebarTabbedLocation = null;
  #lastPausedTarget = null;
  constructor(view = DEFAULT_VIEW9) {
    super("sources");
    this.#view = view;
    this.workspace = Workspace23.Workspace.WorkspaceImpl.instance();
    this.#togglePauseAction = UI17.ActionRegistry.ActionRegistry.instance().getAction("debugger.toggle-pause");
    this.#stepOverAction = UI17.ActionRegistry.ActionRegistry.instance().getAction("debugger.step-over");
    this.#stepIntoAction = UI17.ActionRegistry.ActionRegistry.instance().getAction("debugger.step-into");
    this.#stepOutAction = UI17.ActionRegistry.ActionRegistry.instance().getAction("debugger.step-out");
    this.#stepAction = UI17.ActionRegistry.ActionRegistry.instance().getAction("debugger.step");
    this.#toggleBreakpointsActiveAction = UI17.ActionRegistry.ActionRegistry.instance().getAction("debugger.toggle-breakpoints-active");
    this.#debuggerPausedMessage = new DebuggerPausedMessage(void 0, [
      SDK13.EventBreakpointsModel.EventBreakpointsManager.instance(),
      Bindings10.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance(),
      Breakpoints4.BreakpointManager.BreakpointManager.instance(),
      Common16.Settings.Settings.instance()
    ]);
    this.navigatorTabbedLocation = UI17.ViewManager.ViewManager.instance().createTabbedLocation(
      this.#revealNavigatorSidebar.bind(this),
      "navigator-view",
      true,
      true
    );
    const tabbedPane = this.navigatorTabbedLocation.tabbedPane();
    tabbedPane.setMinimumSize(100, 25);
    tabbedPane.element.classList.add("navigator-tabbed-pane");
    tabbedPane.headerElement().setAttribute(
      "jslog",
      `${VisualLogging12.toolbar("navigator").track({ keydown: "ArrowUp|ArrowLeft|ArrowDown|ArrowRight|Enter|Space" })}`
    );
    const navigatorMenuButton = new UI17.ContextMenu.MenuButton();
    navigatorMenuButton.populateMenuCall = this.#populateNavigatorMenu.bind(this);
    navigatorMenuButton.jslogContext = "more-options";
    navigatorMenuButton.iconName = "dots-vertical";
    navigatorMenuButton.title = i18nString17(UIStrings18.moreOptions);
    tabbedPane.rightToolbar().appendToolbarItem(new UI17.Toolbar.ToolbarItem(navigatorMenuButton));
    this.#sourcesView = new SourcesView();
    this.#sourcesView.addEventListener("EditorSelected" /* EDITOR_SELECTED */, this.#editorSelected.bind(this));
    this.#sourcesView.addEventListener("EditorClosed" /* EDITOR_CLOSED */, this.#editorClosed.bind(this));
    if (!window.opener) {
      window.addEventListener("beforeunload", this.handleBeforeUnload, true);
    }
    this.#sourcesView.onToggleNavigatorSidebar = this.toggleNavigatorSidebar.bind(this);
    this.#sourcesView.onToggleDebuggerSidebar = this.toggleDebuggerSidebar.bind(this);
    this.#isNavigatorSidebarOpen = isSidebarOpenInSplitSetting("sources-panel-navigator-split-view-state", true);
    this.#isDebuggerSidebarOpen = isSidebarOpenInSplitSetting("sources-panel-split-view-state", this.#isVertical);
    this.#sourcesView.isNavigatorSidebarOpen = this.#isNavigatorSidebarOpen;
    this.#sourcesView.isDebuggerSidebarOpen = this.#isDebuggerSidebarOpen;
    this.threadsSidebarPane = null;
    this.watchSidebarPane = UI17.ViewManager.ViewManager.instance().view("sources.watch");
    this.#callstackPane = CallStackSidebarPane.instance();
    Common16.Settings.Settings.instance().resolve(Settings11.MainSettings.sidebarPositionSettingDescriptor).addChangeListener(() => this.#updateSidebarPosition());
    this.#updateSidebarPosition(true);
    void this.#updateDebuggerButtonsAndStatus();
    this.#setTarget(UI17.Context.Context.instance().flavor(SDK13.Target.Target));
    Common16.Settings.Settings.instance().resolve(SDK13.SDKSettings.breakpointsActiveSettingDescriptor).addChangeListener(this.#breakpointsActiveStateChanged, this);
    UI17.Context.Context.instance().addFlavorChangeListener(SDK13.Target.Target, this.#onCurrentTargetChanged, this);
    UI17.Context.Context.instance().addFlavorChangeListener(
      StackTrace3.StackTrace.DebuggableFrameFlavor,
      this.#callFrameChanged,
      this
    );
    SDK13.TargetManager.TargetManager.instance().addModelListener(
      SDK13.DebuggerModel.DebuggerModel,
      SDK13.DebuggerModel.Events.DebuggerWasEnabled,
      this.#debuggerWasEnabled,
      this
    );
    SDK13.TargetManager.TargetManager.instance().addModelListener(
      SDK13.DebuggerModel.DebuggerModel,
      SDK13.DebuggerModel.Events.DebuggerPaused,
      this.#debuggerPaused,
      this
    );
    SDK13.TargetManager.TargetManager.instance().addModelListener(
      SDK13.DebuggerModel.DebuggerModel,
      SDK13.DebuggerModel.Events.DebugInfoAttached,
      this.#debugInfoAttached,
      this
    );
    SDK13.TargetManager.TargetManager.instance().addModelListener(
      SDK13.DebuggerModel.DebuggerModel,
      SDK13.DebuggerModel.Events.DebuggerResumed,
      (event) => this.#debuggerResumed(event.data)
    );
    SDK13.TargetManager.TargetManager.instance().addModelListener(
      SDK13.DebuggerModel.DebuggerModel,
      SDK13.DebuggerModel.Events.GlobalObjectCleared,
      (event) => this.#debuggerResumed(event.data)
    );
    PanelCommon3.ExtensionServer.ExtensionServer.instance().addEventListener(
      PanelCommon3.ExtensionServer.Events.SidebarPaneAdded,
      this.#extensionSidebarPaneAdded,
      this
    );
    SDK13.TargetManager.TargetManager.instance().observeTargets(this);
    this.#lastModificationTime = -Infinity;
  }
  #setNavigatorSidebarOpen(isOpen) {
    if (this.#isNavigatorSidebarOpen === isOpen) {
      return;
    }
    this.#isNavigatorSidebarOpen = isOpen;
    setSidebarOpenInSplitSetting("sources-panel-navigator-split-view-state", true, isOpen);
    this.#sourcesView.isNavigatorSidebarOpen = isOpen;
    this.performUpdate();
  }
  #setDebuggerSidebarOpen(isOpen) {
    if (this.#isDebuggerSidebarOpen === isOpen) {
      return;
    }
    this.#isDebuggerSidebarOpen = isOpen;
    setSidebarOpenInSplitSetting("sources-panel-split-view-state", this.#isVertical, isOpen);
    this.#sourcesView.isDebuggerSidebarOpen = isOpen;
    this.performUpdate();
  }
  performUpdate() {
    this.#view(
      {
        isVertical: this.#isVertical,
        isNavigatorSidebarOpen: this.#isNavigatorSidebarOpen,
        isDebuggerSidebarOpen: this.#isDebuggerSidebarOpen,
        isTraceApp: Root2.Runtime.Runtime.isTraceApp(),
        navigatorTabbedPane: this.navigatorTabbedLocation.tabbedPane(),
        sourcesView: this.#showSourcesViewInWrapper ? null : this.#sourcesView,
        debuggerPausedMessage: this.#debuggerPausedMessage,
        sidebarPaneStackWidget: this.sidebarPaneStack?.widget() ?? null,
        debuggerSidebarTabbedPane: this.#debuggerSidebarTabbedLocation?.tabbedPane() ?? null,
        onNavigatorSplitChange: (event) => {
          this.#setNavigatorSidebarOpen(event.detail === UI17.SplitWidget.ShowMode.BOTH);
        },
        onDebuggerSplitChange: (event) => {
          this.#setDebuggerSidebarOpen(event.detail === UI17.SplitWidget.ShowMode.BOTH);
        },
        onTerminateExecution: this.#terminateExecution.bind(this),
        onLongResume: this.#longResume.bind(this),
        onDrop: this.#handleDrop.bind(this)
      },
      void 0,
      this.contentElement
    );
  }
  static instance(opts = { forceNew: null }) {
    const { forceNew } = opts;
    if (!sourcesPanelInstance || forceNew) {
      sourcesPanelInstance = new _SourcesPanel();
    }
    return sourcesPanelInstance;
  }
  static updateResizerAndSidebarButtons(panel2) {
    const isInWrapper = Boolean(UI17.Context.Context.instance().flavor(QuickSourceView)) && !UI17.InspectorView.InspectorView.instance().isDrawerMinimized();
    panel2.#sourcesView.setLayoutMode(panel2.#isVertical, isInWrapper);
  }
  static setShowSourcesViewInWrapper(panel2, showInWrapper) {
    if (panel2.#showSourcesViewInWrapper === showInWrapper) {
      return;
    }
    panel2.#showSourcesViewInWrapper = showInWrapper;
    panel2.performUpdate();
  }
  targetAdded(_target) {
    this.showThreadsIfNeeded();
  }
  targetRemoved(_target) {
  }
  showThreadsIfNeeded() {
    if (ThreadsSidebarPane.shouldBeShown() && !this.threadsSidebarPane) {
      this.threadsSidebarPane = UI17.ViewManager.ViewManager.instance().view("sources.threads");
      if (this.sidebarPaneStack && this.threadsSidebarPane) {
        this.sidebarPaneStack.appendView(
          this.threadsSidebarPane,
          this.#isVertical ? this.watchSidebarPane : this.#callstackPane
        );
      }
    }
  }
  #setTarget(target) {
    if (!target) {
      return;
    }
    const debuggerModel = target.model(SDK13.DebuggerModel.DebuggerModel);
    if (!debuggerModel) {
      return;
    }
    if (debuggerModel.isPaused()) {
      this.#showDebuggerPausedDetails(
        debuggerModel.debuggerPausedDetails()
      );
    } else {
      this.#paused = false;
      this.#clearInterface();
      this.#sourcesView.toggleDebuggerSidebarButtonEnabled(true);
    }
  }
  #onCurrentTargetChanged({ data: target }) {
    this.#setTarget(target);
  }
  paused() {
    return this.#paused || false;
  }
  wasShown() {
    UI17.Context.Context.instance().setFlavor(_SourcesPanel, this);
    super.wasShown();
    const wrapperView = UI17.Context.Context.instance().flavor(QuickSourceView);
    if (wrapperView) {
      wrapperView.hideViewInWrapper();
      UI17.InspectorView.InspectorView.instance().setDrawerMinimized(true);
      _SourcesPanel.updateResizerAndSidebarButtons(this);
    }
    _SourcesPanel.setShowSourcesViewInWrapper(this, false);
    this.#callstackPane.requestUpdate();
  }
  willHide() {
    super.willHide();
    UI17.Context.Context.instance().setFlavor(_SourcesPanel, null);
    const wrapperView = UI17.Context.Context.instance().flavor(QuickSourceView);
    if (wrapperView) {
      wrapperView.showViewInWrapper();
      UI17.InspectorView.InspectorView.instance().setDrawerMinimized(false);
      _SourcesPanel.updateResizerAndSidebarButtons(this);
    }
  }
  resolveLocation(locationName) {
    if (locationName === "sources.sidebar-top" || locationName === "sources.sidebar-bottom" || locationName === "sources.sidebar-tabs") {
      return this.sidebarPaneStack || null;
    }
    return this.navigatorTabbedLocation;
  }
  ensureSourcesViewVisible() {
    if (UI17.Context.Context.instance().flavor(QuickSourceView)) {
      return true;
    }
    if (!UI17.InspectorView.InspectorView.instance().canSelectPanel("sources")) {
      return false;
    }
    void UI17.ViewManager.ViewManager.instance().showView("sources");
    return true;
  }
  onResize() {
    if (Common16.Settings.Settings.instance().resolve(Settings11.MainSettings.sidebarPositionSettingDescriptor).get() === "auto") {
      this.element.window().requestAnimationFrame(() => this.#updateSidebarPosition());
    }
  }
  searchableView() {
    return this.#sourcesView.searchableView();
  }
  toggleNavigatorSidebar() {
    const isOpen = !this.#isNavigatorSidebarOpen;
    this.#setNavigatorSidebarOpen(isOpen);
    UI17.ARIAUtils.LiveAnnouncer.alert(isOpen ? i18nString17(UIStrings18.navigatorShown) : i18nString17(UIStrings18.navigatorHidden));
  }
  toggleDebuggerSidebar() {
    const isOpen = !this.#isDebuggerSidebarOpen;
    this.#setDebuggerSidebarOpen(isOpen);
    UI17.ARIAUtils.LiveAnnouncer.alert(isOpen ? i18nString17(UIStrings18.debuggerShown) : i18nString17(UIStrings18.debuggerHidden));
    this.sidebarPaneStack?.notifyVisibilityChanged(isOpen);
  }
  #debuggerPaused(event) {
    const debuggerModel = event.data;
    const details = debuggerModel.debuggerPausedDetails();
    if (!this.#paused && Common16.Settings.Settings.instance().resolve(Settings11.SourcesSettings.autoFocusOnDebuggerPausedEnabledSettingDescriptor).get()) {
      void this.setAsCurrentPanel();
    }
    const previousGeneration = this.#updateDebuggerButtonsGeneration;
    if (UI17.Context.Context.instance().flavor(SDK13.Target.Target) === debuggerModel.target()) {
      this.#showDebuggerPausedDetails(details);
    } else if (!this.#paused) {
      UI17.Context.Context.instance().setFlavor(SDK13.Target.Target, debuggerModel.target());
    }
    Badges2.UserBadges.instance().recordAction(Badges2.BadgeAction.DEBUGGER_PAUSED);
    if (this.#paused && this.#updateDebuggerButtonsGeneration !== previousGeneration) {
      this.#pendingDebuggerPausedEvent = true;
    } else {
      window.dispatchEvent(new CustomEvent("DevTools.DebuggerPaused", { bubbles: true, cancelable: true }));
    }
  }
  #debugInfoAttached(event) {
    const { debuggerModel } = event.data;
    if (!debuggerModel.isPaused()) {
      return;
    }
    const details = debuggerModel.debuggerPausedDetails();
    if (details && UI17.Context.Context.instance().flavor(SDK13.Target.Target) === debuggerModel.target()) {
      this.#showDebuggerPausedDetails(details);
    }
  }
  #showDebuggerPausedDetails(details) {
    this.#paused = true;
    void this.#updateDebuggerButtonsAndStatus();
    UI17.Context.Context.instance().setFlavor(SDK13.DebuggerModel.DebuggerPausedDetails, details);
    this.#sourcesView.toggleDebuggerSidebarButtonEnabled(false);
    this.#revealDebuggerSidebar();
    const pausedTarget = details.debuggerModel.target();
    if (this.threadsSidebarPane && this.#lastPausedTarget?.deref() !== pausedTarget && pausedTarget !== SDK13.TargetManager.TargetManager.instance().primaryPageTarget()) {
      void this.sidebarPaneStack?.showView(this.threadsSidebarPane);
    }
    window.focus();
    Host9.InspectorFrontendHost.InspectorFrontendHostInstance.bringToFront();
    const withOverlay = UI17.Context.Context.instance().flavor(SDK13.Target.Target)?.model(SDK13.OverlayModel.OverlayModel) && !Common16.Settings.Settings.instance().resolve(SDK13.SDKSettings.disablePausedStateOverlaySettingDescriptor).get();
    if (withOverlay && !this.#overlayLoggables) {
      this.#overlayLoggables = { debuggerPausedMessage: {}, resumeButton: {}, stepOverButton: {} };
      VisualLogging12.registerLoggable(
        this.#overlayLoggables.debuggerPausedMessage,
        `${VisualLogging12.dialog("debugger-paused")}`,
        null,
        new DOMRect(0, 0, 200, 20)
      );
      VisualLogging12.registerLoggable(
        this.#overlayLoggables.resumeButton,
        `${VisualLogging12.action("debugger.toggle-pause")}`,
        this.#overlayLoggables.debuggerPausedMessage,
        new DOMRect(0, 0, 20, 20)
      );
      VisualLogging12.registerLoggable(
        this.#overlayLoggables.stepOverButton,
        `${VisualLogging12.action("debugger.step-over")}`,
        this.#overlayLoggables.debuggerPausedMessage,
        new DOMRect(0, 0, 20, 20)
      );
    }
    this.#lastPausedTarget = new WeakRef(details.debuggerModel.target());
  }
  #maybeLogOverlayAction() {
    if (!this.#overlayLoggables) {
      return;
    }
    const byOverlayButton = !document.hasFocus();
    window.setTimeout(() => {
      if (!this.#overlayLoggables) {
        return;
      }
      if (byOverlayButton) {
        const details = UI17.Context.Context.instance().flavor(SDK13.DebuggerModel.DebuggerPausedDetails);
        VisualLogging12.logClick(
          this.#paused && details?.reason === Debugger.PausedEventReason.Step ? this.#overlayLoggables.stepOverButton : this.#overlayLoggables.resumeButton,
          new MouseEvent("click")
        );
      }
      if (!this.#paused) {
        VisualLogging12.logResize(this.#overlayLoggables.debuggerPausedMessage, new DOMRect(0, 0, 0, 0));
        this.#overlayLoggables = void 0;
      }
    }, 500);
  }
  #debuggerResumed(debuggerModel) {
    this.#maybeLogOverlayAction();
    const target = debuggerModel.target();
    if (UI17.Context.Context.instance().flavor(SDK13.Target.Target) !== target) {
      return;
    }
    this.#paused = false;
    this.#clearInterface();
    this.#sourcesView.toggleDebuggerSidebarButtonEnabled(true);
    this.#switchToPausedTargetTimeout = window.setTimeout(this.#switchToPausedTarget.bind(this, debuggerModel), 500);
  }
  #debuggerWasEnabled(event) {
    const debuggerModel = event.data;
    if (UI17.Context.Context.instance().flavor(SDK13.Target.Target) !== debuggerModel.target()) {
      return;
    }
    void this.#updateDebuggerButtonsAndStatus();
  }
  get visibleView() {
    return this.#sourcesView.visibleView();
  }
  async showUISourceCode(uiSourceCode, location, omitFocus) {
    if (omitFocus) {
      if (this.isHidden() && !UI17.Context.Context.instance().flavor(QuickSourceView)) {
        return;
      }
    } else {
      this.#showEditor();
    }
    await this.#sourcesView.showSourceLocation(uiSourceCode, location, omitFocus);
  }
  #showEditor() {
    if (UI17.Context.Context.instance().flavor(QuickSourceView)) {
      return;
    }
    void this.setAsCurrentPanel();
  }
  async showUILocation(uiLocation, omitFocus) {
    const { uiSourceCode, lineNumber, columnNumber } = uiLocation;
    await this.showUISourceCode(uiSourceCode, { lineNumber, columnNumber }, omitFocus);
  }
  async revealInNavigator(uiSourceCode, skipReveal) {
    const viewManager = UI17.ViewManager.ViewManager.instance();
    for (const view of viewManager.viewsForLocation(UI17.ViewManager.ViewLocationValues.NAVIGATOR_VIEW)) {
      const navigatorView = await view.widget();
      if (navigatorView instanceof SourcesNavigatorView && navigatorView.acceptProject(uiSourceCode.project())) {
        this.navigatorTabbedLocation.tabbedPane().selectTab(view.viewId(), true);
        if (!skipReveal) {
          this.#setNavigatorSidebarOpen(true);
        }
        await navigatorView.updateComplete;
        navigatorView.revealUISourceCode(uiSourceCode, true);
        if (!skipReveal) {
          navigatorView.focus();
        }
        break;
      }
    }
  }
  #addSettingMenuItem(contextMenu, setting, menuText) {
    contextMenu.appendCheckboxItem(
      menuText,
      () => setting.set(!setting.get()),
      { checked: setting.get(), jslogContext: setting.name }
    );
  }
  #populateNavigatorMenu(contextMenu) {
    contextMenu.appendItemsAtLocation("navigatorMenu");
    this.#addSettingMenuItem(
      contextMenu.viewSection(),
      Common16.Settings.Settings.instance().resolve(Settings11.SourcesSettings.navigatorGroupByFolderSettingDescriptor),
      i18nString17(UIStrings18.groupByFolder)
    );
    this.#addSettingMenuItem(
      contextMenu.viewSection(),
      Common16.Settings.Settings.instance().resolve(Settings11.SourcesSettings.navigatorGroupByAuthoredSettingDescriptor),
      i18nString17(UIStrings18.groupByAuthored)
    );
    this.#addSettingMenuItem(
      contextMenu.viewSection(),
      Common16.Settings.Settings.instance().resolve(Settings11.SourcesSettings.navigatorJustMyCodeSettingDescriptor),
      i18nString17(UIStrings18.hideIgnoreListed)
    );
  }
  updateLastModificationTime() {
    this.#lastModificationTime = window.performance.now();
  }
  async #callFrameChanged() {
    const frameFlavor = UI17.Context.Context.instance().flavor(StackTrace3.StackTrace.DebuggableFrameFlavor);
    const uiLocation = frameFlavor?.frame.toUiLocation(this.workspace);
    if (!uiLocation) {
      return;
    }
    if (window.performance.now() - this.#lastModificationTime < lastModificationTimeout) {
      return;
    }
    await this.#sourcesView.showSourceLocation(uiLocation.uiSourceCode, uiLocation, void 0, true);
  }
  async #updateDebuggerButtonsAndStatus() {
    const generation = ++this.#updateDebuggerButtonsGeneration;
    const currentTarget = UI17.Context.Context.instance().flavor(SDK13.Target.Target);
    const currentDebuggerModel = currentTarget ? currentTarget.model(SDK13.DebuggerModel.DebuggerModel) : null;
    const paused = this.#paused;
    if (!paused) {
      this.#pendingDebuggerPausedEvent = false;
    }
    const details = paused && currentDebuggerModel ? currentDebuggerModel.debuggerPausedDetails() : null;
    await this.#debuggerPausedMessage.render(
      details,
      Bindings10.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance(),
      Breakpoints4.BreakpointManager.BreakpointManager.instance()
    );
    await this.#debuggerPausedMessage.updateComplete;
    if (generation !== this.#updateDebuggerButtonsGeneration) {
      return;
    }
    if (!currentDebuggerModel) {
      this.#togglePauseAction.setEnabled(false);
      this.#stepOverAction.setEnabled(false);
      this.#stepIntoAction.setEnabled(false);
      this.#stepOutAction.setEnabled(false);
      this.#stepAction.setEnabled(false);
    } else if (paused) {
      this.#togglePauseAction.setToggled(true);
      this.#togglePauseAction.setEnabled(true);
      this.#stepOverAction.setEnabled(true);
      this.#stepIntoAction.setEnabled(true);
      this.#stepOutAction.setEnabled(true);
      this.#stepAction.setEnabled(true);
    } else {
      this.#togglePauseAction.setToggled(false);
      this.#togglePauseAction.setEnabled(!currentDebuggerModel.isPausing());
      this.#stepOverAction.setEnabled(false);
      this.#stepIntoAction.setEnabled(false);
      this.#stepOutAction.setEnabled(false);
      this.#stepAction.setEnabled(false);
    }
    if (details) {
      this.updateDebuggerButtonsAndStatusForTest();
    }
    if (paused && this.#pendingDebuggerPausedEvent) {
      this.#pendingDebuggerPausedEvent = false;
      window.dispatchEvent(new CustomEvent("DevTools.DebuggerPaused", { bubbles: true, cancelable: true }));
    }
  }
  updateDebuggerButtonsAndStatusForTest() {
  }
  #clearInterface() {
    void this.#updateDebuggerButtonsAndStatus();
    UI17.Context.Context.instance().setFlavor(SDK13.DebuggerModel.DebuggerPausedDetails, null);
    if (this.#switchToPausedTargetTimeout) {
      clearTimeout(this.#switchToPausedTargetTimeout);
    }
  }
  #switchToPausedTarget(debuggerModel) {
    this.#switchToPausedTargetTimeout = void 0;
    if (this.#paused || debuggerModel.isPaused()) {
      return;
    }
    for (const debuggerModel2 of SDK13.TargetManager.TargetManager.instance().models(SDK13.DebuggerModel.DebuggerModel)) {
      if (debuggerModel2.isPaused()) {
        UI17.Context.Context.instance().setFlavor(SDK13.Target.Target, debuggerModel2.target());
        break;
      }
    }
  }
  runSnippet() {
    const uiSourceCode = this.#sourcesView.currentUISourceCode();
    if (uiSourceCode) {
      void Snippets5.ScriptSnippetFileSystem.evaluateScriptSnippet(uiSourceCode);
    }
  }
  #editorSelected(event) {
    const uiSourceCode = event.data;
    UI17.Context.Context.instance().setFlavor(Workspace23.UISourceCode.UISourceCode, uiSourceCode);
    if (!this.#showSourcesViewInWrapper && Common16.Settings.Settings.instance().resolve(Settings11.SourcesSettings.autoRevealInNavigatorSettingDescriptor).get()) {
      void this.revealInNavigator(uiSourceCode, true);
    }
  }
  #editorClosed({ data: { uiSourceCode } }) {
    const context = UI17.Context.Context.instance();
    const currentFlavor = context.flavor(Workspace23.UISourceCode.UISourceCode);
    const flavorScriptId = currentFlavor?.canonicalScriptId();
    if (currentFlavor === uiSourceCode || flavorScriptId && flavorScriptId === uiSourceCode.canonicalScriptId()) {
      context.setFlavor(Workspace23.UISourceCode.UISourceCode, null);
    }
  }
  handleBeforeUnload = (event) => {
    if (event.returnValue) {
      return;
    }
    const unsavedSourceCodes = Workspace23.Workspace.WorkspaceImpl.instance().uiSourceCodesForProjectType(Workspace23.Workspace.projectTypes.FileSystem).filter((uiSourceCode) => uiSourceCode.isDirty());
    if (!unsavedSourceCodes.length) {
      return;
    }
    event.returnValue = true;
    void UI17.ViewManager.ViewManager.instance().showView("sources");
    for (const sourceCode of unsavedSourceCodes) {
      void Common16.Revealer.reveal(sourceCode);
    }
  };
  togglePause() {
    const target = UI17.Context.Context.instance().flavor(SDK13.Target.Target);
    if (!target) {
      return true;
    }
    const debuggerModel = target.model(SDK13.DebuggerModel.DebuggerModel);
    if (!debuggerModel) {
      return true;
    }
    if (this.#paused) {
      this.#paused = false;
      debuggerModel.resume();
    } else {
      debuggerModel.pause();
    }
    this.#clearInterface();
    return true;
  }
  #prepareToResume() {
    if (!this.#paused) {
      return null;
    }
    this.#paused = false;
    this.#clearInterface();
    const target = UI17.Context.Context.instance().flavor(SDK13.Target.Target);
    return target ? target.model(SDK13.DebuggerModel.DebuggerModel) : null;
  }
  #longResume() {
    const debuggerModel = this.#prepareToResume();
    if (debuggerModel) {
      debuggerModel.skipAllPausesUntilReloadOrTimeout(500);
      debuggerModel.resume();
    }
  }
  #terminateExecution() {
    const debuggerModel = this.#prepareToResume();
    if (debuggerModel) {
      void debuggerModel.runtimeModel().terminateExecution();
      debuggerModel.resume();
    }
  }
  stepOver() {
    const debuggerModel = this.#prepareToResume();
    if (debuggerModel) {
      void debuggerModel.stepOver();
    }
    return true;
  }
  stepInto() {
    const debuggerModel = this.#prepareToResume();
    if (debuggerModel) {
      void debuggerModel.stepInto();
    }
    return true;
  }
  stepIntoAsync() {
    const debuggerModel = this.#prepareToResume();
    if (debuggerModel) {
      debuggerModel.scheduleStepIntoAsync();
    }
    return true;
  }
  stepOut() {
    const debuggerModel = this.#prepareToResume();
    if (debuggerModel) {
      void debuggerModel.stepOut();
    }
    return true;
  }
  async #continueToLocation(uiLocation) {
    const executionContext = UI17.Context.Context.instance().flavor(SDK13.RuntimeModel.ExecutionContext);
    if (!executionContext) {
      return;
    }
    const rawLocations = await Bindings10.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().uiLocationToRawLocations(
      uiLocation.uiSourceCode,
      uiLocation.lineNumber,
      0
    );
    const rawLocation = rawLocations.find((location) => location.debuggerModel === executionContext.debuggerModel);
    if (rawLocation && this.#prepareToResume()) {
      rawLocation.continueToLocation();
    }
  }
  toggleBreakpointsActive() {
    const setting = Common16.Settings.Settings.instance().resolve(SDK13.SDKSettings.breakpointsActiveSettingDescriptor);
    setting.set(!setting.get());
  }
  #breakpointsActiveStateChanged() {
    const active = Common16.Settings.Settings.instance().resolve(SDK13.SDKSettings.breakpointsActiveSettingDescriptor).get();
    this.#toggleBreakpointsActiveAction.setToggled(!active);
    this.#sourcesView.toggleBreakpointsActiveState(active);
    if (this.#paused) {
      void this.#updateDebuggerButtonsAndStatus();
    }
  }
  appendApplicableItems(event, contextMenu, target) {
    if (target instanceof Workspace23.UISourceCode.UISourceCode) {
      this.#appendUISourceCodeItems(event, contextMenu, target);
      return;
    }
    if (target instanceof UISourceCodeFrame) {
      this.#appendUISourceCodeFrameItems(contextMenu, target);
      return;
    }
    if (target instanceof Workspace23.UISourceCode.UILocation) {
      this.appendUILocationItems(contextMenu, target);
      return;
    }
    if (target instanceof SDK13.RemoteObject.RemoteObject) {
      this.#appendRemoteObjectItems(contextMenu, target);
      return;
    }
    this.#appendNetworkRequestItems(contextMenu, target);
  }
  #appendUISourceCodeItems(event, contextMenu, uiSourceCode) {
    if (!event.target) {
      return;
    }
    const eventTarget = event.target;
    if (!uiSourceCode.project().isServiceProject() && !eventTarget.isSelfOrDescendant(this.navigatorTabbedLocation.widget().element) && !(Common16.Settings.Settings.instance().resolve(Settings11.SourcesSettings.navigatorJustMyCodeSettingDescriptor).get() && Workspace23.IgnoreListManager.IgnoreListManager.instance().isUserOrSourceMapIgnoreListedUISourceCode(
      uiSourceCode
    ))) {
      contextMenu.revealSection().appendItem(
        i18nString17(UIStrings18.revealInSidebar),
        this.revealInNavigator.bind(this, uiSourceCode),
        {
          jslogContext: "sources.reveal-in-navigator-sidebar"
        }
      );
    }
    const openAiAssistanceId = "drjones.sources-panel-context";
    if (UI17.ActionRegistry.ActionRegistry.instance().hasAction(openAiAssistanceId)) {
      const editorElement = this.element.querySelector("devtools-text-editor");
      if (!eventTarget.isSelfOrDescendant(editorElement) && uiSourceCode.contentType().isTextType()) {
        UI17.Context.Context.instance().setFlavor(Workspace23.UISourceCode.UISourceCode, uiSourceCode);
        contextMenu.footerSection().appendAction(openAiAssistanceId);
      }
    }
    if (uiSourceCode.contentType().hasScripts() && Bindings10.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().scriptsForUISourceCode(uiSourceCode).every((script) => script.isJavaScript())) {
      this.#callstackPane.appendIgnoreListURLContextMenuItems(contextMenu, uiSourceCode);
    }
  }
  #appendUISourceCodeFrameItems(contextMenu, target) {
    if (target.uiSourceCode().contentType().isFromSourceMap() || target.textEditor.state.selection.main.empty) {
      return;
    }
    contextMenu.debugSection().appendAction("debugger.evaluate-selection");
  }
  appendUILocationItems(contextMenu, uiLocation) {
    const uiSourceCode = uiLocation.uiSourceCode;
    if (!Bindings10.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().scriptsForUISourceCode(uiSourceCode).every((script) => script.isJavaScript())) {
      return;
    }
    const contentType = uiSourceCode.contentType();
    if (contentType.hasScripts()) {
      const target = UI17.Context.Context.instance().flavor(SDK13.Target.Target);
      const debuggerModel = target ? target.model(SDK13.DebuggerModel.DebuggerModel) : null;
      if (debuggerModel?.isPaused()) {
        contextMenu.debugSection().appendItem(
          i18nString17(UIStrings18.continueToHere),
          this.#continueToLocation.bind(this, uiLocation),
          { jslogContext: "continue-to-here" }
        );
      }
      this.#callstackPane.appendIgnoreListURLContextMenuItems(contextMenu, uiSourceCode);
    }
  }
  #appendRemoteObjectItems(contextMenu, remoteObject) {
    const indent = Common16.Settings.Settings.instance().resolve(SDK13.SDKSettings.textEditorIndentSettingDescriptor).get();
    const executionContext = UI17.Context.Context.instance().flavor(SDK13.RuntimeModel.ExecutionContext);
    function getObjectTitle() {
      if (remoteObject.type === "wasm") {
        return remoteObject.subtype;
      }
      if (remoteObject.subtype === "node") {
        return "outerHTML";
      }
      return remoteObject.type;
    }
    const copyContextMenuTitle = getObjectTitle();
    contextMenu.debugSection().appendItem(
      i18nString17(UIStrings18.storeAsGlobalVariable),
      () => executionContext?.target().model(SDK13.ConsoleModel.ConsoleModel)?.saveToTempVariable(executionContext, remoteObject),
      { jslogContext: "store-as-global-variable" }
    );
    const ctxMenuClipboardSection = contextMenu.clipboardSection();
    const inspectorFrontendHost = Host9.InspectorFrontendHost.InspectorFrontendHostInstance;
    if (remoteObject.type === "string") {
      ctxMenuClipboardSection.appendItem(i18nString17(UIStrings18.copyStringContents), () => {
        inspectorFrontendHost.copyText(remoteObject.value);
      }, { jslogContext: "copy-string-contents" });
      ctxMenuClipboardSection.appendItem(i18nString17(UIStrings18.copyStringAsJSLiteral), () => {
        inspectorFrontendHost.copyText(Platform13.StringUtilities.formatAsJSLiteral(remoteObject.value));
      }, { jslogContext: "copy-string-as-js-literal" });
      ctxMenuClipboardSection.appendItem(i18nString17(UIStrings18.copyStringAsJSONLiteral), () => {
        inspectorFrontendHost.copyText(JSON.stringify(remoteObject.value));
      }, { jslogContext: "copy-string-as-json-literal" });
    } else if (primitiveRemoteObjectTypes.has(remoteObject.type)) {
      ctxMenuClipboardSection.appendItem(i18nString17(UIStrings18.copyS, { PH1: String(copyContextMenuTitle) }), () => {
        inspectorFrontendHost.copyText(remoteObject.description);
      }, { jslogContext: "copy-primitive" });
    } else if (remoteObject.type === "object") {
      const copyDecodedValueHandler = async () => {
        const result = await remoteObject.callFunctionJSON(toStringForClipboard, [{
          value: {
            subtype: remoteObject.subtype,
            indent
          }
        }]);
        inspectorFrontendHost.copyText(result);
      };
      ctxMenuClipboardSection.appendItem(
        i18nString17(UIStrings18.copyS, { PH1: String(copyContextMenuTitle) }),
        copyDecodedValueHandler,
        { jslogContext: "copy-object" }
      );
    } else if (remoteObject.type === "function") {
      contextMenu.debugSection().appendItem(
        i18nString17(UIStrings18.showFunctionDefinition),
        this.showFunctionDefinition.bind(this, remoteObject),
        { jslogContext: "show-function-definition" }
      );
    }
    function toStringForClipboard(data) {
      const subtype = data.subtype;
      const indent2 = data.indent;
      if (subtype === "map") {
        if (this instanceof Map) {
          const elements = Array.from(this.entries());
          const literal = elements.length === 0 ? "" : JSON.stringify(elements, null, indent2);
          return `new Map(${literal})`;
        }
        return void 0;
      }
      if (subtype === "set") {
        if (this instanceof Set) {
          const values = Array.from(this.values());
          const literal = values.length === 0 ? "" : JSON.stringify(values, null, indent2);
          return `new Set(${literal})`;
        }
        return void 0;
      }
      if (subtype === "node") {
        return this instanceof Element ? this.outerHTML : void 0;
      }
      if (subtype && typeof this === "undefined") {
        return String(subtype);
      }
      try {
        return JSON.stringify(this, null, indent2);
      } catch {
        return String(this);
      }
    }
  }
  #appendNetworkRequestItems(contextMenu, request) {
    const uiSourceCode = this.workspace.uiSourceCodeForURL(request.url());
    if (!uiSourceCode) {
      return;
    }
    const openText = i18nString17(UIStrings18.openInSourcesPanel);
    const callback = this.showUILocation.bind(this, uiSourceCode.uiLocation(0, 0));
    contextMenu.revealSection().appendItem(openText, callback, { jslogContext: "reveal-in-sources" });
  }
  showFunctionDefinition(remoteObject) {
    void SDK13.RemoteObject.RemoteFunction.objectAsFunction(remoteObject).targetFunction().then((targetFunction) => targetFunction.debuggerModel().functionDetailsPromise(targetFunction).then(this.#didGetFunctionDetails.bind(this)));
  }
  async #didGetFunctionDetails(response) {
    if (!response?.location) {
      return;
    }
    const uiLocation = await Bindings10.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().rawLocationToUILocation(
      response.location
    );
    if (uiLocation) {
      await this.showUILocation(uiLocation);
    }
  }
  #revealNavigatorSidebar() {
    void this.setAsCurrentPanel();
    this.#setNavigatorSidebarOpen(true);
  }
  #revealDebuggerSidebar() {
    if (!Common16.Settings.Settings.instance().resolve(Settings11.SourcesSettings.autoFocusOnDebuggerPausedEnabledSettingDescriptor).get()) {
      return;
    }
    void this.setAsCurrentPanel();
    this.#setDebuggerSidebarOpen(true);
  }
  #updateSidebarPosition(force = false) {
    let vertically;
    const position = Common16.Settings.Settings.instance().resolve(Settings11.MainSettings.sidebarPositionSettingDescriptor).get();
    if (position === "right") {
      vertically = false;
    } else if (position === "bottom") {
      vertically = true;
    } else {
      vertically = this.element.offsetWidth < 680;
    }
    if (!force && vertically === !this.#isVertical) {
      return;
    }
    if (this.sidebarPaneStack?.widget().shouldHideOnDetach() || this.#debuggerSidebarTabbedLocation?.tabbedPane().shouldHideOnDetach()) {
      return;
    }
    this.#isVertical = !vertically;
    this.#isDebuggerSidebarOpen = isSidebarOpenInSplitSetting("sources-panel-split-view-state", this.#isVertical);
    this.#sourcesView.isDebuggerSidebarOpen = this.#isDebuggerSidebarOpen;
    _SourcesPanel.updateResizerAndSidebarButtons(this);
    if (Root2.Runtime.Runtime.isTraceApp()) {
      this.performUpdate();
      return;
    }
    this.sidebarPaneStack = UI17.ViewManager.ViewManager.instance().createStackLocation(
      this.#revealDebuggerSidebar.bind(this),
      void 0,
      "debug"
    );
    this.sidebarPaneStack.widget().element.classList.add("y-overflow-only");
    this.sidebarPaneStack.appendApplicableItems("sources.sidebar-top");
    if (this.threadsSidebarPane) {
      this.sidebarPaneStack.appendView(this.threadsSidebarPane);
    }
    const jsBreakpoints = UI17.ViewManager.ViewManager.instance().view("sources.js-breakpoints");
    const scopeChainView = UI17.ViewManager.ViewManager.instance().view("sources.scope-chain");
    this.#debuggerSidebarTabbedLocation = null;
    if (!vertically) {
      this.sidebarPaneStack.appendView(this.watchSidebarPane);
      void this.sidebarPaneStack.showView(jsBreakpoints);
      void this.sidebarPaneStack.showView(scopeChainView);
      void this.sidebarPaneStack.showView(this.#callstackPane);
      this.#extensionSidebarPanesContainer = this.sidebarPaneStack;
    } else {
      void this.sidebarPaneStack.showView(jsBreakpoints);
      void this.sidebarPaneStack.showView(this.#callstackPane);
      const tabbedLocation = UI17.ViewManager.ViewManager.instance().createTabbedLocation(
        this.#revealDebuggerSidebar.bind(this),
        "sources-panel-debugger-sidebar"
      );
      tabbedLocation.appendView(scopeChainView);
      tabbedLocation.appendView(this.watchSidebarPane);
      tabbedLocation.appendApplicableItems("sources.sidebar-tabs");
      this.#extensionSidebarPanesContainer = tabbedLocation;
      this.#debuggerSidebarTabbedLocation = tabbedLocation;
    }
    this.sidebarPaneStack.appendApplicableItems("sources.sidebar-bottom");
    const extensionSidebarPanes = PanelCommon3.ExtensionServer.ExtensionServer.instance().sidebarPanes();
    for (let i = 0; i < extensionSidebarPanes.length; ++i) {
      this.#addExtensionSidebarPane(extensionSidebarPanes[i]);
    }
    this.performUpdate();
  }
  setAsCurrentPanel() {
    return UI17.ViewManager.ViewManager.instance().showView("sources");
  }
  #extensionSidebarPaneAdded(event) {
    this.#addExtensionSidebarPane(event.data);
  }
  #addExtensionSidebarPane(pane3) {
    if (pane3.panelName() === this.name) {
      this.#extensionSidebarPanesContainer.appendView(pane3);
    }
  }
  sourcesView() {
    return this.#sourcesView;
  }
  #handleDrop(dataTransfer) {
    const items = dataTransfer.items;
    if (!items.length) {
      return;
    }
    const entry = items[0].webkitGetAsEntry();
    if (entry?.isDirectory) {
      Host9.InspectorFrontendHost.InspectorFrontendHostInstance.upgradeDraggedFileSystemPermissions(entry.filesystem);
      Host9.userMetrics.actionTaken(Host9.UserMetrics.Action.WorkspaceDropFolder);
      void UI17.ViewManager.ViewManager.instance().showView("navigator-files");
    }
  }
};
var lastModificationTimeout = 200;
var minToolbarWidth = 215;
var UILocationRevealer = class {
  async reveal(uiLocation, omitFocus) {
    await SourcesPanel.instance().showUILocation(uiLocation, omitFocus);
  }
};
var UILocationRangeRevealer = class _UILocationRangeRevealer {
  static #instance;
  static instance(opts = { forceNew: false }) {
    if (!_UILocationRangeRevealer.#instance || opts.forceNew) {
      _UILocationRangeRevealer.#instance = new _UILocationRangeRevealer();
    }
    return _UILocationRangeRevealer.#instance;
  }
  async reveal(uiLocationRange, omitFocus) {
    const { uiSourceCode, range: { start: from, end: to } } = uiLocationRange;
    await SourcesPanel.instance().showUISourceCode(uiSourceCode, { from, to }, omitFocus);
  }
};
var DebuggerLocationRevealer = class {
  async reveal(rawLocation, omitFocus) {
    const uiLocation = await Bindings10.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().rawLocationToUILocation(
      rawLocation
    );
    if (uiLocation) {
      await SourcesPanel.instance().showUILocation(uiLocation, omitFocus);
    }
  }
};
var UISourceCodeRevealer = class {
  async reveal(uiSourceCode, omitFocus) {
    await SourcesPanel.instance().showUISourceCode(uiSourceCode, void 0, omitFocus);
  }
};
var DebuggerPausedDetailsRevealer = class {
  async reveal(_object) {
    if (Common16.Settings.Settings.instance().resolve(Settings11.SourcesSettings.autoFocusOnDebuggerPausedEnabledSettingDescriptor).get()) {
      return await SourcesPanel.instance().setAsCurrentPanel();
    }
  }
};
var RevealingActionDelegate = class {
  handleAction(context, actionId) {
    const panel2 = SourcesPanel.instance();
    if (!panel2.ensureSourcesViewVisible()) {
      return false;
    }
    switch (actionId) {
      case "debugger.toggle-pause": {
        const actionHandledInPausedOverlay = context.flavor(UI17.ShortcutRegistry.ForwardedShortcut) && !Common16.Settings.Settings.instance().resolve(SDK13.SDKSettings.disablePausedStateOverlaySettingDescriptor).get();
        if (actionHandledInPausedOverlay) {
          return true;
        }
        panel2.togglePause();
        return true;
      }
    }
    return false;
  }
};
var ActionDelegate4 = class {
  handleAction(context, actionId) {
    const panel2 = SourcesPanel.instance();
    switch (actionId) {
      case "debugger.step-over": {
        panel2.stepOver();
        return true;
      }
      case "debugger.step-into": {
        panel2.stepIntoAsync();
        return true;
      }
      case "debugger.step": {
        panel2.stepInto();
        return true;
      }
      case "debugger.step-out": {
        panel2.stepOut();
        return true;
      }
      case "debugger.run-snippet": {
        panel2.runSnippet();
        return true;
      }
      case "debugger.toggle-breakpoints-active": {
        panel2.toggleBreakpointsActive();
        return true;
      }
      case "debugger.evaluate-selection": {
        const frame = context.flavor(UISourceCodeFrame);
        if (frame) {
          const { state: editorState } = frame.textEditor;
          let text = editorState.sliceDoc(editorState.selection.main.from, editorState.selection.main.to);
          const executionContext = context.flavor(SDK13.RuntimeModel.ExecutionContext);
          const consoleModel = executionContext?.target().model(SDK13.ConsoleModel.ConsoleModel);
          if (executionContext && consoleModel) {
            const message = consoleModel.addCommandMessage(executionContext, text);
            text = ObjectUI2.JavaScriptREPL.JavaScriptREPL.wrapObjectLiteral(text);
            void consoleModel.evaluateCommandInConsole(
              executionContext,
              message,
              text,
              /* useCommandLineAPI */
              true
            );
          }
        }
        return true;
      }
      case "sources.reveal-in-navigator-sidebar": {
        const uiSourceCode = panel2.sourcesView().currentUISourceCode();
        if (uiSourceCode === null) {
          return false;
        }
        void panel2.revealInNavigator(uiSourceCode);
        return true;
      }
      case "sources.toggle-navigator-sidebar": {
        panel2.toggleNavigatorSidebar();
        return true;
      }
      case "sources.toggle-debugger-sidebar": {
        panel2.toggleDebuggerSidebar();
        return true;
      }
      case "sources.toggle-word-wrap": {
        const setting = Common16.Settings.Settings.instance().resolve(Settings11.SourcesSettings.sourcesWordWrapSettingDescriptor);
        setting.set(!setting.get());
        return true;
      }
    }
    return false;
  }
};
var QUICK_SOURCE_DEFAULT_VIEW = (input, _output, target) => {
  render14(html18`
    <div class="sources-view-wrapper vbox flex-auto">
      ${input.sourcesView ? widget7(UI17.Widget.WrapperWidget, { widget: input.sourcesView }) : nothing11}
    </div>
  `, target, { container: { attributes: { jslog: `${VisualLogging12.panel("sources.quick").track({ resize: true })}` } } });
};
var QuickSourceView = class _QuickSourceView extends UI17.Widget.VBox {
  #sourcesView;
  #view;
  #showInWrapper = false;
  constructor(view = QUICK_SOURCE_DEFAULT_VIEW) {
    super();
    this.#view = view;
    this.#sourcesView = SourcesPanel.instance().sourcesView();
    this.performUpdate();
  }
  performUpdate() {
    this.#view(
      { sourcesView: this.#showInWrapper ? this.#sourcesView : null },
      void 0,
      this.contentElement
    );
  }
  wasShown() {
    UI17.Context.Context.instance().setFlavor(_QuickSourceView, this);
    super.wasShown();
    if (SourcesPanel.instance().isHidden()) {
      this.showViewInWrapper();
    } else {
      UI17.InspectorView.InspectorView.instance().setDrawerMinimized(true);
    }
    SourcesPanel.updateResizerAndSidebarButtons(SourcesPanel.instance());
  }
  willHide() {
    UI17.InspectorView.InspectorView.instance().setDrawerMinimized(false);
    queueMicrotask(() => {
      SourcesPanel.updateResizerAndSidebarButtons(SourcesPanel.instance());
    });
    super.willHide();
    UI17.Context.Context.instance().setFlavor(_QuickSourceView, null);
  }
  showViewInWrapper() {
    SourcesPanel.setShowSourcesViewInWrapper(SourcesPanel.instance(), true);
    this.#showInWrapper = true;
    this.performUpdate();
  }
  hideViewInWrapper() {
    this.#showInWrapper = false;
    this.performUpdate();
    SourcesPanel.setShowSourcesViewInWrapper(SourcesPanel.instance(), false);
  }
};

// ../../front_end/panels/sources/CallStackSidebarPane.ts
var { classMap: classMap3, ifDefined: ifDefined3 } = Directives5;
var UIStrings19 = {
  /**
   * @description Text in the call stack sidebar of the Sources panel
   */
  callStack: "Call stack",
  /**
   * @description Not paused message element text content in the call stack sidebar of the Sources panel
   */
  notPaused: "Not paused",
  /**
   * @description Text exposed to screen reader when navigating through a ignore-listed call frame in the sources panel
   */
  onIgnoreList: "on ignore list",
  /**
   * @description Show all link text content in the call stack sidebar of the Sources panel
   */
  showIgnorelistedFrames: "Show ignore-listed frames",
  /**
   * @description Text to show more content
   */
  showMore: "Show more",
  /**
   * @description A context menu item in the call stack sidebar of the Sources panel
   */
  copyStackTrace: "Copy stack trace",
  /**
   * @description Text in the call stack sidebar of the Sources panel when some call frames have warnings
   */
  callFrameWarnings: "Some call frames have warnings",
  /**
   * @description Error message that is displayed in UI when a file needed for debugging information for a call frame is missing
   * @example {src/myapp.debug.wasm.dwp} PH1
   */
  debugFileNotFound: 'Failed to load debug file "{PH1}"',
  /**
   * @description A context menu item in the call stack sidebar pane. "Restart" is a verb and
   * "frame" is a noun. "Frame" refers to an individual item in the call stack, i.e. a call frame.
   * The user opens this context menu by selecting a specific call frame in the call stack sidebar pane.
   */
  restartFrame: "Restart frame",
  /**
   * @description Error message that is displayed in UI debugging information cannot be found for a call frame
   * @example {main} PH1
   */
  failedToLoadDebugSymbolsForFunction: 'No debug information for function "{PH1}"',
  /**
   * @description Error message that is displayed in UI when a file needed for debugging information for a call frame is missing
   * @example {mainp.debug.wasm.dwp} PH1
   */
  debugSymbolsIncomplete: "The debug information for function {PH1} is incomplete"
};
var str_19 = i18n37.i18n.registerUIStrings("panels/sources/CallStackSidebarPane.ts", UIStrings19);
var i18nString18 = i18n37.i18n.getLocalizedString.bind(void 0, str_19);
function getMissingDebugInfoTooltip(missingDebugInfo, functionName) {
  const { resources, details } = convertMissingDebugInfo(missingDebugInfo, functionName);
  const messages = resources.map(
    (r) => i18nString18(UIStrings19.debugFileNotFound, { PH1: Common17.ParsedURL.ParsedURL.extractName(r.resourceUrl) })
  );
  return [details, ...messages].join("\n");
}
var DEFAULT_VIEW10 = (input, _output, target) => {
  const renderItem = (item2, index) => {
    const isHidden = !input.showIgnoreListed && item2.isIgnoreListed;
    const isAsyncHeader = item2.isAsyncHeader;
    const isIgnoreListed = !isAsyncHeader && item2.isIgnoreListed;
    const hasFrame = Boolean(item2.frame);
    const isSelected = item2 === input.selectedItem;
    const isFocused = item2 === input.focusedItem;
    const missingDebugInfoTooltip = item2.frame?.missingDebugInfo ? getMissingDebugInfoTooltip(item2.frame.missingDebugInfo, item2.frame.sdkFrame.functionName) : void 0;
    const onKeyDown = (event) => {
      if (event.key === "Enter" && !event.isComposing || event.key === " ") {
        input.onItemActivate(item2);
        event.consume(true);
      } else if (event.key === "ArrowUp" || event.key === "ArrowDown" || event.key === "Home" || event.key === "End") {
        input.onItemKeyDown(item2, event.key);
        event.consume(true);
      }
    };
    const onContextMenu = (event) => {
      const contextMenu = new UI18.ContextMenu.ContextMenu(event);
      input.onItemContextMenu(item2, contextMenu);
      void contextMenu.show();
    };
    return html19`
      <div class=${classMap3({
      "call-frame-item": true,
      "async-header": isAsyncHeader,
      "ignore-listed-call-frame": isIgnoreListed,
      selected: isSelected
    })}
          role="option"
          aria-setsize=${input.items.length}
          aria-posinset=${index + 1}
          aria-selected=${isSelected ? "true" : "false"}
          aria-description=${ifDefined3(isIgnoreListed ? i18nString18(UIStrings19.onIgnoreList) : void 0)}
          aria-disabled=${ifDefined3(!isAsyncHeader && !hasFrame ? "true" : void 0)}
          ?hidden=${isHidden}
          tabindex=${isFocused ? 0 : -1}
          ?autofocus=${isFocused && !isHidden}
          jslog=${VisualLogging13.item().track({
      click: true,
      resize: true,
      keydown: "ArrowUp|ArrowDown|PageUp|PageDown|Home|End|Enter|Space"
    })}
          @click=${() => input.onItemClick(item2)}
          @contextmenu=${onContextMenu}
          @keydown=${onKeyDown}>
        <div class="call-frame-item-title">
          <div class="call-frame-title-text"
              title=${ifDefined3(!isAsyncHeader ? item2.title : void 0)}>${item2.title}</div>
        </div>
        ${!isAsyncHeader ? html19`
          <div class="call-frame-location"
              title=${item2.linkText}>${Platform14.StringUtilities.trimMiddle(item2.linkText, 30)}</div>
        ` : nothing12}
        <devtools-icon .name=${"large-arrow-right-filled"} class="selected-call-frame-icon small"></devtools-icon>
        ${missingDebugInfoTooltip ? html19`
          <devtools-icon .name=${"warning-filled"} class="call-frame-warning-icon small"
              title=${missingDebugInfoTooltip}></devtools-icon>
        ` : nothing12}
      </div>
    `;
  };
  render15(html19`
    <style>${callStackSidebarPane_css_default}</style>
    <div
      class="ignore-listed-message"
      ?hidden=${!input.showIgnoreListMessage}>
      <devtools-checkbox
          class="ignore-listed-checkbox"
          .checked=${input.showIgnoreListedChecked}
          jslog=${VisualLogging13.toggle("show-ignore-listed-frames").track({ change: true })}
          @change=${(e) => {
    if (e.target instanceof UI18.UIUtils.CheckboxLabel) {
      input.onIgnoreListCheckboxChange(e.target.checked);
    }
  }}>
        ${i18nString18(UIStrings19.showIgnorelistedFrames)}
      </devtools-checkbox>
    </div>
    <div
      class="gray-info-message"
      ?hidden=${!input.notPaused}
      tabindex="-1">
      ${i18nString18(UIStrings19.notPaused)}
    </div>
    <div
      class="call-frame-warnings-message"
      ?hidden=${!input.warnings}
      tabindex="-1"
      title=${ifDefined3(input.warnings)}>
      <devtools-icon .name=${"warning-filled"} class="call-frame-warning-icon small"></devtools-icon>
      ${i18nString18(UIStrings19.callFrameWarnings)}
    </div>
    <div class="call-frame-list"
        role="listbox"
        aria-label=${i18nString18(UIStrings19.callStack)}
        tabindex="-1"
        ?hidden=${input.items.length === 0}>
      ${input.items.map((item2, index) => renderItem(item2, index))}
    </div>
    <div
      class="show-more-message"
      ?hidden=${!input.showMore}>
      <button class="link"
          jslog=${VisualLogging13.action("show-more").track({ click: true })}
          @click=${input.onShowMore}>${i18nString18(UIStrings19.showMore)}</button>
    </div>
  `, target, { container: { attributes: { jslog: `${VisualLogging13.section("sources.callstack")}` } } });
};
var callstackSidebarPaneInstance;
var CallStackSidebarPane = class _CallStackSidebarPane extends UI18.View.SimpleView {
  #view;
  #items = [];
  #focusedItem = null;
  #pendingAutoActivation = false;
  #showIgnoreListed = false;
  #showIgnoreListMessage = false;
  #ignoreListCheckboxChecked = false;
  #warnings;
  #hasMore = false;
  maxAsyncStackChainDepth = defaultMaxAsyncStackChainDepth;
  #stackTrace = null;
  #flavorChangeId = 0;
  constructor(element, view = DEFAULT_VIEW10) {
    super(element, {
      title: i18nString18(UIStrings19.callStack),
      viewId: "sources.callstack",
      useShadowDom: "pure"
    });
    this.#view = view;
    this.requestUpdate();
  }
  static instance(opts = { forceNew: null }) {
    const { forceNew } = opts;
    if (!callstackSidebarPaneInstance || forceNew) {
      callstackSidebarPaneInstance = new _CallStackSidebarPane();
    }
    return callstackSidebarPaneInstance;
  }
  static removeInstance() {
    callstackSidebarPaneInstance = void 0;
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  #onIgnoreListCheckboxChanged(checked) {
    this.#ignoreListCheckboxChecked = checked;
    this.#updateIgnoreListState();
    if (!this.#isItemVisible(this.#focusedItem)) {
      const activeItem = this.activeCallFrameItem();
      this.#focusedItem = this.#isItemVisible(activeItem) ? activeItem : this.#firstVisibleItem();
    }
    this.requestUpdate();
  }
  #onShowMoreClicked() {
    this.maxAsyncStackChainDepth += defaultMaxAsyncStackChainDepth;
    this.#rebuildItems();
    this.requestUpdate();
  }
  #onStackTraceUpdated() {
    this.#rebuildItems();
    this.requestUpdate();
  }
  async flavorChanged(details) {
    const flavorChangeId = ++this.#flavorChangeId;
    this.#showIgnoreListed = false;
    this.#ignoreListCheckboxChecked = false;
    this.#showIgnoreListMessage = false;
    this.maxAsyncStackChainDepth = defaultMaxAsyncStackChainDepth;
    if (this.#stackTrace) {
      this.#stackTrace.removeEventListener(StackTrace5.StackTrace.Events.UPDATED, this.#onStackTraceUpdated, this);
      this.#stackTrace = null;
      this.#rebuildItems();
      this.requestUpdate();
    }
    if (details) {
      const stackTrace = await Bindings11.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().createStackTraceFromDebuggerPaused(details, details.debuggerModel.target());
      if (flavorChangeId !== this.#flavorChangeId) {
        return;
      }
      this.#stackTrace = stackTrace;
      this.#stackTrace.addEventListener(StackTrace5.StackTrace.Events.UPDATED, this.#onStackTraceUpdated, this);
      this.#rebuildItems();
    }
    this.requestUpdate();
  }
  #rebuildItems() {
    if (!this.#stackTrace) {
      this.#warnings = void 0;
      this.#hasMore = false;
      this.#showIgnoreListMessage = false;
      this.#items = [];
      this.#focusedItem = null;
      this.#pendingAutoActivation = false;
      UI18.Context.Context.instance().setFlavor(StackTrace5.StackTrace.DebuggableFrameFlavor, null);
      return;
    }
    const items = [];
    const uniqueWarnings = /* @__PURE__ */ new Set();
    for (const frame of this.#stackTrace.syncFragment.frames) {
      items.push(Item.createForDebuggableFrame(frame));
      if (frame.missingDebugInfo) {
        uniqueWarnings.add(convertMissingDebugInfo(frame.missingDebugInfo, frame.sdkFrame.functionName).details);
      }
    }
    this.#warnings = uniqueWarnings.size ? Array.from(uniqueWarnings).join("\n") : void 0;
    let { maxAsyncStackChainDepth } = this;
    let hasMore = false;
    for (const asyncFragment of this.#stackTrace.asyncFragments) {
      items.push(Item.createForAsyncHeader(this.#stackTrace, asyncFragment));
      for (const frame of asyncFragment.frames) {
        items.push(Item.createForFrame(frame));
      }
      if (--maxAsyncStackChainDepth <= 0) {
        hasMore = asyncFragment !== this.#stackTrace.asyncFragments.at(-1);
        break;
      }
    }
    this.#hasMore = hasMore;
    this.#items = items;
    this.#updateIgnoreListState();
    if (this.maxAsyncStackChainDepth === defaultMaxAsyncStackChainDepth) {
      this.#focusedItem = this.#firstVisibleItem() ?? (this.#items[0] ?? null);
      const itemToActivate = this.#itemToAutoActivate();
      if (itemToActivate && (UI18.Context.Context.instance().flavor(QuickSourceView) || UI18.Context.Context.instance().flavor(SourcesPanel))) {
        this.activateItem(itemToActivate);
      } else {
        this.#pendingAutoActivation = Boolean(itemToActivate);
      }
    } else {
      const activeItem = this.activeCallFrameItem();
      this.#focusedItem = this.#isItemVisible(activeItem) ? activeItem : this.#firstVisibleItem() ?? (this.#items[0] ?? null);
    }
  }
  #itemToAutoActivate() {
    return this.#items.find((item2) => Boolean(item2.frame) && this.#isItemVisible(item2)) ?? this.#items.find((item2) => Boolean(item2.frame)) ?? null;
  }
  #isItemVisible(item2) {
    if (!item2 || !this.#items.includes(item2)) {
      return false;
    }
    return this.#showIgnoreListed || !item2.isIgnoreListed;
  }
  #firstVisibleItem() {
    return this.#items.find((item2) => this.#showIgnoreListed || !item2.isIgnoreListed) ?? null;
  }
  #updateIgnoreListState() {
    const nonHeaderItems = this.#items.filter((item2) => !item2.isAsyncHeader);
    const hasIgnoreListed = nonHeaderItems.some((item2) => item2.isIgnoreListed);
    const allIgnoreListed = nonHeaderItems.length > 0 && nonHeaderItems.every((item2) => item2.isIgnoreListed);
    if (allIgnoreListed) {
      this.#showIgnoreListed = true;
      this.#showIgnoreListMessage = false;
    } else {
      this.#showIgnoreListed = this.#ignoreListCheckboxChecked;
      this.#showIgnoreListMessage = hasIgnoreListed;
    }
  }
  performUpdate() {
    if (this.#pendingAutoActivation && (UI18.Context.Context.instance().flavor(QuickSourceView) || UI18.Context.Context.instance().flavor(SourcesPanel))) {
      const itemToActivate = this.#itemToAutoActivate();
      if (itemToActivate) {
        this.activateItem(itemToActivate);
      } else {
        this.#pendingAutoActivation = false;
      }
    }
    const viewInput = {
      showIgnoreListMessage: this.#showIgnoreListMessage,
      showIgnoreListedChecked: this.#ignoreListCheckboxChecked,
      onIgnoreListCheckboxChange: this.#onIgnoreListCheckboxChanged.bind(this),
      notPaused: !this.#stackTrace,
      warnings: this.#warnings,
      items: this.#items,
      selectedItem: this.activeCallFrameItem(),
      focusedItem: this.#focusedItem,
      showIgnoreListed: this.#showIgnoreListed,
      onItemClick: this.#onItemClick.bind(this),
      onItemActivate: this.#onItemActivate.bind(this),
      onItemContextMenu: this.#onItemContextMenu.bind(this),
      onItemKeyDown: this.#onItemKeyDown.bind(this),
      showMore: this.#hasMore,
      onShowMore: this.#onShowMoreClicked.bind(this)
    };
    this.#view(viewInput, void 0, this.contentElement);
    if (this.#stackTrace) {
      this.updatedForTest();
    }
  }
  updatedForTest() {
  }
  #onItemClick(item2) {
    if (this.#items.includes(item2)) {
      this.#focusedItem = item2;
    }
    if (item2.uiLocation) {
      this.activateItem(item2);
    }
    this.requestUpdate();
  }
  #onItemActivate(item2) {
    if (this.#items.includes(item2)) {
      this.#focusedItem = item2;
    }
    if (item2.uiLocation) {
      this.activateItem(item2);
    }
    this.requestUpdate();
  }
  #onItemContextMenu(item2, contextMenu) {
    if (this.#items.includes(item2)) {
      this.#focusedItem = item2;
      this.requestUpdate();
    }
    const debuggerCallFrame = item2.frame?.sdkFrame;
    if (debuggerCallFrame) {
      contextMenu.defaultSection().appendItem(i18nString18(UIStrings19.restartFrame), () => {
        Host10.userMetrics.actionTaken(Host10.UserMetrics.Action.StackFrameRestarted);
        void debuggerCallFrame.restart();
      }, { disabled: !debuggerCallFrame.canBeRestarted, jslogContext: "restart-frame" });
    }
    contextMenu.defaultSection().appendItem(
      i18nString18(UIStrings19.copyStackTrace),
      this.copyStackTrace.bind(this),
      { jslogContext: "copy-stack-trace" }
    );
    if (item2.uiLocation) {
      this.appendIgnoreListURLContextMenuItems(contextMenu, item2.uiLocation.uiSourceCode);
    }
  }
  #onItemKeyDown(item2, direction) {
    const visibleItems = this.#items.filter((candidate) => this.#showIgnoreListed || !candidate.isIgnoreListed);
    if (visibleItems.length === 0) {
      return;
    }
    let newItem;
    switch (direction) {
      case "Home":
        newItem = visibleItems[0];
        break;
      case "End":
        newItem = visibleItems[visibleItems.length - 1];
        break;
      case "ArrowDown": {
        const currPos = visibleItems.indexOf(item2);
        const nextPos = currPos === -1 ? 0 : (currPos + 1) % visibleItems.length;
        newItem = visibleItems[nextPos];
        break;
      }
      case "ArrowUp": {
        const currPos = visibleItems.indexOf(item2);
        const prevPos = currPos === -1 ? visibleItems.length - 1 : (currPos - 1 + visibleItems.length) % visibleItems.length;
        newItem = visibleItems[prevPos];
        break;
      }
    }
    const targetItem = newItem;
    this.#focusedItem = targetItem;
    this.requestUpdate();
    void this.updateComplete.then(() => {
      const newIndex = this.#items.indexOf(targetItem);
      if (newIndex === -1) {
        return;
      }
      const elements = this.contentElement.querySelectorAll(".call-frame-item");
      const targetEl = elements[newIndex];
      if (targetEl) {
        targetEl.focus();
        targetEl.scrollIntoView({ block: "nearest" });
      }
    });
  }
  activateItem(item2) {
    this.#pendingAutoActivation = false;
    const uiLocation = item2.uiLocation;
    if (!uiLocation) {
      return;
    }
    if (this.#isItemVisible(item2)) {
      this.#focusedItem = item2;
    }
    const debuggerCallFrame = item2.frame;
    if (debuggerCallFrame) {
      debuggerCallFrame.sdkFrame.debuggerModel.setSelectedCallFrame(debuggerCallFrame.sdkFrame);
      UI18.Context.Context.instance().setFlavor(
        StackTrace5.StackTrace.DebuggableFrameFlavor,
        StackTrace5.StackTrace.DebuggableFrameFlavor.for(debuggerCallFrame)
      );
    } else {
      void Common17.Revealer.reveal(uiLocation);
    }
  }
  activeCallFrameItem() {
    const frameFlavor = UI18.Context.Context.instance().flavor(StackTrace5.StackTrace.DebuggableFrameFlavor);
    if (frameFlavor) {
      return this.#items.find((callFrameItem) => callFrameItem.frame === frameFlavor.frame) || null;
    }
    return null;
  }
  appendIgnoreListURLContextMenuItems(contextMenu, uiSourceCode) {
    const binding = Persistence11.Persistence.PersistenceImpl.instance().binding(uiSourceCode);
    if (binding) {
      uiSourceCode = binding.network;
    }
    const menuSection = contextMenu.section("ignoreList");
    if (menuSection.items.length > 0) {
      return;
    }
    for (const { text, callback, jslogContext } of Workspace25.IgnoreListManager.IgnoreListManager.instance().getIgnoreListURLContextMenuItems(uiSourceCode)) {
      menuSection.appendItem(text, callback, { jslogContext });
    }
  }
  selectNextCallFrameOnStack() {
    const oldItem = this.activeCallFrameItem();
    const startIndex = oldItem ? this.#items.indexOf(oldItem) + 1 : 0;
    for (let i = startIndex; i < this.#items.length; i++) {
      const newItem = this.#items[i];
      if (newItem.frame) {
        this.activateItem(newItem);
        this.requestUpdate();
        break;
      }
    }
  }
  selectPreviousCallFrameOnStack() {
    const oldItem = this.activeCallFrameItem();
    const startIndex = oldItem ? this.#items.indexOf(oldItem) - 1 : this.#items.length - 1;
    for (let i = startIndex; i >= 0; i--) {
      const newItem = this.#items[i];
      if (newItem.frame) {
        this.activateItem(newItem);
        this.requestUpdate();
        break;
      }
    }
  }
  copyStackTrace() {
    const text = [];
    for (const item2 of this.#items) {
      let itemText = item2.title;
      if (item2.uiLocation) {
        itemText += " (" + item2.uiLocation.linkText(
          true
          /* skipTrim */
        ) + ")";
      }
      text.push(itemText);
    }
    Host10.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(text.join("\n"));
  }
};
var defaultMaxAsyncStackChainDepth = 32;
var ActionDelegate5 = class {
  handleAction(_context, actionId) {
    switch (actionId) {
      case "debugger.next-call-frame":
        CallStackSidebarPane.instance().selectNextCallFrameOnStack();
        return true;
      case "debugger.previous-call-frame":
        CallStackSidebarPane.instance().selectPreviousCallFrameOnStack();
        return true;
    }
    return false;
  }
};
var Item = class _Item {
  isIgnoreListed = false;
  title = "";
  linkText = "";
  uiLocation = null;
  isAsyncHeader = false;
  /** Only set for synchronous frames */
  frame;
  static createForDebuggableFrame(frame) {
    const item2 = _Item.createForFrame(frame);
    item2.frame = frame;
    return item2;
  }
  static createForFrame(frame) {
    const item2 = new _Item(UI18.UIUtils.beautifyFunctionName(frame.name ?? ""));
    const uiSourceCode = frame.uiSourceCode;
    if (uiSourceCode) {
      item2.isIgnoreListed = uiSourceCode.isIgnoreListed(Workspace25.IgnoreListManager.IgnoreListManager.instance()) ?? false;
      item2.uiLocation = uiSourceCode.uiLocation(frame.line, frame.column);
      item2.linkText = item2.uiLocation.linkText();
    }
    return item2;
  }
  static createForAsyncHeader(stackTrace, fragment) {
    const description = UI18.UIUtils.asyncFragmentLabel(stackTrace, fragment);
    const item2 = new _Item(description);
    item2.isAsyncHeader = true;
    const ignoreListManager = Workspace25.IgnoreListManager.IgnoreListManager.instance();
    item2.isIgnoreListed = fragment.frames.length > 0 && fragment.frames.every((frame) => Boolean(frame.uiSourceCode?.isIgnoreListed(ignoreListManager)));
    return item2;
  }
  constructor(title) {
    this.title = title;
  }
};
function convertMissingDebugInfo(missingDebugInfo, functionName) {
  switch (missingDebugInfo.type) {
    case StackTrace5.StackTrace.MissingDebugInfoType.PARTIAL_INFO:
      return {
        details: i18nString18(UIStrings19.debugSymbolsIncomplete, { PH1: functionName ?? "" }),
        resources: missingDebugInfo.missingDebugFiles
      };
    case StackTrace5.StackTrace.MissingDebugInfoType.NO_INFO:
      return {
        details: i18nString18(UIStrings19.failedToLoadDebugSymbolsForFunction, { PH1: functionName ?? "" }),
        resources: []
      };
  }
}

// ../../front_end/panels/sources/FilePathScoreFunction.ts
var FilePathScoreFunction_exports = {};
__export(FilePathScoreFunction_exports, {
  FilePathScoreFunction: () => FilePathScoreFunction
});
var FilePathScoreFunction = class {
  #query;
  #queryUpperCase;
  #score;
  #sequence;
  #dataUpperCase;
  #fileNameIndex;
  constructor(query) {
    this.#query = query;
    this.#queryUpperCase = query.toUpperCase();
    this.#score = new Int32Array(20 * 100);
    this.#sequence = new Int32Array(20 * 100);
    this.#dataUpperCase = "";
    this.#fileNameIndex = 0;
  }
  /**
   * Calculates the score of a given data string against the query string.
   *
   * The score is calculated by comparing the characters of the query string to
   * the characters of the data string. Characters that match are given a score
   * of 10, while characters that don't match are given a score of 0. The score
   * of a match is also influenced by the context of the match. For example,
   * matching the beginning of the file name is worth more than matching a
   * character in the middle of the file name.
   *
   * The score of a match is also influenced by the number of consecutive
   * matches. The more consecutive matches there are, the higher the score.
   *
   * @param data The data string to score.
   * @param matchIndexes An optional array to store the indexes of matching
   * characters. If provided, it will be filled with the indexes of the matching
   * characters in the data string.
   * @returns The score of the data string.
   */
  calculateScore(data, matchIndexes) {
    if (!data || !this.#query) {
      return 0;
    }
    const queryLength = this.#query.length;
    const dataLength = data.length;
    if (!this.#score || this.#score.length < queryLength * dataLength) {
      this.#score = new Int32Array(queryLength * dataLength * 2);
      this.#sequence = new Int32Array(queryLength * dataLength * 2);
    }
    const score = this.#score;
    const sequence = this.#sequence;
    this.#dataUpperCase = data.toUpperCase();
    this.#fileNameIndex = data.lastIndexOf("/");
    for (let i = 0; i < queryLength; ++i) {
      for (let j = 0; j < dataLength; ++j) {
        const scoreIndex = i * dataLength + j;
        const skipCharScore = j === 0 ? 0 : score[scoreIndex - 1];
        const prevCharScore = i === 0 || j === 0 ? 0 : score[(i - 1) * dataLength + j - 1];
        const consecutiveMatch = i === 0 || j === 0 ? 0 : sequence[(i - 1) * dataLength + j - 1];
        const pickCharScore = this.#match(this.#query, data, i, j, consecutiveMatch);
        if (pickCharScore && prevCharScore + pickCharScore >= skipCharScore) {
          sequence[scoreIndex] = consecutiveMatch + 1;
          score[scoreIndex] = prevCharScore + pickCharScore;
        } else {
          sequence[scoreIndex] = 0;
          score[scoreIndex] = skipCharScore;
        }
      }
    }
    if (matchIndexes) {
      this.#restoreMatchIndexes(sequence, queryLength, dataLength, matchIndexes);
    }
    const maxDataLength = 256;
    return score[queryLength * dataLength - 1] * maxDataLength + (maxDataLength - data.length);
  }
  #testWordStart(data, j) {
    if (j === 0) {
      return true;
    }
    const prevChar = data.charAt(j - 1);
    return prevChar === "_" || prevChar === "-" || prevChar === "/" || prevChar === "." || prevChar === " " || data[j - 1] !== this.#dataUpperCase[j - 1] && data[j] === this.#dataUpperCase[j];
  }
  #restoreMatchIndexes(sequence, queryLength, dataLength, out) {
    let i = queryLength - 1, j = dataLength - 1;
    while (i >= 0 && j >= 0) {
      switch (sequence[i * dataLength + j]) {
        case 0:
          --j;
          break;
        default:
          out.push(j);
          --i;
          --j;
          break;
      }
    }
    out.reverse();
  }
  #singleCharScore(query, data, i, j) {
    const isWordStart = this.#testWordStart(data, j);
    const isFileName = j > this.#fileNameIndex;
    const isPathTokenStart = j === 0 || data[j - 1] === "/";
    const isCapsMatch = query[i] === data[j] && query[i] === this.#queryUpperCase[i];
    let score = 10;
    if (isPathTokenStart) {
      score += 4;
    }
    if (isWordStart) {
      score += 2;
    }
    if (isCapsMatch) {
      score += 6;
    }
    if (isFileName) {
      score += 4;
    }
    if (j === this.#fileNameIndex + 1 && i === 0) {
      score += 5;
    }
    if (isFileName && isWordStart) {
      score += 3;
    }
    return score;
  }
  #sequenceCharScore(data, j, sequenceLength) {
    const isFileName = j > this.#fileNameIndex;
    const isPathTokenStart = j === 0 || data[j - 1] === "/";
    let score = 10;
    if (isFileName) {
      score += 4;
    }
    if (isPathTokenStart) {
      score += 5;
    }
    score += sequenceLength * 4;
    return score;
  }
  #match(query, data, i, j, consecutiveMatch) {
    if (this.#queryUpperCase[i] !== this.#dataUpperCase[j]) {
      return 0;
    }
    if (!consecutiveMatch) {
      return this.#singleCharScore(query, data, i, j);
    }
    return this.#sequenceCharScore(data, j - consecutiveMatch, consecutiveMatch);
  }
};

// ../../front_end/panels/sources/FilteredUISourceCodeListProvider.ts
var FilteredUISourceCodeListProvider_exports = {};
__export(FilteredUISourceCodeListProvider_exports, {
  FilteredUISourceCodeListProvider: () => FilteredUISourceCodeListProvider
});
import "../../ui/components/highlighting/highlighting.js";
import * as Common18 from "../../core/common/common.js";
import * as i18n39 from "../../core/i18n/i18n.js";
import * as Persistence13 from "../../models/persistence/persistence.js";
import * as Workspace26 from "../../models/workspace/workspace.js";
import * as QuickOpen3 from "../../ui/legacy/components/quick_open/quick_open.js";
import { Directives as Directives6, html as html20, nothing as nothing13 } from "../../ui/lit/lit.js";
import * as SettingsUI4 from "../../ui/settings/settings.js";

// gen/front_end/panels/sources/filteredUISourceCodeListProvider.css.js
var filteredUISourceCodeListProvider_css_default = `/*
 * Copyright 2025 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope.filtered-list-widget-item > .filtered-ui-source-code-list-item {
    align-content: center;
    display: grid;
    grid-template-columns: 1fr auto;
    gap: var(--sys-size-2);
    line-height: initial;
  }

  .filtered-ui-source-code-list-item.is-ignore-listed * {
    color: var(--sys-color-state-disabled);
  }

  .filtered-ui-source-code-title {
    grid-column: 1;
    grid-row: 1;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .filtered-ui-source-code-title:not(.search-mode) {
    font-weight: var(--ref-typeface-weight-bold);
  }

  .filtered-ui-source-code-subtitle {
    grid-column: 1;
    grid-row: 2;
    flex: none;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--sys-color-on-surface-subtle);
    display: flex;
    white-space: pre;
  }

  .filtered-ui-source-code-subtitle .first-part {
    flex-shrink: 1000;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .filtered-ui-source-code-list-item > .tag {
    grid-column: 2;
    grid-row: 1 / 3;
    align-self: center;
    white-space: nowrap;
  }
}

/*# sourceURL=${import.meta.resolve("./filteredUISourceCodeListProvider.css")} */`;

// ../../front_end/panels/sources/FilteredUISourceCodeListProvider.ts
var UIStrings20 = {
  /**
   * @description Text in Filtered UISourceCode list provider of the Sources panel.
   */
  noFilesFound: "No files found",
  /**
   * @description Name of an item that is on the ignore list.
   * @example {compile.html} PH1
   */
  sIgnoreListed: "{PH1} (ignore listed)",
  /**
   * @description Tag indicating a file is from the local workspace
   */
  workspace: "Workspace"
};
var str_20 = i18n39.i18n.registerUIStrings("panels/sources/FilteredUISourceCodeListProvider.ts", UIStrings20);
var i18nString19 = i18n39.i18n.getLocalizedString.bind(void 0, str_20);
var { classMap: classMap4 } = Directives6;
var FILE_SYSTEM_SCORE_BONUS = 1e6;
var FilteredUISourceCodeListProvider = class extends QuickOpen3.FilteredListWidget.Provider {
  #queryLineNumberAndColumnNumber;
  #defaultScores;
  #scorer;
  #uiSourceCodes;
  #uiSourceCodeIds;
  #query;
  constructor() {
    super();
    this.#queryLineNumberAndColumnNumber = "";
    this.#defaultScores = null;
    this.#scorer = new FilePathScoreFunction("");
    this.#uiSourceCodes = [];
    this.#uiSourceCodeIds = /* @__PURE__ */ new Set();
  }
  /**
   * Checks if the given UISourceCode belongs to a file system project.
   * This includes:
   * - Workspace.Workspace.projectTypes.FileSystem: Standard workspace folders added by the user.
   * - Workspace.Workspace.projectTypes.ConnectableFileSystem: Workspace folders connected via custom protocols.
   */
  #isFileSystemFile(uiSourceCode) {
    const projectType = uiSourceCode.project().type();
    return projectType === Workspace26.Workspace.projectTypes.FileSystem || projectType === Workspace26.Workspace.projectTypes.ConnectableFileSystem;
  }
  #projectRemoved(event) {
    const project = event.data;
    this.#populate(project);
    this.refresh();
  }
  #populate(skipProject) {
    this.#uiSourceCodes = [];
    this.#uiSourceCodeIds.clear();
    for (const project of Workspace26.Workspace.WorkspaceImpl.instance().projects()) {
      if (project !== skipProject && this.filterProject(project)) {
        for (const uiSourceCode of project.uiSourceCodes()) {
          if (this.#filterUISourceCode(uiSourceCode)) {
            this.#uiSourceCodes.push(uiSourceCode);
            this.#uiSourceCodeIds.add(uiSourceCode.canonicalScriptId());
          }
        }
      }
    }
  }
  #filterUISourceCode(uiSourceCode) {
    if (this.#uiSourceCodeIds.has(uiSourceCode.canonicalScriptId())) {
      return false;
    }
    if (Common18.Settings.Settings.instance().resolve(SettingsUI4.SourcesSettings.navigatorJustMyCodeSettingDescriptor).get() && Workspace26.IgnoreListManager.IgnoreListManager.instance().isUserOrSourceMapIgnoreListedUISourceCode(
      uiSourceCode
    )) {
      return false;
    }
    if (uiSourceCode.isFetchXHR()) {
      return false;
    }
    const binding = Persistence13.Persistence.PersistenceImpl.instance().binding(uiSourceCode);
    return !binding || binding.fileSystem === uiSourceCode;
  }
  uiSourceCodeSelected(_uiSourceCode, _lineNumber, _columnNumber) {
  }
  filterProject(_project) {
    return true;
  }
  itemCount() {
    return this.#uiSourceCodes.length;
  }
  itemContentTypeAt(itemIndex) {
    return this.#uiSourceCodes[itemIndex].contentType();
  }
  itemKeyAt(itemIndex) {
    return this.#uiSourceCodes[itemIndex].url();
  }
  setDefaultScores(defaultScores) {
    this.#defaultScores = defaultScores;
  }
  itemScoreAt(itemIndex, query) {
    const uiSourceCode = this.#uiSourceCodes[itemIndex];
    const score = this.#defaultScores ? this.#defaultScores.get(uiSourceCode) || 0 : 0;
    const fileSystemBonus = this.#isFileSystemFile(uiSourceCode) ? FILE_SYSTEM_SCORE_BONUS : 0;
    if (!query || query.length < 2) {
      return score + fileSystemBonus;
    }
    if (this.#query !== query) {
      this.#query = query;
      this.#scorer = new FilePathScoreFunction(query);
    }
    let multiplier = 10;
    const isSnippet = Common18.ParsedURL.schemeIs(uiSourceCode.url(), "snippet:");
    const isUnboundLocalFile = uiSourceCode.project().type() === Workspace26.Workspace.projectTypes.FileSystem && !Persistence13.Persistence.PersistenceImpl.instance().binding(uiSourceCode) && !isSnippet;
    if (isUnboundLocalFile) {
      multiplier = 5;
    }
    let contentTypeBonus = 0;
    if (uiSourceCode.contentType().isFromSourceMap() && !uiSourceCode.isKnownThirdParty()) {
      contentTypeBonus = 100;
    }
    if (uiSourceCode.contentType().isScript()) {
      if (!Workspace26.IgnoreListManager.IgnoreListManager.instance().isUserOrSourceMapIgnoreListedUISourceCode(
        uiSourceCode
      )) {
        contentTypeBonus += 50;
      }
    }
    const fullDisplayName = uiSourceCode.fullDisplayName();
    return score + multiplier * (contentTypeBonus + this.#scorer.calculateScore(fullDisplayName, null)) + fileSystemBonus;
  }
  renderItem(itemIndex, query) {
    query = this.rewriteQuery(query);
    const uiSourceCode = this.#uiSourceCodes[itemIndex];
    const fullDisplayName = uiSourceCode.fullDisplayName();
    const indexes = [];
    new FilePathScoreFunction(query).calculateScore(fullDisplayName, indexes);
    const fileNameIndex = fullDisplayName.lastIndexOf("/");
    const isIgnoreListed = Workspace26.IgnoreListManager.IgnoreListManager.instance().isUserOrSourceMapIgnoreListedUISourceCode(
      uiSourceCode
    );
    let tooltipText = fullDisplayName;
    if (isIgnoreListed) {
      tooltipText = i18nString19(UIStrings20.sIgnoreListed, { PH1: tooltipText });
    }
    const titleRanges = [];
    const subtitleRanges = [];
    if (indexes[0] > fileNameIndex) {
      for (let i = 0; i < indexes.length; ++i) {
        titleRanges.push({ offset: indexes[i] - (fileNameIndex + 1), length: 1 });
      }
    } else {
      for (let i = 0; i < indexes.length; ++i) {
        subtitleRanges.push({ offset: indexes[i], length: 1 });
      }
    }
    const isFileSystem = this.#isFileSystemFile(uiSourceCode);
    return html20`
      <style>${filteredUISourceCodeListProvider_css_default}</style>
      <div class="filtered-ui-source-code-list-item
                  ${classMap4({ "is-ignore-listed": isIgnoreListed })}">
        <devtools-highlight
            type="markup"
            ranges=${titleRanges.map((r) => `${r.offset},${r.length}`).join(" ")}
            class="filtered-ui-source-code-title ${classMap4({ "search-mode": Boolean(query) })}">
          ${uiSourceCode.displayName() + (this.#queryLineNumberAndColumnNumber || "")}
        </devtools-highlight>
        <devtools-highlight
            type="markup"
            ranges=${subtitleRanges.map((r) => `${r.offset},${r.length}`).join(" ")}
            class="filtered-ui-source-code-subtitle" title=${tooltipText}>
          ${this.#renderSubtitleElement(fullDisplayName.substring(0, fileNameIndex + 1))}
        </devtools-highlight>
        ${isFileSystem ? html20`<span class="tag">${i18nString19(UIStrings20.workspace)}</span>` : nothing13}
      </div>`;
  }
  #renderSubtitleElement(text) {
    let splitPosition = text.lastIndexOf("/");
    const maxTextLength = 43;
    if (text.length > maxTextLength) {
      splitPosition = text.length - maxTextLength;
    }
    return html20`
      <div class="first-part">${text.substring(0, splitPosition)}</div>
      <div class="second-part">${text.substring(splitPosition)}</div>`;
  }
  selectItem(itemIndex, promptValue) {
    const parsedExpression = promptValue.trim().match(/^([^:]*)(:\d+)?(:\d+)?$/);
    if (!parsedExpression) {
      return;
    }
    let lineNumber;
    let columnNumber;
    if (parsedExpression[2]) {
      lineNumber = parseInt(parsedExpression[2].substr(1), 10) - 1;
    }
    if (parsedExpression[3]) {
      columnNumber = parseInt(parsedExpression[3].substr(1), 10) - 1;
    }
    const uiSourceCode = itemIndex !== null ? this.#uiSourceCodes[itemIndex] : null;
    this.uiSourceCodeSelected(uiSourceCode, lineNumber, columnNumber);
  }
  rewriteQuery(query) {
    query = query ? query.trim() : "";
    if (!query || query === ":") {
      return "";
    }
    const lineNumberMatch = query.match(/^([^:]+)((?::[^:]*){0,2})$/);
    this.#queryLineNumberAndColumnNumber = lineNumberMatch ? lineNumberMatch[2] : "";
    return lineNumberMatch ? lineNumberMatch[1] : query;
  }
  #uiSourceCodeAdded(event) {
    const uiSourceCode = event.data;
    if (!this.#filterUISourceCode(uiSourceCode) || !this.filterProject(uiSourceCode.project())) {
      return;
    }
    this.#uiSourceCodes.push(uiSourceCode);
    this.#uiSourceCodeIds.add(uiSourceCode.canonicalScriptId());
    this.refresh();
  }
  notFoundText() {
    return i18nString19(UIStrings20.noFilesFound);
  }
  attach() {
    Workspace26.Workspace.WorkspaceImpl.instance().addEventListener(
      Workspace26.Workspace.Events.UISourceCodeAdded,
      this.#uiSourceCodeAdded,
      this
    );
    Workspace26.Workspace.WorkspaceImpl.instance().addEventListener(
      Workspace26.Workspace.Events.ProjectRemoved,
      this.#projectRemoved,
      this
    );
    this.#populate();
  }
  detach() {
    Workspace26.Workspace.WorkspaceImpl.instance().removeEventListener(
      Workspace26.Workspace.Events.UISourceCodeAdded,
      this.#uiSourceCodeAdded,
      this
    );
    Workspace26.Workspace.WorkspaceImpl.instance().removeEventListener(
      Workspace26.Workspace.Events.ProjectRemoved,
      this.#projectRemoved,
      this
    );
    this.#queryLineNumberAndColumnNumber = "";
    this.#defaultScores = null;
  }
};

// ../../front_end/panels/sources/GoToLineQuickOpen.ts
var GoToLineQuickOpen_exports = {};
__export(GoToLineQuickOpen_exports, {
  GoToLineQuickOpen: () => GoToLineQuickOpen
});
import "../../ui/kit/kit.js";
import * as i18n41 from "../../core/i18n/i18n.js";
import * as QuickOpen4 from "../../ui/legacy/components/quick_open/quick_open.js";
import * as UI19 from "../../ui/legacy/legacy.js";
import { html as html21 } from "../../ui/lit/lit.js";
var UIStrings21 = {
  /**
   * @description Text in the go to line quick open menu of the Sources panel.
   */
  noFileSelected: "No file selected",
  /**
   * @description Text to show no results have been found.
   */
  noResultsFound: "No results found",
  /**
   * @description Text in the go to line quick open menu of the Sources panel.
   */
  typeANumberToGoToThatLine: "Type a number to go to that line",
  /**
   * @description Text in the go to line quick open menu of the Sources panel.
   * @example {0000} PH1
   * @example {ffff} PH2
   */
  currentPositionXsTypeAnOffset: "Type an offset between 0x{PH1} and 0x{PH2} to navigate to",
  /**
   * @description Text in the go to line quick open menu of the Sources panel that describes the current line number, file line number range, and use of the go to line menu.
   * @example {100} PH1
   */
  currentLineSTypeALineNumber: "Type a line number between 1 and {PH1} to navigate to",
  /**
   * @description Text in the go to line quick open menu of the Sources panel.
   * @example {abc} PH1
   */
  goToOffsetXs: "Go to offset 0x{PH1}",
  /**
   * @description Text in the go to line quick open menu of the Sources panel.
   * @example {2} PH1
   * @example {2} PH2
   */
  goToLineSAndColumnS: "Go to line {PH1} and column {PH2}",
  /**
   * @description Text in the go to line quick open menu of the Sources panel.
   * @example {2} PH1
   */
  goToLineS: "Go to line {PH1}"
};
var str_21 = i18n41.i18n.registerUIStrings("panels/sources/GoToLineQuickOpen.ts", UIStrings21);
var i18nString20 = i18n41.i18n.getLocalizedString.bind(void 0, str_21);
var GoToLineQuickOpen = class extends QuickOpen4.FilteredListWidget.Provider {
  #goToLineStrings = [];
  selectItem(_itemIndex, promptValue) {
    const sourceFrame = this.#currentSourceFrame();
    if (!sourceFrame) {
      return;
    }
    const position = this.#parsePosition(promptValue);
    if (!position) {
      return;
    }
    sourceFrame.revealPosition({ lineNumber: position.line - 1, columnNumber: position.column - 1 });
  }
  itemCount() {
    return this.#goToLineStrings.length;
  }
  renderItem(itemIndex, _query) {
    return html21`
      <devtools-icon name="colon"></devtools-icon>
      <div>
        <div>${this.#goToLineStrings[itemIndex]}</div>
      </div>`;
  }
  rewriteQuery(_query) {
    return "";
  }
  queryChanged(query) {
    this.#goToLineStrings = [];
    const position = this.#parsePosition(query);
    const sourceFrame = this.#currentSourceFrame();
    if (!position) {
      if (!sourceFrame) {
        this.#goToLineStrings.push(i18nString20(UIStrings21.typeANumberToGoToThatLine));
        return;
      }
      const editorState = sourceFrame.textEditor.state;
      const disassembly = sourceFrame.wasmDisassembly;
      if (disassembly) {
        const lastBytecodeOffset = disassembly.lineNumberToBytecodeOffset(disassembly.lineNumbers - 1);
        const bytecodeOffsetDigits = lastBytecodeOffset.toString(16).length;
        this.#goToLineStrings.push(i18nString20(UIStrings21.currentPositionXsTypeAnOffset, {
          PH1: "0".padStart(bytecodeOffsetDigits, "0"),
          PH2: lastBytecodeOffset.toString(16)
        }));
        return;
      }
      const linesCount = sourceFrame.editorLocationToUILocation(editorState.doc.lines - 1).lineNumber + 1;
      this.#goToLineStrings.push(i18nString20(UIStrings21.currentLineSTypeALineNumber, { PH1: linesCount }));
      return;
    }
    if (sourceFrame?.wasmDisassembly) {
      this.#goToLineStrings.push(i18nString20(UIStrings21.goToOffsetXs, { PH1: (position.column - 1).toString(16) }));
      return;
    }
    if (position.column && position.column > 1) {
      this.#goToLineStrings.push(i18nString20(UIStrings21.goToLineSAndColumnS, { PH1: position.line, PH2: position.column }));
      return;
    }
    if (sourceFrame && position.line > sourceFrame.textEditor.state.doc.lines) {
      return;
    }
    this.#goToLineStrings.push(i18nString20(UIStrings21.goToLineS, { PH1: position.line }));
  }
  notFoundText(_query) {
    if (!this.#currentSourceFrame()) {
      return i18nString20(UIStrings21.noFileSelected);
    }
    return i18nString20(UIStrings21.noResultsFound);
  }
  #parsePosition(query) {
    const sourceFrame = this.#currentSourceFrame();
    if (sourceFrame?.wasmDisassembly) {
      const parts2 = query.match(/0x([0-9a-fA-F]+)/);
      if (!parts2?.[0] || parts2[0].length !== query.length) {
        return null;
      }
      const column2 = parseInt(parts2[0], 16) + 1;
      return { line: 0, column: column2 };
    }
    const parts = query.match(/([0-9]+)(\:[0-9]*)?/);
    if (!parts?.[0] || parts[0].length !== query.length) {
      return null;
    }
    const line = parseInt(parts[1], 10);
    let column = 0;
    if (parts[2]) {
      column = parseInt(parts[2].substring(1), 10);
    }
    return { line: Math.max(line | 0, 1), column: Math.max(column | 0, 1) };
  }
  #currentSourceFrame() {
    const sourcesView = UI19.Context.Context.instance().flavor(SourcesView);
    if (!sourcesView) {
      return null;
    }
    return sourcesView.currentSourceFrame();
  }
};

// ../../front_end/panels/sources/OpenFileQuickOpen.ts
var OpenFileQuickOpen_exports = {};
__export(OpenFileQuickOpen_exports, {
  OpenFileQuickOpen: () => OpenFileQuickOpen
});
import "../../ui/kit/kit.js";
import * as Common19 from "../../core/common/common.js";
import * as Host11 from "../../core/host/host.js";
import { PanelUtils as PanelUtils2 } from "../utils/utils.js";
import { Directives as Directives7, html as html22 } from "../../ui/lit/lit.js";
var { styleMap: styleMap2 } = Directives7;
var OpenFileQuickOpen = class extends FilteredUISourceCodeListProvider {
  attach() {
    this.setDefaultScores(TabbedEditorContainer.defaultUISourceCodeScores());
    super.attach();
  }
  uiSourceCodeSelected(uiSourceCode, lineNumber, columnNumber) {
    Host11.userMetrics.actionTaken(Host11.UserMetrics.Action.SelectFileFromFilePicker);
    if (!uiSourceCode) {
      return;
    }
    if (typeof lineNumber === "number") {
      void Common19.Revealer.reveal(uiSourceCode.uiLocation(lineNumber, columnNumber));
    } else {
      void Common19.Revealer.reveal(uiSourceCode);
    }
  }
  filterProject(project) {
    return !project.isServiceProject();
  }
  renderItem(itemIndex, query) {
    const { iconName, color } = PanelUtils2.iconDataForResourceType(this.itemContentTypeAt(itemIndex));
    return html22`
      <devtools-icon class="large" name=${iconName} style=${styleMap2({ color })}></devtools-icon>
      ${super.renderItem(itemIndex, query)}`;
  }
};

// ../../front_end/panels/sources/OutlineQuickOpen.ts
var OutlineQuickOpen_exports = {};
__export(OutlineQuickOpen_exports, {
  OutlineQuickOpen: () => OutlineQuickOpen,
  outline: () => outline
});
import "../../ui/kit/kit.js";
import "../../ui/components/highlighting/highlighting.js";
import * as i18n43 from "../../core/i18n/i18n.js";
import * as CodeMirror7 from "../../third_party/codemirror.next/codemirror.next.js";
import * as QuickOpen5 from "../../ui/legacy/components/quick_open/quick_open.js";
import * as UI20 from "../../ui/legacy/legacy.js";
import { html as html23, nothing as nothing14 } from "../../ui/lit/lit.js";
var UIStrings22 = {
  /**
   * @description Text in Go to line Quick Open of the Sources panel.
   */
  noFileSelected: "No file selected",
  /**
   * @description Text in Outline Quick Open of the Sources panel.
   */
  openAJavascriptOrCssFileToSee: "Open a JavaScript or CSS file to see symbols",
  /**
   * @description Text to show no results have been found.
   */
  noResultsFound: "No results found"
};
var str_22 = i18n43.i18n.registerUIStrings("panels/sources/OutlineQuickOpen.ts", UIStrings22);
var i18nString21 = i18n43.i18n.getLocalizedString.bind(void 0, str_22);
function outline(state) {
  function toLineColumn(offset) {
    offset = Math.max(0, Math.min(offset, state.doc.length));
    const line = state.doc.lineAt(offset);
    return { lineNumber: line.number - 1, columnNumber: offset - line.from };
  }
  function subtitleFromParamList() {
    while (cursor.name !== "ParamList") {
      if (!cursor.nextSibling()) {
        break;
      }
    }
    let parameters = "";
    if (cursor.name === "ParamList" && cursor.firstChild()) {
      do {
        switch (cursor.name) {
          case "ArrayPattern":
            parameters += "[\u2025]";
            break;
          case "ObjectPattern":
            parameters += "{\u2025}";
            break;
          case "VariableDefinition":
            parameters += state.sliceDoc(cursor.from, cursor.to);
            break;
          case "Spread":
            parameters += "...";
            break;
          case ",":
            parameters += ", ";
            break;
        }
      } while (cursor.nextSibling());
    }
    return `(${parameters})`;
  }
  const tree = CodeMirror7.syntaxTree(state);
  const items = [];
  const cursor = tree.cursor();
  do {
    switch (cursor.name) {
      // css.grammar
      case "RuleSet": {
        for (cursor.firstChild(); ; cursor.nextSibling()) {
          const title = state.sliceDoc(cursor.from, cursor.to);
          const { lineNumber, columnNumber } = toLineColumn(cursor.from);
          items.push({ title, lineNumber, columnNumber });
          cursor.nextSibling();
          if (cursor.name !== ",") {
            break;
          }
        }
        break;
      }
      // javascript.grammar
      case "FunctionDeclaration":
      case "MethodDeclaration": {
        let prefix = "";
        cursor.firstChild();
        do {
          switch (cursor.name) {
            case "abstract":
            case "async":
            case "get":
            case "set":
            case "static":
              prefix = `${prefix}${cursor.name} `;
              break;
            case "Star":
              prefix += "*";
              break;
            case "PropertyDefinition":
            case "PrivatePropertyDefinition":
            case "VariableDefinition": {
              const title = prefix + state.sliceDoc(cursor.from, cursor.to);
              const { lineNumber, columnNumber } = toLineColumn(cursor.from);
              const subtitle = subtitleFromParamList();
              items.push({ title, subtitle, lineNumber, columnNumber });
              break;
            }
          }
        } while (cursor.nextSibling());
        break;
      }
      case "Property": {
        let prefix = "";
        cursor.firstChild();
        do {
          if (cursor.name === "async" || cursor.name === "get" || cursor.name === "set") {
            prefix = `${prefix}${cursor.name} `;
          } else if (cursor.name === "Star") {
            prefix += "*";
          } else if (cursor.name === "PropertyDefinition") {
            let title = state.sliceDoc(cursor.from, cursor.to);
            const { lineNumber, columnNumber } = toLineColumn(cursor.from);
            while (cursor.nextSibling()) {
              if (cursor.name === "ClassExpression") {
                title = `class ${title}`;
                items.push({ title, lineNumber, columnNumber });
                break;
              }
              if (cursor.name === "ArrowFunction" || cursor.name === "FunctionExpression") {
                cursor.firstChild();
              }
              if (cursor.name === "async") {
                prefix = `async ${prefix}`;
              } else if (cursor.name === "Star") {
                prefix += "*";
              } else if (cursor.name === "ParamList") {
                title = prefix + title;
                const subtitle = subtitleFromParamList();
                items.push({ title, subtitle, lineNumber, columnNumber });
                break;
              }
            }
            break;
          } else {
            break;
          }
        } while (cursor.nextSibling());
        break;
      }
      case "PropertyName":
      case "VariableDefinition": {
        if (cursor.matchContext(["ClassDeclaration"])) {
          const title = "class " + state.sliceDoc(cursor.from, cursor.to);
          const { lineNumber, columnNumber } = toLineColumn(cursor.from);
          items.push({ title, lineNumber, columnNumber });
        } else if (cursor.matchContext([
          "AssignmentExpression",
          "MemberExpression"
        ]) || cursor.matchContext([
          "VariableDeclaration"
        ])) {
          let title = state.sliceDoc(cursor.from, cursor.to);
          const { lineNumber, columnNumber } = toLineColumn(cursor.from);
          let hasEquals = false;
          let node = cursor.node;
          while (node && node.name !== "AssignmentExpression" && node.name !== "VariableDeclaration") {
            let sibling = node.nextSibling;
            while (sibling) {
              if (sibling.name === "Equals") {
                hasEquals = true;
                break;
              }
              sibling = sibling.nextSibling;
            }
            if (hasEquals) {
              break;
            }
            node = node.parent;
          }
          if (!hasEquals) {
            break;
          }
          while (cursor.name !== "Equals") {
            if (!cursor.next()) {
              return items;
            }
          }
          if (!cursor.nextSibling()) {
            break;
          }
          if (cursor.name === "ArrowFunction" || cursor.name === "FunctionExpression") {
            cursor.firstChild();
            let prefix = "";
            while (cursor.name !== "ParamList") {
              if (cursor.name === "async") {
                prefix = `async ${prefix}`;
              } else if (cursor.name === "Star") {
                prefix += "*";
              }
              if (!cursor.nextSibling()) {
                break;
              }
            }
            title = prefix + title;
            const subtitle = subtitleFromParamList();
            items.push({ title, subtitle, lineNumber, columnNumber });
          } else if (cursor.name === "ClassExpression") {
            title = `class ${title}`;
            items.push({ title, lineNumber, columnNumber });
          }
        }
        break;
      }
      // wast.grammar
      case "App": {
        if (cursor.firstChild() && cursor.nextSibling() && state.sliceDoc(cursor.from, cursor.to) === "module") {
          if (cursor.nextSibling() && cursor.name === "Identifier") {
            const title = state.sliceDoc(cursor.from, cursor.to);
            const { lineNumber, columnNumber } = toLineColumn(cursor.from);
            items.push({ title, lineNumber, columnNumber });
          }
          do {
            if (cursor.name === "App" && cursor.firstChild()) {
              if (cursor.nextSibling() && state.sliceDoc(cursor.from, cursor.to) === "func" && cursor.nextSibling() && cursor.name === "Identifier") {
                const title = state.sliceDoc(cursor.from, cursor.to);
                const { lineNumber, columnNumber } = toLineColumn(cursor.from);
                const params = [];
                while (cursor.nextSibling()) {
                  if (cursor.name === "App" && cursor.firstChild()) {
                    if (cursor.nextSibling() && state.sliceDoc(cursor.from, cursor.to) === "param") {
                      if (cursor.nextSibling() && cursor.name === "Identifier") {
                        params.push(state.sliceDoc(cursor.from, cursor.to));
                      } else {
                        params.push(`$${params.length}`);
                      }
                    }
                    cursor.parent();
                  }
                }
                const subtitle = `(${params.join(", ")})`;
                items.push({ title, subtitle, lineNumber, columnNumber });
              }
              cursor.parent();
            }
          } while (cursor.nextSibling());
        }
        break;
      }
      // cpp.grammar
      case "FieldIdentifier":
      case "Identifier": {
        if (cursor.matchContext(["FunctionDeclarator"])) {
          const title = state.sliceDoc(cursor.from, cursor.to);
          const { lineNumber, columnNumber } = toLineColumn(cursor.from);
          items.push({ title, lineNumber, columnNumber });
        }
        break;
      }
      case "TypeIdentifier": {
        if (cursor.matchContext(["ClassSpecifier"])) {
          const title = `class ${state.sliceDoc(cursor.from, cursor.to)}`;
          const { lineNumber, columnNumber } = toLineColumn(cursor.from);
          items.push({ title, lineNumber, columnNumber });
        } else if (cursor.matchContext(["StructSpecifier"])) {
          const title = `struct ${state.sliceDoc(cursor.from, cursor.to)}`;
          const { lineNumber, columnNumber } = toLineColumn(cursor.from);
          items.push({ title, lineNumber, columnNumber });
        }
        break;
      }
      default:
        break;
    }
  } while (cursor.next());
  return items;
}
var OutlineQuickOpen = class extends QuickOpen5.FilteredListWidget.Provider {
  #items = [];
  #active = false;
  attach() {
    const sourceFrame = this.#currentSourceFrame();
    if (sourceFrame) {
      this.#active = true;
      this.#items = outline(sourceFrame.textEditor.state).map(({ title, subtitle, lineNumber, columnNumber }) => {
        ({ lineNumber, columnNumber } = sourceFrame.editorLocationToUILocation(lineNumber, columnNumber));
        return { title, subtitle, lineNumber, columnNumber };
      });
    } else {
      this.#active = false;
      this.#items = [];
    }
  }
  detach() {
    this.#active = false;
    this.#items = [];
  }
  itemCount() {
    return this.#items.length;
  }
  itemKeyAt(itemIndex) {
    const item2 = this.#items[itemIndex];
    return item2.title + (item2.subtitle ? item2.subtitle : "");
  }
  itemScoreAt(itemIndex, query) {
    const item2 = this.#items[itemIndex];
    const methodName = query.split("(")[0];
    if (methodName.toLowerCase() === item2.title.toLowerCase()) {
      return 1 / (1 + item2.lineNumber);
    }
    return -item2.lineNumber - 1;
  }
  renderItem(itemIndex, query) {
    const item2 = this.#items[itemIndex];
    let location;
    const sourceFrame = this.#currentSourceFrame();
    if (sourceFrame) {
      const disassembly = sourceFrame.wasmDisassembly;
      if (disassembly) {
        const lastBytecodeOffset = disassembly.lineNumberToBytecodeOffset(disassembly.lineNumbers - 1);
        const bytecodeOffsetDigits = lastBytecodeOffset.toString(16).length;
        location = `:0x${item2.columnNumber.toString(16).padStart(bytecodeOffsetDigits, "0")}`;
      } else {
        location = `:${item2.lineNumber + 1}`;
      }
    }
    const title = item2.title + (item2.subtitle ? item2.subtitle : "");
    const highlightRanges = QuickOpen5.FilteredListWidget.FilteredListWidget.getHighlightRanges(title, query, true);
    return html23`
      <devtools-icon name="deployed"></devtools-icon>
      <div><devtools-highlight type="markup" ranges=${highlightRanges}>${title}</devtools-highlight></div>
      ${location ? html23`<span class="tag">${location}</span>` : nothing14}`;
  }
  selectItem(itemIndex, _promptValue) {
    if (itemIndex === null) {
      return;
    }
    const sourceFrame = this.#currentSourceFrame();
    if (!sourceFrame) {
      return;
    }
    const item2 = this.#items[itemIndex];
    sourceFrame.revealPosition({ lineNumber: item2.lineNumber, columnNumber: item2.columnNumber }, true);
  }
  #currentSourceFrame() {
    const sourcesView = UI20.Context.Context.instance().flavor(SourcesView);
    return sourcesView?.currentSourceFrame() ?? null;
  }
  notFoundText() {
    if (!this.#currentSourceFrame()) {
      return i18nString21(UIStrings22.noFileSelected);
    }
    if (!this.#active) {
      return i18nString21(UIStrings22.openAJavascriptOrCssFileToSee);
    }
    return i18nString21(UIStrings22.noResultsFound);
  }
};

// ../../front_end/panels/sources/PersistenceActions.ts
var PersistenceActions_exports = {};
__export(PersistenceActions_exports, {
  ContextMenuProvider: () => ContextMenuProvider
});
import * as Common20 from "../../core/common/common.js";
import * as Host12 from "../../core/host/host.js";
import * as i18n45 from "../../core/i18n/i18n.js";
import * as SDK14 from "../../core/sdk/sdk.js";
import * as TextUtils12 from "../../core/text_utils/text_utils.js";
import * as Bindings12 from "../../models/bindings/bindings.js";
import * as Persistence15 from "../../models/persistence/persistence.js";
import * as Workspace28 from "../../models/workspace/workspace.js";
import * as UI21 from "../../ui/legacy/legacy.js";
var UIStrings23 = {
  /**
   * @description Text to save content as a specific file type.
   */
  saveAs: "Save as\u2026",
  /**
   * @description Context menu item for saving an image.
   */
  saveImage: "Save image",
  /**
   * @description Context menu item for showing all overridden files.
   */
  showOverrides: "Show all overrides",
  /**
   * @description A context menu item in the Persistence actions of the Workspace settings in Settings.
   */
  overrideContent: "Override content",
  /**
   * @description A context menu item in the Persistence actions of the Workspace settings in Settings.
   */
  openInContainingFolder: "Open in containing folder",
  /**
   * @description A message in a confirmation dialog in the Persistence actions.
   * @example {bundle.min.js} PH1
   */
  overrideSourceMappedFileWarning: "Override \u2018{PH1}\u2019 instead?",
  /**
   * @description A message in a confirmation dialog to explain why the action failed in the Persistence actions.
   * @example {index.ts} PH1
   */
  overrideSourceMappedFileExplanation: "\u2018{PH1}\u2019 is a source mapped file and can\u2019t be overridden",
  /**
   * @description An error message shown in the DevTools Console after the user clicked "Save as" in
   * the context menu of a page resource.
   */
  saveFailed: "Failed to save file to disk",
  /**
   * @description An error message shown in the DevTools Console after the user clicked "Save as" in
   * the context menu of a WebAssembly file.
   */
  saveWasmFailed: "Unable to save WASM module to disk. Most likely the module is too large."
};
var str_23 = i18n45.i18n.registerUIStrings("panels/sources/PersistenceActions.ts", UIStrings23);
var i18nString22 = i18n45.i18n.getLocalizedString.bind(void 0, str_23);
var ContextMenuProvider = class {
  appendApplicableItems(_event, contextMenu, contentProvider) {
    async function saveAs() {
      if (contentProvider instanceof Workspace28.UISourceCode.UISourceCode) {
        contentProvider.commitWorkingCopy();
      }
      const url = contentProvider.contentURL();
      let contentData;
      const maybeScript = getScript(contentProvider);
      if (maybeScript?.isWasm()) {
        try {
          const base64 = await maybeScript.getWasmBytecode().then(Common20.Base64.encode);
          contentData = new TextUtils12.ContentData.ContentData(
            base64,
            /* isBase64=*/
            true,
            "application/wasm"
          );
        } catch (e) {
          console.error(`Unable to convert WASM byte code for ${url} to base64. Not saving to disk`, e.stack);
          Common20.Console.Console.instance().error(
            i18nString22(UIStrings23.saveWasmFailed),
            /* show=*/
            false
          );
          return;
        }
      } else {
        const contentDataOrError = await contentProvider.requestContentData();
        if (TextUtils12.ContentData.ContentData.isError(contentDataOrError)) {
          console.error(`Failed to retrieve content for ${url}: ${contentDataOrError}`);
          Common20.Console.Console.instance().error(
            i18nString22(UIStrings23.saveFailed),
            /* show=*/
            false
          );
          return;
        }
        contentData = contentDataOrError;
      }
      await Workspace28.FileManager.FileManager.instance().save(
        url,
        contentData,
        /* forceSaveAs=*/
        true
      );
      Workspace28.FileManager.FileManager.instance().close(url);
    }
    async function saveImage() {
      const targetObject = contentProvider;
      const contentDataOrError = await targetObject.requestContentData();
      const content = TextUtils12.ContentData.ContentData.textOr(contentDataOrError, "");
      const link = document.createElement("a");
      link.download = targetObject.displayName;
      link.href = "data:" + targetObject.mimeType + ";base64," + content;
      link.click();
    }
    if (contentProvider.contentType().isDocumentOrScriptOrStyleSheet()) {
      contextMenu.saveSection().appendItem(i18nString22(UIStrings23.saveAs), saveAs, { jslogContext: "save-as" });
    } else if (contentProvider instanceof SDK14.Resource.Resource && contentProvider.contentType().isImage()) {
      contextMenu.saveSection().appendItem(i18nString22(UIStrings23.saveImage), saveImage, { jslogContext: "save-image" });
    }
    const uiSourceCode = Workspace28.Workspace.WorkspaceImpl.instance().uiSourceCodeForURL(contentProvider.contentURL());
    const networkPersistenceManager = Persistence15.NetworkPersistenceManager.NetworkPersistenceManager.instance();
    const binding = uiSourceCode && Persistence15.Persistence.PersistenceImpl.instance().binding(uiSourceCode);
    const fileSystemUISourceCode = binding ? binding.fileSystem : contentProvider instanceof Workspace28.UISourceCode.UISourceCode && contentProvider.project().type() === Workspace28.Workspace.projectTypes.FileSystem ? contentProvider : uiSourceCode;
    if (fileSystemUISourceCode && fileSystemUISourceCode.project().type() === Workspace28.Workspace.projectTypes.FileSystem) {
      const fileURL = fileSystemUISourceCode.contentURL();
      if (Common20.ParsedURL.schemeIs(fileURL, "file:")) {
        const path = Common20.ParsedURL.ParsedURL.urlToRawPathString(fileURL, Host12.Platform.isWin());
        contextMenu.revealSection().appendItem(
          i18nString22(UIStrings23.openInContainingFolder),
          () => Host12.InspectorFrontendHost.InspectorFrontendHostInstance.showItemInFolder(path),
          { jslogContext: "open-in-containing-folder" }
        );
      }
    }
    if (contentProvider instanceof Workspace28.UISourceCode.UISourceCode && contentProvider.project().type() === Workspace28.Workspace.projectTypes.FileSystem) {
      return;
    }
    let disabled = true;
    let handler = () => {
    };
    if (uiSourceCode && networkPersistenceManager.isUISourceCodeOverridable(uiSourceCode)) {
      if (!uiSourceCode.contentType().isFromSourceMap()) {
        disabled = false;
        handler = this.#handleOverrideContent.bind(this, uiSourceCode, contentProvider);
      } else {
        const deployedUiSourceCode = this.#getDeployedUiSourceCode(uiSourceCode);
        if (deployedUiSourceCode) {
          disabled = false;
          handler = this.#redirectOverrideToDeployedUiSourceCode.bind(this, deployedUiSourceCode, uiSourceCode);
        }
      }
    }
    contextMenu.overrideSection().appendItem(
      i18nString22(UIStrings23.overrideContent),
      handler,
      { disabled, jslogContext: "override-content" }
    );
    if (contentProvider instanceof SDK14.NetworkRequest.NetworkRequest) {
      contextMenu.overrideSection().appendItem(i18nString22(UIStrings23.showOverrides), async () => {
        await UI21.ViewManager.ViewManager.instance().showView("navigator-overrides");
        Host12.userMetrics.actionTaken(Host12.UserMetrics.Action.ShowAllOverridesFromNetworkContextMenu);
      }, { jslogContext: "show-overrides" });
    }
  }
  async #handleOverrideContent(uiSourceCode, contentProvider) {
    const networkPersistenceManager = Persistence15.NetworkPersistenceManager.NetworkPersistenceManager.instance();
    const isSuccess = await networkPersistenceManager.setupAndStartLocalOverrides(uiSourceCode);
    if (isSuccess) {
      await Common20.Revealer.reveal(uiSourceCode);
    }
    if (contentProvider instanceof SDK14.NetworkRequest.NetworkRequest) {
      Host12.userMetrics.actionTaken(Host12.UserMetrics.Action.OverrideContentFromNetworkContextMenu);
    } else if (contentProvider instanceof Workspace28.UISourceCode.UISourceCode) {
      Host12.userMetrics.actionTaken(Host12.UserMetrics.Action.OverrideContentFromSourcesContextMenu);
    }
    if (uiSourceCode.isFetchXHR()) {
      Host12.userMetrics.actionTaken(Host12.UserMetrics.Action.OverrideFetchXHR);
    } else if (contentProvider.contentType().isScript()) {
      Host12.userMetrics.actionTaken(Host12.UserMetrics.Action.OverrideScript);
    } else if (contentProvider.contentType().isDocument()) {
      Host12.userMetrics.actionTaken(Host12.UserMetrics.Action.OverrideDocument);
    } else if (contentProvider.contentType().isStyleSheet()) {
      Host12.userMetrics.actionTaken(Host12.UserMetrics.Action.OverrideStyleSheet);
    } else if (contentProvider.contentType().isImage()) {
      Host12.userMetrics.actionTaken(Host12.UserMetrics.Action.OverrideImage);
    } else if (contentProvider.contentType().isFont()) {
      Host12.userMetrics.actionTaken(Host12.UserMetrics.Action.OverrideFont);
    }
  }
  async #redirectOverrideToDeployedUiSourceCode(deployedUiSourceCode, originalUiSourceCode) {
    Host12.userMetrics.actionTaken(Host12.UserMetrics.Action.OverrideContentContextMenuSourceMappedWarning);
    const deployedUrl = deployedUiSourceCode.url();
    const deployedName = Bindings12.ResourceUtils.displayNameForURL(deployedUrl);
    const originalUrl = originalUiSourceCode.url();
    const originalName = Bindings12.ResourceUtils.displayNameForURL(originalUrl);
    const shouldJumpToDeployedFile = await UI21.UIUtils.ConfirmDialog.show(
      i18nString22(UIStrings23.overrideSourceMappedFileExplanation, { PH1: originalName }),
      i18nString22(UIStrings23.overrideSourceMappedFileWarning, { PH1: deployedName }),
      void 0,
      { jslogContext: "override-source-mapped-file-warning" }
    );
    if (shouldJumpToDeployedFile) {
      Host12.userMetrics.actionTaken(Host12.UserMetrics.Action.OverrideContentContextMenuRedirectToDeployed);
      await this.#handleOverrideContent(deployedUiSourceCode, deployedUiSourceCode);
    }
  }
  #getDeployedUiSourceCode(uiSourceCode) {
    const debuggerWorkspaceBinding = Bindings12.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
    for (const deployedScript of debuggerWorkspaceBinding.scriptsForUISourceCode(uiSourceCode)) {
      const deployedUiSourceCode2 = debuggerWorkspaceBinding.uiSourceCodeForScript(deployedScript);
      if (deployedUiSourceCode2) {
        return deployedUiSourceCode2;
      }
    }
    const [deployedStylesUrl] = Bindings12.SASSSourceMapping.SASSSourceMapping.uiSourceOrigin(uiSourceCode);
    if (!deployedStylesUrl) {
      return null;
    }
    const deployedUiSourceCode = Workspace28.Workspace.WorkspaceImpl.instance().uiSourceCodeForURL(deployedStylesUrl) || Workspace28.Workspace.WorkspaceImpl.instance().uiSourceCodeForURL(
      Common20.ParsedURL.ParsedURL.urlWithoutHash(deployedStylesUrl)
    );
    return deployedUiSourceCode;
  }
};
function getScript(contentProvider) {
  if (!(contentProvider instanceof Workspace28.UISourceCode.UISourceCode)) {
    return null;
  }
  const target = Bindings12.NetworkProject.NetworkProject.targetForUISourceCode(contentProvider);
  const model = target?.model(SDK14.DebuggerModel.DebuggerModel);
  if (model) {
    const resourceFile = Bindings12.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().scriptFile(contentProvider, model);
    if (resourceFile?.script) {
      return resourceFile.script;
    }
  }
  return Bindings12.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().scriptsForUISourceCode(
    contentProvider
  )[0] ?? null;
}

// ../../front_end/panels/sources/ScopeChainSidebarPane.ts
var ScopeChainSidebarPane_exports = {};
__export(ScopeChainSidebarPane_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW11,
  ScopeChainSidebarPane: () => ScopeChainSidebarPane
});
import * as i18n47 from "../../core/i18n/i18n.js";
import * as SourceMapScopes2 from "../../models/source_map_scopes/source_map_scopes.js";
import * as StackTrace7 from "../../models/stack_trace/stack_trace.js";
import * as ObjectUI3 from "../../ui/legacy/components/object_ui/object_ui.js";
import * as Components3 from "../../ui/legacy/components/utils/utils.js";
import * as UI22 from "../../ui/legacy/legacy.js";
import { Directives as Directives8, html as html24, nothing as nothing15, render as render16 } from "../../ui/lit/lit.js";
import * as VisualLogging14 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/sources/scopeChainSidebarPane.css.js
var scopeChainSidebarPane_css_default = `/*
 * Copyright 2017 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.scope-chain-sidebar-pane-section .tree-element-title {
  flex-grow: 1;
}

.scope-chain-sidebar-pane-section-header {
  display: flex;
  align-items: flex-start;
  width: 100%;
}

.scope-chain-sidebar-pane-section-icon {
  flex: none;
  margin-right: var(--sys-size-3);
}

.scope-chain-sidebar-pane-section-subtitle {
  flex: 0 1 auto;
  margin-left: auto;
  max-width: 55%;
  text-overflow: ellipsis;
  overflow: hidden;
  white-space: nowrap;
}

.scope-chain-sidebar-pane-section-title {
  flex: 0 1 auto;
  font-weight: normal;
  overflow-wrap: break-word;
  white-space: normal;
}

.scope-chain-sidebar-pane-section {
  padding: var(--sys-size-2) var(--sys-size-3);
  flex: none;
}

/*# sourceURL=${import.meta.resolve("./scopeChainSidebarPane.css")} */`;

// ../../front_end/panels/sources/ScopeChainSidebarPane.ts
var UIStrings24 = {
  /**
   * @description Loading indicator in the scope sidebar of the Sources panel.
   */
  loading: "Loading\u2026",
  /**
   * @description Not paused message element text content in the call stack sidebar of the Sources panel.
   */
  notPaused: "Not paused",
  /**
   * @description Empty placeholder in the scope chain sidebar of the Sources panel.
   */
  noVariables: "No variables",
  /**
   * @description Text in the scope sidebar of the Sources panel describing a closure scope.
   * @example {func} PH1
   */
  closureS: "Closure ({PH1})",
  /**
   * @description Text that refers to closure as a programming term.
   */
  closure: "Closure"
};
var str_24 = i18n47.i18n.registerUIStrings("panels/sources/ScopeChainSidebarPane.ts", UIStrings24);
var i18nString23 = i18n47.i18n.getLocalizedString.bind(void 0, str_24);
var scopeChainSidebarPaneInstance;
var DEFAULT_VIEW11 = (input, output, target) => {
  const createScopeSection = ({ scope, objectTree }) => {
    let emptyPlaceholder;
    if (scope.type() === Debugger.ScopeType.Local || scope.type() === Debugger.ScopeType.Closure) {
      emptyPlaceholder = html24`${i18nString23(UIStrings24.noVariables)}`;
    }
    const icon = scope.icon();
    const { title, subtitle } = scopeTitle(scope);
    return html24`
          <li role="treeitem"
              class="scope-chain-sidebar-pane-section"
              aria-label=${title}
              ?open=${objectTree.expanded}
              @expand=${(e) => {
      input.onToggle(objectTree, e.detail.expanded, e.detail.recursively);
    }}
              @contextmenu=${(e) => {
      const contextMenu = new UI22.ContextMenu.ContextMenu(e);
      input.onContextMenu(objectTree, contextMenu);
      void contextMenu.show();
    }}>
            <div class="scope-chain-sidebar-pane-section-header"
                 @click=${() => {
      input.onToggle(objectTree, !objectTree.expanded);
    }}>
              ${icon ? html24`<img class="scope-chain-sidebar-pane-section-icon" src=${icon}>` : nothing15}
              <div class="scope-chain-sidebar-pane-section-title">${title}</div>
              <div class="scope-chain-sidebar-pane-section-subtitle">${subtitle}</div>
            </div>

            ${objectTree.expanded ? ObjectUI3.ObjectPropertiesSection.renderObjectTree(objectTree, input.linkifier, emptyPlaceholder) : html24`<ul role="group"></ul>`}
          </li>`;
  };
  render16(
    // clang-format off
    html24`
    <style>${scopeChainSidebarPane_css_default}</style>
    ${input.scopeChain ? html24`
      <devtools-tree autofocus hide-overflow show-selection-on-keyboard-focus .template=${html24`<ul role=tree class="source-code object-properties-section">
          <style>${ObjectUI3.ObjectPropertiesSection.objectValueStyles}</style>
          <style>${ObjectUI3.ObjectPropertiesSection.objectPropertiesSectionStyles}</style>
          <style>${scopeChainSidebarPane_css_default}</style>
          ${Directives8.repeat(input.scopeChain, (item2) => item2.objectTree, (item2) => createScopeSection(item2))}
        </ul>`}>
      </devtools-tree>` : html24`
      <div class=gray-info-message tabindex=-1>${input.isPaused ? i18nString23(UIStrings24.loading) : i18nString23(UIStrings24.notPaused)}</div>`}
    `,
    // clang-format on
    target,
    { container: { attributes: { jslog: `${VisualLogging14.section("sources.scope-chain")}` } } }
  );
};
function scopeTitle(scope) {
  let title = scope.typeName();
  if (scope.type() === Debugger.ScopeType.Closure) {
    const scopeName = scope.name();
    if (scopeName) {
      title = i18nString23(UIStrings24.closureS, { PH1: UI22.UIUtils.beautifyFunctionName(scopeName) });
    } else {
      title = i18nString23(UIStrings24.closure);
    }
  }
  let subtitle = scope.description();
  if (!title || title === subtitle) {
    subtitle = null;
  }
  return { title, subtitle };
}
function scopeKey(scope) {
  let title = scope.typeName();
  if (scope.type() === Debugger.ScopeType.Closure) {
    const scopeName = scope.name();
    if (scopeName) {
      title = `Closure: ${UI22.UIUtils.beautifyFunctionName(scopeName)}`;
    } else {
      title = "Closure";
    }
  }
  let subtitle = scope.description();
  if (!title || title === subtitle) {
    subtitle = null;
  }
  return title + (subtitle ? ":" + subtitle : "");
}
var ScopeChainSidebarPane = class _ScopeChainSidebarPane extends UI22.Widget.VBox {
  #linkifier;
  #expansionTrackers = /* @__PURE__ */ new Map();
  #scopeChainModel = null;
  #scopeChain = null;
  #view;
  constructor(target, view = DEFAULT_VIEW11) {
    super(target, {
      useShadowDom: true
    });
    this.#linkifier = new Components3.Linkifier.Linkifier();
    this.flavorChanged(UI22.Context.Context.instance().flavor(StackTrace7.StackTrace.DebuggableFrameFlavor));
    this.#view = view;
  }
  static instance() {
    if (!scopeChainSidebarPaneInstance) {
      scopeChainSidebarPaneInstance = new _ScopeChainSidebarPane();
    }
    return scopeChainSidebarPaneInstance;
  }
  flavorChanged(callFrame) {
    this.#scopeChainModel?.[Symbol.dispose]();
    this.#scopeChainModel = null;
    this.#scopeChain = null;
    this.#linkifier.reset();
    if (callFrame) {
      const scopeChainModel = new SourceMapScopes2.ScopeChainModel.ScopeChainModel(
        callFrame.sdkFrame,
        SourceMapScopes2.ScopeChainResolver.ScopeChainResolver.instance()
      );
      this.#scopeChainModel = scopeChainModel;
      this.#scopeChainModel.addEventListener(SourceMapScopes2.ScopeChainModel.Events.SCOPE_CHAIN_UPDATED, (event) => {
        if (this.#scopeChainModel === scopeChainModel) {
          this.#buildScopeChain(event.data);
        }
      });
    }
    this.requestUpdate();
  }
  performUpdate() {
    this.#view(
      {
        linkifier: this.#linkifier,
        isPaused: Boolean(this.#scopeChainModel),
        scopeChain: this.#scopeChain,
        onToggle: (objectTree, expanded, recursively = false) => {
          if (expanded && recursively) {
            void objectTree.expandRecursively().then(() => this.requestUpdate());
            return;
          }
          objectTree.expanded = expanded;
          this.requestUpdate();
        },
        onContextMenu: (objectTree, contextMenu) => {
          ObjectUI3.ObjectPropertiesSection.populateObjectTreeContextMenu(
            contextMenu,
            objectTree,
            {
              expandRecursively: async () => {
                await objectTree.expandRecursively(ObjectUI3.ObjectPropertiesSection.EXPANDABLE_MAX_DEPTH);
                this.requestUpdate();
              },
              collapseChildren: () => {
                objectTree.collapseRecursively();
                this.requestUpdate();
              },
              sortPropertiesAlphabetically: (node) => {
                node.sortPropertiesAlphabetically = !node.sortPropertiesAlphabetically;
                this.requestUpdate();
              },
              onShowAllToggled: (node) => {
                node.includeNullOrUndefinedValues = !node.includeNullOrUndefinedValues;
                this.requestUpdate();
              }
            }
          );
        }
      },
      void 0,
      this.contentElement
    );
  }
  #buildScopeChain({ scopeChain }) {
    const oldExpansionTrackers = this.#expansionTrackers;
    this.#expansionTrackers = /* @__PURE__ */ new Map();
    this.#scopeChain = [];
    for (const scope of scopeChain) {
      const key = scopeKey(scope);
      let expansionTracker = this.#expansionTrackers.get(key);
      if (!expansionTracker) {
        expansionTracker = oldExpansionTrackers.get(key) ?? new ObjectUI3.ObjectPropertiesSection.ObjectTreeExpansionTracker();
        this.#expansionTrackers.set(key, expansionTracker);
      }
      const objectTree = new ObjectUI3.ObjectPropertiesSection.ObjectTree(scope.object(), {
        propertiesMode: ObjectUI3.ObjectPropertiesSection.ObjectPropertiesMode.ALL,
        readOnly: false,
        expansionTracker
      });
      objectTree.addEventListener(ObjectUI3.ObjectPropertiesSection.ObjectTreeNodeBase.Events.CHILDREN_CHANGED, () => {
        this.requestUpdate();
      });
      void expansionTracker.apply(objectTree);
      objectTree.addExtraProperties(...scope.extraProperties());
      if (scope.type() === Debugger.ScopeType.Global) {
        objectTree.expanded = false;
      }
      this.#scopeChain.push({ scope, objectTree });
    }
    for (const { scope, objectTree } of this.#scopeChain) {
      if (scope.type() !== Debugger.ScopeType.Global) {
        objectTree.expanded = true;
      }
      if (scope.type() === Debugger.ScopeType.Local) {
        break;
      }
    }
    this.requestUpdate();
    void this.updateComplete.then(() => this.sidebarPaneUpdatedForTest());
  }
  /**
   * @deprecated Hook for legacy web tests
   */
  sidebarPaneUpdatedForTest() {
  }
};

// ../../front_end/panels/sources/WatchExpressionsSidebarPane.ts
var WatchExpressionsSidebarPane_exports = {};
__export(WatchExpressionsSidebarPane_exports, {
  DEFAULT_PROMPT_VIEW: () => DEFAULT_PROMPT_VIEW,
  DEFAULT_VIEW: () => DEFAULT_VIEW12,
  WatchExpression: () => WatchExpression,
  WatchExpressionPromptWidget: () => WatchExpressionPromptWidget,
  WatchExpressionsSidebarPane: () => WatchExpressionsSidebarPane
});
import * as Common21 from "../../core/common/common.js";
import * as Host13 from "../../core/host/host.js";
import * as i18n49 from "../../core/i18n/i18n.js";
import * as Platform16 from "../../core/platform/platform.js";
import * as SDK15 from "../../core/sdk/sdk.js";
import * as Bindings13 from "../../models/bindings/bindings.js";
import * as Formatter3 from "../../models/formatter/formatter.js";
import * as SourceMapScopes3 from "../../models/source_map_scopes/source_map_scopes.js";
import * as StackTrace9 from "../../models/stack_trace/stack_trace.js";
import * as Buttons11 from "../../ui/components/buttons/buttons.js";
import * as TextEditor6 from "../../ui/components/text_editor/text_editor.js";
import * as ObjectUI4 from "../../ui/legacy/components/object_ui/object_ui.js";
import * as Components4 from "../../ui/legacy/components/utils/utils.js";
import * as UI23 from "../../ui/legacy/legacy.js";
import { Directives as Directives9, html as html25, nothing as nothing16, render as render17 } from "../../ui/lit/lit.js";
import * as VisualLogging15 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/sources/watchExpressionsSidebarPane.css.js
var watchExpressionsSidebarPane_css_default = `/*
 * Copyright 2017 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.watch-expression-delete-button {
  position: absolute;
  opacity: 0%;
  right: 0;
  background-color: var(--watch-expression-delete-button-background-color); /* stylelint-disable-line plugin/use_theme_colors */
  border-radius: var(--sys-shape-corner-full);

  .watch-expression-title:hover & {
    opacity: 100%;
  }

  .watch-expression-title:focus-within & {
    opacity: 100%;
  }
}

@container watch-expression (max-width: 31px) {
  .watch-expression-delete-button {
    visibility: hidden;
  }
}

:host-context(.theme-with-dark-background) .watch-expression-delete-button {
  /* This is a workaround due to a sprite with hardcoded color.
     It should no longer be necessary after we update icons. */
  filter: brightness(1.5);
}

.watch-expressions {
  min-height: var(--sys-size-11);
}

.watch-expression-title {
  white-space: nowrap;
  line-height: var(--sys-typescale-body3-line-height);
  display: flex;
}

li.watch-expression-tree-item > span.tree-element-title {
  display: block;
  width: 100%;
}

.watch-expression-title:hover,
.watch-expression-title:focus-within {
  padding-right: var(--sys-size-11);
}

.watch-expression-object-header .watch-expression-title {
  margin-left: var(--sys-size-1);
}

.watch-expression {
  position: relative;
  flex: auto;
  min-height: var(--sys-size-9);
  display: block;
  width: 100%;
}

.watch-expression .name {
  color: var(--sys-color-purple);
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
  flex-shrink: 1000000;
  min-width: 2em;
}

.watch-expression-error {
  color: var(--sys-color-error);
}

.watch-expressions-separator {
  flex-shrink: 0;
  flex-grow: 0;
}

.watch-expression .value {
  white-space: nowrap;
  display: inline;
  overflow: hidden;
  padding-left: var(--sys-size-3);
  text-overflow: ellipsis;
  flex-shrink: 1;
}

.watch-expression-text-prompt-proxy {
  margin: var(--sys-size-2) var(--sys-size-6) var(--sys-size-2) calc(-1 * var(--sys-size-3));
}

.watch-expression-header {
  flex: auto;
  margin-left: calc(-1 * var(--sys-size-8));
  /* 16px (--sys-size-8) negative margin offset minus 1px (--sys-size-1) object header title margin */
  padding-left: calc(var(--sys-size-8) - var(--sys-size-1));
}

li.watch-expression-tree-item {
  container-type: inline-size;
  container-name: watch-expression;
  padding-left: var(--sys-size-3);

  --watch-expression-delete-button-background-color: var(--sys-color-cdt-base);
}

.theme-with-dark-background li.watch-expression-tree-item {
  --watch-expression-delete-button-background-color: var(--sys-color-cdt-base-container);
}

li.watch-expression-tree-item.selected {
  background: var(--sys-color-neutral-container);

  --watch-expression-delete-button-background-color: var(--sys-color-neutral-container);
}

li.watch-expression-tree-item.selected:focus,
li.watch-expression-tree-item.selected:focus-within:focus-visible,
.watch-expression-header:focus-visible {
  background: var(--sys-color-tonal-container);

  --watch-expression-delete-button-background-color: var(--sys-color-tonal-container);
}

li.watch-expression-editing::before {
  background-color: transparent;
}

@media (forced-colors: active) {
  .watch-expression-title:hover .watch-expression-delete-button,
  .watch-expressions .dimmed {
    opacity: 100%;
  }

  li.watch-expression-tree-item * {
    forced-color-adjust: none;
    color: ButtonText;
  }

  li.watch-expression-tree-item:hover {
    forced-color-adjust: none;
    background-color: Highlight;
  }

  li.watch-expression-tree-item:hover * {
    color: HighlightText;
  }

  li.watch-expression-tree-item:hover .watch-expression-delete-button {
    background-color: HighlightText;
  }
}

/*# sourceURL=${import.meta.resolve("./watchExpressionsSidebarPane.css")} */`;

// ../../front_end/panels/sources/WatchExpressionsSidebarPane.ts
var UIStrings25 = {
  /**
   * @description A context menu item in the watch expressions sidebar of the Sources panel.
   */
  addWatchExpression: "Add watch expression",
  /**
   * @description Tooltip/screen reader label of a button in the Sources panel that refreshes all watch expressions.
   */
  refreshWatchExpressions: "Refresh watch expressions",
  /**
   * @description Empty element text content in watch expressions sidebar of the Sources panel.
   */
  noWatchExpressions: "No watch expressions",
  /**
   * @description A context menu item in the watch expressions sidebar of the Sources panel.
   */
  deleteAllWatchExpressions: "Delete all watch expressions",
  /**
   * @description A context menu item in the watch expressions sidebar of the Sources panel.
   */
  addPropertyPathToWatch: "Add property path to watch",
  /**
   * @description A context menu item in the watch expressions sidebar of the Sources panel.
   */
  deleteWatchExpression: "Delete watch expression",
  /**
   * @description Value element text content in watch expressions sidebar of the Sources panel.
   */
  notAvailable: "<not available>",
  /**
   * @description A context menu item in the watch expressions sidebar of the Sources panel and Network panel request.
   */
  copyValue: "Copy value"
};
var str_25 = i18n49.i18n.registerUIStrings("panels/sources/WatchExpressionsSidebarPane.ts", UIStrings25);
var i18nString24 = i18n49.i18n.getLocalizedString.bind(void 0, str_25);
var watchExpressionsSidebarPaneInstance;
var { classMap: classMap5, ifDefined: ifDefined4 } = Directives9;
var { widget: widget8 } = UI23.Widget;
var DEFAULT_PROMPT_VIEW = (input, _output, target) => {
  const e = input.expression;
  if (!e) {
    render17(nothing16, target);
    return;
  }
  const stopPropagationIfEditing = (event) => {
    if (e.editing) {
      event.stopPropagation();
    }
  };
  const renderNameElement = () => ObjectUI4.ObjectPropertiesSection.renderPropertyName(
    e.expression,
    /* isPrivate= */
    false,
    e.expression ?? void 0
  );
  render17(
    html25`
        <devtools-prompt
            class=${classMap5({
      monospace: true,
      "watch-expression": true,
      "watch-expression-text-prompt-proxy": Boolean(e.editing)
    })}
            value=${e.expression ?? ""}
            ?editing=${Boolean(e.editing)}
            completions=${input.completionsId}
            @commit=${(event) => input.onCommit(event.detail)}
            @cancel=${() => input.onCancel()}
            @beforeautocomplete=${input.onBeforeAutoComplete}
            @mousedown=${stopPropagationIfEditing}
            @click=${stopPropagationIfEditing}
            @dblclick=${stopPropagationIfEditing}>
          <div class=${classMap5({
      "watch-expression-header": true,
      "watch-expression-object-header": !e.exceptionDetails && e.result !== void 0 && e.result.hasChildren && !e.result.object.customPreview()
    })}
               @contextmenu=${input.onContextMenu}
               @dblclick=${input.onStartEditing}>
            <div class=${classMap5({
      "watch-expression-title": true,
      "tree-element-title": true,
      dimmed: Boolean(e.exceptionDetails) && !e.result
    })}>
              <devtools-button
                .data=${{
      variant: Buttons11.Button.Variant.ICON,
      iconName: "bin",
      size: Buttons11.Button.Size.SMALL,
      jslogContext: "delete-watch-expression"
    }}
                class=watch-expression-delete-button
                title=${i18nString24(UIStrings25.deleteWatchExpression)}
                @click=${input.onDelete}></devtools-button>
              ${renderNameElement()}
              <span class=watch-expressions-separator>: </span>
              ${e.exceptionDetails || !e.result ? html25`<span
                    class="watch-expression-error value"
                    title=${ifDefined4(e.exceptionDetails?.exception?.description)}
                    >${i18nString24(UIStrings25.notAvailable)}</span>` : ObjectUI4.ObjectPropertiesSection.renderPropertyValue(
      e.result.object,
      Boolean(e.exceptionDetails),
      false,
      input.linkifier,
      false,
      void 0,
      void 0,
      /* useCustomPreview */
      true
    )}
            </div>
          </div>
          ${e.editing ? html25`
            <datalist id=${input.completionsId}>
              ${input.completions.map((c) => html25`<option>${c}</option>`)}
            </datalist>
          ` : nothing16}
        </devtools-prompt>
      `,
    target
  );
};
var WatchExpressionPromptWidget = class extends UI23.Widget.Widget {
  #expression;
  #linkifier;
  #completions = [];
  #completionsId = "";
  #view;
  onCommit;
  onCancel;
  onStartEditing;
  onDelete;
  onContextMenu;
  set expression(expression) {
    if (this.#expression !== expression) {
      this.#completions = [];
      this.#expression = expression;
    }
    this.requestUpdate();
  }
  get expression() {
    return this.#expression;
  }
  set linkifier(linkifier) {
    if (this.#linkifier === linkifier) {
      return;
    }
    this.#linkifier = linkifier;
    this.requestUpdate();
  }
  get linkifier() {
    return this.#linkifier;
  }
  set completionsId(completionsId) {
    if (this.#completionsId === completionsId) {
      return;
    }
    this.#completionsId = completionsId;
    this.requestUpdate();
  }
  get completionsId() {
    return this.#completionsId;
  }
  constructor(element, view = DEFAULT_PROMPT_VIEW) {
    super(element);
    this.#view = view;
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  wasHidden() {
    super.wasHidden();
    this.#completions = [];
  }
  #handleBeforeAutoComplete = async (event) => {
    const suggestions = await TextEditor6.JavaScript.completeInContext(event.detail.expression, event.detail.filter, event.detail.force);
    this.#completions = suggestions.map((v) => v.text);
    this.requestUpdate();
  };
  performUpdate() {
    if (!this.#expression?.editing) {
      this.#completions = [];
    }
    const viewInput = {
      expression: this.#expression,
      linkifier: this.#linkifier,
      completionsId: this.#completionsId,
      completions: this.#completions,
      onCommit: (detail) => {
        this.#completions = [];
        this.requestUpdate();
        this.onCommit?.(detail);
      },
      onCancel: () => {
        this.#completions = [];
        this.requestUpdate();
        this.onCancel?.();
      },
      onBeforeAutoComplete: (event) => {
        void this.#handleBeforeAutoComplete(event);
      },
      onStartEditing: () => this.onStartEditing?.(),
      onDelete: () => this.onDelete?.(),
      onContextMenu: (event) => this.onContextMenu?.(event)
    };
    this.#view(viewInput, void 0, this.contentElement);
  }
};
var DEFAULT_VIEW12 = (input, output, target) => {
  const onContextMenu = (watchExpression, event) => {
    const contextMenu = new UI23.ContextMenu.ContextMenu(event);
    const isEditing = input.watchExpressions.some((e) => e.editing);
    if (!isEditing) {
      contextMenu.debugSection().appendItem(
        i18nString24(UIStrings25.addWatchExpression),
        input.onAddExpression,
        { jslogContext: "add-watch-expression" }
      );
    }
    if (input.watchExpressions.length > 1) {
      contextMenu.debugSection().appendItem(
        i18nString24(UIStrings25.deleteAllWatchExpressions),
        input.onDeleteAll,
        { jslogContext: "delete-all-watch-expressions" }
      );
    }
    if (watchExpression) {
      if (!watchExpression.editing) {
        contextMenu.editSection().appendItem(
          i18nString24(UIStrings25.deleteWatchExpression),
          () => input.onDelete(watchExpression),
          { jslogContext: "delete-watch-expression" }
        );
      }
      if (!watchExpression.editing && watchExpression.result && (watchExpression.result.object.type === "number" || watchExpression.result.object.type === "string")) {
        contextMenu.clipboardSection().appendItem(
          i18nString24(UIStrings25.copyValue),
          () => input.onCopyWatchExpression(watchExpression),
          { jslogContext: "copy-watch-expression-value" }
        );
      }
      contextMenu.appendApplicableItems(watchExpression.result);
    }
    void contextMenu.show();
    event.consume();
  };
  const onExpressionKeydown = (expression, event) => {
    if (event.key === "Enter" && !expression.editing) {
      event.consume(true);
      input.onStartEditing(expression);
    } else if (event.key === "Delete" && !expression.editing) {
      event.consume(true);
      input.onDelete(expression);
    }
  };
  const renderTreeElement = (e) => {
    const completionsId = `watch-expression-completions-${input.watchExpressions.indexOf(e)}`;
    return html25`<li
          class=${classMap5({ "watch-expression-tree-item": true, "watch-expression-editing": e.editing })}
          ?open=${Boolean(e.result?.expanded)}
          @keydown=${onExpressionKeydown.bind(void 0, e)}
          @expand=${(event) => input.onExpand(e, event.detail.expanded, event.detail.recursively)}
          role=treeitem>
            <devtools-widget ${widget8(WatchExpressionPromptWidget, {
      expression: e,
      linkifier: input.linkifier,
      completionsId,
      onCommit: (detail) => input.onFinishEditing(e, detail),
      onCancel: () => input.onFinishEditing(e, null),
      onStartEditing: () => input.onStartEditing(e),
      onDelete: () => input.onDelete(e),
      onContextMenu: (event) => onContextMenu(e, event)
    })}></devtools-widget>
        ${e.editing || !e.result || e.exceptionDetails || !e.result.hasChildren || e.result.object.customPreview() ? nothing16 : ObjectUI4.ObjectPropertiesSection.renderObjectTree(e.result, input.linkifier)}
      </li>`;
  };
  render17(
    // clang-format off
    html25`
      <style>${watchExpressionsSidebarPane_css_default}</style>
      ${input.watchExpressions.length === 0 ? html25`<div class=gray-info-message tabindex=-1 >
        ${i18nString24(UIStrings25.noWatchExpressions)}
        </div>` : html25`<devtools-tree autofocus hide-overflow show-selection-on-keyboard-focus toggle-on-click .template=${html25`
        <ul role=tree class="source-code object-properties-section">
          <style>${ObjectUI4.ObjectPropertiesSection.objectValueStyles}</style>
          <style>${ObjectUI4.ObjectPropertiesSection.objectPropertiesSectionStyles}</style>
          <style>${watchExpressionsSidebarPane_css_default}</style>
          ${input.watchExpressions.map(renderTreeElement)}
        </ul>`}>
      </devtools-tree>`}`,
    // clang-format on
    target,
    {
      container: {
        classes: ["watch-expressions"],
        attributes: {
          jslog: `${VisualLogging15.section("sources.watch")}`,
          "aria-label": i18nString24(UIStrings25.addWatchExpression)
        },
        listeners: { contextmenu: onContextMenu.bind(void 0, void 0) }
      }
    }
  );
};
var WatchExpressionsSidebarPane = class _WatchExpressionsSidebarPane extends UI23.Widget.VBox {
  #watchExpressions;
  #watchExpressionsSetting;
  #linkifier;
  #view;
  #expansionTrackers = /* @__PURE__ */ new Map();
  constructor() {
    super({ useShadowDom: true });
    this.#watchExpressions = [];
    this.#watchExpressionsSetting = Common21.Settings.Settings.instance().createLocalSetting("watch-expressions", []);
    UI23.Context.Context.instance().addFlavorChangeListener(
      SDK15.RuntimeModel.ExecutionContext,
      this.#refreshExpressions,
      this
    );
    UI23.Context.Context.instance().addFlavorChangeListener(
      StackTrace9.StackTrace.DebuggableFrameFlavor,
      this.#refreshExpressions,
      this
    );
    this.#linkifier = new Components4.Linkifier.Linkifier();
    this.#view = DEFAULT_VIEW12;
    void this.#refreshExpressions();
  }
  static instance() {
    if (!watchExpressionsSidebarPaneInstance) {
      watchExpressionsSidebarPaneInstance = new _WatchExpressionsSidebarPane();
    }
    return watchExpressionsSidebarPaneInstance;
  }
  get watchExpressions() {
    return this.#watchExpressions;
  }
  toolbarItems() {
    return html25`
      <devtools-button .data=${{
      variant: Buttons11.Button.Variant.TOOLBAR,
      iconName: "plus",
      size: Buttons11.Button.Size.SMALL,
      title: i18nString24(UIStrings25.addWatchExpression),
      jslogContext: "add-watch-expression"
    }}
        @click=${(e) => this.#addButtonClicked(e)}></devtools-button>
      <devtools-button .data=${{
      variant: Buttons11.Button.Variant.TOOLBAR,
      iconName: "refresh",
      size: Buttons11.Button.Size.SMALL,
      title: i18nString24(UIStrings25.refreshWatchExpressions),
      jslogContext: "refresh-watch-expressions"
    }}
        @click=${(e) => this.#refreshButtonClicked(e)}></devtools-button>
    `;
  }
  saveExpressions() {
    const toSave = [];
    for (let i = 0; i < this.#watchExpressions.length; i++) {
      const expression = this.#watchExpressions[i].expression;
      if (expression) {
        toSave.push(expression);
      }
    }
    this.#watchExpressionsSetting.set(toSave);
  }
  async #addButtonClicked(event) {
    event?.consume(true);
    await UI23.ViewManager.ViewManager.instance().showView("sources.watch");
    const watchExpression = new WatchExpression();
    this.#watchExpressions.push(watchExpression);
    watchExpression.editing = true;
    this.requestUpdate();
  }
  #refreshButtonClicked(event) {
    event.consume(true);
    void this.#refreshExpressions();
  }
  async #refreshExpressions() {
    this.#linkifier.reset();
    this.#watchExpressions = [];
    const watchExpressionStrings = this.#watchExpressionsSetting.get();
    const oldExpansionTrackers = this.#expansionTrackers;
    this.#expansionTrackers = /* @__PURE__ */ new Map();
    const promises = [];
    for (let i = 0; i < watchExpressionStrings.length; ++i) {
      const expression = watchExpressionStrings[i];
      if (!expression) {
        continue;
      }
      const tracker = oldExpansionTrackers.get(expression);
      if (tracker) {
        this.#expansionTrackers.set(expression, tracker);
      }
      const watchExpression = new WatchExpression();
      this.#watchExpressions.push(watchExpression);
      promises.push(watchExpression.setExpression(expression, this.#getExpansionTracker(expression)));
    }
    await Promise.all(promises);
    this.requestUpdate();
  }
  async performUpdate() {
    this.#view(
      {
        watchExpressions: this.watchExpressions,
        linkifier: this.#linkifier,
        onDeleteAll: this.#onDeleteAll.bind(this),
        onAddExpression: this.#addButtonClicked.bind(this),
        onCopyWatchExpression: (watchExpression) => {
          if (watchExpression.result?.object.description) {
            Host13.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(watchExpression.result.object.description);
          }
        },
        onFinishEditing: async (watchExpression, expression) => {
          if (!watchExpression.editing) {
            return;
          }
          watchExpression.editing = false;
          this.requestUpdate();
          if (expression === "" || expression === null && !watchExpression.expression) {
            Platform16.ArrayUtilities.removeElement(this.#watchExpressions, watchExpression);
          } else if (expression) {
            if (watchExpression.expression && watchExpression.expression !== expression) {
              this.#getExpansionTracker(watchExpression.expression).clear();
              this.#getExpansionTracker(expression).clear();
            }
            await watchExpression.setExpression(expression, this.#getExpansionTracker(expression));
          }
          this.saveExpressions();
          this.requestUpdate();
        },
        onStartEditing: (watchExpression) => {
          watchExpression.editing = true;
          this.requestUpdate();
        },
        onDelete: (watchExpression) => {
          Platform16.ArrayUtilities.removeElement(this.#watchExpressions, watchExpression);
          this.saveExpressions();
          this.requestUpdate();
        },
        onExpand: (e, expanded, recursively = false) => {
          if (!e.result) {
            return;
          }
          if (expanded && recursively) {
            void e.result.expandRecursively().then(() => this.requestUpdate());
            return;
          }
          e.result.expanded = expanded;
        }
      },
      void 0,
      this.contentElement
    );
  }
  #getExpansionTracker(expression) {
    if (expression === null) {
      return new ObjectUI4.ObjectPropertiesSection.ObjectTreeExpansionTracker();
    }
    let expansionTracker = this.#expansionTrackers.get(expression);
    if (!expansionTracker) {
      expansionTracker = new ObjectUI4.ObjectPropertiesSection.ObjectTreeExpansionTracker();
      this.#expansionTrackers.set(expression, expansionTracker);
    }
    return expansionTracker;
  }
  #onDeleteAll() {
    this.#watchExpressions = [];
    this.saveExpressions();
    void this.#refreshExpressions();
  }
  async #focusAndAddExpressionToWatch(expression) {
    await UI23.ViewManager.ViewManager.instance().showView("sources.watch");
    const watchExpression = new WatchExpression();
    await watchExpression.setExpression(expression, this.#getExpansionTracker(expression));
    this.watchExpressions.push(watchExpression);
    this.saveExpressions();
    await this.#refreshExpressions();
  }
  handleAction(_context, _actionId) {
    const frame = UI23.Context.Context.instance().flavor(UISourceCodeFrame);
    if (!frame) {
      return false;
    }
    const { state } = frame.textEditor;
    const text = state.sliceDoc(state.selection.main.from, state.selection.main.to);
    void this.#focusAndAddExpressionToWatch(text);
    return true;
  }
  appendApplicableItems(_event, contextMenu, target) {
    if (target instanceof ObjectUI4.ObjectPropertiesSection.ObjectTreeNode) {
      if (!target.property.synthetic) {
        contextMenu.debugSection().appendItem(
          i18nString24(UIStrings25.addPropertyPathToWatch),
          () => this.#focusAndAddExpressionToWatch(target.path),
          { jslogContext: "add-property-path-to-watch" }
        );
      }
      return;
    }
    if (target.textEditor.state.selection.main.empty) {
      return;
    }
    contextMenu.debugSection().appendAction("sources.add-to-watch");
  }
};
var WatchExpression = class _WatchExpression {
  editing = false;
  #exceptionDetails = void 0;
  #result = void 0;
  #expression = null;
  get exceptionDetails() {
    return this.#exceptionDetails;
  }
  get result() {
    return this.#result;
  }
  get expression() {
    return this.#expression;
  }
  async setExpression(expression, expandController) {
    this.#exceptionDetails = this.#result = void 0;
    this.#expression = expression;
    const executionContext = UI23.Context.Context.instance().flavor(SDK15.RuntimeModel.ExecutionContext);
    if (!expression || !executionContext) {
      return;
    }
    const callFrame = executionContext.debuggerModel.selectedCallFrame();
    if (callFrame?.script.isJavaScript()) {
      const nameMap = await SourceMapScopes3.NamesResolver.allVariablesInCallFrame(
        callFrame,
        Bindings13.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance()
      );
      try {
        expression = await Formatter3.FormatterWorkerPool.formatterWorkerPool().javaScriptSubstitute(expression, nameMap);
      } catch {
      }
    }
    try {
      const result = await executionContext.evaluateWithSelectedFrameFallback(
        {
          expression,
          objectGroup: _WatchExpression.#watchObjectGroupId,
          includeCommandLineAPI: false,
          silent: true,
          returnByValue: false,
          generatePreview: false
        },
        /* userGesture */
        false,
        /* awaitPromise */
        false
      );
      if ("object" in result) {
        const objectTree = new ObjectUI4.ObjectPropertiesSection.ObjectTree(result.object, {
          readOnly: true,
          propertiesMode: ObjectUI4.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
          expansionTracker: expandController
        });
        await expandController.apply(objectTree);
        this.#result = objectTree;
        this.#exceptionDetails = result.exceptionDetails;
      }
    } catch {
    }
  }
  static #watchObjectGroupId = "watch-group";
};
export {
  AddSourceMapURLDialog_exports as AddSourceMapURLDialog,
  AiCodeCompletionPlugin_exports as AiCodeCompletionPlugin,
  BreakpointEditDialog_exports as BreakpointEditDialog,
  BreakpointsView_exports as BreakpointsView,
  BreakpointsViewUtils_exports as BreakpointsViewUtils,
  CSSPlugin_exports as CSSPlugin,
  CallStackSidebarPane_exports as CallStackSidebarPane,
  CategorizedBreakpointL10n_exports as CategorizedBreakpointL10n,
  CoveragePlugin_exports as CoveragePlugin,
  DebuggerPausedMessage_exports as DebuggerPausedMessage,
  DebuggerPlugin_exports as DebuggerPlugin,
  EditingLocationHistoryManager_exports as EditingLocationHistoryManager,
  EditorHistory_exports as EditorHistory,
  FilePathScoreFunction_exports as FilePathScoreFunction,
  FilteredUISourceCodeListProvider_exports as FilteredUISourceCodeListProvider,
  GoToLineQuickOpen_exports as GoToLineQuickOpen,
  NavigatorView_exports as NavigatorView,
  OpenFileQuickOpen_exports as OpenFileQuickOpen,
  OutlineQuickOpen_exports as OutlineQuickOpen,
  PersistenceActions_exports as PersistenceActions,
  Plugin_exports as Plugin,
  ResourceOriginPlugin_exports as ResourceOriginPlugin,
  ScopeChainSidebarPane_exports as ScopeChainSidebarPane,
  SearchSourcesView_exports as SearchSourcesView,
  SnippetsPlugin_exports as SnippetsPlugin,
  SourcesNavigator_exports as SourcesNavigator,
  SourcesPanel_exports as SourcesPanel,
  SourcesSearchScope_exports as SourcesSearchScope,
  SourcesView_exports as SourcesView,
  TabbedEditorContainer_exports as TabbedEditorContainer,
  ThreadsSidebarPane_exports as ThreadsSidebarPane,
  UISourceCodeFrame_exports as UISourceCodeFrame,
  WatchExpressionsSidebarPane_exports as WatchExpressionsSidebarPane
};
//# sourceMappingURL=sources.js.map
