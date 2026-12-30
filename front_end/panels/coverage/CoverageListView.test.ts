// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Platform from '../../core/platform/platform.js';
import {assertNoAxeViolations} from '../../testing/AxeHelpers.js';
import {assertScreenshot, doubleRaf} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {
  renderWidgetInVbox,
} from '../../testing/TraceHelpers.js';

import * as Coverage from './coverage.js';

const {urlString} = Platform.DevToolsPath;

function makeItem(
    url: Platform.DevToolsPath.UrlString, type: Coverage.CoverageModel.CoverageType, size: number,
    unusedSize: number): Coverage.CoverageListView.CoverageListItem {
  const usedSize = size - unusedSize;
  return {
    url,
    type,
    size,
    usedSize,
    unusedSize,
    usedPercentage: size > 0 ? usedSize / size : 0,
    unusedPercentage: size > 0 ? unusedSize / size : 0,
    sources: [],
    isContentScript: false,
  };
}

describe('CoverageListView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('basic rendering', async () => {
    const view = new Coverage.CoverageListView.CoverageListView();
    renderWidgetInVbox(view);
    view.coverageInfo = [
      makeItem(urlString`https://example.com/index.html`, Coverage.CoverageModel.CoverageType.JAVA_SCRIPT, 100, 10),
      makeItem(
          urlString`https://example.com/index.html?query=foo`,
          Coverage.CoverageModel.CoverageType.JAVA_SCRIPT_PER_FUNCTION, 100, 0),
      makeItem(urlString`https://example.com/index.html?query=baz`, Coverage.CoverageModel.CoverageType.CSS, 100, 50),
      makeItem(
          urlString`https://example.com/index.html?query=bar`, Coverage.CoverageModel.CoverageType.JAVA_SCRIPT, 100,
          50),
    ];
    await view.updateComplete;
    view.focus();

    await assertScreenshot('coverage/basic.png');
  });

  it('formats per-block JS and CSS rows sorted by unused bytes descending', async () => {
    const view = new Coverage.CoverageListView.CoverageListView();
    renderWidgetInVbox(view);
    view.coverageInfo = [
      makeItem(urlString`https://example.com/basic-coverage.html`, Coverage.CoverageModel.CoverageType.JAVA_SCRIPT, 51,
               0),
      makeItem(urlString`https://example.com/highlight-in-source.css`, Coverage.CoverageModel.CoverageType.CSS, 209,
               142),
      makeItem(urlString`https://example.com/coverage.js`, Coverage.CoverageModel.CoverageType.JAVA_SCRIPT, 568, 208),
    ];
    await view.updateComplete;
    await doubleRaf();

    const text = view.element.deepInnerText();
    assert.match(text, /coverage\.js\s*JS \(per block\)\s*568\s*208\s*36\.6%/);
    assert.match(text, /highlight-in-source\.css\s*CSS\s*209\s*142\s*67\.9%/);
    assert.match(text, /basic-coverage\.html\s*JS \(per block\)\s*51\s*0\s*0%/);

    const coverageJsIdx = text.indexOf('coverage.js');
    const highlightCssIdx = text.indexOf('highlight-in-source.css');
    const basicHtmlIdx = text.indexOf('basic-coverage.html');
    assert.isAbove(highlightCssIdx, coverageJsIdx);
    assert.isAbove(basicHtmlIdx, highlightCssIdx);

    await assertNoAxeViolations(view.element);
  });

  it('formats per-function JS and CSS rows sorted by unused bytes descending', async () => {
    const view = new Coverage.CoverageListView.CoverageListView();
    renderWidgetInVbox(view);
    const perFunctionType =
        Coverage.CoverageModel.CoverageType.JAVA_SCRIPT | Coverage.CoverageModel.CoverageType.JAVA_SCRIPT_PER_FUNCTION;
    view.coverageInfo = [
      makeItem(urlString`https://example.com/basic-coverage.html`, perFunctionType, 51, 0),
      makeItem(urlString`https://example.com/highlight-in-source.css`, Coverage.CoverageModel.CoverageType.CSS, 209,
               142),
      makeItem(urlString`https://example.com/coverage.js`, perFunctionType, 568, 157),
    ];
    await view.updateComplete;
    await doubleRaf();

    const text = view.element.deepInnerText();
    assert.match(text, /coverage\.js\s*JS \(per function\)\s*568\s*157\s*27\.6%/);
    assert.match(text, /highlight-in-source\.css\s*CSS\s*209\s*142\s*67\.9%/);
    assert.match(text, /basic-coverage\.html\s*JS \(per function\)\s*51\s*0\s*0%/);

    const coverageJsIdx = text.indexOf('coverage.js');
    const highlightCssIdx = text.indexOf('highlight-in-source.css');
    const basicHtmlIdx = text.indexOf('basic-coverage.html');
    assert.isAbove(highlightCssIdx, coverageJsIdx);
    assert.isAbove(basicHtmlIdx, highlightCssIdx);

    await assertNoAxeViolations(view.element);
  });
});
