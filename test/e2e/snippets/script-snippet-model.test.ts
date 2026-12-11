// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  CONSOLE_MESSAGE_WRAPPER_SELECTOR,
  CONSOLE_VIEW_IN_DRAWER_SELECTOR,
  getStructuredConsoleMessages,
} from '../helpers/console-helpers.js';
import {
  openSnippetsSubPane,
  openSourcesPanel,
  THREADS_SELECTOR,
} from '../helpers/sources-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';

describe('Script snippet model', function() {
  // This test reloads both the inspected page and DevTools.
  if (this.timeout() !== 0) {
    this.timeout(40_000);
  }
  const NEW_SNIPPET_BUTTON = '[aria-label="New snippet"]';
  const RUN_SNIPPET_BUTTON = '[aria-label="Run snippet"]';
  const EDITING_PROMPT_SELECTOR = '.navigator-file-tree-item devtools-prompt[editing]';

  async function waitForActiveTab(devToolsPage: DevToolsPage, title: string): Promise<void> {
    const sourceTabPane = await devToolsPage.waitFor('#sources-panel-sources-view .tabbed-pane');
    try {
      const activeTab = await devToolsPage.waitFor(
          `.tabbed-pane-header-tab[aria-label="${title}"][aria-selected="true"]`, sourceTabPane);
      await activeTab.dispose();
    } finally {
      await sourceTabPane.dispose();
    }
  }

  async function ensureSnippetsSubPaneOpen(devToolsPage: DevToolsPage): Promise<void> {
    const navigator = await devToolsPage.waitFor('.navigator-tabbed-pane');
    await navigator.dispose();
    const selectedSnippetsTab =
        await devToolsPage.$('.navigator-tabbed-pane #tab-navigator-snippets[aria-selected="true"]');
    if (selectedSnippetsTab) {
      await selectedSnippetsTab.dispose();
      const newButton = await devToolsPage.waitFor(NEW_SNIPPET_BUTTON);
      await newButton.dispose();
      return;
    }
    const visibleSnippetsTab = await devToolsPage.$('.navigator-tabbed-pane #tab-navigator-snippets');
    if (visibleSnippetsTab) {
      await visibleSnippetsTab.dispose();
      const tabHandle = await devToolsPage.click('.navigator-tabbed-pane #tab-navigator-snippets');
      await tabHandle.dispose();
      const newButton = await devToolsPage.waitFor(NEW_SNIPPET_BUTTON);
      await newButton.dispose();
      return;
    }
    await devToolsPage.useSoftMenu();
    await openSnippetsSubPane(devToolsPage);
  }

  async function getActiveEditorLines(devToolsPage: DevToolsPage): Promise<string[]|undefined> {
    const editors = await devToolsPage.$$('[aria-label="Code editor"]');
    try {
      for (const editor of editors) {
        const lines = await editor.evaluate(node => {
          if (!node.checkVisibility()) {
            return null;
          }
          return [...node.querySelectorAll('.cm-line')].map(line => line.textContent || '');
        });
        if (lines !== null) {
          return lines;
        }
      }
      return undefined;
    } finally {
      await Promise.all(editors.map(editor => editor.dispose()));
    }
  }

  async function waitForActiveEditorLines(devToolsPage: DevToolsPage, expectedLines: string[]): Promise<void> {
    await devToolsPage.waitForFunction(async () => {
      const lines = await getActiveEditorLines(devToolsPage);
      return lines !== undefined && lines.length === expectedLines.length &&
              lines.every((line, index) => line === expectedLines[index]) ?
          true :
          undefined;
    });
  }

  async function focusVisibleCodeEditor(devToolsPage: DevToolsPage): Promise<void> {
    const editor = await devToolsPage.waitForFunction(async () => {
      const editors = await devToolsPage.$$('[aria-label="Code editor"]');
      let visibleEditor = null;
      for (const candidate of editors) {
        if (!visibleEditor && await candidate.evaluate(node => node.checkVisibility())) {
          visibleEditor = candidate;
        } else {
          await candidate.dispose();
        }
      }
      return visibleEditor ?? undefined;
    });
    try {
      await devToolsPage.clickElement(editor);
    } finally {
      await editor.dispose();
    }
  }

  async function createAndSaveSnippet(devToolsPage: DevToolsPage, name: string, content: string): Promise<void> {
    const button = await devToolsPage.click(NEW_SNIPPET_BUTTON);
    await button.dispose();
    const prompt = await devToolsPage.waitFor('[aria-label^="Script snippet"] devtools-prompt[editing]');
    await prompt.dispose();
    await devToolsPage.typeText(name);
    await devToolsPage.pressKey('Enter');
    await devToolsPage.waitForNone(EDITING_PROMPT_SELECTOR);
    const treeItem = await devToolsPage.waitFor(`[aria-label="${name}, file"]`);
    await treeItem.dispose();
    await waitForActiveTab(devToolsPage, name);

    await focusVisibleCodeEditor(devToolsPage);
    await devToolsPage.pasteText(content);
    await waitForActiveEditorLines(devToolsPage, content.split('\n'));
    const sourceTabPane = await devToolsPage.waitFor('#sources-panel-sources-view .tabbed-pane');
    try {
      const dirtyTreeItem = await devToolsPage.waitFor(`[aria-label="${name}, file"][data-title="*${name}"]`);
      await dirtyTreeItem.dispose();
      const dirtyTab = await devToolsPage.waitFor(`.tabbed-pane-header-tab[aria-label="${name}*"]`, sourceTabPane);
      await dirtyTab.dispose();

      await devToolsPage.pressKey('s', {control: true});
      await devToolsPage.waitForNone(`[aria-label="${name}, file"][data-title="*${name}"]`);
      await devToolsPage.waitForNone(`.tabbed-pane-header-tab[aria-label="${name}*"]`, sourceTabPane);
      const cleanTreeItem = await devToolsPage.waitFor(`[aria-label="${name}, file"][data-title="${name}"]`);
      await cleanTreeItem.dispose();
      const cleanActiveTab = await devToolsPage.waitFor(
          `.tabbed-pane-header-tab[aria-label="${name}"][aria-selected="true"]`, sourceTabPane);
      await cleanActiveTab.dispose();
    } finally {
      await sourceTabPane.dispose();
    }
  }

  async function runSnippetAndReadMessages(devToolsPage: DevToolsPage, name: string):
      Promise<Array<{source: string | undefined, message: string | undefined}>> {
    const treeItem = await devToolsPage.click(`[aria-label="${name}, file"]`);
    await treeItem.dispose();
    await waitForActiveTab(devToolsPage, name);
    const runButton = await devToolsPage.click(RUN_SNIPPET_BUTTON);
    await runButton.dispose();
    await devToolsPage.waitForFunction(async () => {
      const elements = await devToolsPage.$$(CONSOLE_MESSAGE_WRAPPER_SELECTOR);
      try {
        return elements.length >= 1 ? true : undefined;
      } finally {
        await Promise.all(elements.map(el => el.dispose()));
      }
    });
    const messages = await getStructuredConsoleMessages(devToolsPage);
    return messages.map(({source, message}) => ({source, message}));
  }

  it('persists snippets across page and DevTools reloads', async ({devToolsPage, inspectedPage}) => {
    await inspectedPage.goToResource('empty.html');
    const sourcesPanel = await openSourcesPanel(devToolsPage);
    await sourcesPanel.dispose();
    await openSnippetsSubPane(devToolsPage);

    const snippetContent = '// This snippet does nothing.\nvar i=2+2;\n';
    await createAndSaveSnippet(devToolsPage, 'Snippet1', snippetContent);

    const messages = await runSnippetAndReadMessages(devToolsPage, 'Snippet1');
    assert.deepEqual(messages, [{source: 'Snippet1:1', message: 'undefined'}]);

    await inspectedPage.evaluate(() => {
      Object.assign(globalThis, {snippetPreReloadMarker: true});
    });
    await inspectedPage.waitForFunction(() => inspectedPage.evaluate(() => 'snippetPreReloadMarker' in globalThis));

    await inspectedPage.reload();
    await inspectedPage.waitForFunction(() => inspectedPage.evaluate(() => !('snippetPreReloadMarker' in globalThis)));
    await devToolsPage.waitForNone(CONSOLE_MESSAGE_WRAPPER_SELECTOR);

    const persistedAfterPageReload = await devToolsPage.waitFor('[aria-label="Snippet1, file"]');
    await persistedAfterPageReload.dispose();
    await waitForActiveEditorLines(devToolsPage, snippetContent.split('\n'));

    await devToolsPage.reloadWithParams({panel: 'sources'});
    await ensureSnippetsSubPaneOpen(devToolsPage);
    const persistedAfterDevToolsReload = await devToolsPage.waitFor('[aria-label="Snippet1, file"]');
    await persistedAfterDevToolsReload.dispose();
    const clickedItem = await devToolsPage.click('[aria-label="Snippet1, file"]');
    await clickedItem.dispose();
    await waitForActiveTab(devToolsPage, 'Snippet1');
    await waitForActiveEditorLines(devToolsPage, snippetContent.split('\n'));
  });

  it('evaluates snippets in a worker execution context', async ({devToolsPage, inspectedPage}) => {
    await inspectedPage.goToResource('empty.html');
    const sourcesPanel = await openSourcesPanel(devToolsPage);
    await sourcesPanel.dispose();
    await openSnippetsSubPane(devToolsPage);

    await inspectedPage.evaluate(() => {
      return new Promise<void>(resolve => {
        const workerScript = 'globalThis.fromWorker = true; postMessage(\'Done.\');';
        const blob = new Blob([workerScript], {type: 'text/javascript'});
        const worker = new Worker(URL.createObjectURL(blob));
        Object.assign(globalThis, {snippetTestWorker: worker});
        worker.onmessage = () => resolve();
      });
    });

    const existingDrawer = await devToolsPage.$(CONSOLE_VIEW_IN_DRAWER_SELECTOR);
    if (existingDrawer) {
      await existingDrawer.dispose();
    } else {
      await devToolsPage.pressKey('Escape');
      const drawer = await devToolsPage.waitFor(CONSOLE_VIEW_IN_DRAWER_SELECTOR);
      await drawer.dispose();
    }

    const threadsHeader = await devToolsPage.click(THREADS_SELECTOR);
    await threadsHeader.dispose();
    const expandedThreads = await devToolsPage.waitFor('.expandable-view-title.expanded[aria-label="Threads"]');
    await expandedThreads.dispose();

    const {mainThreadIndex, workerThreadIndex} = await devToolsPage.waitForFunction(async () => {
      const threads = await devToolsPage.$$('.thread-item');
      try {
        let mainIndex: number|undefined;
        let workerIndex: number|undefined;
        for (let i = 0; i < threads.length; i++) {
          const title =
              await threads[i].evaluate(el => el.querySelector('.thread-item-title')?.textContent?.trim() ?? '');
          if (title === 'Main') {
            mainIndex = i + 1;
          } else if (title && workerIndex === undefined) {
            workerIndex = i + 1;
          }
        }
        return mainIndex !== undefined && workerIndex !== undefined ?
            {mainThreadIndex: mainIndex, workerThreadIndex: workerIndex} :
            undefined;
      } finally {
        await Promise.all(threads.map(thread => thread.dispose()));
      }
    });
    const mainSelector = `.thread-item:nth-of-type(${mainThreadIndex})`;
    const workerSelector = `.thread-item:nth-of-type(${workerThreadIndex})`;

    // ThreadsSidebarPane adds the worker item on target attach, before Runtime.executionContextCreated arrives.
    // Re-select via Main if an early click selected the worker target while ExecutionContext stayed on Main.
    await devToolsPage.waitForFunction(async () => {
      const existingWorkerContext = await devToolsPage.$('[aria-label^="JavaScript context: \u2699 "]');
      if (existingWorkerContext) {
        await existingWorkerContext.dispose();
        return true;
      }
      const alreadySelectedWorker = await devToolsPage.$(`${workerSelector}[aria-selected="true"]`);
      if (alreadySelectedWorker) {
        await alreadySelectedWorker.dispose();
        const mainThread = await devToolsPage.click(mainSelector);
        await mainThread.dispose();
        const selectedMain = await devToolsPage.waitFor(`${mainSelector}[aria-selected="true"]`);
        await selectedMain.dispose();
      }
      const workerThread = await devToolsPage.click(workerSelector);
      await workerThread.dispose();
      const selectedWorker = await devToolsPage.waitFor(`${workerSelector}[aria-selected="true"]`);
      await selectedWorker.dispose();
      const workerContext = await devToolsPage.$('[aria-label^="JavaScript context: \u2699 "]');
      if (!workerContext) {
        return undefined;
      }
      await workerContext.dispose();
      return true;
    });

    await createAndSaveSnippet(devToolsPage, 'Snippet1',
                               'self instanceof WorkerGlobalScope && globalThis.fromWorker ? 2 + 2 : "not-worker"');
    const messages = await runSnippetAndReadMessages(devToolsPage, 'Snippet1');
    const workerContext = await devToolsPage.waitFor('[aria-label^="JavaScript context: \u2699 "]');
    await workerContext.dispose();
    assert.deepEqual(messages, [{source: 'Snippet1:1', message: '4'}]);
  });
});
