// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type * as Mocha from 'mocha';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type * as puppeteer from 'puppeteer-core';

import type * as Timeline from '../../../front_end/panels/timeline/timeline.js';
import {GEN_DIR} from '../../conductor/paths.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

import {openCommandMenu} from './quick_open-helpers.js';
import {
  expectVeEvents,
  veChange,
  veClick,
  veImpression,
  veImpressionsUnder,
  veResize,
} from './visual-logging-helpers.js';

export const FILTER_TEXTBOX_SELECTOR = '[aria-label="Filter"]';
export const CLEAR_BUTTON_SELECTOR = '[aria-label="Clear"]';
export const RECORD_BUTTON_SELECTOR = '[aria-label="Record"]';
export const RELOAD_AND_RECORD_BUTTON_SELECTOR = '[aria-label="Record and reload"]';
export const STOP_BUTTON_SELECTOR = '[aria-label="Stop"]';
export const SUMMARY_TAB_SELECTOR = '[aria-label="Summary"]';
export const BOTTOM_UP_SELECTOR = '[aria-label="Bottom-up"]';
export const CALL_TREE_SELECTOR = '[aria-label="Call tree"]';
export const ACTIVITY_COLUMN_SELECTOR = '.activity-column.disclosure';
export const TOTAL_TIME_SELECTOR =
    'div:nth-child(1) > div.vbox.timeline-details-chip-body > div:nth-child(1) > div.timeline-details-view-row-value';
const RECALCULATE_STYLE_TITLE = 'Recalculate style';
const SELECTOR_STATS_SELECTOR = '[aria-label="Selector stats"]';
const CSS_SELECTOR_STATS_TITLE = 'Enable CSS selector stats (slow)';
const TIMELINE_SETTINGS_PANE = '.timeline-settings-pane';

export async function navigateToPerformanceTab(devToolsPage: DevToolsPage, inspectedPage: InspectedPage,
                                               testResource?: string): Promise<void> {
  await devToolsPage.evaluate(() => {
    // Prevent the Performance panel shortcuts dialog, that is automatically shown the first
    // time the performance panel is opened, from opening in tests.
    localStorage.setItem('hide-shortcuts-dialog-for-test', 'true');
    // Disable the auto showing of the RPP sidebar. This only
    // happens on the first time the user should see the
    // sidebar, so it makes tests have to check if it's open or
    // not. Instead, let's just disable any auto-show in tests.
    localStorage.setItem('disable-auto-show-rpp-sidebar-for-test', 'true');
  });

  if (testResource) {
    await inspectedPage.goToResource(`performance/${testResource}.html`);
  }

  // Open the tab.
  await openCommandMenu(devToolsPage);
  await devToolsPage.typeText('Performance');
  await devToolsPage.pressKey('Enter');

  // Make sure the landing page is shown.
  await devToolsPage.waitFor('.timeline-landing-page');
}

export async function openCaptureSettings(devToolsPage: DevToolsPage, sectionClassName: string): Promise<void> {
  const captureSettingsButton = await devToolsPage.waitForAria('Capture settings');
  await captureSettingsButton.click();
  await devToolsPage.waitFor(sectionClassName);
  await expectVeEvents(devToolsPage,
                       [
                         veClick('Toolbar > Toggle: timeline-settings-toggle'),
                         veImpression('Pane', 'timeline-settings-pane',
                                      [
                                        veImpression('Toggle', 'timeline-capture-layers-and-pictures'),
                                        veImpression('Toggle', 'timeline-capture-selector-stats'),
                                        veImpression('Toggle', 'timeline-disable-js-sampling'),
                                        veImpression('DropDown', 'cpu-throttling'),
                                        veImpression('DropDown', 'active-network-condition-key'),
                                        veImpression('Toggle', 'timeline-show-extension-data'),
                                      ]),
                       ],
                       'Panel: timeline');
}

export async function searchForComponent(devToolsPage: DevToolsPage, searchEntry: string): Promise<void> {
  await devToolsPage.waitFor('div.timeline-summary');
  await devToolsPage.summonSearchBox();

  const inputEl = await devToolsPage.waitFor('input#search-input-field');
  await inputEl.focus();
  await inputEl.evaluate((el, searchEntry) => {
    el.value = searchEntry;
    el.blur();
    el.dispatchEvent(new Event('input'));
  }, searchEntry);
  await devToolsPage.raf();
  await devToolsPage.timeout(300);
}

export async function navigateToBottomUpTab(devToolsPage: DevToolsPage, veLinkContext: string): Promise<void> {
  await devToolsPage.click(BOTTOM_UP_SELECTOR);
  await expectVeEvents(devToolsPage,
                       [
                         veClick('Section: timeline.flame-chart-view > Toolbar: sidebar > PanelTabHeader: bottom-up'),
                         veImpressionsUnder('Section: timeline.flame-chart-view',
                                            [
                                              veImpression('Pane', 'bottom-up',
                                                           [
                                                             veImpression('Toolbar', undefined,
                                                                          [
                                                                            veImpression('Toggle', 'match-case'),
                                                                            veImpression('Toggle',
                                                                                         'regular-expression'),
                                                                            veImpression('Toggle', 'match-whole-word'),
                                                                            veImpression('TextField', 'filter'),
                                                                            veImpression('DropDown',
                                                                                         'timeline-tree-group-by'),
                                                                          ]),
                                                             veImpression('TableHeader', 'self'),
                                                             veImpression('TableHeader', 'total'),
                                                             veImpression('TableHeader', 'activity'),
                                                             veImpression('TableRow', undefined,
                                                                          [
                                                                            veImpression('TableCell', 'self'),
                                                                            veImpression('TableCell', 'total'),
                                                                            veImpression('TableCell', 'activity',
                                                                                         [
                                                                                           veImpression('Link',
                                                                                                        veLinkContext),
                                                                                         ]),
                                                                          ]),
                                                           ]),
                                            ]),

                       ],
                       'Panel: timeline');
}

export async function navigateToCallTreeTab(devToolsPage: DevToolsPage): Promise<void> {
  await devToolsPage.click(CALL_TREE_SELECTOR);
  await expectVeEvents(devToolsPage,
                       [
                         veClick('Section: timeline.flame-chart-view > Toolbar: sidebar > PanelTabHeader: call-tree'),
                         veImpressionsUnder(
                             'Section: timeline.flame-chart-view',
                             [

                               veImpression('Pane', 'call-tree',
                                            [
                                              veImpression('Toolbar', undefined,
                                                           [
                                                             veImpression('Toggle', 'match-case'),
                                                             veImpression('Toggle', 'regular-expression'),
                                                             veImpression('Toggle', 'match-whole-word'),
                                                             veImpression('TextField', 'filter'),
                                                             veImpression('DropDown', 'timeline-tree-group-by'),
                                                           ]),
                                              veImpression('TableHeader: self'),
                                              veImpression('TableHeader: total'),
                                              veImpression('TableHeader: activity'),
                                              veImpression('TableRow', undefined,
                                                           [
                                                             veImpression('TableCell: self'),
                                                             veImpression('TableCell: total'),
                                                             veImpression('TableCell: activity'),
                                                           ]),
                                            ]),
                             ],
                             ),
                       ],
                       'Panel: timeline');
}

export async function setFilter(devToolsPage: DevToolsPage, filter: string): Promise<void> {
  const filterBoxElement = await devToolsPage.click(FILTER_TEXTBOX_SELECTOR);
  await filterBoxElement.type(filter);
  await expectVeEvents(
      devToolsPage, [veChange(''), veImpression('Action', 'clear')],
      'Panel: timeline > Section: timeline.flame-chart-view > Pane: bottom-up > Toolbar > TextField: filter');
}

export async function toggleCaseSensitive(devToolsPage: DevToolsPage): Promise<void> {
  const matchCaseButton = await devToolsPage.waitForAria('Match case');
  await matchCaseButton.click();
  await expectVeEvents(
      devToolsPage,
      [veClick(
          'Panel: timeline > Section: timeline.flame-chart-view > Pane: bottom-up > Toolbar > Toggle: match-case')],
      undefined);
}

export async function toggleRegExButtonBottomUp(devToolsPage: DevToolsPage): Promise<void> {
  const timelineTree = await devToolsPage.waitFor('.timeline-tree-view');
  const regexButton = await devToolsPage.waitForAria('Use regular expression', timelineTree);
  await regexButton.click();
  await expectVeEvents(
      devToolsPage,
      [
        veClick(
            'Panel: timeline > Section: timeline.flame-chart-view > Pane: bottom-up > Toolbar > Toggle: regular-expression'),
      ],
      undefined);
}

export async function toggleMatchWholeWordButtonBottomUp(devToolsPage: DevToolsPage): Promise<void> {
  const wholeWordButton = await devToolsPage.waitForAria('Match whole word');
  await wholeWordButton.click();
  await expectVeEvents(
      devToolsPage,
      [veClick(
          'Panel: timeline > Section: timeline.flame-chart-view > Pane: bottom-up > Toolbar > Toggle: match-whole-word')],
      undefined);
}

export async function startRecording(devToolsPage: DevToolsPage): Promise<void> {
  await devToolsPage.click(CLEAR_BUTTON_SELECTOR);
  await devToolsPage.click(RECORD_BUTTON_SELECTOR);

  // Wait for the button to turn to its stop state.
  await devToolsPage.waitFor(STOP_BUTTON_SELECTOR);
  await expectVeEvents(devToolsPage,
                       [veClick('Toolbar > Toggle: timeline.toggle-recording'), veImpressionForStatusDialog()],
                       'Panel: timeline');
}

/**
 * Increases the timeout for the tests in the given context.
 * Useful for performance as tests that import or record a trace often get over the default timeout on slower bots.
 * Note that in e2e this can only be used on a `describe`, not an
 * `it`, hence why the type of the argument is `Mocha.Suite`
 */
export function increaseTimeoutForPerfPanel(context: Mocha.Suite): void {
  // If the timeout is 0, then we are in debug mode, and don't want to override
  // that.
  if (context.timeout()) {
    context.timeout(30_000);
  }
}
/**
 * @param checkHasActiveTrace Usually this only required for enhanced traces
 */
export async function loadTraceAndWaitToFullyRender(
    devToolsPage: DevToolsPage,
    initiateTraceLoadCb: () => Promise<unknown>,
    checkHasActiveTrace = false,
    ): Promise<number> {
  const panelElement = await devToolsPage.waitFor('.widget.panel.timeline');
  const [, traceLoadedData] = await Promise.all([
    initiateTraceLoadCb(),
    panelElement.evaluate(
        (el, checkPanelState) => {
          return new Promise<number>(async res => {
            // Set-up the event listener first to prevent further
            // race conditions.
            el.addEventListener('traceload', e => {
              const ev = e as Timeline.BenchmarkEvents.TraceLoadEvent;
              res(ev.duration);
            }, {once: true});
            if (checkPanelState) {
              // @ts-expect-error This is loaded inside the new DevTools page.
              const TimelineModule = await import('./panels/timeline/timeline.js');
              if (TimelineModule.TimelinePanel.TimelinePanel.instance().hasActiveTrace()) {
                res(-1);
              }
            }
          });
        },
        checkHasActiveTrace),
  ]);

  // There's a lot of scheduling/waiting in the Timeline panel's rendering stack
  // currently. Some events are fired, some things are debounced, some things wait
  // for the RenderCoordinator to update. So let's give all that plenty of time to
  // happen.
  await devToolsPage.timeout(200);
  await devToolsPage.raf();
  await devToolsPage.raf();

  return traceLoadedData;
}

export async function reloadAndRecord(devToolsPage: DevToolsPage): Promise<void> {
  await loadTraceAndWaitToFullyRender(devToolsPage, () => devToolsPage.click(RELOAD_AND_RECORD_BUTTON_SELECTOR));
  await expectVeEvents(devToolsPage,
                       [veClick('Toolbar > Action: timeline.record-reload'), veImpressionForStatusDialog()],
                       'Panel: timeline');
}

export async function stopRecording(devToolsPage: DevToolsPage): Promise<void> {
  await loadTraceAndWaitToFullyRender(devToolsPage, () => devToolsPage.click(STOP_BUTTON_SELECTOR));
  await expectVeEvents(devToolsPage,
                       [
                         veClick('Toolbar > Toggle: timeline.toggle-recording'),
                         veResize('Dialog: timeline-status'),
                       ],
                       'Panel: timeline');
}

export async function getTotalTimeFromSummary(devToolsPage: DevToolsPage): Promise<number> {
  const minCategories = 2;
  const categoryValues = await devToolsPage.waitForMany('.category-value', minCategories);

  const totalVal = categoryValues[categoryValues.length - 1];
  const totalText = await totalVal.evaluate(node => node.textContent as string);
  return parseInt(totalText, 10);
}

export async function getTotalTimeFromPie(devToolsPage: DevToolsPage): Promise<number> {
  const pieChartTotal = await devToolsPage.waitFor('.pie-chart-total');
  const totalText = await pieChartTotal.evaluate(node => node.textContent as string);
  return parseInt(totalText, 10);
}

export async function retrieveSelectedAndExpandedActivityItems(frontend: puppeteer.Page): Promise<string[]> {
  const treeItems = await frontend.$$('.expanded > td.activity-column,.selected > td.activity-column');
  const tree = [];
  for (const item of treeItems) {
    tree.push(await frontend.evaluate(el => el.innerText.split('\n')[0], item));
  }

  return tree;
}

export async function navigateToSelectorStatsTab(devToolsPage: DevToolsPage): Promise<void> {
  await devToolsPage.click(SELECTOR_STATS_SELECTOR);
  await devToolsPage.waitFor('#tab-selector-stats.selected');
  await expectVeEvents(devToolsPage,
                       [
                         veClick('Toolbar: sidebar > PanelTabHeader: selector-stats'),
                         veImpression('Pane', 'selector-stats',
                                      [
                                        veImpression('TableHeader', 'elapsed-us'),
                                        veImpression('TableHeader', 'match-attempts'),
                                        veImpression('TableHeader', 'match-count'),
                                        veImpression('TableHeader', 'reject-percentage'),
                                        veImpression('TableHeader', 'selector'),
                                        veImpression('TableHeader', 'style-sheet-id'),
                                        veImpression('TableHeader', 'invalidation-count'),
                                        veImpression('TableRow', undefined, [veImpression('TableCell', 'elapsed-us')]),
                                      ]),
                       ],
                       'Panel: timeline > Section: timeline.flame-chart-view');
}

export async function selectRecalculateStylesEvent(devToolsPage: DevToolsPage): Promise<boolean> {
  await searchForComponent(devToolsPage, RECALCULATE_STYLE_TITLE);
  const title = await devToolsPage.$('.timeline-details-chip-title');
  if (!title) {
    return false;
  }
  const titleText = await title.evaluate(x => x.textContent);
  return titleText === RECALCULATE_STYLE_TITLE;
}

export async function enableCSSSelectorStats(devToolsPage: DevToolsPage): Promise<void> {
  const timelineSettingsPane = await devToolsPage.waitFor(TIMELINE_SETTINGS_PANE);
  if (await timelineSettingsPane.isHidden()) {
    await openCaptureSettings(devToolsPage, TIMELINE_SETTINGS_PANE);
  }

  // Wait for the checkbox to load
  const toggle = await devToolsPage.waitForElementWithTextContent(CSS_SELECTOR_STATS_TITLE) as
      puppeteer.ElementHandle<HTMLInputElement>;
  await devToolsPage.waitForFunction(() => toggle.evaluate(e => {
    if (e.disabled) {
      return false;
    }
    if (!e.checked) {
      e.click();
    }
    return true;
  }));
  await expectVeEvents(
      devToolsPage,
      [veChange('Panel: timeline > Pane: timeline-settings-pane > Toggle: timeline-capture-selector-stats')],
      undefined);
}

export function veImpressionForPerformancePanel(): {
  impressions: string[],
} {
  return veImpression('Panel', 'timeline', [
    veImpression(
        'Toolbar', undefined,
        [
          veImpression('Toggle', 'timeline.toggle-recording'),
          veImpression('Action', 'timeline.record-reload'),
          veImpression('Action', 'timeline.clear'),
          veImpression('Action', 'timeline.load-from-file'),
          veImpression('DropDown', 'history'),
          veImpression('Toggle', 'timeline-show-screenshots'),
          veImpression('Toggle', 'timeline-show-memory'),
          veImpression('Action', 'components.collect-garbage'),
        ]),
    veImpression('Action', 'timeline.toggle-recording'),
    veImpression('Action', 'timeline.record-reload'),
    veImpression('DropDown', 'cpu-throttling'),
    veImpression('DropDown', 'network-conditions'),
  ]);
}

function veImpressionForStatusDialog() {
  return veImpression('Dialog', 'timeline-status');
}

export async function uploadTraceFile(devToolsPage: DevToolsPage, tracePath: string): Promise<number> {
  const uploadProfileHandle = await devToolsPage.waitFor('input[type=file]');
  const testTrace = path.join(GEN_DIR, tracePath);
  if (!fs.existsSync(testTrace)) {
    throw new Error(`Test trace file not found: ${testTrace}`);
  }

  return await loadTraceAndWaitToFullyRender(devToolsPage, () => uploadProfileHandle.uploadFile(testTrace));
}
