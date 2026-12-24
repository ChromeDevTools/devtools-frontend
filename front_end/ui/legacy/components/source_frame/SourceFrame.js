// Copyright 2011 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../../../core/common/common.js';
import * as Host from '../../../../core/host/host.js';
import * as i18n from '../../../../core/i18n/i18n.js';
import * as Platform from '../../../../core/platform/platform.js';
import * as Root from '../../../../core/root/root.js';
import * as SDK from '../../../../core/sdk/sdk.js';
import * as TextUtils from '../../../../core/text_utils/text_utils.js';
import * as Formatter from '../../../../models/formatter/formatter.js';
import * as CodeMirror from '../../../../third_party/codemirror.next/codemirror.next.js';
import * as Buttons from '../../../components/buttons/buttons.js';
import * as CodeHighlighter from '../../../components/code_highlighter/code_highlighter.js';
import * as Dialogs from '../../../components/dialogs/dialogs.js';
import * as TextEditor from '../../../components/text_editor/text_editor.js';
import { html, nothing, render } from '../../../lit/lit.js';
import * as SettingsUI from '../../../settings/settings.js';
import * as VisualLogging from '../../../visual_logging/visual_logging.js';
import * as UI from '../../legacy.js';
const { widget } = UI.Widget;
const UIStrings = {
    /**
     * @description Title of the source frame view tab.
     */
    source: 'Source',
    /**
     * @description Tooltip text for the pretty print button in the toolbar.
     */
    prettyPrint: 'Pretty print',
    /**
     * @description Tooltip text for the progress indicator while content is loading in the source frame.
     */
    loading: 'Loading…',
    /**
     * @description Placeholder text shown in the editor while formatting content.
     */
    formatting: 'Formatting…',
    /**
     * @description Status bar text in the source frame showing the number of active selection regions.
     * @example {2} PH1
     */
    dSelectionRegions: '{PH1} selection regions',
    /**
     * @description Status bar text in the source frame showing the current bytecode offset position. The placeholder is a hexadecimal number value, which is why it is prefixed with '0x'.
     * @example {abc} PH1
     */
    bytecodePositionXs: 'Bytecode position `0x`{PH1}',
    /**
     * @description Status bar text in the source frame showing the cursor line and column position.
     * @example {2} PH1
     * @example {2} PH2
     */
    lineSColumnS: 'Line {PH1}, column {PH2}',
    /**
     * @description Status bar text in the source frame showing the number of characters selected.
     * @example {2} PH1
     */
    dCharactersSelected: '{PH1} characters selected',
    /**
     * @description Status bar text in the source frame showing the number of lines and characters selected.
     * @example {2} PH1
     * @example {2} PH2
     */
    dLinesDCharactersSelected: '{PH1} lines, {PH2} characters selected',
    /**
     * @description Title of warning dialog shown to users when pasting code into DevTools.
     */
    doYouTrustThisCode: 'Do you trust this code?',
    /**
     * @description Warning message shown to users when pasting code into DevTools. IMPORTANT: keep double quotes around PH1 and do not use single quotes.
     * @example {allow pasting} PH1
     */
    doNotPaste: 'Don’t paste code you don’t understand or haven’t reviewed yourself into DevTools. This could allow attackers to steal your identity or take control of your computer. Type "{PH1}" below to allow pasting.',
    /**
     * @description Text the user needs to type to confirm they want to paste code into DevTools.
     */
    allowPasting: 'allow pasting',
    /**
     * @description Input box placeholder which instructs the user to type 'allow pasting' into the input box. IMPORTANT: keep double quotes around PH1 and do not use single quotes.
     * @example {allow pasting} PH1
     */
    typeAllowPasting: 'Type "{PH1}"',
    /**
     * @description Error message shown in the text editor when binary data cannot be displayed.
     */
    binaryContentError: 'Editor can’t show binary data. Use the Response tab in the Network panel to inspect this resource.',
};
const str_ = i18n.i18n.registerUIStrings('ui/legacy/components/source_frame/SourceFrame.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
export var Events;
(function (Events) {
    Events["EDITOR_UPDATE"] = "EditorUpdate";
    Events["EDITOR_SCROLL"] = "EditorScroll";
})(Events || (Events = {}));
export const LINE_NUMBER_FORMATTER = CodeMirror.Facet.define({
    combine(value) {
        if (value.length === 0) {
            return (lineNo) => lineNo.toString();
        }
        return value[0];
    },
});
const SOURCE_FRAME_TOOLBAR_DEFAULT_VIEW = (input, _output, target) => {
    // clang-format off
    render(html `
    <devtools-button
      class="toolbar-button ${input.canPrettyPrint ? '' : 'hidden'}"
      title=${i18nString(UIStrings.prettyPrint)} aria-label=${i18nString(UIStrings.prettyPrint)}
      .iconName=${'brackets'} .toggledIconName=${'brackets'}
      .toggleType=${"primary-toggle" /* Buttons.Button.ToggleType.PRIMARY */} .variant=${"icon_toggle" /* Buttons.Button.Variant.ICON_TOGGLE */}
      .toggled=${input.pretty} .disabled=${!input.prettyToggleEnabled}
      jslog=${VisualLogging.toggle().track({ click: true }).context('pretty-print')}
      @click=${input.onPrettyToggleClick}></devtools-button>
    <div class="toolbar-text">${input.sourcePositionText}</div>
    ${input.loading ? html `
      <div>
        <devtools-progress label=${i18nString(UIStrings.loading)}
                           total-work="100"
                           worked="1">
        </devtools-progress>
      </div>` : nothing}`, target);
    // clang-format on
};
class SourceFrameToolbar extends UI.Widget.Widget {
    #view;
    canPrettyPrint = false;
    pretty = false;
    prettyToggleEnabled = true;
    sourcePositionText = '';
    loading = false;
    onPrettyToggleClick = () => { };
    constructor(element, view = SOURCE_FRAME_TOOLBAR_DEFAULT_VIEW) {
        super(element);
        this.#view = view;
        this.performUpdate();
    }
    performUpdate() {
        this.#view({
            canPrettyPrint: this.canPrettyPrint,
            pretty: this.pretty,
            prettyToggleEnabled: this.prettyToggleEnabled,
            sourcePositionText: this.sourcePositionText,
            loading: this.loading,
            onPrettyToggleClick: this.onPrettyToggleClick,
        }, undefined, this.contentElement);
    }
}
export const DEFAULT_VIEW = (input, _output, target) => {
    // clang-format off
    render(html `
    <div style="display: contents" @keydown=${input.onKeyDown}>
      ${input.textEditor}
    </div>
  `, target);
    // clang-format on
};
const SourceFrameImplBase = Common.ObjectWrapper.eventMixin(UI.View.SimpleView);
export class SourceFrameImpl extends SourceFrameImplBase {
    options;
    #view;
    lazyContent;
    prettyInternal;
    rawContent;
    formattedMap;
    #canPrettyPrint = false;
    #prettyToggleEnabled = true;
    shouldAutoPrettyPrint;
    #loading = false;
    textEditorInternal;
    // The 'clean' document, before editing
    baseDoc;
    prettyBaseDoc = null;
    displayedSelection = null;
    searchConfig;
    delayedFindSearchMatches;
    currentSearchResultIndex;
    searchResults;
    searchRegex;
    loadError;
    #sourcePositionText = '';
    #toolbarWidget;
    searchableView;
    editable;
    positionToReveal;
    lineToScrollTo;
    selectionToSet;
    loadedInternal;
    positionPercentageToReveal = null;
    contentRequested;
    wasmDisassemblyInternal;
    contentSet;
    selfXssWarningDisabledSetting;
    #textEditorIndentSetting;
    #listeningToIndentSetting = false;
    // The indentation that the content was last pretty printed with.
    #prettyIndent = null;
    #updatingPrettyIndent = false;
    #horizontalScrollResetToken = 0;
    constructor(lazyContent, options = {}, element, view = DEFAULT_VIEW) {
        // @ts-expect-error
        super(...(element ? [element] : []), {
            title: i18nString(UIStrings.source),
            viewId: 'source',
        });
        this.options = options;
        this.#view = view;
        this.lazyContent = lazyContent;
        this.prettyInternal = false;
        this.rawContent = null;
        this.formattedMap = null;
        this.shouldAutoPrettyPrint = false;
        this.textEditorInternal = new TextEditor.TextEditor.TextEditor(this.placeholderEditorState(''));
        this.textEditorInternal.style.flexGrow = '1';
        this.baseDoc = this.textEditorInternal.state.doc;
        this.searchConfig = null;
        this.delayedFindSearchMatches = null;
        this.currentSearchResultIndex = -1;
        this.searchResults = [];
        this.searchRegex = null;
        this.loadError = false;
        this.searchableView = null;
        this.editable = false;
        this.positionToReveal = null;
        this.lineToScrollTo = null;
        this.selectionToSet = null;
        this.loadedInternal = false;
        this.contentRequested = false;
        this.wasmDisassemblyInternal = null;
        this.contentSet = false;
        this.selfXssWarningDisabledSetting = Common.Settings.Settings.instance().createSetting('disable-self-xss-warning', false, "Synced" /* Common.Settings.SettingStorageType.SYNCED */);
        this.#textEditorIndentSetting =
            Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor);
        this.performUpdate();
    }
    performUpdate() {
        this.#view({
            textEditor: this.textEditorInternal,
            onKeyDown: (event) => {
                if (event.defaultPrevented) {
                    event.stopPropagation();
                }
            },
        }, undefined, this.element);
        this.#updateToolbar();
    }
    #updateToolbar() {
        if (!this.#toolbarWidget) {
            return;
        }
        Object.assign(this.#toolbarWidget, {
            canPrettyPrint: this.#canPrettyPrint,
            pretty: this.prettyInternal,
            prettyToggleEnabled: this.#prettyToggleEnabled,
            sourcePositionText: this.#sourcePositionText,
            loading: this.#loading,
            onPrettyToggleClick: () => void this.setPretty(!this.prettyInternal),
        });
        this.#toolbarWidget.performUpdate();
    }
    disposeView() {
        this.#stopListeningToIndentSetting();
    }
    #stopListeningToIndentSetting() {
        if (this.#listeningToIndentSetting) {
            this.#textEditorIndentSetting.removeChangeListener(this.#textEditorIndentChanged, this);
            this.#listeningToIndentSetting = false;
        }
    }
    async #textEditorIndentChanged() {
        if (this.prettyInternal) {
            // Indentation settings changed, which are used for pretty printing as well,
            // so if the editor is currently pretty printed, just toggle the state here
            // to apply the new indentation settings.
            this.#updatingPrettyIndent = true;
            try {
                await this.setPretty(false);
                await this.setPretty(true);
            }
            finally {
                this.#updatingPrettyIndent = false;
            }
            this.#revealPositionIfNeeded();
        }
    }
    placeholderEditorState(content) {
        return CodeMirror.EditorState.create({
            doc: content,
            extensions: [
                CodeMirror.EditorState.readOnly.of(true),
                this.options.lineNumbers !== false ? CodeMirror.lineNumbers() : [],
                TextEditor.Config.theme(),
            ],
        });
    }
    editorConfiguration(doc) {
        return [
            CodeMirror.EditorView.updateListener.of(update => this.dispatchEventToListeners("EditorUpdate" /* Events.EDITOR_UPDATE */, update)),
            TextEditor.Config.baseConfiguration(doc),
            TextEditor.Config.closeBrackets.instance(),
            TextEditor.Config.autocompletion.instance(),
            TextEditor.Config.showWhitespace.instance(),
            TextEditor.Config.allowScrollPastEof.instance(),
            CodeMirror.Prec.lowest(TextEditor.Config.codeFolding.instance()),
            TextEditor.Config.autoDetectIndent.instance(),
            sourceFrameTheme,
            CodeMirror.EditorView.domEventHandlers({
                focus: () => this.onFocus(),
                blur: () => this.onBlur(),
                paste: () => this.onPaste(),
                drop: event => event.preventDefault(),
                scroll: () => this.dispatchEventToListeners("EditorScroll" /* Events.EDITOR_SCROLL */),
                contextmenu: event => this.onContextMenu(event),
            }),
            CodeMirror.lineNumbers({
                domEventHandlers: { contextmenu: (_view, block, event) => this.onLineGutterContextMenu(block.from, event) },
            }),
            CodeMirror.EditorView.updateListener.of((update) => {
                if (update.selectionSet || update.docChanged) {
                    this.updateSourcePosition();
                }
                if (update.docChanged) {
                    this.onTextChanged();
                }
            }),
            activeSearchState,
            CodeMirror.Prec.lowest(searchHighlighter),
            config.language.of([]),
            this.wasmDisassemblyInternal ? markNonBreakableLines(this.wasmDisassemblyInternal) : nonBreakableLines,
            this.options.lineWrapping ? CodeMirror.EditorView.lineWrapping : [],
            this.options.lineNumbers !== false ? CodeMirror.lineNumbers() : [],
            CodeMirror.indentationMarkers({
                colors: {
                    light: 'var(--sys-color-divider)',
                    activeLight: 'var(--sys-color-divider-prominent)',
                    dark: 'var(--sys-color-divider)',
                    activeDark: 'var(--sys-color-divider-prominent)',
                },
            }),
            sourceFrameInfobarState,
        ];
    }
    onBlur() {
    }
    onFocus() {
    }
    onPaste() {
        if (Root.Runtime.Runtime.queryParam('isChromeForTesting') ||
            Root.Runtime.Runtime.queryParam('disableSelfXssWarnings') || this.selfXssWarningDisabledSetting.get()) {
            return false;
        }
        void this.showSelfXssWarning();
        return true;
    }
    async showSelfXssWarning() {
        const allowPasting = await Dialogs.TypeToAllowDialog.TypeToAllowDialog.show({
            jslogContext: {
                dialog: 'self-xss-warning',
                input: 'allow-pasting',
            },
            header: i18nString(UIStrings.doYouTrustThisCode),
            message: i18nString(UIStrings.doNotPaste, { PH1: i18nString(UIStrings.allowPasting) }),
            typePhrase: i18nString(UIStrings.allowPasting),
            inputPlaceholder: i18nString(UIStrings.typeAllowPasting, { PH1: i18nString(UIStrings.allowPasting) }),
        });
        if (allowPasting) {
            this.selfXssWarningDisabledSetting.set(true);
            Host.userMetrics.actionTaken(Host.UserMetrics.Action.SelfXssAllowPastingInDialog);
        }
    }
    get wasmDisassembly() {
        return this.wasmDisassemblyInternal;
    }
    editorLocationToUILocation(lineNumber, columnNumber) {
        if (this.wasmDisassemblyInternal) {
            columnNumber = this.wasmDisassemblyInternal.lineNumberToBytecodeOffset(lineNumber);
            lineNumber = 0;
        }
        else if (this.prettyInternal) {
            [lineNumber, columnNumber] = this.prettyToRawLocation(lineNumber, columnNumber);
        }
        return { lineNumber, columnNumber };
    }
    uiLocationToEditorLocation(lineNumber, columnNumber = 0) {
        if (this.wasmDisassemblyInternal) {
            lineNumber = this.wasmDisassemblyInternal.bytecodeOffsetToLineNumber(columnNumber);
            columnNumber = 0;
        }
        else if (this.prettyInternal) {
            [lineNumber, columnNumber] = this.rawToPrettyLocation(lineNumber, columnNumber);
        }
        return { lineNumber, columnNumber };
    }
    setCanPrettyPrint(canPrettyPrint, autoPrettyPrint) {
        this.shouldAutoPrettyPrint = autoPrettyPrint === true &&
            Common.Settings.Settings.instance()
                .resolve(SettingsUI.SourcesSettings.autoPrettyPrintMinifiedSettingDescriptor)
                .get();
        this.#canPrettyPrint = canPrettyPrint;
        this.#updateToolbar();
    }
    setEditable(editable) {
        this.editable = editable;
        if (this.loaded && editable !== !this.textEditor.state.readOnly) {
            this.textEditor.dispatch({ effects: config.editable.reconfigure(CodeMirror.EditorState.readOnly.of(!editable)) });
        }
    }
    async setPretty(value) {
        this.prettyInternal = value;
        this.#prettyToggleEnabled = false;
        this.#updateToolbar();
        const wasLoaded = this.loaded;
        const { textEditor } = this;
        const selection = textEditor.state.selection.main;
        const startPos = textEditor.toLineColumn(selection.from), endPos = textEditor.toLineColumn(selection.to);
        let newSelection;
        if (this.prettyInternal) {
            const content = this.rawContent instanceof CodeMirror.Text ? this.rawContent.sliceString(0) : this.rawContent || '';
            this.textEditor.state = this.placeholderEditorState(i18nString(UIStrings.formatting));
            const indent = this.#textEditorIndentSetting.get();
            this.#prettyIndent = indent;
            const formatInfo = await Formatter.ScriptFormatter.formatScriptContent(this.contentType, content, indent);
            this.formattedMap = formatInfo.formattedMapping;
            await this.setContent(formatInfo.formattedContent);
            this.prettyBaseDoc = textEditor.state.doc;
            const start = this.rawToPrettyLocation(startPos.lineNumber, startPos.columnNumber);
            const end = this.rawToPrettyLocation(endPos.lineNumber, endPos.columnNumber);
            newSelection = textEditor.createSelection({ lineNumber: start[0], columnNumber: start[1] }, { lineNumber: end[0], columnNumber: end[1] });
        }
        else {
            const start = this.prettyToRawLocation(startPos.lineNumber, startPos.columnNumber);
            const end = this.prettyToRawLocation(endPos.lineNumber, endPos.columnNumber);
            this.formattedMap = null;
            await this.setContent(this.rawContent || '');
            this.baseDoc = textEditor.state.doc;
            newSelection = textEditor.createSelection({ lineNumber: start[0], columnNumber: start[1] }, { lineNumber: end[0], columnNumber: end[1] });
        }
        if (wasLoaded) {
            textEditor.revealPosition(newSelection, false);
        }
        this.#prettyToggleEnabled = true;
        this.updatePrettyPrintState();
    }
    // If this is a disassembled WASM file or a pretty-printed file,
    // wire in a line number formatter that shows binary offsets or line
    // numbers in the original source.
    getLineNumberFormatter() {
        if (this.options.lineNumbers === false) {
            return [];
        }
        let formatNumber = undefined;
        if (this.wasmDisassemblyInternal) {
            const disassembly = this.wasmDisassemblyInternal;
            const lastBytecodeOffset = disassembly.lineNumberToBytecodeOffset(disassembly.lineNumbers - 1);
            const bytecodeOffsetDigits = lastBytecodeOffset.toString(16).length + 1;
            formatNumber = (lineNumber) => {
                const bytecodeOffset = disassembly.lineNumberToBytecodeOffset(Math.min(disassembly.lineNumbers, lineNumber) - 1);
                return `0x${bytecodeOffset.toString(16).padStart(bytecodeOffsetDigits, '0')}`;
            };
        }
        else if (this.prettyInternal) {
            formatNumber = (lineNumber, state) => {
                // @codemirror/view passes a high number here to estimate the
                // maximum width to allocate for the line number gutter.
                if (lineNumber < 2 || lineNumber > state.doc.lines) {
                    return String(lineNumber);
                }
                const [currLine] = this.prettyToRawLocation(lineNumber - 1);
                const [prevLine] = this.prettyToRawLocation(lineNumber - 2);
                if (currLine !== prevLine) {
                    return String(currLine + 1);
                }
                return '-';
            };
        }
        return formatNumber ? [CodeMirror.lineNumbers({ formatNumber }), LINE_NUMBER_FORMATTER.of(formatNumber)] : [];
    }
    updateLineNumberFormatter() {
        this.textEditor.dispatch({ effects: config.lineNumbers.reconfigure(this.getLineNumberFormatter()) });
        this.textEditor.shadowRoot?.querySelector('.cm-lineNumbers')
            ?.setAttribute('jslog', `${VisualLogging.gutter('line-numbers').track({ click: true })}`);
    }
    updatePrettyPrintState() {
        this.#updateToolbar();
        this.textEditorInternal.classList.toggle('pretty-printed', this.prettyInternal);
        this.updateLineNumberFormatter();
    }
    prettyToRawLocation(line, column = 0) {
        if (!this.formattedMap) {
            return [line, column];
        }
        return this.formattedMap.formattedToOriginal(line, column);
    }
    rawToPrettyLocation(line, column) {
        if (!this.formattedMap) {
            return [line, column];
        }
        return this.formattedMap.originalToFormatted(line, column);
    }
    hasLoadError() {
        return this.loadError;
    }
    wasShown() {
        super.wasShown();
        void this.ensureContentLoaded();
        // `wasShown()` can be called again without `willHide()` in between, so only register once.
        if (!this.#listeningToIndentSetting) {
            this.#textEditorIndentSetting.addChangeListener(this.#textEditorIndentChanged, this);
            this.#listeningToIndentSetting = true;
        }
        // The indentation might have changed while the frame was hidden.
        if (this.prettyInternal && this.#prettyIndent !== this.#textEditorIndentSetting.get()) {
            void this.#textEditorIndentChanged();
        }
        this.wasShownOrLoaded();
    }
    willHide() {
        super.willHide();
        this.#stopListeningToIndentSetting();
        this.clearPositionToReveal();
    }
    async toolbarItems() {
        return html `<devtools-widget style="display: contents" ${widget(element => {
            this.#toolbarWidget = new SourceFrameToolbar(element);
            this.#updateToolbar();
            return this.#toolbarWidget;
        })}></devtools-widget>`;
    }
    get loaded() {
        return this.loadedInternal;
    }
    get textEditor() {
        return this.textEditorInternal;
    }
    get pretty() {
        return this.prettyInternal;
    }
    get contentType() {
        return this.loadError ? '' : this.getContentType();
    }
    getContentType() {
        return '';
    }
    async ensureContentLoaded() {
        if (!this.contentRequested) {
            this.contentRequested = true;
            await this.setContentDataOrError(this.lazyContent());
            this.contentSet = true;
        }
    }
    async setContentDataOrError(contentDataPromise) {
        this.#loading = true;
        this.#updateToolbar();
        const contentData = await contentDataPromise;
        let error;
        let content;
        let isMinified = false;
        if (TextUtils.ContentData.ContentData.isError(contentData)) {
            error = contentData.error;
            content = contentData.error;
        }
        else if (contentData instanceof TextUtils.WasmDisassembly.WasmDisassembly) {
            content = CodeMirror.Text.of(contentData.lines);
            this.wasmDisassemblyInternal = contentData;
        }
        else if (contentData.isTextContent) {
            content = contentData.text;
            isMinified = TextUtils.TextUtils.isMinified(contentData.text);
            this.wasmDisassemblyInternal = null;
        }
        else if (contentData.mimeType === 'application/wasm') {
            // The network panel produces ContentData with raw WASM inside. We have to manually disassemble that
            // as V8 might not know about it.
            this.wasmDisassemblyInternal = await SDK.Script.disassembleWasm(contentData.base64);
            content = CodeMirror.Text.of(this.wasmDisassemblyInternal.lines);
        }
        else {
            error = i18nString(UIStrings.binaryContentError);
            content = null;
            this.wasmDisassemblyInternal = null;
        }
        this.#loading = false;
        this.#updateToolbar();
        if (this.rawContent === content && error === undefined) {
            return;
        }
        this.rawContent = content;
        this.formattedMap = null;
        this.#prettyToggleEnabled = true;
        if (error) {
            this.loadError = true;
            this.textEditor.state = this.placeholderEditorState(error);
            this.#prettyToggleEnabled = false;
            this.#updateToolbar();
        }
        else if (this.shouldAutoPrettyPrint && isMinified) {
            await this.setPretty(true);
        }
        else {
            this.#updateToolbar();
            await this.setContent(this.rawContent || '');
        }
    }
    getPositionPercentage() {
        const { textEditor } = this;
        if (!textEditor) {
            return 0;
        }
        const docLength = textEditor.state.doc.length;
        if (docLength === 0) {
            return 0;
        }
        const pos = textEditor.state.selection.main.head;
        return pos / docLength;
    }
    setPositionPercentage(percentage) {
        this.positionPercentageToReveal = percentage;
        this.#setPercentagePositionIfNeeded();
    }
    #setPercentagePositionIfNeeded() {
        if (this.positionPercentageToReveal !== null && this.loadedInternal) {
            const docLength = this.textEditor.state.doc.length;
            if (docLength > 0) {
                const pos = Math.floor(docLength * this.positionPercentageToReveal);
                this.revealPosition(pos);
            }
            this.positionPercentageToReveal = null;
        }
    }
    revealPosition(position, shouldHighlight) {
        this.lineToScrollTo = null;
        this.selectionToSet = null;
        if (typeof position === 'number') {
            let line = 0, column = 0;
            const { doc } = this.textEditor.state;
            if (position > doc.length) {
                line = doc.lines - 1;
            }
            else if (position >= 0) {
                const lineObj = doc.lineAt(position);
                line = lineObj.number - 1;
                column = position - lineObj.from;
            }
            this.positionToReveal = { to: { lineNumber: line, columnNumber: column }, shouldHighlight };
        }
        else if ('lineNumber' in position) {
            const { lineNumber, columnNumber } = position;
            this.positionToReveal = { to: { lineNumber, columnNumber: columnNumber ?? 0 }, shouldHighlight };
        }
        else {
            this.positionToReveal = { ...position, shouldHighlight };
        }
        this.#revealPositionIfNeeded();
    }
    #revealPositionIfNeeded() {
        if (!this.positionToReveal) {
            return;
        }
        if (!this.loaded || this.isHidden() || this.#updatingPrettyIndent) {
            return;
        }
        const { from, to, shouldHighlight } = this.positionToReveal;
        const toLocation = this.uiLocationToEditorLocation(to.lineNumber, to.columnNumber);
        const fromLocation = from ? this.uiLocationToEditorLocation(from.lineNumber, from.columnNumber) : undefined;
        const { textEditor } = this;
        textEditor.revealPosition(textEditor.createSelection(toLocation, fromLocation), shouldHighlight);
        this.positionToReveal = null;
    }
    clearPositionToReveal() {
        this.positionToReveal = null;
    }
    scrollToLine(line) {
        this.clearPositionToReveal();
        this.lineToScrollTo = line;
        this.#scrollToLineIfNeeded();
    }
    #scrollToLineIfNeeded() {
        if (this.lineToScrollTo !== null) {
            if (this.loaded && this.isShowing()) {
                const { textEditor } = this;
                const position = textEditor.toOffset({ lineNumber: this.lineToScrollTo, columnNumber: 0 });
                textEditor.dispatch({ effects: CodeMirror.EditorView.scrollIntoView(position, { y: 'start', yMargin: 0 }) });
                this.lineToScrollTo = null;
            }
        }
    }
    setSelection(textRange) {
        this.selectionToSet = textRange;
        this.#setSelectionIfNeeded();
    }
    #setSelectionIfNeeded() {
        const sel = this.selectionToSet;
        if (sel && this.loaded && this.isShowing()) {
            const { textEditor } = this;
            textEditor.dispatch({
                selection: textEditor.createSelection({ lineNumber: sel.startLine, columnNumber: sel.startColumn }, { lineNumber: sel.endLine, columnNumber: sel.endColumn }),
            });
            this.selectionToSet = null;
        }
    }
    wasShownOrLoaded() {
        this.#setPercentagePositionIfNeeded();
        this.#revealPositionIfNeeded();
        this.#setSelectionIfNeeded();
        this.#scrollToLineIfNeeded();
        this.textEditor.shadowRoot?.querySelector('.cm-lineNumbers')
            ?.setAttribute('jslog', `${VisualLogging.gutter('line-numbers').track({ click: true })}`);
        this.textEditor.shadowRoot?.querySelector('.cm-foldGutter')
            ?.setAttribute('jslog', `${VisualLogging.gutter('fold')}`);
        this.textEditor.setAttribute('jslog', `${VisualLogging.textField().track({ change: true })}`);
    }
    onTextChanged() {
        const wasPretty = this.pretty;
        this.prettyInternal = Boolean(this.prettyBaseDoc && this.textEditor.state.doc.eq(this.prettyBaseDoc));
        if (this.prettyInternal !== wasPretty) {
            this.updatePrettyPrintState();
        }
        this.#prettyToggleEnabled = this.isClean();
        this.#updateToolbar();
        if (this.searchConfig && this.searchableView) {
            this.performSearch(this.searchConfig, false, false);
        }
    }
    isClean() {
        return this.textEditor.state.doc.eq(this.baseDoc) ||
            (this.prettyBaseDoc !== null && this.textEditor.state.doc.eq(this.prettyBaseDoc));
    }
    contentCommitted() {
        this.baseDoc = this.textEditorInternal.state.doc;
        this.prettyBaseDoc = null;
        this.rawContent = this.textEditor.state.doc.toString();
        this.formattedMap = null;
        if (this.prettyInternal) {
            this.prettyInternal = false;
            this.updatePrettyPrintState();
        }
        this.#prettyToggleEnabled = true;
        this.#updateToolbar();
    }
    async getLanguageSupport(content) {
        // This is a pretty horrible work-around for webpack-based Vue2 setups. See
        // https://crbug.com/1416562 for the full story behind this.
        let { contentType } = this;
        if (contentType === 'text/x.vue') {
            content = typeof content === 'string' ? content : content.sliceString(0);
            if (!content.trimStart().startsWith('<')) {
                contentType = 'text/javascript';
            }
        }
        const languageDesc = await CodeHighlighter.CodeHighlighter.languageFromMIME(contentType);
        if (!languageDesc) {
            return [];
        }
        return [
            languageDesc,
            CodeMirror.javascript.javascriptLanguage.data.of({ autocomplete: CodeMirror.completeAnyWord }),
        ];
    }
    async updateLanguageMode(content) {
        const langExtension = await this.getLanguageSupport(content);
        this.textEditor.dispatch({ effects: config.language.reconfigure(langExtension) });
    }
    async setContent(content) {
        const { textEditor } = this;
        const wasLoaded = this.loadedInternal;
        const scrollTop = textEditor.editor.scrollDOM.scrollTop;
        this.loadedInternal = true;
        const languageSupport = await this.getLanguageSupport(content);
        const editorState = CodeMirror.EditorState.create({
            doc: content,
            extensions: [
                this.editorConfiguration(content),
                languageSupport,
                config.lineNumbers.of(this.getLineNumberFormatter()),
                config.editable.of(this.editable ? [] : CodeMirror.EditorState.readOnly.of(true)),
            ],
        });
        this.baseDoc = editorState.doc;
        textEditor.state = editorState;
        if (wasLoaded) {
            textEditor.editor.scrollDOM.scrollTop = scrollTop;
        }
        this.wasShownOrLoaded();
        if (this.delayedFindSearchMatches) {
            this.delayedFindSearchMatches();
            this.delayedFindSearchMatches = null;
        }
    }
    setSearchableView(view) {
        this.searchableView = view;
    }
    doFindSearchMatches(searchConfig, shouldJump, jumpBackwards) {
        this.currentSearchResultIndex = -1;
        this.searchRegex = searchConfig.toSearchRegex(true);
        this.searchResults = this.collectRegexMatches(this.searchRegex);
        if (this.searchableView) {
            this.searchableView.updateSearchMatchesCount(this.searchResults.length);
        }
        const editor = this.textEditor;
        if (!this.searchResults.length) {
            if (editor.state.field(activeSearchState)) {
                editor.dispatch({ effects: setActiveSearch.of(null) });
            }
        }
        else if (shouldJump && jumpBackwards) {
            this.jumpToPreviousSearchResult();
        }
        else if (shouldJump) {
            this.jumpToNextSearchResult();
        }
        else {
            editor.dispatch({ effects: setActiveSearch.of(new ActiveSearch(this.searchRegex, null)) });
        }
    }
    performSearch(searchConfig, shouldJump, jumpBackwards) {
        if (this.searchableView) {
            this.searchableView.updateSearchMatchesCount(0);
        }
        this.resetSearch();
        this.searchConfig = searchConfig;
        if (this.loaded) {
            this.doFindSearchMatches(searchConfig, shouldJump, Boolean(jumpBackwards));
        }
        else {
            this.delayedFindSearchMatches =
                this.doFindSearchMatches.bind(this, searchConfig, shouldJump, Boolean(jumpBackwards));
        }
        void this.ensureContentLoaded();
    }
    resetCurrentSearchResultIndex() {
        if (!this.searchResults.length) {
            return;
        }
        this.currentSearchResultIndex = -1;
        if (this.searchableView) {
            this.searchableView.updateCurrentMatchIndex(this.currentSearchResultIndex);
        }
        const editor = this.textEditor;
        const currentActiveSearch = editor.state.field(activeSearchState);
        if (currentActiveSearch?.currentRange) {
            editor.dispatch({ effects: setActiveSearch.of(new ActiveSearch(currentActiveSearch.regexp, null)) });
        }
    }
    resetSearch() {
        this.searchConfig = null;
        this.delayedFindSearchMatches = null;
        this.currentSearchResultIndex = -1;
        this.searchResults = [];
        this.searchRegex = null;
    }
    onSearchCanceled() {
        const range = this.currentSearchResultIndex !== -1 ? this.searchResults[this.currentSearchResultIndex] : null;
        this.resetSearch();
        if (!this.loaded) {
            return;
        }
        const editor = this.textEditor;
        const selectionRange = range ? CodeMirror.EditorSelection.range(range.from, range.to) : null;
        editor.dispatch({
            effects: selectionRange ? [setActiveSearch.of(null), CodeMirror.EditorView.scrollIntoView(selectionRange)] :
                setActiveSearch.of(null),
            selection: selectionRange ?? undefined,
            scrollIntoView: !selectionRange,
            userEvent: 'select.search.cancel',
        });
        if (selectionRange) {
            this.#maybeResetHorizontalScrollForRange(selectionRange);
        }
    }
    jumpToLastSearchResult() {
        this.jumpToSearchResult(this.searchResults.length - 1);
    }
    searchResultIndexForCurrentSelection() {
        return Platform.ArrayUtilities.lowerBound(this.searchResults, this.textEditor.state.selection.main, (a, b) => a.to - b.to);
    }
    jumpToNextSearchResult() {
        const currentIndex = this.searchResultIndexForCurrentSelection();
        const nextIndex = this.currentSearchResultIndex === -1 ? currentIndex : currentIndex + 1;
        this.jumpToSearchResult(nextIndex);
    }
    jumpToPreviousSearchResult() {
        const currentIndex = this.searchResultIndexForCurrentSelection();
        this.jumpToSearchResult(currentIndex - 1);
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
    jumpToSearchResult(index) {
        if (!this.loaded || !this.searchResults.length || !this.searchRegex) {
            return;
        }
        this.currentSearchResultIndex = (index + this.searchResults.length) % this.searchResults.length;
        if (this.searchableView) {
            this.searchableView.updateCurrentMatchIndex(this.currentSearchResultIndex);
        }
        const editor = this.textEditor;
        const range = this.searchResults[this.currentSearchResultIndex];
        const selectionRange = CodeMirror.EditorSelection.range(range.from, range.to);
        editor.dispatch({
            effects: [
                setActiveSearch.of(new ActiveSearch(this.searchRegex, range)),
                CodeMirror.EditorView.scrollIntoView(selectionRange),
            ],
            selection: selectionRange,
            userEvent: 'select.search',
        });
        this.#maybeResetHorizontalScrollForRange(selectionRange);
    }
    #maybeResetHorizontalScrollForRange(range, remainingRetries = 3, token = ++this.#horizontalScrollResetToken) {
        this.textEditor.editor.requestMeasure({
            key: this,
            read(view) {
                const { scrollDOM } = view;
                if (scrollDOM.scrollLeft <= 0 || range.to > view.state.doc.length) {
                    return 'noop';
                }
                const { from, to } = view.state.selection.main;
                if (from !== range.from || to !== range.to) {
                    return 'noop';
                }
                const fromCoords = view.coordsAtPos(range.from, 1);
                const toCoords = view.coordsAtPos(range.to, -1);
                if (!fromCoords || !toCoords) {
                    return 'retry';
                }
                const matchRightAtZero = Math.max(fromCoords.right, toCoords.right) + scrollDOM.scrollLeft * view.scaleX;
                const scrollerRect = scrollDOM.getBoundingClientRect();
                return matchRightAtZero <= scrollerRect.left + scrollDOM.clientWidth * view.scaleX ? 'reset' : 'noop';
            },
            write: (action, view) => {
                if (token !== this.#horizontalScrollResetToken) {
                    return;
                }
                if (action === 'reset') {
                    view.scrollDOM.scrollLeft = 0;
                }
                else if (action === 'retry' && remainingRetries > 0 && view.dom.isConnected) {
                    // Defer re-scheduling until after CodeMirror's current measure() pass finishes
                    // processing scrollIntoView (which only runs once measureRequests is empty).
                    queueMicrotask(() => {
                        if (token === this.#horizontalScrollResetToken && view.dom.isConnected) {
                            this.#maybeResetHorizontalScrollForRange(range, remainingRetries - 1, token);
                        }
                    });
                }
            },
        });
    }
    replaceSelectionWith(_searchConfig, replacement) {
        const range = this.searchResults[this.currentSearchResultIndex];
        if (!range) {
            return;
        }
        const insert = this.searchRegex?.fromQuery ? range.insertPlaceholders(replacement) : replacement;
        const editor = this.textEditor;
        const changes = editor.state.changes({ from: range.from, to: range.to, insert });
        editor.dispatch({ changes, selection: { anchor: changes.mapPos(editor.state.selection.main.to, 1) }, userEvent: 'input.replace' });
    }
    replaceAllWith(searchConfig, replacement) {
        this.resetCurrentSearchResultIndex();
        const regex = searchConfig.toSearchRegex(true);
        const ranges = this.collectRegexMatches(regex);
        if (!ranges.length) {
            return;
        }
        const isRegExp = regex.fromQuery;
        const changes = ranges.map(match => ({ from: match.from, to: match.to, insert: isRegExp ? match.insertPlaceholders(replacement) : replacement }));
        this.textEditor.dispatch({ changes, scrollIntoView: true, userEvent: 'input.replace.all' });
    }
    collectRegexMatches({ regex }) {
        const ranges = [];
        let pos = 0;
        for (const line of this.textEditor.state.doc.iterLines()) {
            regex.lastIndex = 0;
            for (;;) {
                const match = regex.exec(line);
                if (!match) {
                    break;
                }
                if (match[0].length) {
                    const from = pos + match.index;
                    ranges.push(new SearchMatch(from, from + match[0].length, match));
                }
                else {
                    regex.lastIndex = match.index + 1;
                }
            }
            pos += line.length + 1;
        }
        return ranges;
    }
    canEditSource() {
        return this.editable;
    }
    updateSourcePosition() {
        const { textEditor } = this, { state } = textEditor, { selection } = state;
        if (this.displayedSelection?.eq(selection)) {
            return;
        }
        this.displayedSelection = selection;
        if (selection.ranges.length > 1) {
            this.#sourcePositionText = i18nString(UIStrings.dSelectionRegions, { PH1: selection.ranges.length });
            this.#updateToolbar();
            return;
        }
        const { main } = state.selection;
        if (main.empty) {
            const { lineNumber, columnNumber } = textEditor.toLineColumn(main.head);
            const location = this.prettyToRawLocation(lineNumber, columnNumber);
            if (this.wasmDisassemblyInternal) {
                const disassembly = this.wasmDisassemblyInternal;
                const lastBytecodeOffset = disassembly.lineNumberToBytecodeOffset(disassembly.lineNumbers - 1);
                const bytecodeOffsetDigits = lastBytecodeOffset.toString(16).length;
                const bytecodeOffset = disassembly.lineNumberToBytecodeOffset(location[0]);
                this.#sourcePositionText = i18nString(UIStrings.bytecodePositionXs, { PH1: bytecodeOffset.toString(16).padStart(bytecodeOffsetDigits, '0') });
            }
            else {
                this.#sourcePositionText = i18nString(UIStrings.lineSColumnS, { PH1: location[0] + 1, PH2: location[1] + 1 });
            }
        }
        else {
            const startLine = state.doc.lineAt(main.from), endLine = state.doc.lineAt(main.to);
            if (startLine.number === endLine.number) {
                this.#sourcePositionText = i18nString(UIStrings.dCharactersSelected, { PH1: main.to - main.from });
            }
            else {
                this.#sourcePositionText = i18nString(UIStrings.dLinesDCharactersSelected, { PH1: endLine.number - startLine.number + 1, PH2: main.to - main.from });
            }
        }
        this.#updateToolbar();
    }
    onContextMenu(event) {
        event.consume(true); // Consume event now to prevent document from handling the async menu
        const contextMenu = new UI.ContextMenu.ContextMenu(event);
        const { state } = this.textEditor;
        const pos = state.selection.main.from, line = state.doc.lineAt(pos);
        this.populateTextAreaContextMenu(contextMenu, line.number - 1, pos - line.from);
        contextMenu.appendApplicableItems(this);
        void contextMenu.show();
        return true;
    }
    populateTextAreaContextMenu(_menu, _lineNumber, _columnNumber) {
    }
    onLineGutterContextMenu(position, event) {
        event.consume(true); // Consume event now to prevent document from handling the async menu
        const contextMenu = new UI.ContextMenu.ContextMenu(event);
        const lineNumber = this.textEditor.state.doc.lineAt(position).number - 1;
        this.populateLineGutterContextMenu(contextMenu, lineNumber);
        contextMenu.appendApplicableItems(this);
        void contextMenu.show();
        return true;
    }
    populateLineGutterContextMenu(_menu, _lineNumber) {
    }
    focus() {
        this.textEditor.focus();
    }
}
class SearchMatch {
    from;
    to;
    match;
    constructor(from, to, match) {
        this.from = from;
        this.to = to;
        this.match = match;
    }
    insertPlaceholders(replacement) {
        return replacement.replace(/\$(\$|&|\d+|<[^>]+>)/g, (_, selector) => {
            if (selector === '$') {
                return '$';
            }
            if (selector === '&') {
                return this.match[0];
            }
            if (selector[0] === '<') {
                return (this.match.groups?.[selector.slice(1, selector.length - 1)]) || '';
            }
            return this.match[Number.parseInt(selector, 10)] || '';
        });
    }
}
const config = {
    editable: new CodeMirror.Compartment(),
    language: new CodeMirror.Compartment(),
    lineNumbers: new CodeMirror.Compartment(),
};
class ActiveSearch {
    regexp;
    currentRange;
    constructor(regexp, currentRange) {
        this.regexp = regexp;
        this.currentRange = currentRange;
    }
    map(change) {
        return change.empty || !this.currentRange ?
            this :
            new ActiveSearch(this.regexp, { from: change.mapPos(this.currentRange.from), to: change.mapPos(this.currentRange.to) });
    }
    static eq(a, b) {
        return Boolean(a === b ||
            a && b && a.currentRange?.from === b.currentRange?.from && a.currentRange?.to === b.currentRange?.to &&
                a.regexp.regex.source === b.regexp.regex.source && a.regexp.regex.flags === b.regexp.regex.flags);
    }
}
const setActiveSearch = CodeMirror.StateEffect.define({ map: (value, mapping) => value?.map(mapping) });
const activeSearchState = CodeMirror.StateField.define({
    create() {
        return null;
    },
    update(state, tr) {
        return tr.effects.reduce((state, effect) => effect.is(setActiveSearch) ? effect.value : state, state?.map(tr.changes) ?? null);
    },
});
const searchMatchDeco = CodeMirror.Decoration.mark({ class: 'cm-searchMatch' });
const currentSearchMatchDeco = CodeMirror.Decoration.mark({ class: 'cm-searchMatch cm-searchMatch-selected' });
const searchHighlighter = CodeMirror.ViewPlugin.fromClass(class {
    decorations;
    constructor(view) {
        this.decorations = this.computeDecorations(view);
    }
    update(update) {
        const active = update.state.field(activeSearchState);
        if (!ActiveSearch.eq(active, update.startState.field(activeSearchState)) ||
            (active && (update.viewportChanged || update.docChanged))) {
            this.decorations = this.computeDecorations(update.view);
        }
    }
    computeDecorations(view) {
        const active = view.state.field(activeSearchState);
        if (!active) {
            return CodeMirror.Decoration.none;
        }
        const builder = new CodeMirror.RangeSetBuilder();
        const { doc } = view.state;
        for (const { from, to } of view.visibleRanges) {
            let pos = from;
            for (const part of doc.iterRange(from, to)) {
                if (part !== '\n') {
                    active.regexp.regex.lastIndex = 0;
                    for (;;) {
                        const match = active.regexp.regex.exec(part);
                        if (!match) {
                            break;
                        }
                        if (match[0].length) {
                            const start = pos + match.index, end = start + match[0].length;
                            const current = active.currentRange?.from === start && active.currentRange.to === end;
                            builder.add(start, end, current ? currentSearchMatchDeco : searchMatchDeco);
                        }
                        else {
                            active.regexp.regex.lastIndex = match.index + 1;
                        }
                    }
                }
                pos += part.length;
            }
        }
        return builder.finish();
    }
}, { decorations: value => value.decorations });
const nonBreakableLineMark = new (class extends CodeMirror.GutterMarker {
    elementClass = 'cm-nonBreakableLine';
})();
/** Effect to add lines (by position) to the set of non-breakable lines. **/
export const addNonBreakableLines = CodeMirror.StateEffect.define();
const nonBreakableLines = CodeMirror.StateField.define({
    create() {
        return CodeMirror.RangeSet.empty;
    },
    update(deco, tr) {
        return tr.effects.reduce((deco, effect) => {
            return !effect.is(addNonBreakableLines) ?
                deco :
                deco.update({ add: effect.value.map(pos => nonBreakableLineMark.range(pos)) });
        }, deco.map(tr.changes));
    },
    provide: field => CodeMirror.lineNumberMarkers.from(field),
});
export function isBreakableLine(state, line) {
    const nonBreakable = state.field(nonBreakableLines);
    if (!nonBreakable.size) {
        return true;
    }
    let found = false;
    nonBreakable.between(line.from, line.from, () => {
        found = true;
    });
    return !found;
}
function markNonBreakableLines(disassembly) {
    // Mark non-breakable lines in the Wasm disassembly after setting
    // up the content for the text editor (which creates the gutter).
    return nonBreakableLines.init(state => {
        const marks = [];
        for (const lineNumber of disassembly.nonBreakableLineNumbers()) {
            if (lineNumber < state.doc.lines) {
                marks.push(nonBreakableLineMark.range(state.doc.line(lineNumber + 1).from));
            }
        }
        return CodeMirror.RangeSet.of(marks);
    });
}
const sourceFrameTheme = CodeMirror.EditorView.theme({
    '&.cm-editor': { height: '100%' },
    '.cm-scroller': { overflow: 'auto' },
    '.cm-lineNumbers .cm-gutterElement.cm-nonBreakableLine': { color: 'var(--sys-color-state-disabled) !important' },
    '.cm-searchMatch': {
        border: '1px solid var(--sys-color-outline)',
        borderRadius: '3px',
        margin: '0 -1px',
        '&.cm-searchMatch-selected': {
            borderRadius: '1px',
            backgroundColor: 'var(--sys-color-yellow-container)',
            borderColor: 'var(--sys-color-yellow-outline)',
            '&, & *': {
                color: 'var(--sys-color-on-surface) !important',
            },
        },
    },
    ':host-context(.pretty-printed) & .cm-lineNumbers .cm-gutterElement': {
        color: 'var(--sys-color-primary)',
    },
});
/** Infobar panel state, used to show additional panels below the editor. **/
export const addSourceFrameInfobar = CodeMirror.StateEffect.define();
export const removeSourceFrameInfobar = CodeMirror.StateEffect.define();
const sourceFrameInfobarState = CodeMirror.StateField.define({
    create() {
        return [];
    },
    update(current, tr) {
        for (const effect of tr.effects) {
            if (effect.is(addSourceFrameInfobar)) {
                current = current.concat(effect.value);
            }
            else if (effect.is(removeSourceFrameInfobar)) {
                current = current.filter(b => b.element !== effect.value.element);
            }
        }
        return current;
    },
    provide: (field) => CodeMirror.showPanel.computeN([field], (state) => state.field(field)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .map((bar) => () => ({ dom: bar.element }))),
});
//# sourceMappingURL=SourceFrame.js.map