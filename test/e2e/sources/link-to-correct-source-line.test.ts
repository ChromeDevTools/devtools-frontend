// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {step} from '../../shared/helper.js';
import {describe, it} from '../conductor/mocha-interface.js';
import {
  focusConsolePrompt,
  navigateToConsoleTab,
  typeIntoConsoleAndWaitForResult,
} from '../helpers/console-helpers.js';
import {openSoftContextMenuAndClickOnItem} from '../helpers/context-menu-helpers.js';
import {expandIssue, navigateToIssuesTab, revealViolatingSourcesLines} from '../helpers/issues-helpers.js';
import {
  getOpenSources,
  getToolbarText,
  openSourcesPanel,
  SourceFileEvents,
  waitForHighlightedLine,
  waitForSourceFiles,
} from '../helpers/sources-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

describe('The Issues tab', () => {
  it('should highlight the blocked inline <script> in the Sources panel when the link is clicked',
     async ({devToolsPage, inspectedPage}) => {
       await inspectedPage.goToResource('sources/csp-blocked-inline-script.html');

       await navigateToIssuesTab(devToolsPage);
       await expandIssue(devToolsPage);
       await revealViolatingSourcesLines(devToolsPage);

       await waitForHighlightedLine(devToolsPage, 8);
     });

  it('should highlight the blocked eval call in the Sources panel when the link is clicked',
     async ({devToolsPage, inspectedPage}) => {
       await inspectedPage.goToResource('sources/csp-blocked-eval.html');

       await navigateToIssuesTab(devToolsPage);
       await expandIssue(devToolsPage);
       await revealViolatingSourcesLines(devToolsPage);

       await waitForHighlightedLine(devToolsPage, 8);
     });
});

describe('Show function definition', () => {
  it('jumps to the correct function definition line in Sources from Console', async ({devToolsPage, inspectedPage}) => {
    await inspectedPage.goToResource('empty.html');
    await openSourcesPanel(devToolsPage);

    const scriptText = [
      ...Array.from({length: 17}, (_, i) => `// padding line ${i + 1}`),
      '      function jumpToMe()',
      '      {',
      '          var result = 12345;',
      '          return window.foo || result;',
      '      }',
      '//# sourceURL=show-function-definition.js',
    ].join('\n');

    await waitForSourceFiles(devToolsPage, SourceFileEvents.ADDED_TO_SOURCE_TREE,
                             files => files.some(f => f.endsWith('/show-function-definition.js')), async () => {
                               await inspectedPage.evaluate(text => {
                                 const scriptElement = document.createElement('script');
                                 scriptElement.textContent = text;
                                 document.head.appendChild(scriptElement);
                               }, scriptText);
                             });

    await navigateToConsoleTab(devToolsPage);
    await focusConsolePrompt(devToolsPage);
    await typeIntoConsoleAndWaitForResult(devToolsPage, 'jumpToMe');

    const renderedMessages = await devToolsPage.waitForFunction(async () => {
      return await devToolsPage.evaluate(() => {
        const commandText = document.querySelector('.console-user-command .source-code')?.deepTextContent();
        const functionText =
            document.querySelector('.console-user-command-result .object-value-function.linkified')?.deepTextContent();
        return commandText && functionText?.includes('jumpToMe') ? {commandText, functionText} : undefined;
      });
    });

    assert.deepEqual(renderedMessages, {
      commandText: 'jumpToMe',
      functionText: [
        'ƒ jumpToMe()',
        '      {',
        '          var result = 12345;',
        '          return window.foo || result;',
        '      }',
      ].join('\n'),
    });

    await openSoftContextMenuAndClickOnItem(
        devToolsPage, '.console-user-command-result .object-value-function.linkified', 'Show function definition');

    await devToolsPage.waitFor('[aria-label="show-function-definition.js"][aria-selected="true"]');
    assert.deepEqual(await getOpenSources(devToolsPage), ['show-function-definition.js']);
    await waitForHighlightedLine(devToolsPage, 18);
    await devToolsPage.waitForFunction(async () => {
      const toolbarText = await getToolbarText(devToolsPage);
      return toolbarText.includes('Line 18, column 24');
    });
    const highlightedText = await devToolsPage.getTextContent('.cm-highlightedLine');
    assert.strictEqual(highlightedText, '      function jumpToMe()');
  });
});

const GENERATOR_TEST_SCRIPT = [
  'function forward(iter, step) {',
  '  while (step-- > 0) {',
  '    iter.next();',
  '  }',
  '  return iter;',
  '}',
  '',
  'function* gen() {',
  '  yield 1;',
  '  yield 2;',
  '  yield 3;',
  '}',
  '',
  'var iterNotStarted = gen();',
  'var iterSuspended1 = forward(gen(), 1);',
  'var iterSuspended2 = forward(gen(), 2);',
  'var iterSuspended3 = forward(gen(), 3);',
  'var iterClosed = forward(gen(), 4);',
  '//# sourceURL=show-generator-location.js',
].join('\n');

async function verifyGeneratorLocation(
    devToolsPage: DevToolsPage,
    inspectedPage: InspectedPage,
    variableName: string,
    expectedLine: number,
    expectedColumn: number,
    ): Promise<void> {
  await navigateToConsoleTab(devToolsPage);
  await devToolsPage.click('[aria-label="Clear console"]');
  await devToolsPage.waitForNone('.console-message-wrapper');
  await inspectedPage.evaluate(`console.log(${variableName});`);

  const section = await devToolsPage.waitFor('.console-view-object-properties-section');
  await devToolsPage.click('li.object-properties-section-root-element', {root: section});

  const locationRow =
      await devToolsPage.waitFor('li[data-object-property-name-for-test="[[GeneratorLocation]]"]', section);
  const linkText = await devToolsPage.waitForFunction(async () => {
    const button = await devToolsPage.$('button.devtools-link', locationRow);
    const text = await button?.evaluate(node => node.textContent?.trim());
    return text?.startsWith('show-generator-location.js:') ? text : undefined;
  });
  assert.strictEqual(linkText, `show-generator-location.js:${expectedLine}`);

  await devToolsPage.click('button.devtools-link', {root: locationRow});

  await devToolsPage.waitFor('[aria-label="show-generator-location.js"][aria-selected="true"]');
  const openSources = await devToolsPage.waitForFunction(async () => {
    const sources = await getOpenSources(devToolsPage);
    return sources.length > 0 ? sources : undefined;
  });
  assert.deepEqual(openSources, ['show-generator-location.js']);
  await waitForHighlightedLine(devToolsPage, expectedLine);
  const cursorPosition = await devToolsPage.waitForFunction(async () => {
    const text = await getToolbarText(devToolsPage);
    const entry = text.find(item => item.startsWith('Line '));
    return entry?.startsWith(`Line ${expectedLine},`) ? entry : undefined;
  });
  assert.strictEqual(cursorPosition, `Line ${expectedLine}, column ${expectedColumn}`);
}

describe('Generator location in Console', function() {
  if (this.timeout() !== 0) {
    this.timeout(30_000);
  }

  it('reveals generator header and yield statements from [[GeneratorLocation]]',
     async ({devToolsPage, inspectedPage}) => {
       await inspectedPage.goToResource('empty.html');
       await navigateToConsoleTab(devToolsPage);
       await inspectedPage.evaluate(GENERATOR_TEST_SCRIPT);

       const cases = [
         {name: 'iterNotStarted', line: 8, column: 14},
         {name: 'iterSuspended1', line: 9, column: 3},
         {name: 'iterSuspended2', line: 10, column: 3},
         {name: 'iterSuspended3', line: 11, column: 3},
         {name: 'iterClosed', line: 8, column: 14},
       ];
       for (const {name, line, column} of cases) {
         await step(name, async () => {
           await verifyGeneratorLocation(devToolsPage, inspectedPage, name, line, column);
         });
       }
     });
});
