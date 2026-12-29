// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, before, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as AiAssistance from '../../models/ai_assistance/ai_assistance.js';
import * as WebMCP from '../../models/web_mcp/web_mcp.js';
import {assertNoAxeViolations} from '../../testing/AxeHelpers.js';
import {findMenuItemWithLabel, getContextMenuForElement} from '../../testing/ContextMenuHelpers.js';
import {doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget, expectConsoleLogs, updateHostConfig} from '../../testing/EnvironmentHelpers.js';
import {expectCall, spyCall} from '../../testing/ExpectStubCall.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {
  createResource,
  FRAME_URL,
  getInitializedResourceTreeModel,
  getMainFrame,
  mockResourceTree,
} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as SourceFrame from '../../ui/legacy/components/source_frame/source_frame.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';

import * as Application from './application.js';

const {html} = Lit;

const {urlString} = Platform.DevToolsPath;

describe('ApplicationPanelSidebar', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  let connection: MockCDPConnection;
  let target: SDK.Target.Target;
  let tabTarget: SDK.Target.Target;
  let showViewStub: sinon.SinonStub;

  const TEST_EXTENSION_NAME = 'Test Extension';

  beforeEach(() => {
    SDK.ChildTargetManager.ChildTargetManager.install();
    connection = new MockCDPConnection();
    mockResourceTree(connection);
    tabTarget = createTarget({type: SDK.Target.Type.TAB, connection});
    createTarget({parentTarget: tabTarget, subtype: 'prerender'});
    target = createTarget({parentTarget: tabTarget});
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    showViewStub = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();  // Silence console error
  });

  it('shows WebMCP tree element', async () => {
    Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();
    assert.exists(sidebar.webMcpTreeElement);
  });

  it('reveals a WebMCP tool through WebMCPToolRevealer', async () => {
    const panel = Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    renderElementIntoDOM(panel);
    const webMCPModel = target.model(WebMCP.WebMCPModel.WebMCPModel);
    assert.exists(webMCPModel);
    webMCPModel.toolsAdded({
      tools: [
        {
          toolId: 'tool-1' as Protocol.WebMCP.ToolId,
          name: 'bookFlight',
          description: 'Book a flight',
          inputSchema: {type: 'object'},
          frameId: 'frame-1' as Protocol.Page.FrameId,
        },
      ],
    });
    const tool = webMCPModel.toolForId('tool-1' as Protocol.WebMCP.ToolId);
    assert.exists(tool);

    const revealer = new Application.ResourcesPanel.WebMCPToolRevealer();
    await revealer.reveal(tool);
    await UI.Widget.Widget.allUpdatesComplete;

    sinon.assert.calledOnceWithExactly(showViewStub, 'resources');
    const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();
    assert.exists(sidebar.webMcpTreeElement);
    assert.isTrue(sidebar.webMcpTreeElement.selected);
    assert.instanceOf(panel.visibleView, Application.WebMCPView.WebMCPView);
    const detailsSplitView =
        panel.visibleView.contentElement.querySelector('devtools-split-view[name="webmcp-details-split-view"]');
    assert.exists(detailsSplitView);
    assert.strictEqual(detailsSplitView.getAttribute('show'), 'both');
    const detailsGrid = panel.visibleView.contentElement.querySelector('.tool-details-grid');
    assert.exists(detailsGrid);
    assert.include(detailsGrid.textContent, 'bookFlight');
  });

  it('shows Ads panel only if the Ads panel config is enabled', async () => {
    updateHostConfig({devToolsAdsPanel: {enabled: true}});
    Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    let sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();
    assert.exists(sidebar.adsTreeElement);

    updateHostConfig({devToolsAdsPanel: {enabled: false}});
    Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();
    assert.isUndefined(sidebar.adsTreeElement);
  });

  it('shows Private Verification Tokens when the config is enabled', async () => {
    updateHostConfig({devToolsPrivateVerificationTokens: {enabled: true}});
    const panel = Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const showViewSpy = sinon.spy(panel, 'showView');
    const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();
    assert.exists(sidebar.privateVerificationTokensTreeElement);

    sidebar.privateVerificationTokensTreeElement.onselect(false);
    sinon.assert.calledOnceWithExactly(
        showViewSpy, sinon.match.instanceOf(Application.PrivateVerificationTokensView.PrivateVerificationTokensView));
  });

  it('does not show Private Verification Tokens when the config is disabled', async () => {
    updateHostConfig({devToolsPrivateVerificationTokens: {enabled: false}});
    Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();
    assert.isUndefined(sidebar.privateVerificationTokensTreeElement);
  });

  it('shows cookies for all frames', async () => {
    Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    sinon.stub(resourceTreeModel, 'frames').returns([
      {
        url: 'https://example.com/',
        unreachableUrl: () => null,
        resourceTreeModel: () => resourceTreeModel,
      } as unknown as SDK.ResourceTreeModel.ResourceTreeFrame,
      {
        url: 'https://example.com/admin/',
        unreachableUrl: () => null,
        resourceTreeModel: () => resourceTreeModel,
      } as unknown as SDK.ResourceTreeModel.ResourceTreeFrame,
      {
        url: 'https://example.org/',
        unreachableUrl: () => null,
        resourceTreeModel: () => resourceTreeModel,
      } as unknown as SDK.ResourceTreeModel.ResourceTreeFrame,
    ]);
    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.CachedResourcesLoaded, resourceTreeModel);

    assert.strictEqual(sidebar.cookieListTreeElement.childCount(), 2);
    assert.deepEqual(
        sidebar.cookieListTreeElement.children().map(e => e.title), ['https://example.com', 'https://example.org']);
  });

  it('shows extension storage based on added models', async () => {
    for (const useTreeView of [false, true]) {
      Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
      const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();

      // Cast to any allows overriding private method.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      sinon.stub(sidebar, 'useTreeViewForExtensionStorage' as any).returns(useTreeView);

      const extensionStorageModel = target.model(Application.ExtensionStorageModel.ExtensionStorageModel);
      assert.exists(extensionStorageModel);

      const makeFakeExtensionStorage = (storageArea: Protocol.Extensions.StorageArea) =>
          new Application.ExtensionStorageModel.ExtensionStorage(
              extensionStorageModel, '', TEST_EXTENSION_NAME, storageArea);

      const fakeModelLocal = makeFakeExtensionStorage(Protocol.Extensions.StorageArea.Local);
      const fakeModelSession = makeFakeExtensionStorage(Protocol.Extensions.StorageArea.Session);

      extensionStorageModel.dispatchEventToListeners(
          Application.ExtensionStorageModel.Events.EXTENSION_STORAGE_ADDED, fakeModelLocal);
      extensionStorageModel.dispatchEventToListeners(
          Application.ExtensionStorageModel.Events.EXTENSION_STORAGE_ADDED, fakeModelSession);

      if (useTreeView) {
        assert.strictEqual(sidebar.extensionStorageListTreeElement.childCount(), 1);
        assert.strictEqual(sidebar.extensionStorageListTreeElement.children()[0].title, TEST_EXTENSION_NAME);
        assert.deepEqual(
            sidebar.extensionStorageListTreeElement.children()[0].children().map(e => e.title), ['Session', 'Local']);
      } else {
        assert.strictEqual(sidebar.extensionStorageListTreeElement.childCount(), 2);
        assert.deepEqual(sidebar.extensionStorageListTreeElement.children().map(e => e.title), ['Session', 'Local']);
      }

      extensionStorageModel.dispatchEventToListeners(
          Application.ExtensionStorageModel.Events.EXTENSION_STORAGE_REMOVED, fakeModelLocal);
      extensionStorageModel.dispatchEventToListeners(
          Application.ExtensionStorageModel.Events.EXTENSION_STORAGE_REMOVED, fakeModelSession);
      assert.strictEqual(sidebar.extensionStorageListTreeElement.childCount(), 0);
    }
  });

  it('does not add extension storage if already added by another model', async () => {
    Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();

    // Fakes adding an ExtensionStorage to the ExtensionStorageModel for
    // `target`. Returns a function that can be used to trigger a removal.
    const addFakeExtensionStorage = (target: SDK.Target.Target): () => void => {
      const model = target.model(Application.ExtensionStorageModel.ExtensionStorageModel);
      assert.exists(model);

      const extensionStorage = new Application.ExtensionStorageModel.ExtensionStorage(
          model, '', TEST_EXTENSION_NAME, Protocol.Extensions.StorageArea.Local);

      const stub = sinon.stub(model, 'storageForIdAndArea').returns(extensionStorage);
      model.dispatchEventToListeners(
          Application.ExtensionStorageModel.Events.EXTENSION_STORAGE_ADDED, extensionStorage);

      return () => {
        stub.restore();
        model.dispatchEventToListeners(
            Application.ExtensionStorageModel.Events.EXTENSION_STORAGE_REMOVED, extensionStorage);
      };
    };

    // Add a fake extension storage to the main target. The UI should be updated.
    addFakeExtensionStorage(target);
    assert.strictEqual(sidebar.extensionStorageListTreeElement.children()[0].childCount(), 1);

    // Add a fake extension storage using a non-main target (e.g, an iframe).
    // Make sure we don't add a second entry to the UI.
    const removeFrameStorage =
        addFakeExtensionStorage(createTarget({type: SDK.Target.Type.FRAME, parentTarget: target}));
    assert.strictEqual(sidebar.extensionStorageListTreeElement.children()[0].childCount(), 1);

    // Removing the frame also shouldn't do anything, since the main frame
    // still exists.
    removeFrameStorage();
    assert.strictEqual(sidebar.extensionStorageListTreeElement.children()[0].childCount(), 1);
  });

  async function getExpectedCall(expectedCall: string): Promise<sinon.SinonSpy> {
    Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();
    const components = expectedCall.split('.');
    assert.lengthOf(components, 2);
    // @ts-expect-error
    const object = sidebar[components[0]];
    assert.exists(object);
    return sinon.spy(object, components[1]);
  }

  const MOCK_EVENT_ITEM = {
    addEventListener: () => {},
    securityOrigin: 'https://example.com',
    databaseId: new Application.IndexedDBModel.DatabaseId({storageKey: ''}, ''),
    getEntries: () => Promise.resolve([]),
  };

  const testUiUpdate = <Events, T extends keyof Events>(
      event: T, modelClass: new (arg1: SDK.Target.Target) => SDK.SDKModel.SDKModel<Events>, expectedCallString: string,
      inScope: boolean) => async () => {
    SDK.TargetManager.TargetManager.instance().setScopeTarget(inScope ? target : null);
    const expectedCall = await getExpectedCall(expectedCallString);
    const model = target.model(modelClass);
    assert.exists(model);
    const data = [{...MOCK_EVENT_ITEM, model}] as Common.EventTarget.EventPayloadToRestParameters<Events, T>;
    model.dispatchEventToListeners(event as Platform.TypeScriptUtilities.NoUnion<T>, ...data);
    assert.strictEqual(expectedCall.called, inScope);
  };

  it('adds DOM storage on in scope event',
     testUiUpdate(
         SDK.DOMStorageModel.Events.DOM_STORAGE_ADDED, SDK.DOMStorageModel.DOMStorageModel,
         'sessionStorageListTreeElement.appendChild', true));

  it('does not add DOM storage on out of scope event',
     testUiUpdate(
         SDK.DOMStorageModel.Events.DOM_STORAGE_ADDED, SDK.DOMStorageModel.DOMStorageModel,
         'sessionStorageListTreeElement.appendChild', false));

  it('adds indexed DB on in scope event',
     testUiUpdate(
         Application.IndexedDBModel.Events.DatabaseAdded, Application.IndexedDBModel.IndexedDBModel,
         'indexedDBListTreeElement.appendChild', true));

  it('does not add indexed DB on out of scope event',
     testUiUpdate(
         Application.IndexedDBModel.Events.DatabaseAdded, Application.IndexedDBModel.IndexedDBModel,
         'indexedDBListTreeElement.appendChild', false));

  const MOCK_GETTER_ITEM = {
    ...MOCK_EVENT_ITEM,
    ...MOCK_EVENT_ITEM.databaseId,
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const testUiUpdateOnScopeChange = <T extends SDK.SDKModel.SDKModel<any>>(
      modelClass: new (arg1: SDK.Target.Target) => T, getter: keyof T, expectedCallString: string) => async () => {
    SDK.TargetManager.TargetManager.instance().setScopeTarget(null);
    const expectedCall = await getExpectedCall(expectedCallString);
    const model = target.model(modelClass);
    assert.exists(model);
    sinon.stub(model, getter).returns([MOCK_GETTER_ITEM]);
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    sinon.assert.called(expectedCall);
  };

  it('adds DOM storage element after scope change',
     testUiUpdateOnScopeChange(
         SDK.DOMStorageModel.DOMStorageModel, 'storages', 'sessionStorageListTreeElement.appendChild'));

  it('adds indexed db after scope change',
     testUiUpdateOnScopeChange(
         Application.IndexedDBModel.IndexedDBModel, 'databases', 'indexedDBListTreeElement.appendChild'));

  it('uses extension name when available for tree element title', () => {
    const panel = Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const extensionName = 'Test Extension';
    assert.strictEqual(
        new Application.ApplicationPanelSidebar.ExtensionStorageTreeParentElement(panel, 'id', extensionName).title,
        extensionName);
  });

  it('uses extension id as fallback for tree element title', () => {
    const panel = Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const extensionId = 'id';
    assert.strictEqual(
        new Application.ApplicationPanelSidebar.ExtensionStorageTreeParentElement(panel, extensionId, '').title,
        extensionId);
  });

  it('fetches schemeful site and updates DeviceBoundSessionsModel when cookie is added', async () => {
    updateHostConfig({deviceBoundSessionsDebugging: {enabled: true}});
    Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();

    const networkAgent = target.networkAgent();
    const fetchSchemefulSiteStub = sinon.stub(networkAgent, 'invoke_fetchSchemefulSite').resolves({
      schemefulSite: 'https://device-bound-sessions.com',
      getError: () => undefined,
    });

    const model = sidebar.deviceBoundSessionsModel;
    assert.exists(model);
    const addVisibleSiteStub = sinon.stub(model, 'addVisibleSite');
    const visibleSiteAdded = expectCall(addVisibleSiteStub);

    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);

    const frame = {
      url: 'https://example.device-bound-sessions.com/',
      unreachableUrl: () => null,
      resourceTreeModel: () => resourceTreeModel,
      target: () => target,
    } as unknown as SDK.ResourceTreeModel.ResourceTreeFrame;

    sinon.stub(resourceTreeModel, 'frames').returns([frame]);

    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.CachedResourcesLoaded, resourceTreeModel);
    await visibleSiteAdded;

    sinon.assert.calledWith(fetchSchemefulSiteStub, {origin: 'https://example.device-bound-sessions.com'});
    sinon.assert.calledWith(addVisibleSiteStub, 'https://device-bound-sessions.com');
  });

  it('shows an EmptyWidget for storage category views', () => {
    const panel = Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const link = urlString`https://developer.chrome.com/docs/devtools/storage/localstorage/`;
    panel.showCategoryView('Local storage', 'No local storage', 'Local storage description', link);

    assert.instanceOf(panel.visibleView, UI.EmptyWidget.EmptyWidget);
    assert.isTrue(panel.visibleView.element.classList.contains('storage-view'));
    assert.strictEqual(panel.visibleView.header, 'No local storage');
    assert.strictEqual(panel.visibleView.text, 'Local storage description');
    assert.strictEqual(panel.visibleView.link, link);
  });
  it('marks sidebar section headers as non-collapsible level-3 headings', async () => {
    Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();
    await sidebar.updateComplete;

    const tree = sidebar.contentElement.querySelector('devtools-tree');
    assert.exists(tree);
    const sections = tree.getInternalTreeOutlineForTest().rootElement().children();
    assert.lengthOf(sections, 4);
    for (const section of sections) {
      assert.isTrue(section.expanded);
      section.collapse();
      assert.isTrue(section.expanded);
      assert.strictEqual(section.listItemElement.getAttribute('role'), 'heading');
      assert.strictEqual(section.listItemElement.getAttribute('aria-level'), '3');
    }
  });

  it('flushes pending frame updates before revealing a frame added while hidden', async () => {
    Root.Runtime.experiments.register({
      name: Root.ExperimentNames.ExperimentName.PROTOCOL_MONITOR,
      title: 'Protocol Monitor',
      aboutFlag: 'devtools-protocol-monitor',
      isEnabled: false,
      requiresChromeRestart: false,
    });
    SDK.FrameManager.FrameManager.instance();
    Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();
    assert.isFalse(sidebar.isShowing());

    const frame = getMainFrame(target);
    await sidebar.showFrame(frame);

    const tree = sidebar.contentElement.querySelector('devtools-tree');
    assert.exists(tree);
    const selected = tree.getInternalTreeOutlineForTest().selectedTreeElement;
    assert.instanceOf(selected, Application.ApplicationPanelSidebar.FrameTreeElement);
    assert.strictEqual(selected.title, frame.displayName());
  });

  it('reveals a Resource via ResourceRevealer, expands its frame, selects it, and shows its preview', async () => {
    const panel = Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    renderElementIntoDOM(panel, {includeCommonStyles: true, width: 800, height: 400});
    try {
      const resourceContent = 'var bar = 1;\n';
      const mainFrame = getMainFrame(target);
      const getResourceContentSpy = sinon.spy((_params: Protocol.Page.GetResourceContentRequest) =>
                                                  ({content: resourceContent, base64Encoded: false}));
      connection.setSuccessHandler('Page.getResourceContent', getResourceContentSpy);
      const resource = createResource(
          mainFrame,
          urlString`http://example.com/bar.js`,
          'text/javascript',
          resourceContent,
      );
      const showViewStub = UI.ViewManager.ViewManager.instance().showView as sinon.SinonStub;
      const contentSet = spyCall(SourceFrame.ResourceSourceFrame.ResourceSourceFrame.prototype, 'setContent');

      await new Application.ResourcesPanel.ResourceRevealer().reveal(resource);
      assert.instanceOf(panel.visibleView, SourceFrame.ResourceSourceFrame.SearchableContainer);
      const {result: setContentPromise} = await contentSet;
      await setContentPromise;
      await UI.Widget.Widget.allUpdatesComplete;

      const resourceTreeElement = Application.ApplicationPanelSidebar.FrameResourceTreeElement.forResource(resource);
      assert.exists(resourceTreeElement);
      const categoryTreeElement = resourceTreeElement.parent;
      const frameTreeElement = categoryTreeElement?.parent;
      assert.instanceOf(frameTreeElement, Application.ApplicationPanelSidebar.FrameTreeElement);
      const searchableView = panel.visibleView.children()[0];
      assert.instanceOf(searchableView, UI.SearchableView.SearchableView);
      assert.instanceOf(searchableView.searchProvider, SourceFrame.ResourceSourceFrame.ResourceSourceFrame);
      const resourceSourceFrame = searchableView.searchProvider;
      assert.deepEqual(
          {
            showViewCalls: showViewStub.args,
            resourceContentParams: getResourceContentSpy.args.map(([params]) => params),
            title: resourceTreeElement.title,
            selected: resourceTreeElement.selected,
            categoryTitle: categoryTreeElement?.title,
            categoryExpanded: categoryTreeElement?.expanded,
            frameExpanded: frameTreeElement.expanded,
            frameResource: resourceSourceFrame.resource,
            content: resourceSourceFrame.textEditor.state.doc.toString(),
          },
          {
            showViewCalls: [['resources']],
            resourceContentParams: [{frameId: mainFrame.id, url: resource.url}],
            title: 'bar.js',
            selected: true,
            categoryTitle: 'JavaScript',
            categoryExpanded: true,
            frameExpanded: true,
            frameResource: resource,
            content: resourceContent,
          },
      );
    } finally {
      panel.detach();
    }
  });

  describe('view', () => {
    it('renders the navigation tree with sections', () => {
      const container = document.createElement('div');
      const child = new UI.TreeOutline.TreeElement('Manifest', false, 'manifest');

      Application.ApplicationPanelSidebar.DEFAULT_VIEW({
        sections: [{
          title: 'Application' as Platform.UIString.LocalizedString,
          jslogContext: 'application',
          children: [child],
        }],
        onTreeElementHover: () => {},
        onMouseLeave: () => {},
      },
                                                       undefined, container);

      const tree = container.querySelector('devtools-tree');
      assert.instanceOf(tree, UI.TreeOutline.TreeViewElement);
      tree.flushPendingUpdatesForTesting();

      const [sectionElement] = tree.getInternalTreeOutlineForTest().rootElement().children();
      assert.exists(sectionElement);
      assert.strictEqual(sectionElement.listItemElement.textContent?.trim(), 'Application');
      assert.isFalse(sectionElement.selectable);
      assert.deepEqual(sectionElement.children(), [child]);
    });

    it('forwards tree item hover events', () => {
      const container = document.createElement('div');
      const child = new UI.TreeOutline.TreeElement('Manifest', false, 'manifest');
      const onTreeElementHover = sinon.spy();

      Application.ApplicationPanelSidebar.DEFAULT_VIEW({
        sections: [{
          title: 'Application' as Platform.UIString.LocalizedString,
          jslogContext: 'application',
          children: [child],
        }],
        onTreeElementHover,
        onMouseLeave: () => {},
      },
                                                       undefined, container);

      const tree = container.querySelector('devtools-tree');
      assert.instanceOf(tree, UI.TreeOutline.TreeViewElement);
      tree.flushPendingUpdatesForTesting();

      child.listItemElement.dispatchEvent(new MouseEvent('mousemove', {bubbles: true, composed: true}));
      sinon.assert.calledOnceWithExactly(onTreeElementHover, child);
    });

    it('forwards mouseleave events', () => {
      const container = document.createElement('div');
      const onMouseLeave = sinon.spy();

      Application.ApplicationPanelSidebar.DEFAULT_VIEW({
        sections: [],
        onTreeElementHover: () => {},
        onMouseLeave,
      },
                                                       undefined, container);

      const tree = container.querySelector('devtools-tree');
      assert.instanceOf(tree, UI.TreeOutline.TreeViewElement);
      tree.dispatchEvent(new MouseEvent('mouseleave'));
      sinon.assert.calledOnce(onMouseLeave);
    });
  });

  it('passes sidebar sections to the view', () => {
    const view = createViewFunctionStub(Application.ApplicationPanelSidebar.ApplicationPanelSidebar);
    const panel = sinon.createStubInstance(Application.ResourcesPanel.ResourcesPanel);
    panel.lastSelectedItemPath.returns([]);

    new Application.ApplicationPanelSidebar.ApplicationPanelSidebar(undefined, panel, view);

    assert.lengthOf(view.input.sections, 4);
    assert.deepEqual(view.input.sections.map(section => ({
                                               title: section.title,
                                               jslogContext: section.jslogContext,
                                               ariaLabel: section.ariaLabel,
                                             })),
                     [
                       {title: 'Application', jslogContext: 'application', ariaLabel: undefined},
                       {title: 'Storage', jslogContext: 'storage', ariaLabel: undefined},
                       {title: 'Background services', jslogContext: 'background-services', ariaLabel: undefined},
                       {title: 'Frames', jslogContext: 'frames', ariaLabel: 'Resources Section'},
                     ]);
  });

  it('updates frame hover state via view callbacks', () => {
    const view = createViewFunctionStub(Application.ApplicationPanelSidebar.ApplicationPanelSidebar);
    const panel = sinon.createStubInstance(Application.ResourcesPanel.ResourcesPanel);
    panel.lastSelectedItemPath.returns([]);

    new Application.ApplicationPanelSidebar.ApplicationPanelSidebar(undefined, panel, view);

    const frame = getMainFrame(target);
    const highlightSpy = sinon.spy(frame, 'highlight');
    const hideHighlightSpy = sinon.spy(SDK.OverlayModel.OverlayModel, 'hideDOMNodeHighlight');
    const resourcesSection =
        new Application.ApplicationPanelSidebar.ResourcesSection(panel, new UI.TreeOutline.TreeElement());
    const frameTreeElement = new Application.ApplicationPanelSidebar.FrameTreeElement(resourcesSection, frame);

    view.input.onTreeElementHover(frameTreeElement);
    assert.isTrue(frameTreeElement.listItemElement.classList.contains('hovered'));
    sinon.assert.calledOnce(highlightSpy);

    view.input.onMouseLeave();
    assert.isFalse(frameTreeElement.listItemElement.classList.contains('hovered'));
    sinon.assert.calledOnce(hideHighlightSpy);
  });

  it('re-selects DOMStorageTreeElement when storage is synchronously removed and re-added', async () => {
    const panel = Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();
    const domStorageModel = target.model(SDK.DOMStorageModel.DOMStorageModel);
    assert.exists(domStorageModel);

    const storageKey = 'https://example.com/';
    const initialStorage = new SDK.DOMStorageModel.DOMStorage(domStorageModel, storageKey, true);
    domStorageModel.dispatchEventToListeners(SDK.DOMStorageModel.Events.DOM_STORAGE_ADDED, initialStorage);

    const initialElement = sidebar.localStorageListTreeElement.childAt(0);
    assert.exists(initialElement);
    // Select programmatically so lastSelectedItemPath is not updated.
    initialElement.select(/* omitFocus= */ true, /* selectedByUser= */ false);
    assert.isTrue(initialElement.selected);

    const showDOMStorageSpy = sinon.spy(panel, 'showDOMStorage');
    const recreatedStorage = new SDK.DOMStorageModel.DOMStorage(domStorageModel, storageKey, true);
    domStorageModel.dispatchEventToListeners(SDK.DOMStorageModel.Events.DOM_STORAGE_REMOVED, initialStorage);
    domStorageModel.dispatchEventToListeners(SDK.DOMStorageModel.Events.DOM_STORAGE_ADDED, recreatedStorage);

    const recreatedElement = sidebar.localStorageListTreeElement.childAt(0);
    assert.exists(recreatedElement);
    assert.notStrictEqual(recreatedElement, initialElement);
    assert.isTrue(recreatedElement.selected);
    sinon.assert.calledOnceWithExactly(showDOMStorageSpy, recreatedStorage);
  });

  it('restores selection to a frame resource added before top-level frame update completes', async () => {
    const panel = Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    panel.setLastSelectedItemPath([
      urlString`https://example.com/app.js`,
      urlString`category://JavaScript`,
      urlString`frame://`,
    ]);
    const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();
    await sidebar.updateComplete;

    const frame = getMainFrame(target);
    createResource(frame, urlString`https://example.com/app.js`, 'text/javascript', '');
    sidebar.requestUpdate();
    await sidebar.updateComplete;

    const tree = sidebar.contentElement.querySelector('devtools-tree');
    assert.exists(tree);
    const selected = tree.getInternalTreeOutlineForTest().selectedTreeElement;
    assert.instanceOf(selected, Application.ApplicationPanelSidebar.FrameResourceTreeElement);
    assert.strictEqual(selected.itemURL, urlString`https://example.com/app.js`);

    createResource(frame, urlString`https://example.com/other.js`, 'text/javascript', '');
    sidebar.requestUpdate();
    await sidebar.updateComplete;

    const selectedAfterSibling = tree.getInternalTreeOutlineForTest().selectedTreeElement;
    assert.instanceOf(selectedAfterSibling, Application.ApplicationPanelSidebar.FrameResourceTreeElement);
    assert.strictEqual(selectedAfterSibling.itemURL, urlString`https://example.com/app.js`);
  });
});

describe('IDBDatabaseTreeElement', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  let target: SDK.Target.Target;
  beforeEach(() => {
    const connection = new MockCDPConnection();
    mockResourceTree(connection);
    target = createTarget({connection});
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
  });
  expectConsoleLogs({
    error: ['Error: No LanguageSelector instance exists yet.'],
  });

  it('only becomes selectable after database is updated', () => {
    const model = target.model(Application.IndexedDBModel.IndexedDBModel);
    assert.exists(model);
    const panel = Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const databaseId = new Application.IndexedDBModel.DatabaseId({storageKey: ''}, '');
    const treeElement = new Application.ApplicationPanelSidebar.IDBDatabaseTreeElement(panel, model, databaseId);

    assert.isFalse(treeElement.selectable);
    treeElement.update(new Application.IndexedDBModel.Database(databaseId, 1), false);
    assert.isTrue(treeElement.selectable);
  });
});

describe('ResourcesSection', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  const tests = (inScope: boolean) => () => {
    let target: SDK.Target.Target;
    beforeEach(() => {
      SDK.FrameManager.FrameManager.instance();
      const connection = new MockCDPConnection();
      mockResourceTree(connection);
      target = createTarget({connection});
    });

    expectConsoleLogs({
      error: ['Error: No LanguageSelector instance exists yet.'],
    });

    it('adds tree elements for a frame and resource', () => {
      SDK.TargetManager.TargetManager.instance().setScopeTarget(inScope ? target : null);
      const panel = Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
      const treeElement = new UI.TreeOutline.TreeElement();
      new Application.ApplicationPanelSidebar.ResourcesSection(panel, treeElement);

      const model = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.exists(model);

      assert.strictEqual(treeElement.childCount(), 0);
      const frame = getMainFrame(target);

      const url = urlString`http://example.com`;
      assert.strictEqual(treeElement.firstChild()?.childCount() ?? 0, 0);
      createResource(frame, url, 'text/html', '');
      assert.strictEqual(treeElement.firstChild()?.childCount() ?? 0, inScope ? 1 : 0);
    });

    it('picks up existing frames and resource', () => {
      SDK.TargetManager.TargetManager.instance().setScopeTarget(null);
      const panel = Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
      const treeElement = new UI.TreeOutline.TreeElement();
      new Application.ApplicationPanelSidebar.ResourcesSection(panel, treeElement);

      const url = urlString`http://example.com`;
      createResource(getMainFrame(target), url, 'text/html', '');
      assert.strictEqual(treeElement.firstChild()?.childCount() ?? 0, 0);

      assert.strictEqual(treeElement.childCount(), 0);
      SDK.TargetManager.TargetManager.instance().setScopeTarget(inScope ? target : null);
      assert.strictEqual(treeElement.childCount(), inScope ? 1 : 0);
      assert.strictEqual(treeElement.firstChild()?.childCount() ?? 0, inScope ? 1 : 0);
    });
  };

  describe('in scope', tests(true));
  describe('out of scope', tests(false));
});

describe('IndexedDBTreeElement live update', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  let target: SDK.Target.Target;
  let model: Application.IndexedDBModel.IndexedDBModel;
  let sidebar: Application.ApplicationPanelSidebar.ApplicationPanelSidebar;
  let indexedDBTreeElement: Application.ApplicationPanelSidebar.IndexedDBTreeElement;

  beforeEach(async () => {
    const connection = new MockCDPConnection();
    mockResourceTree(connection);
    target = createTarget({connection});
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    model = target.model(Application.IndexedDBModel.IndexedDBModel) as Application.IndexedDBModel.IndexedDBModel;
    sinon.stub(model, 'refreshDatabase');
    sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();  // Silence console error
    SDK.ChildTargetManager.ChildTargetManager.install();
    Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();
    indexedDBTreeElement = sidebar.indexedDBListTreeElement;
  });

  it('updates tree on database, object store, and index changes', async () => {
    const MAIN_FRAME_ID = 'main' as Protocol.Page.FrameId;
    const storageKey = `test-storage-key|${MAIN_FRAME_ID}|http://www.example.com`;
    assert.strictEqual(indexedDBTreeElement.childCount(), 0);

    // 1. Create database "database1"
    const db1Id = new Application.IndexedDBModel.DatabaseId({storageKey}, 'database1');
    model.dispatchEventToListeners(Application.IndexedDBModel.Events.DatabaseAdded, {databaseId: db1Id, model});
    const db1 = new Application.IndexedDBModel.Database(db1Id, 1);
    model.dispatchEventToListeners(
        Application.IndexedDBModel.Events.DatabaseLoaded, {database: db1, model, entriesUpdated: false});

    assert.strictEqual(indexedDBTreeElement.childCount(), 1);
    const db1TreeElement = indexedDBTreeElement.children()[0];
    assert.strictEqual(db1TreeElement.titleAsText(), 'database1');
    assert.strictEqual(db1TreeElement.childCount(), 0);

    // 2. Create database "database2"
    const db2Id = new Application.IndexedDBModel.DatabaseId({storageKey}, 'database2');
    model.dispatchEventToListeners(Application.IndexedDBModel.Events.DatabaseAdded, {databaseId: db2Id, model});
    const db2 = new Application.IndexedDBModel.Database(db2Id, 1);
    model.dispatchEventToListeners(
        Application.IndexedDBModel.Events.DatabaseLoaded, {database: db2, model, entriesUpdated: false});
    assert.strictEqual(indexedDBTreeElement.childCount(), 2);
    assert.strictEqual(indexedDBTreeElement.children()[0].titleAsText(), 'database1');
    assert.strictEqual(indexedDBTreeElement.children()[0].childCount(), 0);
    const db2TreeElement = indexedDBTreeElement.children()[1];
    assert.strictEqual(db2TreeElement.titleAsText(), 'database2');
    assert.strictEqual(db2TreeElement.childCount(), 0);

    // 3. Create object store "objectStore1" with index "index1" in "database1"
    const os1 = new Application.IndexedDBModel.ObjectStore('objectStore1', 'test', false);
    os1.indexes.set('index1', new Application.IndexedDBModel.Index('index1', 'test', false, false));
    db1.objectStores.set('objectStore1', os1);
    model.dispatchEventToListeners(
        Application.IndexedDBModel.Events.DatabaseLoaded, {database: db1, model, entriesUpdated: true});
    assert.strictEqual(db1TreeElement.childCount(), 1);
    const os1TreeElement = db1TreeElement.children()[0];
    assert.strictEqual(os1TreeElement.titleAsText(), 'objectStore1');
    assert.strictEqual(os1TreeElement.childCount(), 1);
    const index1TreeElement = os1TreeElement.children()[0];
    assert.strictEqual(index1TreeElement.titleAsText(), 'index1');
    assert.strictEqual(db2TreeElement.childCount(), 0);

    // 4. Create object store "objectStore2" with index "index2" in "database1"
    const os2 = new Application.IndexedDBModel.ObjectStore('objectStore2', 'test', false);
    os2.indexes.set('index2', new Application.IndexedDBModel.Index('index2', 'test', false, false));
    db1.objectStores.set('objectStore2', os2);
    model.dispatchEventToListeners(
        Application.IndexedDBModel.Events.DatabaseLoaded, {database: db1, model, entriesUpdated: true});
    assert.strictEqual(db1TreeElement.childCount(), 2);
    assert.strictEqual(os1TreeElement.childCount(), 1);
    assert.strictEqual(os1TreeElement.children()[0].titleAsText(), 'index1');
    const os2TreeElement = db1TreeElement.children()[1];
    assert.strictEqual(os2TreeElement.titleAsText(), 'objectStore2');
    assert.strictEqual(os2TreeElement.childCount(), 1);
    const index2TreeElement = os2TreeElement.children()[0];
    assert.strictEqual(index2TreeElement.titleAsText(), 'index2');
    assert.strictEqual(db2TreeElement.childCount(), 0);

    // 5. Create index "index3" in "objectStore1" in "database1"
    os1.indexes.set('index3', new Application.IndexedDBModel.Index('index3', 'test', false, false));
    model.dispatchEventToListeners(
        Application.IndexedDBModel.Events.DatabaseLoaded, {database: db1, model, entriesUpdated: true});
    assert.strictEqual(os1TreeElement.childCount(), 2);
    assert.strictEqual(os1TreeElement.children()[0].titleAsText(), 'index1');
    assert.strictEqual(os1TreeElement.children()[1].titleAsText(), 'index3');
    assert.strictEqual(os2TreeElement.childCount(), 1);

    // 6. Delete index "index3" from "objectStore1" in "database1"
    os1.indexes.delete('index3');
    model.dispatchEventToListeners(
        Application.IndexedDBModel.Events.DatabaseLoaded, {database: db1, model, entriesUpdated: true});
    assert.strictEqual(os1TreeElement.childCount(), 1);
    assert.strictEqual(os1TreeElement.children()[0].titleAsText(), 'index1');

    // 7. Delete object store "objectStore2" from "database1"
    db1.objectStores.delete('objectStore2');
    model.dispatchEventToListeners(
        Application.IndexedDBModel.Events.DatabaseLoaded, {database: db1, model, entriesUpdated: true});
    assert.strictEqual(db1TreeElement.childCount(), 1);
    assert.strictEqual(os1TreeElement.titleAsText(), 'objectStore1');

    // 8. Delete database "database1"
    model.dispatchEventToListeners(Application.IndexedDBModel.Events.DatabaseRemoved, {databaseId: db1Id, model});
    assert.strictEqual(indexedDBTreeElement.childCount(), 1);
    assert.strictEqual(indexedDBTreeElement.children()[0].titleAsText(), 'database2');
    assert.strictEqual(indexedDBTreeElement.children()[0].childCount(), 0);

    // 9. Delete database "database2"
    model.dispatchEventToListeners(Application.IndexedDBModel.Events.DatabaseRemoved, {databaseId: db2Id, model});
    assert.strictEqual(indexedDBTreeElement.childCount(), 0);
  });

  it('marks object store and index views as needing refresh on indexedDBContentUpdated', async () => {
    const MAIN_FRAME_ID = 'main' as Protocol.Page.FrameId;
    const storageKey = `test-storage-key|${MAIN_FRAME_ID}|http://www.example.com`;

    sinon.stub(model, 'loadObjectStoreData')
        .callsFake((_dbId, _storeName, _keyRange, _skipCount, _pageSize, callback) => {
          callback([], false);
        });
    sinon.stub(model, 'loadIndexData')
        .callsFake((_dbId, _storeName, _indexName, _keyRange, _skipCount, _pageSize, callback) => {
          callback([], false);
        });
    sinon.stub(model, 'getMetadata').resolves({entriesCount: 0, keyGeneratorValue: 0});

    const db1Id = new Application.IndexedDBModel.DatabaseId({storageKey}, 'database1');
    model.dispatchEventToListeners(Application.IndexedDBModel.Events.DatabaseAdded, {databaseId: db1Id, model});
    const db1 = new Application.IndexedDBModel.Database(db1Id, 1);
    const os1 = new Application.IndexedDBModel.ObjectStore('objectStore1', 'test', false);
    os1.indexes.set('index1', new Application.IndexedDBModel.Index('index1', 'test', false, false));
    db1.objectStores.set('objectStore1', os1);
    model.dispatchEventToListeners(Application.IndexedDBModel.Events.DatabaseLoaded,
                                   {database: db1, model, entriesUpdated: true});

    const db1TreeElement =
        indexedDBTreeElement.children()[0] as Application.ApplicationPanelSidebar.IDBDatabaseTreeElement;
    const os1TreeElement =
        db1TreeElement.children()[0] as Application.ApplicationPanelSidebar.IDBObjectStoreTreeElement;
    const index1TreeElement = os1TreeElement.children()[0] as Application.ApplicationPanelSidebar.IDBIndexTreeElement;

    os1TreeElement.onselect(false);
    index1TreeElement.onselect(false);

    interface TreeElementWithView {
      view?: Application.IndexedDBViews.IDBDataView;
    }
    const os1View = (os1TreeElement as unknown as TreeElementWithView).view;
    const index1View = (index1TreeElement as unknown as TreeElementWithView).view;
    assert.exists(os1View);
    assert.exists(index1View);

    assert.isNull(os1View.element.querySelector('.stale-data-warning'));
    assert.isNull(index1View.element.querySelector('.stale-data-warning'));

    model.dispatchEventToListeners(Application.IndexedDBModel.Events.IndexedDBContentUpdated,
                                   {databaseId: db1Id, objectStoreName: 'objectStore1', model});

    assert.isNotNull(os1View.element.querySelector('.stale-data-warning'));
    assert.isNotNull(index1View.element.querySelector('.stale-data-warning'));

    os1View.refreshData();
    index1View.refreshData();

    assert.isNull(os1View.element.querySelector('.stale-data-warning'));
    assert.isNull(index1View.element.querySelector('.stale-data-warning'));
  });

  it('refreshes object store and index data views when database is refreshed', async () => {
    const MAIN_FRAME_ID = 'main' as Protocol.Page.FrameId;
    const storageKey = `test-storage-key|${MAIN_FRAME_ID}|http://www.example.com`;

    const loadObjectStoreDataStub = sinon.stub(model, 'loadObjectStoreData')
                                        .callsFake((_dbId, _storeName, _keyRange, _skipCount, _pageSize, callback) => {
                                          callback([], false);
                                        });
    const loadIndexDataStub =
        sinon.stub(model, 'loadIndexData')
            .callsFake((_dbId, _storeName, _indexName, _keyRange, _skipCount, _pageSize, callback) => {
              callback([], false);
            });
    sinon.stub(model, 'getMetadata').resolves({entriesCount: 0, keyGeneratorValue: 0});
    const refreshDatabaseStub = model.refreshDatabase as sinon.SinonStub;

    const dbId = new Application.IndexedDBModel.DatabaseId({storageKey}, 'testDatabase');
    model.dispatchEventToListeners(Application.IndexedDBModel.Events.DatabaseAdded, {databaseId: dbId, model});
    const db = new Application.IndexedDBModel.Database(dbId, 1);
    model.dispatchEventToListeners(Application.IndexedDBModel.Events.DatabaseLoaded,
                                   {database: db, model, entriesUpdated: false});
    await UI.Widget.Widget.allUpdatesComplete;

    const dbTreeElement =
        indexedDBTreeElement.children()[0] as Application.ApplicationPanelSidebar.IDBDatabaseTreeElement;

    // Add two object stores with indexes and emit DatabaseLoaded with entriesUpdated: false.
    const os1 = new Application.IndexedDBModel.ObjectStore('testObjectStore1', 'testKey', false);
    os1.indexes.set('testIndex', new Application.IndexedDBModel.Index('testIndex', 'testKey', false, false));
    const os2 = new Application.IndexedDBModel.ObjectStore('testObjectStore2', 'testKey', false);
    os2.indexes.set('testIndex', new Application.IndexedDBModel.Index('testIndex', 'testKey', false, false));
    db.objectStores.set('testObjectStore1', os1);
    db.objectStores.set('testObjectStore2', os2);
    model.dispatchEventToListeners(Application.IndexedDBModel.Events.DatabaseLoaded,
                                   {database: db, model, entriesUpdated: false});
    await UI.Widget.Widget.allUpdatesComplete;

    assert.strictEqual(dbTreeElement.childCount(), 2);
    const os1TreeElement = dbTreeElement.children()[0] as Application.ApplicationPanelSidebar.IDBObjectStoreTreeElement;
    const os2TreeElement = dbTreeElement.children()[1] as Application.ApplicationPanelSidebar.IDBObjectStoreTreeElement;
    const index1TreeElement = os1TreeElement.children()[0] as Application.ApplicationPanelSidebar.IDBIndexTreeElement;
    const index2TreeElement = os2TreeElement.children()[0] as Application.ApplicationPanelSidebar.IDBIndexTreeElement;

    os1TreeElement.onselect(false);
    index1TreeElement.onselect(false);
    os2TreeElement.onselect(false);
    index2TreeElement.onselect(false);
    await UI.Widget.Widget.allUpdatesComplete;

    sinon.assert.calledTwice(loadObjectStoreDataStub);
    sinon.assert.calledTwice(loadIndexDataStub);
    loadObjectStoreDataStub.resetHistory();
    loadIndexDataStub.resetHistory();

    // Emitting DatabaseLoaded with entriesUpdated: false does not reload object store or index data.
    model.dispatchEventToListeners(Application.IndexedDBModel.Events.DatabaseLoaded,
                                   {database: db, model, entriesUpdated: false});
    await UI.Widget.Widget.allUpdatesComplete;
    sinon.assert.notCalled(loadObjectStoreDataStub);
    sinon.assert.notCalled(loadIndexDataStub);

    // Right-clicking the database tree element and selecting Refresh IndexedDB refreshes the database and data views.
    refreshDatabaseStub.resetHistory();
    const contextMenu = getContextMenuForElement(dbTreeElement.listItemElement);
    const refreshItem = findMenuItemWithLabel(contextMenu.defaultSection(), 'Refresh IndexedDB');
    assert.exists(refreshItem);
    contextMenu.invokeHandler(refreshItem.id());

    sinon.assert.calledOnceWithExactly(refreshDatabaseStub, dbId);

    model.dispatchEventToListeners(Application.IndexedDBModel.Events.DatabaseLoaded,
                                   {database: db, model, entriesUpdated: true});
    await UI.Widget.Widget.allUpdatesComplete;

    sinon.assert.calledTwice(loadObjectStoreDataStub);
    sinon.assert.calledTwice(loadIndexDataStub);
  });

  it('shows Sub Apps or Sibling Sub Apps depending on the fetched data', async () => {
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    const getSubApps = sinon.stub(resourceTreeModel, 'getSubApps').resolves([]);
    const getSiblingSubApps = sinon.stub(resourceTreeModel, 'getSiblingSubApps').resolves([]);

    Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();
    assert.exists(sidebar.subAppsTreeElement);
    assert.isTrue(sidebar.subAppsTreeElement.hidden);
    assert.strictEqual(sidebar.subAppsTreeElement.title, 'Sub apps');

    const sampleSubApps: Protocol.Page.SubApp[] = [
      {
        name: 'Child App',
        scope: 'https://example.com/child/',
        manifestId: 'https://example.com/child/',
        startUrl: 'https://example.com/child/',
      },
    ];

    // Inspecting a sub-app: its siblings are listed, so the node is titled
    // "Sibling sub apps".
    getSiblingSubApps.resolves(sampleSubApps);
    await sidebar.subAppsTreeElement.update(resourceTreeModel);
    assert.isFalse(sidebar.subAppsTreeElement.hidden);
    assert.strictEqual(sidebar.subAppsTreeElement.title, 'Sibling sub apps');
    assert.deepEqual(sidebar.subAppsTreeElement.getSubApps(), sampleSubApps);

    getSiblingSubApps.resolves([]);
    getSubApps.resolves(sampleSubApps);
    await sidebar.subAppsTreeElement.update(resourceTreeModel);
    assert.isFalse(sidebar.subAppsTreeElement.hidden);
    assert.strictEqual(sidebar.subAppsTreeElement.title, 'Sub apps');
    assert.deepEqual(sidebar.subAppsTreeElement.getSubApps(), sampleSubApps);

    getSubApps.resolves([]);
    await sidebar.subAppsTreeElement.update(resourceTreeModel);
    assert.isTrue(sidebar.subAppsTreeElement.hidden);
  });

  it('ignores results of a superseded sub-apps update', async () => {
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    const getSubApps = sinon.stub(resourceTreeModel, 'getSubApps').resolves([]);
    sinon.stub(resourceTreeModel, 'getSiblingSubApps').resolves([]);

    Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();

    const staleSubApps: Protocol.Page.SubApp[] = [{
      name: 'Stale App',
      scope: 'https://example.com/stale/',
      manifestId: 'https://example.com/stale/',
      startUrl: 'https://example.com/stale/',
    }];
    const latestSubApps: Protocol.Page.SubApp[] = [{
      name: 'Latest App',
      scope: 'https://example.com/latest/',
      manifestId: 'https://example.com/latest/',
      startUrl: 'https://example.com/latest/',
    }];

    const {promise: staleResponse, resolve: resolveStale} = Promise.withResolvers<Protocol.Page.SubApp[]>();
    getSubApps.returns(staleResponse);
    const staleUpdate = sidebar.subAppsTreeElement.update(resourceTreeModel);

    getSubApps.resolves(latestSubApps);
    await sidebar.subAppsTreeElement.update(resourceTreeModel);
    assert.deepEqual(sidebar.subAppsTreeElement.getSubApps(), latestSubApps);

    resolveStale(staleSubApps);
    await staleUpdate;
    assert.deepEqual(sidebar.subAppsTreeElement.getSubApps(), latestSubApps);
  });

  it('fetches sub-apps from ResourceTreeModel on initialization', async () => {
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);

    const sampleSubApps: Protocol.Page.SubApp[] = [
      {
        name: 'Child App',
        scope: 'https://example.com/child/',
        manifestId: 'https://example.com/child/',
        startUrl: 'https://example.com/child/',
      },
    ];
    sinon.stub(resourceTreeModel, 'getSubApps').resolves(sampleSubApps);
    sinon.stub(resourceTreeModel, 'getSiblingSubApps').resolves([]);

    Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();
    assert.exists(sidebar.subAppsTreeElement.latestUpdateForTest);
    await sidebar.subAppsTreeElement.latestUpdateForTest;

    assert.isFalse(sidebar.subAppsTreeElement.hidden);
    assert.strictEqual(sidebar.subAppsTreeElement.title, 'Sub apps');
    assert.deepEqual(sidebar.subAppsTreeElement.getSubApps(), sampleSubApps);
  });

  describe('ResourcesPanel toolbar', () => {
    it('hides toolbar when view.toolbarItems() resolves to nothing', async () => {
      const resourcesPanel = Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
      const simpleView = new UI.View.SimpleView({
        title: 'Test View' as Platform.UIString.LocalizedString,
        viewId: 'test-view',
      });
      const toolbarItemsStub = sinon.stub(simpleView, 'toolbarItems').resolves(Lit.nothing);

      resourcesPanel.showView(simpleView);
      await toolbarItemsStub.firstCall.returnValue;

      const toolbar = resourcesPanel.element.querySelector('.resources-toolbar');
      assert.isNotNull(toolbar);
      assert.isTrue(toolbar?.classList.contains('hidden'));
    });

    it('shows toolbar when view.toolbarItems() resolves to a template', async () => {
      const resourcesPanel = Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
      const simpleView = new UI.View.SimpleView({
        title: 'Test View' as Platform.UIString.LocalizedString,
        viewId: 'test-view',
      });
      const toolbarItemsStub = sinon.stub(simpleView, 'toolbarItems').resolves(html`<span>Test Item</span>`);

      resourcesPanel.showView(simpleView);
      await toolbarItemsStub.firstCall.returnValue;

      const toolbar = resourcesPanel.element.querySelector('.resources-toolbar');
      assert.isNotNull(toolbar);
      assert.isFalse(toolbar?.classList.contains('hidden'));
      assert.include(toolbar?.innerHTML ?? '', 'Test Item');
    });
  });
});

describe('Ask-AI Hover Floating Button', () => {
  setupLocaleHooks();

  let universe: TestUniverse;
  let target: SDK.Target.Target;
  let panel: Application.ResourcesPanel.ResourcesPanel;

  before(() => {
    UI.ActionRegistration.registerActionExtension({
      actionId: 'ai-assistance.storage-floating-button',
      category: UI.ActionRegistration.ActionCategory.GLOBAL,
      title: () => 'Ask Ai' as Common.UIString.LocalizedString,
    });
  });

  beforeEach(() => {
    universe = new TestUniverse();
    target = universe.createTarget({url: urlString`http://example.com/`});
    sinon.stub(target, 'inspectedURL').returns(urlString`http://example.com/`);
    sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);

    // Bridge legacy SDK and Settings singletons for legacy tree elements
    const {targetManager, settings} = universe;
    sinon.stub(SDK.TargetManager.TargetManager, 'instance').returns(targetManager);
    sinon.stub(Common.Settings.Settings, 'instance').returns(settings);

    const actionRegistry = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});
    UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry});

    panel = sinon.createStubInstance(Application.ResourcesPanel.ResourcesPanel);
  });

  it('adds hover Ask-AI button for DOMStorageTreeElement', () => {
    const domStorageModel = target.model(SDK.DOMStorageModel.DOMStorageModel);
    assert.exists(domStorageModel);
    const domStorage = new SDK.DOMStorageModel.DOMStorage(domStorageModel, 'http://example.com/', true);
    const treeElement = new Application.ApplicationPanelSidebar.DOMStorageTreeElement(panel, domStorage);
    treeElement.onattach();

    const floatingButton = treeElement.listItemElement.querySelector('devtools-floating-button');
    assert.exists(floatingButton, 'Expected Ask-AI floating button on tree element');
  });

  it('adds hover Ask-AI button for CookieTreeElement', () => {
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    const frame = sinon.createStubInstance(SDK.ResourceTreeModel.ResourceTreeFrame);
    frame.resourceTreeModel.returns(resourceTreeModel);
    const cookieUrl = new Common.ParsedURL.ParsedURL('https://example.com/');
    const treeElement = new Application.ApplicationPanelSidebar.CookieTreeElement(panel, frame, cookieUrl);
    treeElement.onattach();
    const floatingButton = treeElement.listItemElement.querySelector('devtools-floating-button') ||
        treeElement.listItemElement.querySelector('button');
    assert.exists(floatingButton, 'Expected Ask-AI floating button on tree element');
  });

  it('adds hover Ask-AI button for general local storage', () => {
    const expandableTreeElement = new Application.ApplicationPanelTreeElement.ExpandableApplicationPanelTreeElement(
        panel, 'Local Storage', 'No local storage', 'Local Storage Description', 'local-storage');
    expandableTreeElement.onattach();
    const floatingButton = expandableTreeElement.listItemElement.querySelector('devtools-floating-button');
    assert.exists(floatingButton, 'Expected Ask-AI floating button on tree element');
  });
});

describe('Storage Agent Context Menu', () => {
  setupLocaleHooks();

  let universe: TestUniverse;
  let target: SDK.Target.Target;
  let panel: Application.ResourcesPanel.ResourcesPanel;
  let actionExecutedStub: sinon.SinonStub;

  before(() => {
    actionExecutedStub = sinon.stub();
    UI.ActionRegistration.registerActionExtension({
      actionId: 'ai-assistance.application-panel-context',
      category: UI.ActionRegistration.ActionCategory.GLOBAL,
      title: () => 'Debug with AI' as Common.UIString.LocalizedString,
      contextTypes() {
        return [AiAssistance.StorageItem.StorageItem];
      },
    });
    universe = new TestUniverse();
    target = universe.createTarget({url: urlString`http://example.com/`});
    panel = sinon.createStubInstance(Application.ResourcesPanel.ResourcesPanel);
  });

  beforeEach(() => {
    actionExecutedStub.resetHistory();
    sinon.stub(target, 'inspectedURL').returns(urlString`http://example.com/`);
    sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);
    sinon.stub(SDK.TargetManager.TargetManager, 'instance').returns(universe.targetManager);
    sinon.stub(Common.Settings.Settings, 'instance').returns(universe.settings);

    const actionRegistry = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});
    UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry});
  });

  it('populates context menu with Debug with AI item for DOMStorageTreeElement', () => {
    const domStorageModel = target.model(SDK.DOMStorageModel.DOMStorageModel);
    assert.exists(domStorageModel);
    const domStorage = new SDK.DOMStorageModel.DOMStorage(domStorageModel, 'http://example.com/', true);
    const treeElement = new Application.ApplicationPanelSidebar.DOMStorageTreeElement(panel, domStorage);
    treeElement.onattach();

    const contextMenu = getContextMenuForElement(treeElement.listItemElement);
    const footerSection = contextMenu.footerSection();
    const debugWithAiItemInFooter = footerSection.items.find(item => item.buildDescriptor().label === 'Debug with AI');
    assert.exists(debugWithAiItemInFooter, 'Expected Debug with AI context menu item in footer section');

    const debugWithAiItem = contextMenu.buildDescriptor().subItems?.find(item => item.label === 'Debug with AI');
    assert.exists(debugWithAiItem, 'Expected Debug with AI context menu item');

    assert.isUndefined(debugWithAiItem.subItems);

    // Test primary action execution
    assert.exists(debugWithAiItem.id);
    contextMenu.invokeHandler(debugWithAiItem.id);

    const flavor = UI.Context.Context.instance().flavor(AiAssistance.StorageItem.StorageItem);
    assert.exists(flavor);
    assert.instanceOf(flavor, AiAssistance.StorageItem.DOMStorageItem);
    assert.strictEqual((flavor as AiAssistance.StorageItem.DOMStorageItem).type, 'localStorage');
  });

  it('populates context menu with Debug with AI item for CookieTreeElement', () => {
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    const frame = sinon.createStubInstance(SDK.ResourceTreeModel.ResourceTreeFrame);
    frame.resourceTreeModel.returns(resourceTreeModel);
    const cookieUrl = new Common.ParsedURL.ParsedURL('https://example.com/');
    const treeElement = new Application.ApplicationPanelSidebar.CookieTreeElement(panel, frame, cookieUrl);
    treeElement.onattach();

    const contextMenu = getContextMenuForElement(treeElement.listItemElement);
    const footerSection = contextMenu.footerSection();
    const debugWithAiItemInFooter = footerSection.items.find(item => item.buildDescriptor().label === 'Debug with AI');
    assert.exists(debugWithAiItemInFooter, 'Expected Debug with AI context menu item in footer section');

    const debugWithAiItem = contextMenu.buildDescriptor().subItems?.find(item => item.label === 'Debug with AI');
    assert.exists(debugWithAiItem, 'Expected Debug with AI context menu item');

    assert.isUndefined(debugWithAiItem.subItems);

    // Test primary action execution
    assert.exists(debugWithAiItem.id);
    contextMenu.invokeHandler(debugWithAiItem.id);

    const flavor = UI.Context.Context.instance().flavor(AiAssistance.StorageItem.StorageItem);
    assert.exists(flavor);
    assert.instanceOf(flavor, AiAssistance.StorageItem.CookieItem);
    assert.strictEqual((flavor as AiAssistance.StorageItem.CookieItem).origin, 'https://example.com');
  });
});

describe('Storage Agent Selection', () => {
  setupLocaleHooks();

  let universe: TestUniverse;
  let target: SDK.Target.Target;
  let panel: Application.ResourcesPanel.ResourcesPanel;

  beforeEach(() => {
    universe = new TestUniverse();
    target = universe.createTarget({url: urlString`http://example.com/`});
    sinon.stub(target, 'inspectedURL').returns(urlString`http://example.com/`);
    sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);
    sinon.stub(SDK.TargetManager.TargetManager, 'instance').returns(universe.targetManager);
    sinon.stub(Common.Settings.Settings, 'instance').returns(universe.settings);

    panel = sinon.createStubInstance(Application.ResourcesPanel.ResourcesPanel);
  });

  it('sets active StorageItem flavor on DOMStorageTreeElement selection', () => {
    const domStorageModel = target.model(SDK.DOMStorageModel.DOMStorageModel);
    assert.exists(domStorageModel);
    const domStorage = new SDK.DOMStorageModel.DOMStorage(domStorageModel, 'http://example.com/', true);
    const treeOutline = new UI.TreeOutline.TreeOutlineInShadow();
    const treeElement = new Application.ApplicationPanelSidebar.DOMStorageTreeElement(panel, domStorage);
    treeOutline.appendChild(treeElement);

    // Clear flavor first
    UI.Context.Context.instance().setFlavor(AiAssistance.StorageItem.StorageItem, null);

    // Select the element
    treeElement.select();

    const flavor = UI.Context.Context.instance().flavor(AiAssistance.StorageItem.StorageItem);
    assert.exists(flavor);
    assert.instanceOf(flavor, AiAssistance.StorageItem.DOMStorageItem);
    assert.strictEqual((flavor as AiAssistance.StorageItem.DOMStorageItem).type, 'localStorage');
  });

  it('sets active StorageItem flavor on CookieTreeElement selection', () => {
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    const frame = sinon.createStubInstance(SDK.ResourceTreeModel.ResourceTreeFrame);
    frame.resourceTreeModel.returns(resourceTreeModel);
    const cookieUrl = new Common.ParsedURL.ParsedURL('https://example.com/');
    const treeOutline = new UI.TreeOutline.TreeOutlineInShadow();
    const treeElement = new Application.ApplicationPanelSidebar.CookieTreeElement(panel, frame, cookieUrl);
    treeOutline.appendChild(treeElement);

    // Clear flavor first
    UI.Context.Context.instance().setFlavor(AiAssistance.StorageItem.StorageItem, null);

    // Select the element
    treeElement.select();

    const flavor = UI.Context.Context.instance().flavor(AiAssistance.StorageItem.StorageItem);
    assert.exists(flavor);
    assert.instanceOf(flavor, AiAssistance.StorageItem.CookieItem);
    assert.strictEqual((flavor as AiAssistance.StorageItem.CookieItem).origin, 'https://example.com');
  });

  it('sets active DOMStorageItem flavor on Local Storage category selection', () => {
    const treeElement = new Application.ApplicationPanelTreeElement.ExpandableApplicationPanelTreeElement(
        panel, 'Local Storage', 'No local storage', 'Local Storage Description', 'local-storage');
    const treeOutline = new UI.TreeOutline.TreeOutlineInShadow();
    treeOutline.appendChild(treeElement);

    // Clear flavor first
    UI.Context.Context.instance().setFlavor(AiAssistance.StorageItem.StorageItem, null);

    // Select the element
    treeElement.select();

    const flavor = UI.Context.Context.instance().flavor(AiAssistance.StorageItem.StorageItem);
    assert.exists(flavor);
    assert.instanceOf(flavor, AiAssistance.StorageItem.DOMStorageItem);
    assert.strictEqual(flavor.origin, '');
    assert.isTrue(flavor.isGenericContext);
    assert.strictEqual(flavor.primaryTargetOrigin, 'http://example.com');
    assert.strictEqual((flavor as AiAssistance.StorageItem.DOMStorageItem).type, 'localStorage');
  });
});

describe('ApplicationPanelSidebar accessibility', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();

  let target: SDK.Target.Target;
  let panel: Application.ResourcesPanel.ResourcesPanel|undefined;

  beforeEach(() => {
    SDK.ChildTargetManager.ChildTargetManager.install();
    const connection = new MockCDPConnection();
    mockResourceTree(connection);
    connection.setSuccessHandler('DOMStorage.getDOMStorageItems', () => ({
                                                                    entries: [['theme', 'dark']],
                                                                  }));

    const tabTarget = createTarget({type: SDK.Target.Type.TAB, connection});
    target = createTarget({parentTarget: tabTarget, url: FRAME_URL});
    target.setInspectedURL(FRAME_URL);
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
    sinon.stub(UI.UIUtils.PromotionManager.prototype, 'maybeShowPromotion').returns(false);
  });

  afterEach(async () => {
    UI.Context.Context.instance().setFlavor(AiAssistance.StorageItem.StorageItem, null);
    panel?.detach(true);
    panel = undefined;
    for (const activeTarget of SDK.TargetManager.TargetManager.instance().targets()) {
      activeTarget.dispose('afterEach');
    }
    await UI.Widget.Widget.allUpdatesComplete;
  });

  it('passes accessibility checks for the populated sidebar tree outline', async () => {
    await getInitializedResourceTreeModel(target);
    const mainFrame = getMainFrame(target);
    createResource(mainFrame, urlString`${`${FRAME_URL}app.js`}`, 'text/javascript', 'const a = 1;');

    const domStorageModel = target.model(SDK.DOMStorageModel.DOMStorageModel);
    assert.exists(domStorageModel);
    const localStorage = new SDK.DOMStorageModel.DOMStorage(domStorageModel, 'https://local.example.com/', true);
    const sessionStorage = new SDK.DOMStorageModel.DOMStorage(domStorageModel, 'https://session.example.com/', false);

    panel = Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    assert.strictEqual(Application.ResourcesPanel.ResourcesPanel.instance(), panel);
    renderElementIntoDOM(panel, {includeCommonStyles: true, width: 800, height: 600});
    panel.doResize();
    panel.focus();

    domStorageModel.dispatchEventToListeners(SDK.DOMStorageModel.Events.DOM_STORAGE_ADDED, localStorage);
    domStorageModel.dispatchEventToListeners(SDK.DOMStorageModel.Events.DOM_STORAGE_ADDED, sessionStorage);

    const sidebarElement = panel.panelSidebarElement();
    const tree = sidebarElement.querySelector('devtools-tree');
    assert.instanceOf(tree, UI.TreeOutline.TreeViewElement);

    tree.flushPendingUpdatesForTesting();
    await UI.Widget.Widget.allUpdatesComplete;

    const treeOutline = tree.getInternalTreeOutlineForTest();
    const sections = treeOutline.rootElement().children();
    assert.deepEqual(
        sections.map(section => section.listItemElement.textContent?.trim()),
        ['Application', 'Storage', 'Background services', 'Frames'],
    );
    for (const section of sections) {
      assert.strictEqual(section.listItemElement.getAttribute('role'), 'heading');
      assert.strictEqual(section.listItemElement.getAttribute('aria-level'), '3');
    }
    assert.strictEqual(sections[3].listItemElement.getAttribute('aria-label'), 'Resources Section');

    const storageItems = sections[1].children();
    const localStorageGroup = storageItems.find(item => item.title === 'Local storage');
    const sessionStorageGroup = storageItems.find(item => item.title === 'Session storage');
    const cookiesGroup = storageItems.find(item => item.title === 'Cookies');
    assert.exists(localStorageGroup);
    assert.exists(sessionStorageGroup);
    assert.exists(cookiesGroup);
    localStorageGroup.expand();
    sessionStorageGroup.expand();
    cookiesGroup.expand();

    const localStorageItem = localStorageGroup.childAt(0);
    const sessionStorageItem = sessionStorageGroup.childAt(0);
    assert.exists(localStorageItem);
    assert.exists(sessionStorageItem);
    localStorageItem.select(/* omitFocus= */ true);
    sessionStorageItem.select(/* omitFocus= */ true);

    const frameItem = sections[3].childAt(0);
    assert.exists(frameItem);
    frameItem.expand();
    const scriptsCategory = frameItem.children().find(item => item.title === 'JavaScript');
    assert.exists(scriptsCategory);
    scriptsCategory.expand();

    tree.flushPendingUpdatesForTesting();
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();

    const sidebarBounds = sidebarElement.getBoundingClientRect();
    assert.isAbove(sidebarBounds.width, 0);
    assert.isAbove(sidebarBounds.height, 0);

    assert.strictEqual(treeOutline.contentElement.getAttribute('role'), 'tree');
    assert.strictEqual(treeOutline.contentElement.getAttribute('aria-label'), 'Application panel sidebar');
    const renderedItems: UI.TreeOutline.TreeElement[] = [];
    for (let item = treeOutline.firstChild(); item; item = item.traverseNextTreeElement(true, null, true)) {
      renderedItems.push(item);
    }
    assert.isNotEmpty(renderedItems);
    const renderedTitles = renderedItems.map(item => item.listItemElement.textContent?.trim());
    assert.includeMembers(renderedTitles, [
      'Manifest',
      'Local storage',
      'https://local.example.com',
      'Session storage',
      'https://session.example.com',
      'Cookies',
      'https://example.com',
      'Back/forward cache',
      mainFrame.displayName(),
      'JavaScript',
      'app.js',
    ]);
    assert.strictEqual(sessionStorageItem.listItemElement.getAttribute('aria-selected'), 'true');
    assert.isAbove(sessionStorageItem.listItemElement.getBoundingClientRect().height, 0);

    await assertNoAxeViolations(sidebarElement);
  });
});

describe('ApplicationPanelSidebar iframe IndexedDB', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();

  const MAIN_STORAGE_KEY = 'http://127.0.0.1:8000/';
  const IFRAME_STORAGE_KEY = 'http://devtools.oopif.test:8000/';

  let mainTarget: SDK.Target.Target;
  let tabTarget: SDK.Target.Target;
  let indexedDBTreeElement: Application.ApplicationPanelSidebar.IndexedDBTreeElement;

  function addDatabase(
      model: Application.IndexedDBModel.IndexedDBModel,
      storageKey: string,
      name: string,
      objectStoreNames: string[],
      ): void {
    const databaseId = new Application.IndexedDBModel.DatabaseId({storageKey}, name);
    model.dispatchEventToListeners(Application.IndexedDBModel.Events.DatabaseAdded, {databaseId, model});
    const database = new Application.IndexedDBModel.Database(databaseId, 1);
    for (const storeName of objectStoreNames) {
      database.objectStores.set(storeName, new Application.IndexedDBModel.ObjectStore(storeName, null, false));
    }
    model.dispatchEventToListeners(Application.IndexedDBModel.Events.DatabaseLoaded,
                                   {database, model, entriesUpdated: false});
  }

  function serializeIndexedDBTree(): Array<string|Record<string, string[]>> {
    return indexedDBTreeElement.children().map(dbElement => {
      const stores = dbElement.children().map(storeElement => storeElement.titleAsText());
      return stores.length > 0 ? {[dbElement.titleAsText()]: stores} : dbElement.titleAsText();
    });
  }

  beforeEach(async () => {
    SDK.ChildTargetManager.ChildTargetManager.install();
    const connection = new MockCDPConnection();
    mockResourceTree(connection);
    tabTarget = createTarget({type: SDK.Target.Type.TAB, connection});
    mainTarget = createTarget({parentTarget: tabTarget});
    SDK.TargetManager.TargetManager.instance().setScopeTarget(mainTarget);
    sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
    Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();
    indexedDBTreeElement = sidebar.indexedDBListTreeElement;
  });

  afterEach(() => {
    tabTarget.dispose('afterEach');
  });

  it('removes and re-adds iframe databases when the child target is disposed and recreated', () => {
    const mainModel = mainTarget.model(Application.IndexedDBModel.IndexedDBModel);
    assert.exists(mainModel);
    sinon.stub(mainModel, 'refreshDatabase');

    const iframeTarget1 = createTarget({parentTarget: mainTarget, type: SDK.Target.Type.FRAME});
    const iframeModel1 = iframeTarget1.model(Application.IndexedDBModel.IndexedDBModel);
    assert.exists(iframeModel1);
    sinon.stub(iframeModel1, 'refreshDatabase');

    addDatabase(iframeModel1, IFRAME_STORAGE_KEY, 'Database-iframe', ['Database-iframe']);
    addDatabase(mainModel, MAIN_STORAGE_KEY, 'Database-main-frame', []);
    assert.deepEqual(serializeIndexedDBTree(), [{'Database-iframe': ['Database-iframe']}, 'Database-main-frame']);

    // Dispose directly to exercise IndexedDBTreeElement.removeIndexedDBForModel on target removal.
    iframeTarget1.dispose('iframe removed');
    assert.deepEqual(serializeIndexedDBTree(), ['Database-main-frame']);

    const iframeTarget2 = createTarget({parentTarget: mainTarget, type: SDK.Target.Type.FRAME});
    const iframeModel2 = iframeTarget2.model(Application.IndexedDBModel.IndexedDBModel);
    assert.exists(iframeModel2);
    sinon.stub(iframeModel2, 'refreshDatabase');

    addDatabase(iframeModel2, IFRAME_STORAGE_KEY, 'Database-iframe', ['Database-iframe']);
    assert.deepEqual(serializeIndexedDBTree(), ['Database-main-frame', {'Database-iframe': ['Database-iframe']}]);
  });
});
