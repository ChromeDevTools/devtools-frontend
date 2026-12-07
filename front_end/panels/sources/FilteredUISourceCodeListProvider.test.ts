// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as Persistence from '../../models/persistence/persistence.js';
import * as Workspace from '../../models/workspace/workspace.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {registerTestTeardown} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setUpEnvironment} from '../../testing/OverridesHelpers.js';
import {
  createContentProviderUISourceCodes,
  createFileSystemUISourceCode,
} from '../../testing/UISourceCodeHelpers.js';
import {render, type TemplateResult} from '../../ui/lit/lit.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import * as Sources from './sources.js';

const {urlString} = Platform.DevToolsPath;

const setUpEnvironmentWithUISourceCode =
    (url: string, resourceType: Common.ResourceType.ResourceType, project?: Workspace.Workspace.Project) => {
      const {workspace} = setUpEnvironment();
      Workspace.IgnoreListManager.IgnoreListManager.instance({forceNew: false});

      if (!project) {
        project = {
          id: () => url,
          type: () => Workspace.Workspace.projectTypes.Network,
          fullDisplayName: () => url,
        } as unknown as Workspace.Workspace.Project;
      }

      const uiSourceCode = new Workspace.UISourceCode.UISourceCode(project, urlString`${url}`, resourceType);

      project.uiSourceCodes = () => [uiSourceCode];

      workspace.addProject(project);

      return {workspace, project, uiSourceCode};
    };

describe('FilteredUISourceCodeListProvider', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('should exclude Fetch requests in the result', () => {
    const url = 'http://www.example.com/list-fetch.json';
    const resourceType = Common.ResourceType.resourceTypes.Fetch;

    const {workspace, project} = setUpEnvironmentWithUISourceCode(url, resourceType);

    const filteredUISourceCodeListProvider =
        new Sources.FilteredUISourceCodeListProvider.FilteredUISourceCodeListProvider();
    filteredUISourceCodeListProvider.attach();

    const result = filteredUISourceCodeListProvider.itemCount();

    workspace.removeProject(project);

    assert.strictEqual(result, 0);
  });

  it('should exclude XHR requests in the result', () => {
    const url = 'http://www.example.com/list-xhr.json';
    const resourceType = Common.ResourceType.resourceTypes.XHR;

    const {workspace, project} = setUpEnvironmentWithUISourceCode(url, resourceType);

    const filteredUISourceCodeListProvider =
        new Sources.FilteredUISourceCodeListProvider.FilteredUISourceCodeListProvider();
    filteredUISourceCodeListProvider.attach();

    const result = filteredUISourceCodeListProvider.itemCount();

    workspace.removeProject(project);

    assert.strictEqual(result, 0);
  });

  it('should include Document requests in the result', () => {
    const url = 'http://www.example.com/index.html';
    const resourceType = Common.ResourceType.resourceTypes.Document;

    const {workspace, project} = setUpEnvironmentWithUISourceCode(url, resourceType);

    const filteredUISourceCodeListProvider =
        new Sources.FilteredUISourceCodeListProvider.FilteredUISourceCodeListProvider();
    filteredUISourceCodeListProvider.attach();

    const resultUrl = filteredUISourceCodeListProvider.itemKeyAt(0);
    const resultCount = filteredUISourceCodeListProvider.itemCount();

    workspace.removeProject(project);

    assert.strictEqual(resultUrl, url);
    assert.strictEqual(resultCount, 1);
  });

  it('should exclude ignored script requests in the result', () => {
    const url = 'http://www.example.com/some-script.js';
    const resourceType = Common.ResourceType.resourceTypes.Script;

    const {workspace, project, uiSourceCode} = setUpEnvironmentWithUISourceCode(url, resourceType);

    // ignore the uiSourceCode
    const setting =
        Common.Settings.Settings.instance().resolve(SettingsUI.SourcesSettings.navigatorJustMyCodeSettingDescriptor);
    setting.set(true);
    Workspace.IgnoreListManager.IgnoreListManager.instance().ignoreListUISourceCode(uiSourceCode);

    const filteredUISourceCodeListProvider =
        new Sources.FilteredUISourceCodeListProvider.FilteredUISourceCodeListProvider();
    filteredUISourceCodeListProvider.attach();

    const result = filteredUISourceCodeListProvider.itemCount();

    workspace.removeProject(project);
    setting.set(false);

    assert.strictEqual(result, 0);
  });

  it('should include Image requests in the result', () => {
    const url = 'http://www.example.com/img.png';
    const resourceType = Common.ResourceType.resourceTypes.Image;

    const {workspace, project} = setUpEnvironmentWithUISourceCode(url, resourceType);

    const filteredUISourceCodeListProvider =
        new Sources.FilteredUISourceCodeListProvider.FilteredUISourceCodeListProvider();
    filteredUISourceCodeListProvider.attach();

    const resultUrl = filteredUISourceCodeListProvider.itemKeyAt(0);
    const resultCount = filteredUISourceCodeListProvider.itemCount();

    workspace.removeProject(project);

    assert.strictEqual(resultCount, 1);
    assert.strictEqual(resultUrl, url);
  });

  it('should include Script requests in the result', () => {
    const url = 'http://www.example.com/some-script.js';
    const resourceType = Common.ResourceType.resourceTypes.Script;

    const {workspace, project} = setUpEnvironmentWithUISourceCode(url, resourceType);

    const filteredUISourceCodeListProvider =
        new Sources.FilteredUISourceCodeListProvider.FilteredUISourceCodeListProvider();
    filteredUISourceCodeListProvider.attach();

    const resultUrl = filteredUISourceCodeListProvider.itemKeyAt(0);
    const resultCount = filteredUISourceCodeListProvider.itemCount();

    workspace.removeProject(project);

    assert.strictEqual(resultCount, 1);
    assert.strictEqual(resultUrl, url);
  });

  it('filters out mapped network uiSourceCodes', () => {
    const url = 'http://www.example.com/script.js';
    const fsUrl = 'file:///var/www/script.js';
    const resourceType = Common.ResourceType.resourceTypes.Script;

    const {workspace, project: networkProject, uiSourceCode: networkUiSourceCode} =
        setUpEnvironmentWithUISourceCode(url, resourceType);

    const {uiSourceCode: fileSystemUiSourceCode, project: fileSystemProject} = createFileSystemUISourceCode({
      url: urlString`${fsUrl}`,
      mimeType: 'text/javascript',
      fileSystemPath: 'file:///var/www',
    });

    const persistenceInstance = Persistence.Persistence.PersistenceImpl.instance();
    const binding = {
      network: networkUiSourceCode,
      fileSystem: fileSystemUiSourceCode,
    } as Persistence.Persistence.PersistenceBinding;

    const bindingStub = sinon.stub(persistenceInstance, 'binding');
    bindingStub.withArgs(networkUiSourceCode).returns(binding);
    bindingStub.withArgs(fileSystemUiSourceCode).returns(binding);

    const filteredUISourceCodeListProvider =
        new Sources.FilteredUISourceCodeListProvider.FilteredUISourceCodeListProvider();
    filteredUISourceCodeListProvider.attach();

    const itemCount = filteredUISourceCodeListProvider.itemCount();
    assert.strictEqual(itemCount, 1);

    const itemUrl = filteredUISourceCodeListProvider.itemKeyAt(0);
    assert.strictEqual(itemUrl, fsUrl);

    bindingStub.restore();
    workspace.removeProject(networkProject);
    fileSystemProject.dispose();
  });

  it('prioritizes file system files over network files in sorting', () => {
    const {workspace, project: networkProject} =
        setUpEnvironmentWithUISourceCode('http://www.example.com/utils.js', Common.ResourceType.resourceTypes.Script);

    const {project: fileSystemProject} = createFileSystemUISourceCode({
      url: urlString`file:///var/www/utils.js`,
      mimeType: 'text/javascript',
      fileSystemPath: 'file:///var/www',
    });

    const provider = new Sources.FilteredUISourceCodeListProvider.FilteredUISourceCodeListProvider();
    provider.attach();

    let networkIndex = -1;
    let fsIndex = -1;
    for (let i = 0; i < provider.itemCount(); i++) {
      if (provider.itemKeyAt(i) === 'http://www.example.com/utils.js') {
        networkIndex = i;
      } else if (provider.itemKeyAt(i) === 'file:///var/www/utils.js') {
        fsIndex = i;
      }
    }

    assert.notStrictEqual(networkIndex, -1, 'Network file should be in provider');
    assert.notStrictEqual(fsIndex, -1, 'FileSystem file should be in provider');

    const networkScore = provider.itemScoreAt(networkIndex, 'utils');
    const fsScore = provider.itemScoreAt(fsIndex, 'utils');

    assert.isAtLeast(fsScore, 1_000_000, 'FileSystem score should include the 1_000_000 bonus');
    assert.isBelow(networkScore, 1_000_000, 'Network score should not include the 1_000_000 bonus');

    workspace.removeProject(networkProject);
    fileSystemProject.dispose();
  });

  describe('renderItem', () => {
    const url1 = urlString`http://test/helloWorld12.js`;
    const url2 =
        urlString`http://test/some/very-long-url/which/usually/breaks-rendering/due-to/trancation/so/that/the-path-is-cut-appropriately/and-no-horizontal-scrollbars/are-shown.js`;
    let provider: Sources.FilteredUISourceCodeListProvider.FilteredUISourceCodeListProvider;
    let itemIndex1: number;
    let itemIndex2: number;

    function getHighlightedText(h: HTMLElement): string {
      let text = '';
      for (const node of h.childNodes) {
        if (node instanceof HTMLElement) {
          if (node.classList.contains('highlight')) {
            text += `[${node.deepInnerText()}]`;
          } else {
            text += getHighlightedText(node);
          }
        } else {
          text += node.deepInnerText();
        }
      }
      return text;
    }

    async function getRenderedText(template: TemplateResult): Promise<{title: string, subtitle: string}> {
      const container = document.createElement('div');
      render(template, container);
      await new Promise<void>(resolve => queueMicrotask(resolve));
      const titleHighlight = container.querySelector<HTMLElement>('devtools-highlight.filtered-ui-source-code-title');
      const subtitleHighlight =
          container.querySelector<HTMLElement>('devtools-highlight.filtered-ui-source-code-subtitle');
      assert.isNotNull(titleHighlight);
      assert.isNotNull(subtitleHighlight);

      const title = getHighlightedText(titleHighlight);
      const subtitle = getHighlightedText(subtitleHighlight);
      return {title, subtitle};
    }

    beforeEach(() => {
      setUpEnvironment();
      createContentProviderUISourceCodes(
          {items: [{url: url1, mimeType: 'text/javascript'}, {url: url2, mimeType: 'text/javascript'}]});

      provider = new Sources.FilteredUISourceCodeListProvider.FilteredUISourceCodeListProvider();
      provider.attach();

      assert.strictEqual(provider.itemCount(), 2, 'Provider should have two items');

      if (provider.itemKeyAt(0) === url1) {
        itemIndex1 = 0;
        itemIndex2 = 1;
      } else {
        itemIndex1 = 1;
        itemIndex2 = 0;
      }
    });

    it('renders correct highlight for query "12"', async () => {
      const query = '12';
      const {title, subtitle} = await getRenderedText(provider.renderItem(itemIndex1, query));
      assert.strictEqual(title, 'helloWorld[12].js');
      assert.strictEqual(subtitle, 'test/');
    });

    it('renders correct highlight for query "te12"', async () => {
      const query = 'te12';
      const {title, subtitle} = await getRenderedText(provider.renderItem(itemIndex1, query));
      // This could be helloWorld[12].js, but current implementation doesn't support it.
      assert.strictEqual(title, 'helloWorld12.js');
      assert.strictEqual(subtitle, '[te]st/');
    });

    it('renders correct highlight for query "shown.js"', async () => {
      const query = 'shown.js';
      const {title} = await getRenderedText(provider.renderItem(itemIndex2, query));
      assert.strictEqual(title, 'are-[shown.js]');
    });

    it('renders correct highlight for query "usually-shown.js"', async () => {
      const query = 'usually-shown.js';
      const {title, subtitle} = await getRenderedText(provider.renderItem(itemIndex2, query));
      // This could be are-[shown.js], but current implementation doesn't support it.
      assert.strictEqual(title, 'are-shown.js');
      assert.include(subtitle, '[usually]');
    });

    it('renders workspace tag for file system files', async () => {
      const {project: fileSystemProject} = createFileSystemUISourceCode({
        url: urlString`file:///var/www/utils.js`,
        mimeType: 'text/javascript',
        fileSystemPath: 'file:///var/www',
      });

      const provider = new Sources.FilteredUISourceCodeListProvider.FilteredUISourceCodeListProvider();
      provider.attach();

      let fsIndex = -1;
      for (let i = 0; i < provider.itemCount(); i++) {
        if (provider.itemKeyAt(i) === 'file:///var/www/utils.js') {
          fsIndex = i;
          break;
        }
      }
      assert.notStrictEqual(fsIndex, -1, 'FileSystem file should be in provider');

      const template = provider.renderItem(fsIndex, '');
      const container = document.createElement('div');
      render(template, container);
      await new Promise<void>(resolve => queueMicrotask(resolve));

      const tagElement = container.querySelector<HTMLElement>('.tag');
      assert.isNotNull(tagElement);
      assert.strictEqual(tagElement?.textContent, 'Workspace');

      fileSystemProject.dispose();
    });

    it('renders items with grid layout, highlights, ignore-listed state, and workspace tag', async () => {
      const {project: fileSystemProject} = createFileSystemUISourceCode({
        url: urlString`file:///var/www/utils.js`,
        mimeType: 'text/javascript',
        fileSystemPath: 'file:///var/www',
      });
      const ignoredUrl = urlString`http://test/ignoredScript.js`;
      const {project: ignoredProject} = createContentProviderUISourceCodes(
          {items: [{url: ignoredUrl, mimeType: 'text/javascript'}], projectId: 'IGNORED_PROJECT'});
      const ignoredSourceCode = Workspace.Workspace.WorkspaceImpl.instance().uiSourceCodeForURL(ignoredUrl);
      assert.exists(ignoredSourceCode);
      Workspace.IgnoreListManager.IgnoreListManager.instance().ignoreListUISourceCode(ignoredSourceCode);

      const listProvider = new Sources.FilteredUISourceCodeListProvider.FilteredUISourceCodeListProvider();
      listProvider.attach();
      registerTestTeardown(() => {
        listProvider.detach();
        ignoredProject.removeProject();
        fileSystemProject.dispose();
      });

      const container = document.createElement('div');
      renderElementIntoDOM(container, {includeCommonStyles: true, width: 450, height: 140});

      for (let i = 0; i < listProvider.itemCount(); i++) {
        const itemWrapper = document.createElement('div');
        itemWrapper.className = 'filtered-list-widget-item';
        container.appendChild(itemWrapper);
        const query = listProvider.itemKeyAt(i) === url1 ? '12' : '';
        render(listProvider.renderItem(i, query), itemWrapper);
      }

      await new Promise<void>(resolve => queueMicrotask(resolve));
      await raf();

      const firstItem = container.querySelector<HTMLElement>('.filtered-ui-source-code-list-item');
      assert.exists(firstItem);
      assert.strictEqual(getComputedStyle(firstItem).display, 'grid');

      await assertScreenshot('sources/filtered-ui-source-code-list-provider.png');
    });
  });
});
