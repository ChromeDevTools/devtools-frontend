import type * as SDK from '../../core/sdk/sdk.js';
/**
 * Wraps a DOMNode passed to the DOMNodeRevealer to indicate that the Computed
 * Styles pane should be revealed.
 */
export declare class NodeComputedStyles {
    readonly node: SDK.DOMModel.DOMNode;
    constructor(node: SDK.DOMModel.DOMNode);
}
