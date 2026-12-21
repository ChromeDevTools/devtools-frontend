// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import {assertScreenshot, renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../../testing/ViewFunctionHelpers.js';

import * as ElementsComponents from './components.js';

describe('CSSPropertyDocsView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('renders every section', () => {
    const cssProperty = {
      name: 'display',
      description:
          'In combination with \'float\' and \'position\', determines the type of box or boxes that are generated for an element.',
      baseline: {
        status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.HIGH,
        baseline_low_date: '2015-07-29',
        baseline_high_date: '2018-01-29',
      },
      browsers: [
        'E12',
        'FF1',
        'FFA4',
        'S1',
        'SM1',
        'C1',
        'CA18',
        'IE4',
        'O7',
      ],
      references: [
        {
          name: 'MDN Reference',
          url: 'https://developer.mozilla.org/docs/Web/CSS/display',
        },
      ],
    };

    const container = document.createElement('div');
    ElementsComponents.CSSPropertyDocsView.DEFAULT_VIEW(
        {cssProperty, onDontShowChanged: () => {}},
        undefined,
        container,
    );

    assert.isNotNull(container.querySelector('#description'));
    assert.isNotNull(container.querySelector('#baseline'));
    assert.isNotNull(container.querySelector('#learn-more'));
  });

  it('renders correct baseline text for various scenarios', () => {
    const testCases = [
      {
        description: 'limited availability with specific missing browsers',
        cssProperty: {
          name: 'property1',
          baseline: {status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.LIMITED},
          // Assuming 'E' (Edge) and 'S' (Safari macOS) are known and FF, C are missing
          browsers: ['E12', 'S1'],
        },
        expectedText:
            'Limited availability across major browsers (not fully implemented in Chrome, Firefox, or Safari on iOS)',
      },
      {
        description: 'limited availability with no specific missing browsers (all known are present)',
        cssProperty: {
          name: 'property2',
          baseline: {status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.LIMITED},
          browsers: [
            'C1',    // Chrome Desktop
            'CA1',   // Chrome Android
            'E12',   // Edge Desktop
            'FF1',   // Firefox Desktop
            'FFA1',  // Firefox Android
            'S1',    // Safari macOS
            'SM1',   // Safari iOS
          ],
        },
        expectedText: 'Limited availability across major browsers',
      },
      {
        description: 'limited availability with undefined browsers list',
        cssProperty: {
          name: 'property3',
          baseline: {status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.LIMITED},
          browsers: undefined,
        },
        expectedText: 'Limited availability across major browsers',
      },
      {
        description: 'newly available',
        cssProperty: {
          name: 'property4',
          baseline:
              {status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.LOW, baseline_low_date: '2023-01-15'},
        },
        expectedText: 'Newly available across major browsers (Baseline since January 2023)',
      },
      {
        description: 'widely available',
        cssProperty: {
          name: 'property5',
          baseline:
              {status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.HIGH, baseline_high_date: '2020-05-10'},
        },
        expectedText: 'Widely available across major browsers (Baseline since May 2020)',
      },
      {
        description: 'newly available with missing baseline_low_date',
        cssProperty: {
          name: 'property6',
          baseline: {status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.LOW},
        },
        expectedText: 'Newly available across major browsers',
      },
      {
        description: 'widely available on the first of the month',
        cssProperty: {
          name: 'property7',
          baseline:
              {status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.HIGH, baseline_high_date: '2026-02-01'},
        },
        expectedText: 'Widely available across major browsers (Baseline since February 2026)',
      },
      {
        description: 'newly available with ranged date',
        cssProperty: {
          name: 'property8',
          baseline:
              {status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.LOW, baseline_low_date: '≤2020-01-15'},
        },
        expectedText: 'Newly available across major browsers (Baseline since January 2020)',
      },
    ];

    for (const testCase of testCases) {
      const container = document.createElement('div');
      ElementsComponents.CSSPropertyDocsView.DEFAULT_VIEW(
          {cssProperty: testCase.cssProperty, onDontShowChanged: () => {}},
          undefined,
          container,
      );

      const baselineSection = container.querySelector('#baseline');
      assert.isNotNull(baselineSection, `${testCase.description}: baseline section should exist`);

      const baselineTextElement = baselineSection.querySelector('span');
      assert.isNotNull(baselineTextElement, `${testCase.description}: baseline text element should exist`);

      const actualText = baselineTextElement.textContent?.trim();
      assert.include(
          actualText || '', testCase.expectedText,
          `${testCase.description}: baseline text did not contain expected text`);
    }
  });

  async function renderPresenter(cssProperty: ElementsComponents.CSSPropertyDocsView.CSSProperty):
      Promise<ElementsComponents.CSSPropertyDocsView.ViewInput> {
    const view = createViewFunctionStub(ElementsComponents.CSSPropertyDocsView.CSSPropertyDocsView);
    const component = new ElementsComponents.CSSPropertyDocsView.CSSPropertyDocsView(undefined, view);
    component.cssProperty = cssProperty;
    return await view.nextInput;
  }

  it('promotes newly available features to widely available on and after 30 months', async () => {
    sinon.useFakeTimers({now: new Date('2026-03-01T00:00:00Z'), toFake: ['Date']});

    const onBoundary = await renderPresenter({
      name: 'property-boundary',
      baseline: {
        status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.LOW,
        baseline_low_date: '2023-09-01',
      },
    });
    assert.deepEqual(onBoundary.cssProperty.baseline, {
      status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.HIGH,
      baseline_low_date: '2023-09-01',
      baseline_high_date: '2026-03-01',
    });

    const pastBoundary = await renderPresenter({
      name: 'property-past',
      baseline: {
        status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.LOW,
        baseline_low_date: '2023-03-13',
      },
    });
    assert.deepEqual(pastBoundary.cssProperty.baseline, {
      status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.HIGH,
      baseline_low_date: '2023-03-13',
      baseline_high_date: '2025-09-13',
    });
  });

  it('keeps newly available features as low before 30 months', async () => {
    sinon.useFakeTimers({now: new Date('2026-03-01T00:00:00Z'), toFake: ['Date']});

    const input = await renderPresenter({
      name: 'property-recent',
      baseline: {
        status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.LOW,
        baseline_low_date: '2023-09-02',
      },
    });
    assert.deepEqual(input.cssProperty.baseline, {
      status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.LOW,
      baseline_low_date: '2023-09-02',
    });
  });

  it('clamps month-end high dates to the last day of the target month', async () => {
    const clock = sinon.useFakeTimers({now: new Date('2026-02-27T23:59:59Z'), toFake: ['Date']});

    const beforeClampedDate = await renderPresenter({
      name: 'property-non-leap-before',
      baseline: {
        status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.LOW,
        baseline_low_date: '2023-08-29',
      },
    });
    assert.strictEqual(beforeClampedDate.cssProperty.baseline?.status,
                       ElementsComponents.CSSPropertyDocsView.BaselineStatus.LOW);

    clock.setSystemTime(new Date('2026-02-28T00:00:00Z'));

    const nonLeapFeb = await renderPresenter({
      name: 'property-non-leap',
      baseline: {
        status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.LOW,
        baseline_low_date: '2023-08-29',
      },
    });
    assert.deepEqual(nonLeapFeb.cssProperty.baseline, {
      status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.HIGH,
      baseline_low_date: '2023-08-29',
      baseline_high_date: '2026-02-28',
    });

    const leapFeb = await renderPresenter({
      name: 'property-leap',
      baseline: {
        status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.LOW,
        baseline_low_date: '2021-08-31',
      },
    });
    assert.deepEqual(leapFeb.cssProperty.baseline, {
      status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.HIGH,
      baseline_low_date: '2021-08-31',
      baseline_high_date: '2024-02-29',
    });
  });

  it('handles ranged low dates', async () => {
    sinon.useFakeTimers({now: new Date('2026-03-01T00:00:00Z'), toFake: ['Date']});

    const rangedLow = await renderPresenter({
      name: 'property-ranged',
      baseline: {
        status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.LOW,
        baseline_low_date: '≤2020-01-15',
      },
    });
    assert.deepEqual(rangedLow.cssProperty.baseline, {
      status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.HIGH,
      baseline_low_date: '≤2020-01-15',
      baseline_high_date: '2022-07-15',
    });
  });

  it('computes missing high dates for widely available features', async () => {
    const highMissingHighDate = await renderPresenter({
      name: 'property-high-no-high-date',
      baseline: {
        status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.HIGH,
        baseline_low_date: '2015-07-29',
      },
    });
    assert.deepEqual(highMissingHighDate.cssProperty.baseline, {
      status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.HIGH,
      baseline_low_date: '2015-07-29',
      baseline_high_date: '2018-01-29',
    });
  });

  it('preserves limited availability status', async () => {
    const limited = await renderPresenter({
      name: 'property-limited',
      baseline: {
        status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.LIMITED,
      },
    });
    assert.deepEqual(limited.cssProperty.baseline, {
      status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.LIMITED,
    });
  });

  describe('screenshots', () => {
    async function renderDocsView(cssProperty: ElementsComponents.CSSPropertyDocsView.CSSProperty): Promise<void> {
      const widget = new ElementsComponents.CSSPropertyDocsView.CSSPropertyDocsView();
      widget.element.style.padding = '16px';
      widget.cssProperty = cssProperty;
      renderElementIntoDOM(widget, {includeCommonStyles: true, width: 420, height: 240});
      await widget.updateComplete;
      await Promise.all([...widget.contentElement.querySelectorAll('img')].map(img => img.decode()));
    }

    it('renders a CSS property docs view with widely available baseline', async () => {
      await renderDocsView({
        name: 'display',
        description: 'In combination with \'float\' and \'position\', determines the type of box or boxes ' +
            'that are generated for an element.',
        baseline: {
          status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.HIGH,
          baseline_low_date: '2015-07-29',
          baseline_high_date: '2018-01-29',
        },
        references: [
          {
            name: 'MDN Reference',
            url: 'https://developer.mozilla.org/docs/Web/CSS/display',
          },
        ],
      });

      await assertScreenshot('elements/css_property_docs_view_baseline_high.png');
    });

    it('renders a CSS property docs view with limited availability baseline', async () => {
      await renderDocsView({
        name: 'box-decoration-break',
        description: 'Specifies whether individual boxes are treated as broken pieces of one continuous box, ' +
            'or whether each box is individually wrapped with the border and padding.',
        baseline: {
          status: ElementsComponents.CSSPropertyDocsView.BaselineStatus.LIMITED,
        },
        browsers: ['C130', 'CA130', 'E130', 'FF32', 'FFA32'],
        references: [
          {
            name: 'MDN Reference',
            url: 'https://developer.mozilla.org/docs/Web/CSS/box-decoration-break',
          },
        ],
      });

      await assertScreenshot('elements/css_property_docs_view_baseline_limited.png');
    });
  });
});
