// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import * as sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Persistence from '../../models/persistence/persistence.js';
import * as Workspace from '../../models/workspace/workspace.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {dispatchEvent} from '../../testing/MockConnection.js';
import {
  addChildFrame,
  createResource,
  FRAME,
  getInitializedResourceTreeModel,
  getMainFrame,
  MAIN_FRAME_ID,
  navigate,
} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {createTarget} from '../../testing/TargetHelpers.js';
import {createFileSystemUISourceCode} from '../../testing/UISourceCodeHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import * as Sources from './sources.js';

const {urlString} = Platform.DevToolsPath;

describe('NavigatorView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  let target: SDK.Target.Target;
  let workspace: Workspace.Workspace.WorkspaceImpl;
  let networkProjectManager: Bindings.NetworkProject.NetworkProjectManager;

  beforeEach(() => {
    const connection = new MockCDPConnection();
    connection.setSuccessHandler('Page.getResourceTree', async () => {
      return {
        frameTree: null,
      } as unknown as Protocol.Page.GetResourceTreeResponse;
    });

    const actionRegistryInstance = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});
    UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry: actionRegistryInstance});
    target = createTarget({connection});
    const targetManager = target.targetManager();
    targetManager.setScopeTarget(target);
    workspace = Workspace.Workspace.WorkspaceImpl.instance();
    Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding.instance();
    Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
    Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance();
    networkProjectManager = new Bindings.NetworkProject.NetworkProjectManager();
  });

  interface DumpedTreeNode {
    title: string;
    classes?: string[];
    expanded?: boolean;
    selected?: boolean;
    children?: DumpedTreeNode[];
  }

  interface DumpTreeOptions {
    includeClasses?: boolean;
    includeStatus?: boolean;
  }

  function dumpTree(
      navigatorView: Sources.NavigatorView.NavigatorView,
      options: DumpTreeOptions = {},
      ): DumpedTreeNode[] {
    const {includeClasses = false, includeStatus = false} = options;
    function dumpElement(element: UI.TreeOutline.TreeElement): DumpedTreeNode {
      const title = getTreeElementTitle(element);
      const node: DumpedTreeNode = {title};
      if (includeClasses) {
        const relevantClasses =
            Array.from(element.listItemElement.classList)
                .filter(c => c.startsWith('navigator-') || c.startsWith('is-') || c.startsWith('has-'))
                .sort();
        if (relevantClasses.length > 0) {
          node.classes = relevantClasses;
        }
      }
      if (includeStatus) {
        if (element.expanded) {
          node.expanded = true;
        }
        if (element.selected) {
          node.selected = true;
        }
      }
      const children = element.children();
      if (children.length > 0) {
        node.children = children.map(dumpElement);
      }
      return node;
    }
    return getTreeOutline(navigatorView).rootElement().children().map(dumpElement);
  }

  function expandAndDump(navigatorView: Sources.NavigatorView.NavigatorView): DumpedTreeNode[] {
    function collectUnexpanded(element: UI.TreeOutline.TreeElement, out: UI.TreeOutline.TreeElement[]): void {
      if (element.isExpandable() && !element.expanded) {
        out.push(element);
        return;
      }
      for (const child of element.children()) {
        collectUnexpanded(child, out);
      }
    }
    while (true) {
      const toExpand: UI.TreeOutline.TreeElement[] = [];
      collectUnexpanded(getTreeOutline(navigatorView).rootElement(), toExpand);
      if (toExpand.length === 0) {
        break;
      }
      for (const element of toExpand) {
        element.expand();
      }
    }
    return dumpTree(navigatorView);
  }

  function getTreeOutline(navigatorView: Sources.NavigatorView.NavigatorView): UI.TreeOutline.TreeOutline {
    navigatorView.performUpdate();
    const treeViewElement = navigatorView.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
    treeViewElement?.flushPendingUpdatesForTesting();
    const treeOutline = treeViewElement?.getInternalTreeOutlineForTest();
    if (!treeOutline) {
      throw new Error('treeOutline not found');
    }
    return treeOutline;
  }

  function isTreeHidden(navigatorView: Sources.NavigatorView.NavigatorView): boolean {
    return Boolean(getTreeOutline(navigatorView).element.parentElement?.hasAttribute('hidden'));
  }

  function findTreeElement(
      navigatorView: Sources.NavigatorView.NavigatorView,
      predicate: (element: UI.TreeOutline.TreeElement) => boolean,
      ): UI.TreeOutline.TreeElement|null {
    function search(element: UI.TreeOutline.TreeElement): UI.TreeOutline.TreeElement|null {
      if (predicate(element)) {
        return element;
      }
      for (const child of element.children()) {
        const found = search(child);
        if (found) {
          return found;
        }
      }
      return null;
    }
    for (const rootChild of getTreeOutline(navigatorView).rootElement().children()) {
      const found = search(rootChild);
      if (found) {
        return found;
      }
    }
    return null;
  }

  function findDumpedNode(nodes: DumpedTreeNode[], title: string): DumpedTreeNode|null {
    for (const node of nodes) {
      if (node.title === title) {
        return node;
      }
      if (node.children) {
        const found = findDumpedNode(node.children, title);
        if (found) {
          return found;
        }
      }
    }
    return null;
  }

  function findTreeNodes(
      root: Sources.NavigatorView.NavigatorTreeNode,
      predicate: (node: Sources.NavigatorView.NavigatorTreeNode) => boolean,
      ): Sources.NavigatorView.NavigatorTreeNode[] {
    const result: Sources.NavigatorView.NavigatorTreeNode[] = [];
    function walk(node: Sources.NavigatorView.NavigatorTreeNode): void {
      if (predicate(node)) {
        result.push(node);
      }
      for (const child of node.children()) {
        walk(child);
      }
    }
    walk(root);
    return result;
  }

  function findTreeNode(
      root: Sources.NavigatorView.NavigatorTreeNode,
      predicate: (node: Sources.NavigatorView.NavigatorTreeNode) => boolean,
      ): Sources.NavigatorView.NavigatorTreeNode|null {
    if (predicate(root)) {
      return root;
    }
    for (const child of root.children()) {
      const found = findTreeNode(child, predicate);
      if (found) {
        return found;
      }
    }
    return null;
  }

  function getPrompt(targetNode: Sources.NavigatorView.NavigatorUISourceCodeTreeNode): UI.TextPrompt.TextPromptElement|
      null {
    const navView = (targetNode as unknown as {navigatorView: Sources.NavigatorView.NavigatorView}).navigatorView;
    const devtoolsTree = navView.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
    devtoolsTree?.flushPendingUpdatesForTesting();
    const searchRoots: ParentNode[] = [];
    if (devtoolsTree?.shadowRoot) {
      searchRoots.push(devtoolsTree.shadowRoot);
    }
    if (devtoolsTree?.templateRoot) {
      searchRoots.push(devtoolsTree.templateRoot);
    }
    searchRoots.push(navView.contentElement);
    const widgets = searchRoots.flatMap(r => Array.from(r.querySelectorAll('devtools-widget')));
    for (const w of widgets) {
      if (w.shadowRoot) {
        searchRoots.push(w.shadowRoot);
      }
    }
    const prompts =
        searchRoots.flatMap(r => Array.from(r.querySelectorAll<UI.TextPrompt.TextPromptElement>('devtools-prompt')));
    return prompts.find(p => p.getAttribute('value') === targetNode.title ||
                            p.getAttribute('value') === targetNode.uiSourceCode().displayName()) ??
        null;
  }

  function getTreeElementTitle(element: UI.TreeOutline.TreeElement): string {
    if (typeof element.title === 'string' && element.title.length > 0) {
      return element.title;
    }
    const titleElement = element.titleElement as Element | undefined;
    const treeElementTitle = titleElement?.querySelector?.('.tree-element-title');
    const dataTitle =
        treeElementTitle?.getAttribute('data-title') || element.listItemElement?.getAttribute('data-title');
    if (dataTitle) {
      return dataTitle;
    }
    if (treeElementTitle?.textContent) {
      return treeElementTitle.textContent;
    }
    return element.titleElement?.textContent ?? '';
  }

  function getTreeElementTooltip(element: UI.TreeOutline.TreeElement): string {
    return element.tooltip || element.listItemElement.querySelector('[title]')?.getAttribute('title') || '';
  }

  function createNavigatorView(
      view?: Sources.NavigatorView.View,
      options: {mount?: boolean} = {},
      ): Sources.NavigatorView.NavigatorView {
    const navigatorView = new Sources.NavigatorView.NavigatorView(undefined, [networkProjectManager], view);
    if (options.mount !== false) {
      renderElementIntoDOM(navigatorView);
    }
    return navigatorView;
  }

  function getTreeElement(
      navigatorView: Sources.NavigatorView.NavigatorView,
      title: string,
      ): UI.TreeOutline.TreeElement {
    const treeElement = findTreeElement(navigatorView, el => {
      return getTreeElementTitle(el) === title;
    });
    if (!treeElement) {
      throw new Error(`Tree element with title "${title}" not found`);
    }
    return treeElement;
  }

  function activateRow(
      navigatorView: Sources.NavigatorView.NavigatorView,
      title: string,
      action: 'click'|'enter'|'space'|'dblclick',
      options: {button?: number} = {},
      ): void {
    const treeElement = getTreeElement(navigatorView, title);
    if (action === 'click') {
      treeElement.listItemElement.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true}));
    } else if (action === 'enter') {
      treeElement.select(true);
      getTreeOutline(navigatorView)
          .contentElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    } else if (action === 'space') {
      treeElement.select(true);
      treeElement.listItemElement.dispatchEvent(
          new KeyboardEvent('keydown', {key: ' ', keyCode: 32, bubbles: true, composed: true}));
    } else if (action === 'dblclick') {
      treeElement.listItemElement.dispatchEvent(
          new MouseEvent('dblclick', {bubbles: true, cancelable: true, button: options.button ?? 0}));
    }
  }

  function dragStartRow(
      navigatorView: Sources.NavigatorView.NavigatorView,
      title: string,
      ): DataTransfer {
    const dataTransfer = new DataTransfer();
    getTreeElement(navigatorView, title)
        .listItemElement.dispatchEvent(new DragEvent('dragstart', {bubbles: true, cancelable: true, dataTransfer}));
    return dataTransfer;
  }

  function mouseDownRow(
      navigatorView: Sources.NavigatorView.NavigatorView,
      title: string,
      options: {which?: number} = {},
      ): void {
    getTreeElement(navigatorView, title)
        .listItemElement.dispatchEvent(
            new MouseEvent('mousedown', {bubbles: true, cancelable: true, which: options.which ?? 1}));
  }

  function openContextMenuOnRow(
      navigatorView: Sources.NavigatorView.NavigatorView,
      title: string,
      ): void {
    getTreeElement(navigatorView, title)
        .listItemElement.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true}));
  }

  function hoverRow(
      navigatorView: Sources.NavigatorView.NavigatorView,
      title: string,
      hovered: boolean,
      ): void {
    const eventType = hovered ? 'mousemove' : 'mouseleave';
    getTreeElement(navigatorView, title)
        .listItemElement.dispatchEvent(new MouseEvent(eventType, {bubbles: true, cancelable: true}));
  }

  function addResourceAndUISourceCode(
      url: Platform.DevToolsPath.UrlString, frame: SDK.ResourceTreeModel.ResourceTreeFrame, content: string,
      mimeType: string, existingProject?: Bindings.ContentProviderBasedProject.ContentProviderBasedProject,
      overrideResourceType?: Common.ResourceType.ResourceType) {
    // createResource is only called for text/html (Document) resources because ResourceMapping
    // only registers Document resources from ResourceTreeModel into the workspace. For other
    // content types (scripts, stylesheets), UISourceCodes are created directly on the project.
    if (mimeType === 'text/html') {
      createResource(frame, url, mimeType, content);
    }
    const project = existingProject ??
        new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
            workspace, 'PROJECT_ID', Workspace.Workspace.projectTypes.Network, 'Test project',
            false /* isServiceProject*/);
    if (!existingProject) {
      Bindings.NetworkProject.NetworkProject.setTargetForProject(project, target);
    }
    const resourceType = overrideResourceType ?? Common.ResourceType.ResourceType.fromMimeType(mimeType);
    let uiSourceCode = workspace.uiSourceCodeForURL(url) as Workspace.UISourceCode.UISourceCode;
    if (!uiSourceCode) {
      uiSourceCode = project.createUISourceCode(url, resourceType);
    }
    Bindings.NetworkProject.NetworkProject.setInitialFrameAttribution(uiSourceCode, frame.id);
    const contentProvider =
        TextUtils.StaticContentProvider.StaticContentProvider.fromString(url, resourceType, content);
    const metadata = new Workspace.UISourceCode.UISourceCodeMetadata(null, null);
    project.addUISourceCodeWithProvider(uiSourceCode, contentProvider, metadata, mimeType);
    return {project, uiSourceCode};
  }

  it('can discard multiple childless frames', async () => {
    const url = urlString`http://example.com/index.html`;

    const childFrame = await addChildFrame(target);
    const {project} = addResourceAndUISourceCode(url, childFrame, '', 'text/html');

    const navigatorView = createNavigatorView();
    await navigatorView.updateComplete;
    const children = getTreeOutline(navigatorView).rootElement().children();
    assert.lengthOf(children, 1, 'The NavigatorView root node should have 1 child before node removal');
    assert.strictEqual(getTreeElementTitle(children[0]), 'top');

    // Remove leaf node and assert that node removal propagates up to the root node.
    project.removeUISourceCode(url);
    assert.deepEqual(dumpTree(navigatorView), [],
                     'The NavigatorView root node should not have any children after node removal');
  });

  describe('domain node display name', () => {
    it('should use the project origin if the url matches the default context', async () => {
      const mainFrame = await getMainFrame(target);

      const url = urlString`http://example.com/index.html`;
      addResourceAndUISourceCode(url, mainFrame, '', 'text/html');

      dispatchEvent(target, 'Runtime.executionContextCreated', {
        context: {
          id: 1 as Protocol.Runtime.ExecutionContextId,
          origin: 'http://example.com',
          name: 'Main Context',
          uniqueId: 'main_context',
          auxData: {
            isDefault: true,
            type: 'default',
            frameId: mainFrame.id,
          },
        },
      });
      dispatchEvent(target, 'Runtime.executionContextCreated', {
        context: {
          id: 2 as Protocol.Runtime.ExecutionContextId,
          origin: 'chrome-extension://ahfhijdlegdabablpippeagghigmibma',
          name: 'Extension Context',
          uniqueId: 'extension_context',
          auxData: {
            isDefault: false,
            type: 'isolated',
            frameId: mainFrame.id,
          },
        },
      });

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;
      const topChildren = getTreeOutline(navigatorView).rootElement().children();
      assert.lengthOf(topChildren, 1);
      assert.strictEqual(getTreeElementTitle(topChildren[0]), 'top');

      const children = topChildren[0].children();
      assert.lengthOf(children, 1);
      assert.strictEqual(getTreeElementTitle(children[0]), 'example.com');
    });

    it('should use a matching context name if the url does not match the default context', async () => {
      const mainFrame = await getMainFrame(target);

      const url = urlString`chrome-extension://ahfhijdlegdabablpippeagghigmibma/script.js`;
      addResourceAndUISourceCode(url, mainFrame, '', 'text/html');

      dispatchEvent(target, 'Runtime.executionContextCreated', {
        context: {
          id: 1 as Protocol.Runtime.ExecutionContextId,
          origin: 'http://example.com',
          name: 'Main Context',
          uniqueId: 'main_context',
          auxData: {
            isDefault: true,
            type: 'default',
            frameId: mainFrame.id,
          },
        },
      });
      dispatchEvent(target, 'Runtime.executionContextCreated', {
        context: {
          id: 2 as Protocol.Runtime.ExecutionContextId,
          origin: 'chrome-extension://ahfhijdlegdabablpippeagghigmibma',
          name: 'Extension Context',
          uniqueId: 'extension_context',
          auxData: {
            isDefault: false,
            type: 'isolated',
            frameId: mainFrame.id,
          },
        },
      });

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;
      const topChildren = getTreeOutline(navigatorView).rootElement().children();
      assert.lengthOf(topChildren, 1);
      assert.strictEqual(getTreeElementTitle(topChildren[0]), 'top');

      const children = topChildren[0].children();
      assert.lengthOf(children, 1);
      assert.strictEqual(getTreeElementTitle(children[0]), 'Extension Context');
    });

    it('should prioritize the default context', async () => {
      const mainFrame = await getMainFrame(target);

      const url = urlString`http://example.com/index.html`;
      addResourceAndUISourceCode(url, mainFrame, '', 'text/html');

      dispatchEvent(target, 'Runtime.executionContextCreated', {
        context: {
          id: 1 as Protocol.Runtime.ExecutionContextId,
          origin: 'http://example.com',
          name: 'Other Context',
          uniqueId: 'other_context',
          auxData: {
            isDefault: false,
            type: 'isolated',
            frameId: mainFrame.id,
          },
        },
      });

      // Default context comes last, but this should still indicate that the
      // project origin should be used as the display name.
      dispatchEvent(target, 'Runtime.executionContextCreated', {
        context: {
          id: 2 as Protocol.Runtime.ExecutionContextId,
          origin: 'http://example.com',
          name: 'Main Context',
          uniqueId: 'main_context',
          auxData: {
            isDefault: true,
            type: 'default',
            frameId: mainFrame.id,
          },
        },
      });

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;
      const topChildren = getTreeOutline(navigatorView).rootElement().children();
      assert.lengthOf(topChildren, 1);
      assert.strictEqual(getTreeElementTitle(topChildren[0]), 'top');

      const children = topChildren[0].children();
      assert.lengthOf(children, 1);
      assert.strictEqual(getTreeElementTitle(children[0]), 'example.com');
    });

    it('should ignore contexts with no name', async () => {
      const mainFrame = await getMainFrame(target);

      const url = urlString`http://example.com/index.html`;
      addResourceAndUISourceCode(url, mainFrame, '', 'text/html');

      dispatchEvent(target, 'Runtime.executionContextCreated', {
        context: {
          id: 1 as Protocol.Runtime.ExecutionContextId,
          origin: 'http://example.com',
          name: '',
          uniqueId: 'no_name_context',
          auxData: {
            isDefault: false,
            type: 'isolated',
            frameId: mainFrame.id,
          },
        },
      });

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;
      const topChildren = getTreeOutline(navigatorView).rootElement().children();
      assert.lengthOf(topChildren, 1);
      assert.strictEqual(getTreeElementTitle(topChildren[0]), 'top');

      const children = topChildren[0].children();
      assert.lengthOf(children, 1);
      assert.strictEqual(getTreeElementTitle(children[0]), 'example.com');
    });

    it('should indicate if a display name cannot be found', async () => {
      const mainFrame = await getMainFrame(target);

      const url = urlString`*bad url*`;
      addResourceAndUISourceCode(url, mainFrame, '', 'text/html');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;
      const topChildren = getTreeOutline(navigatorView).rootElement().children();
      assert.lengthOf(topChildren, 1);
      assert.strictEqual(getTreeElementTitle(topChildren[0]), 'top');

      const children = topChildren[0].children();
      assert.lengthOf(children, 1);
      assert.strictEqual(getTreeElementTitle(children[0]), '(no domain)');
    });
  });

  describe('placeholder visibility', () => {
    it('toggles placeholder and tree visibility when elements are attached and detached', async () => {
      const navigatorView = createNavigatorView();
      const placeholder = new UI.EmptyWidget.EmptyWidget('No content scripts', 'Explanation');
      placeholder.element.slot = 'placeholder';
      placeholder.show(navigatorView.element);
      await navigatorView.updateComplete;

      const placeholderSlot = navigatorView.contentElement.querySelector('slot[name="placeholder"]');
      assert.exists(placeholderSlot);
      assert.isFalse(placeholderSlot.parentElement?.hasAttribute('hidden'));
      assert.isTrue(isTreeHidden(navigatorView));

      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/script.js`;
      const {project} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');
      await navigatorView.updateComplete;

      assert.isTrue(placeholderSlot.parentElement?.hasAttribute('hidden'));
      assert.isFalse(isTreeHidden(navigatorView));

      project.removeUISourceCode(url);
      await navigatorView.updateComplete;
      assert.isFalse(placeholderSlot.parentElement?.hasAttribute('hidden'));
      assert.isTrue(isTreeHidden(navigatorView));
    });
  });

  describe('folder and group tree elements', () => {
    it('renders a devtools-icon with the appropriate icon type in leading icons', () => {
      const navigatorView = createNavigatorView();
      const groupNode = new Sources.NavigatorView.NavigatorGroupTreeNode(
          navigatorView, null, 'domain:example.com', Sources.NavigatorView.Types.Domain, 'example.com');
      navigatorView.rootNode.appendChild(groupNode);
      const treeElement = getTreeElement(navigatorView, 'example.com');
      const icon = treeElement.listItemElement.querySelector('.leading-icons devtools-icon');
      assert.exists(icon);
      assert.strictEqual(icon.getAttribute('name'), 'cloud');
    });

    it('computes joined path tooltip for nested NavigatorFolderTreeNode', async () => {
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/src/components/button.js`;
      const {project} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const folderTreeElement = getTreeElement(navigatorView, 'src/components');
      assert.strictEqual(getTreeElementTooltip(folderTreeElement), 'src/components');

      project.removeProject();
    });

    it('appends ignore-listed suffix to folder tooltip when folder is exclusively ignore-listed', async () => {
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/src/script.js`;
      const {project, uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      Workspace.IgnoreListManager.IgnoreListManager.instance().ignoreListUISourceCode(uiSourceCode);

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const folderTreeElement = getTreeElement(navigatorView, 'src');
      assert.strictEqual(getTreeElementTooltip(folderTreeElement), 'src (ignore listed)');

      project.removeProject();
    });
  });

  describe('NavigatorGroupTreeNode automatic file system controls', () => {
    const root = '/path/to/bar' as Platform.DevToolsPath.RawPathString;
    const uuid = '549bbf9b-48b2-4af7-aebd-d3ba68993094';

    it('renders a spinner when automatic file system is connecting', () => {
      const automaticFileSystemManager =
          sinon.createStubInstance(Persistence.AutomaticFileSystemManager.AutomaticFileSystemManager);
      const fileSystem = new Persistence.AutomaticFileSystemWorkspaceBinding.FileSystem(
          {root, uuid, state: 'connecting'}, automaticFileSystemManager, workspace);
      const navigatorView = createNavigatorView();
      const groupNode = new Sources.NavigatorView.NavigatorGroupTreeNode(
          navigatorView, fileSystem, 'auto-fs', Sources.NavigatorView.Types.AutomaticFileSystem, 'bar');
      navigatorView.rootNode.appendChild(groupNode);
      const treeElement = getTreeElement(navigatorView, 'bar');

      const spinner = treeElement.listItemElement.querySelector('.trailing-icons devtools-spinner');
      assert.exists(spinner);
    });

    it('renders a connect button when automatic file system is disconnected and connects on click', async () => {
      const automaticFileSystemManager =
          sinon.createStubInstance(Persistence.AutomaticFileSystemManager.AutomaticFileSystemManager);
      const fileSystem = new Persistence.AutomaticFileSystemWorkspaceBinding.FileSystem(
          {root, uuid, state: 'disconnected'}, automaticFileSystemManager, workspace);
      const navigatorView = createNavigatorView();
      const groupNode = new Sources.NavigatorView.NavigatorGroupTreeNode(
          navigatorView, fileSystem, 'auto-fs', Sources.NavigatorView.Types.AutomaticFileSystem, 'bar');
      navigatorView.rootNode.appendChild(groupNode);
      const treeElement = getTreeElement(navigatorView, 'bar');

      const button = treeElement.listItemElement.querySelector<HTMLElement>('.trailing-icons devtools-button');
      assert.exists(button);
      assert.strictEqual(button.textContent?.trim(), 'Connect');

      button.click();
      sinon.assert.calledOnceWithExactly(automaticFileSystemManager.connectAutomaticFileSystem, true);
    });

    it('updates trailing icons when automatic file system state changes', async () => {
      const automaticFileSystemManager =
          sinon.createStubInstance(Persistence.AutomaticFileSystemManager.AutomaticFileSystemManager);
      const fsData = {
        root,
        uuid,
        state: 'connecting' as Persistence.AutomaticFileSystemManager.AutomaticFileSystem['state'],
      };
      const fileSystem =
          new Persistence.AutomaticFileSystemWorkspaceBinding.FileSystem(fsData, automaticFileSystemManager, workspace);
      const navigatorView = createNavigatorView();
      const groupNode = new Sources.NavigatorView.NavigatorGroupTreeNode(
          navigatorView, fileSystem, 'auto-fs', Sources.NavigatorView.Types.AutomaticFileSystem, 'bar');
      navigatorView.rootNode.appendChild(groupNode);
      const treeElement = getTreeElement(navigatorView, 'bar');

      assert.isFalse(treeElement.isExpandable());
      assert.isNull(treeElement.listItemElement.querySelector('ul[role="group"]'));
      assert.exists(treeElement.listItemElement.querySelector('.trailing-icons devtools-spinner'));

      fsData.state = 'disconnected';
      navigatorView.requestUpdate();
      await navigatorView.updateComplete;

      const updatedTreeElement = getTreeElement(navigatorView, 'bar');

      assert.isFalse(updatedTreeElement.isExpandable());
      assert.isNull(updatedTreeElement.listItemElement.querySelector('.trailing-icons devtools-spinner'));
      assert.exists(updatedTreeElement.listItemElement.querySelector('.trailing-icons devtools-button'));
    });
  });

  describe('NavigatorUISourceCodeTreeNode AI floating button', () => {
    it('renders AI floating button when action is registered and executes it on click', async () => {
      const actionExecuteSpy = sinon.spy();
      const mockAction = {
        title: () => 'Ask AI',
        execute: actionExecuteSpy,
      } as unknown as UI.ActionRegistration.Action;
      sinon.stub(UI.ActionRegistry.ActionRegistry.instance(), 'hasAction')
          .withArgs('drjones.sources-floating-button')
          .returns(true);
      sinon.stub(UI.ActionRegistry.ActionRegistry.instance(), 'getAction')
          .withArgs('drjones.sources-floating-button')
          .returns(mockAction);

      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/app.js`;
      const {project, uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, 'console.log(1);', 'text/javascript');

      const navigatorView = createNavigatorView();
      const sourceSelectedSpy = sinon.spy(navigatorView, 'sourceSelected');
      const node = new Sources.NavigatorView.NavigatorUISourceCodeTreeNode(navigatorView, uiSourceCode, mainFrame);
      navigatorView.rootNode.appendChild(node);
      const treeElement = getTreeElement(navigatorView, 'app.js');

      const floatingButton = treeElement.listItemElement.querySelector('devtools-floating-button');
      assert.exists(floatingButton);

      floatingButton.click();
      sinon.assert.calledOnceWithExactly(sourceSelectedSpy, uiSourceCode, false);
      sinon.assert.calledOnce(actionExecuteSpy);

      project.removeProject();
    });

    it('does not render AI floating button for non-text files', async () => {
      sinon.stub(UI.ActionRegistry.ActionRegistry.instance(), 'hasAction')
          .withArgs('drjones.sources-floating-button')
          .returns(true);

      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/image.png`;
      const {project, uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, '', 'image/png', undefined,
                                                                 Common.ResourceType.resourceTypes.Image);

      const navigatorView = createNavigatorView();
      const node = new Sources.NavigatorView.NavigatorUISourceCodeTreeNode(navigatorView, uiSourceCode, mainFrame);
      navigatorView.rootNode.appendChild(node);
      const treeElement = getTreeElement(navigatorView, 'image.png');

      const floatingButton = treeElement.listItemElement.querySelector('devtools-floating-button');
      assert.isNull(floatingButton);

      project.removeProject();
    });

    it('does not render AI floating button when action is not registered', async () => {
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/app.js`;
      const {project, uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, 'console.log(1);', 'text/javascript');

      const navigatorView = createNavigatorView();
      const node = new Sources.NavigatorView.NavigatorUISourceCodeTreeNode(navigatorView, uiSourceCode, mainFrame);
      navigatorView.rootNode.appendChild(node);
      const treeElement = getTreeElement(navigatorView, 'app.js');

      const floatingButton = treeElement.listItemElement.querySelector('devtools-floating-button');
      assert.isNull(floatingButton);

      project.removeProject();
    });
  });

  describe('view injection', () => {
    it('passes view input to custom view function on performUpdate', async () => {
      const viewSpy = sinon.spy<Sources.NavigatorView.View>((input, _output, targetElement) => {
        Sources.NavigatorView.DEFAULT_VIEW(input, _output, targetElement);
      });
      const navigatorView = createNavigatorView(viewSpy);
      await navigatorView.updateComplete;
      assert.deepEqual(viewSpy.firstCall.args[0].nodes, []);
      assert.isFalse(viewSpy.firstCall.args[0].showTree);
    });
  });

  describe('folder merging', () => {
    it('merges single-child folder chains into one row and populates children on reveal', async () => {
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/src/components/widgets/button.js`;
      const {uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      // The single-child folders "src", "components", "widgets" are merged into "src/components/widgets".
      assert.deepEqual(dumpTree(navigatorView), [
        {
          title: 'top',
          children: [
            {
              title: 'example.com',
              children: [
                {
                  title: 'src/components/widgets',
                },
              ],
            },
          ],
        },
      ]);

      // Revealing the source code expands the merged folder and populates the leaf file.
      navigatorView.revealUISourceCode(uiSourceCode);
      assert.deepEqual(dumpTree(navigatorView), [
        {
          title: 'top',
          children: [
            {
              title: 'example.com',
              children: [
                {
                  title: 'src/components/widgets',
                  children: [
                    {
                      title: 'button.js',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);
    });

    it('unmerges folder chain when a sibling folder is added', async () => {
      const mainFrame = await getMainFrame(target);
      const url1 = urlString`http://example.com/src/components/widgets/button.js`;
      const {project, uiSourceCode: uiSourceCode1} = addResourceAndUISourceCode(url1, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;
      navigatorView.revealUISourceCode(uiSourceCode1);

      // Now add a sibling file under "src/utils/math.js".
      const url2 = urlString`http://example.com/src/utils/math.js`;
      const {uiSourceCode: uiSourceCode2} = addResourceAndUISourceCode(url2, mainFrame, '', 'text/javascript', project);
      await navigatorView.updateComplete;
      navigatorView.revealUISourceCode(uiSourceCode2);

      // "src" should now be its own row with "components/widgets" and "utils" as children.
      assert.deepEqual(dumpTree(navigatorView), [
        {
          title: 'top',
          children: [
            {
              title: 'example.com',
              children: [
                {
                  title: 'src',
                  children: [
                    {
                      title: 'components/widgets',
                      children: [
                        {
                          title: 'button.js',
                        },
                      ],
                    },
                    {
                      title: 'utils',
                      children: [
                        {
                          title: 'math.js',
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);
    });
  });

  describe('sort order', () => {
    it('sorts folders before files, then by content type, then naturally by name', async () => {
      const mainFrame = await getMainFrame(target);
      const {project} =
          addResourceAndUISourceCode(urlString`http://example.com/folder/child.js`, mainFrame, '', 'text/javascript');
      addResourceAndUISourceCode(urlString`http://example.com/style.css`, mainFrame, '', 'text/css', project);
      addResourceAndUISourceCode(urlString`http://example.com/index.html`, mainFrame, '', 'text/html', project);
      addResourceAndUISourceCode(urlString`http://example.com/item10.js`, mainFrame, '', 'text/javascript', project);
      addResourceAndUISourceCode(urlString`http://example.com/item2.js`, mainFrame, '', 'text/javascript', project);
      addResourceAndUISourceCode(urlString`http://example.com/b.js`, mainFrame, '', 'text/javascript', project);
      addResourceAndUISourceCode(urlString`http://example.com/a.js`, mainFrame, '', 'text/javascript', project);
      addResourceAndUISourceCode(urlString`http://example.com/data.json`, mainFrame, '', 'application/json', project,
                                 Common.ResourceType.resourceTypes.Other);

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      // Children of example.com should be:
      // 1. folder: 'folder'
      // 2. document: 'index.html'
      // 3. scripts: 'a.js', 'b.js', 'item2.js', 'item10.js'
      // 4. stylesheet: 'style.css'
      // 5. other: 'data.json'
      const exampleComNode = findTreeElement(navigatorView, el => getTreeElementTitle(el) === 'example.com');
      assert.exists(exampleComNode);
      const childTitles = exampleComNode.children().map(c => getTreeElementTitle(c));
      assert.deepEqual(childTitles, [
        'folder',
        'index.html',
        'a.js',
        'b.js',
        'item2.js',
        'item10.js',
        'style.css',
        'data.json',
      ]);
    });

    it('sorts query strings, punctuation, underscores, non-URL paths, and custom schemes across folder grouping modes',
       async () => {
         const mainFrame = await getMainFrame(target);
         const groupByFolderSetting = Common.Settings.Settings.instance().resolve(
             SettingsUI.SourcesSettings.navigatorGroupByFolderSettingDescriptor);
         const networkProject = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
             workspace, 'SORT_NETWORK_PROJECT', Workspace.Workspace.projectTypes.Network, 'Sort network project',
             false /* isServiceProject */);
         const contentScriptsProject = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
             workspace, 'SORT_CONTENT_SCRIPTS_PROJECT', Workspace.Workspace.projectTypes.ContentScripts,
             'Sort content scripts project', false /* isServiceProject */);
         Bindings.NetworkProject.NetworkProject.setTargetForProject(networkProject, target);
         Bindings.NetworkProject.NetworkProject.setTargetForProject(contentScriptsProject, target);

         function addScript(
             project: Bindings.ContentProviderBasedProject.ContentProviderBasedProject,
             url: Platform.DevToolsPath.UrlString,
             ): Workspace.UISourceCode.UISourceCode {
           const resourceType = Common.ResourceType.resourceTypes.Script;
           const contentProvider =
               TextUtils.StaticContentProvider.StaticContentProvider.fromString(url, resourceType, '');
           const uiSourceCode = project.createUISourceCode(url, resourceType);
           Bindings.NetworkProject.NetworkProject.setInitialFrameAttribution(uiSourceCode, mainFrame.id);
           project.addUISourceCodeWithProvider(uiSourceCode, contentProvider,
                                               new Workspace.UISourceCode.UISourceCodeMetadata(null, null),
                                               'text/javascript');
           return uiSourceCode;
         }

         const networkUrls = [
           urlString`http://foo.com/block.js?block=foo`,
           urlString`http://foo.com/ga.js`,
           urlString`http://foo.com/lenta.ban?pg=4883&ifr=1`,
           urlString`http://foo.com/lenta.ban?pg=5309&ifr=1`,
           urlString`http://foo.com/top100.jcn?80674`,
           urlString`http://foo.com/_js/production/motor.js?1308927432`,
           urlString`http://foo.com/i/xgemius.js`,
           urlString`http://foo.com/i/js/jquery-1.5.1.min.js`,
           urlString`http://foo.com/i/js/jquery.cookie.js`,
           urlString`http://foo.com/foo/path/bar.js?file=bar/zzz.js`,
           urlString`http://foo.com/foo/path/foo.js?file=bar/aaa.js`,
           urlString`*Non*URL*path`,
         ];
         const contentScriptUrls = [
           urlString`extension-schema://extension-name/bar.js`,
           urlString`extension-schema://extension-name/folder/baz.js`,
           urlString`*Another*Non*URL*path`,
         ];

         const expectedNetworkFlat: DumpedTreeNode[] = [{
           title: 'top',
           children: [
             {title: '*Non*URL*path'},
             {title: 'bar.js?file=bar/zzz.js'},
             {title: 'block.js?block=foo'},
             {title: 'foo.js?file=bar/aaa.js'},
             {title: 'ga.js'},
             {title: 'jquery-1.5.1.min.js'},
             {title: 'jquery.cookie.js'},
             {title: 'lenta.ban?pg=4883&ifr=1'},
             {title: 'lenta.ban?pg=5309&ifr=1'},
             {title: 'motor.js?1308927432'},
             {title: 'top100.jcn?80674'},
             {title: 'xgemius.js'},
           ],
         }];
         const expectedNetworkGrouped: DumpedTreeNode[] = [{
           title: 'top',
           children: [
             {title: '(no domain)', children: [{title: '*Non*URL*path'}]},
             {
               title: 'foo.com',
               children: [
                 {title: '_js/production', children: [{title: 'motor.js?1308927432'}]},
                 {title: 'foo/path', children: [{title: 'bar.js?file=bar/zzz.js'}, {title: 'foo.js?file=bar/aaa.js'}]},
                 {
                   title: 'i',
                   children: [
                     {title: 'js', children: [{title: 'jquery-1.5.1.min.js'}, {title: 'jquery.cookie.js'}]},
                     {title: 'xgemius.js'},
                   ],
                 },
                 {title: 'block.js?block=foo'},
                 {title: 'ga.js'},
                 {title: 'lenta.ban?pg=4883&ifr=1'},
                 {title: 'lenta.ban?pg=5309&ifr=1'},
                 {title: 'top100.jcn?80674'},
               ],
             },
           ],
         }];
         const expectedContentScriptsFlat: DumpedTreeNode[] = [{
           title: 'top',
           children: [
             {title: '*Another*Non*URL*path'},
             {title: 'bar.js'},
             {title: 'baz.js'},
           ],
         }];
         const expectedContentScriptsGrouped: DumpedTreeNode[] = [{
           title: 'top',
           children: [
             {title: '(no domain)', children: [{title: '*Another*Non*URL*path'}]},
             {
               title: 'extension-name',
               children: [
                 {title: 'folder', children: [{title: 'baz.js'}]},
                 {title: 'bar.js'},
               ],
             },
           ],
         }];

         const networkUiSourceCodes = networkUrls.map(url => addScript(networkProject, url));
         const contentScriptUiSourceCodes = contentScriptUrls.map(url => addScript(contentScriptsProject, url));

         const networkNavView = createNavigatorView(undefined, {mount: false});
         networkNavView.projectFilter = p => p.type() === Workspace.Workspace.projectTypes.Network;
         const contentScriptsNavView = createNavigatorView(undefined, {mount: false});
         contentScriptsNavView.projectFilter = p => p.type() === Workspace.Workspace.projectTypes.ContentScripts;

         try {
           renderElementIntoDOM(networkNavView, {allowMultipleChildren: true});
           renderElementIntoDOM(contentScriptsNavView, {allowMultipleChildren: true});
           await networkNavView.updateComplete;
           await contentScriptsNavView.updateComplete;

           groupByFolderSetting.set(false);
           assert.deepEqual(expandAndDump(networkNavView), expectedNetworkFlat);
           assert.deepEqual(expandAndDump(contentScriptsNavView), expectedContentScriptsFlat);

           for (const sc of networkUiSourceCodes) {
             assert.isNotNull(networkNavView.revealUISourceCode(sc));
             assert.isNull(contentScriptsNavView.revealUISourceCode(sc));
           }
           for (const sc of contentScriptUiSourceCodes) {
             assert.isNull(networkNavView.revealUISourceCode(sc));
             assert.isNotNull(contentScriptsNavView.revealUISourceCode(sc));
           }

           assert.deepEqual(expandAndDump(networkNavView), expectedNetworkFlat);
           assert.deepEqual(expandAndDump(contentScriptsNavView), expectedContentScriptsFlat);

           groupByFolderSetting.set(true);
           assert.deepEqual(expandAndDump(networkNavView), expectedNetworkGrouped);
           assert.deepEqual(expandAndDump(contentScriptsNavView), expectedContentScriptsGrouped);

           for (const sc of networkUiSourceCodes) {
             assert.isNotNull(networkNavView.revealUISourceCode(sc));
             assert.isNull(contentScriptsNavView.revealUISourceCode(sc));
           }
           for (const sc of contentScriptUiSourceCodes) {
             assert.isNull(networkNavView.revealUISourceCode(sc));
             assert.isNotNull(contentScriptsNavView.revealUISourceCode(sc));
           }

           assert.deepEqual(expandAndDump(networkNavView), expectedNetworkGrouped);
           assert.deepEqual(expandAndDump(contentScriptsNavView), expectedContentScriptsGrouped);
         } finally {
           groupByFolderSetting.set(true);
           networkNavView.detach(true);
           contentScriptsNavView.detach(true);
           networkProject.removeProject();
           contentScriptsProject.removeProject();
         }
       });
  });

  describe('cross-origin OOPIFs', () => {
    it('renders nested cross-origin OOPIF frame trees across reachable folder grouping modes', async () => {
      const origin1 = '127.0.0.1:8000';
      const origin2 = 'devtools.oopif.test:8000';
      const folder = 'devtools/oopif/resources';
      const pageUrl = urlString`http://${origin1}/${folder}/page.html`;
      const iframe1Url = urlString`http://${origin1}/${folder}/iframe.html?first`;
      const iframe2Url = urlString`http://${origin2}/${folder}/iframe.html?second`;
      const innerIframe1Url = urlString`http://${origin1}/${folder}/inner-iframe.html?first`;
      const innerIframe2Url = urlString`http://${origin2}/${folder}/inner-iframe.html?second`;

      const mainFrame = getMainFrame(target, {url: pageUrl});
      const mainRtm = await getInitializedResourceTreeModel(target);
      const pageIframe1 = await addChildFrame(target, {name: 'page-iframe1', url: iframe1Url});
      const iframeIframe1 = mainRtm.frameAttached('iframe-iframe1' as Protocol.Page.FrameId, pageIframe1.id);
      assert.exists(iframeIframe1);
      navigate(iframeIframe1, {name: 'iframe-iframe1', url: innerIframe1Url});

      const oopifTarget1 =
          createTarget({id: 'oopif-1' as Protocol.Target.TargetID, parentTarget: target, type: SDK.Target.Type.FRAME});
      const oopif1Rtm = await getInitializedResourceTreeModel(oopifTarget1);
      const oopifFrame2 = oopif1Rtm.frameAttached('oopif-frame-2' as Protocol.Page.FrameId, mainFrame.id);
      assert.exists(oopifFrame2);
      navigate(oopifFrame2, {url: iframe2Url});
      const oopifInner2 = oopif1Rtm.frameAttached('oopif-inner-2' as Protocol.Page.FrameId, oopifFrame2.id);
      assert.exists(oopifInner2);
      navigate(oopifInner2, {name: 'iframe-iframe2', url: innerIframe2Url});

      const oopifTarget2 =
          createTarget({id: 'oopif-2' as Protocol.Target.TargetID, parentTarget: target, type: SDK.Target.Type.FRAME});
      const oopif2Rtm = await getInitializedResourceTreeModel(oopifTarget2);
      const pageIframe1Oopif =
          oopif2Rtm.frameAttached('oopif-inner-from-first' as Protocol.Page.FrameId, pageIframe1.id);
      assert.exists(pageIframe1Oopif);
      navigate(pageIframe1Oopif, {url: innerIframe2Url});

      const oopifTarget3 = createTarget(
          {id: 'oopif-3' as Protocol.Target.TargetID, parentTarget: oopifTarget1, type: SDK.Target.Type.FRAME});
      const oopif3Rtm = await getInitializedResourceTreeModel(oopifTarget3);
      const oopifFrame2Inner1 =
          oopif3Rtm.frameAttached('oopif-inner-from-second' as Protocol.Page.FrameId, oopifFrame2.id);
      assert.exists(oopifFrame2Inner1);
      navigate(oopifFrame2Inner1, {url: innerIframe1Url});

      const projects: Bindings.ContentProviderBasedProject.ContentProviderBasedProject[] = [];
      function createNetworkProject(id: string, projectTarget: SDK.Target.Target):
          Bindings.ContentProviderBasedProject.ContentProviderBasedProject {
        const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
            workspace, id, Workspace.Workspace.projectTypes.Network, id, false /* isServiceProject */);
        Bindings.NetworkProject.NetworkProject.setTargetForProject(project, projectTarget);
        projects.push(project);
        return project;
      }

      function addDocument(
          project: Bindings.ContentProviderBasedProject.ContentProviderBasedProject,
          frame: SDK.ResourceTreeModel.ResourceTreeFrame,
          url: Platform.DevToolsPath.UrlString,
          ): void {
        const resourceType = Common.ResourceType.resourceTypes.Document;
        const contentProvider = TextUtils.StaticContentProvider.StaticContentProvider.fromString(url, resourceType, '');
        const uiSourceCode = project.createUISourceCode(url, resourceType);
        Bindings.NetworkProject.NetworkProject.setInitialFrameAttribution(uiSourceCode, frame.id);
        project.addUISourceCodeWithProvider(uiSourceCode, contentProvider,
                                            new Workspace.UISourceCode.UISourceCodeMetadata(null, null), 'text/html');
      }

      const mainProject = createNetworkProject('OOPIF_MAIN_PROJECT', target);
      addDocument(mainProject, mainFrame, pageUrl);
      addDocument(mainProject, pageIframe1, iframe1Url);
      addDocument(mainProject, iframeIframe1, innerIframe1Url);

      const oopif1Project = createNetworkProject('OOPIF_1_PROJECT', oopifTarget1);
      addDocument(oopif1Project, oopifFrame2, iframe2Url);
      addDocument(oopif1Project, oopifInner2, innerIframe2Url);

      const oopif2Project = createNetworkProject('OOPIF_2_PROJECT', oopifTarget2);
      addDocument(oopif2Project, pageIframe1Oopif, innerIframe2Url);

      const oopif3Project = createNetworkProject('OOPIF_3_PROJECT', oopifTarget3);
      addDocument(oopif3Project, oopifFrame2Inner1, innerIframe1Url);

      const expectedFrame: DumpedTreeNode[] = [{
        title: 'top',
        children: [
          {title: 'page.html'},
          {
            title: 'iframe.html',
            children: [
              {title: 'iframe.html?second'},
              {title: 'iframe-iframe2 (inner-iframe.html)', children: [{title: 'inner-iframe.html?second'}]},
              {title: 'inner-iframe.html', children: [{title: 'inner-iframe.html?first'}]},
            ],
          },
          {
            title: 'page-iframe1 (iframe.html)',
            children: [
              {title: 'iframe.html?first'},
              {title: 'iframe-iframe1 (inner-iframe.html)', children: [{title: 'inner-iframe.html?first'}]},
              {title: 'inner-iframe.html', children: [{title: 'inner-iframe.html?second'}]},
            ],
          },
        ],
      }];
      const expectedFrameDomainFolder: DumpedTreeNode[] = [{
        title: 'top',
        children: [
          {
            title: origin1,
            children: [{title: folder, children: [{title: 'page.html'}]}],
          },
          {
            title: 'iframe.html',
            children: [
              {
                title: origin2,
                children: [{title: folder, children: [{title: 'iframe.html?second'}]}],
              },
              {
                title: 'iframe-iframe2 (inner-iframe.html)',
                children: [{
                  title: origin2,
                  children: [{title: folder, children: [{title: 'inner-iframe.html?second'}]}],
                }],
              },
              {
                title: 'inner-iframe.html',
                children: [{
                  title: origin1,
                  children: [{title: folder, children: [{title: 'inner-iframe.html?first'}]}],
                }],
              },
            ],
          },
          {
            title: 'page-iframe1 (iframe.html)',
            children: [
              {
                title: origin1,
                children: [{title: folder, children: [{title: 'iframe.html?first'}]}],
              },
              {
                title: 'iframe-iframe1 (inner-iframe.html)',
                children: [{
                  title: origin1,
                  children: [{title: folder, children: [{title: 'inner-iframe.html?first'}]}],
                }],
              },
              {
                title: 'inner-iframe.html',
                children: [{
                  title: origin2,
                  children: [{title: folder, children: [{title: 'inner-iframe.html?second'}]}],
                }],
              },
            ],
          },
        ],
      }];

      const groupByFolderSetting = Common.Settings.Settings.instance().resolve(
          SettingsUI.SourcesSettings.navigatorGroupByFolderSettingDescriptor);
      const navigatorView = createNavigatorView(undefined, {mount: false});
      navigatorView.projectFilter = p => p.type() === Workspace.Workspace.projectTypes.Network;
      try {
        renderElementIntoDOM(navigatorView);
        await navigatorView.updateComplete;

        groupByFolderSetting.set(false);
        assert.deepEqual(expandAndDump(navigatorView), expectedFrame);

        groupByFolderSetting.set(true);
        assert.deepEqual(expandAndDump(navigatorView), expectedFrameDomainFolder);
      } finally {
        groupByFolderSetting.set(true);
        navigatorView.detach(true);
        for (const project of projects) {
          project.removeProject();
        }
      }
    });
  });

  describe('node removal', () => {
    it('keeps parent folder while siblings exist and removes empty parent folder when last child is removed',
       async () => {
         const mainFrame = await getMainFrame(target);
         const url1 = urlString`http://example.com/src/app.js`;
         const url2 = urlString`http://example.com/src/utils.js`;
         const {project, uiSourceCode: uiSourceCode1} =
             addResourceAndUISourceCode(url1, mainFrame, '', 'text/javascript');
         addResourceAndUISourceCode(url2, mainFrame, '', 'text/javascript', project);

         const navigatorView = createNavigatorView();
         await navigatorView.updateComplete;
         navigatorView.revealUISourceCode(uiSourceCode1);

         // Initially both files are present under "src".
         assert.deepEqual(dumpTree(navigatorView), [
           {
             title: 'top',
             children: [
               {
                 title: 'example.com',
                 children: [
                   {
                     title: 'src',
                     children: [
                       {title: 'app.js'},
                       {title: 'utils.js'},
                     ],
                   },
                 ],
               },
             ],
           },
         ]);

         // Remove the first file; "src" folder must remain because "utils.js" is still there.
         project.removeUISourceCode(url1);
         await navigatorView.updateComplete;
         assert.deepEqual(dumpTree(navigatorView), [
           {
             title: 'top',
             children: [
               {
                 title: 'example.com',
                 children: [
                   {
                     title: 'src',
                     children: [
                       {title: 'utils.js'},
                     ],
                   },
                 ],
               },
             ],
           },
         ]);

         // Remove the second file; the empty "src" folder and "example.com" should now be removed.
         project.removeUISourceCode(url2);
         await navigatorView.updateComplete;
         assert.deepEqual(dumpTree(navigatorView), []);
       });

    it('keeps the frame tree node when removing a ContentScripts project sharing the same frame', async () => {
      const mainFrame = await getMainFrame(target);
      const groupByFolderSetting = Common.Settings.Settings.instance().resolve(
          SettingsUI.SourcesSettings.navigatorGroupByFolderSettingDescriptor);
      const inspectedPageUrl = urlString`http://127.0.0.1:8000/devtools/resources/inspected-page.html`;
      const rootUrl = 'http://127.0.0.1:8000/devtools/sources/LayoutTests/inspector/debugger/';
      const scriptUrl = urlString`${rootUrl}foo/bar/script.js`;
      const contentScriptUrl = urlString`${rootUrl}foo/bar/contentScript2.js?a=1`;

      const {project: networkProject} =
          addResourceAndUISourceCode(inspectedPageUrl, mainFrame, '<html></html>', 'text/html');
      addResourceAndUISourceCode(scriptUrl, mainFrame, '', 'text/javascript', networkProject);

      const contentScriptsProject = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
          workspace, 'CONTENT_SCRIPTS_SHARED_FRAME', Workspace.Workspace.projectTypes.ContentScripts, 'Content scripts',
          false /* isServiceProject */);
      Bindings.NetworkProject.NetworkProject.setTargetForProject(contentScriptsProject, target);
      const contentScriptProvider = TextUtils.StaticContentProvider.StaticContentProvider.fromString(
          contentScriptUrl, Common.ResourceType.resourceTypes.Script, '');
      const contentScriptUiSourceCode =
          contentScriptsProject.createUISourceCode(contentScriptUrl, Common.ResourceType.resourceTypes.Script);
      Bindings.NetworkProject.NetworkProject.setInitialFrameAttribution(contentScriptUiSourceCode, mainFrame.id);
      contentScriptsProject.addUISourceCodeWithProvider(contentScriptUiSourceCode, contentScriptProvider,
                                                        new Workspace.UISourceCode.UISourceCodeMetadata(null, null),
                                                        'text/javascript');

      function expandAllAndDump(navigatorView: Sources.NavigatorView.NavigatorView): DumpedTreeNode[] {
        function collectUnexpanded(element: UI.TreeOutline.TreeElement, out: UI.TreeOutline.TreeElement[]): void {
          if (element.isExpandable() && !element.expanded) {
            out.push(element);
            return;
          }
          for (const child of element.children()) {
            collectUnexpanded(child, out);
          }
        }
        while (true) {
          const toExpand: UI.TreeOutline.TreeElement[] = [];
          collectUnexpanded(getTreeOutline(navigatorView).rootElement(), toExpand);
          if (toExpand.length === 0) {
            break;
          }
          for (const element of toExpand) {
            element.expand();
          }
        }
        return dumpTree(navigatorView);
      }

      const expectedNetworkGrouped: DumpedTreeNode[] = [
        {
          title: 'top',
          children: [
            {
              title: '127.0.0.1:8000',
              children: [
                {
                  title: 'devtools',
                  children: [
                    {title: 'resources', children: [{title: 'inspected-page.html'}]},
                    {title: 'sources/LayoutTests/inspector/debugger/foo/bar', children: [{title: 'script.js'}]},
                  ],
                },
              ],
            },
          ],
        },
      ];
      const expectedNetworkFlat: DumpedTreeNode[] = [
        {
          title: 'top',
          children: [
            {title: 'inspected-page.html'},
            {title: 'script.js'},
          ],
        },
      ];

      const networkNavView = createNavigatorView(undefined, {mount: false});
      networkNavView.projectFilter = p => p.type() === Workspace.Workspace.projectTypes.Network;
      const unfilteredNavView = createNavigatorView(undefined, {mount: false});

      try {
        groupByFolderSetting.set(true);
        renderElementIntoDOM(networkNavView, {allowMultipleChildren: true});
        renderElementIntoDOM(unfilteredNavView, {allowMultipleChildren: true});
        await networkNavView.updateComplete;
        await unfilteredNavView.updateComplete;

        assert.deepEqual(expandAllAndDump(networkNavView), expectedNetworkGrouped);
        assert.deepEqual(expandAllAndDump(unfilteredNavView), [
          {
            title: 'top',
            children: [
              {
                title: '127.0.0.1:8000',
                children: [
                  {
                    title: 'devtools',
                    children: [
                      {title: 'resources', children: [{title: 'inspected-page.html'}]},
                      {
                        title: 'sources/LayoutTests/inspector/debugger/foo/bar',
                        children: [
                          {title: 'contentScript2.js?a=1'},
                          {title: 'script.js'},
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ]);

        contentScriptsProject.removeProject();
        await networkNavView.updateComplete;
        await unfilteredNavView.updateComplete;

        assert.deepEqual(expandAllAndDump(networkNavView), expectedNetworkGrouped);
        assert.deepEqual(expandAllAndDump(unfilteredNavView), expectedNetworkGrouped);

        groupByFolderSetting.set(false);
        await networkNavView.updateComplete;
        await unfilteredNavView.updateComplete;

        assert.deepEqual(expandAllAndDump(networkNavView), expectedNetworkFlat);
        assert.deepEqual(expandAllAndDump(unfilteredNavView), expectedNetworkFlat);
      } finally {
        groupByFolderSetting.set(true);
        networkNavView.detach(true);
        unfilteredNavView.detach(true);
        networkProject.removeProject();
        contentScriptsProject.removeProject();
      }
    });
  });

  describe('authored and deployed grouping', () => {
    afterEach(() => {
      Common.Settings.Settings.instance()
          .resolve(SettingsUI.SourcesSettings.navigatorGroupByAuthoredSettingDescriptor)
          .set(false);
    });

    it('groups source-mapped files under Authored and network files under Deployed', async () => {
      Common.Settings.Settings.instance()
          .resolve(SettingsUI.SourcesSettings.navigatorGroupByAuthoredSettingDescriptor)
          .set(true);

      const mainFrame = await getMainFrame(target);
      const deployedUrl = urlString`http://example.com/bundle.js`;
      const authoredUrl = urlString`http://example.com/src/app.ts`;

      const {project} = addResourceAndUISourceCode(deployedUrl, mainFrame, '', 'text/javascript');

      // Add authored source map source code
      const authoredContentProvider = TextUtils.StaticContentProvider.StaticContentProvider.fromString(
          authoredUrl, Common.ResourceType.resourceTypes.SourceMapScript, '');
      const authoredUiSourceCode =
          project.createUISourceCode(authoredUrl, Common.ResourceType.resourceTypes.SourceMapScript);
      project.addUISourceCodeWithProvider(authoredUiSourceCode, authoredContentProvider,
                                          new Workspace.UISourceCode.UISourceCodeMetadata(null, null),
                                          'text/typescript');

      const navigatorView = createNavigatorView();
      navigatorView.enableAuthoredGrouping = true;
      await navigatorView.updateComplete;
      navigatorView.revealUISourceCode(authoredUiSourceCode);

      const dumped = dumpTree(navigatorView);
      assert.deepEqual(dumped, [
        {
          title: 'Authored',
          children: [
            {
              title: 'example.com',
              children: [
                {
                  title: 'src',
                  children: [
                    {title: 'app.ts'},
                  ],
                },
              ],
            },
          ],
        },
        {
          title: 'Deployed',
          children: [
            {
              title: 'top',
              children: [
                {
                  title: 'example.com',
                  children: [
                    {title: 'bundle.js'},
                  ],
                },
              ],
            },
          ],
        },
      ]);
    });
  });

  describe('node removal ordering', () => {
    it('removes nodes without selection on path before nodes with selected ancestor folder', async () => {
      const mainFrame = await getMainFrame(target);
      const urlFolderFile = urlString`http://example.com/src/a.js`;
      const urlRootFile = urlString`http://example.com/b.js`;

      const {project, uiSourceCode: uiSourceCode1} =
          addResourceAndUISourceCode(urlFolderFile, mainFrame, '', 'text/javascript');
      const {uiSourceCode: uiSourceCode2} =
          addResourceAndUISourceCode(urlRootFile, mainFrame, '', 'text/javascript', project);

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      navigatorView.revealUISourceCode(uiSourceCode1);
      const folderTreeElement = getTreeElement(navigatorView, 'src');
      assert.exists(folderTreeElement);
      folderTreeElement.select();
      assert.isTrue(folderTreeElement.selected);

      // The end state after removal is identical (all nodes removed); we spy on removeUISourceCodeNode
      // to verify the removal ordering optimization that removes unselected paths first (crbug.com/1409025).
      const removeUISourceCodeNodeSpy = sinon.spy(
          navigatorView as unknown as
              {removeUISourceCodeNode: (node: Sources.NavigatorView.NavigatorUISourceCodeTreeNode) => void},
          'removeUISourceCodeNode',
      );

      project.removeProject();

      sinon.assert.calledTwice(removeUISourceCodeNodeSpy);
      // The node without selection on its path (b.js) must be removed before the node with selected ancestor folder (src/a.js).
      assert.strictEqual(removeUISourceCodeNodeSpy.firstCall.args[0].uiSourceCode(), uiSourceCode2);
      assert.strictEqual(removeUISourceCodeNodeSpy.secondCall.args[0].uiSourceCode(), uiSourceCode1);
    });

    it('removes nodes without selection on path before nodes with selected ancestor group', async () => {
      const mainFrame = await getMainFrame(target);
      const urlExampleFile = urlString`http://example.com/a.js`;
      const urlOtherFile = urlString`http://other.com/b.js`;

      const {project, uiSourceCode: uiSourceCode1} =
          addResourceAndUISourceCode(urlExampleFile, mainFrame, '', 'text/javascript');
      const {uiSourceCode: uiSourceCode2} =
          addResourceAndUISourceCode(urlOtherFile, mainFrame, '', 'text/javascript', project);

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      navigatorView.revealUISourceCode(uiSourceCode1);
      const domainTreeElement = getTreeElement(navigatorView, 'example.com');
      assert.exists(domainTreeElement);
      domainTreeElement.select();
      assert.isTrue(domainTreeElement.selected);

      // The end state after removal is identical (all nodes removed); we spy on removeUISourceCodeNode
      // to verify the removal ordering optimization that removes unselected paths first (crbug.com/1409025).
      const removeUISourceCodeNodeSpy = sinon.spy(
          navigatorView as unknown as
              {removeUISourceCodeNode: (node: Sources.NavigatorView.NavigatorUISourceCodeTreeNode) => void},
          'removeUISourceCodeNode',
      );

      project.removeProject();

      sinon.assert.calledTwice(removeUISourceCodeNodeSpy);
      // The node without selection on its path (other.com/b.js) must be removed before the node with selected ancestor group (example.com/a.js).
      assert.strictEqual(removeUISourceCodeNodeSpy.firstCall.args[0].uiSourceCode(), uiSourceCode2);
      assert.strictEqual(removeUISourceCodeNodeSpy.secondCall.args[0].uiSourceCode(), uiSourceCode1);
    });
  });

  describe('revealUISourceCode', () => {
    it('expands ancestors and selects the target row', async () => {
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/nested/path/to/script.js`;
      const {uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const node = navigatorView.revealUISourceCode(uiSourceCode, true);
      assert.exists(node);
      assert.isTrue(navigatorView.isNodeSelected(node));

      // Verify ancestors are expanded and target is selected in dumpTree.
      const dumped = dumpTree(navigatorView, {includeStatus: true});
      assert.deepEqual(dumped, [
        {
          title: 'top',
          expanded: true,
          children: [
            {
              title: 'example.com',
              expanded: true,
              children: [
                {
                  title: 'nested/path/to',
                  expanded: true,
                  children: [
                    {
                      title: 'script.js',
                      selected: true,
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);
    });

    it('preserves revealed selection when synchronously focused before rendering', async () => {
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/script.js`;
      const {uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      const navigatorView = new Sources.NavigatorView.NavigatorView(undefined, [networkProjectManager]);
      renderElementIntoDOM(navigatorView);
      await navigatorView.updateComplete;
      const treeViewElement =
          navigatorView.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
      treeViewElement?.flushPendingUpdatesForTesting();

      const revealedNode = navigatorView.revealUISourceCode(uiSourceCode, true);
      assert.exists(revealedNode);
      navigatorView.focus();

      await navigatorView.updateComplete;
      treeViewElement?.flushPendingUpdatesForTesting();

      assert.isTrue(navigatorView.isNodeSelected(revealedNode));
      const selectedTreeElement = getTreeOutline(navigatorView).selectedTreeElement;
      assert.exists(selectedTreeElement);
      assert.strictEqual(getTreeElementTitle(selectedTreeElement), 'script.js');
      assert.notStrictEqual(getTreeElementTitle(selectedTreeElement), 'top');
    });
  });

  describe('selection events', () => {
    let activeNavigatorView: Sources.NavigatorView.NavigatorView|null = null;

    afterEach(() => {
      activeNavigatorView?.willHide();
      activeNavigatorView = null;
    });

    async function setupSourceNode(options: {mount?: boolean} = {}) {
      const {mount = true} = options;
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/script.js`;
      const {project, uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView(undefined, {mount});
      activeNavigatorView = navigatorView;
      if (!mount) {
        navigatorView.wasShown();
      }
      await navigatorView.updateComplete;

      const node = navigatorView.revealUISourceCode(uiSourceCode);
      await navigatorView.updateComplete;
      return {project, uiSourceCode, navigatorView, node, url};
    }

    async function setupSelectionTest() {
      const {project, uiSourceCode, navigatorView} = await setupSourceNode();
      const eventSpy = sinon.spy();
      navigatorView.addEventListener(Sources.NavigatorView.Events.SOURCE_SELECTED, eventSpy);
      return {project, uiSourceCode, navigatorView, eventSpy};
    }

    it('dispatches SOURCE_SELECTED event on click without focusing source', async () => {
      const {project, uiSourceCode, navigatorView, eventSpy} = await setupSelectionTest();
      activateRow(navigatorView, 'script.js', 'click');
      sinon.assert.calledOnce(eventSpy);
      assert.deepEqual(eventSpy.firstCall.args[0].data, {uiSourceCode, focusSource: false});
      project.removeProject();
    });

    it('dispatches SOURCE_SELECTED event on Enter key with focusing source', async () => {
      const {project, uiSourceCode, navigatorView, eventSpy} = await setupSelectionTest();
      activateRow(navigatorView, 'script.js', 'enter');
      sinon.assert.calledOnce(eventSpy);
      assert.deepEqual(eventSpy.firstCall.args[0].data, {uiSourceCode, focusSource: true});
      project.removeProject();
    });

    it('dispatches SOURCE_SELECTED event on Space key with focusing source', async () => {
      const {project, uiSourceCode, navigatorView, eventSpy} = await setupSelectionTest();
      activateRow(navigatorView, 'script.js', 'space');
      sinon.assert.calledOnce(eventSpy);
      assert.deepEqual(eventSpy.firstCall.args[0].data, {uiSourceCode, focusSource: true});
      project.removeProject();
    });

    it('dispatches SOURCE_SELECTED event on primary double click with focusing source', async () => {
      const {project, uiSourceCode, navigatorView, eventSpy} = await setupSelectionTest();
      activateRow(navigatorView, 'script.js', 'dblclick', {button: 0});
      sinon.assert.calledOnce(eventSpy);
      assert.deepEqual(eventSpy.firstCall.args[0].data, {uiSourceCode, focusSource: true});
      project.removeProject();
    });

    it('dispatches SOURCE_SELECTED event on middle double click without focusing source', async () => {
      const {project, uiSourceCode, navigatorView, eventSpy} = await setupSelectionTest();
      activateRow(navigatorView, 'script.js', 'dblclick', {button: 1});
      sinon.assert.calledOnce(eventSpy);
      assert.deepEqual(eventSpy.firstCall.args[0].data, {uiSourceCode, focusSource: false});
      project.removeProject();
    });

    it('sets URL data on drag start', async () => {
      const {project, navigatorView, url} = await setupSourceNode();
      const dataTransfer = dragStartRow(navigatorView, 'script.js');
      assert.strictEqual(dataTransfer.getData('text/plain'), url);
      project.removeProject();
    });

    it('renames on mousedown when selected and focused', async () => {
      const clock = sinon.useFakeTimers({toFake: ['setTimeout']});
      try {
        const {project, uiSourceCode, navigatorView, node} = await setupSourceNode();
        assert.exists(node);
        sinon.stub(uiSourceCode, 'canRename').returns(true);

        navigatorView.selectNode(node);
        sinon.stub(navigatorView.contentElement, 'hasFocus').returns(true);

        const renameSpy = sinon.spy(navigatorView, 'rename');
        mouseDownRow(navigatorView, 'script.js');

        clock.tick(300);
        sinon.assert.calledOnceWithExactly(renameSpy, node, false);

        project.removeProject();
      } finally {
        clock.restore();
      }
    });

    it('renames file via <devtools-prompt> on commit', async () => {
      const {project, uiSourceCode, navigatorView, node} = await setupSourceNode();
      assert.exists(node);

      const renameStub = sinon.stub(uiSourceCode, 'rename').callsFake(async newTitle => {
        sinon.stub(uiSourceCode, 'displayName').returns(newTitle);
        return true;
      });
      const callbackSpy = sinon.spy();
      const renameDone = new Promise<boolean>(resolve => node.rename(committed => {
        callbackSpy(committed);
        resolve(committed);
      }));

      assert.isTrue(node.isEditing);
      assert.isTrue(navigatorView.isRenaming());
      await navigatorView.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;
      const prompt = getPrompt(node);
      assert.exists(prompt);
      assert.isTrue(prompt.hasAttribute('editing'));
      assert.strictEqual(prompt.getAttribute('value'), 'script.js');
      assert.isFalse(prompt.hasAttribute('aria-label'));

      prompt.dispatchEvent(new UI.TextPrompt.TextPromptElement.CommitEvent('renamed.js'));
      await renameDone;
      await navigatorView.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;

      sinon.assert.calledOnceWithExactly(renameStub, 'renamed.js' as Platform.DevToolsPath.RawPathString);
      sinon.assert.calledOnceWithExactly(callbackSpy, true);
      assert.isFalse(node.isEditing);
      assert.isFalse(navigatorView.isRenaming());
      assert.isFalse(getPrompt(node)?.hasAttribute('editing'));
      assert.isFalse(getPrompt(node)?.hasAttribute('aria-label'));
      project.removeProject();
    });

    it('re-sorts file among siblings and preserves selection on successful rename', async () => {
      const mainFrame = await getMainFrame(target);
      const urlA = urlString`http://example.com/src/a.js`;
      const urlB = urlString`http://example.com/src/b.js`;
      const urlC = urlString`http://example.com/src/c.js`;
      const {project} = addResourceAndUISourceCode(urlA, mainFrame, '', 'text/javascript');
      const {uiSourceCode: uiSourceCodeB} = addResourceAndUISourceCode(urlB, mainFrame, '', 'text/javascript', project);
      addResourceAndUISourceCode(urlC, mainFrame, '', 'text/javascript', project);

      const navigatorView = createNavigatorView();
      activeNavigatorView = navigatorView;
      await navigatorView.updateComplete;

      const nodeB = navigatorView.revealUISourceCode(uiSourceCodeB, true);
      assert.exists(nodeB);
      await navigatorView.updateComplete;
      assert.isTrue(navigatorView.isNodeSelected(nodeB));

      const renameStub = sinon.stub(uiSourceCodeB, 'rename').callsFake(async newTitle => {
        sinon.stub(uiSourceCodeB, 'displayName').returns(newTitle);
        return true;
      });

      const renameDone = new Promise<boolean>(resolve => nodeB.rename(resolve));
      const prompt = getPrompt(nodeB);
      assert.exists(prompt);
      prompt.dispatchEvent(new UI.TextPrompt.TextPromptElement.CommitEvent('z.js'));
      await renameDone;
      await navigatorView.updateComplete;

      sinon.assert.calledOnceWithExactly(renameStub, 'z.js' as Platform.DevToolsPath.RawPathString);

      const dumped = dumpTree(navigatorView, {includeStatus: true});
      const srcNode = findDumpedNode(dumped, 'src');
      assert.exists(srcNode?.children);
      assert.deepEqual(srcNode.children.map(c => ({title: c.title, selected: Boolean(c.selected)})), [
        {title: 'a.js', selected: false},
        {title: 'c.js', selected: false},
        {title: 'z.js', selected: true},
      ]);
      assert.isTrue(navigatorView.isNodeSelected(nodeB));

      project.removeProject();
    });

    it('cancels renaming via <devtools-prompt> on cancel', async () => {
      const {project, uiSourceCode, navigatorView, node} = await setupSourceNode();
      assert.exists(node);

      const renameStub = sinon.stub(uiSourceCode, 'rename');
      const callbackSpy = sinon.spy();
      node.rename(callbackSpy);

      assert.isTrue(node.isEditing);
      assert.isTrue(navigatorView.isRenaming());
      assert.isFalse(navigatorView.shouldRenameOnMouseDown(node));
      const prompt = getPrompt(node);
      assert.exists(prompt);

      prompt.dispatchEvent(new UI.TextPrompt.TextPromptElement.CancelEvent());
      await navigatorView.updateComplete;

      sinon.assert.notCalled(renameStub);
      sinon.assert.calledOnceWithExactly(callbackSpy, false);
      assert.isFalse(node.isEditing);
      assert.isFalse(navigatorView.isRenaming());
      assert.isFalse(getPrompt(node)?.hasAttribute('editing'));
      assert.strictEqual(node.title, 'script.js');
      const devtoolsTree = navigatorView.contentElement.querySelector('devtools-tree');
      assert.isTrue(navigatorView.contentElement.hasFocus() || Boolean(devtoolsTree?.contains(document.activeElement)));
      project.removeProject();
    });

    it('preserves editing state and typed text when updateTitle is called while editing', async () => {
      const {project, navigatorView, node} = await setupSourceNode();
      assert.exists(node);

      node.rename();
      await navigatorView.updateComplete;

      assert.isTrue(node.isEditing);
      assert.isTrue(navigatorView.isRenaming());
      const prompt = getPrompt(node);
      assert.exists(prompt);
      assert.isTrue(prompt.hasAttribute('editing'));

      // Simulate typing text into the active prompt proxy.
      const proxy = prompt.shadowRoot?.querySelector<HTMLElement>('span.text-prompt');
      if (proxy) {
        proxy.textContent = 'typed-name.js';
        proxy.dispatchEvent(new InputEvent('input', {bubbles: true}));
      }

      // Calling updateTitle while editing should not cancel edit or revert prompt.
      node.updateTitle();
      await navigatorView.updateComplete;

      assert.isTrue(node.isEditing);
      assert.isTrue(navigatorView.isRenaming());
      assert.isTrue(prompt.hasAttribute('editing'));
      if (proxy) {
        assert.strictEqual(proxy.textContent, 'typed-name.js');
      }

      node.cancelRename();
      await navigatorView.updateComplete;
      project.removeProject();
    });

    it('renames dirty file without leading asterisk and restores asterisk on cancel', async () => {
      const {project, uiSourceCode, navigatorView, node} = await setupSourceNode();
      assert.exists(node);

      uiSourceCode.setWorkingCopy('modified content');
      assert.isTrue(uiSourceCode.isDirty());
      assert.strictEqual(node.title, '*script.js');

      const callbackSpy = sinon.spy();
      node.rename(callbackSpy);

      assert.isTrue(node.isEditing);
      assert.isTrue(navigatorView.isRenaming());
      const prompt = getPrompt(node);
      assert.exists(prompt);
      assert.strictEqual(prompt.getAttribute('value'), 'script.js');

      prompt.dispatchEvent(new UI.TextPrompt.TextPromptElement.CancelEvent());
      await navigatorView.updateComplete;

      sinon.assert.calledOnceWithExactly(callbackSpy, false);
      assert.isFalse(node.isEditing);
      assert.isFalse(navigatorView.isRenaming());
      assert.isFalse(getPrompt(node)?.hasAttribute('editing'));
      assert.strictEqual(node.title, '*script.js');
      project.removeProject();
    });

    it('does not steal focus or reveal when renaming', async () => {
      const {project, navigatorView, node} = await setupSourceNode();
      assert.exists(node);
      const mainFrame = await getMainFrame(target);
      const otherUrl = urlString`http://example.com/other.js`;
      const {uiSourceCode: otherUiSourceCode} = addResourceAndUISourceCode(otherUrl, mainFrame, '', 'text/javascript');

      navigatorView.selectNode(node);
      node.rename();
      await navigatorView.updateComplete;
      assert.isTrue(navigatorView.isRenaming());

      const revealed = navigatorView.revealUISourceCode(otherUiSourceCode, true);
      assert.isNull(revealed);
      assert.isTrue(navigatorView.isNodeSelected(node));

      getPrompt(node)?.dispatchEvent(new UI.TextPrompt.TextPromptElement.CancelEvent());
      await navigatorView.updateComplete;
      assert.isFalse(navigatorView.isRenaming());

      const revealedAfter = navigatorView.revealUISourceCode(otherUiSourceCode, true);
      assert.isNotNull(revealedAfter);
      assert.isTrue(navigatorView.isNodeSelected(revealedAfter));

      project.removeProject();
    });

    it('retries rename when UISourceCode.rename fails', async () => {
      const {project, uiSourceCode, node, navigatorView} = await setupSourceNode();
      assert.exists(node);

      const renameStub = sinon.stub(uiSourceCode, 'rename');
      const firstRenamePromise = Promise.resolve(false);
      renameStub.onFirstCall().returns(firstRenamePromise);
      renameStub.onSecondCall().resolves(true);

      const callbackSpy = sinon.spy();
      const renameDone = new Promise<boolean>(resolve => node.rename(committed => {
        callbackSpy(committed);
        resolve(committed);
      }));

      let prompt = getPrompt(node);
      assert.exists(prompt);
      prompt.dispatchEvent(new UI.TextPrompt.TextPromptElement.CommitEvent('invalid.js'));
      await firstRenamePromise;
      await Promise.resolve();
      await navigatorView.updateComplete;

      sinon.assert.notCalled(callbackSpy);
      prompt = getPrompt(node);
      assert.exists(prompt);
      assert.isTrue(node.isEditing);

      prompt.dispatchEvent(new UI.TextPrompt.TextPromptElement.CommitEvent('valid.js'));
      await renameDone;
      await navigatorView.updateComplete;

      sinon.assert.calledOnceWithExactly(callbackSpy, true);
      assert.isFalse(node.isEditing);
      project.removeProject();
    });

    it('removes newly created file when rename is canceled', async () => {
      const {project, navigatorView} = await setupSourceNode();
      const removeSpy = sinon.spy();
      const newUrl = urlString`http://example.com/new-script.js`;
      const createdUISourceCode = project.createUISourceCode(newUrl, Common.ResourceType.resourceTypes.Script);
      project.addUISourceCode(createdUISourceCode);
      sinon.stub(createdUISourceCode, 'remove').callsFake(() => {
        removeSpy();
        project.removeUISourceCode(newUrl);
      });

      sinon.stub(project, 'createFile').resolves(createdUISourceCode);
      const renameSpy = sinon.spy(navigatorView, 'rename');

      await navigatorView.create(project, 'new-script.js' as Platform.DevToolsPath.EncodedPathString);
      await navigatorView.updateComplete;

      sinon.assert.calledOnce(renameSpy);
      const [node, creatingNew] = renameSpy.firstCall.args;
      assert.isTrue(creatingNew);
      assert.isTrue(node.isEditing);

      const prompt = getPrompt(node);
      assert.exists(prompt);

      prompt.dispatchEvent(new UI.TextPrompt.TextPromptElement.CancelEvent());
      await navigatorView.updateComplete;

      sinon.assert.calledOnce(removeSpy);
      assert.isFalse(node.isEditing);
      project.removeProject();
    });

    it('removes newly created file when rename is re-triggered while editing and then canceled', async () => {
      const addShortcutListenerSpy = sinon.spy(UI.ShortcutRegistry.ShortcutRegistry.instance(), 'addShortcutListener');
      const {project, navigatorView} = await setupSourceNode();
      const removeSpy = sinon.spy();
      const newUrl = urlString`http://example.com/new-script.js`;
      const createdUISourceCode = project.createUISourceCode(newUrl, Common.ResourceType.resourceTypes.Script);
      project.addUISourceCode(createdUISourceCode);
      sinon.stub(createdUISourceCode, 'remove').callsFake(() => {
        removeSpy();
        project.removeUISourceCode(newUrl);
      });

      sinon.stub(project, 'createFile').resolves(createdUISourceCode);
      const renameSpy = sinon.spy(navigatorView, 'rename');

      await navigatorView.create(project, 'new-script.js' as Platform.DevToolsPath.EncodedPathString);
      await navigatorView.updateComplete;

      const [node] = renameSpy.firstCall.args;
      assert.isTrue(node.isEditing);

      // Re-triggering rename via shortcut or direct call while editing must be ignored.
      const shortcutHandlers = addShortcutListenerSpy.firstCall.args[1];
      assert.isFalse(await shortcutHandlers['sources.rename']());
      navigatorView.rename(node, false);

      const prompt = getPrompt(node);
      assert.exists(prompt);

      prompt.dispatchEvent(new UI.TextPrompt.TextPromptElement.CancelEvent());
      await navigatorView.updateComplete;

      sinon.assert.calledOnce(removeSpy);
      assert.isFalse(node.isEditing);
      project.removeProject();
    });

    it('cancels rename and clears renaming state when UISourceCode is removed during rename', async () => {
      const {project, uiSourceCode, navigatorView, node} = await setupSourceNode({mount: false});
      assert.exists(node);

      const callbackSpy = sinon.spy();
      node.rename(callbackSpy);
      assert.isTrue(navigatorView.isRenaming());

      const mainFrame = await getMainFrame(target);
      const otherUrl = urlString`http://example.com/other.js`;
      const {uiSourceCode: otherUISourceCode} =
          addResourceAndUISourceCode(otherUrl, mainFrame, '', 'text/javascript', project);
      await navigatorView.updateComplete;

      project.removeUISourceCode(uiSourceCode.url());
      await navigatorView.updateComplete;

      assert.isFalse(navigatorView.isRenaming());
      sinon.assert.calledOnceWithExactly(callbackSpy, false);

      const revealedNode = navigatorView.revealUISourceCode(otherUISourceCode);
      assert.isNotNull(revealedNode);

      project.removeProject();
    });

    it('clears renaming state when NavigatorView is reset during rename', async () => {
      const {project, navigatorView, node} = await setupSourceNode();
      assert.exists(node);

      const callbackSpy = sinon.spy();
      node.rename(callbackSpy);
      assert.isTrue(navigatorView.isRenaming());

      navigatorView.reset();

      assert.isFalse(navigatorView.isRenaming());
      sinon.assert.calledOnceWithExactly(callbackSpy, false);

      project.removeProject();
    });

    it('preserves editing state, renaming state, and typed text when updateTitle is called during rename', async () => {
      const {project, navigatorView, node} = await setupSourceNode();
      assert.exists(node);

      node.rename();
      assert.isTrue(node.isEditing);
      assert.isTrue(navigatorView.isRenaming());
      await navigatorView.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;

      const prompt = getPrompt(node);
      assert.exists(prompt);
      document.execCommand('insertText', false, 'typed-name.js');
      assert.strictEqual(prompt.deepInnerText(), 'typed-name.js');

      node.updateTitle();
      await navigatorView.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;

      assert.isTrue(node.isEditing);
      assert.isTrue(navigatorView.isRenaming());
      assert.strictEqual(getPrompt(node), prompt);
      assert.strictEqual(prompt.deepInnerText(), 'typed-name.js');

      prompt.dispatchEvent(new UI.TextPrompt.TextPromptElement.CancelEvent());
      await navigatorView.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isFalse(node.isEditing);
      assert.isFalse(navigatorView.isRenaming());
      project.removeProject();
    });
  });

  describe('NavigatorSourceTitleWidget', () => {
    it('propagates title, editing, onCommit, and onCancel to view input', async () => {
      const view = createViewFunctionStub(Sources.NavigatorView.NavigatorSourceTitleWidget);
      const widget = new Sources.NavigatorView.NavigatorSourceTitleWidget(undefined, view);
      const initialInputPromise = view.nextInput;
      renderElementIntoDOM(widget);
      await initialInputPromise;

      const commitSpy = sinon.spy();
      const cancelSpy = sinon.spy();
      widget.onCommit = commitSpy;
      widget.onCancel = cancelSpy;

      const nextInputPromise = view.nextInput;
      widget.title = 'test.js';
      widget.editing = true;
      const viewInput = await nextInputPromise;

      assert.exists(viewInput);
      assert.strictEqual(viewInput.title, 'test.js');
      assert.isTrue(viewInput.editing);

      viewInput.onCommit('committed.js');
      sinon.assert.calledOnceWithExactly(commitSpy, 'committed.js');

      viewInput.onCancel();
      sinon.assert.calledOnce(cancelSpy);
    });

    it('stops mousedown, click, and dblclick propagation only while editing', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      Sources.NavigatorView.DEFAULT_NAVIGATOR_SOURCE_TITLE_VIEW(
          {title: 'script.js', editing: false, onCommit: () => {}, onCancel: () => {}}, undefined, container);

      const prompt = container.querySelector('devtools-prompt');
      assert.exists(prompt);

      const mousedownSpy = sinon.spy();
      const clickSpy = sinon.spy();
      const dblclickSpy = sinon.spy();
      container.addEventListener('mousedown', mousedownSpy);
      container.addEventListener('click', clickSpy);
      container.addEventListener('dblclick', dblclickSpy);

      prompt.dispatchEvent(new MouseEvent('mousedown', {bubbles: true}));
      prompt.dispatchEvent(new MouseEvent('click', {bubbles: true}));
      prompt.dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));

      sinon.assert.calledOnce(mousedownSpy);
      sinon.assert.calledOnce(clickSpy);
      sinon.assert.calledOnce(dblclickSpy);

      Sources.NavigatorView.DEFAULT_NAVIGATOR_SOURCE_TITLE_VIEW(
          {title: 'script.js', editing: true, onCommit: () => {}, onCancel: () => {}}, undefined, container);

      prompt.dispatchEvent(new MouseEvent('mousedown', {bubbles: true}));
      prompt.dispatchEvent(new MouseEvent('click', {bubbles: true}));
      prompt.dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));

      // No new events received by container because propagation stopped
      sinon.assert.calledOnce(mousedownSpy);
      sinon.assert.calledOnce(clickSpy);
      sinon.assert.calledOnce(dblclickSpy);
    });
  });

  describe('context menus', () => {
    it('shows context menu on file row', async () => {
      const showStub = sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/script.js`;
      const {uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      navigatorView.revealUISourceCode(uiSourceCode);

      openContextMenuOnRow(navigatorView, 'script.js');
      sinon.assert.calledOnce(showStub);
    });

    it('sets jslog-context to content type name on file row', async () => {
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/script.js`;
      const {uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      navigatorView.revealUISourceCode(uiSourceCode);
      await navigatorView.updateComplete;

      const treeElement = getTreeElement(navigatorView, 'script.js');
      assert.include(treeElement.listItemElement.getAttribute('jslog'), 'script');
    });

    it('shows context menu on folder row', async () => {
      const showStub = sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/src/script.js`;
      addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      openContextMenuOnRow(navigatorView, 'src');
      sinon.assert.calledOnce(showStub);
    });

    it('highlights frame on hover and hides highlight on mouseleave', async () => {
      const overlayModel = target.model(SDK.OverlayModel.OverlayModel);
      assert.exists(overlayModel);
      const highlightFrameSpy = sinon.spy(overlayModel, 'highlightFrame');
      const hideHighlightSpy = sinon.spy(SDK.OverlayModel.OverlayModel, 'hideDOMNodeHighlight');

      const childFrame = await addChildFrame(target);
      const url = urlString`http://example.com/subframe/index.html`;
      addResourceAndUISourceCode(url, childFrame, '', 'text/html');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      hoverRow(navigatorView, childFrame.displayName(), true);
      sinon.assert.calledOnceWithExactly(highlightFrameSpy, childFrame.id);

      hoverRow(navigatorView, childFrame.displayName(), false);
      sinon.assert.calledOnce(hideHighlightSpy);
    });
  });

  describe('selection and expansion tracking', () => {
    it('marks folder as expanded and lazily populates children on expandNode', async () => {
      const mainFrame = await getMainFrame(target);
      const url1 = urlString`http://example.com/src/a.js`;
      const url2 = urlString`http://example.com/src/b.js`;
      const {project} = addResourceAndUISourceCode(url1, mainFrame, '', 'text/javascript');
      addResourceAndUISourceCode(url2, mainFrame, '', 'text/javascript', project);

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const folderTreeElement = getTreeElement(navigatorView, 'src');
      const folderNode = findTreeNode(navigatorView.rootNode, node => node.title === 'src');
      assert.exists(folderNode);
      assert.isFalse(navigatorView.isNodeExpanded(folderNode));
      assert.isFalse(folderNode.isPopulated());
      assert.lengthOf(folderTreeElement.children(), 0);

      navigatorView.expandNode(folderNode);
      await navigatorView.updateComplete;

      assert.isTrue(navigatorView.isNodeExpanded(folderNode));
      assert.isTrue(folderNode.isPopulated());
      const updatedFolderTreeElement = getTreeElement(navigatorView, 'src');
      assert.lengthOf(updatedFolderTreeElement.children(), 2);
      assert.strictEqual(getTreeElementTitle(updatedFolderTreeElement.children()[0]), 'a.js');
      assert.strictEqual(getTreeElementTitle(updatedFolderTreeElement.children()[1]), 'b.js');

      project.removeProject();
    });

    it('marks folder as not expanded on collapseNode', async () => {
      const mainFrame = await getMainFrame(target);
      const url1 = urlString`http://example.com/src/a.js`;
      const url2 = urlString`http://example.com/src/b.js`;
      const {project} = addResourceAndUISourceCode(url1, mainFrame, '', 'text/javascript');
      addResourceAndUISourceCode(url2, mainFrame, '', 'text/javascript', project);

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const folderNode = findTreeNode(navigatorView.rootNode, node => node.title === 'src');
      assert.exists(folderNode);
      navigatorView.expandNode(folderNode);
      await navigatorView.updateComplete;
      assert.isTrue(navigatorView.isNodeExpanded(folderNode));
      assert.isTrue(getTreeElement(navigatorView, 'src').expanded);

      navigatorView.collapseNode(folderNode);
      await navigatorView.updateComplete;

      assert.isFalse(navigatorView.isNodeExpanded(folderNode));
      assert.isFalse(getTreeElement(navigatorView, 'src').expanded);

      project.removeProject();
    });

    it('updates tracked selection on selectNode', async () => {
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/script.js`;
      const {project, uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const node = navigatorView.revealUISourceCode(uiSourceCode);
      assert.exists(node);

      navigatorView.selectNode(node);

      assert.isTrue(navigatorView.isNodeSelected(node));
      sinon.stub(uiSourceCode, 'canRename').returns(true);
      sinon.stub(navigatorView.contentElement, 'hasFocus').returns(true);
      assert.isTrue(navigatorView.shouldRenameOnMouseDown(node));

      project.removeProject();
    });

    it('selects file node when opening context menu on file row', async () => {
      sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/script.js`;
      const {project, uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const node = navigatorView.revealUISourceCode(uiSourceCode);
      assert.exists(node);
      assert.isFalse(navigatorView.isNodeSelected(node));

      openContextMenuOnRow(navigatorView, 'script.js');

      assert.isTrue(navigatorView.isNodeSelected(node));

      project.removeProject();
    });

    it('selects folder node when opening context menu on folder row', async () => {
      sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/src/script.js`;
      const {project} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const folderNode = findTreeNode(navigatorView.rootNode, node => node.title === 'src');
      assert.exists(folderNode);
      assert.isFalse(navigatorView.isNodeSelected(folderNode));

      openContextMenuOnRow(navigatorView, 'src');

      assert.isTrue(navigatorView.isNodeSelected(folderNode));

      project.removeProject();
    });

    it('preserves expansion of unmerged parent folder when a sibling folder is added', async () => {
      const mainFrame = await getMainFrame(target);
      const url1 = urlString`http://example.com/src/components/button.js`;
      const {project, uiSourceCode: uiSourceCode1} = addResourceAndUISourceCode(url1, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;
      navigatorView.revealUISourceCode(uiSourceCode1);

      const mergedNode = findTreeNode(navigatorView.rootNode, node => node.mergedTitle() === 'src/components');
      assert.exists(mergedNode);
      navigatorView.expandNode(mergedNode);
      assert.isTrue(navigatorView.isNodeExpanded(mergedNode));

      // Add a sibling folder under "src/utils/math.js".
      const url2 = urlString`http://example.com/src/utils/math.js`;
      addResourceAndUISourceCode(url2, mainFrame, '', 'text/javascript', project);
      await navigatorView.updateComplete;

      // "src" should now be its own unmerged row and remain expanded.
      const srcTreeElement = getTreeElement(navigatorView, 'src');
      const srcNode = findTreeNode(navigatorView.rootNode, node => node.title === 'src');
      assert.exists(srcNode);
      assert.isTrue(navigatorView.isNodeExpanded(srcNode));
      assert.isTrue(srcTreeElement.expanded);

      project.removeProject();
    });

    it('updates selection to parent folder when unpopulated folder chain unmerges', async () => {
      const mainFrame = await getMainFrame(target);
      const url1 = urlString`http://example.com/src/components/button.js`;
      const {project} = addResourceAndUISourceCode(url1, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const mergedNode = findTreeNode(navigatorView.rootNode, node => node.mergedTitle() === 'src/components');
      assert.exists(mergedNode);
      navigatorView.selectNode(mergedNode);
      assert.isTrue(navigatorView.isNodeSelected(mergedNode));

      // Add a sibling folder under "src/utils/math.js".
      const url2 = urlString`http://example.com/src/utils/math.js`;
      addResourceAndUISourceCode(url2, mainFrame, '', 'text/javascript', project);
      await navigatorView.updateComplete;

      // The unmerged "src" folder now takes over the tree element and receives the selection.
      const srcTreeElement = getTreeElement(navigatorView, 'src');
      const srcNode = findTreeNode(navigatorView.rootNode, node => node.title === 'src');
      assert.exists(srcNode);
      assert.isTrue(srcTreeElement.selected);
      assert.isTrue(navigatorView.isNodeSelected(srcNode));

      project.removeProject();
    });
  });

  describe('dirty and ignore-list state', () => {
    it('prepends asterisk to title when UISourceCode is dirty and restores on reset', async () => {
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/script.js`;
      const {uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, 'console.log(1);', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      navigatorView.revealUISourceCode(uiSourceCode);
      let scriptNode = findDumpedNode(dumpTree(navigatorView), 'script.js');
      assert.exists(scriptNode);

      uiSourceCode.setWorkingCopy('console.log(2);');
      scriptNode = findDumpedNode(dumpTree(navigatorView), '*script.js');
      assert.exists(scriptNode);

      uiSourceCode.resetWorkingCopy();
      scriptNode = findDumpedNode(dumpTree(navigatorView), 'script.js');
      assert.exists(scriptNode);
    });

    it('applies is-ignore-listed class when script is ignore-listed', async () => {
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/script.js`;
      const {uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, 'console.log(1);', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      navigatorView.revealUISourceCode(uiSourceCode);
      let dumped = dumpTree(navigatorView, {includeClasses: true});
      let scriptNode = findDumpedNode(dumped, 'script.js');
      assert.exists(scriptNode);
      assert.isFalse(scriptNode.classes?.includes('is-ignore-listed') ?? false);

      const ignoreListManager = Workspace.IgnoreListManager.IgnoreListManager.instance();
      ignoreListManager.enableIgnoreListing = true;

      let patternChangePromise = new Promise<void>(resolve => {
        const listener = () => {
          ignoreListManager.removeChangeListener(listener);
          resolve();
        };
        ignoreListManager.addChangeListener(listener);
      });
      ignoreListManager.ignoreListURL(url);
      await patternChangePromise;

      dumped = dumpTree(navigatorView, {includeClasses: true});
      scriptNode = findDumpedNode(dumped, 'script.js');
      assert.exists(scriptNode);
      assert.isTrue(scriptNode.classes?.includes('is-ignore-listed'));

      patternChangePromise = new Promise<void>(resolve => {
        const listener = () => {
          ignoreListManager.removeChangeListener(listener);
          resolve();
        };
        ignoreListManager.addChangeListener(listener);
      });
      ignoreListManager.unIgnoreListURL(url);
      await patternChangePromise;

      dumped = dumpTree(navigatorView, {includeClasses: true});
      scriptNode = findDumpedNode(dumped, 'script.js');
      assert.exists(scriptNode);
      assert.isFalse(scriptNode.classes?.includes('is-ignore-listed') ?? false);
    });
  });

  describe('screenshots', () => {
    function addFile(url: Platform.DevToolsPath.UrlString, frame: SDK.ResourceTreeModel.ResourceTreeFrame,
                     content: string, mimeType: string,
                     project: Bindings.ContentProviderBasedProject.ContentProviderBasedProject,
                     overrideResourceType?: Common.ResourceType.ResourceType) {
      if (mimeType === 'text/html') {
        createResource(frame, url, mimeType, content);
      }
      const resourceType = overrideResourceType ?? Common.ResourceType.ResourceType.fromMimeType(mimeType);
      let uiSourceCode = workspace.uiSourceCodeForURL(url) as Workspace.UISourceCode.UISourceCode;
      if (!uiSourceCode) {
        uiSourceCode = project.createUISourceCode(url, resourceType);
      }
      Bindings.NetworkProject.NetworkProject.setInitialFrameAttribution(uiSourceCode, frame.id);
      const contentProvider =
          TextUtils.StaticContentProvider.StaticContentProvider.fromString(url, resourceType, content);
      const metadata = new Workspace.UISourceCode.UISourceCodeMetadata(null, null);
      project.addUISourceCodeWithProvider(uiSourceCode, contentProvider, metadata, mimeType);
      return uiSourceCode;
    }

    afterEach(() => {
      Common.Settings.Settings.instance()
          .resolve(SettingsUI.SourcesSettings.navigatorGroupByAuthoredSettingDescriptor)
          .set(false);
      Workspace.IgnoreListManager.IgnoreListManager.instance().enableIgnoreListing = false;
    });

    async function flushTreeUpdates(navigatorView: Sources.NavigatorView.NavigatorView): Promise<void> {
      (navigatorView.contentElement.querySelector('devtools-tree') as UI.TreeOutline.TreeViewElement | null)
          ?.flushPendingUpdatesForTesting();
      await raf();
    }

    it('renders network tree with merged folders and files', async () => {
      const mainFrame = await getMainFrame(target);
      const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
          workspace, 'PROJECT_ID', Workspace.Workspace.projectTypes.Network, 'Test project', false);
      Bindings.NetworkProject.NetworkProject.setTargetForProject(project, target);

      const buttonUiSourceCode = addFile(urlString`http://example.com/src/components/widgets/button.js`, mainFrame, '',
                                         'text/javascript', project);
      addFile(urlString`http://example.com/index.html`, mainFrame, '', 'text/html', project);
      addFile(urlString`http://example.com/styles.css`, mainFrame, '', 'text/css', project);

      const navigatorView = createNavigatorView(undefined, {mount: false});
      renderElementIntoDOM(navigatorView, {includeCommonStyles: true, width: 300, height: 300});
      await navigatorView.updateComplete;

      navigatorView.revealUISourceCode(buttonUiSourceCode, /* select= */ true);
      await navigatorView.updateComplete;
      await flushTreeUpdates(navigatorView);

      await assertScreenshot('sources/navigator-view-network.png');
    });

    it('renders ignore-listed and dirty files', async () => {
      const mainFrame = await getMainFrame(target);
      const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
          workspace, 'PROJECT_ID', Workspace.Workspace.projectTypes.Network, 'Test project', false);
      Bindings.NetworkProject.NetworkProject.setTargetForProject(project, target);

      const dirtyUrl = urlString`http://example.com/dirty.js`;
      const dirtyUiSourceCode = addFile(dirtyUrl, mainFrame, 'console.log(1);', 'text/javascript', project);

      const ignoredUrl = urlString`http://example.com/ignored.js`;
      const ignoredUiSourceCode = addFile(ignoredUrl, mainFrame, 'console.log(2);', 'text/javascript', project);

      const ignoreListManager = Workspace.IgnoreListManager.IgnoreListManager.instance();
      ignoreListManager.enableIgnoreListing = true;
      const patternChangePromise = new Promise<void>(resolve => {
        const listener = () => {
          ignoreListManager.removeChangeListener(listener);
          resolve();
        };
        ignoreListManager.addChangeListener(listener);
      });
      ignoreListManager.ignoreListURL(ignoredUrl);
      await patternChangePromise;

      dirtyUiSourceCode.setWorkingCopy('console.log(11);');

      const navigatorView = createNavigatorView(undefined, {mount: false});
      renderElementIntoDOM(navigatorView, {includeCommonStyles: true, width: 300, height: 300});
      await navigatorView.updateComplete;

      navigatorView.revealUISourceCode(dirtyUiSourceCode);
      navigatorView.revealUISourceCode(ignoredUiSourceCode);
      await navigatorView.updateComplete;
      await flushTreeUpdates(navigatorView);

      await assertScreenshot('sources/navigator-view-ignore-listed-and-dirty.png');
    });

    it('renders authored and deployed grouping', async () => {
      Common.Settings.Settings.instance()
          .resolve(SettingsUI.SourcesSettings.navigatorGroupByAuthoredSettingDescriptor)
          .set(true);

      const mainFrame = await getMainFrame(target);
      const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
          workspace, 'PROJECT_ID', Workspace.Workspace.projectTypes.Network, 'Test project', false);
      Bindings.NetworkProject.NetworkProject.setTargetForProject(project, target);

      const deployedUrl = urlString`http://example.com/bundle.js`;
      const authoredUrl = urlString`http://example.com/src/app.ts`;

      const deployedUiSourceCode = addFile(deployedUrl, mainFrame, '', 'text/javascript', project);

      const authoredContentProvider = TextUtils.StaticContentProvider.StaticContentProvider.fromString(
          authoredUrl, Common.ResourceType.resourceTypes.SourceMapScript, '');
      const authoredUiSourceCode =
          project.createUISourceCode(authoredUrl, Common.ResourceType.resourceTypes.SourceMapScript);
      project.addUISourceCodeWithProvider(authoredUiSourceCode, authoredContentProvider,
                                          new Workspace.UISourceCode.UISourceCodeMetadata(null, null),
                                          'text/typescript');

      const navigatorView = createNavigatorView(undefined, {mount: false});
      navigatorView.enableAuthoredGrouping = true;
      renderElementIntoDOM(navigatorView, {includeCommonStyles: true, width: 300, height: 300});
      await navigatorView.updateComplete;

      navigatorView.revealUISourceCode(authoredUiSourceCode);
      navigatorView.revealUISourceCode(deployedUiSourceCode);
      await navigatorView.updateComplete;
      await flushTreeUpdates(navigatorView);

      await assertScreenshot('sources/navigator-view-authored-deployed.png');
    });
  });

  describe('presenter state computation', () => {
    it('updates NavigatorUISourceCodeTreeNode title, tooltip, and ignore-listed state without creating a TreeElement',
       async () => {
         const mainFrame = await getMainFrame(target);
         const url = urlString`http://example.com/script.js`;
         const {project, uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

         const navigatorView = createNavigatorView();
         const node = new Sources.NavigatorView.NavigatorUISourceCodeTreeNode(navigatorView, uiSourceCode, null);
         assert.strictEqual(node.title, 'script.js');
         assert.strictEqual(node.tooltip, 'http://example.com/script.js');

         uiSourceCode.setWorkingCopy('modified');
         node.updateTitle();
         assert.strictEqual(node.title, '*script.js');

         Workspace.IgnoreListManager.IgnoreListManager.instance().ignoreListUISourceCode(uiSourceCode);
         node.updateTitle();
         assert.isTrue(node.recursiveProperties.exclusivelyIgnored);
         assert.strictEqual(node.tooltip, 'http://example.com/script.js (ignore listed)');

         project.removeProject();
       });

    it('computes NavigatorTreeNode.computedTooltip() for nested and ignore-listed folders without creating a TreeElement',
       async () => {
         const navigatorView = createNavigatorView();
         const srcFolder = new Sources.NavigatorView.NavigatorFolderTreeNode(
             navigatorView, null, 'src', Sources.NavigatorView.Types.NetworkFolder,
             'src' as Platform.DevToolsPath.EncodedPathString, 'src', urlString``);
         const componentsFolder = new Sources.NavigatorView.NavigatorFolderTreeNode(
             navigatorView, null, 'components', Sources.NavigatorView.Types.NetworkFolder,
             'src/components' as Platform.DevToolsPath.EncodedPathString, 'components', urlString``);
         srcFolder.appendChild(componentsFolder);
         componentsFolder.recursiveProperties.exclusivelyIgnored = true;

         assert.strictEqual(componentsFolder.computedTooltip(), 'src/components (ignore listed)');
       });

    it('updates NavigatorFolderTreeNode hasMappedFiles presenter state in updateTitle()', async () => {
      const {project} = createFileSystemUISourceCode({
        url: urlString`file:///path/to/project/src/script.js`,
        mimeType: 'text/javascript',
        fileSystemPath: 'file:///path/to/project',
      });
      const navigatorView = createNavigatorView();
      const folderNode = new Sources.NavigatorView.NavigatorFolderTreeNode(
          navigatorView, project, 'src', Sources.NavigatorView.Types.FileSystemFolder,
          'src' as Platform.DevToolsPath.EncodedPathString, 'src', urlString``);

      const filePathHasBindingsStub =
          sinon.stub(Persistence.Persistence.PersistenceImpl.instance(), 'filePathHasBindings');
      filePathHasBindingsStub.returns(true);
      folderNode.updateTitle();
      assert.isTrue(folderNode.hasMappedFiles);

      filePathHasBindingsStub.returns(false);
      folderNode.updateTitle();
      assert.isFalse(folderNode.hasMappedFiles);

      workspace.removeProject(project);
    });

    it('resets exclusivelyIgnored and is-ignore-listed class on non-script UISourceCode when ignore-listing is disabled',
       async () => {
         const mainFrame = await getMainFrame(target);
         const url = urlString`http://example.com/multi-files.html`;
         const {project, uiSourceCode} = addResourceAndUISourceCode(
             url, mainFrame, '<html></html>', 'text/html', undefined, Common.ResourceType.resourceTypes.Document);

         const ignoreListManager = Workspace.IgnoreListManager.IgnoreListManager.instance();
         ignoreListManager.enableIgnoreListing = true;

         const patternChangePromise = new Promise<void>(resolve => {
           const listener = () => {
             ignoreListManager.removeChangeListener(listener);
             resolve();
           };
           ignoreListManager.addChangeListener(listener);
         });
         ignoreListManager.ignoreListURL(url);
         await patternChangePromise;

         const navigatorView = createNavigatorView();
         await navigatorView.updateComplete;
         const node = navigatorView.revealUISourceCode(uiSourceCode);
         assert.exists(node);
         const treeElement = getTreeElement(navigatorView, 'multi-files.html');
         assert.isTrue(node.recursiveProperties.exclusivelyIgnored);
         assert.isTrue(treeElement.listItemElement.classList.contains('is-ignore-listed'));

         try {
           ignoreListManager.enableIgnoreListing = false;
           node.updateTitle();
           const updatedTreeElement = getTreeElement(navigatorView, 'multi-files.html');

           assert.isNull(node.recursiveProperties.exclusivelyIgnored);
           assert.isFalse(updatedTreeElement.listItemElement.classList.contains('is-ignore-listed'));
         } finally {
           ignoreListManager.enableIgnoreListing = true;
           ignoreListManager.unIgnoreListURL(url);
           project.removeProject();
         }
       });

    it('auto-expands NavigatorGroupTreeNode on attach even if updateTitle was called before treeNode was created',
       async () => {
         const {project} = createFileSystemUISourceCode({
           url: urlString`file:///path/to/project/src/script.js`,
           mimeType: 'text/javascript',
           fileSystemPath: 'file:///path/to/project',
         });
         const navigatorView = createNavigatorView();
         await navigatorView.updateComplete;
         navigatorView.reset(true);
         const groupNode = new Sources.NavigatorView.NavigatorGroupTreeNode(
             navigatorView, project, 'file:///path/to/project', Sources.NavigatorView.Types.FileSystem, 'Project',
             urlString``);

         const filePathHasBindingsStub =
             sinon.stub(Persistence.Persistence.PersistenceImpl.instance(), 'filePathHasBindings');
         filePathHasBindingsStub.returns(true);

         // Call updateTitle before treeNode() / attach.
         groupNode.updateTitle();
         assert.isTrue(groupNode.hasMappedFiles);

         navigatorView.rootNode.appendChild(groupNode);
         navigatorView.performUpdate();
         const treeElement = getTreeElement(navigatorView, 'Project');
         assert.exists(treeElement);

         assert.isTrue(treeElement.listItemElement.classList.contains('has-mapped-files'));
         assert.isTrue(treeElement.expanded);
         assert.isTrue(navigatorView.isNodeExpanded(groupNode));

         workspace.removeProject(project);
       });
  });

  describe('NavigatorTreeNode helpers and child sorting', () => {
    it('computes mergedTitle, mergedLeafNode, effectiveChildren, and tooltip on merged folder chains', async () => {
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/src/components/widgets/button.js`;
      const {project, uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const widgetsFolder = findTreeNode(navigatorView.rootNode, node => node.title === 'widgets') as
          Sources.NavigatorView.NavigatorFolderTreeNode;
      assert.exists(widgetsFolder);
      const componentsFolder = widgetsFolder.parent as Sources.NavigatorView.NavigatorFolderTreeNode;
      assert.exists(componentsFolder);
      const srcFolder = componentsFolder.parent as Sources.NavigatorView.NavigatorFolderTreeNode;
      assert.exists(srcFolder);

      // Before populate() / revealUISourceCode(), unexpanded folders must have empty effectiveChildren.
      assert.isFalse(srcFolder.isPopulated());
      assert.isFalse(widgetsFolder.isPopulated());
      assert.deepEqual(srcFolder.effectiveChildren(), []);
      assert.deepEqual(widgetsFolder.effectiveChildren(), []);

      const fileNode = navigatorView.revealUISourceCode(uiSourceCode);
      assert.exists(fileNode);

      // In the merged folder chain src -> components -> widgets:
      assert.isTrue(widgetsFolder.isPopulated());
      assert.strictEqual(srcFolder.mergedTitle(), 'src/components/widgets');
      assert.strictEqual(srcFolder.mergedLeafNode(), widgetsFolder);
      assert.deepEqual(srcFolder.effectiveChildren(), [fileNode]);
      assert.strictEqual(srcFolder.computedTooltip(), 'src/components/widgets');
      assert.strictEqual(widgetsFolder.computedTooltip(), 'src/components/widgets');

      // Intermediate isMerged: true node returns its own tooltip rather than delegating:
      assert.isTrue(componentsFolder.isMerged);
      assert.strictEqual(componentsFolder.computedTooltip(), 'src/components');

      // On unmerged leaf folder:
      assert.strictEqual(widgetsFolder.mergedTitle(), 'widgets');
      assert.strictEqual(widgetsFolder.mergedLeafNode(), widgetsFolder);
      assert.deepEqual(widgetsFolder.effectiveChildren(), [fileNode]);

      project.removeProject();
    });

    it('keeps children sorted via compareNodes and re-sorts via resortChild on rename', async () => {
      const mainFrame = await getMainFrame(target);
      const urlB = urlString`http://example.com/b.js`;
      const urlA = urlString`http://example.com/a.js`;
      const urlC = urlString`http://example.com/c.js`;
      const {project, uiSourceCode: uiSourceCodeB} = addResourceAndUISourceCode(urlB, mainFrame, '', 'text/javascript');
      const {uiSourceCode: uiSourceCodeA} = addResourceAndUISourceCode(urlA, mainFrame, '', 'text/javascript', project);
      const {uiSourceCode: uiSourceCodeC} = addResourceAndUISourceCode(urlC, mainFrame, '', 'text/javascript', project);

      const navigatorView = new Sources.NavigatorView.NavigatorView(undefined, [networkProjectManager]);
      renderElementIntoDOM(navigatorView);
      await navigatorView.updateComplete;

      const nodeB = navigatorView.revealUISourceCode(uiSourceCodeB);
      const nodeA = navigatorView.revealUISourceCode(uiSourceCodeA);
      const nodeC = navigatorView.revealUISourceCode(uiSourceCodeC);
      assert.exists(nodeA);
      assert.exists(nodeB);
      assert.exists(nodeC);

      const parentFolder = nodeA.parent as Sources.NavigatorView.NavigatorTreeNode;
      assert.exists(parentFolder);

      // Verify initial sort order: a.js, b.js, c.js
      assert.deepEqual(
          parentFolder.children().map(c => c.title),
          ['a.js', 'b.js', 'c.js'],
      );

      // Rename b.js to z.js via commit event
      sinon.stub(uiSourceCodeB, 'rename').callsFake(async newTitle => {
        sinon.stub(uiSourceCodeB, 'displayName').returns(newTitle);
        return true;
      });

      const renameDone = new Promise<boolean>(resolve => nodeB.rename(resolve));
      const prompt = getPrompt(nodeB);
      assert.exists(prompt);
      prompt.dispatchEvent(new UI.TextPrompt.TextPromptElement.CommitEvent('z.js'));
      await renameDone;
      await UI.Widget.Widget.allUpdatesComplete;

      // Children should now be re-sorted: a.js, c.js, z.js
      assert.deepEqual(
          parentFolder.children().map(c => c.title),
          ['a.js', 'c.js', 'z.js'],
      );
      assert.isTrue(navigatorView.isNodeSelected(nodeB));

      // Calling resortChild with a detached node that is not a child of parentFolder is a no-op:
      const detachedNode =
          new Sources.NavigatorView.NavigatorTreeNode(navigatorView, 'detached', Sources.NavigatorView.Types.File);
      parentFolder.resortChild(detachedNode);
      assert.deepEqual(
          parentFolder.children().map(c => c.title),
          ['a.js', 'c.js', 'z.js'],
      );

      project.removeProject();
    });

    it('clears selection via deselectIfDescendant when an ancestor folder is removed', async () => {
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/src/script.js`;
      const {project, uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const node = navigatorView.revealUISourceCode(uiSourceCode, /* select= */ true);
      assert.exists(node);
      assert.isTrue(navigatorView.isNodeSelected(node));

      const srcFolder = node.parent as Sources.NavigatorView.NavigatorTreeNode;
      assert.exists(srcFolder);
      const domainFolder = srcFolder.parent as Sources.NavigatorView.NavigatorTreeNode;
      assert.exists(domainFolder);

      domainFolder.removeChild(srcFolder);
      assert.isFalse(navigatorView.isNodeSelected(node));
      assert.isTrue(srcFolder.isDisposed());

      project.removeProject();
    });

    it('uses merged leaf URL when building folder context menu on a merged chain', async () => {
      const getContextMenuItemsStub =
          sinon.stub(Workspace.IgnoreListManager.IgnoreListManager.instance(), 'getIgnoreListFolderContextMenuItems')
              .returns([]);
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/src/components/widgets/button.js`;
      const {project, uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const srcFolder = findTreeNode(navigatorView.rootNode, node => node.title === 'src') as
          Sources.NavigatorView.NavigatorFolderTreeNode;
      assert.exists(srcFolder);

      navigatorView.revealUISourceCode(uiSourceCode);

      const contextMenu = new UI.ContextMenu.ContextMenu(new MouseEvent('contextmenu'));
      navigatorView.handleFolderContextMenu(contextMenu, srcFolder);

      sinon.assert.calledOnce(getContextMenuItemsStub);
      assert.strictEqual(
          getContextMenuItemsStub.firstCall.args[0],
          urlString`http://example.com/src/components/widgets`,
      );

      project.removeProject();
    });
  });

  describe('lifecycle', () => {
    it('manages target observation and event subscriptions across wasShown and willHide', () => {
      const targetManager = target.targetManager();
      const observeSpy = sinon.spy(targetManager, 'observeTargets');
      const unobserveSpy = sinon.spy(targetManager, 'unobserveTargets');
      const addEventListenerSpy = sinon.spy(workspace, 'addEventListener');
      const removeEventListenerSpy = sinon.spy(workspace, 'removeEventListener');

      const navigatorView = new Sources.NavigatorView.NavigatorView(undefined, [networkProjectManager]);

      try {
        // No listeners or target observers should be registered on construction.
        sinon.assert.notCalled(observeSpy);
        sinon.assert.notCalled(addEventListenerSpy);

        // Showing the widget should register listeners and observe targets.
        navigatorView.wasShown();
        sinon.assert.calledOnceWithExactly(observeSpy, navigatorView);
        sinon.assert.calledWith(addEventListenerSpy, Workspace.Workspace.Events.UISourceCodeAdded);
        sinon.assert.calledWith(addEventListenerSpy, Workspace.Workspace.Events.UISourceCodeRemoved);
        sinon.assert.calledWith(addEventListenerSpy, Workspace.Workspace.Events.ProjectAdded);
        sinon.assert.calledWith(addEventListenerSpy, Workspace.Workspace.Events.ProjectRemoved);

        // Hiding the widget should unregister listeners and unobserve targets.
        navigatorView.willHide();
        sinon.assert.calledOnceWithExactly(unobserveSpy, navigatorView);
        sinon.assert.calledWith(removeEventListenerSpy, Workspace.Workspace.Events.UISourceCodeAdded);
        sinon.assert.calledWith(removeEventListenerSpy, Workspace.Workspace.Events.UISourceCodeRemoved);
        sinon.assert.calledWith(removeEventListenerSpy, Workspace.Workspace.Events.ProjectAdded);
        sinon.assert.calledWith(removeEventListenerSpy, Workspace.Workspace.Events.ProjectRemoved);

        // Showing again should re-observe and re-subscribe.
        navigatorView.wasShown();
        sinon.assert.callCount(observeSpy, 2);
        navigatorView.willHide();
        sinon.assert.callCount(unobserveSpy, 2);
      } finally {
        navigatorView.willHide();
      }
    });

    it('reconciles UISourceCodes added and removed while hidden across wasShown and willHide', async () => {
      const mainFrame = await getMainFrame(target);
      const url1 = urlString`http://example.com/file1.js`;
      const url2 = urlString`http://example.com/file2.js`;
      const url3 = urlString`http://example.com/file3.js`;
      const {project} = addResourceAndUISourceCode(url1, mainFrame, '', 'text/javascript');
      addResourceAndUISourceCode(url2, mainFrame, '', 'text/javascript', project);

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const addedSpy = sinon.spy();
      navigatorView.addEventListener(Sources.NavigatorView.Events.UI_SOURCE_CODE_ADDED, addedSpy);

      // Verify initial files are present.
      assert.exists(findTreeElement(navigatorView, el => getTreeElementTitle(el) === 'file1.js'));
      assert.exists(findTreeElement(navigatorView, el => getTreeElementTitle(el) === 'file2.js'));

      // Hide the view.
      navigatorView.willHide();

      // (a) Remove file1 while hidden.
      project.removeUISourceCode(url1);

      // (b) Add file3 while hidden.
      addResourceAndUISourceCode(url3, mainFrame, '', 'text/javascript', project);

      // (d) addedSpy should not have been called while hidden.
      sinon.assert.notCalled(addedSpy);

      // Re-show the view.
      navigatorView.wasShown();
      await navigatorView.updateComplete;

      // file1 should be gone.
      assert.isNull(findTreeElement(navigatorView, el => getTreeElementTitle(el) === 'file1.js'));
      // file2 should still be present.
      assert.exists(findTreeElement(navigatorView, el => getTreeElementTitle(el) === 'file2.js'));
      // file3 should appear.
      assert.exists(findTreeElement(navigatorView, el => getTreeElementTitle(el) === 'file3.js'));

      // (d) UI_SOURCE_CODE_ADDED should only be dispatched for file3, not for file2.
      sinon.assert.calledOnce(addedSpy);
      assert.strictEqual(addedSpy.firstCall.args[0].data.url(), url3);

      project.removeProject();
    });

    it('preserves folder expansion state across hide and re-show', async () => {
      const mainFrame = await getMainFrame(target);
      const url1 = urlString`http://example.com/src/a.js`;
      const url2 = urlString`http://example.com/src/b.js`;
      const {project} = addResourceAndUISourceCode(url1, mainFrame, '', 'text/javascript');
      addResourceAndUISourceCode(url2, mainFrame, '', 'text/javascript', project);

      const navigatorView = createNavigatorView();
      try {
        await navigatorView.updateComplete;

        const domainElement = getTreeElement(navigatorView, 'example.com');
        domainElement.expand();
        await navigatorView.updateComplete;

        const folderElement = getTreeElement(navigatorView, 'src');
        folderElement.expand();
        await navigatorView.updateComplete;

        assert.isTrue(domainElement.expanded);
        assert.isTrue(folderElement.expanded);

        // Hide and re-show.
        navigatorView.willHide();
        navigatorView.wasShown();
        await navigatorView.updateComplete;

        const domainAfter = getTreeElement(navigatorView, 'example.com');
        const folderAfter = getTreeElement(navigatorView, 'src');
        assert.isTrue(domainAfter.expanded);
        assert.isTrue(folderAfter.expanded);
      } finally {
        navigatorView.willHide();
        project.removeProject();
      }
    });

    it('reconciles multiple removed projects while hidden without skipping', async () => {
      const {project: project1} = createFileSystemUISourceCode({
        url: urlString`file:///path1/file1.js`,
        mimeType: 'text/javascript',
        fileSystemPath: 'file:///path1',
      });
      const {project: project2} = createFileSystemUISourceCode({
        url: urlString`file:///path2/file2.js`,
        mimeType: 'text/javascript',
        fileSystemPath: 'file:///path2',
      });

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      assert.exists(getTreeElement(navigatorView, 'path1'));
      assert.exists(getTreeElement(navigatorView, 'path2'));

      navigatorView.willHide();

      // Remove both projects while hidden.
      project1.removeProject();
      project2.removeProject();

      navigatorView.wasShown();
      await navigatorView.updateComplete;

      assert.isNull(findTreeElement(navigatorView, el => el.title === 'path1'));
      assert.isNull(findTreeElement(navigatorView, el => el.title === 'path2'));
    });

    it('regroups when navigatorGroupByFolder changes while hidden', async () => {
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/src/file.js`;
      const {project} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      const groupByFolderSetting = Common.Settings.Settings.instance().resolve(
          SettingsUI.SourcesSettings.navigatorGroupByFolderSettingDescriptor);
      groupByFolderSetting.set(true);

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      // When groupByFolder is true, the folder 'src' exists.
      assert.exists(getTreeElement(navigatorView, 'src'));

      navigatorView.willHide();

      // Change setting while hidden.
      groupByFolderSetting.set(false);

      navigatorView.wasShown();
      await navigatorView.updateComplete;

      // The folder 'src' should no longer exist, and file.js should be directly under domain.
      assert.isNull(findTreeElement(navigatorView, el => getTreeElementTitle(el) === 'src'));
      assert.exists(findTreeElement(navigatorView, el => getTreeElementTitle(el) === 'file.js'));

      // Restore setting.
      groupByFolderSetting.set(true);
      project.removeProject();
    });

    it('reconciles persistence bindings and ignore-list changes while hidden across wasShown', async () => {
      const {project} = createFileSystemUISourceCode({
        url: urlString`file:///path/to/project/src/script.js`,
        mimeType: 'text/javascript',
        fileSystemPath: 'file:///path/to/project',
      });

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const groupNode = findTreeNode(navigatorView.rootNode, node => node.title === 'project') as
          Sources.NavigatorView.NavigatorGroupTreeNode;
      assert.exists(groupNode);
      assert.isFalse(groupNode.hasMappedFiles);

      navigatorView.willHide();

      // Simulate binding creation while hidden.
      const filePathHasBindingsStub =
          sinon.stub(Persistence.Persistence.PersistenceImpl.instance(), 'filePathHasBindings');
      filePathHasBindingsStub.returns(true);

      navigatorView.wasShown();
      await navigatorView.updateComplete;

      assert.isTrue(groupNode.hasMappedFiles);
      const treeElement = getTreeElement(navigatorView, 'project');
      assert.isTrue(treeElement.listItemElement.classList.contains('has-mapped-files'));

      project.removeProject();
    });

    it('reconciles frame attributions on existing UISourceCodes while hidden', async () => {
      const mainFrame = await getMainFrame(target);
      const childFrame = await addChildFrame(target);
      const url = urlString`http://example.com/shared.js`;
      const {project, uiSourceCode} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const nodes = Array.from(
          findTreeNodes(navigatorView.rootNode, node => node.title === 'shared.js'),
          node => node as Sources.NavigatorView.NavigatorUISourceCodeTreeNode,
      );
      assert.lengthOf(nodes, 1);
      assert.strictEqual(nodes[0].frame(), mainFrame);

      navigatorView.willHide();

      // Add child frame attribution while hidden.
      Bindings.NetworkProject.NetworkProject.addFrameAttribution(uiSourceCode, childFrame.id);

      navigatorView.wasShown();
      await navigatorView.updateComplete;

      const updatedNodes = Array.from(
          findTreeNodes(navigatorView.rootNode, node => node.title === 'shared.js'),
          node => node as Sources.NavigatorView.NavigatorUISourceCodeTreeNode,
      );
      assert.lengthOf(updatedNodes, 2);
      const frames = updatedNodes.map(n => n.frame());
      assert.include(frames, mainFrame);
      assert.include(frames, childFrame);

      project.removeProject();
    });

    it('regroups when enableAuthoredGrouping changes while hidden', async () => {
      const mainFrame = await getMainFrame(target);
      const url = urlString`http://example.com/src/app.js`;
      const {project} = addResourceAndUISourceCode(url, mainFrame, '', 'text/javascript');

      const authoredSetting = Common.Settings.Settings.instance().resolve(
          SettingsUI.SourcesSettings.navigatorGroupByAuthoredSettingDescriptor);
      authoredSetting.set(true);

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;
      assert.isNull(findTreeElement(navigatorView, el => getTreeElementTitle(el) === 'Deployed'));

      navigatorView.willHide();

      // Enable authored grouping while hidden.
      navigatorView.enableAuthoredGrouping = true;

      navigatorView.wasShown();
      await navigatorView.updateComplete;

      assert.exists(findTreeElement(navigatorView, el => getTreeElementTitle(el) === 'Deployed'));

      authoredSetting.set(false);
      project.removeProject();
    });
  });

  describe('dependency injection', () => {
    it('uses injected dependencies', () => {
      const mockTargetManager = sinon.createStubInstance(SDK.TargetManager.TargetManager);
      const navigatorView = new Sources.NavigatorView.NavigatorView(undefined, [
        networkProjectManager,
        workspace,
        Workspace.IgnoreListManager.IgnoreListManager.instance(),
        Persistence.Persistence.PersistenceImpl.instance(),
        Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance(),
        mockTargetManager,
        Common.Settings.Settings.instance(),
      ]);

      navigatorView.wasShown();
      try {
        sinon.assert.calledOnceWithExactly(mockTargetManager.observeTargets, navigatorView);
      } finally {
        navigatorView.willHide();
      }
      sinon.assert.calledOnceWithExactly(mockTargetManager.unobserveTargets, navigatorView);
    });

    it('computes data-badge using injected persistence and networkPersistenceManager', async () => {
      const mainFrame = await getMainFrame(target);
      const {project, uiSourceCode} =
          addResourceAndUISourceCode(urlString`http://example.com/app.js`, mainFrame, '', 'text/javascript');
      const {project: fileSystemProject, uiSourceCode: fileSystemUISourceCode} = createFileSystemUISourceCode({
        url: urlString`file:///path/to/local.js`,
        fileSystemPath: urlString`file:///path/to`,
        mimeType: 'text/javascript',
        content: '',
      });
      const mockPersistence = sinon.createStubInstance(Persistence.Persistence.PersistenceImpl);
      const mockNetworkPersistenceManager =
          sinon.createStubInstance(Persistence.NetworkPersistenceManager.NetworkPersistenceManager);
      mockPersistence.binding.returns(null);
      mockNetworkPersistenceManager.project.returns(null);
      mockNetworkPersistenceManager.isActiveHeaderOverrides.returns(false);

      const navigatorView = new Sources.NavigatorView.NavigatorView(undefined, [
        networkProjectManager,
        workspace,
        Workspace.IgnoreListManager.IgnoreListManager.instance(),
        mockPersistence,
        mockNetworkPersistenceManager,
        target.targetManager(),
        Common.Settings.Settings.instance(),
      ]);
      renderElementIntoDOM(navigatorView);
      const node = new Sources.NavigatorView.NavigatorUISourceCodeTreeNode(navigatorView, uiSourceCode, mainFrame);
      navigatorView.rootNode.appendChild(node);

      const getBadge = () => getTreeElement(navigatorView, 'app.js')
                                 .listItemElement.querySelector('.leading-icons')
                                 ?.getAttribute('data-badge');

      assert.strictEqual(getBadge(), 'none');

      mockPersistence.binding.withArgs(uiSourceCode)
          .returns(new Persistence.Persistence.PersistenceBinding(uiSourceCode, fileSystemUISourceCode));
      assert.strictEqual(getBadge(), 'green');

      mockNetworkPersistenceManager.project.returns(fileSystemProject);
      assert.strictEqual(getBadge(), 'purple');

      mockPersistence.binding.withArgs(uiSourceCode).returns(null);
      mockNetworkPersistenceManager.isActiveHeaderOverrides.withArgs(uiSourceCode).returns(true);
      assert.strictEqual(getBadge(), 'purple');

      project.removeProject();
      fileSystemProject.removeProject();
    });
  });

  describe('legacy web-test coverage scenarios', () => {
    it('handles query-string resources and duplicate base names correctly', async () => {
      const mainFrame = await getMainFrame(target);
      const url1 = urlString`http://example.com/foo/bar/script.js`;
      const url2 = urlString`http://example.com/foo/bar/script.js?a=2`;

      const {project, uiSourceCode: sc1} = addResourceAndUISourceCode(url1, mainFrame, '', 'text/javascript');
      const {uiSourceCode: sc2} = addResourceAndUISourceCode(url2, mainFrame, '', 'text/javascript', project);

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      navigatorView.revealUISourceCode(sc1);
      navigatorView.revealUISourceCode(sc2);
      await navigatorView.updateComplete;

      assert.deepEqual(dumpTree(navigatorView), [
        {
          title: 'top',
          children: [
            {
              title: 'example.com',
              children: [
                {
                  title: 'foo/bar',
                  children: [
                    {title: 'script.js'},
                    {title: 'script.js?a=2'},
                  ],
                },
              ],
            },
          ],
        },
      ]);

      // With folder grouping disabled, resources appear directly under the frame.
      const groupByFolderSetting = Common.Settings.Settings.instance().resolve(
          SettingsUI.SourcesSettings.navigatorGroupByFolderSettingDescriptor);
      groupByFolderSetting.set(false);
      try {
        await navigatorView.updateComplete;
        assert.deepEqual(dumpTree(navigatorView), [
          {
            title: 'top',
            children: [
              {title: 'script.js'},
              {title: 'script.js?a=2'},
            ],
          },
        ]);
      } finally {
        groupByFolderSetting.set(true);
      }

      project.removeProject();
    });

    it('organizes resources across parent and child frames', async () => {
      const mainFrame = await getMainFrame(target);
      const childFrame = await addChildFrame(target);

      const mainUrl = urlString`http://example.com/foo/bar/main.js`;
      const childUrl1 = urlString`http://example.com/foo/bar/script.js?a=1`;
      const childUrl2 = urlString`http://example.com/foo/baz/script.js`;

      const {project, uiSourceCode: mainSc} = addResourceAndUISourceCode(mainUrl, mainFrame, '', 'text/javascript');
      const {uiSourceCode: childSc1} =
          addResourceAndUISourceCode(childUrl1, childFrame, '', 'text/javascript', project);
      const {uiSourceCode: childSc2} =
          addResourceAndUISourceCode(childUrl2, childFrame, '', 'text/javascript', project);

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      navigatorView.revealUISourceCode(mainSc);
      navigatorView.revealUISourceCode(childSc1);
      navigatorView.revealUISourceCode(childSc2);
      await navigatorView.updateComplete;

      const dumped = dumpTree(navigatorView);
      assert.deepEqual(dumped, [
        {
          title: 'top',
          children: [
            {
              title: 'example.com',
              children: [
                {
                  title: 'foo/bar',
                  children: [{title: 'main.js'}],
                },
              ],
            },
            {
              title: childFrame.displayName(),
              children: [
                {
                  title: 'example.com',
                  children: [
                    {
                      title: 'foo',
                      children: [
                        {
                          title: 'bar',
                          children: [{title: 'script.js?a=1'}],
                        },
                        {
                          title: 'baz',
                          children: [{title: 'script.js'}],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);
      project.removeProject();
    });

    it('organizes resources across main target and worker subtargets', async () => {
      const mainFrame = await getMainFrame(target);
      const mainUrl = urlString`http://example.com/main.js`;
      const {project, uiSourceCode: mainSc} = addResourceAndUISourceCode(mainUrl, mainFrame, '', 'text/javascript');

      const workerTarget = createTarget({
        parentTarget: target,
        type: SDK.Target.Type.Worker,
        name: 'dedicated worker',
      });
      const workerUrl1 = urlString`http://example.com/resources/script1.js?a=3`;
      const workerUrl2 = urlString`http://example.com/resources/script2.js`;

      const workerProject = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
          workspace, 'WORKER_PROJECT_ID', Workspace.Workspace.projectTypes.Network, 'Worker project',
          false /* isServiceProject */);
      Bindings.NetworkProject.NetworkProject.setTargetForProject(workerProject, workerTarget);

      const contentProvider1 = TextUtils.StaticContentProvider.StaticContentProvider.fromString(
          workerUrl1, Common.ResourceType.resourceTypes.Script, '');
      const sc1 = workerProject.createUISourceCode(workerUrl1, Common.ResourceType.resourceTypes.Script);
      workerProject.addUISourceCodeWithProvider(
          sc1, contentProvider1, new Workspace.UISourceCode.UISourceCodeMetadata(null, null), 'text/javascript');

      const contentProvider2 = TextUtils.StaticContentProvider.StaticContentProvider.fromString(
          workerUrl2, Common.ResourceType.resourceTypes.Script, '');
      const sc2 = workerProject.createUISourceCode(workerUrl2, Common.ResourceType.resourceTypes.Script);
      workerProject.addUISourceCodeWithProvider(
          sc2, contentProvider2, new Workspace.UISourceCode.UISourceCodeMetadata(null, null), 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      navigatorView.revealUISourceCode(mainSc);
      navigatorView.revealUISourceCode(sc1);
      navigatorView.revealUISourceCode(sc2);
      await navigatorView.updateComplete;

      const dumped = dumpTree(navigatorView);
      assert.lengthOf(dumped, 2);
      assert.strictEqual(dumped[0].title, 'top');
      assert.strictEqual(dumped[1].title, 'dedicated worker');

      const workerDomain = dumped[1].children?.[0];
      assert.strictEqual(workerDomain?.title, 'example.com');
      assert.deepEqual(workerDomain?.children, [
        {
          title: 'resources',
          children: [
            {title: 'script1.js?a=3'},
            {title: 'script2.js'},
          ],
        },
      ]);

      // Removing worker target cleans up worker tree nodes.
      workerProject.removeProject();
      workerTarget.dispose('test ended');
      await navigatorView.updateComplete;

      const dumpedAfterWorkerRemoved = dumpTree(navigatorView);
      assert.lengthOf(dumpedAfterWorkerRemoved, 1);
      assert.strictEqual(dumpedAfterWorkerRemoved[0].title, 'top');

      project.removeProject();
    });

    it('handles special, percent-encoded, and query-only URLs without throwing', async () => {
      const mainFrame = await getMainFrame(target);
      const specialUrls = [
        urlString`http://example.com/`,
        urlString`http://example.com/?a=b`,
        urlString`http://example.com/the%2fdir/foo?bar=100&baz=a%20%2fb`,
        urlString`http://example.com/the%2fdir/foo?bar=100%&baz=a%20%2fb`,
        urlString`http://example.com/path%20with%20spaces/white%20space.html`,
      ];

      const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
          workspace, 'SPECIAL_URLS_PROJECT', Workspace.Workspace.projectTypes.Network, 'Special URLs project',
          false /* isServiceProject */);
      Bindings.NetworkProject.NetworkProject.setTargetForProject(project, target);

      const addedUISourceCodes: Workspace.UISourceCode.UISourceCode[] = [];
      for (const url of specialUrls) {
        const resourceType = Common.ResourceType.resourceTypes.Document;
        const contentProvider = TextUtils.StaticContentProvider.StaticContentProvider.fromString(url, resourceType, '');
        const uiSourceCode = project.createUISourceCode(url, resourceType);
        Bindings.NetworkProject.NetworkProject.setInitialFrameAttribution(uiSourceCode, mainFrame.id);
        project.addUISourceCodeWithProvider(uiSourceCode, contentProvider,
                                            new Workspace.UISourceCode.UISourceCodeMetadata(null, null), 'text/html');
        addedUISourceCodes.push(uiSourceCode);
      }

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      for (const sc of addedUISourceCodes) {
        assert.doesNotThrow(() => navigatorView.revealUISourceCode(sc));
      }
      await navigatorView.updateComplete;

      const dumped = dumpTree(navigatorView);
      assert.lengthOf(dumped, 1);
      assert.strictEqual(dumped[0].title, 'top');
      project.removeProject();
    });

    it('safely handles Object.prototype property-name collision paths', async () => {
      const mainFrame = await getMainFrame(target);
      const collisionUrls = [
        urlString`http://example.com/debugger3/hasOwnProperty/__proto__/constructor/foo.js`,
        urlString`http://example.com/debugger3/hasOwnProperty/__proto__/foo.js`,
        urlString`http://example.com/debugger3/hasOwnProperty/foo.js`,
      ];

      const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
          workspace, 'COLLISION_PROJECT', Workspace.Workspace.projectTypes.Network, 'Collision project',
          false /* isServiceProject */);
      Bindings.NetworkProject.NetworkProject.setTargetForProject(project, target);

      const addedUISourceCodes: Workspace.UISourceCode.UISourceCode[] = [];
      for (const url of collisionUrls) {
        const resourceType = Common.ResourceType.resourceTypes.Script;
        const contentProvider = TextUtils.StaticContentProvider.StaticContentProvider.fromString(url, resourceType, '');
        const uiSourceCode = project.createUISourceCode(url, resourceType);
        Bindings.NetworkProject.NetworkProject.setInitialFrameAttribution(uiSourceCode, mainFrame.id);
        project.addUISourceCodeWithProvider(uiSourceCode, contentProvider,
                                            new Workspace.UISourceCode.UISourceCodeMetadata(null, null),
                                            'text/javascript');
        addedUISourceCodes.push(uiSourceCode);
      }

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      for (const sc of addedUISourceCodes) {
        assert.doesNotThrow(() => navigatorView.revealUISourceCode(sc));
      }
      await navigatorView.updateComplete;

      const dumped = dumpTree(navigatorView);
      assert.lengthOf(dumped, 1);
      assert.strictEqual(dumped[0].title, 'top');

      const domain = dumped[0].children?.[0];
      assert.strictEqual(domain?.title, 'example.com');
      const rootFolder = domain?.children?.[0];
      assert.strictEqual(rootFolder?.title, 'debugger3/hasOwnProperty');

      // Verify that hasOwnProperty, __proto__, and constructor folders coexist cleanly.
      assert.exists(rootFolder?.children);
      const childTitles = rootFolder?.children?.map(c => c.title);
      assert.include(childTitles, 'foo.js');
      assert.include(childTitles, '__proto__');

      project.removeProject();
    });

    it('keeps unexpanded merged folders collapsed when adding nested siblings until reveal', async () => {
      const mainFrame = await getMainFrame(target);
      const url1 = urlString`http://example.com/debugger2/foo/bar/script.js`;
      const {project, uiSourceCode: sc1} = addResourceAndUISourceCode(url1, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      // Single-child chain is merged into debugger2/foo/bar and remains collapsed.
      let dumped = dumpTree(navigatorView);
      assert.deepEqual(dumped, [
        {
          title: 'top',
          children: [
            {
              title: 'example.com',
              children: [
                {
                  title: 'debugger2/foo/bar',
                },
              ],
            },
          ],
        },
      ]);

      // Add script.js?a=2 in the same folder.
      const url2 = urlString`http://example.com/debugger2/foo/bar/script.js?a=2`;
      addResourceAndUISourceCode(url2, mainFrame, '', 'text/javascript', project);
      await navigatorView.updateComplete;

      dumped = dumpTree(navigatorView);
      assert.deepEqual(dumped, [
        {
          title: 'top',
          children: [
            {
              title: 'example.com',
              children: [
                {
                  title: 'debugger2/foo/bar',
                },
              ],
            },
          ],
        },
      ]);

      // Add sibling under foo/baz/script.js. The folder chain splits into debugger2/foo -> bar + baz.
      const url3 = urlString`http://example.com/debugger2/foo/baz/script.js`;
      const {uiSourceCode: sc3} = addResourceAndUISourceCode(url3, mainFrame, '', 'text/javascript', project);
      await navigatorView.updateComplete;

      dumped = dumpTree(navigatorView);
      assert.deepEqual(dumped, [
        {
          title: 'top',
          children: [
            {
              title: 'example.com',
              children: [
                {
                  title: 'debugger2/foo',
                },
              ],
            },
          ],
        },
      ]);

      // Revealing sc3 expands the split tree up to the leaf.
      navigatorView.revealUISourceCode(sc3);
      await navigatorView.updateComplete;

      dumped = dumpTree(navigatorView);
      assert.deepEqual(dumped, [
        {
          title: 'top',
          children: [
            {
              title: 'example.com',
              children: [
                {
                  title: 'debugger2/foo',
                  children: [
                    {
                      title: 'bar',
                    },
                    {
                      title: 'baz',
                      children: [
                        {title: 'script.js'},
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      // Revealing sc1 expands the bar folder.
      navigatorView.revealUISourceCode(sc1);
      await navigatorView.updateComplete;

      dumped = dumpTree(navigatorView);
      assert.deepEqual(dumped, [
        {
          title: 'top',
          children: [
            {
              title: 'example.com',
              children: [
                {
                  title: 'debugger2/foo',
                  children: [
                    {
                      title: 'bar',
                      children: [
                        {title: 'script.js'},
                        {title: 'script.js?a=2'},
                      ],
                    },
                    {
                      title: 'baz',
                      children: [
                        {title: 'script.js'},
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      project.removeProject();
    });

    it('correctly partitions network scripts and content scripts across NetworkNavigatorView and ' +
           'ContentScriptsNavigatorView',
       async () => {
         const mainFrame = await getMainFrame(target);
         const networkUrl = urlString`http://example.com/network-script.js`;
         const {project: networkProject, uiSourceCode: networkSc} =
             addResourceAndUISourceCode(networkUrl, mainFrame, '', 'text/javascript');

         // Create content script UISourceCodes in a ContentScripts project.
         const csUrl1 = urlString`http://example.com/foo/bar/contentScript2.js?a=1`;
         const csUrl2 = urlString`http://example.com/foo/bar/contentScript.js?a=2`;
         const csUrl3 = urlString`http://example.com/foo/bar/contentScript.js?a=1`;

         const contentScriptsProject = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
             workspace, 'CONTENT_SCRIPTS_PROJECT_ID', Workspace.Workspace.projectTypes.ContentScripts,
             'Content scripts', false /* isServiceProject */);
         Bindings.NetworkProject.NetworkProject.setTargetForProject(contentScriptsProject, target);

         const contentProvider1 = TextUtils.StaticContentProvider.StaticContentProvider.fromString(
             csUrl1, Common.ResourceType.resourceTypes.Script, '');
         const cs1 = contentScriptsProject.createUISourceCode(csUrl1, Common.ResourceType.resourceTypes.Script);
         Bindings.NetworkProject.NetworkProject.setInitialFrameAttribution(cs1, mainFrame.id);
         contentScriptsProject.addUISourceCodeWithProvider(
             cs1, contentProvider1, new Workspace.UISourceCode.UISourceCodeMetadata(null, null), 'text/javascript');

         const contentProvider2 = TextUtils.StaticContentProvider.StaticContentProvider.fromString(
             csUrl2, Common.ResourceType.resourceTypes.Script, '');
         const cs2 = contentScriptsProject.createUISourceCode(csUrl2, Common.ResourceType.resourceTypes.Script);
         Bindings.NetworkProject.NetworkProject.setInitialFrameAttribution(cs2, mainFrame.id);
         contentScriptsProject.addUISourceCodeWithProvider(
             cs2, contentProvider2, new Workspace.UISourceCode.UISourceCodeMetadata(null, null), 'text/javascript');

         const contentProvider3 = TextUtils.StaticContentProvider.StaticContentProvider.fromString(
             csUrl3, Common.ResourceType.resourceTypes.Script, '');
         const cs3 = contentScriptsProject.createUISourceCode(csUrl3, Common.ResourceType.resourceTypes.Script);
         Bindings.NetworkProject.NetworkProject.setInitialFrameAttribution(cs3, mainFrame.id);
         contentScriptsProject.addUISourceCodeWithProvider(
             cs3, contentProvider3, new Workspace.UISourceCode.UISourceCodeMetadata(null, null), 'text/javascript');

         // Add a worker target with a worker network script to verify worker cleanup does not impact content scripts.
         const workerTarget = createTarget({
           parentTarget: target,
           type: SDK.Target.Type.Worker,
           name: 'dedicated worker',
         });
         const workerUrl = urlString`http://example.com/worker-script.js`;
         const workerProject = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
             workspace, 'WORKER_PROJECT_ID_CS_TEST', Workspace.Workspace.projectTypes.Network, 'Worker project',
             false /* isServiceProject */);
         Bindings.NetworkProject.NetworkProject.setTargetForProject(workerProject, workerTarget);
         const workerContentProvider = TextUtils.StaticContentProvider.StaticContentProvider.fromString(
             workerUrl, Common.ResourceType.resourceTypes.Script, '');
         const workerSc = workerProject.createUISourceCode(workerUrl, Common.ResourceType.resourceTypes.Script);
         workerProject.addUISourceCodeWithProvider(workerSc, workerContentProvider,
                                                   new Workspace.UISourceCode.UISourceCodeMetadata(null, null),
                                                   'text/javascript');

         const networkNavView = createNavigatorView(undefined, {mount: false});
         networkNavView.projectFilter = p => p.type() === Workspace.Workspace.projectTypes.Network;

         const contentScriptsNavView = createNavigatorView(undefined, {mount: false});
         contentScriptsNavView.projectFilter = p => p.type() === Workspace.Workspace.projectTypes.ContentScripts;

         renderElementIntoDOM(networkNavView, {allowMultipleChildren: true});
         renderElementIntoDOM(contentScriptsNavView, {allowMultipleChildren: true});

         networkNavView.revealUISourceCode(networkSc);
         networkNavView.revealUISourceCode(workerSc);
         contentScriptsNavView.revealUISourceCode(cs1);
         contentScriptsNavView.revealUISourceCode(cs2);
         contentScriptsNavView.revealUISourceCode(cs3);

         await networkNavView.updateComplete;
         await contentScriptsNavView.updateComplete;

         // 1) NetworkNavigatorView displays ONLY network and worker scripts (excludes content scripts).
         assert.deepEqual(dumpTree(networkNavView), [
           {
             title: 'top',
             children: [
               {
                 title: 'example.com',
                 children: [{title: 'network-script.js'}],
               },
             ],
           },
           {
             title: 'dedicated worker',
             children: [
               {
                 title: 'example.com',
                 children: [{title: 'worker-script.js'}],
               },
             ],
           },
         ]);

         // 2) ContentScriptsNavigatorView displays ONLY content scripts in the exact expected sorted order.
         // Order in navigator-view-expected.txt: contentScript2.js?a=1, contentScript.js?a=1, contentScript.js?a=2
         assert.deepEqual(dumpTree(contentScriptsNavView), [
           {
             title: 'top',
             children: [
               {
                 title: 'example.com',
                 children: [
                   {
                     title: 'foo/bar',
                     children: [
                       {title: 'contentScript2.js?a=1'},
                       {title: 'contentScript.js?a=1'},
                       {title: 'contentScript.js?a=2'},
                     ],
                   },
                 ],
               },
             ],
           },
         ]);

         // 3) Disposing the worker cleans up worker scripts from NetworkNavigatorView while leaving
         // ContentScriptsNavigatorView unaffected.
         workerProject.removeProject();
         workerTarget.dispose('worker ended');
         await networkNavView.updateComplete;
         await contentScriptsNavView.updateComplete;

         assert.lengthOf(dumpTree(networkNavView), 1);
         assert.strictEqual(dumpTree(networkNavView)[0].title, 'top');

         // Content scripts tree remains intact.
         assert.lengthOf(dumpTree(contentScriptsNavView), 1);
         assert.strictEqual(dumpTree(contentScriptsNavView)[0].title, 'top');

         networkProject.removeProject();
         contentScriptsProject.removeProject();
       });
  });

  it('adds and removes dynamic script, stylesheet, and frame UISourceCodes on child frame attach and detach',
     async () => {
       const inspectedPageUrl = urlString`http://127.0.0.1:8000/devtools/resources/inspected-page.html`;
       const dynamicFrameUrl = urlString`http://127.0.0.1:8000/devtools/bindings/resources/dynamic-frame.html`;
       const dynamicScriptUrl = urlString`http://127.0.0.1:8000/devtools/resources/dynamic-script.js`;
       const dynamicStyleUrl = urlString`dynamic-style.css`;
       const childFrameId = 'CHILD_FRAME_DYNAMIC' as Protocol.Page.FrameId;
       const childContextId = 2 as Protocol.Runtime.ExecutionContextId;
       const childStyleSheetId = 'DYNAMIC_STYLE_SHEET_ID' as Protocol.DOM.StyleSheetId;

       target.dispose('replaced by test target');
       const pageConnection = new MockCDPConnection();
       pageConnection.setSuccessHandler('Page.getResourceTree', () => ({
                                                                  frameTree: {
                                                                    frame: {
                                                                      ...FRAME,
                                                                      id: MAIN_FRAME_ID,
                                                                      url: inspectedPageUrl,
                                                                      domainAndRegistry: '127.0.0.1',
                                                                      securityOrigin: 'http://127.0.0.1:8000',
                                                                    },
                                                                    resources: [],
                                                                  },
                                                                }));
       pageConnection.setSuccessHandler('Debugger.enable',
                                        () => ({
                                          debuggerId: 'DEBUGGER_ID' as Protocol.Runtime.UniqueDebuggerId,
                                        }));

       const pageTarget = createTarget({connection: pageConnection, url: inspectedPageUrl});
       pageTarget.targetManager().setScopeTarget(pageTarget);
       await getInitializedResourceTreeModel(pageTarget);

       function snapshotWorkspaceURLs(): string[] {
         return workspace.uiSourceCodes()
             .map(code => {
               const url = code.url();
               return url.startsWith('debugger://') ? url.replace(/VM\d+/g, 'VM[XXX]') : url;
             })
             .sort(Platform.StringUtilities.caseInsensetiveComparator);
       }

       const navigatorView = createNavigatorView();
       await navigatorView.updateComplete;

       // Step 1: dumpInitialWorkspace.
       assert.deepEqual(snapshotWorkspaceURLs(), ['http://127.0.0.1:8000/devtools/resources/inspected-page.html']);
       const inspectedPageSc = workspace.uiSourceCodeForURL(inspectedPageUrl);
       if (!inspectedPageSc) {
         throw new Error('Expected inspected-page.html UISourceCode');
       }
       navigatorView.revealUISourceCode(inspectedPageSc);
       await navigatorView.updateComplete;
       assert.deepEqual(dumpTree(navigatorView), [
         {
           title: 'top',
           children: [
             {
               title: '127.0.0.1:8000',
               children: [
                 {
                   title: 'devtools/resources',
                   children: [{title: 'inspected-page.html'}],
                 },
               ],
             },
           ],
         },
       ]);

       // Step 2: attachFrame (child iframe with dynamic-frame.html, //# sourceURL=dynamic-script.js,
       // and /*# sourceURL=dynamic-style.css */).
       pageConnection.dispatchEvent(
           'Page.frameNavigated',
           {
             frame: {
               ...FRAME,
               id: childFrameId,
               parentId: MAIN_FRAME_ID,
               name: 'frame',
               url: dynamicFrameUrl,
               loaderId: 'CHILD_LOADER_ID' as Protocol.Network.LoaderId,
               domainAndRegistry: '127.0.0.1',
               securityOrigin: 'http://127.0.0.1:8000',
             },
             type: Protocol.Page.NavigationType.Navigation,
           },
           pageTarget.sessionId,
       );
       pageConnection.dispatchEvent(
           'Runtime.executionContextCreated',
           {
             context: {
               id: childContextId,
               origin: 'http://127.0.0.1:8000',
               name: '',
               uniqueId: 'child-execution-context',
               auxData: {isDefault: true, type: 'default', frameId: childFrameId},
             },
           },
           pageTarget.sessionId,
       );
       pageConnection.dispatchEvent(
           'Debugger.scriptParsed',
           {
             scriptId: '101' as Protocol.Runtime.ScriptId,
             url: dynamicFrameUrl,
             startLine: 1,
             startColumn: 8,
             endLine: 6,
             endColumn: 9,
             executionContextId: childContextId,
             hash: 'inline-hash',
             executionContextAuxData: {isDefault: true, type: 'default', frameId: childFrameId},
             hasSourceURL: false,
             length: 162,
             scriptLanguage: Protocol.Debugger.ScriptLanguage.JavaScript,
             embedderName: dynamicFrameUrl,
             buildId: '',
           },
           pageTarget.sessionId,
       );
       pageConnection.dispatchEvent(
           'Debugger.scriptParsed',
           {
             scriptId: '102' as Protocol.Runtime.ScriptId,
             url: 'dynamic-script.js',
             startLine: 0,
             startColumn: 0,
             endLine: 1,
             endColumn: 31,
             executionContextId: childContextId,
             hash: 'dynamic-script-hash',
             executionContextAuxData: {isDefault: true, type: 'default', frameId: childFrameId},
             hasSourceURL: true,
             length: 67,
             scriptLanguage: Protocol.Debugger.ScriptLanguage.JavaScript,
             embedderName: '',
             buildId: '',
           },
           pageTarget.sessionId,
       );
       pageConnection.dispatchEvent(
           'CSS.styleSheetAdded',
           {
             header: {
               styleSheetId: childStyleSheetId,
               frameId: childFrameId,
               sourceURL: dynamicStyleUrl,
               origin: Protocol.CSS.StyleSheetOrigin.Regular,
               title: '',
               disabled: false,
               isInline: true,
               isMutable: false,
               isConstructed: false,
               loadingFailed: false,
               startLine: 0,
               startColumn: 0,
               length: 57,
               endLine: 1,
               endColumn: 31,
               hasSourceURL: true,
             },
           },
           pageTarget.sessionId,
       );

       assert.deepEqual(snapshotWorkspaceURLs(), [
         'debugger:///VM[XXX] dynamic-frame.html',
         'debugger:///VM[XXX] dynamic-script.js',
         'dynamic-style.css',
         'http://127.0.0.1:8000/devtools/bindings/resources/dynamic-frame.html',
         'http://127.0.0.1:8000/devtools/resources/dynamic-script.js',
         'http://127.0.0.1:8000/devtools/resources/inspected-page.html',
       ]);

       assert.deepEqual(
           [dynamicFrameUrl, dynamicScriptUrl, dynamicStyleUrl].map(url => {
             const uiSourceCode = workspace.uiSourceCodeForURL(url);
             return uiSourceCode ? {
               synthesized: Bindings.NetworkProject.NetworkProject.isSourceURLSynthesized(uiSourceCode),
               opaqueOrigin: uiSourceCode.securityOrigin().isOpaque(),
             } :
                                   null;
           }),
           [
             {synthesized: false, opaqueOrigin: false},
             {synthesized: true, opaqueOrigin: true},
             {synthesized: true, opaqueOrigin: true},
           ],
       );

       for (const url of [dynamicFrameUrl, dynamicScriptUrl, dynamicStyleUrl]) {
         const uiSourceCode = workspace.uiSourceCodeForURL(url);
         if (uiSourceCode) {
           navigatorView.revealUISourceCode(uiSourceCode);
         }
       }
       await navigatorView.updateComplete;
       assert.deepEqual(dumpTree(navigatorView), [
         {
           title: 'top',
           children: [
             {
               title: '127.0.0.1:8000',
               children: [
                 {
                   title: 'devtools/resources',
                   children: [{title: 'inspected-page.html'}],
                 },
               ],
             },
             {
               title: 'frame (dynamic-frame.html)',
               children: [
                 {
                   title: '127.0.0.1:8000',
                   children: [
                     {
                       title: 'devtools',
                       children: [
                         {
                           title: 'bindings/resources',
                           children: [{title: 'dynamic-frame.html'}],
                         },
                         {
                           title: 'resources',
                           children: [{title: 'dynamic-script.js'}],
                         },
                       ],
                     },
                   ],
                 },
                 {
                   title: '(no domain)',
                   children: [{title: 'dynamic-style.css'}],
                 },
               ],
             },
           ],
         },
       ]);

       // Step 3: detachFrame removes dynamic-style.css, dynamic-frame.html, and dynamic-script.js while
       // DefaultScriptMapping keeps debugger:///VM[XXX] entries for dynamic-frame.html and dynamic-script.js.
       pageConnection.dispatchEvent(
           'Runtime.executionContextDestroyed',
           {
             executionContextId: childContextId,
             executionContextUniqueId: 'child-execution-context',
           },
           pageTarget.sessionId,
       );
       pageConnection.dispatchEvent(
           'CSS.styleSheetRemoved',
           {
             styleSheetId: childStyleSheetId,
           },
           pageTarget.sessionId,
       );
       pageConnection.dispatchEvent(
           'Page.frameDetached',
           {
             frameId: childFrameId,
             reason: Protocol.Page.FrameDetachedEventReason.Remove,
           },
           pageTarget.sessionId,
       );
       await navigatorView.updateComplete;

       assert.deepEqual(
           {
             urls: snapshotWorkspaceURLs(),
             removedByUrl:
                 [dynamicFrameUrl, dynamicScriptUrl, dynamicStyleUrl].map(url => workspace.uiSourceCodeForURL(url)),
           },
           {
             urls: [
               'debugger:///VM[XXX] dynamic-frame.html',
               'debugger:///VM[XXX] dynamic-script.js',
               'http://127.0.0.1:8000/devtools/resources/inspected-page.html',
             ],
             removedByUrl: [null, null, null],
           },
       );

       assert.deepEqual(dumpTree(navigatorView), [
         {
           title: 'top',
           children: [
             {
               title: '127.0.0.1:8000',
               children: [
                 {
                   title: 'devtools/resources',
                   children: [{title: 'inspected-page.html'}],
                 },
               ],
             },
           ],
         },
       ]);
     });

  describe('primary origin auto-expand', () => {
    it('auto-expands the main frame primary origin domain and its sole merged folder chain', async () => {
      const mainFrame = await getMainFrame(target);
      const {project} =
          addResourceAndUISourceCode(urlString`https://example.com/static/js/app.js`, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const dumped = dumpTree(navigatorView, {includeStatus: true});
      assert.deepEqual(dumped, [
        {
          title: 'top',
          expanded: true,
          selected: true,
          children: [
            {
              title: 'example.com',
              expanded: true,
              children: [
                {
                  title: 'static/js',
                  expanded: true,
                  children: [{title: 'app.js'}],
                },
              ],
            },
          ],
        },
      ]);

      project.removeProject();
    });

    it('does not auto-expand third-party origins or child frame domains', async () => {
      const mainFrame = await getMainFrame(target);
      const {project} =
          addResourceAndUISourceCode(urlString`https://cdn.other.test/lib/pkg.js`, mainFrame, '', 'text/javascript');
      const childFrame = await addChildFrame(target, {url: urlString`https://child.test/frame.html`});
      addResourceAndUISourceCode(urlString`https://child.test/js/child.js`, childFrame, '', 'text/javascript', project);

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const dumped = dumpTree(navigatorView, {includeStatus: true});
      const cdnNode = findDumpedNode(dumped, 'cdn.other.test');
      const childDomainNode = findDumpedNode(dumped, 'child.test');
      assert.exists(cdnNode);
      assert.isUndefined(cdnNode.expanded);
      assert.exists(childDomainNode);
      assert.isUndefined(childDomainNode.expanded);

      project.removeProject();
    });

    it('respects user collapse state when new files arrive in the same origin', async () => {
      const mainFrame = await getMainFrame(target);
      const {project} =
          addResourceAndUISourceCode(urlString`https://example.com/static/js/app.js`, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const domainNode = findTreeNode(navigatorView.rootNode, node => node.title === 'example.com');
      assert.exists(domainNode);
      assert.isTrue(navigatorView.isNodeExpanded(domainNode));

      navigatorView.collapseNode(domainNode);
      await navigatorView.updateComplete;
      assert.isFalse(navigatorView.isNodeExpanded(domainNode));

      addResourceAndUISourceCode(urlString`https://example.com/static/js/extra.js`, mainFrame, '', 'text/javascript',
                                 project);
      await navigatorView.updateComplete;
      assert.isFalse(navigatorView.isNodeExpanded(domainNode));

      project.removeProject();
    });

    it('respects user collapse state across grouping rebuilds', async () => {
      const mainFrame = await getMainFrame(target);
      const {project} =
          addResourceAndUISourceCode(urlString`https://example.com/static/js/app.js`, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const domainNode = findTreeNode(navigatorView.rootNode, node => node.title === 'example.com');
      assert.exists(domainNode);
      navigatorView.collapseNode(domainNode);
      await navigatorView.updateComplete;
      assert.isFalse(navigatorView.isNodeExpanded(domainNode));

      const justMyCodeSetting =
          Common.Settings.Settings.instance().resolve(SettingsUI.SourcesSettings.navigatorJustMyCodeSettingDescriptor);
      justMyCodeSetting.set(!justMyCodeSetting.get());
      await navigatorView.updateComplete;

      const regroupedDomain = findTreeNode(navigatorView.rootNode, node => node.title === 'example.com');
      assert.exists(regroupedDomain);
      assert.isFalse(navigatorView.isNodeExpanded(regroupedDomain));

      project.removeProject();
    });

    it('clears user collapse state when re-expanded via expandNode across grouping rebuilds', async () => {
      const mainFrame = await getMainFrame(target);
      const {project} =
          addResourceAndUISourceCode(urlString`https://example.com/static/js/app.js`, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const domainNode = findTreeNode(navigatorView.rootNode, node => node.title === 'example.com');
      assert.exists(domainNode);
      navigatorView.collapseNode(domainNode);
      await navigatorView.updateComplete;
      assert.isFalse(navigatorView.isNodeExpanded(domainNode));

      navigatorView.expandNode(domainNode);
      await navigatorView.updateComplete;
      assert.isTrue(navigatorView.isNodeExpanded(domainNode));

      const justMyCodeSetting =
          Common.Settings.Settings.instance().resolve(SettingsUI.SourcesSettings.navigatorJustMyCodeSettingDescriptor);
      justMyCodeSetting.set(!justMyCodeSetting.get());
      await navigatorView.updateComplete;

      const regroupedDomain = findTreeNode(navigatorView.rootNode, node => node.title === 'example.com');
      assert.exists(regroupedDomain);
      assert.isTrue(navigatorView.isNodeExpanded(regroupedDomain));

      project.removeProject();
    });

    it('collapses an auto-expanded sole folder when a second top-level folder arrives', async () => {
      const mainFrame = await getMainFrame(target);
      const {project} =
          addResourceAndUISourceCode(urlString`https://example.com/static/js/app.js`, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const staticFolder = findTreeNode(navigatorView.rootNode, node => node.title === 'static');
      assert.exists(staticFolder);
      assert.isTrue(navigatorView.isNodeExpanded(staticFolder));

      addResourceAndUISourceCode(urlString`https://example.com/vendor/lib.js`, mainFrame, '', 'text/javascript',
                                 project);
      await navigatorView.updateComplete;

      const domainNode = findTreeNode(navigatorView.rootNode, node => node.title === 'example.com');
      const vendorFolder = findTreeNode(navigatorView.rootNode, node => node.title === 'vendor');
      assert.exists(domainNode);
      assert.isTrue(navigatorView.isNodeExpanded(domainNode));
      assert.isFalse(navigatorView.isNodeExpanded(staticFolder));
      assert.exists(vendorFolder);
      assert.isFalse(navigatorView.isNodeExpanded(vendorFolder));
      const dumped = dumpTree(navigatorView, {includeStatus: true});
      const staticJsNode = findDumpedNode(dumped, 'static/js');
      const vendorNode = findDumpedNode(dumped, 'vendor');
      assert.exists(staticJsNode);
      assert.isUndefined(staticJsNode.expanded);
      assert.exists(vendorNode);
      assert.isUndefined(vendorNode.expanded);

      project.removeProject();
    });

    it('clears intermediate merged folder expansion so later unmerging stays collapsed', async () => {
      const mainFrame = await getMainFrame(target);
      const {project} =
          addResourceAndUISourceCode(urlString`https://example.com/a/b/c/app.js`, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      addResourceAndUISourceCode(urlString`https://example.com/vendor/lib.js`, mainFrame, '', 'text/javascript',
                                 project);
      await navigatorView.updateComplete;

      // Adding a file directly under `a/` unmerges `a` and `b/c`; neither should re-expand.
      addResourceAndUISourceCode(urlString`https://example.com/a/other.js`, mainFrame, '', 'text/javascript', project);
      await navigatorView.updateComplete;

      const dumped = dumpTree(navigatorView, {includeStatus: true});
      const rootFolderNode = findDumpedNode(dumped, 'a');
      const nestedFolderNode = findDumpedNode(dumped, 'b/c');
      assert.exists(rootFolderNode);
      assert.isUndefined(rootFolderNode.expanded);
      assert.exists(nestedFolderNode);
      assert.isUndefined(nestedFolderNode.expanded);

      project.removeProject();
    });

    it('keeps a manually expanded folder open when a second top-level folder arrives', async () => {
      const mainFrame = await getMainFrame(target);
      const {project} =
          addResourceAndUISourceCode(urlString`https://example.com/static/js/app.js`, mainFrame, '', 'text/javascript');

      const navigatorView = createNavigatorView();
      await navigatorView.updateComplete;

      const staticFolder = findTreeNode(navigatorView.rootNode, node => node.title === 'static');
      assert.exists(staticFolder);
      // Explicit expandNode (for example via reveal) marks the folder as intentionally expanded.
      navigatorView.expandNode(staticFolder);
      await navigatorView.updateComplete;

      addResourceAndUISourceCode(urlString`https://example.com/vendor/lib.js`, mainFrame, '', 'text/javascript',
                                 project);
      await navigatorView.updateComplete;

      assert.isTrue(navigatorView.isNodeExpanded(staticFolder));
      const dumped = dumpTree(navigatorView, {includeStatus: true});
      const staticJsNode = findDumpedNode(dumped, 'static/js');
      assert.exists(staticJsNode);
      assert.isTrue(staticJsNode.expanded);

      project.removeProject();
    });

    it('scopes domain collapse state by parent so Authored and Deployed domains are independent', async () => {
      const groupByAuthoredSetting = Common.Settings.Settings.instance().resolve(
          SettingsUI.SourcesSettings.navigatorGroupByAuthoredSettingDescriptor);
      groupByAuthoredSetting.set(true);
      const mainFrame = await getMainFrame(target);
      const {project} =
          addResourceAndUISourceCode(urlString`https://example.com/bundle.js`, mainFrame, '', 'text/javascript');
      try {
        const authoredUrl = urlString`https://example.com/src/app.ts`;
        const authoredContentProvider = TextUtils.StaticContentProvider.StaticContentProvider.fromString(
            authoredUrl, Common.ResourceType.resourceTypes.SourceMapScript, '');
        const authoredUiSourceCode =
            project.createUISourceCode(authoredUrl, Common.ResourceType.resourceTypes.SourceMapScript);
        project.addUISourceCodeWithProvider(authoredUiSourceCode, authoredContentProvider,
                                            new Workspace.UISourceCode.UISourceCodeMetadata(null, null),
                                            'text/typescript');

        const navigatorView = createNavigatorView();
        navigatorView.enableAuthoredGrouping = true;
        await navigatorView.updateComplete;

        const deployedNode = findTreeNode(navigatorView.rootNode, node => node.title === 'Deployed');
        assert.exists(deployedNode);
        const deployedDomain = findTreeNode(deployedNode, node => node.title === 'example.com');
        assert.exists(deployedDomain);
        navigatorView.collapseNode(deployedDomain);
        await navigatorView.updateComplete;

        const justMyCodeSetting = Common.Settings.Settings.instance().resolve(
            SettingsUI.SourcesSettings.navigatorJustMyCodeSettingDescriptor);
        justMyCodeSetting.set(!justMyCodeSetting.get());
        await navigatorView.updateComplete;

        const regroupedAuthored = findTreeNode(navigatorView.rootNode, node => node.title === 'Authored');
        const regroupedDeployed = findTreeNode(navigatorView.rootNode, node => node.title === 'Deployed');
        assert.exists(regroupedAuthored);
        assert.exists(regroupedDeployed);
        const authoredDomain = findTreeNode(regroupedAuthored, node => node.title === 'example.com');
        const regroupedDeployedDomain = findTreeNode(regroupedDeployed, node => node.title === 'example.com');
        assert.exists(authoredDomain);
        assert.exists(regroupedDeployedDomain);
        assert.isTrue(navigatorView.isNodeExpanded(authoredDomain));
        assert.isFalse(navigatorView.isNodeExpanded(regroupedDeployedDomain));
      } finally {
        groupByAuthoredSetting.set(false);
        project.removeProject();
      }
    });

    it('respects user collapse state on the Authored group across grouping rebuilds', async () => {
      const groupByAuthoredSetting = Common.Settings.Settings.instance().resolve(
          SettingsUI.SourcesSettings.navigatorGroupByAuthoredSettingDescriptor);
      groupByAuthoredSetting.set(true);
      const mainFrame = await getMainFrame(target);
      const {project} =
          addResourceAndUISourceCode(urlString`https://example.com/bundle.js`, mainFrame, '', 'text/javascript');
      try {
        const authoredUrl = urlString`https://example.com/src/app.ts`;
        const authoredContentProvider = TextUtils.StaticContentProvider.StaticContentProvider.fromString(
            authoredUrl, Common.ResourceType.resourceTypes.SourceMapScript, '');
        const authoredUiSourceCode =
            project.createUISourceCode(authoredUrl, Common.ResourceType.resourceTypes.SourceMapScript);
        project.addUISourceCodeWithProvider(authoredUiSourceCode, authoredContentProvider,
                                            new Workspace.UISourceCode.UISourceCodeMetadata(null, null),
                                            'text/typescript');

        const navigatorView = createNavigatorView();
        navigatorView.enableAuthoredGrouping = true;
        await navigatorView.updateComplete;

        const authoredNode = findTreeNode(navigatorView.rootNode, node => node.title === 'Authored');
        assert.exists(authoredNode);
        assert.isTrue(navigatorView.isNodeExpanded(authoredNode));
        navigatorView.collapseNode(authoredNode);
        await navigatorView.updateComplete;
        assert.isFalse(navigatorView.isNodeExpanded(authoredNode));

        const justMyCodeSetting = Common.Settings.Settings.instance().resolve(
            SettingsUI.SourcesSettings.navigatorJustMyCodeSettingDescriptor);
        justMyCodeSetting.set(!justMyCodeSetting.get());
        await navigatorView.updateComplete;

        const regroupedAuthored = findTreeNode(navigatorView.rootNode, node => node.title === 'Authored');
        assert.exists(regroupedAuthored);
        assert.isFalse(navigatorView.isNodeExpanded(regroupedAuthored));
      } finally {
        groupByAuthoredSetting.set(false);
        project.removeProject();
      }
    });

    it('tracks resize on navigator tree items for visual logging', async () => {
      const mainFrame = await getMainFrame(target);
      const {project} =
          addResourceAndUISourceCode(urlString`https://example.com/app.js`, mainFrame, '', 'text/javascript');
      try {
        const navigatorView = createNavigatorView();
        await navigatorView.updateComplete;

        for (const title of ['example.com', 'app.js']) {
          const treeElement = getTreeElement(navigatorView, title);
          const jslog = treeElement.listItemElement.getAttribute('jslog') ?? '';
          assert.include(jslog, 'TreeItem');
          assert.include(jslog, 'resize');
        }
      } finally {
        project.removeProject();
      }
    });
  });
});
