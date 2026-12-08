// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {navigateToConsoleTab} from '../helpers/console-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

async function clearConsole(devToolsPage: DevToolsPage): Promise<void> {
  await devToolsPage.click('[aria-label="Clear console"]');
  await devToolsPage.waitForNone('.console-message-wrapper');
}

async function expectConsoleMessagesWithoutTable(
    devToolsPage: DevToolsPage,
    inspectedPage: InspectedPage,
    expression: string,
    expectedTexts: string[],
    ): Promise<void> {
  await clearConsole(devToolsPage);
  await inspectedPage.evaluate(expression);

  const actual = await devToolsPage.waitForFunction(async () => {
    return await devToolsPage.evaluate(() => {
      const messageElements = Array.from(document.querySelectorAll('.console-message-text'));
      if (!messageElements.length) {
        return undefined;
      }
      const hasPendingObjectWidgets = messageElements.some(el => {
        const objectSections = Array.from(el.querySelectorAll('.console-view-object-properties-section'));
        return objectSections.some(section => !(section.deepTextContent() ?? '').length);
      });
      if (hasPendingObjectWidgets) {
        return undefined;
      }
      const texts = messageElements.map(el => el.deepTextContent() ?? '');
      const tables = document.querySelectorAll('.console-message-formatted-table').length;
      return {texts, tables};
    });
  });

  assert.deepEqual(actual.texts, expectedTexts, expression);
  assert.strictEqual(actual.tables, 0, expression);
}

async function expectConsoleTable(
    devToolsPage: DevToolsPage,
    inspectedPage: InspectedPage,
    expression: string,
    expectedHeaders: string[],
    expectedRows: string[][],
    ): Promise<void> {
  await clearConsole(devToolsPage);
  await inspectedPage.evaluate(expression);

  const actual = await devToolsPage.waitForFunction(async () => {
    return await devToolsPage.evaluate(() => {
      const tableWrapper = document.querySelector('.console-message-formatted-table');
      const shadowRoot = tableWrapper?.querySelector(':scope > devtools-widget')?.shadowRoot;
      if (!shadowRoot) {
        return undefined;
      }
      const headers =
          Array.from(shadowRoot.querySelectorAll('thead th:not(.corner)')).map(th => th.textContent?.trim() ?? '');
      const rows =
          Array.from(shadowRoot.querySelectorAll('tbody tr.data-grid-data-grid-node'))
              .map(tr => Array.from(tr.querySelectorAll('td:not(.corner)')).map(td => td.textContent?.trim() ?? ''));
      if (!headers.length || !rows.length) {
        return undefined;
      }
      return {headers, rows};
    });
  });

  assert.deepEqual(actual.headers, expectedHeaders, expression);
  assert.deepEqual(actual.rows, expectedRows, expression);
}

const DATA_GRID_CASES: Array<{name: string, expression: string, headers: string[], rows: string[][]}> = [
  {
    name: 'renders a 2-row nested number array',
    expression: 'console.table([[1, 2, 3], [4, 5, 6]]);',
    headers: ['(index)', '0', '1', '2'],
    rows: [['0', '1', '2', '3'], ['1', '4', '5', '6']],
  },
  {
    name: 'renders an 8-row nested number array',
    expression:
        'console.table([[1, 2, 3], [4, 5, 6], [1, 2, 3], [4, 5, 6], [1, 2, 3], [4, 5, 6], [1, 2, 3], [4, 5, 6]]);',
    headers: ['(index)', '0', '1', '2'],
    rows: [
      ['0', '1', '2', '3'],
      ['1', '4', '5', '6'],
      ['2', '1', '2', '3'],
      ['3', '4', '5', '6'],
      ['4', '1', '2', '3'],
      ['5', '4', '5', '6'],
      ['6', '1', '2', '3'],
      ['7', '4', '5', '6'],
    ],
  },
  {
    name: 'renders rows mixing arrays with objects',
    expression: 'console.table([[1, 2, 3], {a: 1, b: 2, c: 3}]);',
    headers: ['(index)', '0', '1', '2', 'a', 'b', 'c'],
    rows: [['0', '1', '2', '3', '', '', ''], ['1', '', '', '', '1', '2', '3']],
  },
  {
    name: 'renders an object keyed by string property names',
    expression: 'console.table({"foo": {a: 1, b: 2}, "bar": {a: 3, b: 4}});',
    headers: ['(index)', 'a', 'b'],
    rows: [['foo', '1', '2'], ['bar', '3', '4']],
  },
  {
    name: 'renders all columns when column filter is null',
    expression: 'console.table([[1, 2, 3], [4, 5, 6]], null);',
    headers: ['(index)', '0', '1', '2'],
    rows: [['0', '1', '2', '3'], ['1', '4', '5', '6']],
  },
  {
    name: 'renders all columns when column filter is numeric 0',
    expression: 'console.table([[1, 2, 3], [4, 5, 6]], 0);',
    headers: ['(index)', '0', '1', '2'],
    rows: [['0', '1', '2', '3'], ['1', '4', '5', '6']],
  },
  {
    name: 'filters to column "0" when column filter is string "0"',
    expression: 'console.table([[1, 2, 3], [4, 5, 6]], "0");',
    headers: ['(index)', '0'],
    rows: [['0', '1'], ['1', '4']],
  },
  {
    name: 'falls back to Value column when single string filter matches no property',
    expression: 'console.table([[1, 2, 3], [4, 5, 6]], "Foo");',
    headers: ['(index)', 'Value'],
    rows: [['0', 'Array(3)'], ['1', 'Array(3)']],
  },
  {
    name: 'filters object rows by specified column array ["a", "b"]',
    expression: 'console.table([{a: 1, b: 2, c: 3}, {a: "foo", b: "bar"}], ["a", "b"]);',
    headers: ['(index)', 'a', 'b'],
    rows: [['0', '1', '2'], ['1', '\'foo\'', '\'bar\'']],
  },
  {
    name: 'omits non-existent requested columns from ["a", "b", "d"]',
    expression: 'console.table([{a: 1, b: 2, c: 3}, {a: "foo"}], ["a", "b", "d"]);',
    headers: ['(index)', 'a', 'b'],
    rows: [['0', '1', '2'], ['1', '\'foo\'', '']],
  },
  {
    name: 'falls back to Value column when requested column list ["d"] matches no properties',
    expression: 'console.table([{a: 1, b: 2, c: 3}, {a: "foo"}], ["d"]);',
    headers: ['(index)', 'Value'],
    rows: [['0', '{…}'], ['1', '{…}']],
  },
  {
    name: 'renders primitive array elements under the Value column',
    expression: 'console.table([1, "foo", null]);',
    headers: ['(index)', 'Value'],
    rows: [['0', '1'], ['1', '\'foo\''], ['2', 'null']],
  },
  {
    name: 'renders duplicate Value headers when mixing primitives with objects defining Value',
    expression: 'console.table([1, {Value: 2}]);',
    headers: ['(index)', 'Value', 'Value'],
    rows: [['0', '1', ''], ['1', '', '2']],
  },
  {
    name: 'renders primitive elements alongside array rows with index columns',
    expression: 'console.table([1, "foo", [2]]);',
    headers: ['(index)', 'Value', '0'],
    rows: [['0', '1', ''], ['1', '\'foo\'', ''], ['2', '', '2']],
  },
];

describe('console.table', () => {
  it('logs null without rendering a table after an empty console.table call', async ({devToolsPage, inspectedPage}) => {
    await navigateToConsoleTab(devToolsPage);
    await expectConsoleMessagesWithoutTable(devToolsPage, inspectedPage, 'console.table(); console.table(null);',
                                            ['null']);
  });

  it('falls back to non-tabular logging for a non-object first argument', async ({devToolsPage, inspectedPage}) => {
    await navigateToConsoleTab(devToolsPage);
    await expectConsoleMessagesWithoutTable(devToolsPage, inspectedPage, 'console.table("foo", [1, 2, 3]);',
                                            ['foo (3)\u00a0[1, 2, 3]']);
  });

  for (const testCase of DATA_GRID_CASES) {
    it(testCase.name, async ({devToolsPage, inspectedPage}) => {
      await navigateToConsoleTab(devToolsPage);
      await expectConsoleTable(devToolsPage, inspectedPage, testCase.expression, testCase.headers, testCase.rows);
    });
  }
});
