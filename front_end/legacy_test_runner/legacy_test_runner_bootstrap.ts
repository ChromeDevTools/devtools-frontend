// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

// Statically import DevTools and the legacy test runner together so both module
// graphs finish loading before either evaluates, and test_runner registers its
// early initialization runnable synchronously before MainImpl.#initializeTarget
// runs.
import '../entrypoints/devtools_app/devtools_app.js';
import './test_runner/test_runner.js';
