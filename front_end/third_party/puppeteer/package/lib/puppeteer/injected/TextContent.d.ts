/**
 * @license
 * Copyright 2022 Google Inc.
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Determines whether a given node is suitable for text matching.
 *
 * @internal
 */
export declare const isSuitableNodeForTextMatching: (node: Node) => boolean;
/**
 * @internal
 */
export interface TextContent {
    full: string;
    immediate: string[];
    normalized?: string;
}
/**
 * Collapses each run of ASCII whitespace into a single space. Any other
 * whitespace, such as a non-breaking space, is kept as is.
 *
 * @internal
 */
export declare const normalizeWhitespace: (text: string) => string;
/**
 * Builds the text content of a node using some custom logic.
 *
 * @remarks
 * The primary reason this function exists is due to {@link ShadowRoot}s not having
 * text content.
 *
 * @internal
 */
export declare const createTextContent: (root: Node) => TextContent;
/**
 * Builds the full text content of a node with collapsed whitespace.
 *
 * @remarks
 * The result is stored on the cached {@link TextContent}, so it is computed at
 * most once per node until the text of the node changes.
 *
 * @internal
 */
export declare const createNormalizedTextContent: (root: Node) => string;
//# sourceMappingURL=TextContent.d.ts.map