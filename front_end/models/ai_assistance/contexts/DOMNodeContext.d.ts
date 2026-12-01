import * as SDK from '../../../core/sdk/sdk.js';
import { type ContextDetail, ConversationContext, type ConversationSuggestions } from '../agents/AiAgent.js';
export declare class DOMNodeContext extends ConversationContext<SDK.DOMModel.DOMNode> {
    #private;
    readonly jslogContext: 'ai-context-dom-node';
    constructor(node: SDK.DOMModel.DOMNode);
    /**
     * Returns the security origin of the node's owner document.
     *
     * If the node is detached from a document, returns a unique opaque origin to
     * prevent unauthorized cross-origin access in AI conversations.
     *
     * @returns The security origin of the owner document, or a unique opaque origin.
     */
    getOrigin(): SDK.SecurityOrigin.SecurityOrigin;
    getItem(): SDK.DOMModel.DOMNode;
    getTitle(): string;
    getSuggestions(): Promise<ConversationSuggestions | undefined>;
    /**
     * Formats the inspected element context for the model prompt.
     *
     * Prepends the `$0` / `executeJavaScript` traversal directive here rather than
     * in `describe()` so internal tool names and model-only instructions stay out
     * of user-facing context details.
     */
    getPromptDetails(): Promise<string | null>;
    getUserFacingDetails(): Promise<[ContextDetail, ...ContextDetail[]] | null>;
    /**
     * Builds a neutral summary of the node and its immediate DOM neighbors.
     *
     * Keeps output free of internal tool names (such as `executeJavaScript`) and
     * `$0` prompt directives because this summary renders directly in user-facing
     * UI. Labels `DOMNode#simpleSelector()` values as non-unique because they are
     * local tag/id/class shorthands with no ancestor path, not unique CSS selectors.
     */
    describe(): Promise<string>;
}
