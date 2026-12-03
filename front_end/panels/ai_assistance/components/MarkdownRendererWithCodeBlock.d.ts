import type * as SDK from '../../../core/sdk/sdk.js';
import type * as Marked from '../../../third_party/marked/marked.js';
import * as MarkdownView from '../../../ui/components/markdown_view/markdown_view.js';
import * as Lit from '../../../ui/lit/lit.js';
export interface MarkdownRendererWithCodeBlockOptions {
    /**
     * Retrieves the established origin locked for the active conversation.
     * Required to authorize #file-<id> links and prevent cross-origin file leakage.
     * When omitted or unauthorized, file links safely render as plain inert text.
     */
    getEstablishedOrigin?: () => SDK.SecurityOrigin.SecurityOrigin | undefined;
}
/**
 * Markdown renderer for AI assistance conversations that linkifies DevTools
 * internal resource links (`#req-` and origin-locked `#file-`).
 */
export declare class MarkdownRendererWithCodeBlock extends MarkdownView.MarkdownView.MarkdownInsightRenderer {
    #private;
    private readonly options;
    constructor(options?: MarkdownRendererWithCodeBlockOptions);
    templateForToken(token: Marked.Marked.MarkedToken): Lit.LitTemplate | null;
}
