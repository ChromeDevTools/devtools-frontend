/**
 * @license
 * Copyright 2022 Google Inc.
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Queries the given node for all nodes matching the given text selector.
 *
 * @internal
 */
export declare const textQuerySelectorAll: (root: Node, selector: string) => Generator<Element>;
/**
 * Queries the given node for all nodes matching the given text selector.
 * Runs of ASCII whitespace in the text of the nodes and in the selector are
 * collapsed into a single space before matching.
 *
 * @internal
 */
export declare const normalizedTextQuerySelectorAll: (root: Node, selector: string) => Generator<Element>;
//# sourceMappingURL=TextQuerySelector.d.ts.map