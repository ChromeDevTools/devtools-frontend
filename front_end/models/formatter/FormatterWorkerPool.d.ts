import * as FormatterActions from '../../entrypoints/formatter_actions/formatter_actions.js';
export { DefinitionKind, ScopeKind, type ScopeTreeNode, type ScopeVariableMapping, } from '../../entrypoints/formatter_actions/formatter_actions.js';
export declare class FormatterWorkerPool implements Disposable {
    #private;
    constructor(entrypointURL?: string);
    static instance(opts?: {
        forceNew: true;
        entrypointURL: string;
    }): FormatterWorkerPool;
    [Symbol.dispose](): void;
    static removeInstance(): void;
    format(mimeType: string, content: string, indentString: string): Promise<FormatterActions.FormatResult>;
    javaScriptSubstitute(expression: string, mapping: FormatterActions.ScopeVariableMapping[]): Promise<string>;
    javaScriptScopeTree(expression: string, sourceType?: 'module' | 'script'): Promise<FormatterActions.ScopeTreeNode | null>;
}
export declare function formatterWorkerPool(): FormatterWorkerPool;
export interface OutlineItem {
    line: number;
    column: number;
    title: string;
    subtitle?: string;
}
