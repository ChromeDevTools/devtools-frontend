import * as FormatterActions from '../../entrypoints/formatter_actions/formatter_actions.js';
export { type CSSAtRule, type CSSProperty, type CSSRule, type CSSStyleRule, DefinitionKind, ScopeKind, type ScopeTreeNode, type ScopeVariableMapping, type TextRange, } from '../../entrypoints/formatter_actions/formatter_actions.js';
export declare class FormatterWorkerPool {
    private taskQueue;
    private workerTasks;
    private entrypointURL;
    constructor(entrypointURL?: string);
    static instance(opts?: {
        forceNew: true;
        entrypointURL: string;
    }): FormatterWorkerPool;
    dispose(): void;
    static removeInstance(): void;
    private createWorker;
    private processNextTask;
    private onWorkerMessage;
    private onWorkerError;
    private runChunkedTask;
    private runTask;
    format(mimeType: string, content: string, indentString: string): Promise<FormatterActions.FormatResult>;
    javaScriptSubstitute(expression: string, mapping: FormatterActions.ScopeVariableMapping[]): Promise<string>;
    javaScriptScopeTree(expression: string, sourceType?: 'module' | 'script'): Promise<FormatterActions.ScopeTreeNode | null>;
    parseCSS(content: string, callback: (arg0: boolean, arg1: FormatterActions.CSSRule[]) => void): void;
}
export declare function formatterWorkerPool(): FormatterWorkerPool;
export interface OutlineItem {
    line: number;
    column: number;
    title: string;
    subtitle?: string;
}
