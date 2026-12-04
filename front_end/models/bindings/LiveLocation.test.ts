// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';

import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import * as Formatter from '../formatter/formatter.js';
import * as Workspace from '../workspace/workspace.js';

import * as Bindings from './bindings.js';

const {urlString} = Platform.DevToolsPath;
const LiveLocationPool = Bindings.LiveLocation.LiveLocationPool;
const LiveLocationWithPool = Bindings.LiveLocation.LiveLocationWithPool;

const BASE_URL = 'http://127.0.0.1:8000/devtools/bindings/resources';
const INITIAL_PAGE_URL = 'http://127.0.0.1:8000/devtools/resources/inspected-page.html';
const SECURITY_ORIGIN = 'http://127.0.0.1:8000';
const LAST_MODIFIED = 'Thu, 22 Oct 2026 10:23:35 GMT';

const MAIN_FRAME_ID = '30A5D64276AA89A3D34E17514DB308FB' as Protocol.Page.FrameId;
const CHILD_FRAME_ID = 'B1F92A495D644E811C2256964A9C5152' as Protocol.Page.FrameId;

const SOURCEMAP_SCRIPT_SOURCE = [
  'function doFoo() {',
  '    console.log(\'foo\');',
  '}',
  'window.foo = console.log.bind(console, \'foo\');',
  '//# sourceMappingURL=sourcemap-script.js.map',
  '',
].join('\n');

const SOURCEMAP_STYLE_SOURCE = [
  'div {',
  '    color: blue;',
  '}',
  '/*# sourceMappingURL=sourcemap-style.css.map */',
  '',
].join('\n');

const SOURCEMAP_SCRIPT_MAP = JSON.stringify({
  version: 3,
  file: 'sourcemap-script.js',
  sourceRoot: '',
  sources: ['sourcemap-typescript.ts'],
  names: [],
  mappings: 'AAAA',
});

const SOURCEMAP_STYLE_MAP = JSON.stringify({
  version: 3,
  file: 'sourcemap-style.css',
  sourceRoot: '',
  sources: ['sourcemap-sass.scss'],
  names: [],
  mappings: 'AAAA',
});

function createFramePayload(id: Protocol.Page.FrameId, url: string, loaderId: Protocol.Network.LoaderId,
                            options?: {parentId?: Protocol.Page.FrameId, name?: string}): Protocol.Page.Frame {
  return {
    id,
    ...(options?.parentId ? {parentId: options.parentId} : {}),
    ...(options?.name ? {name: options.name} : {}),
    loaderId,
    url,
    domainAndRegistry: '',
    securityOrigin: SECURITY_ORIGIN,
    securityOriginDetails: {isLocalhost: true},
    mimeType: 'text/html',
    adFrameStatus: {adFrameType: Protocol.Page.AdFrameType.None},
    secureContextType: Protocol.Page.SecureContextType.SecureLocalhost,
    crossOriginIsolatedContextType: Protocol.Page.CrossOriginIsolatedContextType.NotIsolated,
    gatedAPIFeatures: [],
  };
}

function dispatchRequestStart(
    connection: MockCDPConnection,
    params: {
      requestId: Protocol.Network.RequestId,
      loaderId: Protocol.Network.LoaderId,
      frameId: Protocol.Page.FrameId,
      documentURL: string,
      url: string,
      type: Protocol.Network.ResourceType,
      mimeType: string,
      contentLength: number,
      timestamp: number,
    },
    ): void {
  connection.dispatchEvent('Network.requestWillBeSent', {
    requestId: params.requestId,
    loaderId: params.loaderId,
    documentURL: params.documentURL,
    request: {
      url: params.url,
      method: 'GET',
      headers: {},
      initialPriority: Protocol.Network.ResourcePriority.VeryHigh,
      referrerPolicy: Protocol.Network.RequestReferrerPolicy.StrictOriginWhenCrossOrigin,
    },
    timestamp: params.timestamp,
    wallTime: 1795175024 + params.timestamp,
    initiator: {type: Protocol.Network.InitiatorType.Parser},
    redirectHasExtraInfo: false,
    type: params.type,
    frameId: params.frameId,
  },
                           undefined);
  connection.dispatchEvent('Network.responseReceived', {
    requestId: params.requestId,
    loaderId: params.loaderId,
    timestamp: params.timestamp + 0.01,
    type: params.type,
    response: {
      url: params.url,
      status: 200,
      statusText: 'OK',
      headers: {
        'Content-Length': String(params.contentLength),
        'Content-Type': params.mimeType,
        'Last-Modified': LAST_MODIFIED,
      },
      mimeType: params.mimeType,
      charset: '',
      connectionReused: true,
      connectionId: 1,
      encodedDataLength: 300,
      securityState: Protocol.Security.SecurityState.Secure,
    },
    hasExtraInfo: false,
    frameId: params.frameId,
  },
                           undefined);
}

function dispatchLoadingFinished(connection: MockCDPConnection, requestId: Protocol.Network.RequestId,
                                 timestamp: number, encodedBodyLength: number): void {
  connection.dispatchEvent('Network.loadingFinished', {
    requestId,
    timestamp,
    encodedDataLength: encodedBodyLength + 300,
    encodedBodyLength,
  },
                           undefined);
}

function waitForUISourceCodeAdded(
    workspace: Workspace.Workspace.WorkspaceImpl,
    url: Platform.DevToolsPath.UrlString,
    ): Promise<Workspace.UISourceCode.UISourceCode> {
  const existing = workspace.uiSourceCodeForURL(url);
  if (existing) {
    return Promise.resolve(existing);
  }
  return new Promise(resolve => {
    const {eventType, listener} = workspace.addEventListener(Workspace.Workspace.Events.UISourceCodeAdded, event => {
      if (event.data.url() === url) {
        workspace.removeEventListener(eventType, listener);
        resolve(event.data);
      }
    });
  });
}

describe('LiveLocation', () => {
  it('executes updates atomically', async () => {
    const pool = new LiveLocationPool();

    // Create a promise that our async update is blocked on. The test then becomes:
    //   1. schedule two updates to the live location
    //   2. resolve the blocking promise
    //   3. schedule a third update
    //   4. check that all actions were still executed atomically.
    const {
      resolve: fulfillBlockingPromise,
      promise: blockingPromise,
    } = Promise.withResolvers();

    const updateDelegateLog: string[] = [];
    const liveLocation = new LiveLocationWithPool(async () => {
      updateDelegateLog.push('enter');
      await blockingPromise;
      updateDelegateLog.push('exit');
    }, pool);

    void liveLocation.update();
    void liveLocation.update();
    fulfillBlockingPromise(undefined);
    await liveLocation.update();

    assert.deepEqual(updateDelegateLog, ['enter', 'exit', 'enter', 'exit', 'enter', 'exit']);
  });

  it('isDisposed returns true after locationPool.disposeAll', () => {
    const pool = new LiveLocationPool();
    const liveLocation = new LiveLocationWithPool(async () => {}, pool);

    assert.isFalse(liveLocation.isDisposed());
    pool.disposeAll();
    assert.isTrue(liveLocation.isDisposed());
  });

  describe('across main frame navigation', () => {
    setupLocaleHooks();
    setupSettingsHooks();
    setupRuntimeHooks();

    const frameUrl = `${BASE_URL}/sourcemap-frame.html`;
    const scriptUrl = urlString`${BASE_URL}/sourcemap-script.js`;
    const scriptMapUrl = urlString`${BASE_URL}/sourcemap-script.js.map`;
    const typescriptUrl = urlString`${BASE_URL}/sourcemap-typescript.ts`;
    const styleUrl = urlString`${BASE_URL}/sourcemap-style.css`;
    const styleMapUrl = urlString`${BASE_URL}/sourcemap-style.css.map`;
    const scssUrl = urlString`${BASE_URL}/sourcemap-sass.scss`;
    const emptyPageUrl = `${BASE_URL}/empty-page.html`;

    const initialLoaderId = 'MAIN_LOADER_INITIAL' as Protocol.Network.LoaderId;
    const childLoaderId = 'CHILD_LOADER_1' as Protocol.Network.LoaderId;
    const emptyLoaderId = 'MAIN_LOADER_EMPTY' as Protocol.Network.LoaderId;

    let universe: TestUniverse;
    let debuggerWorkspaceBinding: Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding;
    let cssWorkspaceBinding: Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding;
    let workspace: Workspace.Workspace.WorkspaceImpl;
    let pool: Bindings.LiveLocation.LiveLocationPool;

    beforeEach(() => {
      universe = new TestUniverse({
        pageResourceLoaderOptions: {
          loadOverride: async (url: string) => {
            if (url === scriptMapUrl) {
              return {
                success: true,
                content: SOURCEMAP_SCRIPT_MAP,
                errorDescription: {message: '', statusCode: 0, netError: 0, netErrorName: '', urlValid: true},
              };
            }
            if (url === styleMapUrl) {
              return {
                success: true,
                content: SOURCEMAP_STYLE_MAP,
                errorDescription: {message: '', statusCode: 0, netError: 0, netErrorName: '', urlValid: true},
              };
            }
            return {
              success: false,
              content: '',
              errorDescription: {message: 'Not found', statusCode: 404, netError: 0, netErrorName: '', urlValid: true},
            };
          },
        },
      });
      ({debuggerWorkspaceBinding, cssWorkspaceBinding, workspace} = universe);
    });

    afterEach(() => {
      pool?.disposeAll();
      universe?.dispose();
      Bindings.NetworkProject.NetworkProjectManager.removeInstance();
      Formatter.FormatterWorkerPool.FormatterWorkerPool.removeInstance();
    });

    it('clears JS and CSS live locations when the main frame navigates', async () => {
      const connection = new MockCDPConnection();
      connection.setSuccessHandler('Page.getResourceTree',
                                   () => ({
                                     frameTree: {
                                       frame: createFramePayload(MAIN_FRAME_ID, INITIAL_PAGE_URL, initialLoaderId),
                                       resources: [],
                                     },
                                   }));
      connection.setSuccessHandler('Debugger.enable',
                                   () => ({debuggerId: 'debugger-1' as Protocol.Runtime.UniqueDebuggerId}));
      connection.setSuccessHandler('Debugger.getScriptSource', () => ({scriptSource: SOURCEMAP_SCRIPT_SOURCE}));
      connection.setSuccessHandler('CSS.enable', () => ({}));
      connection.setSuccessHandler('CSS.getStyleSheetText', () => ({text: SOURCEMAP_STYLE_SOURCE}));
      connection.setSuccessHandler('Storage.getStorageKey', () => ({storageKey: `${SECURITY_ORIGIN}/`}));

      const target = universe.createTarget({
        connection,
        id: 'main' as Protocol.Target.TargetID,
        name: 'main',
        type: SDK.Target.Type.FRAME,
        url: INITIAL_PAGE_URL,
      });

      const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
      const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
      const cssModel = target.model(SDK.CSSModel.CSSModel);
      assert.exists(resourceTreeModel);
      assert.exists(debuggerModel);
      assert.exists(cssModel);

      if (!resourceTreeModel.cachedResourcesLoaded()) {
        await resourceTreeModel.once(SDK.ResourceTreeModel.Events.CachedResourcesLoaded);
      }

      // Attach child frame containing sourcemapped JS and CSS resources.
      const tsUISourceCodePromise = waitForUISourceCodeAdded(workspace, typescriptUrl);
      const scssUISourceCodePromise = waitForUISourceCodeAdded(workspace, scssUrl);
      const scriptParsedPromise = debuggerModel.once(SDK.DebuggerModel.Events.ParsedScriptSource);
      const styleSheetAddedPromise = cssModel.once(SDK.CSSModel.Events.StyleSheetAdded);

      connection.dispatchEvent('Page.frameAttached', {
        frameId: CHILD_FRAME_ID,
        parentFrameId: MAIN_FRAME_ID,
      },
                               undefined);

      const frameRequestId = 'req-frame-1' as Protocol.Network.RequestId;
      dispatchRequestStart(connection, {
        requestId: frameRequestId,
        loaderId: childLoaderId,
        frameId: CHILD_FRAME_ID,
        documentURL: frameUrl,
        url: frameUrl,
        type: Protocol.Network.ResourceType.Document,
        mimeType: 'text/html',
        contentLength: 151,
        timestamp: 1,
      });
      connection.dispatchEvent('Page.frameNavigated', {
        frame: createFramePayload(CHILD_FRAME_ID, frameUrl, childLoaderId, {parentId: MAIN_FRAME_ID, name: 'frame'}),
        type: Protocol.Page.NavigationType.Navigation,
      },
                               undefined);
      dispatchLoadingFinished(connection, frameRequestId, 1.02, 151);

      connection.dispatchEvent('Runtime.executionContextCreated', {
        context: {
          id: 3 as Protocol.Runtime.ExecutionContextId,
          origin: SECURITY_ORIGIN,
          name: '',
          uniqueId: '3822366067094359405.3156215710535133281',
          auxData: {isDefault: true, type: 'default', frameId: CHILD_FRAME_ID},
        },
      },
                               undefined);

      const cssRequestId = 'req-css-1' as Protocol.Network.RequestId;
      dispatchRequestStart(connection, {
        requestId: cssRequestId,
        loaderId: childLoaderId,
        frameId: CHILD_FRAME_ID,
        documentURL: frameUrl,
        url: styleUrl,
        type: Protocol.Network.ResourceType.Stylesheet,
        mimeType: 'text/css',
        contentLength: 73,
        timestamp: 2,
      });
      dispatchLoadingFinished(connection, cssRequestId, 2.02, 73);

      const jsRequestId = 'req-js-1' as Protocol.Network.RequestId;
      dispatchRequestStart(connection, {
        requestId: jsRequestId,
        loaderId: childLoaderId,
        frameId: CHILD_FRAME_ID,
        documentURL: frameUrl,
        url: scriptUrl,
        type: Protocol.Network.ResourceType.Script,
        mimeType: 'application/x-javascript',
        contentLength: 137,
        timestamp: 3,
      });
      dispatchLoadingFinished(connection, jsRequestId, 3.02, 137);

      const scriptId = '8' as Protocol.Runtime.ScriptId;
      connection.dispatchEvent('Debugger.scriptParsed', {
        scriptId,
        url: scriptUrl,
        startLine: 0,
        startColumn: 0,
        endLine: 5,
        endColumn: 0,
        executionContextId: 3 as Protocol.Runtime.ExecutionContextId,
        hash: '583f80fa28e76cb582b8c5090e6873540fffa38b5abf42cee7176d502d80d3b6',
        buildId: '',
        executionContextAuxData: {isDefault: true, type: 'default', frameId: CHILD_FRAME_ID},
        isLiveEdit: false,
        sourceMapURL: 'sourcemap-script.js.map',
        hasSourceURL: false,
        isModule: false,
        length: 137,
        scriptLanguage: Protocol.Debugger.ScriptLanguage.JavaScript,
        embedderName: scriptUrl,
      },
                               undefined);

      const styleSheetId = 'style-sheet-4094220-1' as Protocol.DOM.StyleSheetId;
      connection.dispatchEvent('CSS.styleSheetAdded', {
        header: {
          styleSheetId,
          frameId: CHILD_FRAME_ID,
          sourceURL: styleUrl,
          sourceMapURL: 'sourcemap-style.css.map',
          origin: Protocol.CSS.StyleSheetOrigin.Regular,
          title: '',
          disabled: false,
          isInline: false,
          isMutable: false,
          isConstructed: false,
          startLine: 0,
          startColumn: 0,
          length: 73,
          endLine: 4,
          endColumn: 0,
          loadingFailed: false,
        },
      },
                               undefined);

      await Promise.all([scriptParsedPromise, styleSheetAddedPromise, tsUISourceCodePromise, scssUISourceCodePromise]);
      await Promise.all([
        debuggerWorkspaceBinding.pendingLiveLocationChangesPromise(),
        cssWorkspaceBinding.pendingLiveLocationChangesPromise(),
      ]);

      const script = debuggerModel.scriptForId(scriptId);
      const header = cssModel.styleSheetHeaderForId(styleSheetId);
      assert.exists(script);
      assert.exists(header);

      pool = new LiveLocationPool();
      let latestJsUILocation: Workspace.UISourceCode.UILocation|null|undefined;
      const jsLiveLocation = await debuggerWorkspaceBinding.createLiveLocation(
          debuggerModel.createRawLocation(script, 0, 0),
          async liveLocation => {
            latestJsUILocation = await liveLocation.uiLocation();
          },
          pool,
      );
      assert.isOk(jsLiveLocation);
      const createdJsUILocation = await jsLiveLocation.uiLocation();
      assert.isOk(createdJsUILocation);
      assert.strictEqual(createdJsUILocation.uiSourceCode.url(), typescriptUrl);
      assert.strictEqual(createdJsUILocation.lineNumber, 0);
      assert.strictEqual(createdJsUILocation.columnNumber, 0);
      assert.strictEqual(latestJsUILocation?.uiSourceCode.url(), typescriptUrl);

      let latestCssUILocation: Workspace.UISourceCode.UILocation|null|undefined;
      const cssLiveLocation = await cssWorkspaceBinding.createLiveLocation(
          new SDK.CSSModel.CSSLocation(header, 0, 0),
          async liveLocation => {
            latestCssUILocation = await liveLocation.uiLocation();
          },
          pool,
      );
      const createdCssUILocation = await cssLiveLocation.uiLocation();
      assert.isOk(createdCssUILocation);
      assert.strictEqual(createdCssUILocation.uiSourceCode.url(), scssUrl);
      assert.strictEqual(createdCssUILocation.lineNumber, 0);
      assert.strictEqual(createdCssUILocation.columnNumber, 0);
      assert.strictEqual(latestCssUILocation?.uiSourceCode.url(), scssUrl);

      // Navigate main frame to empty-page.html.
      const emptyRequestId = 'req-empty-1' as Protocol.Network.RequestId;
      dispatchRequestStart(connection, {
        requestId: emptyRequestId,
        loaderId: emptyLoaderId,
        frameId: MAIN_FRAME_ID,
        documentURL: emptyPageUrl,
        url: emptyPageUrl,
        type: Protocol.Network.ResourceType.Document,
        mimeType: 'text/html',
        contentLength: 33,
        timestamp: 4,
      });
      connection.dispatchEvent('Runtime.executionContextsCleared', undefined, undefined);
      connection.dispatchEvent('Page.frameNavigated', {
        frame: createFramePayload(MAIN_FRAME_ID, emptyPageUrl, emptyLoaderId),
        type: Protocol.Page.NavigationType.Navigation,
      },
                               undefined);
      dispatchLoadingFinished(connection, emptyRequestId, 4.02, 33);
      connection.dispatchEvent('Runtime.executionContextCreated', {
        context: {
          id: 4 as Protocol.Runtime.ExecutionContextId,
          origin: SECURITY_ORIGIN,
          name: '',
          uniqueId: '-1565212748126942886.-4814185262662384494',
          auxData: {isDefault: true, type: 'default', frameId: MAIN_FRAME_ID},
        },
      },
                               undefined);

      await Promise.all([
        debuggerWorkspaceBinding.pendingLiveLocationChangesPromise(),
        cssWorkspaceBinding.pendingLiveLocationChangesPromise(),
      ]);

      assert.isNull(latestJsUILocation);
      assert.isNull(latestCssUILocation);
      assert.isNull(await jsLiveLocation.uiLocation());
      assert.isNull(await cssLiveLocation.uiLocation());
    });
  });
});
