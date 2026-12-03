import '../../ui/kit/kit.js';
import * as Common from '../../core/common/common.js';
import * as CodeMirror from '../../third_party/codemirror.next/codemirror.next.js';
import * as TextEditor from '../../ui/components/text_editor/text_editor.js';
import * as UI from '../../ui/legacy/legacy.js';
declare const ConsolePromptBase: Common.ObjectWrapper.EventMixin<EventTypes, typeof UI.Widget.Widget>;
export interface ViewInput {
    editorState: CodeMirror.EditorState;
    eagerEvalEnabled: boolean;
    preview: DocumentFragment | null;
    isIncomplete: boolean;
    onBelowEditorClick: () => void;
}
export interface ViewOutput {
    editor?: TextEditor.TextEditor.TextEditor;
    getBelowEditorHeight?: () => number;
}
export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
export declare class ConsolePrompt extends ConsolePromptBase {
    #private;
    private addCompletionsFromHistory;
    private initialText;
    private editor?;
    private textChangeThrottler;
    private requestPreviewBound;
    private requestPreviewCurrent;
    private readonly iconThrottler;
    private readonly eagerEvalSetting;
    protected previewRequestForTest: Promise<void> | null;
    private highlightingNode;
    private aiCodeCompletionProvider?;
    constructor(configOrElement?: TextEditor.AiCodeCompletionProvider.AiCodeCompletionConfig | HTMLElement, view?: View);
    set aiCodeCompletionConfig(config: TextEditor.AiCodeCompletionProvider.AiCodeCompletionConfig | undefined);
    set addCompletionsFromHistoryEnabled(value: boolean);
    performUpdate(): void;
    private eagerSettingChanged;
    belowEditorHeight(): number;
    private onTextChanged;
    private requestPreview;
    willHide(): void;
    history(): TextEditor.AutocompleteHistory.AutocompleteHistory;
    clearAutocomplete(): void;
    clearAiCodeCompletionCache(): void;
    moveCaretToEndOfPrompt(): void;
    clear(): void;
    /**
     * Replaces the full prompt content with the given text, places the caret
     * at the end, and scrolls the editor into view.
     */
    insertText(text: string): void;
    text(): string;
    setAddCompletionsFromHistory(value: boolean): void;
    private editorKeymap;
    private enterWillEvaluate;
    showSelfXssWarning(): void;
    private handleEnter;
    private updatePromptIcon;
    private appendCommand;
    private evaluateCommandInConsole;
    private substituteNames;
    private editorUpdate;
    focus(): void;
    private editorSetForTest;
}
export declare const enum Events {
    TEXT_CHANGED = "text-changed"
}
export interface EventTypes {
    [Events.TEXT_CHANGED]: void;
}
export {};
