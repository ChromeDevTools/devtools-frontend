// Copyright 2019 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Persistence from '../../models/persistence/persistence.js';
import * as Workspace from '../../models/workspace/workspace.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createFakeSetting} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockDebuggerBackend} from '../../testing/MockScopeChain.js';
import {beforeEachWithTeardown} from '../../testing/TestTeardown.js';
import type {TestUniverse} from '../../testing/TestUniverse.js';
import {
  createContentProviderUISourceCode,
  createContentProviderUISourceCodes,
  createFileSystemUISourceCode,
} from '../../testing/UISourceCodeHelpers.js';
import {createViewFunctionStub, type ViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as SourceFrame from '../../ui/legacy/components/source_frame/source_frame.js';
import * as UI from '../../ui/legacy/legacy.js';
import {html} from '../../ui/lit/lit.js';
import * as PanelCommon from '../common/common.js';

import * as SourcesComponents from './components/components.js';
import * as Sources from './sources.js';

const {urlString} = Platform.DevToolsPath;

describe('TabbedEditorContainer', () => {

  interface LocalSerializedHistoryItem {
    url: string;
    resourceTypeName: string;
    selectionRange?: TextUtils.TextRange.SerializedTextRange;
    scrollLineNumber?: number;
  }

  describe('TabbedEditorContainer View', () => {
    setupLocaleHooks();
    let testUniverse: TestUniverse;
    let persistence: Persistence.Persistence.PersistenceImpl;
    let tabbedEditorContainer: Sources.TabbedEditorContainer.TabbedEditorContainer;
    let viewStub: ViewFunctionStub<typeof Sources.TabbedEditorContainer.TabbedEditorContainer>;
    const views = new Map<Workspace.UISourceCode.UISourceCode, UI.Widget.Widget>();

    beforeEachWithTeardown(
        () => {
          views.clear();
          const backend = new MockDebuggerBackend();
          testUniverse = backend.universe;
          Root.DevToolsContext.setGlobalInstance(testUniverse.context as Root.DevToolsContext.WritableDevToolsContext);
          persistence = testUniverse.persistence;
          UI.ZoomManager.ZoomManager.instance(
              {forceNew: true, win: window, frontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance});
          const actionRegistryInstance = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});
          UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry: actionRegistryInstance});
          void testUniverse.networkPersistenceManager;

          viewStub = createViewFunctionStub(Sources.TabbedEditorContainer.TabbedEditorContainer);
          const setting = createFakeSetting<LocalSerializedHistoryItem[]>('previously-viewed-files', []);
          tabbedEditorContainer =
              new Sources.TabbedEditorContainer.TabbedEditorContainer(undefined, viewStub, uiSourceCode => {
                let view = views.get(uiSourceCode);
                if (!view) {
                  view = new UI.Widget.Widget();
                  views.set(uiSourceCode, view);
                }
                return view;
              });
          tabbedEditorContainer.previouslyViewedFilesSetting = setting;
        },
        () => {
          Root.DevToolsContext.setGlobalInstance(null);
          UI.ZoomManager.ZoomManager.removeInstance();
          UI.ShortcutRegistry.ShortcutRegistry.removeInstance();
          UI.ActionRegistry.ActionRegistry.removeInstance();
        });

    it('renders shortcuts in placeholder', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container, {includeCommonStyles: true});

      const input: Sources.TabbedEditorContainer.TabbedEditorViewInput = {
        openTabs: [],
        leftToolbarItems: [],
        rightToolbarItems: [],
        tabDelegate: {closeTabs: () => {}, onContextMenu: () => {}},
        shortcuts: [
          {
            description: 'Open file' as Platform.UIString.LocalizedString,
            onClick: () => {},
            keys: ['Ctrl+P'],
          },
          {
            description: '' as Platform.UIString.LocalizedString,
            onClick: () => {},
            keys: [],
          },
        ],
        onAddFileSystemClicked: () => {},
        onConnectAutomaticFileSystem: () => {},
        onClose: () => {},
        onTabOrderChanged: () => {},
        onSelect: () => {},
      };

      Sources.TabbedEditorContainer.DEFAULT_VIEW(input, undefined, container);
      await raf();

      const tabbedPane = container.querySelector('devtools-tabbed-pane');
      const placeholder = tabbedPane?.shadowRoot?.querySelector('.sources-placeholder') as HTMLElement;
      assert.exists(placeholder);

      const shortcutLines = placeholder.querySelectorAll('.shortcut-line');
      assert.lengthOf(shortcutLines, 2);

      const button = shortcutLines[0].querySelector('button');
      assert.exists(button);
      assert.strictEqual(button?.textContent, 'Open file');

      const keys = Array.from(shortcutLines[0].querySelectorAll('.keybinds-key span')).map(span => span.textContent);
      assert.lengthOf(keys, 1);

      assert.notExists(shortcutLines[1].querySelector('button'));
    });

    it('triggers addFileSystem when select folder button is clicked', async () => {
      const addFileSystemStub = sinon.stub();
      const container = document.createElement('div');
      renderElementIntoDOM(container, {includeCommonStyles: true});

      const input: Sources.TabbedEditorContainer.TabbedEditorViewInput = {
        openTabs: [],
        leftToolbarItems: [],
        rightToolbarItems: [],
        tabDelegate: {closeTabs: () => {}, onContextMenu: () => {}},
        shortcuts: [],
        onAddFileSystemClicked: addFileSystemStub,
        onConnectAutomaticFileSystem: () => {},
        onClose: () => {},
        onTabOrderChanged: () => {},
        onSelect: () => {},
      };

      Sources.TabbedEditorContainer.DEFAULT_VIEW(input, undefined, container);
      await raf();

      const tabbedPane = container.querySelector('devtools-tabbed-pane');
      const placeholder = tabbedPane?.shadowRoot?.querySelector('.sources-placeholder') as HTMLElement;
      assert.exists(placeholder);

      const button = placeholder.querySelector('button');
      assert.exists(button);
      assert.strictEqual(button?.textContent, 'Select folder');

      button?.click();
      sinon.assert.calledOnce(addFileSystemStub);
    });

    it('does not leak duplicate script source frames when inactive tab is closed', async () => {
      const editorContainer = new Sources.TabbedEditorContainer.TabbedEditorContainer();
      const url = urlString`http://localhost/script.js`;
      const url2 = urlString`http://localhost/script2.js`;
      renderElementIntoDOM(editorContainer);
      const disposeSpy = sinon.spy(Sources.UISourceCodeFrame.UISourceCodeFrame.prototype, 'dispose');
      try {
        const {uiSourceCode: canonicalScript} = createContentProviderUISourceCode({
          url,
          mimeType: 'text/javascript',
          universe: testUniverse,
        });
        editorContainer.showFile(canonicalScript);
        await raf();
        const {uiSourceCode: duplicateScript} = createContentProviderUISourceCode({
          url,
          mimeType: 'text/javascript',
          universe: testUniverse,
        });
        editorContainer.showFile(duplicateScript);
        await raf();
        const {uiSourceCode: otherScript} = createContentProviderUISourceCode({
          url: url2,
          mimeType: 'text/javascript',
          universe: testUniverse,
        });
        editorContainer.showFile(otherScript);
        await raf();
        editorContainer.closeFile(canonicalScript);
        await raf();
        const isDisposed = disposeSpy.thisValues.some((val: Sources.UISourceCodeFrame.UISourceCodeFrame) =>
                                                          val.uiSourceCode?.() === duplicateScript);
        assert.isTrue(isDisposed, 'Duplicate script source frame was not disposed');
      } finally {
        disposeSpy.restore();
        editorContainer.detach();
      }
    });

    it('renders open tabs correctly', async () => {
      const consoleWarnStub = sinon.stub(console, 'warn');
      const container = document.createElement('div');
      container.style.width = '800px';
      container.style.height = '300px';
      container.style.display = 'flex';
      container.style.flexDirection = 'column';
      renderElementIntoDOM(container, {includeCommonStyles: true});

      const stubUiSourceCode = sinon.createStubInstance(Workspace.UISourceCode.UISourceCode);

      const input: Sources.TabbedEditorContainer.TabbedEditorViewInput = {
        openTabs: [
          {
            tabId: 'tab-active',
            title: 'active.js',
            tooltip: 'active.js',
            uiSourceCode: stubUiSourceCode,
            isCloseable: true,
            hasLoadError: false,
            hasUnsavedCommittedChanges: false,
          },
          {
            tabId: 'tab-error',
            title: 'error.js',
            tooltip: 'error.js',
            uiSourceCode: stubUiSourceCode,
            isCloseable: true,
            hasLoadError: true,
            hasUnsavedCommittedChanges: false,
          },
          {
            tabId: 'tab-persisted',
            title: 'persisted.js',
            tooltip: 'persisted.js',
            uiSourceCode: stubUiSourceCode,
            isCloseable: true,
            hasLoadError: false,
            hasUnsavedCommittedChanges: false,
            icon: html`<devtools-icon class="small dot green" name="document"></devtools-icon>`,
          },
          {
            tabId: 'tab-unsaved',
            title: 'unsaved.js',
            tooltip: 'unsaved.js',
            uiSourceCode: stubUiSourceCode,
            isCloseable: true,
            hasLoadError: false,
            hasUnsavedCommittedChanges: true,
          },
        ],
        activeTabId: 'tab-active',
        leftToolbarItems: [],
        rightToolbarItems: [],
        tabDelegate: {
          closeTabs: () => {},
          onContextMenu: () => {},
        },
        shortcuts: [],
        onAddFileSystemClicked: () => {},
        onConnectAutomaticFileSystem: () => {},
        onClose: () => {},
        onTabOrderChanged: () => {},
        onSelect: () => {},
      };

      Sources.TabbedEditorContainer.DEFAULT_VIEW(input, undefined, container);
      await raf();
      const activeTabElement = container.querySelector('#tab-active');
      assert.exists(activeTabElement);
      assert.isFalse(activeTabElement.hasAttribute('title'));
      assert.strictEqual(activeTabElement.getAttribute('label'), 'active.js');
      assert.strictEqual(activeTabElement.getAttribute('tab-tooltip'), 'active.js');
      await assertScreenshot('sources/tabbed-editor-container-tabs.png');
      sinon.assert.calledWith(
          consoleWarnStub,
          sinon.match(/aria-details.*tab-tooltip-tab-unsaved/),
      );
    });

    it('renders tab content elements with label and tab-tooltip instead of title', async () => {
      const host = new UI.Widget.Widget();
      renderElementIntoDOM(host, {includeCommonStyles: true});

      const networkUrl = urlString`https://example.com/foo.js`;
      const {uiSourceCode} = createContentProviderUISourceCode({
        url: networkUrl,
        mimeType: 'text/javascript',
        projectType: Workspace.Workspace.projectTypes.Network,
        universe: testUniverse,
      });

      tabbedEditorContainer.showFile(uiSourceCode);
      assert.lengthOf(viewStub.input.openTabs, 1);
      assert.strictEqual(viewStub.input.openTabs[0].title, 'foo.js');
      assert.strictEqual(viewStub.input.openTabs[0].tooltip, 'https://example.com/foo.js');

      Sources.TabbedEditorContainer.DEFAULT_VIEW(viewStub.input, undefined, host.contentElement);
      await raf();

      const tabId = viewStub.input.openTabs[0].tabId;
      const tabContentElement = host.contentElement.querySelector(`#${tabId}`);
      assert.exists(tabContentElement);
      assert.isFalse(tabContentElement.hasAttribute('title'));
      assert.strictEqual(tabContentElement.getAttribute('label'), 'foo.js');
      assert.strictEqual(tabContentElement.getAttribute('tab-tooltip'), 'https://example.com/foo.js');
    });

    it('truncates long UISourceCode display names in editor tab titles', async () => {
      const host = new UI.Widget.Widget();
      renderElementIntoDOM(host, {includeCommonStyles: true});

      const baseUrl = 'http://127.0.0.1:8000/devtools/sources/debugger-ui/folder/';
      const expectedTabs = [
        {
          url: urlString`${baseUrl}filename?parameter=value&nnn=1`,
          title: 'filename?parameter=value&nnn=1',
        },
        {
          url: urlString`${baseUrl}very-long-filename-123456?nn=1`,
          title: 'very-long-filename-123456?nn=1',
        },
        {
          url: urlString`${baseUrl}too-long-filename-1234567890?nn=1`,
          title: 'too-long-filena…234567890?nn=1',
        },
        {
          url: urlString`${baseUrl}long-filename?parameter=value&nnn=1`,
          title: 'long-filename?p…er=value&nnn=1',
        },
        {
          url: urlString`${baseUrl}too-long-filename-1234567890?parameter=value&nnn=1`,
          title: 'too-long-filena…er=value&nnn=1',
        },
      ];

      const {uiSourceCodes} = createContentProviderUISourceCodes({
        items: expectedTabs.map(({url}) => ({url, mimeType: 'text/javascript'})),
        projectType: Workspace.Workspace.projectTypes.Network,
        universe: testUniverse,
      });

      for (const uiSourceCode of uiSourceCodes) {
        tabbedEditorContainer.showFile(uiSourceCode);
      }

      assert.deepEqual(
          viewStub.input.openTabs.map(({title, tooltip}) => ({title, tooltip})),
          expectedTabs.map(({url, title}) => ({title, tooltip: url})),
      );

      Sources.TabbedEditorContainer.DEFAULT_VIEW(viewStub.input, undefined, host.contentElement);
      await raf();

      const tabbedPane = host.contentElement.querySelector<UI.TabbedPane.TabbedPaneElement>('devtools-tabbed-pane');
      assert.exists(tabbedPane);
      assert.deepEqual(
          tabbedPane.tabs.map(({title, tabTooltip}) => ({title, tabTooltip})),
          expectedTabs.map(({url, title}) => ({title, tabTooltip: url})),
      );
    });

    it('keeps selected tab when persistence binding is created', async () => {
      const networkUrl = urlString`https://example.com/foo.js`;
      const fsUrlfoo = urlString`file:///var/www/foo.js`;
      const fsUrlbar = urlString`file:///var/www/bar.js`;

      const {uiSourceCode: networkSourceCode} = createContentProviderUISourceCode({
        url: networkUrl,
        mimeType: 'text/javascript',
        projectType: Workspace.Workspace.projectTypes.Network,
        universe: testUniverse,
      });

      const {uiSourceCode: fsSourceCode} = createFileSystemUISourceCode({
        url: fsUrlfoo,
        mimeType: 'text/javascript',
        fileSystemPath: 'file:///var/www',
        autoMapping: true,
        universe: testUniverse,
      });

      const {uiSourceCode: barSourceCode} = createFileSystemUISourceCode({
        url: fsUrlbar,
        mimeType: 'text/javascript',
        fileSystemPath: 'file:///var/www',
        universe: testUniverse,
      });

      // Open tabs.
      tabbedEditorContainer.showFile(barSourceCode);
      tabbedEditorContainer.showFile(networkSourceCode);
      tabbedEditorContainer.showFile(fsSourceCode);

      // Verify initial tabs.
      assert.lengthOf(viewStub.input.openTabs, 3);
      assert.strictEqual(viewStub.input.openTabs[0].title, 'bar.js');
      assert.strictEqual(viewStub.input.openTabs[1].title, 'foo.js');
      assert.strictEqual(viewStub.input.openTabs[2].title, 'foo.js');
      assert.strictEqual(viewStub.input.activeTabId, viewStub.input.openTabs[2].tabId);

      // Create binding.
      const binding = new Persistence.Persistence.PersistenceBinding(networkSourceCode, fsSourceCode);
      await persistence.addBinding(binding);

      // Verify tabs after binding.
      assert.lengthOf(viewStub.input.openTabs, 2);
      assert.strictEqual(viewStub.input.openTabs[0].title, 'bar.js');
      assert.strictEqual(viewStub.input.openTabs[1].title, 'foo.js');
      assert.strictEqual(viewStub.input.activeTabId, viewStub.input.openTabs[1].tabId);
    });

    it('replaces network tab with file system tab when persistence binding is established', async () => {
      const networkUrl = urlString`http://127.0.0.1:8000/devtools/persistence/resources/foo.js`;
      const fsUrl = urlString`file:///var/www/devtools/persistence/resources/foo.js`;

      const {uiSourceCode: networkSourceCode} = createContentProviderUISourceCode({
        url: networkUrl,
        mimeType: 'text/javascript',
        projectType: Workspace.Workspace.projectTypes.Network,
        universe: testUniverse,
      });

      const {uiSourceCode: fsSourceCode} = createFileSystemUISourceCode({
        url: fsUrl,
        mimeType: 'text/javascript',
        fileSystemPath: 'file:///var/www',
        autoMapping: true,
        universe: testUniverse,
      });

      // Open the network tab.
      tabbedEditorContainer.showFile(networkSourceCode);

      // Verify that the network tab is opened.
      assert.lengthOf(viewStub.input.openTabs, 1);
      assert.strictEqual(viewStub.input.openTabs[0].uiSourceCode, networkSourceCode);

      // Create binding.
      const binding = new Persistence.Persistence.PersistenceBinding(networkSourceCode, fsSourceCode);
      await persistence.addBinding(binding);

      // Verify tabs after binding: network tab is replaced by the file system tab.
      assert.lengthOf(viewStub.input.openTabs, 1);
      assert.strictEqual(viewStub.input.openTabs[0].uiSourceCode, fsSourceCode);
    });

    it('opens filesystem UISourceCode when network UISourceCode with persistence binding is shown', async () => {
      const networkUrl = urlString`http://127.0.0.1:8000/devtools/persistence/resources/foo.js`;
      const fsUrl = urlString`file:///var/www/devtools/persistence/resources/foo.js`;

      const {uiSourceCode: networkSourceCode} = createContentProviderUISourceCode({
        url: networkUrl,
        mimeType: 'text/javascript',
        projectType: Workspace.Workspace.projectTypes.Network,
        universe: testUniverse,
      });

      const {uiSourceCode: fsSourceCode} = createFileSystemUISourceCode({
        url: fsUrl,
        mimeType: 'text/javascript',
        fileSystemPath: 'file:///var/www',
        autoMapping: true,
        universe: testUniverse,
      });

      // Create binding.
      const binding = new Persistence.Persistence.PersistenceBinding(networkSourceCode, fsSourceCode);
      await persistence.addBinding(binding);

      // Show the network file.
      tabbedEditorContainer.showFile(networkSourceCode);

      // Verify that the filesystem tab is opened, not the network one.
      assert.lengthOf(viewStub.input.openTabs, 1);
      assert.strictEqual(viewStub.input.openTabs[0].uiSourceCode, fsSourceCode);
      assert.strictEqual(tabbedEditorContainer.currentFile(), fsSourceCode);
    });

    it('creates new source view of updated type when renamed file requires a different viewer', async () => {
      const editorContainer = new Sources.TabbedEditorContainer.TabbedEditorContainer();
      const {uiSourceCode, project} = createFileSystemUISourceCode({
        url: urlString`file:///path/to/overrides/example.html`,
        mimeType: 'text/html',
        universe: testUniverse,
      });
      project.canSetFileContent = () => true;
      project.rename = (_uiSourceCode: Workspace.UISourceCode.UISourceCode, newName: string,
                        callback: (arg0: boolean, arg1?: string, arg2?: Platform.DevToolsPath.UrlString,
                                   arg3?: Common.ResourceType.ResourceType) => void) => {
        const newURL = urlString`${'file:///path/to/overrides/' + newName}`;
        let newContentType = Common.ResourceType.resourceTypes.Document;
        if (newName.endsWith('.jpg')) {
          newContentType = Common.ResourceType.resourceTypes.Image;
        } else if (newName.endsWith('.woff')) {
          newContentType = Common.ResourceType.resourceTypes.Font;
        }
        callback(true, newName, newURL, newContentType);
      };

      editorContainer.viewForFile(uiSourceCode);
      assert.instanceOf(editorContainer.getCreatedSourceView(uiSourceCode),
                        Sources.UISourceCodeFrame.UISourceCodeFrame);

      await uiSourceCode.rename('newName.html' as Platform.DevToolsPath.RawPathString);
      assert.instanceOf(editorContainer.getCreatedSourceView(uiSourceCode),
                        Sources.UISourceCodeFrame.UISourceCodeFrame);

      await uiSourceCode.rename('image.jpg' as Platform.DevToolsPath.RawPathString);
      assert.instanceOf(editorContainer.getCreatedSourceView(uiSourceCode), SourceFrame.ImageView.ImageView);

      await uiSourceCode.rename('font.woff' as Platform.DevToolsPath.RawPathString);
      assert.instanceOf(editorContainer.getCreatedSourceView(uiSourceCode), SourceFrame.FontView.FontView);
      editorContainer.detach();
    });

    it('creates a HeadersView when the filename is \'.headers\'', () => {
      const editorContainer = new Sources.TabbedEditorContainer.TabbedEditorContainer();
      const uiSourceCode = new Workspace.UISourceCode.UISourceCode(
          {} as Persistence.FileSystemWorkspaceBinding.FileSystem,
          urlString`file:///path/to/overrides/www.example.com/.headers`, Common.ResourceType.resourceTypes.Document);
      sinon.stub(uiSourceCode, 'mimeType').returns('text/plain');
      editorContainer.viewForFile(uiSourceCode);
      assert.instanceOf(editorContainer.getCreatedSourceView(uiSourceCode), SourcesComponents.HeadersView.HeadersView);
      editorContainer.detach();
    });

    it('records the correct media type in the DevTools.SourcesPanelFileOpened metric', async () => {
      const editorContainer = new Sources.TabbedEditorContainer.TabbedEditorContainer();
      const {uiSourceCode} = createFileSystemUISourceCode({
        url: urlString`file:///path/to/project/example.ts`,
        mimeType: 'text/typescript',
        content: 'export class Foo {}',
        universe: testUniverse,
      });
      const sourcesPanelFileOpenedSpy = sinon.spy(Host.userMetrics, 'sourcesPanelFileOpened');
      const contentLoadedPromise = new Promise(res => window.addEventListener('source-file-loaded', res));
      const widget = editorContainer.viewForFile(uiSourceCode);
      assert.instanceOf(widget, Sources.UISourceCodeFrame.UISourceCodeFrame);

      sinon.stub(widget, 'loadPlugins' as keyof typeof widget);
      widget.wasShown();

      await contentLoadedPromise;

      sinon.assert.calledWithExactly(sourcesPanelFileOpenedSpy, 'text/typescript');
      editorContainer.detach();
    });

    it('forwards the active UISourceCode to ExtensionServer.sourceSelectionChanged on editor selection update',
       async () => {
         const editorContainer = new Sources.TabbedEditorContainer.TabbedEditorContainer();
         renderElementIntoDOM(editorContainer);
         const url = urlString`http://localhost/selection.js`;
         const {uiSourceCode: canonicalScript} = createContentProviderUISourceCode({
           url,
           projectId: 'canonical-project',
           mimeType: 'text/javascript',
           content: 'const sampleValue = 42;',
           universe: testUniverse,
         });
         const {uiSourceCode: duplicateScript} = createContentProviderUISourceCode({
           url,
           projectId: 'duplicate-project',
           mimeType: 'text/javascript',
           content: 'const secondValue = 99;',
           universe: testUniverse,
         });
         const selectionSpy =
             sinon.spy(PanelCommon.ExtensionServer.ExtensionServer.instance(), 'sourceSelectionChanged');
         try {
           editorContainer.showFile(canonicalScript);
           const widget = editorContainer.visibleView;
           assert.instanceOf(widget, Sources.UISourceCodeFrame.UISourceCodeFrame);
           sinon.stub(widget, 'loadPlugins' as keyof typeof widget);
           await widget.setContent('const sampleValue = 42;');
           selectionSpy.resetHistory();

           widget.textEditor.editor.dispatch({selection: {anchor: 6, head: 17}});
           sinon.assert.calledOnceWithExactly(selectionSpy, sinon.match.same(canonicalScript),
                                              new TextUtils.TextRange.TextRange(0, 6, 0, 17));

           selectionSpy.resetHistory();
           editorContainer.showFile(duplicateScript);

           // Dispatch synchronously before UISourceCodeFrame.setUISourceCode's async microtask settles
           // (mirroring TabbedEditorContainer.showSourceLocation -> revealPosition).
           widget.textEditor.editor.dispatch({selection: {anchor: 0, head: 5}});
           sinon.assert.calledOnceWithExactly(selectionSpy, sinon.match.same(duplicateScript),
                                              new TextUtils.TextRange.TextRange(0, 0, 0, 5),
                                              sinon.match.same(canonicalScript));

           // Hold the content swap open: uiSourceCode() already returns the duplicate, but the editor
           // still shows the canonical text, so the canonical UISourceCode must still be forwarded.
           let finishSwap = (): void => {};
           const setContentStub =
               sinon.stub(widget as unknown as {setContentDataOrError: () => Promise<void>}, 'setContentDataOrError')
                   .callsFake(() => new Promise<void>(resolve => {
                                finishSwap = resolve;
                              }));
           await raf();
           assert.strictEqual(widget.uiSourceCode(), duplicateScript);
           selectionSpy.resetHistory();
           widget.textEditor.editor.dispatch({selection: {anchor: 0, head: 3}});
           sinon.assert.calledOnceWithExactly(selectionSpy, sinon.match.same(duplicateScript),
                                              new TextUtils.TextRange.TextRange(0, 0, 0, 3),
                                              sinon.match.same(canonicalScript));
           setContentStub.restore();
           finishSwap();

           await raf();
           await widget.setContent('const secondValue = 99;');
           selectionSpy.resetHistory();

           widget.textEditor.editor.dispatch({selection: {anchor: 6, head: 17}});
           sinon.assert.calledOnceWithExactly(selectionSpy, sinon.match.same(duplicateScript),
                                              new TextUtils.TextRange.TextRange(0, 6, 0, 17));
         } finally {
           selectionSpy.restore();
           editorContainer.detach();
         }
       });
  });
});

describe('TabbedEditorContainer', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  describe('tabbed editor', () => {
    it('doesn\'t shuffle tabs when bindings are dropped and re-added', () => {
      const actionRegistryInstance = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});
      Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
      Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance();
      UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry: actionRegistryInstance});

      const setting =
          createFakeSetting<Sources.TabbedEditorContainer.SerializedHistoryItem[]>('previouslyViewedFilesSetting', []);
      const viewStub = createViewFunctionStub(Sources.TabbedEditorContainer.TabbedEditorContainer);
      const tabbedEditorContainer =
          new Sources.TabbedEditorContainer.TabbedEditorContainer(undefined, viewStub, () => new UI.Widget.Widget());
      tabbedEditorContainer.previouslyViewedFilesSetting = setting;

      const {uiSourceCode: uiSourceCode1} =
          createContentProviderUISourceCode({url: urlString`http://localhost/foo.js`, mimeType: 'text/javascript'});
      const {uiSourceCode: uiSourceCode2} =
          createContentProviderUISourceCode({url: urlString`http://localhost/bar.js`, mimeType: 'text/javascript'});
      const {uiSourceCode: uiSourceCode3} =
          createContentProviderUISourceCode({url: urlString`http://localhost/baz.js`, mimeType: 'text/javascript'});

      tabbedEditorContainer.showFile(uiSourceCode1);
      tabbedEditorContainer.showFile(uiSourceCode2);
      tabbedEditorContainer.showFile(uiSourceCode3);

      const {uiSourceCode: fsUiSourceCode1} = createFileSystemUISourceCode(
          {url: urlString`file:///var/www/devtools/persistence/resources/foo.js`, mimeType: 'text/javascript'});
      const {uiSourceCode: fsUiSourceCode2} = createFileSystemUISourceCode(
          {url: urlString`file:///var/www/devtools/persistence/resources/bar.js`, mimeType: 'text/javascript'});
      const {uiSourceCode: fsUiSourceCode3} = createFileSystemUISourceCode(
          {url: urlString`file:///var/www/devtools/persistence/resources/baz.js`, mimeType: 'text/javascript'});

      const binding1 = new Persistence.Persistence.PersistenceBinding(uiSourceCode1, fsUiSourceCode1);
      const binding2 = new Persistence.Persistence.PersistenceBinding(uiSourceCode2, fsUiSourceCode2);
      const binding3 = new Persistence.Persistence.PersistenceBinding(uiSourceCode3, fsUiSourceCode3);

      Persistence.Persistence.PersistenceImpl.instance().dispatchEventToListeners(
          Persistence.Persistence.Events.BindingCreated, binding1);
      Persistence.Persistence.PersistenceImpl.instance().dispatchEventToListeners(
          Persistence.Persistence.Events.BindingCreated, binding2);
      Persistence.Persistence.PersistenceImpl.instance().dispatchEventToListeners(
          Persistence.Persistence.Events.BindingCreated, binding3);

      const tabTitles = viewStub.input.openTabs.map(t => t.title);
      assert.deepEqual(tabTitles, ['foo.js', 'bar.js', 'baz.js']);
      assert.strictEqual(tabbedEditorContainer.currentFile(), fsUiSourceCode3);
    });
  });
});
