// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import * as fc from 'fast-check';
import {describe, it} from 'mocha';

import * as Common from './common.js';

const {ColorConverter} = Common.ColorConverter;

type Triple = [number, number, number];
type TripleConverter = (c0: number, c1: number, c2: number) => Triple;

function finiteDouble(min: number, max: number): fc.Arbitrary<number> {
  return fc.double({min, max, noNaN: true});
}

const EXTENDED_COORDINATE = finiteDouble(-0.5, 1.5);

function assertRoundTrip(
    c0Arb: fc.Arbitrary<number>,
    c1Arb: fc.Arbitrary<number>,
    c2Arb: fc.Arbitrary<number>,
    forward: TripleConverter,
    inverse: TripleConverter,
    tolerance: number,
    ): void {
  fc.assert(
      fc.property(
          c0Arb,
          c1Arb,
          c2Arb,
          (c0, c1, c2) => {
            const intermediate = forward(c0, c1, c2);
            assert.isTrue(
                Number.isFinite(intermediate[0]) && Number.isFinite(intermediate[1]) &&
                    Number.isFinite(intermediate[2]),
                `${forward.name}(${c0}, ${c1}, ${c2}) returned non-finite values [${intermediate.join(', ')}]`,
            );

            const roundTripped = inverse(...intermediate);
            const trace = `${forward.name} -> ${inverse.name}: [${c0}, ${c1}, ${c2}] -> [${
                intermediate.join(', ')}] -> [${roundTripped.join(', ')}]`;
            assert.closeTo(roundTripped[0], c0, tolerance, `channel 0 mismatch (${trace})`);
            assert.closeTo(roundTripped[1], c1, tolerance, `channel 1 mismatch (${trace})`);
            assert.closeTo(roundTripped[2], c2, tolerance, `channel 2 mismatch (${trace})`);
          },
          ),
  );
}

describe('ColorConverter properties', () => {
  it('returns finite Oklab values and round-trips out-of-gamut XYZ D65 inputs', () => {
    const coordinate = finiteDouble(-1, 2);
    assertRoundTrip(coordinate, coordinate, coordinate, ColorConverter.xyzd65ToOklab, ColorConverter.oklabToXyzd65,
                    1e-4);
  });

  it('round-trips CIE Lab through XYZ D50', () => {
    const lightness = finiteDouble(0, 100);
    const chromaAxis = finiteDouble(-150, 150);
    assertRoundTrip(lightness, chromaAxis, chromaAxis, ColorConverter.labToXyzd50, ColorConverter.xyzd50ToLab, 1e-4);
  });

  it('round-trips XYZ D50 through XYZ D65', () => {
    assertRoundTrip(EXTENDED_COORDINATE, EXTENDED_COORDINATE, EXTENDED_COORDINATE, ColorConverter.xyzd50ToD65,
                    ColorConverter.xyzd65ToD50, 1e-4);
  });

  it('round-trips sRGB through XYZ D50', () => {
    assertRoundTrip(EXTENDED_COORDINATE, EXTENDED_COORDINATE, EXTENDED_COORDINATE, ColorConverter.srgbToXyzd50,
                    ColorConverter.xyzd50ToSrgb, 1e-3);
  });

  it('round-trips Display P3 through XYZ D50', () => {
    assertRoundTrip(EXTENDED_COORDINATE, EXTENDED_COORDINATE, EXTENDED_COORDINATE, ColorConverter.displayP3ToXyzd50,
                    ColorConverter.xyzd50ToDisplayP3, 1e-3);
  });

  it('round-trips Rec2020 through XYZ D50', () => {
    assertRoundTrip(EXTENDED_COORDINATE, EXTENDED_COORDINATE, EXTENDED_COORDINATE, ColorConverter.rec2020ToXyzd50,
                    ColorConverter.xyzd50ToRec2020, 1e-3);
  });

  it('round-trips ProPhoto through XYZ D50', () => {
    assertRoundTrip(EXTENDED_COORDINATE, EXTENDED_COORDINATE, EXTENDED_COORDINATE, ColorConverter.proPhotoToXyzd50,
                    ColorConverter.xyzd50ToProPhoto, 1e-3);
  });

  it('round-trips AdobeRGB through XYZ D50', () => {
    assertRoundTrip(EXTENDED_COORDINATE, EXTENDED_COORDINATE, EXTENDED_COORDINATE, ColorConverter.adobeRGBToXyzd50,
                    ColorConverter.xyzd50ToAdobeRGB, 1e-3);
  });
});
