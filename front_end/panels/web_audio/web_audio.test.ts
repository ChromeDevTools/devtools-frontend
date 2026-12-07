// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {describe, it} from 'mocha';

import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';

describe('WebAudio', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('module can be imported', async () => {
    await import('./web_audio.js');
  });
});
