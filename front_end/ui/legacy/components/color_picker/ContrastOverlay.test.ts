// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../../core/common/common.js';
import {setupSettingsHooks} from '../../../../testing/SettingsHelpers.js';

import * as ColorPicker from './color_picker.js';

describe('ContrastOverlay', () => {
  setupSettingsHooks();

  it('clears contrast ratio paths when contrast info becomes unavailable', async () => {
    const clock = sinon.useFakeTimers();
    const contrastInfo = new ColorPicker.ContrastInfo.ContrastInfo({
      backgroundColors: ['#ffffff'],
      computedFontSize: '14px',
      computedFontWeight: '400',
    });
    const fgColor = Common.Color.parse('#888888')?.asLegacyColor();
    assert.exists(fgColor);
    contrastInfo.setColor(fgColor);

    const container = document.createElement('div');
    const overlay = new ColorPicker.ContrastOverlay.ContrastOverlay(contrastInfo, container);
    overlay.setDimensions(100, 100);
    overlay.setVisible(true);
    await clock.tickAsync(0);

    const paths = Array.from(container.querySelectorAll('.spectrum-contrast-line'));
    assert.isNotEmpty(paths);
    for (const path of paths) {
      assert.isNotEmpty(path.getAttribute('d'));
    }

    contrastInfo.update({
      backgroundColors: ['#ffffff', '#000000'],
      computedFontSize: '14px',
      computedFontWeight: '400',
    });
    for (const path of paths) {
      assert.isNull(path.getAttribute('d'));
    }

    contrastInfo.update({
      backgroundColors: ['#ffffff'],
      computedFontSize: '14px',
      computedFontWeight: '400',
    });
    await clock.tickAsync(0);
    for (const path of paths) {
      assert.isNotEmpty(path.getAttribute('d'));
    }

    contrastInfo.update(null);
    for (const path of paths) {
      assert.isNull(path.getAttribute('d'));
    }
  });
});
