// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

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
