// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it, setup} from '../conductor/mocha-interface.js';
import {getFrameTreeTitles, navigateToApplicationTab} from '../helpers/application-helpers.js';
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

describe('Application Panel Resource Preview', () => {
  setup({dockingMode: 'undocked'});

  const MANIFEST_SELECTOR = '[aria-label="Manifest: invoke to scroll to the top of manifest"]';

  async function waitForSelector(devToolsPage: DevToolsPage, selector: string): Promise<void> {
    const handle = await devToolsPage.waitFor(selector);
    await handle.dispose();
  }

  async function expandTreeItemAndWaitForChild(devToolsPage: DevToolsPage, parentSelector: string,
                                               childSelector: string): Promise<void> {
    const parent = await devToolsPage.waitFor(`${parentSelector}.parent`);
    let isExpanded = false;
    try {
      await parent.evaluate(el => el.scrollIntoView({block: 'center'}));
      isExpanded = await parent.evaluate(el => el.getAttribute('aria-expanded') === 'true');
    } finally {
      await parent.dispose();
    }
    if (!isExpanded) {
      await devToolsPage.click(parentSelector, {clickOptions: {count: 2}});
      await waitForSelector(devToolsPage, `${parentSelector}[aria-expanded="true"]`);
    }
    await waitForSelector(devToolsPage, childSelector);
  }

  async function selectTreeItem(devToolsPage: DevToolsPage, selector: string): Promise<void> {
    const item = await devToolsPage.waitFor(selector);
    try {
      await item.evaluate(el => el.scrollIntoView({block: 'center'}));
    } finally {
      await item.dispose();
    }
    await devToolsPage.click(selector);
    await waitForSelector(devToolsPage, `${selector}.selected`);
  }

  async function waitForEditorText(devToolsPage: DevToolsPage, expectedSubstring: string): Promise<void> {
    await devToolsPage.waitForFunction(async () => {
      const editor = await devToolsPage.$('devtools-text-editor');
      if (!editor) {
        return false;
      }
      try {
        const content = await devToolsPage.$('.cm-content', editor);
        if (!content) {
          return false;
        }
        try {
          const text = await content.evaluate(el => el.textContent || '');
          return text.includes(expectedSubstring);
        } finally {
          await content.dispose();
        }
      } finally {
        await editor.dispose();
      }
    });
  }

  it('shows Application Frames tree hierarchy and previews image, JSONP, script, CSS, and HTML resources',
     async ({devToolsPage, inspectedPage}) => {
       await navigateToApplicationTab(devToolsPage, inspectedPage, 'resource-tree-non-unique-url-iframe');
       await devToolsPage.bringToFront();

       // Initial state: Manifest is selected and no resource preview is visible.
       await waitForSelector(devToolsPage, `${MANIFEST_SELECTOR}.selected`);
       await devToolsPage.waitForNone('.image-view, .json-view, devtools-text-editor');

       // Inject image, plain script, and JSONP script resources matching legacy test coverage.
       await inspectedPage.evaluate(async () => {
         (window as unknown as {parse: (val: unknown) => void}).parse = () => {};
         const loadElement = (el: HTMLElement) => new Promise<void>((resolve, reject) => {
           el.addEventListener('load', () => resolve(), {once: true});
           el.addEventListener('error', () => reject(new Error('Failed to load resource')), {once: true});
           // eslint-disable-next-line @devtools/no-document-body-mutation
           document.body.appendChild(el);
         });

         const img = document.createElement('img');
         img.src = '../network/memory-cached-resource/abe.png';

         const plainScript = document.createElement('script');
         plainScript.src = '../sources/click-breakpoint.js';

         const jsonpScript = document.createElement('script');
         jsonpScript.src = 'data:text/javascript,parse(%7B%22a%22%3A%201%2C%20%22b%22%3A%203%7D)';

         await Promise.all([loadElement(img), loadElement(plainScript), loadElement(jsonpScript)]);
       });

       const topSelector = '[aria-label="top"]';
       const imageFolderSelector = `${topSelector} + ol [aria-label="Image"]`;
       const jsFolderSelector = `${topSelector} + ol [aria-label="JavaScript"]`;
       const cssFolderSelector = `${topSelector} + ol [aria-label="CSS"]`;
       const htmlResourceSelector = `${topSelector} + ol > [aria-label="resource-tree-non-unique-url-iframe.html"]`;
       const imageItemSelector = `${imageFolderSelector} + ol [aria-label="abe.png"]`;
       const scriptItemSelector = `${jsFolderSelector} + ol [aria-label="click-breakpoint.js"]`;
       const jsonpItemSelector = `${jsFolderSelector} + ol [aria-label^="data:text/javascrip"]`;
       const cssItemSelector = `${cssFolderSelector} + ol [aria-label="styles-non-unique-url.css"]`;

       await expandTreeItemAndWaitForChild(devToolsPage, topSelector, htmlResourceSelector);
       await expandTreeItemAndWaitForChild(devToolsPage, imageFolderSelector, imageItemSelector);
       await expandTreeItemAndWaitForChild(devToolsPage, jsFolderSelector, scriptItemSelector);
       await waitForSelector(devToolsPage, jsonpItemSelector);
       await expandTreeItemAndWaitForChild(devToolsPage, cssFolderSelector, cssItemSelector);

       const titles = await getFrameTreeTitles(devToolsPage);
       assert.deepEqual(
           titles.filter(title => title !== 'Other' && title !== 'favicon.ico'),
           [
             'top',
             'CSS',
             'styles-non-unique-url.css',
             'Image',
             'abe.png',
             'JavaScript',
             'click-breakpoint.js',
             'data:text/javascrip…',
             'resource-tree-non-unique-url-iframe.html',
           ],
       );

       // JSONP script preview (JSONView).
       await selectTreeItem(devToolsPage, jsonpItemSelector);
       await devToolsPage.waitForNone(`${MANIFEST_SELECTOR}.selected`);
       const jsonView = await devToolsPage.waitFor('.json-view');
       try {
         await devToolsPage.waitForFunction(async () => {
           const text = await jsonView.evaluate(el => el.deepInnerText());
           return text.includes('parse(') && /a:\s*1\b/.test(text) && /b:\s*3\b/.test(text);
         });
       } finally {
         await jsonView.dispose();
       }
       await devToolsPage.waitForNone('.image-view, devtools-text-editor');

       // Image preview (ImageView).
       await selectTreeItem(devToolsPage, imageItemSelector);
       await devToolsPage.waitForNone(`${jsonpItemSelector}.selected`);
       await devToolsPage.waitForFunction(async () => {
         const imageElement = await devToolsPage.$('.image-view img.resource-image-view:not([hidden])');
         if (!imageElement) {
           return false;
         }
         try {
           return await imageElement.evaluate(el => {
             const img = el as HTMLImageElement;
             return img.complete && img.naturalWidth > 0 && img.alt.includes('abe.png');
           });
         } finally {
           await imageElement.dispose();
         }
       });
       await devToolsPage.waitForNone('.json-view, devtools-text-editor');

       // Plain JavaScript resource preview (ResourceSourceFrame).
       await selectTreeItem(devToolsPage, scriptItemSelector);
       await devToolsPage.waitForNone(`${imageItemSelector}.selected`);
       await waitForEditorText(devToolsPage, 'function f2()');
       await devToolsPage.waitForNone('.image-view, .json-view');

       // CSS stylesheet resource preview (ResourceSourceFrame).
       await selectTreeItem(devToolsPage, cssItemSelector);
       await devToolsPage.waitForNone(`${scriptItemSelector}.selected`);
       await waitForEditorText(devToolsPage, 'background-color: lightblue');

       // HTML document resource preview (ResourceSourceFrame).
       await selectTreeItem(devToolsPage, htmlResourceSelector);
       await devToolsPage.waitForNone(`${cssItemSelector}.selected`);
       await waitForEditorText(devToolsPage, 'Non-unique URL Test');
     });

  it('preserves selected resource across tree updates and page reload', async ({devToolsPage, inspectedPage}) => {
    await navigateToApplicationTab(devToolsPage, inspectedPage, 'resource-tree-non-unique-url-iframe');
    await devToolsPage.bringToFront();

    const topSelector = '[aria-label="top"]';
    const imageFolderSelector = `${topSelector} + ol [aria-label="Image"]`;
    const cssFolderSelector = `${topSelector} + ol [aria-label="CSS"]`;
    const cssItemSelector = `${cssFolderSelector} + ol [aria-label="styles-non-unique-url.css"]`;

    await expandTreeItemAndWaitForChild(devToolsPage, topSelector, cssFolderSelector);
    await expandTreeItemAndWaitForChild(devToolsPage, cssFolderSelector, cssItemSelector);
    await selectTreeItem(devToolsPage, cssItemSelector);
    await waitForEditorText(devToolsPage, 'background-color: lightblue');

    // Adding a new resource must not disturb the current selection.
    await inspectedPage.evaluate(async () => {
      await new Promise<void>((resolve, reject) => {
        const img = document.createElement('img');
        img.src = '../network/memory-cached-resource/abe.png';
        img.addEventListener('load', () => resolve(), {once: true});
        img.addEventListener('error', () => reject(new Error('Failed to load image')), {once: true});
        // eslint-disable-next-line @devtools/no-document-body-mutation
        document.body.appendChild(img);
      });
    });
    await waitForSelector(devToolsPage, imageFolderSelector);
    await waitForSelector(devToolsPage, `${cssItemSelector}.selected`);

    // Reloading the inspected page must restore the previously selected resource and its preview.
    await inspectedPage.reload();
    await devToolsPage.bringToFront();
    await devToolsPage.waitForNone(imageFolderSelector);
    await waitForSelector(devToolsPage, `${cssItemSelector}.selected`);
    await waitForEditorText(devToolsPage, 'background-color: lightblue');
  });
});
