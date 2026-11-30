// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  ELEMENTS_PANEL_SELECTOR,
  getStyleRule,
  goToResourceAndWaitForStyleSection,
  SECTION_SUBTITLE_SELECTOR,
  STYLE_PROPERTIES_SELECTOR,
} from '../helpers/elements-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';

async function waitForStyleRuleProperties(selector: string, expected: {properties: string[], subtitle: string},
                                          devToolsPage: DevToolsPage) {
  const expectedProperties = expected.properties.toSorted();
  await devToolsPage.waitForFunction(async () => {
    const rule = await getStyleRule(devToolsPage, selector);
    const propertyElements = await devToolsPage.$$(STYLE_PROPERTIES_SELECTOR, rule);
    if (propertyElements.length !== expectedProperties.length) {
      return false;
    }
    const properties = (await Promise.all(propertyElements.map(e => e.evaluate(e => e.textContent)))).toSorted();
    if (!properties.every((property, i) => property === expectedProperties[i])) {
      return false;
    }
    const subtitleElement = await devToolsPage.$(SECTION_SUBTITLE_SELECTOR, rule);
    return (await subtitleElement?.evaluate(e => e.textContent)) === expected.subtitle;
  });
}

describe('The styles pane', () => {
  it('shows syntax mismatches as invalid properties', async ({devToolsPage, inspectedPage}) => {
    await goToResourceAndWaitForStyleSection(devToolsPage, inspectedPage, 'elements/at-property.html');
    await devToolsPage.waitFor('.invalid-property-value:has(> [aria-label="CSS property name: --my-color"])');
  });

  it('shows a parser error message popover on syntax mismatches', async ({devToolsPage, inspectedPage}) => {
    await goToResourceAndWaitForStyleSection(devToolsPage, inspectedPage, 'elements/at-property.html');
    await devToolsPage.hover(
        '.invalid-property-value:has(> [aria-label="CSS property name: --my-color"]) .exclamation-mark');

    const popover = await devToolsPage.waitFor(':popover-open .css-variable-parser-error');
    const firstSection = await devToolsPage.waitFor('.variable-value-popup-wrapper', popover);
    const popoverContents = await firstSection.evaluate(e => e.deepInnerText());

    assert.deepEqual(popoverContents, 'Invalid property value, expected type "<color>"\nView registered property');
  });

  it('shows registered properties', async ({devToolsPage, inspectedPage}) => {
    await goToResourceAndWaitForStyleSection(devToolsPage, inspectedPage, 'elements/at-property.html');
    await waitForStyleRuleProperties('--my-color', {
      properties: ['    inherits: false;', '    initial-value: red;', '    syntax: "<color>";'],
      subtitle: '<style>',
    },
                                     devToolsPage);
    await waitForStyleRuleProperties('--my-color2', {
      properties: ['    inherits: false;', '    initial-value: #c0ffee;', '    syntax: "<color>";'],
      subtitle: '<style>',
    },
                                     devToolsPage);
    await waitForStyleRuleProperties('--my-cssom-color', {
      properties: ['    inherits: false;', '    initial-value: orange;', '    syntax: "<color>";'],
      subtitle: 'CSS.registerProperty',
    },
                                     devToolsPage);
  });

  it('shows a foldable @property section when there are 5 or less registered properties',
     async ({devToolsPage, inspectedPage}) => {
       await goToResourceAndWaitForStyleSection(devToolsPage, inspectedPage, 'elements/at-property.html');

       const stylesPane = await devToolsPage.waitFor('div.styles-pane');
       {
         const section = await devToolsPage.waitForElementWithTextContent('@property', stylesPane);
         assert.deepEqual(await section.evaluate(e => e.ariaExpanded), 'true');
         const rule = await getStyleRule(devToolsPage, '--my-color');
         assert.isTrue(await rule.evaluate(e => !e.classList.contains('hidden')));
       }

       {
         const section = await devToolsPage.click('pierceShadowText/@property', {root: stylesPane});
         await devToolsPage.waitForFunction(async () => 'false' === await section.evaluate(e => e.ariaExpanded));
         const rule = await getStyleRule(devToolsPage, '--my-color');
         await devToolsPage.waitForFunction(() => rule.evaluate(e => e.classList.contains('hidden')));
       }
     });

  it('shows a collapsed @property section when there are more than 5 registered properties',
     async ({devToolsPage, inspectedPage}) => {
       await goToResourceAndWaitForStyleSection(devToolsPage, inspectedPage, 'elements/at-property.html');

       // Add some properties to go above the threshold
       await inspectedPage.evaluate(() => {
         for (let n = 0; n < 5; ++n) {
           CSS.registerProperty({name: `--custom-prop-${n}`, inherits: false, syntax: '<length>', initialValue: '0px'});
         }
       });

       await devToolsPage.reload();

       const stylesPane = await devToolsPage.waitFor('div.styles-pane');
       {
         const section = await devToolsPage.waitForElementWithTextContent('@property', stylesPane);
         assert.deepEqual(await section.evaluate(e => e.ariaExpanded), 'false');
         // Pick the style rule added last to ensure the sections are fully drawn
         const rule = await getStyleRule(devToolsPage, '--custom-prop-4');
         assert.isTrue(await rule.evaluate(e => e.classList.contains('hidden')));
       }

       await devToolsPage.waitForFunction(async () => {
         const section = await devToolsPage.click('pierceShadowText/@property', {root: stylesPane});
         await devToolsPage.waitForFunction(async () => 'true' === await section.evaluate(e => e.ariaExpanded));
         const rule = await getStyleRule(devToolsPage, '--custom-prop-4');
         return await rule.evaluate(e => !e.classList.contains('hidden'));
       });
     });

  it('shows registration information in a variable popover', async ({devToolsPage, inspectedPage}) => {
    async function hoverVariable(label: string, devToolsPage: DevToolsPage) {
      const isValue = label.startsWith('var(');
      if (isValue) {
        const prop = await devToolsPage.waitForAria(`CSS property value: ${label}`);
        await devToolsPage.hover('.link-swatch-link', {root: prop});
      } else {
        await devToolsPage.hover(`aria/CSS property name: ${label}`);
      }

      const popover = await devToolsPage.waitFor(':popover-open .css-variable-value-view');
      const popoverContents = await popover.evaluate(e => {
        return e.deepInnerText();
      });

      await devToolsPage.hover(ELEMENTS_PANEL_SELECTOR);
      await devToolsPage.waitForNone(':popover-open .css-variable-value-view');

      return popoverContents;
    }
    await goToResourceAndWaitForStyleSection(devToolsPage, inspectedPage, 'elements/at-property.html');

    assert.strictEqual(
        await hoverVariable('var(--my-cssom-color)', devToolsPage),
        'orange\nsyntax: "<color>"\ninherits: false\ninitial-value: orange\nView registered property');

    assert.strictEqual(
        await hoverVariable('--my-color', devToolsPage),
        'red\nsyntax: "<color>"\ninherits: false\ninitial-value: red\nView registered property');
    assert.strictEqual(
        await hoverVariable('var(--my-color)', devToolsPage),
        'red\nsyntax: "<color>"\ninherits: false\ninitial-value: red\nView registered property');

    assert.strictEqual(
        await hoverVariable('--my-color2', devToolsPage),
        'gray\nsyntax: "<color>"\ninherits: false\ninitial-value: #c0ffee\nView registered property');
    assert.strictEqual(
        await hoverVariable('var(--my-color2)', devToolsPage),
        'gray\nsyntax: "<color>"\ninherits: false\ninitial-value: #c0ffee\nView registered property');

    assert.strictEqual(await hoverVariable('--my-other-color', devToolsPage), 'green');
    assert.strictEqual(await hoverVariable('var(--my-other-color)', devToolsPage), 'green');
  });
});
