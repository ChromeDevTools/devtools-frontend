import * as Workspace from '../../models/workspace/workspace.js';
import * as CodeMirror from '../../third_party/codemirror.next/codemirror.next.js';
import type * as TextEditor from '../../ui/components/text_editor/text_editor.js';
import type * as SourceFrame from '../../ui/legacy/components/source_frame/source_frame.js';
import { type LitTemplate } from '../../ui/lit/lit.js';
import { Plugin } from './Plugin.js';
export declare class CoveragePlugin extends Plugin {
    #private;
    constructor(uiSourceCode: Workspace.UISourceCode.UISourceCode, transformer: SourceFrame.SourceFrame.Transformer);
    dispose(): void;
    static accepts(uiSourceCode: Workspace.UISourceCode.UISourceCode): boolean;
    rightToolbarItems(): LitTemplate[];
    editorExtension(): CodeMirror.Extension;
    editorInitialized(editor: TextEditor.TextEditor.TextEditor): void;
    decorationChanged(type: Workspace.UISourceCode.DecoratorType, editor: TextEditor.TextEditor.TextEditor): void;
}
