// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type * as Mocha from 'mocha';

import {stopServer} from '../../conductor/test_server.js';

import {StateProvider} from './state-provider.js';

export async function mochaGlobalTeardown(this: Mocha.Suite): Promise<void> {
  try {
    await StateProvider.instance.finalizeCssCoverage();
  } finally {
    await StateProvider.instance.closeBrowsers();
    stopServer();
  }
}
