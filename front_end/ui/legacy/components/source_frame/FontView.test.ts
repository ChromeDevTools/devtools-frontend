// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Common from '../../../../core/common/common.js';
import * as Platform from '../../../../core/platform/platform.js';
import * as TextUtils from '../../../../core/text_utils/text_utils.js';
import {assertScreenshot, doubleRaf, renderElementIntoDOM} from '../../../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';

import * as SourceFrame from './source_frame.js';

const {urlString} = Platform.DevToolsPath;

describe('FontView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('is vulnerable to CSS injection via charset', async () => {
    const maliciousCharset = 'utf-8); } * { background-color: rgb(255, 0, 0) !important; } /*';
    const contentData = new TextUtils.ContentData.ContentData('YmFzZTY0', true, 'text/plain', maliciousCharset);
    const contentProvider = new TextUtils.StaticContentProvider.StaticContentProvider(
        urlString`http://example.com/font.woff2`, Common.ResourceType.resourceTypes.Font,
        () => Promise.resolve(contentData));

    const fontView = new SourceFrame.FontView.FontView('text/plain', contentProvider);
    fontView.element.style.width = '100px';
    fontView.element.style.height = '100px';
    renderElementIntoDOM(fontView);

    // Wait for the content to be loaded and update requested.
    await fontView.updateComplete;
    await document.fonts.ready;

    const styleElements = fontView.element.querySelectorAll('style');
    let effectiveInjectionFound = false;
    for (const style of styleElements) {
      const sheet = style.sheet as CSSStyleSheet;
      if (sheet) {
        // If there's an injection, we'd expect more than 1 rule in the font-face style tag.
        // The first style tag has the component styles (.font-view { ... }).
        // The second style tag should only have ONE rule (@font-face { ... }).
        if (style.textContent?.includes('@font-face') && sheet.cssRules.length > 1) {
          effectiveInjectionFound = true;
        }
      }
    }
    assert.isFalse(effectiveInjectionFound, 'Effective CSS injection found (multiple rules in style tag)');
  });

  it('renders visual baseline of FontView', async () => {
    const contentData = new TextUtils.ContentData.ContentData('', false, 'font/woff2');
    const contentProvider = new TextUtils.StaticContentProvider.StaticContentProvider(
        urlString`http://example.com/font.woff2`, Common.ResourceType.resourceTypes.Font,
        () => Promise.resolve(contentData));

    const fontView = new SourceFrame.FontView.FontView('font/woff2', contentProvider);
    fontView.showToolbar = true;
    renderElementIntoDOM(fontView, {includeCommonStyles: true, width: 400, height: 300});

    await doubleRaf();
    await fontView.updateComplete;

    await assertScreenshot('source_frame/font_view_baseline.png');
  });
});
