// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  expandSelectedNodeRecursively,
  filterComputedProperties,
  focusElementsTree,
  getAllPropertiesFromComputedPane,
  getComputedPanel,
  getComputedStyleProperties,
  getContentOfComputedPane,
  navigateToSidePane,
  toggleShowAllComputedProperties,
  waitForAndClickTreeElementWithPartialText,
  waitForComputedPaneChange,
  waitForElementsComputedSection,
  waitForNumberOfComputedProperties,
  waitForPartialContentOfSelectedElementsNode,
} from '../helpers/elements-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

describe('The Computed pane', function() {
  async function openComputedPane(devToolsPage: DevToolsPage, inspectedPage: InspectedPage,
                                  resource = 'elements/simple-styled-page.html') {
    await inspectedPage.goToResource(resource);
    await navigateToSidePane(devToolsPage, 'Computed');
    await waitForElementsComputedSection(devToolsPage);
    // Note that navigating to the computed pane moved focus away from the
    // elements pane. Restore it.
    await focusElementsTree(devToolsPage);
  }

  it('can display the CSS properties of the selected element', async ({devToolsPage, inspectedPage}) => {
    await openComputedPane(devToolsPage, inspectedPage);
    // Select the H1 element and wait for the computed pane to change.
    let content = await getContentOfComputedPane(devToolsPage);
    await devToolsPage.pressKey('ArrowDown');
    await waitForComputedPaneChange(devToolsPage, content);
    await waitForElementsComputedSection(devToolsPage);

    const h1Properties = await getAllPropertiesFromComputedPane(devToolsPage);
    assert.lengthOf(h1Properties, 11, 'There should be 11 computed properties on the H1 element');

    const colorProperty = h1Properties.find(property => property?.name === 'color');
    assert.exists(colorProperty, 'H1 element should have a color computed property');
    assert.deepEqual(colorProperty, {
      name: 'color',
      value: 'rgb(255, 0, 102)',
    });

    // Select the H2 element by pressing down again.
    content = await getContentOfComputedPane(devToolsPage);
    await devToolsPage.pressKey('ArrowDown');
    await waitForComputedPaneChange(devToolsPage, content);
    await waitForElementsComputedSection(devToolsPage);

    const h2Properties = await getAllPropertiesFromComputedPane(devToolsPage);
    assert.lengthOf(h2Properties, 12, 'There should be 12 computed properties on the H2 element');

    const backgroundProperty = h2Properties.find(property => property?.name === 'background-color');
    assert.exists(backgroundProperty, 'H2 element should have a background-color computed property');
    assert.deepEqual(backgroundProperty, {
      name: 'background-color',
      value: 'rgb(255, 215, 0)',
    });
  });

  it('can display inherited CSS properties of the selected element', async ({devToolsPage, inspectedPage}) => {
    await openComputedPane(devToolsPage, inspectedPage);
    // Select the H1 element and wait for the computed pane to change.
    const content = await getContentOfComputedPane(devToolsPage);
    await devToolsPage.pressKey('ArrowDown');
    await waitForComputedPaneChange(devToolsPage, content);

    await toggleShowAllComputedProperties(devToolsPage);
    await waitForElementsComputedSection(devToolsPage);

    const getAlignContentProperty = async () => {
      const allH1Properties = await getAllPropertiesFromComputedPane(devToolsPage);
      const prop = allH1Properties.find(property => property?.name === 'align-content');
      return prop;
    };
    const alignContentProperty = await devToolsPage.waitForFunction(getAlignContentProperty);
    assert.exists(alignContentProperty, 'H1 element should display the inherited align-content computed property');
    assert.deepEqual(alignContentProperty, {
      name: 'align-content',
      value: 'normal',
    });
  });

  it('remembers which properties that are expanded when re-rendering', async ({devToolsPage, inspectedPage}) => {
    await openComputedPane(devToolsPage, inspectedPage);
    await devToolsPage.pressKey('ArrowDown');
    const computedPane = await getComputedPanel(devToolsPage);
    const findColorProperty = async (expectedValue: string) => {
      const items = await computedPane.$$('pierce/ol.tree-outline > li[role="treeitem"]');
      for (const item of items) {
        const text = await item.evaluate(el => el.textContent ?? '');
        if (text.includes('color') && text.includes(expectedValue)) {
          return item;
        }
      }
      return undefined;
    };
    const colorProperty = await devToolsPage.waitForFunction(() => findColorProperty('rgb(255, 0, 102)'));
    await colorProperty.click();
    await devToolsPage.pressKey('ArrowRight');
    const isExpandedBefore = await colorProperty.evaluate(element => element.ariaExpanded);
    assert.strictEqual(isExpandedBefore, 'true');
    await focusElementsTree(devToolsPage);
    await devToolsPage.pressKey('ArrowDown');
    const colorPropertyAfter = await devToolsPage.waitForFunction(() => findColorProperty('rgb(0, 0, 0)'));
    const isExpandedAfter = await colorPropertyAfter.evaluate(element => element.ariaExpanded);
    assert.strictEqual(isExpandedAfter, 'true');
  });

  it('allows tracing to style rules (ported layout test)', async ({devToolsPage, inspectedPage}) => {
    await openComputedPane(devToolsPage, inspectedPage, 'elements/css-styles-variables.html');
    await waitForNumberOfComputedProperties(devToolsPage, 7);
    // Filter to custom properties before enabling "Show all" so we never render
    // all inherited computed properties. Custom properties are excluded when
    // "Show all" is off, so wait for the empty state before enabling it.
    await filterComputedProperties(devToolsPage, '--');
    await waitForNumberOfComputedProperties(devToolsPage, 0);
    await toggleShowAllComputedProperties(devToolsPage);
    await waitForNumberOfComputedProperties(devToolsPage, 1);
    await focusElementsTree(devToolsPage);
    await expandSelectedNodeRecursively(devToolsPage);
    await waitForAndClickTreeElementWithPartialText(devToolsPage, 'id=\u200B"id1"');
    await waitForPartialContentOfSelectedElementsNode(devToolsPage, '"id1"');
    await waitForNumberOfComputedProperties(devToolsPage, 2);
    const computedPane = await getComputedPanel(devToolsPage);
    const items = await computedPane.$$('pierce/ol.tree-outline > li[role="treeitem"]');
    for (const item of items) {
      await item.click();
      await devToolsPage.pressKey('ArrowRight');
    }
    const expectedPropId1 = [
      {
        name: '--a',
        value: 'red',
        trace: [{
          value: 'red',
          selector: 'body',
          link: 'css-styles-variables.html:8',
        }],
      },
      {
        name: '--b',
        value: '44px',
        trace: [{
          value: '44px',
          selector: '#id1',
          link: 'css-styles-variables.html:12',
        }],
      },
    ];
    await devToolsPage.waitForFunction(
        async () => JSON.stringify(await getComputedStyleProperties(devToolsPage)) === JSON.stringify(expectedPropId1));
    await waitForAndClickTreeElementWithPartialText(devToolsPage, 'id=\u200B"id2"');
    await waitForPartialContentOfSelectedElementsNode(devToolsPage, '"id2"');
    const expectedPropId2 = [
      {
        name: '--a',
        value: 'green',
        trace: [
          {
            value: 'green',
            selector: '#id2',
            link: 'css-styles-variables.html:16',
          },
          {
            value: 'red',
            selector: 'body',
            link: 'css-styles-variables.html:8',
          },
        ],
      },
      {
        name: '--b',
        value: '44px',
        trace: [{
          value: '44px',
          selector: '#id1',
          link: 'css-styles-variables.html:12',
        }],
      },
    ];
    await devToolsPage.waitForFunction(
        async () => JSON.stringify(await getComputedStyleProperties(devToolsPage)) === JSON.stringify(expectedPropId2));
    await waitForAndClickTreeElementWithPartialText(devToolsPage, 'id=\u200B"id3"');
    await waitForPartialContentOfSelectedElementsNode(devToolsPage, '"id3"');
    const expectedPropId3 = [
      {
        name: '--a',
        value: 'green',
        trace: [
          {
            value: 'inherit',
            selector: '#id3',
            link: 'css-styles-variables.html:20',
          },
          {
            value: 'green',
            selector: '#id2',
            link: 'css-styles-variables.html:16',
          },
          {
            value: 'red',
            selector: 'body',
            link: 'css-styles-variables.html:8',
          },
        ],
      },
      {
        name: '--b',
        value: '44px',
        trace: [{
          value: '44px',
          selector: '#id1',
          link: 'css-styles-variables.html:12',
        }],
      },
    ];
    await devToolsPage.waitForFunction(
        async () => JSON.stringify(await getComputedStyleProperties(devToolsPage)) === JSON.stringify(expectedPropId3));
  });
});
