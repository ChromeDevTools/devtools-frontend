// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import * as fc from 'fast-check';
import {describe, it} from 'mocha';

import * as Common from './common.js';

const {ColorConverter} = Common.ColorConverter;

describe('ColorConverter properties', () => {
  it('returns finite Oklab values and round-trips out-of-gamut XYZ D65 inputs', () => {
    const channel = fc.double({min: -1, max: 2, noNaN: true, noDefaultInfinity: true});

    fc.assert(
        fc.property(
            channel,
            channel,
            channel,
            (x, y, z) => {
              const oklab = ColorConverter.xyzd65ToOklab(x, y, z);
              assert.isTrue(Number.isFinite(oklab[0]));
              assert.isTrue(Number.isFinite(oklab[1]));
              assert.isTrue(Number.isFinite(oklab[2]));

              const roundTripped = ColorConverter.oklabToXyzd65(...oklab);
              assert.closeTo(roundTripped[0], x, 1e-4);
              assert.closeTo(roundTripped[1], y, 1e-4);
              assert.closeTo(roundTripped[2], z, 1e-4);
            },
            ),
    );
  });
});
