// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Breakpoints from '../../models/breakpoints/breakpoints.js';
import * as Persistence from '../../models/persistence/persistence.js';
import * as Workspace from '../../models/workspace/workspace.js';
import {assertNoAxeViolations, getAxeViolations} from '../../testing/AxeHelpers.js';
import {assertScreenshot, raf, renderElementIntoDOM, setTestUniverseForWidgets} from '../../testing/DOMHelpers.js';
import {setupActionRegistry, setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {dispatchEvent} from '../../testing/MockConnection.js';
import {MockDebuggerBackend} from '../../testing/MockScopeChain.js';
import {
  FRAME,
  getEffectivePayload,
  getInitializedResourceTreeModel,
  getMainFrame,
  MAIN_FRAME_ID,
} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {beforeEachWithTeardown} from '../../testing/TestTeardown.js';
import {
  createContentProviderUISourceCodes,
  createFileSystemUISourceCode,
} from '../../testing/UISourceCodeHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Snippets from '../snippets/snippets.js';

import * as Sources from './sources.js';

const {urlString} = Platform.DevToolsPath;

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

function getTreeElementTitle(element: UI.TreeOutline.TreeElement|null|undefined): string {
  if (!element) {
    return '';
  }
  if (typeof element.title === 'string' && element.title.length > 0) {
    return element.title;
  }
  const titleElement = element.titleElement as Element | undefined;
  const treeElementTitle = titleElement?.querySelector?.('.tree-element-title');
  const dataTitle = treeElementTitle?.getAttribute('data-title') || element.listItemElement?.getAttribute('data-title');
  if (dataTitle) {
    return dataTitle;
  }
  if (treeElementTitle?.textContent) {
    return treeElementTitle.textContent;
  }
  return element.titleElement?.textContent ?? '';
}

function getTreeElementTooltip(element: UI.TreeOutline.TreeElement|null|undefined): string {
  if (!element) {
    return '';
  }
  return element.tooltip || element.listItemElement.querySelector('[title]')?.getAttribute('title') || '';
}

async function expandTree(navigatorView: Sources.NavigatorView.NavigatorView,
                          tree: UI.TreeOutline.TreeViewElement): Promise<void> {
  function findUnexpanded(element: UI.TreeOutline.TreeElement): UI.TreeOutline.TreeElement|null {
    if (element.isExpandable() && !element.expanded) {
      return element;
    }
    for (const child of element.children()) {
      const found = findUnexpanded(child);
      if (found) {
        return found;
      }
    }
    return null;
  }
  while (true) {
    const next = findUnexpanded(getTreeOutline(navigatorView).rootElement());
    if (!next) {
      break;
    }
    next.expand();
    await navigatorView.updateComplete;
    tree.flushPendingUpdatesForTesting();
    await raf();
  }
}

describe('NetworkNavigatorView', () => {
  setupRuntimeHooks();
  setupLocaleHooks();
  let workspace: Workspace.Workspace.WorkspaceImpl;
  let backend: MockDebuggerBackend;

  beforeEach(async () => {
    backend = new MockDebuggerBackend();
    workspace = backend.universe.workspace;
    const targetManager = backend.universe.targetManager;

    const actionRegistryInstance = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});

    sinon.stub(Workspace.Workspace.WorkspaceImpl, 'instance').returns(workspace);
    sinon.stub(SDK.TargetManager.TargetManager, 'instance').returns(targetManager);
    sinon.stub(Workspace.IgnoreListManager.IgnoreListManager, 'instance').returns(backend.universe.ignoreListManager);
    sinon.stub(Common.Settings.Settings, 'instance').returns(backend.universe.settings);

    sinon.stub(Persistence.Persistence.PersistenceImpl, 'instance').returns(backend.universe.persistence);
    sinon.stub(Persistence.NetworkPersistenceManager.NetworkPersistenceManager, 'instance')
        .returns(backend.universe.networkPersistenceManager);
    UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry: actionRegistryInstance});
    setTestUniverseForWidgets(backend.universe);
  });

  async function createNetworkNavigatorView(): Promise<Sources.NavigatorView.NavigatorView> {
    const networkNavigatorView = Sources.SourcesNavigator.NetworkNavigatorView.instance({forceNew: true});
    renderElementIntoDOM(networkNavigatorView);
    await networkNavigatorView.updateComplete;
    const navigatorView =
        networkNavigatorView.children().find(child => child instanceof Sources.NavigatorView.NavigatorView);
    assert.exists(navigatorView);
    return navigatorView;
  }

  interface DumpedTreeNode {
    title: string;
    children?: DumpedTreeNode[];
  }

  async function dumpNavigatorTree(navigatorView: Sources.NavigatorView.NavigatorView): Promise<DumpedTreeNode[]> {
    await navigatorView.updateComplete;
    function findUnexpanded(element: UI.TreeOutline.TreeElement): UI.TreeOutline.TreeElement|null {
      if (element.isExpandable() && !element.expanded) {
        return element;
      }
      for (const child of element.children()) {
        const found = findUnexpanded(child);
        if (found) {
          return found;
        }
      }
      return null;
    }
    while (true) {
      const next = findUnexpanded(getTreeOutline(navigatorView).rootElement());
      if (!next) {
        break;
      }
      next.expand();
      await navigatorView.updateComplete;
    }
    function dumpElement(element: UI.TreeOutline.TreeElement): DumpedTreeNode {
      const node: DumpedTreeNode = {title: getTreeElementTitle(element)};
      const children = element.children();
      if (children.length > 0) {
        node.children = children.map(dumpElement);
      }
      return node;
    }
    return getTreeOutline(navigatorView).rootElement().children().map(dumpElement);
  }

  it('updates tree as multiple frames sharing resources attach and detach', async () => {
    sinon.stub(Bindings.NetworkProject.NetworkProjectManager, 'instance')
        .returns(backend.universe.networkProjectManager);
    void backend.universe.cssWorkspaceBinding;
    void backend.universe.debuggerWorkspaceBinding;

    const domain = '127.0.0.1:8000';
    const securityOrigin = `http://${domain}`;
    const inspectedPageFolder = 'devtools/resources';
    const frameFolder = 'devtools/bindings/resources';
    const inspectedPageUrl = urlString`${securityOrigin}/${inspectedPageFolder}/inspected-page.html`;
    const magicFrameUrl = urlString`${securityOrigin}/${frameFolder}/magic-frame.html`;
    const magicScriptUrl = urlString`${securityOrigin}/${frameFolder}/magic-script.js`;
    const magicStyleUrl = urlString`${securityOrigin}/${frameFolder}/magic-style.css`;

    backend.cdpConnection.setSuccessHandler('Page.getResourceTree',
                                            () => ({
                                              frameTree: {
                                                frame: getEffectivePayload(MAIN_FRAME_ID, FRAME, {
                                                  loaderId: 'main-loader' as Protocol.Network.LoaderId,
                                                  url: inspectedPageUrl,
                                                  secureContextType: Protocol.Page.SecureContextType.SecureLocalhost,
                                                }),
                                                resources: [],
                                              },
                                            }));

    const target = backend.createTarget();
    await getInitializedResourceTreeModel(target);

    const navigatorView = await createNetworkNavigatorView();
    const expectedTopNode = (childFrames: DumpedTreeNode[] = []): DumpedTreeNode => ({
      title: 'top',
      children: [
        {
          title: domain,
          children: [{
            title: inspectedPageFolder,
            children: [{title: 'inspected-page.html'}],
          }],
        },
        ...childFrames,
      ],
    });
    assert.deepEqual(await dumpNavigatorTree(navigatorView), [expectedTopNode()]);

    async function attachMagicFrame(frameId: Protocol.Page.FrameId, executionContextId: number,
                                    styleSheetId: Protocol.DOM.StyleSheetId): Promise<void> {
      backend.cdpConnection.dispatchEvent(
          'Page.frameAttached',
          {frameId, parentFrameId: MAIN_FRAME_ID},
          target.sessionId,
      );
      backend.cdpConnection.dispatchEvent('Page.frameNavigated', {
        frame: getEffectivePayload(
            frameId,
            FRAME,
            {
              parentId: MAIN_FRAME_ID,
              loaderId: `${frameId}-loader` as Protocol.Network.LoaderId,
              name: frameId,
              url: magicFrameUrl,
              secureContextType: Protocol.Page.SecureContextType.SecureLocalhost,
            },
            ),
        type: Protocol.Page.NavigationType.Navigation,
      },
                                          target.sessionId);
      backend.cdpConnection.dispatchEvent('Runtime.executionContextCreated', {
        context: {
          id: executionContextId as Protocol.Runtime.ExecutionContextId,
          origin: securityOrigin,
          name: '',
          uniqueId: `ctx-${frameId}`,
          auxData: {isDefault: true, type: 'default', frameId},
        },
      },
                                          target.sessionId);
      await backend.addScript(target, {
        url: magicScriptUrl,
        content: 'console.log(\'magic script loaded\');',
        executionContextId,
        hasSourceURL: false,
      },
                              null);
      backend.cdpConnection.dispatchEvent('CSS.styleSheetAdded', {
        header: {
          styleSheetId,
          frameId,
          sourceURL: magicStyleUrl,
          origin: Protocol.CSS.StyleSheetOrigin.Regular,
          title: '',
          disabled: false,
          isInline: false,
          isMutable: false,
          isConstructed: false,
          loadingFailed: false,
          startLine: 0,
          startColumn: 0,
          endLine: 0,
          endColumn: 0,
          length: 0,
        },
      },
                                          target.sessionId);
    }

    function detachMagicFrame(frameId: Protocol.Page.FrameId, executionContextId: number,
                              styleSheetId: Protocol.DOM.StyleSheetId): void {
      backend.cdpConnection.dispatchEvent('Runtime.executionContextDestroyed', {
        executionContextId: executionContextId as Protocol.Runtime.ExecutionContextId,
        executionContextUniqueId: `ctx-${frameId}`,
      },
                                          target.sessionId);
      backend.cdpConnection.dispatchEvent('CSS.styleSheetRemoved', {styleSheetId}, target.sessionId);
      backend.cdpConnection.dispatchEvent('Page.frameDetached', {
        frameId,
        reason: Protocol.Page.FrameDetachedEventReason.Remove,
      },
                                          target.sessionId);
    }

    const expectedMagicFrameNode = (frameId: string): DumpedTreeNode => ({
      title: `${frameId} (magic-frame.html)`,
      children: [{
        title: domain,
        children: [{
          title: frameFolder,
          children: [
            {title: 'magic-frame.html'},
            {title: 'magic-script.js'},
            {title: 'magic-style.css'},
          ],
        }],
      }],
    });

    const frame1 = 'frame1' as Protocol.Page.FrameId;
    const frame2 = 'frame2' as Protocol.Page.FrameId;
    const style1 = 'style1' as Protocol.DOM.StyleSheetId;
    const style2 = 'style2' as Protocol.DOM.StyleSheetId;

    await attachMagicFrame(frame1, 2, style1);
    await attachMagicFrame(frame2, 3, style2);
    assert.deepEqual(await dumpNavigatorTree(navigatorView),
                     [expectedTopNode([expectedMagicFrameNode('frame1'), expectedMagicFrameNode('frame2')])]);

    detachMagicFrame(frame1, 2, style1);
    assert.deepEqual(await dumpNavigatorTree(navigatorView), [expectedTopNode([expectedMagicFrameNode('frame2')])]);

    detachMagicFrame(frame2, 3, style2);
    assert.deepEqual(await dumpNavigatorTree(navigatorView), [expectedTopNode()]);
  });

  it('updates tree when an attached frame navigates', async () => {
    sinon.stub(Bindings.NetworkProject.NetworkProjectManager, 'instance')
        .returns(backend.universe.networkProjectManager);
    void backend.universe.cssWorkspaceBinding;
    void backend.universe.debuggerWorkspaceBinding;

    const domain = '127.0.0.1:8000';
    const securityOrigin = `http://${domain}`;
    const inspectedPageFolder = 'devtools/resources';
    const magicFrameFolder = 'devtools/bindings/resources';
    const emptyFrameFolder = 'devtools/bindings/resource';
    const inspectedPageUrl = urlString`${securityOrigin}/${inspectedPageFolder}/inspected-page.html`;
    const magicFrameUrl = urlString`${securityOrigin}/${magicFrameFolder}/magic-frame.html`;
    const magicScriptUrl = urlString`${securityOrigin}/${magicFrameFolder}/magic-script.js`;
    const magicStyleUrl = urlString`${securityOrigin}/${magicFrameFolder}/magic-style.css`;
    const emptyFrameUrl = urlString`${securityOrigin}/${emptyFrameFolder}/empty-frame.html`;
    const frameId = 'frame' as Protocol.Page.FrameId;
    const styleSheetId = 'style-1' as Protocol.DOM.StyleSheetId;
    const executionContextId = 2;

    backend.cdpConnection.setSuccessHandler('Page.getResourceTree',
                                            () => ({
                                              frameTree: {
                                                frame: getEffectivePayload(MAIN_FRAME_ID, FRAME, {
                                                  loaderId: 'main-loader' as Protocol.Network.LoaderId,
                                                  url: inspectedPageUrl,
                                                  secureContextType: Protocol.Page.SecureContextType.SecureLocalhost,
                                                }),
                                                resources: [],
                                              },
                                            }));

    const target = backend.createTarget();
    await getInitializedResourceTreeModel(target);
    const navigatorView = await createNetworkNavigatorView();

    const expectedTopNode = (childFrames: DumpedTreeNode[] = []): DumpedTreeNode => ({
      title: 'top',
      children: [
        {
          title: domain,
          children: [{
            title: inspectedPageFolder,
            children: [{title: 'inspected-page.html'}],
          }],
        },
        ...childFrames,
      ],
    });

    assert.deepEqual(await dumpNavigatorTree(navigatorView), [expectedTopNode()]);

    backend.cdpConnection.dispatchEvent(
        'Page.frameAttached',
        {frameId, parentFrameId: MAIN_FRAME_ID},
        target.sessionId,
    );
    backend.cdpConnection.dispatchEvent(
        'Page.frameNavigated',
        {
          frame: getEffectivePayload(frameId, FRAME, {
            parentId: MAIN_FRAME_ID,
            loaderId: 'frame-loader-1' as Protocol.Network.LoaderId,
            name: 'frame',
            url: magicFrameUrl,
            secureContextType: Protocol.Page.SecureContextType.SecureLocalhost,
          }),
          type: Protocol.Page.NavigationType.Navigation,
        },
        target.sessionId,
    );
    backend.cdpConnection.dispatchEvent(
        'Runtime.executionContextCreated',
        {
          context: {
            id: executionContextId as Protocol.Runtime.ExecutionContextId,
            origin: securityOrigin,
            name: '',
            uniqueId: 'ctx-frame-1',
            auxData: {isDefault: true, type: 'default', frameId},
          },
        },
        target.sessionId,
    );
    await backend.addScript(target, {
      url: magicScriptUrl,
      content: 'console.log(\'magic script loaded\');',
      executionContextId,
      hasSourceURL: false,
    },
                            null);
    backend.cdpConnection.dispatchEvent(
        'CSS.styleSheetAdded',
        {
          header: {
            styleSheetId,
            frameId,
            sourceURL: magicStyleUrl,
            origin: Protocol.CSS.StyleSheetOrigin.Regular,
            title: '',
            disabled: false,
            isInline: false,
            isMutable: false,
            isConstructed: false,
            loadingFailed: false,
            startLine: 0,
            startColumn: 0,
            endLine: 0,
            endColumn: 0,
            length: 0,
          },
        },
        target.sessionId,
    );

    assert.deepEqual(await dumpNavigatorTree(navigatorView), [expectedTopNode([{
                       title: 'frame (magic-frame.html)',
                       children: [{
                         title: domain,
                         children: [{
                           title: magicFrameFolder,
                           children: [
                             {title: 'magic-frame.html'},
                             {title: 'magic-script.js'},
                             {title: 'magic-style.css'},
                           ],
                         }],
                       }],
                     }])]);

    backend.cdpConnection.dispatchEvent(
        'Runtime.executionContextDestroyed',
        {
          executionContextId: executionContextId as Protocol.Runtime.ExecutionContextId,
          executionContextUniqueId: 'ctx-frame-1',
        },
        target.sessionId,
    );
    backend.cdpConnection.dispatchEvent('CSS.styleSheetRemoved', {styleSheetId}, target.sessionId);
    backend.cdpConnection.dispatchEvent(
        'Page.frameNavigated',
        {
          frame: getEffectivePayload(frameId, FRAME, {
            parentId: MAIN_FRAME_ID,
            loaderId: 'frame-loader-2' as Protocol.Network.LoaderId,
            name: 'frame',
            url: emptyFrameUrl,
            secureContextType: Protocol.Page.SecureContextType.SecureLocalhost,
          }),
          type: Protocol.Page.NavigationType.Navigation,
        },
        target.sessionId,
    );

    assert.deepEqual(await dumpNavigatorTree(navigatorView), [expectedTopNode([{
                       title: 'frame (empty-frame.html)',
                       children: [{
                         title: domain,
                         children: [{
                           title: emptyFrameFolder,
                           children: [{title: 'empty-frame.html'}],
                         }],
                       }],
                     }])]);
  });

  it('retains shared Shadow DOM stylesheets until the last shadow host detaches', async () => {
    sinon.stub(Bindings.NetworkProject.NetworkProjectManager, 'instance')
        .returns(backend.universe.networkProjectManager);
    void backend.universe.cssWorkspaceBinding;
    void backend.universe.debuggerWorkspaceBinding;

    const domain = '127.0.0.1:8000';
    const securityOrigin = `http://${domain}`;
    const inspectedPageFolder = 'devtools/resources';
    const bindingsResourcesFolder = 'devtools/bindings/resources';
    const inspectedPageUrl = urlString`${securityOrigin}/${inspectedPageFolder}/inspected-page.html`;
    const rawStyleSourceUrl = urlString`sourcemap-style.css`;
    const styleSourceMapUrl = urlString`${securityOrigin}/${bindingsResourcesFolder}/sourcemap-style.css.map`;
    const styleSourceMap: SDK.SourceMap.SourceMapV3 = {
      version: 3,
      file: 'sourcemap-style.css',
      sourceRoot: '',
      sources: ['sourcemap-sass.scss'],
      names: [],
      mappings: 'AAAA',
    };
    const inlineStyleContent = `div {
    color: blue;
}
/*# sourceURL=${rawStyleSourceUrl} */
/*# sourceMappingURL=${styleSourceMapUrl} */
`;
    const rawScriptSourceUrl = urlString`sourcemap-script.js`;
    const scriptSourceMapUrl = urlString`${securityOrigin}/${bindingsResourcesFolder}/sourcemap-script.js.map`;
    const scriptSourceMap: SDK.SourceMap.SourceMapV3 = {
      version: 3,
      file: 'sourcemap-script.js',
      sourceRoot: '',
      sources: ['sourcemap-typescript.ts'],
      names: [],
      mappings: 'AAAA',
    };
    const inlineScriptContent = `window.foo = console.log.bind(console, 'foo');
//# sourceURL=${rawScriptSourceUrl}
//# sourceMappingURL=${scriptSourceMapUrl}`;

    const {pageResourceLoader} = backend.universe;
    const loadResource = pageResourceLoader.loadResource.bind(pageResourceLoader);
    sinon.stub(pageResourceLoader, 'loadResource').callsFake(async (url, initiator) => {
      if (url === styleSourceMapUrl) {
        return {content: JSON.stringify(styleSourceMap)};
      }
      return await loadResource(url, initiator);
    });

    backend.cdpConnection.setSuccessHandler(
        'Page.getResourceTree',
        () => ({
          frameTree: {
            frame: getEffectivePayload(MAIN_FRAME_ID, FRAME, {
              loaderId: 'main-loader' as Protocol.Network.LoaderId,
              url: inspectedPageUrl,
              secureContextType: Protocol.Page.SecureContextType.SecureLocalhost,
            }),
            resources: [],
          },
        }),
    );

    const target = backend.createTarget();
    await getInitializedResourceTreeModel(target);
    backend.cdpConnection.dispatchEvent(
        'Runtime.executionContextCreated',
        {
          context: {
            id: 1 as Protocol.Runtime.ExecutionContextId,
            origin: securityOrigin,
            name: '',
            uniqueId: 'ctx-main',
            auxData: {isDefault: true, type: 'default', frameId: MAIN_FRAME_ID},
          },
        },
        target.sessionId,
    );

    const cssModel = target.model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const cssSourceMapManager = cssModel.sourceMapManager();
    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(debuggerModel);

    const navigatorView = await createNetworkNavigatorView();
    assert.deepEqual(await dumpNavigatorTree(navigatorView), [
      {
        title: 'top',
        children: [
          {
            title: domain,
            children: [
              {
                title: inspectedPageFolder,
                children: [{title: 'inspected-page.html'}],
              },
            ],
          },
        ],
      },
    ]);

    function waitForCssSourceMapEvent(
        eventType: SDK.SourceMapManager.Events.SourceMapAttached|SDK.SourceMapManager.Events.SourceMapDetached,
        styleSheetId: Protocol.DOM.StyleSheetId,
        ): Promise<void> {
      return new Promise<void>(resolve => {
        const listener = cssSourceMapManager.addEventListener(
            eventType,
            event => {
              if (event.data.client.id === styleSheetId) {
                Common.EventTarget.removeEventListeners([listener]);
                resolve();
              }
            },
        );
      });
    }

    function findTreeElementByTitle(
        element: UI.TreeOutline.TreeElement,
        title: string,
        ): UI.TreeOutline.TreeElement|undefined {
      if (getTreeElementTitle(element) === title) {
        return element;
      }
      for (const child of element.children()) {
        const match = findTreeElementByTitle(child, title);
        if (match) {
          return match;
        }
      }
      return undefined;
    }

    async function attachShadowDomResources(styleSheetId: Protocol.DOM.StyleSheetId): Promise<void> {
      const cssSourceMapAttached = waitForCssSourceMapEvent(
          SDK.SourceMapManager.Events.SourceMapAttached,
          styleSheetId,
      );
      backend.cdpConnection.dispatchEvent(
          'CSS.styleSheetAdded',
          {
            header: {
              styleSheetId,
              frameId: MAIN_FRAME_ID,
              sourceURL: rawStyleSourceUrl,
              origin: Protocol.CSS.StyleSheetOrigin.Regular,
              title: '',
              disabled: false,
              isInline: true,
              isMutable: false,
              isConstructed: false,
              loadingFailed: false,
              startLine: 0,
              startColumn: 0,
              endLine: 4,
              endColumn: 0,
              length: inlineStyleContent.length,
              hasSourceURL: true,
              sourceMapURL: styleSourceMapUrl,
            },
          },
          target.sessionId,
      );
      await Promise.all([
        cssSourceMapAttached,
        backend.addScript(
            target,
            {
              url: rawScriptSourceUrl,
              content: inlineScriptContent,
              hasSourceURL: true,
              embedderName: inspectedPageUrl,
              executionContextId: 1,
            },
            {
              url: scriptSourceMapUrl,
              content: scriptSourceMap,
            },
            ),
      ]);
      await backend.universe.cssWorkspaceBinding.pendingLiveLocationChangesPromise();
    }

    async function detachShadowDomResources(styleSheetId: Protocol.DOM.StyleSheetId): Promise<void> {
      const cssSourceMapDetached = waitForCssSourceMapEvent(
          SDK.SourceMapManager.Events.SourceMapDetached,
          styleSheetId,
      );
      backend.cdpConnection.dispatchEvent('CSS.styleSheetRemoved', {styleSheetId}, target.sessionId);
      await cssSourceMapDetached;
      await backend.universe.cssWorkspaceBinding.pendingLiveLocationChangesPromise();
    }

    const expectedShadowAttachedTree: DumpedTreeNode[] = [
      {
        title: 'top',
        children: [
          {
            title: domain,
            children: [
              {
                title: 'devtools',
                children: [
                  {
                    title: 'bindings/resources',
                    children: [
                      {title: 'sourcemap-typescript.ts'},
                      {title: 'sourcemap-sass.scss'},
                    ],
                  },
                  {
                    title: 'resources',
                    children: [
                      {title: 'inspected-page.html'},
                      {title: 'sourcemap-script.js'},
                    ],
                  },
                ],
              },
            ],
          },
          {
            title: '(no domain)',
            children: [{title: 'sourcemap-style.css'}],
          },
        ],
      },
    ];

    const style1 = 'shadow1-style' as Protocol.DOM.StyleSheetId;
    const style2 = 'shadow2-style' as Protocol.DOM.StyleSheetId;

    await attachShadowDomResources(style1);
    assert.deepEqual(await dumpNavigatorTree(navigatorView), expectedShadowAttachedTree);

    const rootElement = getTreeOutline(navigatorView).rootElement();
    const tsNode = findTreeElementByTitle(rootElement, 'sourcemap-typescript.ts');
    assert.exists(tsNode);
    assert.strictEqual(getTreeElementTooltip(tsNode), 'sourcemap-typescript.ts (from source map)');
    const scssNode = findTreeElementByTitle(rootElement, 'sourcemap-sass.scss');
    assert.exists(scssNode);
    assert.strictEqual(getTreeElementTooltip(scssNode), 'sourcemap-sass.scss (from source map)');
    const styleNode = findTreeElementByTitle(rootElement, 'sourcemap-style.css');
    assert.exists(styleNode);
    assert.strictEqual(getTreeElementTooltip(styleNode), 'sourcemap-style.css');

    await attachShadowDomResources(style2);
    assert.deepEqual(await dumpNavigatorTree(navigatorView), expectedShadowAttachedTree);

    await detachShadowDomResources(style1);
    assert.deepEqual(await dumpNavigatorTree(navigatorView), expectedShadowAttachedTree);

    await detachShadowDomResources(style2);
    assert.deepEqual(await dumpNavigatorTree(navigatorView), [
      {
        title: 'top',
        children: [
          {
            title: domain,
            children: [
              {
                title: 'devtools',
                children: [
                  {
                    title: 'bindings/resources',
                    children: [{title: 'sourcemap-typescript.ts'}],
                  },
                  {
                    title: 'resources',
                    children: [
                      {title: 'inspected-page.html'},
                      {title: 'sourcemap-script.js'},
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ]);

    await Promise.all([
      cssSourceMapManager.waitForSourceMapsProcessedForTest(),
      debuggerModel.sourceMapManager().waitForSourceMapsProcessedForTest(),
    ]);
  });

  describe('reveals main target', () => {
    let tabTarget: SDK.Target.Target;
    let target: SDK.Target.Target;
    let project: Bindings.ContentProviderBasedProject.ContentProviderBasedProject;

    beforeEach(async () => {
      tabTarget = backend.createTarget({type: SDK.Target.Type.TAB});
      backend.createTarget({parentTarget: tabTarget, subtype: 'prerender'});
      target = backend.createTarget({parentTarget: tabTarget});
      ({project} = createContentProviderUISourceCodes({
         items: [
           {url: urlString`http://example.com/`, mimeType: 'text/html'},
           {url: urlString`http://example.com/favicon.ico`, mimeType: 'image/x-icon'},
           {url: urlString`http://example.com/gtm.js`, mimeType: 'application/javascript'},
         ],
         projectType: Workspace.Workspace.projectTypes.Network,
         target,
       }));
    });

    afterEach(() => {
      Workspace.Workspace.WorkspaceImpl.instance().removeProject(project);
    });

    it('shows folder with scripts requests', async () => {
      const {project} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`http://example.com/script.js`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.Script,
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        target,
      });

      const navigatorView = await createNetworkNavigatorView();
      const rootElement = getTreeOutline(navigatorView).rootElement();
      const folder = rootElement.firstChild();
      const file = folder?.firstChild();

      assert.strictEqual(getTreeElementTitle(folder), 'example.com');
      assert.strictEqual(getTreeElementTitle(file), 'script.js');

      project.removeProject();
    });

    it('does not show Fetch and XHR requests', async () => {
      const {project} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`http://example.com/list-xhr.json`,
            mimeType: 'application/json',
            resourceType: Common.ResourceType.resourceTypes.XHR,
          },
          {
            url: urlString`http://example.com/list-fetch.json`,
            mimeType: 'application/json',
            resourceType: Common.ResourceType.resourceTypes.Fetch,
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        target,
      });

      const navigatorView = await createNetworkNavigatorView();
      const rootElement = getTreeOutline(navigatorView).rootElement();
      assert.lengthOf(rootElement.children(), 0);

      project.removeProject();
    });

    it('reveals main frame target on navigation', async () => {
      const navigatorView = await createNetworkNavigatorView();

      const rootElement = getTreeOutline(navigatorView).rootElement();
      assert.strictEqual(rootElement.childCount(), 1);
      assert.strictEqual(rootElement.firstChild()?.childCount(), 3);
      assert.isFalse(rootElement.firstChild()?.expanded);
      assert.isTrue(rootElement.firstChild()?.selected);

      target.setInspectedURL(urlString`http://example.com/`);

      assert.isTrue(getTreeOutline(navigatorView).firstChild()?.expanded);
      assert.isTrue(getTreeOutline(navigatorView).firstChild()?.firstChild()?.selected);
    });

    it('reveals main frame target when added', async () => {
      target.setInspectedURL(urlString`http://example.com/`);
      const navigatorView = await createNetworkNavigatorView();

      const rootElement = getTreeOutline(navigatorView).rootElement();
      assert.strictEqual(rootElement.childCount(), 1);
      assert.strictEqual(rootElement.firstChild()?.childCount(), 3);
      assert.isTrue(getTreeOutline(navigatorView).firstChild()?.expanded);
      assert.isTrue(getTreeOutline(navigatorView).firstChild()?.firstChild()?.selected);
    });

    it('does not add inline style stylesheets without sourceURL as standalone items in NetworkNavigatorView',
       async () => {
         void backend.universe.cssWorkspaceBinding;

         const frameId = 'main-frame-id' as Protocol.Page.FrameId;
         dispatchEvent(target, 'CSS.styleSheetAdded', {
           header: {
             styleSheetId: 'inline-sheet' as Protocol.DOM.StyleSheetId,
             frameId,
             sourceURL: 'http://example.com/',
             origin: Protocol.CSS.StyleSheetOrigin.Regular,
             title: '',
             disabled: false,
             isInline: true,
             isMutable: false,
             isConstructed: false,
             startLine: 4,
             startColumn: 8,
             length: 25,
             endLine: 4,
             endColumn: 33,
             hasSourceURL: false,
           },
         });
         dispatchEvent(target, 'CSS.styleSheetAdded', {
           header: {
             styleSheetId: 'external-sheet' as Protocol.DOM.StyleSheetId,
             frameId,
             sourceURL: 'http://example.com/external.css',
             origin: Protocol.CSS.StyleSheetOrigin.Regular,
             title: '',
             disabled: false,
             isInline: false,
             isMutable: false,
             isConstructed: false,
             startLine: 0,
             startColumn: 0,
             length: 40,
             endLine: 2,
             endColumn: 0,
             hasSourceURL: false,
           },
         });

         const navigatorView = await createNetworkNavigatorView();
         const rootElement = getTreeOutline(navigatorView).rootElement();
         const exampleComNode = rootElement.firstChild();
         assert.exists(exampleComNode);

         const childTitles = exampleComNode.children().map(child => getTreeElementTitle(child));
         assert.include(childTitles, 'external.css');
         assert.lengthOf(childTitles.filter(title => title === '(index)'), 1);
         assert.deepEqual(childTitles, ['(index)', 'gtm.js', 'external.css', 'favicon.ico']);
       });
  });

  it('updates in scope change', async () => {
    const target = backend.createTarget();
    const {project} = createContentProviderUISourceCodes({
      items: [
        {url: urlString`http://example.com/`, mimeType: 'text/html'},
        {url: urlString`http://example.com/favicon.ico`, mimeType: 'image/x-icon'},
        {url: urlString`http://example.com/gtm.js`, mimeType: 'application/javascript'},
      ],
      projectId: 'project',
      projectType: Workspace.Workspace.projectTypes.Network,
      target,
    });
    const anotherTarget = backend.createTarget();
    const {project: anotherProject} = createContentProviderUISourceCodes({
      items: [
        {url: urlString`http://example.org/`, mimeType: 'text/html'},
        {url: urlString`http://example.org/background.bmp`, mimeType: 'image/x-icon'},
      ],
      projectId: 'anotherProject',
      projectType: Workspace.Workspace.projectTypes.Network,
      target: anotherTarget,
    });

    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const navigatorView = await createNetworkNavigatorView();

    let rootElement = getTreeOutline(navigatorView).rootElement();
    assert.strictEqual(rootElement.childCount(), 1);
    assert.strictEqual(rootElement.firstChild()?.childCount(), 3);
    assert.deepEqual(rootElement.firstChild()?.children().map(i => getTreeElementTitle(i)),
                     ['(index)', 'gtm.js', 'favicon.ico']);

    SDK.TargetManager.TargetManager.instance().setScopeTarget(anotherTarget);

    rootElement = getTreeOutline(navigatorView).rootElement();
    assert.strictEqual(rootElement.childCount(), 1);
    assert.strictEqual(rootElement.firstChild()?.childCount(), 2);
    assert.deepEqual(rootElement.firstChild()?.children().map(i => getTreeElementTitle(i)),
                     ['(index)', 'background.bmp']);

    project.removeProject();
    anotherProject.removeProject();
    anotherTarget.dispose('test');
    target.dispose('test');
  });

  describe('removing source codes selection throttling', () => {
    let target: SDK.Target.Target;

    beforeEach(() => {
      target = backend.createTarget();
    });

    it('selects just once when removing multiple sibling source codes', async () => {
      const {project} = createContentProviderUISourceCodes({
        items: [
          {url: urlString`http://example.com/a.js`, mimeType: 'application/javascript'},
          {url: urlString`http://example.com/b.js`, mimeType: 'application/javascript'},
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        target,
      });
      const {project: otherProject} = createContentProviderUISourceCodes({
        items: [
          {url: urlString`http://example.com/c.js`, mimeType: 'application/javascript'},
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        projectId: 'other',
        target,
      });

      const navigatorView = await createNetworkNavigatorView();
      const rootElement = getTreeOutline(navigatorView).rootElement();
      const exampleComNode = rootElement.firstChild();
      assert.exists(exampleComNode);
      const nodeA = exampleComNode.childAt(0);
      const nodeB = exampleComNode.childAt(1);
      const nodeC = exampleComNode.childAt(2);
      assert.exists(nodeA);
      assert.exists(nodeB);
      assert.exists(nodeC);

      // Select the 'http://example.com/a.js' node. Remove the project with a.js and b.js and verify
      // that the selection is moved from 'a.js' to 'c.js', without temporarily selecting 'b.js'.
      nodeA.select();

      const nodeBSelectSpy = sinon.spy(nodeB, 'select');
      const nodeCSelectSpy = sinon.spy(nodeC, 'select');

      project.removeProject();
      await navigatorView.updateComplete;
      getTreeOutline(navigatorView);

      sinon.assert.notCalled(nodeBSelectSpy);
      sinon.assert.called(nodeCSelectSpy);

      otherProject.removeProject();
    });

    it('does not select siblings or removed parent when removing all children', async () => {
      const {project} = createContentProviderUISourceCodes({
        items: [
          {url: urlString`http://example.com/a.js`, mimeType: 'application/javascript'},
          {url: urlString`http://example.com/b.js`, mimeType: 'application/javascript'},
          {url: urlString`http://example.com/c.js`, mimeType: 'application/javascript'},
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        target,
      });

      const navigatorView = await createNetworkNavigatorView();
      let rootElement = getTreeOutline(navigatorView).rootElement();
      const nodeExampleCom = rootElement.firstChild();
      assert.exists(nodeExampleCom);
      const nodeA = nodeExampleCom.childAt(0);
      const nodeB = nodeExampleCom.childAt(1);
      const nodeC = nodeExampleCom.childAt(2);
      assert.exists(nodeA);
      assert.exists(nodeB);
      assert.exists(nodeC);

      // Select the 'http://example.com/a.js' node. Remove all the source code nodes and check that selection
      // is not propagated forward to the siblings as we remove them.
      nodeA.select();

      const nodeBSelectSpy = sinon.spy(nodeB, 'select');
      const nodeCSelectSpy = sinon.spy(nodeC, 'select');
      const nodeExampleComSelectSpy = sinon.spy(nodeExampleCom, 'select');

      project.removeProject();
      await navigatorView.updateComplete;
      rootElement = getTreeOutline(navigatorView).rootElement();

      sinon.assert.notCalled(nodeBSelectSpy);
      sinon.assert.notCalled(nodeCSelectSpy);
      sinon.assert.notCalled(nodeExampleComSelectSpy);

      // Note that when all children and their empty example.com parent are removed together in a single
      // declarative <devtools-tree> update, neither the removed siblings nor the removed example.com parent
      // are transiently selected.
      assert.strictEqual(rootElement.childCount(), 0);
    });

    it('selects sibling after removing folder children', async () => {
      const {project} = createContentProviderUISourceCodes({
        items: [
          {url: urlString`http://example.com/d/a.js`, mimeType: 'application/javascript'},
          {url: urlString`http://example.com/d/b.js`, mimeType: 'application/javascript'},
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        target,
      });
      const {project: otherProject} = createContentProviderUISourceCodes({
        items: [
          {url: urlString`http://example.com/c.js`, mimeType: 'application/javascript'},
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        projectId: 'other',
        target,
      });

      const navigatorView = await createNetworkNavigatorView();
      const rootElement = getTreeOutline(navigatorView).rootElement();
      const exampleComNode = rootElement.firstChild();
      assert.exists(exampleComNode);
      const nodeD = exampleComNode.childAt(0);
      assert.exists(nodeD);
      await nodeD.expand();
      await navigatorView.updateComplete;
      getTreeOutline(navigatorView);
      const nodeA = nodeD.childAt(0);
      const nodeB = nodeD.childAt(1);
      const nodeC = exampleComNode.childAt(1);
      assert.exists(nodeA);
      assert.exists(nodeB);
      assert.exists(nodeC);

      // Select the 'http://example.com/a.js' node.
      nodeA.select();

      const nodeBSelectSpy = sinon.spy(nodeB, 'select');
      const nodeCSelectSpy = sinon.spy(nodeC, 'select');

      // Remove the project with the a.js and b.js nodes.
      project.removeProject();
      await navigatorView.updateComplete;
      getTreeOutline(navigatorView);

      // Let us check that we do not push the selection forward over node 'b.js'.
      // Instead, the selection will be pushed to 'c.js' (with an intermediate step at 'd').
      // (Ideally, it would move directly from 'a.js' to 'c.js', but we are currently only
      // optimizing away the moves to siblings.)
      sinon.assert.notCalled(nodeBSelectSpy);
      sinon.assert.called(nodeCSelectSpy);

      // Also note that the folder 'd' is removed. Let us make that explicit.
      assert.strictEqual(exampleComNode.childCount(), 1);
      assert.strictEqual(exampleComNode.childAt(0), nodeC);

      otherProject.removeProject();
    });

    it('selects sibling after removing individual folder children', async () => {
      const {project} = createContentProviderUISourceCodes({
        items: [
          {url: urlString`http://example.com/d/a.js`, mimeType: 'application/javascript'},
          {url: urlString`http://example.com/e/b.js`, mimeType: 'application/javascript'},
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        target,
      });
      const {project: otherProject} = createContentProviderUISourceCodes({
        items: [
          {url: urlString`http://example.com/c.js`, mimeType: 'application/javascript'},
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        projectId: 'other',
        target,
      });

      const navigatorView = await createNetworkNavigatorView();
      const rootElement = getTreeOutline(navigatorView).rootElement();
      const exampleComNode = rootElement.firstChild();
      assert.exists(exampleComNode);
      const nodeD = exampleComNode.childAt(0);
      const nodeE = exampleComNode.childAt(1);
      const nodeC = exampleComNode.childAt(2);
      assert.exists(nodeD);
      assert.exists(nodeE);
      await nodeD.expand();
      await nodeE.expand();
      await navigatorView.updateComplete;
      getTreeOutline(navigatorView);
      const nodeA = nodeD.childAt(0);
      const nodeB = nodeE.childAt(0);
      assert.exists(nodeA);
      assert.exists(nodeB);
      assert.exists(nodeC);

      // Select the 'http://example.com/a.js' node.
      nodeA.select();

      const nodeESelectSpy = sinon.spy(nodeE, 'select');
      const nodeBSelectSpy = sinon.spy(nodeB, 'select');
      const nodeCSelectSpy = sinon.spy(nodeC, 'select');

      // Remove a.js and b.js nodes. This will remove their nodes, including the containing folders.
      // The selection will be moved from 'a.js' to its parent (folder 'd') and when that gets removed,
      // it should move to 'c' rather being pushed forward to 'e'.
      project.removeProject();
      await navigatorView.updateComplete;
      getTreeOutline(navigatorView);

      sinon.assert.notCalled(nodeESelectSpy);
      sinon.assert.notCalled(nodeBSelectSpy);
      sinon.assert.called(nodeCSelectSpy);

      // Also note that nodeD and nodeE are removed. Let us make that explicit.
      assert.strictEqual(exampleComNode.childCount(), 1);
      assert.strictEqual(exampleComNode.childAt(0), nodeC);

      otherProject.removeProject();
    });

    it('selects just once when excution-context-destroyed event removes sibling source codes', async () => {
      dispatchEvent(target, 'Runtime.executionContextCreated', {
        context: {
          id: 2 as Protocol.Runtime.ExecutionContextId,
          origin: 'http://example.com',
          name: 'c2',
          uniqueId: 'c2',
          auxData: {
            frameId: 'f2',
          },
        },
      });

      await backend.addScript(
          target, {content: '42', url: 'http://example.com/a.js', executionContextId: 2, hasSourceURL: false}, null);
      await backend.addScript(
          target, {content: '42', url: 'http://example.com/b.js', executionContextId: 2, hasSourceURL: false}, null);
      await backend.addScript(target, {content: '42', url: 'http://example.com/c.js', hasSourceURL: false}, null);

      const navigatorView = await createNetworkNavigatorView();
      const rootElement = getTreeOutline(navigatorView).rootElement();
      const exampleComNode = rootElement.firstChild();
      assert.exists(exampleComNode);
      const nodeA = exampleComNode.childAt(0);
      const nodeB = exampleComNode.childAt(1);
      const nodeC = exampleComNode.childAt(2);
      assert.exists(nodeA);
      assert.exists(nodeB);
      assert.exists(nodeC);

      // Select the 'http://example.com/a.js' node. Remove the project with a.js and b.js and verify
      // that the selection is moved from 'a.js' to 'c.js', without temporarily selecting 'b.js'.
      nodeA.select();

      const nodeBSelectSpy = sinon.spy(nodeB, 'select');
      const nodeCSelectSpy = sinon.spy(nodeC, 'select');

      dispatchEvent(target, 'Runtime.executionContextDestroyed',
                    {executionContextId: 2 as Protocol.Runtime.ExecutionContextId, executionContextUniqueId: 'c2'});
      await navigatorView.updateComplete;
      getTreeOutline(navigatorView);

      sinon.assert.notCalled(nodeBSelectSpy);
      sinon.assert.called(nodeCSelectSpy);

      // Sanity check - we should have only one source now.
      assert.strictEqual(exampleComNode.childCount(), 1);
    });
  });

  describe('with ignore listing', () => {
    let target: SDK.Target.Target;
    let resolveFn: (() => void)|null = null;

    beforeEach(() => {
      backend.cdpConnection.setSuccessHandler('Debugger.setBlackboxPatterns', () => ({}));
      backend.cdpConnection.setSuccessHandler('Debugger.setBlackboxExecutionContexts', () => ({}));
      target = backend.createTarget();
      Workspace.IgnoreListManager.IgnoreListManager.instance().addChangeListener(() => {
        if (resolveFn) {
          resolveFn();
          resolveFn = null;
        }
      });
    });

    const updatePatternSetting = async (settingValue: Common.Settings.RegExpSettingItem[]) => {
      const setting =
          Common.Settings.Settings.instance().resolve(
              Workspace.IgnoreListManager.skipStackFramesPatternSettingDescriptor) as Common.Settings.RegExpSetting;
      const promise = new Promise<void>(resolve => {
        resolveFn = resolve;
      });
      setting.setAsArray(settingValue);
      void await promise;
    };
    const enableIgnoreListing = () => updatePatternSetting([{pattern: '-hidden', disabled: false}]);
    const disableIgnoreListing = () => updatePatternSetting([]);

    it('shows folder with only ignore listed content as ignore listed', async () => {
      await enableIgnoreListing();
      const {project} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`http://example.com/ignored/a/a-hidden.js`,
            mimeType: 'application/javascript',
          },
          {
            url: urlString`http://example.com/ignored/b/b-hidden.js`,
            mimeType: 'application/javascript',
          },
          {
            url: urlString`http://example.com/mixed/a/a-hidden.js`,
            mimeType: 'application/javascript',
          },
          {
            url: urlString`http://example.com/mixed/b/b.js`,
            mimeType: 'application/javascript',
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        target,
      });

      const navigatorView = await createNetworkNavigatorView();
      const rootElement = getTreeOutline(navigatorView).rootElement();
      const nodeExampleCom = rootElement.firstChild();
      const ignoredFolder = nodeExampleCom!.childAt(0);
      const mixedFolder = nodeExampleCom!.childAt(1);

      assert.strictEqual(getTreeElementTooltip(mixedFolder), 'mixed');
      assert.strictEqual(getTreeElementTooltip(ignoredFolder), 'ignored (ignore listed)');

      await disableIgnoreListing();
      project.removeProject();
    });

    it('updates folders when ignore listing rules change', async () => {
      const {project} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`http://example.com/ignored/a/a-hidden.js`,
            mimeType: 'application/javascript',
          },
          {
            url: urlString`http://example.com/ignored/b/b-hidden.js`,
            mimeType: 'application/javascript',
          },
          {
            url: urlString`http://example.com/mixed/a/a-hidden.js`,
            mimeType: 'application/javascript',
          },
          {
            url: urlString`http://example.com/mixed/b/b.js`,
            mimeType: 'application/javascript',
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        target,
      });

      const navigatorView = await createNetworkNavigatorView();
      const rootElement = getTreeOutline(navigatorView).rootElement();
      const nodeExampleCom = rootElement.firstChild();
      const ignoredFolder = nodeExampleCom!.childAt(0);
      const mixedFolder = nodeExampleCom!.childAt(1);

      assert.strictEqual(getTreeElementTooltip(mixedFolder), 'mixed');
      assert.strictEqual(getTreeElementTooltip(ignoredFolder), 'ignored');

      await enableIgnoreListing();
      await navigatorView.updateComplete;
      getTreeOutline(navigatorView);

      assert.strictEqual(getTreeElementTooltip(mixedFolder), 'mixed');
      assert.strictEqual(getTreeElementTooltip(ignoredFolder), 'ignored (ignore listed)');

      await disableIgnoreListing();
      await navigatorView.updateComplete;
      getTreeOutline(navigatorView);

      assert.strictEqual(getTreeElementTooltip(mixedFolder), 'mixed');
      assert.strictEqual(getTreeElementTooltip(ignoredFolder), 'ignored');

      project.removeProject();
    });

    it('updates folders when files are added or removed', async () => {
      await enableIgnoreListing();
      const {project} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`http://example.com/ignored/a/a-hidden.js`,
            mimeType: 'application/javascript',
          },
          {
            url: urlString`http://example.com/ignored/b/b-hidden.js`,
            mimeType: 'application/javascript',
          },
          {
            url: urlString`http://example.com/mixed/a/a-hidden.js`,
            mimeType: 'application/javascript',
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        target,
      });

      const navigatorView = await createNetworkNavigatorView();
      const rootElement = getTreeOutline(navigatorView).rootElement();
      const nodeExampleCom = rootElement.firstChild();
      const ignoredFolder = nodeExampleCom!.childAt(0);
      const mixedFolder = nodeExampleCom!.childAt(1);

      assert.strictEqual(getTreeElementTooltip(mixedFolder), 'mixed/a (ignore listed)');
      assert.strictEqual(getTreeElementTooltip(ignoredFolder), 'ignored (ignore listed)');

      const {project: otherProject} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`http://example.com/mixed/b/b.js`,
            mimeType: 'application/javascript',
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        target,
      });
      await navigatorView.updateComplete;
      getTreeOutline(navigatorView);

      assert.strictEqual(getTreeElementTooltip(mixedFolder), 'mixed');
      assert.strictEqual(getTreeElementTooltip(ignoredFolder), 'ignored (ignore listed)');

      otherProject.removeProject();
      await navigatorView.updateComplete;
      getTreeOutline(navigatorView);

      assert.strictEqual(getTreeElementTooltip(mixedFolder), 'mixed (ignore listed)');
      assert.strictEqual(getTreeElementTooltip(ignoredFolder), 'ignored (ignore listed)');

      await disableIgnoreListing();
      project.removeProject();
    });
  });
});

describe('FilesNavigatorView', () => {
  setupRuntimeHooks();
  setupLocaleHooks();

  let workspace: Workspace.Workspace.WorkspaceImpl;
  let backend: MockDebuggerBackend;

  beforeEach(() => {
    backend = new MockDebuggerBackend();
    workspace = backend.universe.workspace;
    const targetManager = backend.universe.targetManager;

    sinon.stub(Workspace.Workspace.WorkspaceImpl, 'instance').returns(workspace);
    sinon.stub(SDK.TargetManager.TargetManager, 'instance').returns(targetManager);
    sinon.stub(Workspace.IgnoreListManager.IgnoreListManager, 'instance').returns(backend.universe.ignoreListManager);
    sinon.stub(Common.Settings.Settings, 'instance').returns(backend.universe.settings);

    sinon.stub(Persistence.Persistence.PersistenceImpl, 'instance').returns(backend.universe.persistence);
    sinon.stub(Persistence.NetworkPersistenceManager.NetworkPersistenceManager, 'instance')
        .returns(backend.universe.networkPersistenceManager);

    UI.ActionRegistration.maybeRemoveActionExtension('sources.add-folder-to-workspace');
    UI.ActionRegistration.registerActionExtension({
      actionId: 'sources.add-folder-to-workspace',
      iconClass: UI.ActionRegistration.IconClass.PLUS,
      title: () => 'Add folder to workspace' as Platform.UIString.LocalizedString,
      category: UI.ActionRegistration.ActionCategory.SOURCES,
    });
    const actionRegistryInstance = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});
    UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry: actionRegistryInstance});

    sinon.stub(Persistence.AutomaticFileSystemManager.AutomaticFileSystemManager, 'instance')
        .returns(backend.universe.automaticFileSystemManager);

    setTestUniverseForWidgets(backend.universe);
  });

  async function createFilesNavigatorView(): Promise<Sources.NavigatorView.NavigatorView> {
    const filesNavigatorView = new Sources.SourcesNavigator.FilesNavigatorView();
    renderElementIntoDOM(filesNavigatorView, {includeCommonStyles: true});
    await filesNavigatorView.updateComplete;
    const navigatorView =
        filesNavigatorView.children().find(child => child instanceof Sources.NavigatorView.NavigatorView);
    assert.exists(navigatorView);
    await navigatorView.updateComplete;
    await raf();
    return navigatorView;
  }
  it('renders the empty state with placeholder and automatic file system nudge', async () => {
    sinon.stub(backend.universe.automaticFileSystemManager, 'availability').get(() => 'available');
    await createFilesNavigatorView();

    await assertScreenshot('sources/files-navigator-empty.png');
  });

  it('shows context menu on placeholder', async () => {
    const navigatorView = new Sources.SourcesNavigator.FilesNavigatorView();
    const contextMenuSpy = sinon.spy(navigatorView, 'handleContextMenu');
    renderElementIntoDOM(navigatorView);
    await navigatorView.updateComplete;

    const placeholderContainer = navigatorView.contentElement.querySelector('devtools-widget');
    assert.exists(placeholderContainer);

    const event = new MouseEvent('contextmenu', {bubbles: true});
    placeholderContainer.dispatchEvent(event);

    sinon.assert.calledOnce(contextMenuSpy);
  });

  it('shows unique names for file system UISourceCodes', async () => {
    const {project: project1} = createFileSystemUISourceCode({
      url: urlString`file:///home/workspace/good/foo/bar/1.js`,
      mimeType: 'application/javascript',
      fileSystemPath: 'file:///home/workspace/good/foo/bar',
      universe: backend.universe,
    });
    const {project: project2} = createFileSystemUISourceCode({
      url: urlString`file:///home/workspace/bad/foo/bar/2.js`,
      mimeType: 'application/javascript',
      fileSystemPath: 'file:///home/workspace/bad/foo/bar',
      universe: backend.universe,
    });
    const {project: project3} = createFileSystemUISourceCode({
      url: urlString`file:///home/workspace/ugly/bar/3.js`,
      mimeType: 'application/javascript',
      fileSystemPath: 'file:///home/workspace/ugly/bar',
      universe: backend.universe,
    });

    const navigatorView = await createFilesNavigatorView();

    await assertScreenshot('sources/files-navigator-populated.png');

    const rootElement = getTreeOutline(navigatorView).rootElement();
    const children = rootElement.children();
    assert.lengthOf(children, 3);
    const expectedTitles = ['bad/foo/bar', 'good/foo/bar', 'ugly/bar'];
    assert.deepEqual(children.map((c: UI.TreeOutline.TreeElement) => getTreeElementTitle(c)).sort(), expectedTitles);

    const badProjectNode = children.find((c: UI.TreeOutline.TreeElement) => getTreeElementTitle(c) === 'bad/foo/bar');
    assert.strictEqual(badProjectNode?.childCount(), 1);
    assert.strictEqual(getTreeElementTitle(badProjectNode?.childAt(0)), '2.js');

    const goodProjectNode = children.find((c: UI.TreeOutline.TreeElement) => getTreeElementTitle(c) === 'good/foo/bar');
    assert.strictEqual(goodProjectNode?.childCount(), 1);
    assert.strictEqual(getTreeElementTitle(goodProjectNode?.childAt(0)), '1.js');

    const uglyProjectNode = children.find((c: UI.TreeOutline.TreeElement) => getTreeElementTitle(c) === 'ugly/bar');
    assert.strictEqual(uglyProjectNode?.childCount(), 1);
    assert.strictEqual(getTreeElementTitle(uglyProjectNode?.childAt(0)), '3.js');

    project1.removeProject();
    project2.removeProject();
    project3.removeProject();
  });

  it('supports making a copy of a file', async () => {
    const {uiSourceCode: originalUISourceCode, project} = createFileSystemUISourceCode({
      url: urlString`file:///home/workspace/script.js`,
      mimeType: 'application/javascript',
      content: 'testme',
      fileSystemPath: 'file:///home/workspace',
      universe: backend.universe,
    });

    const navigatorView = await createFilesNavigatorView();

    // Stub createFile on the platform file system to simulate successful creation.
    const createFileStub = sinon.stub(project.fileSystem(), 'createFile');
    createFileStub.callsFake((path, name) => {
      const newFileName = name || 'NewFile';
      const relativePath = path ? path + '/' + newFileName : newFileName;
      return Promise.resolve(relativePath as Platform.DevToolsPath.EncodedPathString);
    });

    // Stub rename to avoid UI prompts.
    sinon.stub(navigatorView, 'rename');

    await navigatorView.create(project, '' as Platform.DevToolsPath.EncodedPathString, originalUISourceCode);

    // Verify that the new file was created in the project.
    const newFileUrl = urlString`file:///home/workspace/NewFile`;
    const newUISourceCode = project.uiSourceCodeForURL(newFileUrl);
    assert.exists(newUISourceCode);

    // Verify content was copied.
    const contentData = await newUISourceCode.requestContentData();
    if (TextUtils.ContentData.ContentData.isError(contentData)) {
      throw new Error('Content data is an error: ' + contentData.error);
    }
    assert.strictEqual(contentData.text, 'testme');

    project.removeProject();
    await backend.universe.networkPersistenceManager.updateInterceptionPatternsForTests();
  });

  it('has no aXe violations when showing a file system folder in the navigator pane', async () => {
    const debuggerActionIds = [
      'debugger.toggle-pause',
      'debugger.step-over',
      'debugger.step-into',
      'debugger.step-out',
      'debugger.step',
      'debugger.toggle-breakpoints-active',
    ];
    let sourcesPanel: Sources.SourcesPanel.SourcesPanel|undefined;
    let fileSystemWorkspaceBinding: Persistence.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding|undefined;

    try {
      UI.ZoomManager.ZoomManager.instance({
        forceNew: true,
        win: window,
        frontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
      });
      for (const actionId of debuggerActionIds) {
        UI.ActionRegistration.maybeRemoveActionExtension(actionId);
        UI.ActionRegistration.registerActionExtension({
          actionId,
          category: UI.ActionRegistration.ActionCategory.DEBUGGER,
          title: () => actionId as Platform.UIString.LocalizedString,
        });
      }
      const actionRegistryInstance = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});
      UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry: actionRegistryInstance});

      SDK.EventBreakpointsModel.EventBreakpointsManager.instance({
        forceNew: true,
        targetManager: backend.universe.targetManager,
      });
      sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
          .returns(backend.universe.debuggerWorkspaceBinding);
      sinon.stub(Breakpoints.BreakpointManager.BreakpointManager, 'instance')
          .returns(backend.universe.breakpointManager);
      Sources.CallStackSidebarPane.CallStackSidebarPane.instance({forceNew: true});
      Sources.BreakpointsView.BreakpointsSidebarController.instance({
        forceNew: true,
        breakpointManager: backend.universe.breakpointManager,
        settings: Common.Settings.Settings.instance(),
      });

      UI.ViewManager.resetViewRegistration();
      UI.ViewManager.registerViewExtension({
        id: 'sources.threads',
        title: () => 'Threads' as Platform.UIString.LocalizedString,
        commandPrompt: () => 'Show Threads' as Platform.UIString.LocalizedString,
        persistence: UI.ViewManager.ViewPersistence.PERMANENT,
        async loadView() {
          return new Sources.ThreadsSidebarPane.ThreadsSidebarPane();
        },
      });
      UI.ViewManager.registerViewExtension({
        id: 'sources.scope-chain',
        title: () => 'Scope' as Platform.UIString.LocalizedString,
        commandPrompt: () => 'Show Scope' as Platform.UIString.LocalizedString,
        persistence: UI.ViewManager.ViewPersistence.PERMANENT,
        async loadView() {
          return Sources.ScopeChainSidebarPane.ScopeChainSidebarPane.instance();
        },
      });
      UI.ViewManager.registerViewExtension({
        id: 'sources.watch',
        title: () => 'Watch' as Platform.UIString.LocalizedString,
        commandPrompt: () => 'Show Watch' as Platform.UIString.LocalizedString,
        persistence: UI.ViewManager.ViewPersistence.PERMANENT,
        async loadView() {
          return Sources.WatchExpressionsSidebarPane.WatchExpressionsSidebarPane.instance();
        },
      });
      UI.ViewManager.registerViewExtension({
        id: 'sources.js-breakpoints',
        title: () => 'Breakpoints' as Platform.UIString.LocalizedString,
        commandPrompt: () => 'Show Breakpoints' as Platform.UIString.LocalizedString,
        persistence: UI.ViewManager.ViewPersistence.PERMANENT,
        async loadView() {
          return Sources.BreakpointsView.BreakpointsView.instance({forceNew: true});
        },
      });
      UI.ViewManager.registerViewExtension({
        location: UI.ViewManager.ViewLocationValues.NAVIGATOR_VIEW,
        id: 'navigator-network',
        title: () => 'Page' as Platform.UIString.LocalizedString,
        commandPrompt: () => 'Show Page' as Platform.UIString.LocalizedString,
        order: 2,
        persistence: UI.ViewManager.ViewPersistence.PERMANENT,
        async loadView() {
          return Sources.SourcesNavigator.NetworkNavigatorView.instance({forceNew: true});
        },
      });
      UI.ViewManager.registerViewExtension({
        location: UI.ViewManager.ViewLocationValues.NAVIGATOR_VIEW,
        id: 'navigator-files',
        title: () => 'Workspace' as Platform.UIString.LocalizedString,
        commandPrompt: () => 'Show Workspace' as Platform.UIString.LocalizedString,
        order: 3,
        persistence: UI.ViewManager.ViewPersistence.PERMANENT,
        async loadView() {
          return new Sources.SourcesNavigator.FilesNavigatorView();
        },
      });
      UI.ViewManager.registerViewExtension({
        location: UI.ViewManager.ViewLocationValues.NAVIGATOR_VIEW,
        id: 'navigator-overrides',
        title: () => 'Overrides' as Platform.UIString.LocalizedString,
        commandPrompt: () => 'Show Overrides' as Platform.UIString.LocalizedString,
        order: 4,
        persistence: UI.ViewManager.ViewPersistence.PERMANENT,
        async loadView() {
          return Sources.SourcesNavigator.OverridesNavigatorView.instance({forceNew: true});
        },
      });
      UI.ViewManager.registerViewExtension({
        location: UI.ViewManager.ViewLocationValues.NAVIGATOR_VIEW,
        id: 'navigator-content-scripts',
        title: () => 'Content scripts' as Platform.UIString.LocalizedString,
        commandPrompt: () => 'Show Content scripts' as Platform.UIString.LocalizedString,
        order: 5,
        persistence: UI.ViewManager.ViewPersistence.PERMANENT,
        async loadView() {
          return new Sources.SourcesNavigator.ContentScriptsNavigatorView();
        },
      });
      UI.ViewManager.registerViewExtension({
        location: UI.ViewManager.ViewLocationValues.NAVIGATOR_VIEW,
        id: 'navigator-snippets',
        title: () => 'Snippets' as Platform.UIString.LocalizedString,
        commandPrompt: () => 'Show Snippets' as Platform.UIString.LocalizedString,
        order: 6,
        persistence: UI.ViewManager.ViewPersistence.PERMANENT,
        async loadView() {
          return new Sources.SourcesNavigator.SnippetsNavigatorView();
        },
      });

      const viewManager = UI.ViewManager.ViewManager.instance({forceNew: true, universe: backend.universe});
      sourcesPanel = new Sources.SourcesPanel.SourcesPanel();
      sinon.stub(sourcesPanel, 'setAsCurrentPanel').resolves();
      UI.ViewManager.registerLocationResolver({
        name: UI.ViewManager.ViewLocationValues.NAVIGATOR_VIEW,
        category: UI.ViewManager.ViewLocationCategory.SOURCES,
        async loadResolver() {
          assert.exists(sourcesPanel);
          return sourcesPanel;
        },
      });
      renderElementIntoDOM(sourcesPanel, {includeCommonStyles: true});

      fileSystemWorkspaceBinding = new Persistence.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding(
          backend.universe.isolatedFileSystemManager, workspace);
      const fileSystemPath = urlString`file:///var/www3`;
      const platformFileSystem = new Persistence.PlatformFileSystem.PlatformFileSystem(
          fileSystemPath, Persistence.PlatformFileSystem.PlatformFileSystemType.WORKSPACE_PROJECT, false);
      backend.universe.isolatedFileSystemManager.addPlatformFileSystem(fileSystemPath, platformFileSystem);

      await viewManager.showView('navigator-files');
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const filesNavigatorWidget = await viewManager.view('navigator-files').widget();
      assert.instanceOf(filesNavigatorWidget, Sources.SourcesNavigator.FilesNavigatorView);
      await filesNavigatorWidget.updateComplete;
      const navigatorView =
          filesNavigatorWidget.children().find(child => child instanceof Sources.NavigatorView.NavigatorView);
      assert.exists(navigatorView);
      await navigatorView.updateComplete;

      const rootElement = getTreeOutline(navigatorView).rootElement();
      assert.lengthOf(rootElement.children(), 1);
      const folderNode = rootElement.firstChild();
      assert.exists(folderNode);
      assert.strictEqual(getTreeElementTitle(folderNode), 'www3');
      assert.isTrue(folderNode.listItemElement.classList.contains('navigator-fs-tree-item'));
      assert.isFalse(folderNode.listItemElement.classList.contains('has-mapped-files'));
      folderNode.expand();
      await navigatorView.updateComplete;
      assert.strictEqual(folderNode.childCount(), 0);
      assert.isTrue(folderNode.selected);

      const navigatorLocation = sourcesPanel.resolveLocation(UI.ViewManager.ViewLocationValues.NAVIGATOR_VIEW);
      assert.exists(navigatorLocation);
      const tabbedPane = navigatorLocation.widget();
      assert.instanceOf(tabbedPane, UI.TabbedPane.TabbedPane);
      assert.isTrue(tabbedPane.element.classList.contains('navigator-tabbed-pane'));

      const violations = await getAxeViolations(tabbedPane.element, {
        'aria-required-children': {
          enabled: false,
        },
      });
      assert.isEmpty(violations);
    } finally {
      sourcesPanel?.detach(/* overrideHideOnDetach= */ true);
      if (sourcesPanel) {
        window.removeEventListener('beforeunload', sourcesPanel.handleBeforeUnload, true);
      }
      fileSystemWorkspaceBinding?.[Symbol.dispose]();
      for (const actionId of debuggerActionIds) {
        UI.ActionRegistration.maybeRemoveActionExtension(actionId);
      }
      UI.ViewManager.ViewManager.removeInstance();
      UI.ViewManager.resetViewRegistration();
      UI.Context.Context.removeInstance();
      UI.InspectorView.InspectorView.removeInstance();
      Sources.BreakpointsView.BreakpointsSidebarController.removeInstance();
      SDK.EventBreakpointsModel.EventBreakpointsManager.removeInstance();
      UI.ZoomManager.ZoomManager.removeInstance();
    }
  });
});

describe('OverridesNavigatorView', () => {
  setupRuntimeHooks();
  setupLocaleHooks();

  let workspace: Workspace.Workspace.WorkspaceImpl;
  let backend: MockDebuggerBackend;

  beforeEach(() => {
    backend = new MockDebuggerBackend();
    workspace = backend.universe.workspace;
    const targetManager = backend.universe.targetManager;

    const actionRegistryInstance = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});

    sinon.stub(Workspace.Workspace.WorkspaceImpl, 'instance').returns(workspace);
    sinon.stub(SDK.TargetManager.TargetManager, 'instance').returns(targetManager);
    sinon.stub(Workspace.IgnoreListManager.IgnoreListManager, 'instance').returns(backend.universe.ignoreListManager);
    sinon.stub(Common.Settings.Settings, 'instance').returns(backend.universe.settings);

    UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry: actionRegistryInstance});

    sinon.stub(Persistence.Persistence.PersistenceImpl, 'instance').returns(backend.universe.persistence);
    sinon.stub(Persistence.NetworkPersistenceManager.NetworkPersistenceManager, 'instance')
        .returns(backend.universe.networkPersistenceManager);

    setTestUniverseForWidgets(backend.universe);
  });

  async function createOverridesNavigatorView(): Promise<Sources.NavigatorView.NavigatorView> {
    const overridesNavigatorView = Sources.SourcesNavigator.OverridesNavigatorView.instance({forceNew: true});
    renderElementIntoDOM(overridesNavigatorView, {includeCommonStyles: true});
    await overridesNavigatorView.updateComplete;
    const navigatorView =
        overridesNavigatorView.children().find(child => child instanceof Sources.NavigatorView.NavigatorView);
    assert.exists(navigatorView);
    await navigatorView.updateComplete;
    navigatorView.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree')
        ?.flushPendingUpdatesForTesting();
    await raf();
    return navigatorView;
  }

  it('renders the empty state with placeholder', async () => {
    await createOverridesNavigatorView();

    await assertScreenshot('sources/overrides-navigator-empty.png');
  });

  it('marks override items as active (has-mapped-files) when overrides are enabled', async () => {
    const {project} = createFileSystemUISourceCode({
      url: urlString`file:///home/workspace/overrides/.headers`,
      mimeType: 'text/plain',
      fileSystemPath: 'file:///home/workspace/overrides',
      type: Persistence.PlatformFileSystem.PlatformFileSystemType.OVERRIDES,
      universe: backend.universe,
    });

    Common.Settings.Settings.instance()
        .resolve(Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor)
        .set(true);

    const navigatorView = await createOverridesNavigatorView();

    await assertScreenshot('sources/overrides-navigator-populated.png');

    const rootElement = getTreeOutline(navigatorView).rootElement();
    const children = rootElement.children();
    assert.lengthOf(children, 1);
    const overridesNode = children[0];
    assert.isTrue(overridesNode.listItemElement.classList.contains('has-mapped-files'));

    // Setup a listener promise since toggling the 'persistence-network-overrides-enabled' will fire an event
    const updatePromise = Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance().once(
        Persistence.NetworkPersistenceManager.Events.LOCAL_OVERRIDES_PROJECT_UPDATED);

    Common.Settings.Settings.instance()
        .resolve(Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor)
        .set(false);
    // Waiting for the event to be fired
    await updatePromise;
    await navigatorView.updateComplete;

    const disabledOverridesNode = getTreeOutline(navigatorView).rootElement().children()[0];
    assert.isFalse(disabledOverridesNode.listItemElement.classList.contains('has-mapped-files'));

    project.removeProject();
  });

  it('ignores overrides updates while hidden and reconciles project state on re-show', async () => {
    const {project} = createFileSystemUISourceCode({
      url: urlString`file:///home/workspace/overrides/.headers`,
      mimeType: 'text/plain',
      fileSystemPath: 'file:///home/workspace/overrides',
      type: Persistence.PlatformFileSystem.PlatformFileSystemType.OVERRIDES,
      universe: backend.universe,
    });
    const networkPersistenceManager = Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance();

    const overridesNavigatorView = Sources.SourcesNavigator.OverridesNavigatorView.instance({forceNew: true});
    renderElementIntoDOM(overridesNavigatorView, {includeCommonStyles: true});
    await overridesNavigatorView.updateComplete;
    const navigatorView =
        overridesNavigatorView.children().find(child => child instanceof Sources.NavigatorView.NavigatorView);
    assert.exists(navigatorView);
    await navigatorView.updateComplete;
    assert.isNotEmpty(getTreeOutline(navigatorView).rootElement().children());

    // Hide the view and clear the overrides project while keeping it in the workspace.
    const resetSpy = sinon.spy(navigatorView, 'reset');
    overridesNavigatorView.detach();
    const projectChangedPromise =
        networkPersistenceManager.once(Persistence.NetworkPersistenceManager.Events.PROJECT_CHANGED);
    await networkPersistenceManager.setProject(null);
    await projectChangedPromise;
    sinon.assert.notCalled(resetSpy);

    // Re-showing reconciles the project change and clears the stale project node.
    renderElementIntoDOM(overridesNavigatorView, {allowMultipleChildren: true});
    await overridesNavigatorView.updateComplete;
    await navigatorView.updateComplete;
    sinon.assert.calledOnce(resetSpy);
    assert.isEmpty(getTreeOutline(navigatorView).rootElement().children());

    project.removeProject();
  });

  it('creates the checkbox for enabling local overrides only once', async () => {
    const networkPersistenceManager = Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance();
    const enabledSetting = Common.Settings.Settings.instance().resolve(
        Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor);
    enabledSetting.set(true);
    const projectChanged = networkPersistenceManager.once(Persistence.NetworkPersistenceManager.Events.PROJECT_CHANGED);
    const {project} = createFileSystemUISourceCode({
      url: urlString`file:///home/workspace/overrides/.headers`,
      mimeType: 'text/plain',
      fileSystemPath: 'file:///home/workspace/overrides',
      type: Persistence.PlatformFileSystem.PlatformFileSystemType.OVERRIDES,
      universe: backend.universe,
    });
    await projectChanged;

    const countSettingListeners = (): number =>
        Common.Settings.Settings.instance().eventTargetForTest.listeners?.get(enabledSetting.name)?.size ?? 0;
    const navigatorView = Sources.SourcesNavigator.OverridesNavigatorView.instance({forceNew: true});
    renderElementIntoDOM(navigatorView);
    await navigatorView.updateComplete;
    const toolbar = navigatorView.contentElement.querySelector('.navigator-toolbar');
    assert.exists(toolbar);
    const checkbox = toolbar.querySelector('devtools-checkbox');
    assert.exists(checkbox);
    assert.isTrue(checkbox.checked);
    const listenerCount = countSettingListeners();

    // Adding or removing any project other than a file system updates the toolbar.
    const {project: networkProject} = createContentProviderUISourceCodes({
      items: [],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe: backend.universe,
    });
    networkProject.removeProject();
    // So does disabling local overrides.
    const overridesUpdated =
        networkPersistenceManager.once(Persistence.NetworkPersistenceManager.Events.LOCAL_OVERRIDES_PROJECT_UPDATED);
    enabledSetting.set(false);
    await overridesUpdated;
    await navigatorView.updateComplete;

    assert.strictEqual(countSettingListeners(), listenerCount);
    const checkboxes = toolbar.querySelectorAll('devtools-checkbox');
    assert.lengthOf(checkboxes, 1);
    assert.strictEqual(checkboxes[0], checkbox);
    assert.isFalse(checkbox.checked);

    navigatorView.detach();
    project.removeProject();
    await navigatorView.updateComplete;
  });

  it('reveals the Overrides navigator tab', async () => {
    const showViewStub = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();

    const revealer = new Sources.SourcesNavigator.OverridesRevealer();
    await revealer.reveal();

    sinon.assert.calledOnceWithExactly(showViewStub, 'navigator-overrides');
  });
});

describe('SnippetsNavigatorView', () => {
  setupRuntimeHooks();
  setupLocaleHooks();
  setupSettingsHooks();

  beforeEachWithTeardown(
      () => {
        const actionRegistry = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});
        UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry});
      },
      () => {
        UI.ShortcutRegistry.ShortcutRegistry.removeInstance();
        UI.ActionRegistry.ActionRegistry.removeInstance();
      });

  async function createSnippetsNavigatorView(): Promise<Sources.NavigatorView.NavigatorView> {
    const snippetsNavigatorView = new Sources.SourcesNavigator.SnippetsNavigatorView();
    renderElementIntoDOM(snippetsNavigatorView, {includeCommonStyles: true});
    await snippetsNavigatorView.updateComplete;
    const navigatorView =
        snippetsNavigatorView.children().find(child => child instanceof Sources.NavigatorView.NavigatorView);
    assert.exists(navigatorView);
    await navigatorView.updateComplete;
    navigatorView.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree')
        ?.flushPendingUpdatesForTesting();
    await raf();
    return navigatorView;
  }

  it('renders the empty state with toolbar and placeholder', async () => {
    await createSnippetsNavigatorView();

    await assertScreenshot('sources/snippets-navigator-empty.png');
  });
});

describe('SnippetsNavigatorView accessibility', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  const env = setupGlobalTestUniverseHooks();
  setupActionRegistry();

  beforeEach(() => {
    setTestUniverseForWidgets(env.universe);
    assert.exists(env.universe.persistence);
    assert.exists(env.universe.fileSystemWorkspaceBinding);
    env.universe.isolatedFileSystemManager.addPlatformFileSystem(
        urlString`snippet://`, new Snippets.ScriptSnippetFileSystem.SnippetFileSystem());
  });

  it('has no accessibility violations when displaying snippets', async () => {
    const snippetsProject = Snippets.ScriptSnippetFileSystem.findSnippetsProject();
    const snippet1 = await snippetsProject.createFile('s1' as Platform.DevToolsPath.EncodedPathString, null, '');
    const snippet2 = await snippetsProject.createFile('s2' as Platform.DevToolsPath.EncodedPathString, null, '');
    assert.exists(snippet1);
    assert.exists(snippet2);

    // Non-snippet projects must be filtered out by SnippetsNavigatorView.acceptProject().
    const {project: networkProject} = createContentProviderUISourceCodes({
      items: [{url: urlString`http://example.com/script.js`, mimeType: 'application/javascript'}],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe: env.universe,
    });

    const snippetsNavigatorView = new Sources.SourcesNavigator.SnippetsNavigatorView();
    renderElementIntoDOM(snippetsNavigatorView, {includeCommonStyles: true, width: 800, height: 600});
    await snippetsNavigatorView.updateComplete;
    const navigatorView =
        snippetsNavigatorView.children().find(child => child instanceof Sources.NavigatorView.NavigatorView);
    assert.exists(navigatorView);
    await navigatorView.updateComplete;
    await UI.Widget.Widget.allUpdatesComplete;
    navigatorView.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree')
        ?.flushPendingUpdatesForTesting();
    await raf();

    assert.isTrue(snippetsNavigatorView.isShowing());
    assert.isAbove(snippetsNavigatorView.element.getBoundingClientRect().width, 0);
    assert.isAbove(snippetsNavigatorView.element.getBoundingClientRect().height, 0);

    const rootElement = getTreeOutline(navigatorView).rootElement();
    assert.deepEqual(
        rootElement.children().map(child => getTreeElementTitle(child)),
        ['Script snippet #1', 'Script snippet #2'],
    );
    assert.isTrue(rootElement.children().every(child => !child.isExpandable()));

    assert.deepEqual(await getAxeViolations(snippetsNavigatorView.contentElement), []);

    snippetsNavigatorView.detach();
    networkProject.removeProject();
  });
});

describe('OverridesNavigatorView accessibility', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  const env = setupGlobalTestUniverseHooks();
  setupActionRegistry();

  beforeEach(() => {
    setTestUniverseForWidgets(env.universe);
    assert.exists(env.universe.persistence);
    assert.exists(env.universe.fileSystemWorkspaceBinding);
    assert.exists(env.universe.networkPersistenceManager);
  });

  it('has no accessibility violations when displaying an overrides folder', async () => {
    const projectChanged =
        env.universe.networkPersistenceManager.once(Persistence.NetworkPersistenceManager.Events.PROJECT_CHANGED);
    env.universe.isolatedFileSystemManager.addPlatformFileSystem(
        urlString`file:///tmp`,
        new Persistence.PlatformFileSystem.PlatformFileSystem(
            urlString`file:///tmp`,
            Persistence.PlatformFileSystem.PlatformFileSystemType.OVERRIDES,
            false,
            ),
    );
    const overridesProject = await projectChanged;
    assert.exists(overridesProject);

    // Non-overrides projects must be filtered out by OverridesNavigatorView.acceptProject().
    const {project: networkProject} = createContentProviderUISourceCodes({
      items: [{url: urlString`http://example.com/script.js`, mimeType: 'application/javascript'}],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe: env.universe,
    });

    const overridesNavigatorView = Sources.SourcesNavigator.OverridesNavigatorView.instance({forceNew: true});
    try {
      renderElementIntoDOM(overridesNavigatorView, {includeCommonStyles: true, width: 800, height: 600});
      await overridesNavigatorView.updateComplete;
      const navigatorView =
          overridesNavigatorView.children().find(child => child instanceof Sources.NavigatorView.NavigatorView);
      assert.exists(navigatorView);
      await navigatorView.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;
      const tree = navigatorView.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
      assert.exists(tree);
      tree.flushPendingUpdatesForTesting();
      await raf();

      assert.isTrue(overridesNavigatorView.isShowing());
      assert.isAbove(overridesNavigatorView.element.getBoundingClientRect().width, 0);
      assert.isAbove(overridesNavigatorView.element.getBoundingClientRect().height, 0);
      assert.isAbove(tree.getBoundingClientRect().width, 0);
      assert.isAbove(tree.getBoundingClientRect().height, 0);

      const toolbar = overridesNavigatorView.contentElement.querySelector('.navigator-toolbar');
      assert.exists(toolbar);
      const checkbox = toolbar.querySelector('devtools-checkbox');
      assert.exists(checkbox);
      assert.strictEqual(checkbox.textContent?.trim(), 'Local overrides');
      assert.isFalse(checkbox.checked);
      const clearButton = toolbar.querySelector('devtools-button');
      assert.exists(clearButton);
      assert.strictEqual(clearButton.getAttribute('aria-label'), 'Clear configuration');

      const rootChildren = getTreeOutline(navigatorView).rootElement().children();
      assert.lengthOf(rootChildren, 1);
      const overridesNode = rootChildren[0];
      assert.strictEqual(getTreeElementTitle(overridesNode), 'tmp');
      assert.strictEqual(overridesNode.listItemElement.getAttribute('role'), 'treeitem');
      assert.strictEqual(overridesNode.listItemElement.getAttribute('aria-label'), 'tmp, fs');
      assert.isTrue(overridesNode.listItemElement.classList.contains('navigator-fs-tree-item'));
      assert.isFalse(overridesNode.listItemElement.classList.contains('has-mapped-files'));
      assert.isTrue(overridesNode.selected);
      overridesNode.expand();
      await navigatorView.updateComplete;
      tree.flushPendingUpdatesForTesting();
      await raf();
      assert.strictEqual(overridesNode.childCount(), 0);

      await assertNoAxeViolations(overridesNavigatorView.contentElement);
    } finally {
      overridesNavigatorView.detach(true);
      networkProject.removeProject();
      env.universe.workspace.removeProject(overridesProject);
    }
  });
});

describe('NetworkNavigatorView accessibility', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  const env = setupGlobalTestUniverseHooks();
  setupActionRegistry();

  beforeEach(() => {
    setTestUniverseForWidgets(env.universe);
    assert.exists(env.universe.networkProjectManager);
    assert.exists(env.universe.cssWorkspaceBinding);
    assert.exists(env.universe.debuggerWorkspaceBinding);
    assert.exists(env.universe.persistence);
  });

  it('has no accessibility violations when displaying network frames, scripts, and stylesheets', async () => {
    const domain = '127.0.0.1:8000';
    const securityOrigin = `http://${domain}`;
    const folder = 'devtools/resources';
    const inspectedPageUrl = urlString`${securityOrigin}/${folder}/inspected-page.html`;
    const scriptUrl = urlString`${securityOrigin}/${folder}/script.js`;
    const styleUrl = urlString`${securityOrigin}/${folder}/styles.css`;

    const connection = new MockCDPConnection();
    connection.setSuccessHandler('Page.getResourceTree',
                                 () => ({
                                   frameTree: {
                                     frame: getEffectivePayload(MAIN_FRAME_ID, FRAME, {
                                       loaderId: 'main-loader' as Protocol.Network.LoaderId,
                                       url: inspectedPageUrl,
                                       secureContextType: Protocol.Page.SecureContextType.SecureLocalhost,
                                     }),
                                     resources: [],
                                   },
                                 }));
    connection.setSuccessHandler('Debugger.enable',
                                 () => ({debuggerId: 'DEBUGGER_ID' as Protocol.Runtime.UniqueDebuggerId}));
    connection.setSuccessHandler('Storage.getStorageKey', () => ({storageKey: 'test-key'}));
    connection.setSuccessHandler('CSS.enable', () => ({}));

    const target = env.universe.createTarget({connection});
    await getInitializedResourceTreeModel(target);
    connection.dispatchEvent('Runtime.executionContextCreated', {
      context: {
        id: 1 as Protocol.Runtime.ExecutionContextId,
        origin: securityOrigin,
        name: '',
        uniqueId: 'ctx-main',
        auxData: {isDefault: true, type: 'default', frameId: MAIN_FRAME_ID},
      },
    },
                             target.sessionId);
    connection.dispatchEvent('Debugger.scriptParsed', {
      scriptId: '1' as Protocol.Runtime.ScriptId,
      url: scriptUrl,
      startLine: 0,
      startColumn: 0,
      endLine: 0,
      endColumn: 0,
      executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
      hash: '',
      buildId: '',
    },
                             target.sessionId);
    connection.dispatchEvent('CSS.styleSheetAdded', {
      header: {
        styleSheetId: 'style1' as Protocol.DOM.StyleSheetId,
        frameId: MAIN_FRAME_ID,
        sourceURL: styleUrl,
        origin: Protocol.CSS.StyleSheetOrigin.Regular,
        title: '',
        disabled: false,
        isInline: false,
        isMutable: false,
        isConstructed: false,
        loadingFailed: false,
        startLine: 0,
        startColumn: 0,
        endLine: 0,
        endColumn: 0,
        length: 0,
      },
    },
                             target.sessionId);

    const networkNavigatorView = Sources.SourcesNavigator.NetworkNavigatorView.instance({forceNew: true});
    try {
      renderElementIntoDOM(networkNavigatorView, {includeCommonStyles: true, width: 800, height: 600});
      await networkNavigatorView.updateComplete;
      const navigatorView =
          networkNavigatorView.children().find(child => child instanceof Sources.NavigatorView.NavigatorView);
      assert.exists(navigatorView);
      await navigatorView.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;
      const tree = navigatorView.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
      assert.exists(tree);
      tree.flushPendingUpdatesForTesting();
      await raf();

      await expandTree(navigatorView, tree);

      assert.isTrue(networkNavigatorView.isShowing());
      assert.isAbove(networkNavigatorView.element.getBoundingClientRect().width, 0);
      assert.isAbove(networkNavigatorView.element.getBoundingClientRect().height, 0);
      assert.isAbove(tree.getBoundingClientRect().width, 0);
      assert.isAbove(tree.getBoundingClientRect().height, 0);

      const rootChildren = getTreeOutline(navigatorView).rootElement().children();
      assert.lengthOf(rootChildren, 1);
      const topNode = rootChildren[0];
      assert.strictEqual(getTreeElementTitle(topNode), 'top');
      assert.exists(topNode.listItemElement.closest('[role="tree"]'));
      assert.strictEqual(topNode.listItemElement.getAttribute('role'), 'treeitem');
      assert.strictEqual(topNode.listItemElement.getAttribute('aria-label'), 'top, frame');
      assert.isTrue(topNode.expanded);
      assert.lengthOf(topNode.children(), 1);

      const domainNode = topNode.children()[0];
      assert.strictEqual(getTreeElementTitle(domainNode), domain);
      assert.strictEqual(domainNode.listItemElement.getAttribute('role'), 'treeitem');
      assert.strictEqual(domainNode.listItemElement.getAttribute('aria-label'), `${domain}, domain`);
      assert.isTrue(domainNode.expanded);
      assert.lengthOf(domainNode.children(), 1);

      const folderNode = domainNode.children()[0];
      assert.strictEqual(getTreeElementTitle(folderNode), folder);
      assert.strictEqual(folderNode.listItemElement.getAttribute('role'), 'treeitem');
      assert.strictEqual(folderNode.listItemElement.getAttribute('aria-label'), `${folder}, nw-folder`);
      assert.isTrue(folderNode.expanded);

      const fileNodes = folderNode.children();
      assert.deepEqual(
          fileNodes.map(node => getTreeElementTitle(node)),
          ['inspected-page.html', 'script.js', 'styles.css'],
      );
      assert.deepEqual(
          fileNodes.map(node => node.listItemElement.getAttribute('aria-label')),
          ['inspected-page.html, file', 'script.js, file', 'styles.css, file'],
      );
      for (const fileNode of fileNodes) {
        assert.strictEqual(fileNode.listItemElement.getAttribute('role'), 'treeitem');
        assert.isAbove(fileNode.listItemElement.getBoundingClientRect().height, 0);
      }

      await assertNoAxeViolations(networkNavigatorView.contentElement);
    } finally {
      networkNavigatorView.detach(true);
    }
  });
});

describe('ContentScriptsNavigatorView', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  const env = setupGlobalTestUniverseHooks();
  setupActionRegistry();

  beforeEach(() => {
    setTestUniverseForWidgets(env.universe);
    assert.exists(env.universe.networkProjectManager);
  });

  it('updates tree as multiple frames with content scripts attach and detach', async () => {
    const domain = '127.0.0.1:8000';
    const securityOrigin = `http://${domain}`;
    const inspectedPageUrl = urlString`${securityOrigin}/devtools/resources/inspected-page.html`;
    const contentscriptFrameUrl = urlString`${securityOrigin}/devtools/bindings/resources/contentscript-frame.html`;
    const contentScriptFolder = 'devtools/resources';
    const contentScriptUrl = urlString`${securityOrigin}/${contentScriptFolder}/content-script-42.js`;

    const target = env.universe.createTarget();
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    getMainFrame(target, {url: inspectedPageUrl});

    const contentScriptsNavigatorView = new Sources.SourcesNavigator.ContentScriptsNavigatorView();
    renderElementIntoDOM(contentScriptsNavigatorView, {includeCommonStyles: true});
    await contentScriptsNavigatorView.updateComplete;
    const navigatorView =
        contentScriptsNavigatorView.children().find(child => child instanceof Sources.NavigatorView.NavigatorView);
    assert.exists(navigatorView);

    interface TreeNode {
      title: string;
      children?: TreeNode[];
    }

    async function dumpTree(view: Sources.NavigatorView.NavigatorView): Promise<TreeNode[]> {
      await view.updateComplete;
      const tree = view.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
      assert.exists(tree);
      tree.flushPendingUpdatesForTesting();
      await expandTree(view, tree);
      function dumpElement(element: UI.TreeOutline.TreeElement): TreeNode {
        const node: TreeNode = {title: getTreeElementTitle(element)};
        const children = element.children();
        if (children.length > 0) {
          node.children = children.map(dumpElement);
        }
        return node;
      }
      return getTreeOutline(view).rootElement().children().map(dumpElement);
    }

    function attachContentScriptFrame(model: SDK.ResourceTreeModel.ResourceTreeModel, frameId: Protocol.Page.FrameId):
        Bindings.ContentProviderBasedProject.ContentProviderBasedProject {
      const frame = model.frameAttached(frameId, MAIN_FRAME_ID);
      assert.exists(frame);
      frame.navigate(getEffectivePayload(frameId, FRAME, {
        parentId: MAIN_FRAME_ID,
        loaderId: `${frameId}-loader` as Protocol.Network.LoaderId,
        name: frameId,
        url: contentscriptFrameUrl,
        secureContextType: Protocol.Page.SecureContextType.SecureLocalhost,
      }));
      const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
          env.universe.workspace, `js:extensions:${frameId}`, Workspace.Workspace.projectTypes.ContentScripts, '',
          false /* isServiceProject */);
      Bindings.NetworkProject.NetworkProject.setTargetForProject(project, target);
      const resourceType = Common.ResourceType.resourceTypes.Script;
      const contentProvider = TextUtils.StaticContentProvider.StaticContentProvider.fromString(
          contentScriptUrl, resourceType, '42\n//# sourceURL=content-script-42.js');
      const uiSourceCode = project.createUISourceCode(contentScriptUrl, resourceType);
      Bindings.NetworkProject.NetworkProject.setInitialFrameAttribution(uiSourceCode, frameId);
      project.addUISourceCodeWithProvider(uiSourceCode, contentProvider,
                                          new Workspace.UISourceCode.UISourceCodeMetadata(null, null),
                                          'text/javascript');
      return project;
    }

    const expectedFrameNode = (frameId: string): TreeNode => ({
      title: `${frameId} (contentscript-frame.html)`,
      children: [{
        title: domain,
        children: [{
          title: contentScriptFolder,
          children: [{title: 'content-script-42.js'}],
        }],
      }],
    });
    const expectedTopNode = (childFrames: TreeNode[]): TreeNode => ({
      title: 'top',
      children: childFrames,
    });

    // Step 1: initialWorkspace.
    assert.deepEqual(await dumpTree(navigatorView), []);

    // Step 2: attachFrame1.
    const frame1Id = 'frame1' as Protocol.Page.FrameId;
    const frame1Project = attachContentScriptFrame(resourceTreeModel, frame1Id);
    assert.deepEqual(await dumpTree(navigatorView), [expectedTopNode([expectedFrameNode('frame1')])]);

    // Step 3: attachFrame2.
    const frame2Id = 'frame2' as Protocol.Page.FrameId;
    const frame2Project = attachContentScriptFrame(resourceTreeModel, frame2Id);
    assert.deepEqual(
        await dumpTree(navigatorView),
        [expectedTopNode([expectedFrameNode('frame1'), expectedFrameNode('frame2')])],
    );

    // Step 4: detachFrame1.
    frame1Project.removeProject();
    resourceTreeModel.frameDetached(frame1Id, false);
    assert.deepEqual(await dumpTree(navigatorView), [expectedTopNode([expectedFrameNode('frame2')])]);

    // Step 5: detachFrame2.
    frame2Project.removeProject();
    resourceTreeModel.frameDetached(frame2Id, false);
    assert.deepEqual(await dumpTree(navigatorView), []);
  });
});

describe('ContentScriptsNavigatorView accessibility', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  const env = setupGlobalTestUniverseHooks();
  setupActionRegistry();

  beforeEach(() => {
    setTestUniverseForWidgets(env.universe);
    assert.exists(env.universe.networkProjectManager);
    assert.exists(env.universe.cssWorkspaceBinding);
    assert.exists(env.universe.debuggerWorkspaceBinding);
    assert.exists(env.universe.persistence);
  });

  it('has no accessibility violations when displaying content scripts', async () => {
    const pageOrigin = 'http://example.com';
    const inspectedPageUrl = urlString`${pageOrigin}/`;
    const pageScriptUrl = urlString`${pageOrigin}/page-script.js`;
    const contentScriptOrigin = 'chrome-extension://ahfhijdlegdabablpippeagghigmibma';
    const contentScriptUrl = urlString`${contentScriptOrigin}/contentScript1.js`;

    const connection = new MockCDPConnection();
    connection.setSuccessHandler('Page.getResourceTree', () => ({
                                                           frameTree: {
                                                             frame: getEffectivePayload(MAIN_FRAME_ID, FRAME, {
                                                               loaderId: 'main-loader' as Protocol.Network.LoaderId,
                                                               url: inspectedPageUrl,
                                                               securityOrigin: pageOrigin,
                                                             }),
                                                             resources: [],
                                                           },
                                                         }));
    connection.setSuccessHandler('Debugger.enable',
                                 () => ({debuggerId: 'DEBUGGER_ID' as Protocol.Runtime.UniqueDebuggerId}));
    connection.setSuccessHandler('Storage.getStorageKey', () => ({storageKey: 'test-key'}));
    connection.setSuccessHandler('CSS.enable', () => ({}));

    const target = env.universe.createTarget({connection});
    await getInitializedResourceTreeModel(target);
    connection.dispatchEvent('Runtime.executionContextCreated', {
      context: {
        id: 1 as Protocol.Runtime.ExecutionContextId,
        origin: pageOrigin,
        name: '',
        uniqueId: 'ctx-main',
        auxData: {isDefault: true, type: 'default', frameId: MAIN_FRAME_ID},
      },
    },
                             target.sessionId);
    // Regular network scripts must be filtered out by ContentScriptsNavigatorView.acceptProject().
    connection.dispatchEvent('Debugger.scriptParsed', {
      scriptId: '1' as Protocol.Runtime.ScriptId,
      url: pageScriptUrl,
      startLine: 0,
      startColumn: 0,
      endLine: 0,
      endColumn: 0,
      executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
      hash: '',
      buildId: '',
    },
                             target.sessionId);
    connection.dispatchEvent('Runtime.executionContextCreated', {
      context: {
        id: 2 as Protocol.Runtime.ExecutionContextId,
        origin: contentScriptOrigin,
        name: 'content-script-context',
        uniqueId: 'ctx-content-script',
        auxData: {isDefault: false, frameId: MAIN_FRAME_ID},
      },
    },
                             target.sessionId);
    connection.dispatchEvent('Debugger.scriptParsed', {
      scriptId: '2' as Protocol.Runtime.ScriptId,
      url: contentScriptUrl,
      startLine: 0,
      startColumn: 0,
      endLine: 1,
      endColumn: 10,
      executionContextId: 2 as Protocol.Runtime.ExecutionContextId,
      executionContextAuxData: {isDefault: false, frameId: MAIN_FRAME_ID},
      hasSourceURL: true,
      hash: '',
      buildId: '',
      length: 50,
    },
                             target.sessionId);

    const contentScriptsNavigatorView = new Sources.SourcesNavigator.ContentScriptsNavigatorView();
    try {
      renderElementIntoDOM(contentScriptsNavigatorView, {includeCommonStyles: true, width: 800, height: 600});
      await contentScriptsNavigatorView.updateComplete;
      const navigatorView =
          contentScriptsNavigatorView.children().find(child => child instanceof Sources.NavigatorView.NavigatorView);
      assert.exists(navigatorView);
      await navigatorView.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;
      const tree = navigatorView.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
      assert.exists(tree);
      tree.flushPendingUpdatesForTesting();
      await raf();

      await expandTree(navigatorView, tree);

      assert.isTrue(contentScriptsNavigatorView.isShowing());
      assert.isAbove(contentScriptsNavigatorView.element.getBoundingClientRect().width, 0);
      assert.isAbove(contentScriptsNavigatorView.element.getBoundingClientRect().height, 0);
      assert.isAbove(tree.getBoundingClientRect().width, 0);
      assert.isAbove(tree.getBoundingClientRect().height, 0);

      const rootChildren = getTreeOutline(navigatorView).rootElement().children();
      assert.lengthOf(rootChildren, 1);
      const topNode = rootChildren[0];
      assert.strictEqual(getTreeElementTitle(topNode), 'top');
      assert.exists(topNode.listItemElement.closest('[role="tree"]'));
      assert.strictEqual(topNode.listItemElement.getAttribute('role'), 'treeitem');
      assert.strictEqual(topNode.listItemElement.getAttribute('aria-label'), 'top, frame');
      assert.isTrue(topNode.expanded);
      assert.lengthOf(topNode.children(), 1);

      const contextNode = topNode.children()[0];
      assert.strictEqual(getTreeElementTitle(contextNode), 'content-script-context');
      assert.strictEqual(contextNode.listItemElement.getAttribute('role'), 'treeitem');
      assert.strictEqual(contextNode.listItemElement.getAttribute('aria-label'), 'content-script-context, domain');
      assert.isTrue(contextNode.expanded);
      assert.lengthOf(contextNode.children(), 1);

      const scriptNode = contextNode.children()[0];
      assert.strictEqual(getTreeElementTitle(scriptNode), 'contentScript1.js');
      assert.strictEqual(scriptNode.listItemElement.getAttribute('role'), 'treeitem');
      assert.strictEqual(scriptNode.listItemElement.getAttribute('aria-label'), 'contentScript1.js, file');
      assert.isAbove(scriptNode.listItemElement.getBoundingClientRect().height, 0);

      await assertNoAxeViolations(contentScriptsNavigatorView.contentElement);
    } finally {
      contentScriptsNavigatorView.detach(true);
    }
  });
});
