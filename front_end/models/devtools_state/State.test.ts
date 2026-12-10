// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as DevToolsState from './devtools_state.js';

describe('isInStateKindGroup', () => {
  it('returns true when the kind belongs to the group', () => {
    assert.isTrue(DevToolsState.State.isInStateKindGroup(DevToolsState.State.StateKind.PREFERS_COLOR_SCHEME,
                                                         DevToolsState.State.RenderingStateKind));
  });

  it('returns false when the kind does not belong to the group', () => {
    assert.isFalse(DevToolsState.State.isInStateKindGroup(DevToolsState.State.StateKind.CACHE_DISABLED,
                                                          DevToolsState.State.RenderingStateKind));
  });
});
