// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {navigateToApplicationTab} from '../helpers/application-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

const PAGE_RESOURCE = 'resource-tree-non-unique-url-iframe.html';

function getExpectedSidebarTree(port: number): string[] {
  const origin = `https://localhost:${port}`;
  return [
    'Application',
    '  Manifest',
    '    Identity',
    '    Presentation',
    '    Protocol handlers',
    '    Icons',
    '    Window Controls Overlay',
    '  Service workers',
    '  Storage',
    '  WebMCP',
    '  Ads',
    'Storage',
    '  Local storage',
    `    ${origin}`,
    '  Session storage',
    `    ${origin}`,
    '  Extension storage',
    '  IndexedDB',
    '    Database1',
    '  Cookies',
    `    ${origin}`,
    '  Private state tokens',
    '  Cache storage',
    '  Storage buckets',
    'Background services',
    '  Back/forward cache',
    '  Background fetch',
    '  Background sync',
    '  Bounce tracking mitigations',
    '  Notifications',
    '  Payment handler',
    '  Periodic background sync',
    '  Speculative loads',
    '    Rules',
    '    Speculations',
    '  Push messaging',
    '  Reporting API',
    '    Crash report context',
    '  Device bound sessions',
    'Frames',
    '  top',
    '    CSS',
    '      styles-non-unique-url.css',
    '    Other',
    '      favicon.ico',
    `    ${PAGE_RESOURCE}`,
  ];
}

async function readSidebarTree(devToolsPage: DevToolsPage): Promise<string[]> {
  const sidebar = await devToolsPage.waitFor('ol[aria-label="Application panel sidebar"]');
  return await sidebar.evaluate(root => {
    const lines: string[] = [];
    const dump = (ol: Element, prefix: string): void => {
      for (const child of ol.children) {
        if (child.tagName === 'LI' && !child.classList.contains('hidden')) {
          const title =
              child.querySelector('.tree-element-title')?.textContent?.trim() ?? child.textContent?.trim() ?? '';
          lines.push(prefix + title);
          const next = child.nextElementSibling;
          if (next?.tagName === 'OL' && !next.classList.contains('hidden')) {
            dump(next, prefix + '  ');
          }
        }
      }
    };
    dump(root, '');
    return lines;
  });
}

async function assertSidebarTreeAndManifestView(devToolsPage: DevToolsPage, inspectedPage: InspectedPage,
                                                expectedTree: string[]): Promise<void> {
  const origin = `https://localhost:${inspectedPage.serverPort}`;
  const tree = await devToolsPage.waitForFunction(async () => {
    const current = await readSidebarTree(devToolsPage);
    if (current.includes('    Database1') && current.filter(line => line === `    ${origin}`).length === 3 &&
        current.includes('      styles-non-unique-url.css') && current.includes('      favicon.ico') &&
        current.includes(`    ${PAGE_RESOURCE}`)) {
      return current;
    }
    return undefined;
  });
  assert.deepEqual(tree, expectedTree);

  const selectedTitle =
      await devToolsPage.waitFor('ol[aria-label="Application panel sidebar"] li.selected .tree-element-title');
  assert.strictEqual(await selectedTitle.evaluate(el => el.textContent?.trim()), 'Manifest');
  const manifestPane = await devToolsPage.waitFor('[jslog^="Pane; context: manifest"]');
  const emptyHeader = await devToolsPage.waitFor('.empty-state-header', manifestPane);
  assert.strictEqual(await emptyHeader.evaluate(el => el.textContent?.trim()), 'No manifest detected');
}

describe('The Application Tab', () => {
  it('shows several resources with the same url if they were loaded with inspector already opened',
     async ({devToolsPage, inspectedPage}) => {
       // 1. Navigate to the main page which loads the CSS once.
       await navigateToApplicationTab(devToolsPage, inspectedPage, 'resource-tree-non-unique-url-iframe');

       // 2. Expand Frames to be ready/visible.
       await devToolsPage.click('#tab-resources');

       const topFrameSelector = '[aria-label="top"]';
       await devToolsPage.waitFor(topFrameSelector);
       await devToolsPage.click(topFrameSelector, {clickOptions: {count: 2}});

       // 3. Inject an iframe that loads the same page (and thus the same CSS).
       await inspectedPage.evaluate(() => {
         const iframe = document.createElement('iframe');
         iframe.src = 'resource-tree-non-unique-url-iframe.html';
         // This rule is only relevant for unit tests.
         // eslint-disable-next-line @devtools/no-document-body-mutation
         document.body.appendChild(iframe);
       });

       // 4. Wait for the CSS to appear twice in the tree.
       await devToolsPage.waitForFunction(async () => {
         const nodes = await devToolsPage.$$('.tree-element-title');
         const titles = await Promise.all(nodes.map(n => n.evaluate(el => el.textContent)));
         const cssCount = titles.filter(t => t === 'styles-non-unique-url.css').length;
         return cssCount === 2;
       });
     });

  it('preserves the sidebar tree and visible Manifest view across main frame navigation',
     async ({devToolsPage, inspectedPage}) => {
       await navigateToApplicationTab(devToolsPage, inspectedPage, 'resource-tree-non-unique-url-iframe');
       const expectedTree = getExpectedSidebarTree(inspectedPage.serverPort);

       await inspectedPage.evaluate(() => new Promise<void>((resolve, reject) => {
                                      const request = indexedDB.open('Database1');
                                      request.onerror = () =>
                                          reject(request.error ?? new Error('Failed to open Database1'));
                                      request.onblocked = () => reject(new Error('Opening Database1 was blocked'));
                                      request.onsuccess = () => {
                                        request.result.close();
                                        resolve();
                                      };
                                    }));

       try {
         await devToolsPage.bringToFront();
         await assertSidebarTreeAndManifestView(devToolsPage, inspectedPage, expectedTree);

         await inspectedPage.bringToFront();
         await inspectedPage.reload();

         await devToolsPage.bringToFront();
         await assertSidebarTreeAndManifestView(devToolsPage, inspectedPage, expectedTree);
       } finally {
         await inspectedPage.evaluate(() => new Promise<void>(resolve => {
                                        const request = indexedDB.deleteDatabase('Database1');
                                        request.onsuccess = () => resolve();
                                        request.onerror = () => resolve();
                                        request.onblocked = () => resolve();
                                      }));
       }
     });
});
