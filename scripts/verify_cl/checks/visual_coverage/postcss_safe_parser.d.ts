// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

// postcss-safe-parser ships without type definitions.
declare module 'postcss-safe-parser' {
  import type {Root} from 'postcss';

  export default function safeParse(css: string): Root;
}
