// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as fc from 'fast-check';
import sinon from 'sinon';

import * as Common from '../../front_end/core/common/common.js';
import * as Host from '../../front_end/core/host/host.js';

const DEFAULT_FAST_CHECK_CONFIG: fc.GlobalParameters = {
  seed: 42,
  numRuns: 200,
  includeErrorInReport: true,
};
fc.configureGlobal(DEFAULT_FAST_CHECK_CONFIG);

export const mochaHooks = {
  async afterEach(): Promise<void> {
    fc.configureGlobal(DEFAULT_FAST_CHECK_CONFIG);
    await sinon.clock?.runAllAsync();
    sinon.restore();
    // Don't retain host binding listeners across tests.
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.events = new Common.ObjectWrapper.ObjectWrapper();
  },
};
