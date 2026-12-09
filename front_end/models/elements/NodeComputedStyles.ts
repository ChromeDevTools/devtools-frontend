// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type * as SDK from '../../core/sdk/sdk.js';

/**
 * Wraps a DOMNode passed to the DOMNodeRevealer to indicate that the Computed
 * Styles pane should be revealed.
 */
export class NodeComputedStyles {
  readonly node: SDK.DOMModel.DOMNode;

  constructor(node: SDK.DOMModel.DOMNode) {
    this.node = node;
  }
}
