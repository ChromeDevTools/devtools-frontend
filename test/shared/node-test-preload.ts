// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {registerHooks} from 'node:module';

const harnessUrl = new URL('./node-test-harness.js', import.meta.url).href;
const workerUrl = new URL('./node-test-worker.js', import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'node:test' && context.parentURL !== harnessUrl && context.parentURL !== workerUrl) {
      return {
        url: harnessUrl,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});
