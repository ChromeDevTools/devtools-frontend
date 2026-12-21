// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as SDK from './sdk.js';

describe('CSSMetadata', () => {
  it('retrieves margin longhands', () => {
    const marginLonghands = SDK.CSSMetadata.cssMetadata().getLonghands('margin');
    assert.exists(marginLonghands);
    if (marginLonghands) {
      assert.deepEqual(marginLonghands.slice().sort(), ['margin-bottom', 'margin-left', 'margin-right', 'margin-top']);
    }
  });

  it('retrieves shorthands for margin-left', () => {
    const marginShorthands = SDK.CSSMetadata.cssMetadata().getShorthands('margin-left');
    assert.exists(marginShorthands);
    if (marginShorthands) {
      assert.deepEqual(marginShorthands.slice().sort(), ['all', 'margin']);
    }
  });

  it('identifies color-aware properties', () => {
    const cssMetadata = SDK.CSSMetadata.cssMetadata();
    assert.isTrue(cssMetadata.isColorAwareProperty('color'));
    assert.isTrue(cssMetadata.isColorAwareProperty('background-color'));
    assert.isFalse(cssMetadata.isColorAwareProperty('width'));
  });

  it('identifies custom properties', () => {
    const cssMetadata = SDK.CSSMetadata.cssMetadata();
    assert.isTrue(cssMetadata.isCustomProperty('--foo'));
    assert.isFalse(cssMetadata.isCustomProperty('color'));
  });

  it('returns canonical property name', () => {
    const cssMetadata = SDK.CSSMetadata.cssMetadata();
    assert.strictEqual(cssMetadata.canonicalPropertyName('-webkit-transition'), 'transition');
    assert.strictEqual(cssMetadata.canonicalPropertyName('color'), 'color');
  });

  it('offers corner-shape keywords on the corner shorthand and shape longhands', () => {
    const cssMetadata = SDK.CSSMetadata.cssMetadata();
    for (const property
             of ['corner', 'corner-top', 'corner-top-left', 'corner-bottom-shape', 'corner-start-start-shape']) {
      const values = cssMetadata.getPropertyValues(property);
      for (const keyword of ['round', 'scoop', 'bevel', 'notch', 'square', 'squircle', 'superellipse(0.5)',
                             'superellipse(infinity)']) {
        assert.include(values, keyword, `${property} should autocomplete ${keyword}`);
      }
    }
  });

  it('identifies mixed-case color-aware properties case-insensitively', () => {
    const cssMetadata = SDK.CSSMetadata.cssMetadata();
    assert.isTrue(cssMetadata.isColorAwareProperty('CoLoR'));
    assert.isTrue(cssMetadata.isColorAwareProperty('bAckground-ColoR'));
    assert.isTrue(cssMetadata.isColorAwareProperty('BOX-SHADOW'));
    assert.isTrue(cssMetadata.isColorAwareProperty('Border-Top-Color'));
    assert.isFalse(cssMetadata.isColorAwareProperty('WiDtH'));
  });

  it('excludes descriptors and disabled properties from `all` longhands', () => {
    const cssMetadata = SDK.CSSMetadata.cssMetadata();
    const allLonghands = cssMetadata.getLonghands('all');
    assert.exists(allLonghands);

    const supportedProperties = new Set(cssMetadata.allProperties());
    for (const longhand of allLonghands) {
      assert.isTrue(supportedProperties.has(longhand), `all longhand "${longhand}" should be a supported property`);
    }

    // Descriptors (not properties) must be excluded.
    for (const descriptor of ['src', 'unicode-range', 'syntax', 'inherits', 'base-palette', 'port', 'system']) {
      assert.notInclude(allLonghands, descriptor);
      assert.isNull(cssMetadata.getShorthands(descriptor));
    }

    // Regular properties and dual descriptor/properties must remain included.
    for (const property of ['color', 'margin-top', 'font-family']) {
      assert.include(allLonghands, property);
    }
  });
});
