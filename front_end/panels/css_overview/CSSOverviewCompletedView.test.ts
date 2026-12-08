// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Common from '../../core/common/common.js';
import type * as Protocol from '../../generated/protocol.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import {html} from '../../ui/lit/lit.js';

import * as CSSOverview from './css_overview.js';

function createContrastIssues(): Map<string, CSSOverview.CSSOverviewCompletedView.ContrastIssue[]> {
  const lowContrastText = Common.Color.parse('#9aa0a6')!;
  const whiteBg = Common.Color.parse('#ffffff')!;
  const mutedText = Common.Color.parse('#5f6368')!;
  const tintBg = Common.Color.parse('#e8f0fe')!;

  return new Map([
    [
      '#9aa0a6-#ffffff',
      [{
        nodeId: 101 as Protocol.DOM.BackendNodeId,
        contrastRatio: 2.58,
        textColor: lowContrastText,
        backgroundColor: whiteBg,
        thresholdsViolated: {aa: true, aaa: true, apca: true},
      }],
    ],
    [
      '#5f6368-#e8f0fe',
      [{
        nodeId: 102 as Protocol.DOM.BackendNodeId,
        contrastRatio: 5.12,
        textColor: mutedText,
        backgroundColor: tintBg,
        thresholdsViolated: {aa: false, aaa: true, apca: false},
      }],
    ],
  ]);
}

function createViewInput(
    overrides: Partial<CSSOverview.CSSOverviewCompletedView.ViewInput> = {},
    ): CSSOverview.CSSOverviewCompletedView.ViewInput {
  return {
    elementCount: 25,
    backgroundColors: ['#ffffff', '#f8f9fa', '#e8f0fe', '#1a73e8', '#202124'],
    textColors: ['#202124', '#5f6368', '#9aa0a6', '#1a73e8', '#d93025', 'rgba(32, 33, 36, 0.65)'],
    textColorContrastIssues: createContrastIssues(),
    fillColors: ['#1a73e8', '#34a853'],
    borderColors: ['#dadce0', '#1a73e8'],
    globalStyleStats: {
      styleRules: 11,
      inlineStyles: 1,
      externalSheets: 0,
      stats: {
        type: 5,
        id: 1,
        class: 5,
        universal: 1,
        attribute: 1,
        nonSimple: 2,
      },
    },
    fontInfo: [
      {
        font: '"Roboto", sans-serif',
        fontMetrics: [
          {
            label: 'font-size',
            values: [
              {title: '14px', nodes: [1, 2, 3, 4, 5, 6]},
              {title: '20px', nodes: [7, 8]},
            ],
          },
          {
            label: 'font-weight',
            values: [
              {title: '400', nodes: [1, 2, 3, 4, 5, 6]},
              {title: '700', nodes: [7, 8]},
            ],
          },
          {
            label: 'line-height',
            values: [
              {title: '20px', nodes: [1, 2, 3, 4, 5, 6]},
              {title: '28px', nodes: [7, 8]},
            ],
          },
        ],
      },
    ],
    unusedDeclarations: [
      {
        title: 'Vertical alignment applied to element which is neither inline nor table-cell',
        nodes: [
          {declaration: 'vertical-align: middle', nodeId: 1 as Protocol.DOM.BackendNodeId},
          {declaration: 'vertical-align: middle', nodeId: 2 as Protocol.DOM.BackendNodeId},
        ],
      },
      {
        title: 'Width applied to an inline element',
        nodes: [
          {declaration: 'width: 120px', nodeId: 3 as Protocol.DOM.BackendNodeId},
        ],
      },
    ],
    mediaQueries: [
      {
        title: '(max-width: 768px)',
        nodes: [
          {text: '(max-width: 768px)', source: 'mediaRule' as Protocol.CSS.CSSMediaSource},
          {text: '(max-width: 768px)', source: 'mediaRule' as Protocol.CSS.CSSMediaSource},
        ],
      },
      {
        title: '(prefers-color-scheme: dark)',
        nodes: [
          {text: '(prefers-color-scheme: dark)', source: 'mediaRule' as Protocol.CSS.CSSMediaSource},
        ],
      },
    ],
    selectedSection: 'summary',
    onClick: () => {},
    onSectionSelected: () => {},
    onReset: () => {},
    ...overrides,
  };
}

function createViewOutput(): CSSOverview.CSSOverviewCompletedView.ViewOutput {
  return {
    revealSection: new Map(),
    closeAllTabs: () => {},
    addTab: () => {},
  };
}

describe('CSSOverviewCompletedView.DEFAULT_VIEW', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  it('renders summary and colors sections', async () => {
    const widget = renderElementIntoDOM(new UI.Widget.VBox(), {
      includeCommonStyles: true,
      width: 800,
      height: 600,
    });
    const output = createViewOutput();
    CSSOverview.CSSOverviewCompletedView.DEFAULT_VIEW(createViewInput(), output, widget.contentElement);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    await assertScreenshot('css_overview/css_overview_completed_view_summary_and_colors.png');
  });

  it('renders font info, unused declarations, and media queries sections', async () => {
    const widget = renderElementIntoDOM(new UI.Widget.VBox(), {
      includeCommonStyles: true,
      width: 800,
      height: 600,
    });
    const output = createViewOutput();
    CSSOverview.CSSOverviewCompletedView.DEFAULT_VIEW(createViewInput({selectedSection: 'font-info'}), output,
                                                      widget.contentElement);
    await UI.Widget.Widget.allUpdatesComplete;

    const revealFontInfo = output.revealSection.get('font-info');
    assert.exists(revealFontInfo);
    revealFontInfo(false);
    await raf();

    await assertScreenshot('css_overview/css_overview_completed_view_fonts_and_rules.png');
  });

  it('renders contrast issues and element details drawer', async () => {
    const widget = renderElementIntoDOM(new UI.Widget.VBox(), {
      includeCommonStyles: true,
      width: 800,
      height: 600,
    });
    const output = createViewOutput();
    const input = createViewInput({selectedSection: 'colors'});
    CSSOverview.CSSOverviewCompletedView.DEFAULT_VIEW(input, output, widget.contentElement);
    await UI.Widget.Widget.allUpdatesComplete;

    const detailsWidget = new UI.Widget.VBox();
    const contrastIssues = [...input.textColorContrastIssues.values()].flat();
    CSSOverview.CSSOverviewCompletedView.ELEMENT_DETAILS_DEFAULT_VIEW(
        {
          items: [
            {
              data: contrastIssues[0],
              link: html`<span>div.muted-caption</span>`,
            },
            {
              data: contrastIssues[1],
              link: html`<span>p.tinted-note</span>`,
            },
          ],
          visibility: new Set(['node-id', 'contrast-ratio']),
        },
        undefined,
        detailsWidget.contentElement,
    );
    output.addTab('contrast-issues', 'Contrast issues', detailsWidget, 'contrast');
    await UI.Widget.Widget.allUpdatesComplete;

    const contrastButton = widget.contentElement.querySelector<HTMLElement>('button[data-type="contrast"]');
    assert.exists(contrastButton);
    contrastButton.scrollIntoView({block: 'center'});
    await raf();

    await assertScreenshot('css_overview/css_overview_completed_view_contrast_details.png');
  });
});
