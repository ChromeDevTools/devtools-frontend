// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Persistence from '../../models/persistence/persistence.js';
import * as Workspace from '../../models/workspace/workspace.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockDebuggerBackend} from '../../testing/MockScopeChain.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {
  createContentProviderUISourceCode,
  createContentProviderUISourceCodes,
  createFileSystemUISourceCode,
} from '../../testing/UISourceCodeHelpers.js';
import * as SettingsUI from '../../ui/settings/settings.js';
import type * as Search from '../search/search.js';

import * as Sources from './sources.js';

const {urlString} = Platform.DevToolsPath;

describe('SourcesSearchScope', () => {
  let backend: MockDebuggerBackend;
  let previousGlobalContext: Root.DevToolsContext.WritableDevToolsContext|null;

  beforeEach(() => {
    backend = new MockDebuggerBackend();
    previousGlobalContext = Root.DevToolsContext.globalInstance();
    Root.DevToolsContext.setGlobalInstance(backend.universe.context as Root.DevToolsContext.WritableDevToolsContext);

    // Eagerly instantiate persistence so it registers listeners
    void backend.universe.persistence;
  });

  afterEach(() => {
    try {
      backend.universe.dispose();
    } finally {
      Root.DevToolsContext.setGlobalInstance(previousGlobalContext);
    }
  });

  it('can search in network files', async () => {
    const url = urlString`http://example.com/script.js`;
    const content = 'window.foo = () => "foo";\n';
    createContentProviderUISourceCode({
      url,
      content,
      mimeType: 'text/javascript',
      projectType: Workspace.Workspace.projectTypes.Network,
      universe: backend.universe,
    });

    const scope = new Sources.SourcesSearchScope.SourcesSearchScope();
    const searchConfig = new Workspace.SearchConfig.SearchConfig('window.foo', true, false);

    const results: Search.SearchScope.SearchResult[] = [];
    const progress = new Common.Progress.Progress();
    const searchPromise = new Promise<void>(resolve => {
      scope.performSearch(
          searchConfig,
          progress,
          result => results.push(result),
          () => resolve(),
      );
    });

    await searchPromise;

    assert.lengthOf(results, 1);
    assert.strictEqual(results[0].label(), 'script.js');
    assert.strictEqual(results[0].matchesCount(), 1);
    assert.strictEqual(results[0].matchLineContent(0), 'window.foo = () => "foo";');
  });

  it('returns both network and filesystem files when they are not bound', async () => {
    const networkUrl = urlString`http://example.com/script.js`;
    const content = 'window.foo = () => "foo";\n';
    createContentProviderUISourceCode({
      url: networkUrl,
      content,
      mimeType: 'text/javascript',
      projectType: Workspace.Workspace.projectTypes.Network,
      universe: backend.universe,
    });

    const fsUrl = urlString`file:///var/www/script.js`;
    createFileSystemUISourceCode({
      url: fsUrl,
      content,
      mimeType: 'text/javascript',
      universe: backend.universe,
      fileSystemPath: 'file:///var/www',
    });

    const scope = new Sources.SourcesSearchScope.SourcesSearchScope();
    const searchConfig = new Workspace.SearchConfig.SearchConfig('window.foo', true, false);

    const results: Search.SearchScope.SearchResult[] = [];
    const progress = new Common.Progress.Progress();
    const searchPromise = new Promise<void>(resolve => {
      scope.performSearch(
          searchConfig,
          progress,
          result => results.push(result),
          () => resolve(),
      );
    });

    await searchPromise;

    assert.lengthOf(results, 2);
    const urls = results.map(r => r.description());
    assert.exists(urls.find(url => url === 'example.com/script.js'));
    assert.exists(urls.find(url => url === 'www/script.js'));
  });

  it('omits network file when it is bound to filesystem file', async () => {
    const networkUrl = urlString`http://example.com/script.js`;
    const content = 'window.foo = () => "foo";\n';
    const {uiSourceCode: networkUiSourceCode} = createContentProviderUISourceCode({
      url: networkUrl,
      content,
      mimeType: 'text/javascript',
      projectType: Workspace.Workspace.projectTypes.Network,
      universe: backend.universe,
    });

    const fsUrl = urlString`file:///var/www/script.js`;
    const {uiSourceCode: fsUiSourceCode} = createFileSystemUISourceCode({
      url: fsUrl,
      content,
      mimeType: 'text/javascript',
      universe: backend.universe,
      fileSystemPath: 'file:///var/www',
    });

    // Create binding
    const binding = new Persistence.Persistence.PersistenceBinding(networkUiSourceCode, fsUiSourceCode);
    await backend.universe.persistence.addBinding(binding);

    const scope = new Sources.SourcesSearchScope.SourcesSearchScope();
    const searchConfig = new Workspace.SearchConfig.SearchConfig('window.foo', true, false);

    const results: Search.SearchScope.SearchResult[] = [];
    const progress = new Common.Progress.Progress();
    const searchPromise = new Promise<void>(resolve => {
      scope.performSearch(
          searchConfig,
          progress,
          result => results.push(result),
          () => resolve(),
      );
    });

    await searchPromise;

    // Should only find the filesystem one
    assert.lengthOf(results, 1);
    assert.isFalse(results[0].description().startsWith('http'));
    assert.isTrue(results[0].description().includes('script.js'));
  });

  it('includes content scripts only when search-in-anonymous-and-content-scripts setting is enabled', async () => {
    const url = urlString`http://example.com/content-script.js`;
    const content = 'window.foo = () => "foo";\n';
    createContentProviderUISourceCode({
      url,
      content,
      mimeType: 'text/javascript',
      projectType: Workspace.Workspace.projectTypes.ContentScripts,
      universe: backend.universe,
    });
    Common.Settings.Settings.instance()
        .resolve(Workspace.IgnoreListManager.skipContentScriptsSettingDescriptor)
        .set(false);

    const scope = new Sources.SourcesSearchScope.SourcesSearchScope();
    const searchConfig = new Workspace.SearchConfig.SearchConfig('window.foo', true, false);

    const performSearch = async () => {
      const results: Search.SearchScope.SearchResult[] = [];
      const progress = new Common.Progress.Progress();
      await new Promise<void>(resolve => {
        scope.performSearch(
            searchConfig,
            progress,
            result => results.push(result),
            () => resolve(),
        );
      });
      return results;
    };

    assert.lengthOf(await performSearch(), 0);

    Common.Settings.Settings.instance()
        .resolve(SettingsUI.SourcesSettings.searchInAnonymousAndContentScriptsSettingDescriptor)
        .set(true);

    assert.lengthOf(await performSearch(), 1);
  });

  async function runSearch(query: string, ignoreCase = true): Promise<Search.SearchScope.SearchResult[]> {
    const scope = new Sources.SourcesSearchScope.SourcesSearchScope();
    const searchConfig = new Workspace.SearchConfig.SearchConfig(query, ignoreCase, false);
    const results: Search.SearchScope.SearchResult[] = [];
    const progress = new Common.Progress.Progress();
    await new Promise<void>(resolve => {
      scope.performSearch(
          searchConfig,
          progress,
          result => results.push(result),
          () => resolve(),
      );
    });
    return results;
  }

  it('ignores binary files when searching', async () => {
    const matchingLine = '    const query = "AAAAAAA";';
    const {uiSourceCodes} = createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`http://127.0.0.1:8000/devtools/search/resources/pink.jpg`,
          content: 'AAAAAAA\n',
          mimeType: 'image/jpeg',
        },
        {
          url: urlString`http://127.0.0.1:8000/devtools/search/search-ignore-binary-files.js`,
          content: `${matchingLine}\n`,
          mimeType: 'text/javascript',
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe: backend.universe,
    });

    assert.strictEqual(uiSourceCodes[0].contentType(), Common.ResourceType.resourceTypes.Image);
    assert.isFalse(uiSourceCodes[0].contentType().isTextType());
    assert.isTrue(uiSourceCodes[1].contentType().isTextType());

    const results = await runSearch('AAAAAAA');

    assert.lengthOf(results, 1);
    assert.strictEqual(results[0].label(), 'search-ignore-binary-files.js');
    assert.strictEqual(results[0].description(), '127.0.0.1:8000/devtools/search/search-ignore-binary-files.js');
    assert.strictEqual(results[0].matchesCount(), 1);
    assert.strictEqual(results[0].matchLabel(0), '1');
    assert.strictEqual(results[0].matchLineContent(0), matchingLine);
  });

  it('excludes non-formatter service projects unless search-in-anonymous-and-content-scripts is enabled', async () => {
    const addServiceFile =
        (id: string, projectType: Workspace.Workspace.projectTypes, url: Platform.DevToolsPath.UrlString) => {
          const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
              backend.universe.workspace, id, projectType, id, true);
          const uiSourceCode = project.createUISourceCode(url, Common.ResourceType.resourceTypes.Script);
          const contentProvider = TextUtils.StaticContentProvider.StaticContentProvider.fromString(
              url, Common.ResourceType.resourceTypes.Script, 'const token = "AAAAAAA";\n');
          project.addUISourceCodeWithProvider(uiSourceCode, contentProvider,
                                              new Workspace.UISourceCode.UISourceCodeMetadata(null, null),
                                              'text/javascript');
        };

    addServiceFile('debugger-service', Workspace.Workspace.projectTypes.Debugger,
                   urlString`http://example.com/debugger.js`);
    addServiceFile('formatter-service', Workspace.Workspace.projectTypes.Formatter,
                   urlString`http://example.com/formatter.js`);

    const initialResults = await runSearch('AAAAAAA');
    assert.lengthOf(initialResults, 1);
    assert.strictEqual(initialResults[0].label(), 'formatter.js');

    Common.Settings.Settings.instance()
        .resolve(SettingsUI.SourcesSettings.searchInAnonymousAndContentScriptsSettingDescriptor)
        .set(true);

    const enabledResults = await runSearch('AAAAAAA');
    assert.lengthOf(enabledResults, 2);
  });

  it('excludes overrides filesystem projects when local overrides are disabled', async () => {
    Common.Settings.Settings.instance()
        .resolve(Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor)
        .set(false);

    createFileSystemUISourceCode({
      url: urlString`file:///overrides/script.js`,
      content: 'const token = "AAAAAAA";\n',
      mimeType: 'text/javascript',
      type: Persistence.PlatformFileSystem.PlatformFileSystemType.OVERRIDES,
      fileSystemPath: 'file:///overrides',
      universe: backend.universe,
    });
    createFileSystemUISourceCode({
      url: urlString`file:///workspace/script.js`,
      content: 'const token = "AAAAAAA";\n',
      mimeType: 'text/javascript',
      type: Persistence.PlatformFileSystem.PlatformFileSystemType.WORKSPACE_PROJECT,
      fileSystemPath: 'file:///workspace',
      universe: backend.universe,
    });

    const initialResults = await runSearch('AAAAAAA');
    assert.lengthOf(initialResults, 1);
    assert.strictEqual(initialResults[0].description(), 'workspace/script.js');

    Common.Settings.Settings.instance()
        .resolve(Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor)
        .set(true);

    const enabledResults = await runSearch('AAAAAAA');
    assert.lengthOf(enabledResults, 2);
  });

  const SEARCH_CSS_CONTENT = [
    'div.searchTestUniqueString {',
    '    background-color: red;',
    '}',
    '',
    'div.searchTestUniqueString:hover {',
    '    /* another searchTestUniqueString occurrence */',
    '    background-color: red;',
    '}',
    '',
    '/* searchTestUnique space String */',
  ].join('\n');

  const SEARCH_HTML_CONTENT = [
    '<html>',
    '<head>',
    '<link href="search.css" rel="stylesheet" type="text/css">',
    '<script src="search.js"></script>',
    '<script>window.eval("function searchTestUniqueString() {}");</script>',
    '<body>',
    '<div>searchTestUniqueString</div>',
    '<div>other text</div>',
    '<!-- searchTestUniqueString -->',
    '<div>some other text</div>',
    '<div id="searchTestUniqueString">div text</div>',
    '</body>',
    '</html>',
    '',
    '<!-- searchTestUnique space String -->',
  ].join('\n');

  const SEARCH_JS_CONTENT = [
    'function searchTestUniqueString()',
    '{',
    '    var variable = 0;',
    '    // searchTestUniqueString two occurrences on the same line searchTestUniqueString',
    '    // searchTestUniqueString on the next line.',
    '    var variable2 = 0;',
    '}',
    '',
    'function doSomething()',
    '{',
    '    searchTestUniqueString();',
    '    // SEARCHTestUniqueString();',
    '}',
    '',
    '// searchTestUnique space String',
    '// AAAAAAAAAAA 11xA here',
    '',
    '// replaceMe1',
    '// replaceMe2 replaceMe2',
    '',
    '// REPLACEME1',
    '// REPLACEME2 REPLACEME2',
    '',
    '',
    '// replaceMe3',
    '// replaceMe4 replaceMe4',
    '// REPLACEME3',
    '// REPLACEME4 REPLACEME4',
  ].join('\n');

  const EXPECTED_CSS_MATCHES = [
    {lineLabel: '1', lineContent: 'div.searchTestUniqueString {'},
    {lineLabel: '5', lineContent: 'div.searchTestUniqueString:hover {'},
    {lineLabel: '6', lineContent: '    /* another searchTestUniqueString occurrence */'},
  ];

  const EXPECTED_HTML_MATCHES = [
    {lineLabel: '5', lineContent: '<script>window.eval("function searchTestUniqueString() {}");</script>'},
    {lineLabel: '7', lineContent: '<div>searchTestUniqueString</div>'},
    {lineLabel: '9', lineContent: '<!-- searchTestUniqueString -->'},
    {lineLabel: '11', lineContent: '<div id="searchTestUniqueString">div text</div>'},
  ];

  const EXPECTED_JS_MATCHES = [
    {lineLabel: '1', lineContent: 'function searchTestUniqueString()'},
    {
      lineLabel: '4',
      lineContent: '    // searchTestUniqueString two occurrences on the same line searchTestUniqueString',
    },
    {
      lineLabel: '4',
      lineContent: '    // searchTestUniqueString two occurrences on the same line searchTestUniqueString',
    },
    {lineLabel: '5', lineContent: '    // searchTestUniqueString on the next line.'},
    {lineLabel: '11', lineContent: '    searchTestUniqueString();'},
    {lineLabel: '12', lineContent: '    // SEARCHTestUniqueString();'},
  ];

  class MultiFilePlatformFileSystem extends Persistence.PlatformFileSystem.PlatformFileSystem {
    readonly #contents: Map<Platform.DevToolsPath.UrlString, string>;

    constructor(
        path: Platform.DevToolsPath.UrlString,
        contents: Map<Platform.DevToolsPath.UrlString, string>,
    ) {
      super(path, Persistence.PlatformFileSystem.PlatformFileSystemType.WORKSPACE_PROJECT, false);
      this.#contents = contents;
    }

    override initialFilePaths(): Platform.DevToolsPath.EncodedPathString[] {
      return [...this.#contents.keys()].map(
          url => Common.ParsedURL.ParsedURL.sliceUrlToEncodedPathString(url, this.path().length + 1));
    }

    override supportsAutomapping(): boolean {
      return false;
    }

    override contentType(path: string): Common.ResourceType.ResourceType {
      const ext = Common.ParsedURL.ParsedURL.extractExtension(path);
      return Common.ResourceType.ResourceType.fromMimeType(Common.ResourceType.mimeTypeByExtension.get(ext) ??
                                                           'text/plain');
    }

    override async requestFileContent(filePath: Platform.DevToolsPath.EncodedPathString):
        Promise<TextUtils.ContentData.ContentDataOrError> {
      const content = this.#contents.get(Common.ParsedURL.ParsedURL.concatenate(this.path(), filePath));
      if (content === undefined) {
        return {error: 'File not found'};
      }
      return new TextUtils.ContentData.ContentData(content, false, 'text/plain');
    }

    override async searchInPath(_query: string, _progress: Common.Progress.Progress): Promise<string[]> {
      return [...this.#contents.keys()];
    }
  }

  function setupManyProjectsSearchFixture(): {
    fsJsUISourceCode: Workspace.UISourceCode.UISourceCode,
    networkJsUISourceCode: Workspace.UISourceCode.UISourceCode,
  } {
    const {uiSourceCode: networkJsUISourceCode} = createContentProviderUISourceCode({
      url: urlString`http://zzz.example/devtools/search/search.js`,
      content: SEARCH_JS_CONTENT,
      mimeType: 'text/javascript',
      projectType: Workspace.Workspace.projectTypes.Network,
      universe: backend.universe,
    });

    const fileContents = new Map<Platform.DevToolsPath.UrlString, string>([
      [urlString`file:///var/www/search.html`, SEARCH_HTML_CONTENT],
      [urlString`file:///var/www/search.js`, SEARCH_JS_CONTENT],
      [urlString`file:///var/www/search.css`, SEARCH_CSS_CONTENT],
    ]);
    const platformFileSystem = new MultiFilePlatformFileSystem(urlString`file:///var/www`, fileContents);
    const fsProject = new Persistence.FileSystemWorkspaceBinding.FileSystem(
        backend.universe.fileSystemWorkspaceBinding,
        platformFileSystem,
        backend.universe.workspace,
    );
    const fsJsUISourceCode = fsProject.uiSourceCodeForURL(urlString`file:///var/www/search.js`);
    assert.isOk(fsJsUISourceCode);

    return {fsJsUISourceCode, networkJsUISourceCode};
  }

  function summarizeResults(results: Search.SearchScope.SearchResult[]): Array<{
    description: string,
    matches: Array<{lineLabel: string, lineContent: string}>,
  }> {
    return results.map(result => {
      const matches: Array<{lineLabel: string, lineContent: string}> = [];
      for (let i = 0; i < result.matchesCount(); ++i) {
        matches.push({lineLabel: result.matchLabel(i), lineContent: result.matchLineContent(i)});
      }
      return {description: result.description(), matches};
    });
  }

  it('sorts network results before filesystem results across multiple projects', async () => {
    setupManyProjectsSearchFixture();

    const results = await runSearch('searchTestUniqueString');

    assert.deepEqual(summarizeResults(results), [
      {description: 'zzz.example/devtools/search/search.js', matches: EXPECTED_JS_MATCHES},
      {description: 'www/search.css', matches: EXPECTED_CSS_MATCHES},
      {description: 'www/search.html', matches: EXPECTED_HTML_MATCHES},
      {description: 'www/search.js', matches: EXPECTED_JS_MATCHES},
    ]);
  });

  it('prioritizes dirty files over clean files and searches working copies', async () => {
    const {fsJsUISourceCode, networkJsUISourceCode} = setupManyProjectsSearchFixture();
    fsJsUISourceCode.setWorkingCopy('FOO searchTestUniqueString BAR');
    networkJsUISourceCode.setWorkingCopy('FOO searchTestUniqueString BAR');

    const results = await runSearch('searchTestUniqueString');

    assert.deepEqual(summarizeResults(results), [
      {
        description: 'zzz.example/devtools/search/search.js',
        matches: [{lineLabel: '1', lineContent: 'FOO searchTestUniqueString BAR'}],
      },
      {
        description: 'www/search.js',
        matches: [{lineLabel: '1', lineContent: 'FOO searchTestUniqueString BAR'}],
      },
      {description: 'www/search.css', matches: EXPECTED_CSS_MATCHES},
      {description: 'www/search.html', matches: EXPECTED_HTML_MATCHES},
    ]);
  });

  describe('search in isolated filesystem files', () => {
    const FILE_SYSTEM_PATH = '/var/www' as Platform.DevToolsPath.RawPathString;
    const SEARCH_FILES = new Map<string, string>([
      ['search.html', SEARCH_HTML_CONTENT],
      ['search.js', SEARCH_JS_CONTENT],
      ['search.css', SEARCH_CSS_CONTENT],
    ]);

    let searchInPathStub:
        sinon.SinonStub<Parameters<Host.InspectorFrontendHostAPI.InspectorFrontendHostAPI['searchInPath']>, void>;
    let fileSystemAdded = false;

    function createFakeDOMFileSystem():
        NonNullable<ReturnType<Host.InspectorFrontendHostAPI.InspectorFrontendHostAPI['isolatedFileSystem']>> {
      const entries = [...SEARCH_FILES.entries()].map(([name, content]) => ({
                                                        isFile: true,
                                                        isDirectory: false,
                                                        name,
                                                        fullPath: `/${name}`,
                                                        file(successCallback: (file: File) => void): void {
                                                          successCallback(new File([content], name, {
                                                            type: 'text/plain',
                                                          }));
                                                        },
                                                      }));
      const rootEntry = {
        isFile: false,
        isDirectory: true,
        name: '',
        fullPath: '/',
        createReader() {
          let done = false;
          return {
            readEntries(successCallback: (entries: unknown[]) => void): void {
              const batch = done ? [] : entries;
              done = true;
              successCallback(batch);
            },
          };
        },
        getDirectory(_path: string, _flags: unknown, successCallback?: (entry: unknown) => void): void {
          successCallback?.(rootEntry);
        },
        getFile(rawPath: string, _flags: unknown, successCallback?: (entry: unknown) => void,
                errorCallback?: (error: DOMException) => void): void {
          const name = rawPath.startsWith('/') ? rawPath.slice(1) : rawPath;
          const entry = entries.find(candidate => candidate.name === name);
          if (entry) {
            successCallback?.(entry);
          } else {
            errorCallback?.(new DOMException(`Path not found: ${rawPath}`, 'NotFoundError'));
          }
        },
      };
      return {name: FILE_SYSTEM_PATH, root: rootEntry} as unknown as
          NonNullable<ReturnType<Host.InspectorFrontendHostAPI.InspectorFrontendHostAPI['isolatedFileSystem']>>;
    }

    beforeEach(async () => {
      fileSystemAdded = false;
      const fakeDOMFileSystem = createFakeDOMFileSystem();
      const host = Host.InspectorFrontendHost.InspectorFrontendHostInstance;
      sinon.stub(host, 'isolatedFileSystem').callsFake(name => name === FILE_SYSTEM_PATH ? fakeDOMFileSystem : null);
      searchInPathStub = sinon.stub(host, 'searchInPath').callsFake((requestId, fileSystemPath) => {
        queueMicrotask(() => {
          host.events.dispatchEventToListeners(Host.InspectorFrontendHostAPI.Events.SearchCompleted, {
            requestId,
            files: [...SEARCH_FILES.keys()].map(name =>
                                                    `${fileSystemPath}/${name}` as Platform.DevToolsPath.RawPathString),
          });
        });
      });

      const manager = backend.universe.isolatedFileSystemManager;
      void backend.universe.fileSystemWorkspaceBinding;
      const added = manager.once(Persistence.IsolatedFileSystemManager.Events.FileSystemAdded);
      host.events.dispatchEventToListeners(Host.InspectorFrontendHostAPI.Events.FileSystemAdded, {
        fileSystem: {
          type: '',
          fileSystemName: FILE_SYSTEM_PATH,
          rootURL: '',
          fileSystemPath: FILE_SYSTEM_PATH,
        },
      });
      await added;
      fileSystemAdded = true;
    });

    afterEach(() => {
      if (fileSystemAdded) {
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.dispatchEventToListeners(
            Host.InspectorFrontendHostAPI.Events.FileSystemRemoved, FILE_SYSTEM_PATH);
      }
    });

    function summarizeSortedResults(results: Search.SearchScope.SearchResult[]): ReturnType<typeof summarizeResults> {
      return summarizeResults(results).sort(
          (a, b) => Platform.StringUtilities.naturalOrderComparator(a.description, b.description));
    }

    it('searches case-insensitively across isolated filesystem files', async () => {
      const results = await runSearch('searchTestUniqueString', true);

      sinon.assert.calledOnceWithExactly(searchInPathStub, sinon.match.number, FILE_SYSTEM_PATH,
                                         'searchTestUniqueString');
      assert.deepEqual(summarizeSortedResults(results), [
        {description: 'www/search.css', matches: EXPECTED_CSS_MATCHES},
        {description: 'www/search.html', matches: EXPECTED_HTML_MATCHES},
        {description: 'www/search.js', matches: EXPECTED_JS_MATCHES},
      ]);
    });

    it('respects case sensitivity when ignoreCase is false', async () => {
      const results = await runSearch('searchTestUniqueString', false);

      assert.deepEqual(summarizeSortedResults(results), [
        {description: 'www/search.css', matches: EXPECTED_CSS_MATCHES},
        {description: 'www/search.html', matches: EXPECTED_HTML_MATCHES},
        {
          description: 'www/search.js',
          matches: [
            {lineLabel: '1', lineContent: 'function searchTestUniqueString()'},
            {
              lineLabel: '4',
              lineContent: '    // searchTestUniqueString two occurrences on the same line searchTestUniqueString',
            },
            {
              lineLabel: '4',
              lineContent: '    // searchTestUniqueString two occurrences on the same line searchTestUniqueString',
            },
            {lineLabel: '5', lineContent: '    // searchTestUniqueString on the next line.'},
            {lineLabel: '11', lineContent: '    searchTestUniqueString();'},
          ],
        },
      ]);
    });

    it('filters results by a single file: extension qualifier', async () => {
      assert.deepEqual(summarizeSortedResults(await runSearch('searchTestUniqueString file:html')), [
        {description: 'www/search.html', matches: EXPECTED_HTML_MATCHES},
      ]);

      assert.deepEqual(summarizeSortedResults(await runSearch('file:js searchTestUniqueString')), [
        {description: 'www/search.js', matches: EXPECTED_JS_MATCHES},
      ]);
    });

    it('returns no results when conflicting file: qualifiers are combined', async () => {
      assert.deepEqual(summarizeSortedResults(await runSearch('file:js searchTestUniqueString file:html')), []);
      assert.deepEqual(
          summarizeSortedResults(await runSearch('file:js searchTestUnique space String file:search file:html')), []);
      assert.deepEqual(
          summarizeSortedResults(await runSearch('file:js searchTestUnique file:html  space String file:search')), []);
    });

    it('matches space-separated words as a single phrase across files', async () => {
      const results = await runSearch('searchTestUnique space String');

      assert.deepEqual(summarizeSortedResults(results), [
        {
          description: 'www/search.css',
          matches: [{lineLabel: '10', lineContent: '/* searchTestUnique space String */'}],
        },
        {
          description: 'www/search.html',
          matches: [{lineLabel: '15', lineContent: '<!-- searchTestUnique space String -->'}],
        },
        {description: 'www/search.js', matches: [{lineLabel: '15', lineContent: '// searchTestUnique space String'}]},
      ]);
    });

    it('filters space-phrase queries by file: qualifiers', async () => {
      const expected = [
        {
          description: 'www/search.html',
          matches: [{lineLabel: '15', lineContent: '<!-- searchTestUnique space String -->'}],
        },
      ];

      assert.deepEqual(summarizeSortedResults(await runSearch('file:html searchTestUnique space String')), expected);
      assert.deepEqual(summarizeSortedResults(await runSearch('file:html searchTestUnique space String file:search')),
                       expected);
    });

    it('treats words separated by a file: qualifier as multiple queries', async () => {
      const expected = [
        {
          description: 'www/search.html',
          matches: [
            ...EXPECTED_HTML_MATCHES,
            {lineLabel: '15', lineContent: '<!-- searchTestUnique space String -->'},
            {lineLabel: '15', lineContent: '<!-- searchTestUnique space String -->'},
          ],
        },
      ];

      assert.deepEqual(summarizeSortedResults(await runSearch('searchTestUnique file:html  space String')), expected);
      sinon.assert.calledTwice(searchInPathStub);
      assert.strictEqual(searchInPathStub.firstCall.args[2], 'searchTestUnique');
      assert.strictEqual(searchInPathStub.secondCall.args[2], 'space String');

      assert.deepEqual(summarizeSortedResults(await runSearch('searchTestUnique file:html  space String file:search')),
                       expected);
    });

    it('excludes files matching negated -file: qualifiers', async () => {
      assert.deepEqual(summarizeSortedResults(await runSearch('searchTestUniqueString file:search -file:js -file:css')),
                       [
                         {description: 'www/search.html', matches: EXPECTED_HTML_MATCHES},
                       ]);

      assert.deepEqual(summarizeSortedResults(await runSearch('searchTestUnique -file:css  space String')), [
        {
          description: 'www/search.html',
          matches: [
            ...EXPECTED_HTML_MATCHES,
            {lineLabel: '15', lineContent: '<!-- searchTestUnique space String -->'},
            {lineLabel: '15', lineContent: '<!-- searchTestUnique space String -->'},
          ],
        },
        {
          description: 'www/search.js',
          matches: [
            ...EXPECTED_JS_MATCHES,
            {lineLabel: '15', lineContent: '// searchTestUnique space String'},
            {lineLabel: '15', lineContent: '// searchTestUnique space String'},
          ],
        },
      ]);
    });

    it('matches existing project name in file: query', async () => {
      const results = await runSearch('searchTestUnique file:www');

      assert.deepEqual(summarizeSortedResults(results), [
        {
          description: 'www/search.css',
          matches: [
            ...EXPECTED_CSS_MATCHES,
            {lineLabel: '10', lineContent: '/* searchTestUnique space String */'},
          ],
        },
        {
          description: 'www/search.html',
          matches: [
            ...EXPECTED_HTML_MATCHES,
            {lineLabel: '15', lineContent: '<!-- searchTestUnique space String -->'},
          ],
        },
        {
          description: 'www/search.js',
          matches: [
            ...EXPECTED_JS_MATCHES,
            {lineLabel: '15', lineContent: '// searchTestUnique space String'},
          ],
        },
      ]);
    });

    it('returns no results for a non-existent project name in file: query', async () => {
      assert.deepEqual(summarizeSortedResults(await runSearch('searchTestUnique file:zzz')), []);
    });

    it('searches working copy of a dirty isolated filesystem file', async () => {
      const fsJsUISourceCode = backend.universe.workspace.uiSourceCodeForURL(urlString`file:///var/www/search.js`);
      assert.isOk(fsJsUISourceCode);
      fsJsUISourceCode.setWorkingCopy('FOO searchTestUniqueString BAR');

      const results = await runSearch('searchTestUniqueString');

      assert.deepEqual(summarizeSortedResults(results), [
        {description: 'www/search.css', matches: EXPECTED_CSS_MATCHES},
        {description: 'www/search.html', matches: EXPECTED_HTML_MATCHES},
        {
          description: 'www/search.js',
          matches: [{lineLabel: '1', lineContent: 'FOO searchTestUniqueString BAR'}],
        },
      ]);
    });
  });

  describe('search in source-mapped files', () => {
    setupLocaleHooks();
    setupRuntimeHooks();

    it('searches across generated and source-mapped JS and CSS files', async () => {
      const baseUrl = 'http://127.0.0.1:8000/devtools/search/resources';
      const jsUrl = urlString`${`${baseUrl}/sourcemap-script.js`}`;
      const jsMapUrl = urlString`${`${baseUrl}/sourcemap-script.js.map`}`;
      const tsUrl = urlString`${`${baseUrl}/sourcemap-typescript.ts`}`;
      const cssUrl = urlString`${`${baseUrl}/sourcemap-style.css`}`;
      const cssMapUrl = urlString`${`${baseUrl}/sourcemap-style.css.map`}`;
      const scssUrl = urlString`${`${baseUrl}/sourcemap-sass.scss`}`;

      const jsContent = [
        'function doFoo() {',
        '    console.log(\'foo\');',
        '}',
        'window.foo = console.log.bind(console, \'foo\');',
        '//# sourceMappingURL=sourcemap-script.js.map',
      ].join('\n');
      const tsContent = [
        'function doFoo() {',
        '    console.log(\'foo\');',
        '}',
        'window.foo = console.log.bind(console, \'foo\');',
      ].join('\n');
      const cssContent = [
        'div {',
        '    color: blue;',
        '}',
        '/*# sourceMappingURL=sourcemap-style.css.map */',
      ].join('\n');
      const scssContent = [
        'div {',
        '    color: blue;',
        '}',
      ].join('\n');

      const jsSourceMap = JSON.stringify({
        version: 3,
        file: 'sourcemap-script.js',
        sourceRoot: '',
        sources: ['sourcemap-typescript.ts'],
        names: [],
        mappings: 'AAAA',
      });
      const cssSourceMap = JSON.stringify({
        version: 3,
        file: 'sourcemap-style.css',
        sourceRoot: '',
        sources: ['sourcemap-sass.scss'],
        names: [],
        mappings: 'AAAA',
      });

      const resources = new Map<string, string>([
        [jsMapUrl, jsSourceMap],
        [tsUrl, tsContent],
        [cssMapUrl, cssSourceMap],
        [scssUrl, scssContent],
      ]);
      sinon.stub(backend.universe.pageResourceLoader, 'loadResource').callsFake(async url => {
        const content = resources.get(url);
        if (content === undefined) {
          throw new Error(`Unexpected resource load: ${url}`);
        }
        return {content};
      });

      void backend.universe.debuggerWorkspaceBinding;
      void backend.universe.cssWorkspaceBinding;

      const target = backend.createTarget();
      const cssModel = target.model(SDK.CSSModel.CSSModel);
      assert.exists(cssModel);
      const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
      assert.exists(debuggerModel);

      createContentProviderUISourceCodes({
        items: [
          {url: jsUrl, content: jsContent, mimeType: 'text/javascript'},
          {url: cssUrl, content: cssContent, mimeType: 'text/css'},
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        universe: backend.universe,
      });

      const waitForUISourceCode = (expectedUrl: Platform.DevToolsPath.UrlString): Promise<void> => {
        if (backend.universe.workspace.uiSourceCodeForURL(expectedUrl)) {
          return Promise.resolve();
        }
        return new Promise<void>(resolve => {
          const descriptor = backend.universe.workspace.addEventListener(
              Workspace.Workspace.Events.UISourceCodeAdded,
              event => {
                if (event.data.url() === expectedUrl) {
                  Common.EventTarget.removeEventListeners([descriptor]);
                  resolve();
                }
              },
          );
        });
      };

      const tsAdded = waitForUISourceCode(tsUrl);
      const scssAdded = waitForUISourceCode(scssUrl);

      await backend.addScript(target, {url: jsUrl, content: jsContent}, {url: jsMapUrl, content: jsSourceMap});
      backend.cdpConnection.dispatchEvent(
          'CSS.styleSheetAdded',
          {
            header: {
              styleSheetId: 'style-1' as Protocol.DOM.StyleSheetId,
              frameId: 'frame-1' as Protocol.Page.FrameId,
              sourceURL: cssUrl,
              origin: Protocol.CSS.StyleSheetOrigin.Regular,
              title: '',
              disabled: false,
              isInline: false,
              isMutable: false,
              isConstructed: false,
              loadingFailed: false,
              startLine: 0,
              startColumn: 0,
              length: cssContent.length,
              endLine: 3,
              endColumn: 48,
              sourceMapURL: cssMapUrl,
            },
          },
          target.sessionId,
      );

      await Promise.all([tsAdded, scssAdded]);
      await debuggerModel.sourceMapManager().waitForSourceMapsProcessedForTest();
      await cssModel.sourceMapManager().waitForSourceMapsProcessedForTest();

      const resultUrls = (results: Search.SearchScope.SearchResult[]): Platform.DevToolsPath.UrlString[] =>
          results.map(result => {
            const revealable = result.matchRevealable(0);
            assert.instanceOf(revealable, Workspace.UISourceCode.UILocationRange);
            return revealable.uiSourceCode.url();
          });

      const cssResults = await runSearch('color: blue');
      assert.deepEqual(summarizeResults(cssResults), [
        {
          description: '127.0.0.1:8000/devtools/search/resources/sourcemap-sass.scss',
          matches: [{lineLabel: '2', lineContent: '    color: blue;'}],
        },
        {
          description: '127.0.0.1:8000/devtools/search/resources/sourcemap-style.css',
          matches: [{lineLabel: '2', lineContent: '    color: blue;'}],
        },
      ]);
      assert.deepEqual(resultUrls(cssResults), [scssUrl, cssUrl]);

      const jsResults = await runSearch('window.foo');
      assert.deepEqual(summarizeResults(jsResults), [
        {
          description: '127.0.0.1:8000/devtools/search/resources/sourcemap-script.js',
          matches: [{lineLabel: '4', lineContent: 'window.foo = console.log.bind(console, \'foo\');'}],
        },
        {
          description: '127.0.0.1:8000/devtools/search/resources/sourcemap-typescript.ts',
          matches: [{lineLabel: '4', lineContent: 'window.foo = console.log.bind(console, \'foo\');'}],
        },
      ]);
      assert.deepEqual(resultUrls(jsResults), [jsUrl, tsUrl]);
    });
  });
});
