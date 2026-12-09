// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {
  FRAME,
  getInitializedResourceTreeModel,
  MAIN_FRAME_ID,
} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import * as Workspace from '../workspace/workspace.js';

import * as Bindings from './bindings.js';

const {urlString} = Platform.DevToolsPath;

describe('ResourceUtils', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  const INSPECTED_URL_SCHEME = 'http://';
  const INSPECTED_URL_DOMAIN = 'example.com';
  const OTHER_DOMAIN = 'example.org';
  const INSPECTED_URL_PATH_COMPONENTS = ['', 'foo', 'bar'];
  const INSPECTED_URL_PATH = INSPECTED_URL_PATH_COMPONENTS.join('/');
  const INSPECTED_URL = urlString`${INSPECTED_URL_SCHEME}${INSPECTED_URL_DOMAIN}${INSPECTED_URL_PATH}`;
  const QUERY_STRING = '?QUERY_STRING';
  const OTHER_PATH = '/OTHER/PATH';
  const INVALID_URL = urlString`:~INVALID_URL~:`;
  let target: SDK.Target.Target;
  let universe: TestUniverse;
  let resourceForURLStub: sinon.SinonStub;
  let uiSourceCodeForURLStub: sinon.SinonStub;

  describe('displayNameForURL', () => {
    const {displayNameForURL} = Bindings.ResourceUtils;

    beforeEach(() => {
      universe = new TestUniverse();
      const tabTarget = universe.createTarget({type: SDK.Target.Type.TAB});
      universe.createTarget({parentTarget: tabTarget, subtype: 'prerender'});
      target = universe.createTarget({parentTarget: tabTarget});
      target.setInspectedURL(INSPECTED_URL);
      resourceForURLStub = sinon.stub(SDK.ResourceTreeModel.ResourceTreeModel, 'resourceForURL').returns(null);
      uiSourceCodeForURLStub = sinon.stub(universe.workspace, 'uiSourceCodeForURL').returns(null);
      sinon.stub(Workspace.Workspace.WorkspaceImpl, 'instance').returns(universe.workspace);
      sinon.stub(SDK.TargetManager.TargetManager, 'instance').returns(universe.targetManager);
    });

    it('favors displayName from UISourceCode', () => {
      const resource = sinon.createStubInstance(SDK.Resource.Resource);
      resourceForURLStub.returns(resource);
      const uiSourceCode = sinon.createStubInstance(Workspace.UISourceCode.UISourceCode);
      uiSourceCode.displayName.returns('UI_SOURCE_CODE_DISPLAY_NAME');
      uiSourceCodeForURLStub.returns(uiSourceCode);

      assert.strictEqual(displayNameForURL(urlString`${INSPECTED_URL}${QUERY_STRING}`), 'UI_SOURCE_CODE_DISPLAY_NAME');
    });

    it('falls back to displayName from Resource', () => {
      const resource = sinon.createStubInstance(SDK.Resource.Resource);
      sinon.stub(resource, 'displayName').value('RESOURCE_DISPLAY_NAME');
      resourceForURLStub.returns(resource);

      assert.strictEqual(displayNameForURL(urlString`${INSPECTED_URL}${QUERY_STRING}`), 'RESOURCE_DISPLAY_NAME');
    });

    it('returns path relative to the last main URL component if it matches and does not have query string', () => {
      assert.strictEqual(
          displayNameForURL(urlString`${INSPECTED_URL}${QUERY_STRING}`),
          `${INSPECTED_URL_PATH_COMPONENTS.slice(-1)[0]}${QUERY_STRING}`);
      assert.strictEqual(
          displayNameForURL(urlString`${INSPECTED_URL}${OTHER_PATH}`),
          `${INSPECTED_URL_PATH_COMPONENTS.slice(-1)[0] + OTHER_PATH}`);
    });

    it('returns path relative to the main URL domain if it matches and does have query string', () => {
      target.setInspectedURL(urlString`${INSPECTED_URL}${QUERY_STRING}`);
      assert.strictEqual(
          displayNameForURL(urlString`${INSPECTED_URL}${QUERY_STRING}`), `${INSPECTED_URL_PATH}${QUERY_STRING}`);
      assert.strictEqual(
          displayNameForURL(urlString`${INSPECTED_URL}${OTHER_PATH}`), `${INSPECTED_URL_PATH}${OTHER_PATH}`);
    });

    it('returns path relative to the main URL domain if only domain matches', () => {
      assert.strictEqual(
          displayNameForURL(urlString`${INSPECTED_URL_SCHEME + INSPECTED_URL_DOMAIN + OTHER_PATH}`), `${OTHER_PATH}`);
    });

    it('returns path relative to the main URL domain if path partially matches', () => {
      assert.strictEqual(
          displayNameForURL(
              urlString`${INSPECTED_URL_SCHEME + INSPECTED_URL_DOMAIN + '/' + INSPECTED_URL_PATH_COMPONENTS[1] + '/'}`),
          `${'/' + INSPECTED_URL_PATH_COMPONENTS[1] + '/'}`);
    });

    it('returns main URL domain if it matches and the path is empty', () => {
      assert.strictEqual(
          displayNameForURL(urlString`${INSPECTED_URL_SCHEME + INSPECTED_URL_DOMAIN + '/'}`),
          `${INSPECTED_URL_DOMAIN + '/'}`);
    });

    it('strips scheme if domain does not match main URL', () => {
      assert.strictEqual(
          displayNameForURL(urlString`${INSPECTED_URL_SCHEME + OTHER_DOMAIN + OTHER_PATH}`),
          `${OTHER_DOMAIN + OTHER_PATH}`);
    });

    it('returns URL as is if it cannot be parsed', () => {
      assert.strictEqual(displayNameForURL(INVALID_URL), INVALID_URL);
    });
  });

  describe('requestMetadata', () => {
    const STYLE_CSS_URL = Platform.DevToolsPath.urlString`http://127.0.0.1:8000/devtools/sources/resources/style.css`;
    const SCRIPT_URL = Platform.DevToolsPath.urlString`http://127.0.0.1:8000/devtools/sources/resources/script.js`;
    const STYLE_SCSS_URL = Platform.DevToolsPath.urlString`http://127.0.0.1:8000/devtools/sources/resources/style.scss`;
    const STYLE_CSS_MAP_URL =
        Platform.DevToolsPath.urlString`http://127.0.0.1:8000/devtools/sources/resources/style.css.map`;
    const DOCUMENT_URL =
        Platform.DevToolsPath.urlString`http://127.0.0.1:8000/devtools/sources/ui-source-code-metadata.html`;
    const STYLE_CSS_MAP_CONTENT = JSON.stringify({
      version: 3,
      mappings: 'AAAA,IAAK;EACD,KAAK,EAAE,IAAI',
      sources: ['style.scss'],
      sourcesContent: ['html {\n    color: blue;\n}\n'],
      names: [],
      file: 'style.css',
    });
    const LAST_MODIFIED_SECONDS = 1700000000;
    const LAST_MODIFIED_MS = LAST_MODIFIED_SECONDS * 1000;
    const LAST_MODIFIED_HEADER = new Date(LAST_MODIFIED_MS).toUTCString();

    beforeEach(() => {
      universe = new TestUniverse({
        pageResourceLoaderOptions: {
          loadOverride: async (url: string) => {
            if (url === STYLE_CSS_MAP_URL) {
              return {
                success: true,
                content: STYLE_CSS_MAP_CONTENT,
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
    });

    afterEach(() => {
      universe.dispose();
    });

    async function createInitializedTarget(resources: Protocol.Page.FrameResource[]):
        Promise<{target: SDK.Target.Target, connection: MockCDPConnection}> {
      const connection = new MockCDPConnection();
      connection.setSuccessHandler('DOM.enable', () => ({}));
      connection.setSuccessHandler('CSS.enable', () => ({}));
      connection.setSuccessHandler('Debugger.enable', () => ({
                                                        debuggerId: 'DEBUGGER_ID' as Protocol.Runtime.UniqueDebuggerId,
                                                      }));
      connection.setSuccessHandler('Debugger.setInstrumentationBreakpoint',
                                   () => ({breakpointId: 'bp-1' as Protocol.Debugger.BreakpointId}));
      connection.setSuccessHandler('Network.enable', () => ({}));
      connection.setSuccessHandler('Page.enable', () => ({}));
      connection.setSuccessHandler('Runtime.enable', () => ({}));
      connection.setSuccessHandler('Storage.getStorageKey', () => ({storageKey: 'test-key'}));
      connection.setSuccessHandler('Page.getResourceTree', () => ({
                                                             frameTree: {
                                                               frame: {
                                                                 ...FRAME,
                                                                 id: MAIN_FRAME_ID,
                                                                 url: DOCUMENT_URL,
                                                               },
                                                               resources,
                                                             },
                                                           }));
      void universe.cssWorkspaceBinding;
      void universe.debuggerWorkspaceBinding;
      const target = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);
      return {target, connection};
    }

    function waitForNetworkUISourceCodeAdded(url: Platform.DevToolsPath.UrlString):
        Promise<Workspace.UISourceCode.UISourceCode> {
      const existing = universe.workspace.uiSourceCodeForURL(url);
      if (existing && existing.project().type() === Workspace.Workspace.projectTypes.Network) {
        return Promise.resolve(existing);
      }
      return new Promise(resolve => {
        const {eventType,
               listener} = universe.workspace.addEventListener(Workspace.Workspace.Events.UISourceCodeAdded, event => {
          if (event.data.url() === url && event.data.project().type() === Workspace.Workspace.projectTypes.Network) {
            universe.workspace.removeEventListener(eventType, listener);
            resolve(event.data);
          }
        });
      });
    }

    it('provides metadata for cached stylesheet resource', async () => {
      const {target, connection} = await createInitializedTarget([
        {
          url: STYLE_CSS_URL,
          type: Protocol.Network.ResourceType.Stylesheet,
          mimeType: 'text/css',
          lastModified: LAST_MODIFIED_SECONDS,
          contentSize: 63,
        },
      ]);

      const cssUISourceCodePromise = waitForNetworkUISourceCodeAdded(STYLE_CSS_URL);
      const scssUISourceCodePromise = waitForNetworkUISourceCodeAdded(STYLE_SCSS_URL);
      connection.dispatchEvent('CSS.styleSheetAdded', {
        header: {
          styleSheetId: 'STYLESHEET_1' as Protocol.DOM.StyleSheetId,
          frameId: MAIN_FRAME_ID,
          sourceURL: STYLE_CSS_URL,
          origin: Protocol.CSS.StyleSheetOrigin.Regular,
          title: '',
          disabled: false,
          isInline: false,
          isMutable: false,
          isConstructed: false,
          loadingFailed: false,
          startLine: 0,
          startColumn: 0,
          length: 63,
          endLine: 3,
          endColumn: 0,
          sourceMapURL: 'style.css.map',
        },
      },
                               target.sessionId);

      const cssUISourceCode = await cssUISourceCodePromise;
      await scssUISourceCodePromise;
      const metadata = await cssUISourceCode.requestMetadata();

      assert.strictEqual(cssUISourceCode.url(), STYLE_CSS_URL);
      assert.exists(metadata);
      assert.strictEqual(metadata.contentSize, 63);
      assert.instanceOf(metadata.modificationTime, Date);
      assert.strictEqual(metadata.modificationTime.getTime(), LAST_MODIFIED_MS);
    });

    it('provides metadata for dynamically loaded script resource', async () => {
      const {target, connection} = await createInitializedTarget([]);

      connection.dispatchEvent('Runtime.executionContextCreated', {
        context: {
          id: 1 as Protocol.Runtime.ExecutionContextId,
          origin: 'http://127.0.0.1:8000',
          name: '',
          uniqueId: 'CONTEXT_1',
          auxData: {isDefault: true, frameId: MAIN_FRAME_ID},
        },
      },
                               target.sessionId);

      const requestId = 'REQUEST_1' as Protocol.Network.RequestId;
      const loaderId = 'LOADER_1' as Protocol.Network.LoaderId;
      connection.dispatchEvent('Network.requestWillBeSent', {
        requestId,
        loaderId,
        documentURL: DOCUMENT_URL,
        request: {
          url: SCRIPT_URL,
          method: 'GET',
          headers: {},
          initialPriority: Protocol.Network.ResourcePriority.High,
          referrerPolicy: Protocol.Network.RequestReferrerPolicy.StrictOriginWhenCrossOrigin,
        },
        timestamp: 1,
        wallTime: LAST_MODIFIED_SECONDS,
        initiator: {type: Protocol.Network.InitiatorType.Script},
        redirectHasExtraInfo: false,
        type: Protocol.Network.ResourceType.Script,
        frameId: MAIN_FRAME_ID,
      },
                               target.sessionId);
      connection.dispatchEvent('Network.responseReceived', {
        requestId,
        loaderId,
        timestamp: 1.01,
        type: Protocol.Network.ResourceType.Script,
        response: {
          url: SCRIPT_URL,
          status: 200,
          statusText: 'OK',
          headers: {'Last-Modified': LAST_MODIFIED_HEADER},
          mimeType: 'text/javascript',
          charset: 'utf-8',
          connectionReused: false,
          connectionId: 1,
          encodedDataLength: 31,
          securityState: Protocol.Security.SecurityState.Neutral,
        },
        hasExtraInfo: false,
        frameId: MAIN_FRAME_ID,
      },
                               target.sessionId);
      connection.dispatchEvent('Network.dataReceived', {
        requestId,
        timestamp: 1.02,
        dataLength: 31,
        encodedDataLength: 31,
      },
                               target.sessionId);
      connection.dispatchEvent('Network.loadingFinished', {
        requestId,
        timestamp: 1.03,
        encodedDataLength: 31,
      },
                               target.sessionId);

      const scriptUISourceCodePromise = waitForNetworkUISourceCodeAdded(SCRIPT_URL);
      connection.dispatchEvent('Debugger.scriptParsed', {
        scriptId: 'SCRIPT_1' as Protocol.Runtime.ScriptId,
        url: SCRIPT_URL,
        startLine: 0,
        startColumn: 0,
        endLine: 1,
        endColumn: 0,
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
        hash: '',
        buildId: '',
        executionContextAuxData: {isDefault: true, frameId: MAIN_FRAME_ID},
        hasSourceURL: false,
        embedderName: SCRIPT_URL,
      },
                               target.sessionId);

      const scriptUISourceCode = await scriptUISourceCodePromise;
      const metadata = await scriptUISourceCode.requestMetadata();

      assert.strictEqual(scriptUISourceCode.url(), SCRIPT_URL);
      assert.exists(metadata);
      assert.strictEqual(metadata.contentSize, 31);
      assert.instanceOf(metadata.modificationTime, Date);
      assert.strictEqual(metadata.modificationTime.getTime(), LAST_MODIFIED_MS);
    });

    it('provides metadata for source map source with inlined content', async () => {
      const {target, connection} = await createInitializedTarget([
        {
          url: STYLE_CSS_URL,
          type: Protocol.Network.ResourceType.Stylesheet,
          mimeType: 'text/css',
          lastModified: LAST_MODIFIED_SECONDS,
          contentSize: 63,
        },
      ]);

      const scssUISourceCodePromise = waitForNetworkUISourceCodeAdded(STYLE_SCSS_URL);
      connection.dispatchEvent('CSS.styleSheetAdded', {
        header: {
          styleSheetId: 'STYLESHEET_1' as Protocol.DOM.StyleSheetId,
          frameId: MAIN_FRAME_ID,
          sourceURL: STYLE_CSS_URL,
          origin: Protocol.CSS.StyleSheetOrigin.Regular,
          title: '',
          disabled: false,
          isInline: false,
          isMutable: false,
          isConstructed: false,
          loadingFailed: false,
          startLine: 0,
          startColumn: 0,
          length: 63,
          endLine: 3,
          endColumn: 0,
          sourceMapURL: 'style.css.map',
        },
      },
                               target.sessionId);

      const scssUISourceCode = await scssUISourceCodePromise;
      const metadata = await scssUISourceCode.requestMetadata();

      assert.strictEqual(scssUISourceCode.url(), STYLE_SCSS_URL);
      assert.exists(metadata);
      assert.strictEqual(metadata.contentSize, 26);
      assert.isNull(metadata.modificationTime);
    });
  });
});
