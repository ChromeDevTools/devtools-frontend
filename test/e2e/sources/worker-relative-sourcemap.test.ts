// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  createSelectorsForWorkerFile,
  executionLineHighlighted,
  expandFileTree,
  getCallFrameLocations,
  getCallFrameNames,
  getOpenSources,
  type NestedFileSelector,
  openSourcesPanel,
  PAUSE_INDICATOR_SELECTOR,
  RESUME_BUTTON,
} from '../helpers/sources-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

function createSelectorsForEvalWorker(fileName: string, inspectedPage: InspectedPage) {
  const EVAL_WORKER_NAME = '#1';
  return createSelectorsForWorkerFile(inspectedPage, EVAL_WORKER_NAME, 'test/e2e/resources/sources', fileName, 1);
}

async function openNestedWorkerFile(selectors: NestedFileSelector, devToolsPage: DevToolsPage) {
  const workerFile = await expandFileTree(devToolsPage, selectors);

  return await workerFile.evaluate(node => node.textContent);
}

describe('The Sources Tab', function() {
  it('shows sources from worker\'s source maps', async ({devToolsPage, inspectedPage}) => {
    const workerSelectors = createSelectorsForEvalWorker('worker-relative-sourcemap.ts', inspectedPage);
    // Have the target load the page.
    await inspectedPage.goToResource('sources/worker-relative-sourcemap.html');

    // Locate the button for switching to the sources tab.
    await devToolsPage.click('#tab-sources');

    // Wait for the navigation panel to show up
    await devToolsPage.waitFor('.navigator-file-tree-item');

    // Check that we can expand the file tree up to the file name node.
    const worker1FileName = await openNestedWorkerFile(workerSelectors, devToolsPage);
    assert.strictEqual(worker1FileName, 'worker-relative-sourcemap.ts');
  });

  it('pauses in worker with source mapping and resolves call stack to mapped source',
     async ({devToolsPage, inspectedPage}) => {
       await inspectedPage.goToResource('empty.html');
       await openSourcesPanel(devToolsPage);

       const sourceContent = [
         'function doSomething()',
         '{',
         '    debugger;',
         '}',
         '',
         'doSomething();',
         '',
       ].join('\n');
       const sourceMap = {
         version: 3,
         file: '',
         lineCount: 1,
         mappings: 'AAAAA,QAASA,YAAW,EACpB,CACI,QADJ,CAIAA,WAAA;',
         sources: ['worker-source.js'],
         sourcesContent: [sourceContent],
         names: ['doSomething'],
       };
       const sourceMapBase64 = btoa(JSON.stringify(sourceMap));
       const workerScript = [
         'function doSomething(){debugger}doSomething();',
         '//# sourceURL=worker-compiled.js',
         `//# sourceMappingURL=data:application/json;base64,${sourceMapBase64}`,
       ].join('\n');

       await inspectedPage.evaluate(script => {
         const url = URL.createObjectURL(new Blob([script], {type: 'application/javascript'}));
         new Worker(url);
       }, workerScript);

       await devToolsPage.waitFor(PAUSE_INDICATOR_SELECTOR);
       const {names, locations} = await devToolsPage.waitForFunction(async () => {
         const names = await getCallFrameNames(devToolsPage);
         const locations = await getCallFrameLocations(devToolsPage);
         if (locations.length >= 2 &&
             locations.slice(0, 2).every(location => location.startsWith('worker-source.js:'))) {
           return {names, locations};
         }
         return undefined;
       });

       assert.deepEqual(names.slice(0, 2), ['doSomething', '(anonymous)']);
       assert.deepEqual(locations.slice(0, 2), ['worker-source.js:3', 'worker-source.js:6']);

       await devToolsPage.waitFor('.tabbed-pane-header-tab[aria-label="worker-source.js"][aria-selected="true"]');
       assert.include(await getOpenSources(devToolsPage), 'worker-source.js');

       const executionLineText = await devToolsPage.waitForFunction(async () => {
         const executionLine = await executionLineHighlighted(devToolsPage);
         const text = await executionLine.evaluate(node => node.textContent);
         return text && text !== 'function doSomething(){debugger}doSomething();' ? text : undefined;
       });
       assert.strictEqual(executionLineText, '    debugger;');

       await devToolsPage.click(RESUME_BUTTON);
       await devToolsPage.waitForNone(PAUSE_INDICATOR_SELECTOR);
     });
});
