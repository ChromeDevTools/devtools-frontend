// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import type * as puppeteer from 'puppeteer-core';

import {describe, it} from '../conductor/mocha-interface.js';
import {waitForDomNodeToBeVisible} from '../helpers/elements-helpers.js';
import {
  openDeviceToolbar,
  selectDevice,
  selectEdit,
  selectTestDevice,
  selectZoomLevel,
  waitForZoom,
} from '../helpers/emulation-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

const ADD_DEVICE_BUTTON_SELECTOR = '#custom-device-add-button';
const FOCUSED_DEVICE_NAME_FIELD_SELECTOR = '#custom-device-name-field:focus';
const EDITOR_ADD_BUTTON_SELECTOR = '.editor-buttons > devtools-button:nth-of-type(2)';
const UA_INPUT_SELECTOR = 'input[aria-label="User agent string"]';
const FULL_BROWSER_VERSION_INPUT_SELECTOR = 'input[placeholder="Full browser version (e.g. 87.0.4280.88)"]';

interface NavigatorWithUserAgentData extends Navigator {
  userAgentData?: {
    getHighEntropyValues(hints: string[]): Promise<{uaFullVersion?: string}>,
  };
}

async function elementTextContent(element: puppeteer.ElementHandle): Promise<string> {
  return await element.evaluate(node => node.textContent || '');
}

async function readDumpResults(inspectedPage: InspectedPage,
                               selectors: string[]): Promise<Record<string, string|null>> {
  return await inspectedPage.evaluate((ids: string[]) => {
    const results: Record<string, string|null> = {};
    for (const selector of ids) {
      const element = document.querySelector(selector);
      results[selector] = element ? (element.textContent || '') : null;
    }
    return results;
  }, selectors);
}

async function setInputValue(selector: string, value: string, devToolsPage: DevToolsPage): Promise<void> {
  const input = await devToolsPage.waitFor(selector);
  await input.focus();
  await input.evaluate((element, newValue) => {
    (element as HTMLInputElement).value = newValue;
    element.dispatchEvent(new Event('input', {bubbles: true}));
  }, value);
}

async function waitForUserAgentOverride(expectedUserAgent: string, expectedFullVersion: string,
                                        inspectedPage: InspectedPage): Promise<void> {
  await inspectedPage.waitForStrictEqual(expectedUserAgent, () => inspectedPage.evaluate(() => navigator.userAgent));
  await inspectedPage.waitForStrictEqual(expectedFullVersion, () => inspectedPage.evaluate(async () => {
    const userAgentData = (navigator as NavigatorWithUserAgentData).userAgentData;
    const values = await userAgentData?.getHighEntropyValues(['uaFullVersion']);
    return values?.uaFullVersion;
  }));
}

describe('Custom devices', () => {
  async function navigateAndOpeDeviceToolbar(devToolsPage: DevToolsPage, inspectedPage: InspectedPage) {
    await inspectedPage.goToResource('emulation/custom-ua-ch.html');
    await devToolsPage.waitFor('.tabbed-pane-left-toolbar');
    await openDeviceToolbar(devToolsPage, inspectedPage);
  }

  it('can add and then edit a custom device with UA-CH emulation', async ({devToolsPage, inspectedPage}) => {
    await navigateAndOpeDeviceToolbar(devToolsPage, inspectedPage);
    await selectEdit(devToolsPage);
    await devToolsPage.click(ADD_DEVICE_BUTTON_SELECTOR);
    await devToolsPage.waitFor(FOCUSED_DEVICE_NAME_FIELD_SELECTOR);
    await devToolsPage.pasteText('Test device');

    await devToolsPage.tabForward();  // Focus width.
    await devToolsPage.tabForward();  // Focus height.
    await devToolsPage.tabForward();  // Focus DPR.
    await devToolsPage.pasteText('1.0');

    await setInputValue(UA_INPUT_SELECTOR, 'Test device browser 1.0', devToolsPage);

    await devToolsPage.tabForward();  // Focus device type.
    await devToolsPage.tabForward();  // Focus folder.
    await devToolsPage.pressKey('Enter');
    await devToolsPage.waitFor('#form-container:not(.hide-container)');

    await devToolsPage.tabForward();  // Focus info icon
    await devToolsPage.tabForward();  // Focus help button
    await devToolsPage.tabForward();  // Focus brand browser.
    await devToolsPage.pasteText('Test browser');

    await devToolsPage.tabForward();  // Focus brand version.
    await devToolsPage.pasteText('1.0');

    await devToolsPage.tabForward();  // Focus delete button.
    await devToolsPage.tabForward();  // Focus Add brand button.
    await devToolsPage.pressKey('Space');
    await devToolsPage.waitFor('#ua-brand-2-input:focus');

    await devToolsPage.pasteText('Friendly Dragon');
    await devToolsPage.tabForward();  //  Focus second row brand version.
    await devToolsPage.pasteText('1.1');

    await devToolsPage.tabForward();  // Focus second row delete button.
    await devToolsPage.tabForward();  // Focus Add brand button.

    await devToolsPage.tabForward();  // focus full-version-list brand
    await devToolsPage.pasteText('Ready Rover');

    await devToolsPage.tabForward();  // focus full-version-list brand version
    await devToolsPage.pasteText('2.4.9');

    await devToolsPage.tabForward();  // focus delete full-version-list brand button
    await devToolsPage.tabForward();  // focus add full-version-list brand button
    await devToolsPage.tabForward();  // Focus full version.
    await devToolsPage.pasteText('1.1.2345');

    // Focus on form factors checkbox
    for (let i = 0; i < 7; ++i) {
      await devToolsPage.tabForward();
      // Enable form factors Desktop and XR
      if (i === 0 || i === 4) {
        await devToolsPage.pressKey('Space');
      }
    }

    await devToolsPage.tabForward();  // Focus platform.
    await devToolsPage.pasteText('Cyborg');

    await devToolsPage.tabForward();  // Focus platform version.
    await devToolsPage.pasteText('C-1');

    await devToolsPage.tabForward();  // Focus architecture.
    await devToolsPage.pasteText('Bipedal');

    await devToolsPage.tabForward();  // Focus device model.
    await devToolsPage.pasteText('C-1-Gardener');

    await devToolsPage.tabForward();  // Focus cancel button.
    await devToolsPage.tabForward();  // Focus add button.

    const addDevToolsButton = await devToolsPage.waitFor('.editor-buttons devtools-button:nth-of-type(2)');
    const addButton = await addDevToolsButton.waitForSelector('>>> button:focus');
    assert.isNotNull(addButton);  // Check that the devtools-buttons is focus

    const finishAddText = await elementTextContent(addDevToolsButton);
    assert.strictEqual(finishAddText, 'Add');
    await devToolsPage.click('.editor-buttons devtools-button:nth-of-type(2)');

    // Select the device in the menu.
    await selectTestDevice(devToolsPage);
    await waitForUserAgentOverride('Test device browser 1.0', '1.1.2345', inspectedPage);

    // Reload the test page, and verify things working.
    await inspectedPage.reload();

    const baseExpected = {
      '#res-ua': 'Test device browser 1.0',
      '#res-mobile': 'true',
      '#res-num-brands': '2',
      '#res-brand-0-name': 'Test browser',
      '#res-brand-0-version': '1.0',
      '#res-brand-1-name': 'Friendly Dragon',
      '#res-brand-1-version': '1.1',
      '#res-platform': 'Cyborg',
      '#res-platform-version': 'C-1',
      '#res-architecture': 'Bipedal',
      '#res-model': 'C-1-Gardener',
      '#res-num-full-version-list': '1',
      '#res-full-version-list-0-name': 'Ready Rover',
      '#res-full-version-list-0-version': '2.4.9',
    };

    await waitForDomNodeToBeVisible(inspectedPage, '#res-dump-done');
    const expectedFirst = {
      ...baseExpected,
      '#res-ua-full-version': '1.1.2345',
      '#res-num-form-factors': '2',
      '#res-form-factors-0': 'Desktop',
      '#res-form-factors-1': 'XR',
    };
    assert.deepEqual(await readDumpResults(inspectedPage, Object.keys(expectedFirst)), expectedFirst);

    // Focus the first item in the device list, which should be the custom entry,
    // and then click the edit button that should appear.
    const firstDevice = await devToolsPage.waitFor('.devices-list-item');
    await firstDevice.focus();

    const editButton = await devToolsPage.waitForAria('Edit');
    await editButton.click();

    // Make sure the device name field is what's focused.
    await devToolsPage.waitFor(FOCUSED_DEVICE_NAME_FIELD_SELECTOR);
    await devToolsPage.waitFor('devtools-checkbox[value="Desktop"][checked]');

    await setInputValue(FULL_BROWSER_VERSION_INPUT_SELECTOR, '1.1.5', devToolsPage);

    // Move to form factor Desktop checkbox, uncheck it.
    await devToolsPage.tabForward();
    await devToolsPage.pressKey('Space');

    // Save the changes.
    await devToolsPage.pressKey('Enter');
    await waitForUserAgentOverride('Test device browser 1.0', '1.1.5', inspectedPage);

    // Reload the test page, and verify things working.
    await inspectedPage.reload();

    await waitForDomNodeToBeVisible(inspectedPage, '#res-dump-done');
    const expectedSecond = {
      ...baseExpected,
      '#res-ua-full-version': '1.1.5',
      '#res-num-form-factors': '1',
      '#res-form-factors-0': 'XR',
    };
    assert.deepEqual(await readDumpResults(inspectedPage, Object.keys(expectedSecond)), expectedSecond);
  });

  it('can add and properly display a device with a custom resolution', async ({devToolsPage, inspectedPage}) => {
    await navigateAndOpeDeviceToolbar(devToolsPage, inspectedPage);
    await selectEdit(devToolsPage);
    await devToolsPage.click(ADD_DEVICE_BUTTON_SELECTOR);
    await devToolsPage.waitFor(FOCUSED_DEVICE_NAME_FIELD_SELECTOR);
    await devToolsPage.typeText('Prime numbers');

    await devToolsPage.tabForward();  // Focus width.
    await devToolsPage.typeText('863');
    await devToolsPage.tabForward();  // Focus height.
    await devToolsPage.typeText('1223');
    await devToolsPage.tabForward();  // Focus DPR.
    await devToolsPage.typeText('1.0');
    await setInputValue(UA_INPUT_SELECTOR, 'Test device browser 1.0', devToolsPage);

    const finishAdd = await devToolsPage.waitFor(EDITOR_ADD_BUTTON_SELECTOR);
    const finishAddText = await elementTextContent(finishAdd);
    assert.strictEqual(finishAddText, 'Add');
    await devToolsPage.click(EDITOR_ADD_BUTTON_SELECTOR);
    await devToolsPage.waitForNone(FOCUSED_DEVICE_NAME_FIELD_SELECTOR);

    // Select the device in the menu.
    await selectDevice(devToolsPage, 'Prime numbers');

    // Check fit-to-window text is selected.
    await waitForZoom(devToolsPage, 'Fit to window');

    // Select 100%.
    await selectZoomLevel(devToolsPage, '100%');
    await waitForZoom(devToolsPage, '100%');
  });

  it('shows an error if the pixel ratio is not a number', async ({devToolsPage, inspectedPage}) => {
    await navigateAndOpeDeviceToolbar(devToolsPage, inspectedPage);
    await selectEdit(devToolsPage);
    await devToolsPage.click(ADD_DEVICE_BUTTON_SELECTOR);
    await devToolsPage.waitFor(FOCUSED_DEVICE_NAME_FIELD_SELECTOR);
    await devToolsPage.typeText('Prime numbers');

    await devToolsPage.tabForward();  // Focus width.
    await devToolsPage.typeText('700');
    await devToolsPage.tabForward();  // Focus height.
    await devToolsPage.typeText('400');
    await devToolsPage.tabForward();  // Focus DPR.
    await devToolsPage.typeText('zzz.213213');
    await setInputValue(UA_INPUT_SELECTOR, 'Test device browser 1.0', devToolsPage);

    const error = await devToolsPage.waitFor('.list-widget-input-validation-error');
    const errorText = await error.evaluate(element => element.textContent);
    assert.strictEqual(errorText, 'Device pixel ratio must be a number or blank');
  });
});
